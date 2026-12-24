'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { ArrowUpRight, ChevronLeft, ChevronRight, Gamepad2, Search, X } from 'lucide-react'
import styles from '../discovery.module.css'

type Game = {id: number; title: string; image?: string; tags?: string[]}
type Index = {count: number; chunks: number; date: string}
type Title = [number, string]
type Page = {items: Game[]; more: boolean; fallback?: boolean; error?: string}
const filters = [['all', '전체'], ['multi', '멀티플레이'], ['coop', '협동'], ['free', '무료'], ['index', '전체 목록']]
const norm = (s: string) => s.toLowerCase().replace(/[\s.:™®'’-]+/g, '')
let cachedIndex: Promise<Title[]> | undefined
async function getIndex(index: Index) {
  if (!cachedIndex) {
    cachedIndex = Promise.all(Array.from({length:index.chunks}, async (_,i) => {
      const res = await fetch('/steam-index/' + i + '.json?v=' + index.date)
      if (!res.ok) throw Error()
      return await res.json() as Title[]
    })).then(rows => {
      const items = rows.flat()
      if (items.length !== index.count) throw Error()
      return items
    }).catch(e => { cachedIndex = undefined; throw e })
  }
  return cachedIndex
}

function findTitles(list: Title[], q: string) {
  const key = norm(q)
  if (!key) return list
  const exact: Title[] = [], prefix: Title[] = [], other: Title[] = []
  for (const row of list) {
    const title = norm(row[1])
    if (String(row[0]) === key || title === key) exact.push(row)
    else if (title.startsWith(key)) prefix.push(row)
    else if (title.includes(key)) other.push(row)
  }
  return [...exact, ...prefix, ...other]
}

function Card({g}: {g: Game}) {
  const [broken, setBroken] = useState(0)
  const store = 'https://store.steampowered.com/app/' + g.id + '/'
  return <article className={styles.card}>
    <a href={store} target="_blank" rel="noreferrer" className={styles.art} aria-label={g.title + ' Steam 상점 열기'}>
      {broken === 0 || (broken === 1 && g.image) ?
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" alt="" referrerPolicy="no-referrer" onError={() => setBroken(b => b + 1)}
          src={broken ? g.image : 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + g.id + '/header.jpg'} />
        : <Gamepad2 size={36} />}
    </a>
    <div className={styles.caption}>
      <h3 title={g.title}>{g.title}</h3>
      <p>{g.tags?.length ? g.tags.join(' · ') : 'Steam · AppID ' + g.id}</p>
      <div>
        {g.tags && <Link prefetch={false} href={'/games/' + g.id}>비슷한 게임</Link>}
        <a href={store} target="_blank" rel="noreferrer">Steam <ArrowUpRight size={15}/></a>
      </div>
    </div>
  </article>
}

export default function SteamShelf() {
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
    fetch('/steam-index/index.json').then(r => r.ok ? r.json() : null)
      .then(meta => { if (meta?.count && meta?.chunks) setIndex(meta) }).catch(() => {})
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
        setData({items: rows.slice((page-1)*24,page*24).map(([id,title])=>({id,title})), more: rows.length > page*24})
      } else {
        const res = await fetch('/api/catalog?' + new URLSearchParams({q:q.trim(), mode, page:String(page)}), { signal:abort.signal })
        const result = await res.json() as Page
        if (!res.ok || !Array.isArray(result.items)) throw Error()
        if (result.fallback && mode === 'all' && q.trim() && page === 1 && index && !result.more) {
          const list = await getIndex(index).catch(() => [])
          if (abort.signal.aborted) return
          const byId = new Map(result.items.map(g=>[g.id,g]))
          for (const [id,title] of findTitles(list,q).slice(0,24)) {
            if (!byId.has(id)) byId.set(id, {id,title})
          }
          result.items = [...byId.values()]
        }
        if (!abort.signal.aborted) setData(result)
      }
    }
    const timer = setTimeout(() => load().catch(() => {
      if (!abort.signal.aborted) setData({items:[], more:false, error:'게임 목록을 불러오지 못했어요.'})
    }), q ? 340 : 0)
    return () => { clearTimeout(timer); abort.abort() }
  }, [q, mode, index, page, attempt])
  function turn(next:number) {
    go(next)
    top.current?.scrollIntoView({block:'start'})
  }
  function change(text:string) { query(text); go(1) }
  return <section id="explore" ref={top} className={styles.shelf}>
    <div className={styles.titleRow}>
      <h2><Gamepad2 aria-hidden /> Steam 게임 탐색</h2>
      <label className={styles.search}>
        <Search size={20}/>
        <input type="search" maxLength={100} aria-label="Steam 게임 검색" placeholder={mode === 'index' ? '게임 이름 또는 AppID' : 'Steam에서 게임 이름 검색'} value={q} onChange={e=>change(e.target.value)} />
        {q && <button aria-label="검색 지우기" onClick={()=>change('')}><X size={17}/></button>}
      </label>
    </div>
    <div className={styles.filterRow}>
      <div className={styles.filters}>
        {filters.filter(([value])=>value !== 'index' || index).map(([value,label]) =>
          <button key={value} aria-pressed={mode===value} onClick={()=>{choose(value);go(1)}}>{label}</button>)}
      </div>
      <span aria-live="polite">{mode === 'index' && index
        ? index.date + ' 기준' + (data && !data.error ? ' · ' + total.toLocaleString('ko-KR') + '개' : '')
        : data?.fallback ? '길드라인 보관 목록' : 'Steam 한국 상점'}</span>
    </div>
    {!data ? <div className={styles.grid} role="status" aria-label="게임 불러오는 중">
      {Array.from({length:4},(_,i)=><div key={i} className={styles.placeholder}/>)}
    </div> : data.error ? <div role="alert" className={styles.hint}>{data.error} <button onClick={()=>retry(n=>n+1)}>다시 시도</button></div>
      : !data.items.length ? <div role="status" className={styles.hint}>
        {page > 1 ? '마지막 페이지입니다.' : '일치하는 게임이 없어요. 영문 이름으로 검색해 보세요.'}
        {index && mode !== 'index' && <button onClick={()=>{choose('index');go(1)}}>전체 목록에서 찾기</button>}
      </div> : <div className={styles.grid}>{data.items.slice(0, limit).map(g=><Card key={g.id} g={g}/>)}</div>}
    {data && <div className={styles.pager}>
      {mode === 'all' && !!q.trim() && index && <button onClick={()=>{choose('index');turn(1)}}>전체 목록에서 검색</button>}
      {page > 1 && <button onClick={()=>turn(page-1)}><ChevronLeft size={16}/>이전</button>}
      {page > 1 && <span>{page} 페이지</span>}
      {limit < data.items.length && <button onClick={()=>setLimit(n=>n+8)}>더 보기</button>}
      {data.more && <button onClick={()=>turn(page+1)}>다음 페이지<ChevronRight size={16}/></button>}
    </div>}
  </section>
}
