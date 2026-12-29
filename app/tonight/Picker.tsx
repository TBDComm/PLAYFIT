'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  Check,
  Plus,
  X,
  Dices,
  Vote,
  ArrowUpRight,
  Settings2,
  Shuffle,
  Search,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react'
import { GamePicker, Cover } from '../community/GamePicker'
import { type Game, isAppId } from '@/lib/community'
import { steamUrl } from '@/lib/tonight'
import { type Batch, ranked, moods, size } from '@/lib/party-finder'
import s from './night.module.css'

export default function Picker() {
  const [players, count] = useState(4)
  const [minutes, duration] = useState(60)
  const [mood, change] = useState('')
  const [free, toggle] = useState(false)
  const [custom, setCustom] = useState<Game[] | null>(null)
  const [winner, choose] = useState<Game>()
  const [status, say] = useState('')
  const [busy, wait] = useState(false)
  const [rolling, roll] = useState(false)
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  useEffect(() => {
    const p = new URLSearchParams(location.search)
    const n = Number(p.get('players'))
    if (n >= 2 && n <= 8 && Number.isInteger(n)) count(n)
    const games = p.get('games')?.split(',')
    if (!games?.length || games.length > 8 || !games.every(isAppId)) return
    const cancel = new AbortController()
    setCustom([])
    wait(true)
    fetch('/api/polls?games=' + games.join(','), { signal: cancel.signal })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const data = await res.json()
        if (cancel.signal.aborted) return
        setCustom(data.games)
        if (data.games.length < games.length) say('상점에서 확인할 수 없는 게임은 제외했어요.')
      })
      .catch(() => {
        if (!cancel.signal.aborted) say('후보를 불러오지 못했어요. 검색으로 추가해 보세요.')
      })
      .finally(() => {
        if (!cancel.signal.aborted) {
          wait(false)
          if (location.hash === '#shortlist')
            requestAnimationFrame(() => document.getElementById('shortlist')?.scrollIntoView())
        }
      })
    return () => cancel.abort()
  }, [])
  useEffect(() => () => clearInterval(timer.current), [])
  const [strict, setStrict] = useState(false)
  const [term, type] = useState('')
  const [query, search] = useState('')
  const [page, go] = useState(1)
  const [limit, extend] = useState(8)
  const [retry, refresh] = useState(0)
  const [state, receive] = useState<{ key: string; batch?: Batch; error?: string }>()
  const key = new URLSearchParams({ page: String(page), mood, free: free ? '1' : '0', q: query }).toString()
  const current = state?.key === key ? state : null
  const batch = current?.batch
  const loading = !current
  useEffect(() => {
    const abort = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/tonight?' + key, {
          signal: abort.signal,
          cache: retry ? 'reload' : 'default',
        })
        const body = await res.json()
        if (!abort.signal.aborted) receive(res.ok ? { key, batch: body } : { key, error: body.error })
      } catch {
        if (!abort.signal.aborted) receive({ key, error: '목록에 연결할 수 없어요. 다시 시도해 주세요.' })
      }
    }, 150)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [key, retry])
  const games = ranked(batch?.games ?? [], players, minutes, strict)
  // Keep a title search useful even when approximate genre matches outnumber exact names.
  if (query) {
    const match = (name: string) => (name.toLowerCase().includes(query.toLowerCase()) ? 1 : 0)
    games.sort((a, b) => match(b.title) - match(a.title))
  }
  const pages = Math.max(1, Math.ceil((batch?.total ?? 0) / size))
  const hasCount = games.filter((g) => g.range).length
  const withRange = games.filter((g) => g.range)
  const list = custom ?? (withRange.length >= 2 && !query ? withRange : games).slice(0, 3)
  const reset = () => {
    clearInterval(timer.current)
    roll(false)
    choose(undefined)
    say('')
  }
  const filterReset = () => {
    go(1)
    extend(8)
    reset()
  }
  function turn(next: number, scroll = false) {
    go(next)
    extend(8)
    reset()
    if (scroll) document.getElementById('matches')?.scrollIntoView({ block: 'start' })
  }
  function retryNow() {
    receive(undefined)
    refresh((n) => n + 1)
  }
  const adjust = (next: Game[] | null) => {
    reset()
    setCustom(next)
  }
  function add(game: Game) {
    if (list.some((g) => g.id === game.id)) {
      say('이미 담은 게임이에요.')
      return
    }
    if (list.length >= 8) {
      say('후보는 최대 8개예요. 다른 게임을 먼저 빼 주세요.')
      return
    }
    adjust([...list, game])
  }
  function draw() {
    reset()
    if (list.length === 0) return
    const result = list[Math.floor(Math.random() * list.length)]
    if (list.length === 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      choose(result)
      return
    }
    roll(true)
    let i = 0
    timer.current = setInterval(() => {
      if (++i < 12) choose(list[i % list.length])
      else {
        clearInterval(timer.current)
        choose(result)
        roll(false)
      }
    }, 88)
  }
  async function publish() {
    reset()
    wait(true)
    try {
      const res = await fetch('/api/polls', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ games: list.map((g) => g.id) }),
      })
      const data = await res.json()
      if (!res.ok) {
        say(data.error)
        wait(false)
        return
      }
      location.assign('/tonight/poll/' + data.id)
    } catch {
      say('투표를 만들지 못했어요. 잠시 후 다시 시도해 주세요.')
      wait(false)
    }
  }
  return (
    <div className={s.grid}>
      <div className={s.left}>
        <div className={s.controls}>
          <div>
            <b>인원</b>
            {[2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                aria-pressed={n === players}
                onClick={() => {
                  count(n)
                  filterReset()
                }}
              >
                {n}명
              </button>
            ))}
          </div>
          <div>
            <b>시간</b>
            {[30, 60, 120].map((n) => (
              <button
                key={n}
                aria-pressed={minutes === n}
                onClick={() => {
                  duration(n)
                  filterReset()
                }}
              >
                {n === 30 ? '30분' : n === 60 ? '1시간' : '2시간 이상'}
              </button>
            ))}
          </div>
          <div>
            <b>분위기</b>
            {moods.map((m) => (
              <button
                key={m}
                aria-pressed={mood === m}
                onClick={() => {
                  change(m)
                  filterReset()
                }}
              >
                {m || '전체'}
              </button>
            ))}
            <label>
              <input
                type="checkbox"
                checked={free}
                onChange={(e) => {
                  toggle(e.target.checked)
                  filterReset()
                }}
              />
              무료만
            </label>
          </div>
          <div className={s.extra}>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                search(term.trim())
                filterReset()
              }}
              role="search"
            >
              <Search size={17} />
              <input
                type="search"
                value={term}
                onChange={(e) => {
                  type(e.target.value)
                  if (!e.target.value) {
                    search('')
                    filterReset()
                  }
                }}
                placeholder="멀티게임 결과에서 제목 검색"
                aria-label="멀티게임 제목"
                maxLength={80}
              />
              <button type="submit">검색</button>
            </form>
            <label>
              <input
                type="checkbox"
                checked={strict}
                onChange={(e) => {
                  setStrict(e.target.checked)
                  extend(8)
                  reset()
                }}
              />
              인원 정보 있는 게임만
            </label>
          </div>
        </div>
        <div className={s.row} id="matches">
          <h2>{players}명 모임 추천</h2>
          <a className={s.jump} href="#shortlist">
            후보 {list.length}개 · 뽑기 / 투표 ↑
          </a>
        </div>
        <div className={s.scope} aria-live="polite">
          {loading ? (
            <p role="status">Steam에서 멀티게임을 찾고 있어요…</p>
          ) : batch ? (
            <>
              <div>
                <span>
                  {batch.fallback ? '저장된 태그' : 'Steam 한국 상점'}
                  {query ? ' · ' + query : ''} <b>{batch.total.toLocaleString('ko-KR')}개</b>
                </span>
                {pages > 1 && (
                  <button
                    onClick={() =>
                      turn(1 + ((page - 1 + 1 + Math.floor(Math.random() * (pages - 1))) % pages))
                    }
                  >
                    <Shuffle size={16} />
                    다른 게임 추천
                  </button>
                )}
              </div>
              {batch.fallback && (
                <p>
                  Steam 연결이 원활하지 않아 저장된 태그를 사용합니다. 최신 가격과 지원 인원은 상점에서
                  확인하세요. <button onClick={retryNow}>다시 연결</button>
                </p>
              )}
              <p>
                {batch.total > 0 && page <= pages ? (
                  <>
                    {((page - 1) * size + 1).toLocaleString('ko-KR')}~
                    {Math.min(page * size, batch.total).toLocaleString('ko-KR')}번째 게임 중 {games.length}개
                    추천 · 인원 정보 {hasCount}개
                  </>
                ) : (
                  '검색 결과가 없어요.'
                )}
              </p>
              <p>
                시간은 태그와 플레이 방식으로 추정한 모임 길이예요. 인원은 상점 설명과 가이드를 참고하며,
                정보가 없는 게임은 따로 표시해요.
              </p>
            </>
          ) : null}
        </div>
        {loading && (
          <div className={s.loading} aria-hidden>
            <i />
            <i />
          </div>
        )}
        {current?.error && (
          <div className={s.empty} role="alert">
            <p>{current.error}</p>
            <button onClick={retryNow}>
              <RotateCcw size={14} /> 다시 시도
            </button>
          </div>
        )}
        {batch && !games.length && (
          <div className={s.empty}>
            <Settings2 />
            <p>
              {batch.more
                ? '이번 목록에는 맞는 게임이 없어요. 다음 목록을 확인해 보세요.'
                : '조건에 맞는 게임이 없어요.'}
            </p>
            <button
              onClick={() => {
                toggle(false)
                change('')
                duration(60)
                type('')
                search('')
                setStrict(false)
                filterReset()
              }}
            >
              인원만 유지하고 다시 찾기
            </button>
          </div>
        )}
        <div className={s.cards}>
          {games.slice(0, limit).map((g) => {
            const active = list.some((game) => game.id === g.id)
            return (
              <article key={g.id}>
                <div className={s.banner}>
                  <Cover game={g} />
                  <small>
                    {g.price} · {g.mode}
                  </small>
                </div>
                <div className={s.copy}>
                  <h3>{g.title}</h3>
                  <p className={s.spec}>
                    {g.range
                      ? g.source === 'local'
                        ? '로컬 4명'
                        : (g.range[0] === g.range[1] ? g.range[0] : g.range.join('~')) +
                          '명' +
                          (g.source === 'guide' ? ' 추천' : ' · 상점 설명')
                      : '인원 확인 필요'}{' '}
                    · {g.minutes === 30 ? '30분' : g.minutes === 60 ? '1시간' : '2시간 이상'} 권장
                  </p>
                  <b>{g.plan}</b>
                  <p>{g.tip}</p>
                  {!!g.reviews && g.positive !== undefined && (
                    <span className={s.rating}>
                      Steam 긍정 평가 {g.positive}% · {g.reviews.toLocaleString('ko-KR')}건
                    </span>
                  )}
                  <div className={s.row}>
                    <a target="_blank" rel="noreferrer" href={steamUrl(g.id)}>
                      Steam <ArrowUpRight size={15} />
                    </a>
                    <button
                      aria-pressed={active}
                      aria-label={g.title + (active ? ' 후보 빼기' : ' 후보 담기')}
                      disabled={busy || (!active && list.length >= 8)}
                      onClick={() => (active ? adjust(list.filter((game) => game.id !== g.id)) : add(g))}
                    >
                      {active ? <Check size={16} /> : <Plus size={16} />}
                      {active ? '담았어요' : '후보 담기'}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        {batch && (
          <div className={s.next}>
            {games.length > limit && (
              <button className={s.secondary} onClick={() => extend((v) => v + 8)}>
                추천 더 보기 · {limit} / {games.length}
              </button>
            )}
            {pages > 1 && (
              <nav aria-label="Steam 검색 구간">
                <button disabled={page === 1} onClick={() => turn(page - 1, true)}>
                  <ChevronLeft size={16} />
                  이전 100개
                </button>
                <span>
                  {page} / {pages}
                </span>
                <button disabled={!batch.more} onClick={() => turn(page + 1, true)}>
                  다음 100개
                  <ChevronRight size={16} />
                </button>
              </nav>
            )}
          </div>
        )}
      </div>
      <aside className={s.panel} id="shortlist">
        <div className={s.art}>
          <span>GAME NIGHT</span>
          <h2>
            오늘의 후보 <em>{list.length}</em>
            <small> / 8</small>
          </h2>
        </div>
        <div className={s.inside}>
          <div className={s.row}>
            <b>{custom ? '직접 고른 목록' : loading ? '후보 검색 중…' : '추천에서 자동 선택'}</b>
            <button disabled={busy} onClick={() => adjust(custom ? null : [])}>
              {custom ? '추천으로 채우기' : '모두 비우기'}
            </button>
          </div>
          {custom && <p className={s.note}>조건을 바꿔도 직접 담은 후보는 유지돼요.</p>}
          {list.map((g) => (
            <div className={s.item} key={g.id}>
              <Cover game={g} />
              <b>{g.title}</b>
              <button
                disabled={busy}
                aria-label={g.title + ' 삭제'}
                onClick={() => adjust(list.filter((x) => x.id !== g.id))}
              >
                <X size={17} />
              </button>
            </div>
          ))}
          {!custom && list.some((g) => games.find((x) => x.id === g.id && !x.range)) && (
            <p className={s.note}>
              인원 미확인 후보가 있어요. 상점에서 지원 인원을 확인하거나 인원 정보 필터를 켜세요.
            </p>
          )}
          {!busy && list.length < 8 && (
            <GamePicker
              games={games.filter((g) => !list.some((x) => x.id === g.id)).slice(0, 8)}
              select={add}
              placeholder="Steam 전체에서 후보 추가"
            />
          )}
          {winner && (
            <div className={s.winner} aria-live="polite" aria-busy={rolling}>
              <small>{rolling ? '고르는 중…' : '오늘의 한 판'}</small>
              <h3>{winner.title}</h3>
              {!rolling && (
                <div>
                  <Link href={'/community?game=' + winner.id}>파티 찾기 →</Link>
                  <a href={steamUrl(winner.id)} target="_blank" rel="noreferrer">
                    Steam ↗
                  </a>
                </div>
              )}
            </div>
          )}
          {status && <p role="alert">{status}</p>}
          <button className={s.primary} disabled={!list.length || busy || rolling} onClick={draw}>
            <Dices size={20} /> {winner ? '다시 뽑기' : '하나 뽑기'}
          </button>
          <button className={s.secondary} disabled={list.length < 2 || busy || rolling} onClick={publish}>
            <Vote size={19} />
            {busy ? '잠시만요…' : '친구 투표 만들기'}
          </button>
          <p className={s.note}>
            후보 2~8개로 투표를 만들면 링크를 받은 친구들이 로그인 없이 24시간 동안 참여할 수 있어요.
          </p>
        </div>
      </aside>
    </div>
  )
}
