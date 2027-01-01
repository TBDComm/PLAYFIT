'use client'
import { useEnglish } from '@/app/components/Locale'

import { useEffect, useState, useRef } from 'react'
import Link from '@/app/components/Locale'
import { ArrowUpRight, ChevronLeft, ChevronRight, Gamepad2, Search, X } from 'lucide-react'
import styles from '../discovery.module.css'

type Game = { id: number; title: string; image?: string; tags?: string[] }
import { getIndex, findTitles, type Index } from '@/lib/steam-index'
type Page = { items: Game[]; more: boolean; fallback?: boolean; error?: string }

function Card({ g }: { g: Game }) {
  const en = useEnglish()

  const [broken, setBroken] = useState(0)
  const store = 'https://store.steampowered.com/app/' + g.id + '/'
  return (
    <article className={styles.card}>
      <a
        href={store}
        target="_blank"
        rel="noreferrer"
        className={styles.art}
        aria-label={g.title + (en ? ' on Steam' : ' Steam 상점 열기')}
      >
        {broken === 0 || (broken === 1 && g.image) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            loading="lazy"
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBroken((b) => b + 1)}
            src={
              broken
                ? g.image
                : 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + g.id + '/header.jpg'
            }
          />
        ) : (
          <Gamepad2 size={36} />
        )}
      </a>
      <div className={styles.caption}>
        <h3 title={g.title}>{g.title}</h3>
        <p>{g.tags?.length ? g.tags.join(' · ') : 'Steam · AppID ' + g.id}</p>
        <div>
          <Link prefetch={false} href={'/community?tab=reviews&game=' + g.id}>
            {en ? 'Reviews' : '평가·댓글'}
          </Link>
          {g.tags && (
            <Link prefetch={false} href={'/games/' + g.id}>
              {en ? 'Similar games' : '비슷한 게임'}
            </Link>
          )}
          <a href={store} target="_blank" rel="noreferrer" aria-label={en ? 'Open Steam' : 'Steam 열기'}>
            <span>Steam</span>
            <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
    </article>
  )
}

export default function SteamShelf() {
  const en = useEnglish()
  const filters = [
    ['all', en ? 'All' : '전체'],
    ['multi', en ? 'Multiplayer' : '멀티플레이'],
    ['coop', en ? 'Co-op' : '협동'],
    ['free', en ? 'Free' : '무료'],
    ['index', en ? 'Full list' : '전체 목록'],
  ]

  const [q, query] = useState('')
  const [mode, choose] = useState('all')
  const [page, go] = useState(1)
  const [index, setIndex] = useState<Index>()
  const [data, setData] = useState<Page>()
  const [limit, setLimit] = useState(8)
  const [attempt, retry] = useState(0)
  const [total, setTotal] = useState(0)
  const top = useRef<HTMLElement>(null)
  useEffect(() => {
    fetch('/steam-index/index.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((meta) => {
        if (meta?.count && meta?.chunks) setIndex(meta)
      })
      .catch(() => {})
  }, [])
  useEffect(() => {
    const abort = new AbortController()
    setData(undefined)
    setLimit(8)
    async function load() {
      if (mode === 'index' && index) {
        const list = await getIndex(index)
        if (abort.signal.aborted) return
        const rows = findTitles(list, q)
        setTotal(rows.length)
        setData({
          items: rows.slice((page - 1) * 24, page * 24).map(([id, title]) => ({ id, title })),
          more: rows.length > page * 24,
        })
      } else {
        const res = await fetch(
          '/api/catalog?' +
            new URLSearchParams({ q: q.trim(), mode, page: String(page), lang: en ? 'en' : 'ko' }),
          { signal: abort.signal },
        )
        const result = (await res.json()) as Page
        if (!res.ok || !Array.isArray(result.items)) throw Error()
        if (result.fallback && mode === 'all' && q.trim() && page === 1 && index && !result.more) {
          const list = await getIndex(index).catch(() => [])
          if (abort.signal.aborted) return
          const byId = new Map(result.items.map((g) => [g.id, g]))
          for (const [id, title] of findTitles(list, q).slice(0, 24)) {
            if (!byId.has(id)) byId.set(id, { id, title })
          }
          result.items = [...byId.values()]
        }
        if (!abort.signal.aborted) setData(result)
      }
    }
    const timer = setTimeout(
      () =>
        load().catch(() => {
          if (!abort.signal.aborted)
            setData({
              items: [],
              more: false,
              error: en ? 'Couldn’t load games.' : '게임 목록을 불러오지 못했어요.',
            })
        }),
      q ? 340 : 0,
    )
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [q, mode, index, page, attempt, en])
  function turn(next: number) {
    go(next)
    top.current?.scrollIntoView({ block: 'start' })
  }
  function change(text: string) {
    query(text)
    go(1)
  }
  return (
    <section id="explore" ref={top} className={styles.shelf}>
      <div className={styles.titleRow}>
        <h2>
          <Gamepad2 aria-hidden /> {en ? 'Explore Steam' : 'Steam 게임 탐색'}
        </h2>
        <label className={styles.search}>
          <Search size={20} />
          <input
            type="search"
            maxLength={100}
            aria-label={en ? 'Search Steam' : 'Steam 게임 검색'}
            placeholder={
              mode === 'index'
                ? en
                  ? 'Title or AppID'
                  : '게임 이름 또는 AppID'
                : en
                  ? 'Search Steam by title'
                  : 'Steam에서 게임 이름 검색'
            }
            value={q}
            onChange={(e) => change(e.target.value)}
          />
          {q && (
            <button aria-label={en ? 'Clear search' : '검색 지우기'} onClick={() => change('')}>
              <X size={17} />
            </button>
          )}
        </label>
      </div>
      <div className={styles.filterRow}>
        <div className={styles.filters}>
          {filters
            .filter(([value]) => value !== 'index' || index)
            .map(([value, label]) => (
              <button
                key={value}
                aria-pressed={mode === value}
                onClick={() => {
                  choose(value)
                  go(1)
                }}
              >
                {label}
              </button>
            ))}
        </div>
        <span aria-live="polite">
          {mode === 'index' && index
            ? index.date +
              (en ? ' snapshot' : ' 기준') +
              (data && !data.error
                ? ' · ' + total.toLocaleString(en ? 'en-US' : 'ko-KR') + (en ? ' games' : '개')
                : '')
            : data?.fallback
              ? en
                ? 'Guildeline archive'
                : '길드라인 보관 목록'
              : en
                ? 'Steam · Korea'
                : 'Steam 한국 상점'}
        </span>
      </div>
      {!data ? (
        <div className={styles.grid} role="status" aria-label={en ? 'Loading games' : '게임 불러오는 중'}>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className={styles.placeholder} />
          ))}
        </div>
      ) : data.error ? (
        <div role="alert" className={styles.hint}>
          {data.error} <button onClick={() => retry((n) => n + 1)}>{en ? 'Retry' : '다시 시도'}</button>
        </div>
      ) : !data.items.length ? (
        <div role="status" className={styles.hint}>
          {page > 1
            ? en
              ? 'Last page.'
              : '마지막 페이지입니다.'
            : en
              ? 'No matches. Try another title or AppID.'
              : '일치하는 게임이 없어요. 영문 이름으로 검색해 보세요.'}
          {index && mode !== 'index' && (
            <button
              onClick={() => {
                choose('index')
                go(1)
              }}
            >
              {en ? 'Search full list' : '전체 목록에서 찾기'}
            </button>
          )}
        </div>
      ) : (
        <div className={styles.grid}>
          {data.items.slice(0, limit).map((g) => (
            <Card key={g.id} g={g} />
          ))}
        </div>
      )}
      {data && (
        <div className={styles.pager}>
          {mode === 'all' && !!q.trim() && index && (
            <button
              onClick={() => {
                choose('index')
                turn(1)
              }}
            >
              {en ? 'Search all titles' : '전체 목록에서 검색'}
            </button>
          )}
          {page > 1 && (
            <button onClick={() => turn(page - 1)}>
              <ChevronLeft size={16} />
              {en ? 'Previous' : '이전'}
            </button>
          )}
          {page > 1 && (
            <span>
              {page} {en ? 'page' : '페이지'}
            </span>
          )}
          {limit < data.items.length && (
            <button onClick={() => setLimit((n) => n + 8)}>{en ? 'More' : '더 보기'}</button>
          )}
          {data.more && (
            <button onClick={() => turn(page + 1)}>
              {en ? 'Next page' : '다음 페이지'}
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}
