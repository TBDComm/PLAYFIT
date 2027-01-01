'use client'
import { useEnglish } from '@/app/components/Locale'
import { useEffect, useRef, useState } from 'react'
import { Gamepad2, Search, X, ChevronRight } from 'lucide-react'
import { type Game, isAppId } from '@/lib/community'
import { getIndex, findTitles } from '@/lib/steam-index'
import s from './community.module.css'

export function Cover({ game }: { game: Game }) {
  const [failed, setFailed] = useState('')
  const img = 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + game.id + '/header.jpg'
  const primary = game.image?.includes('/header') ? game.image : img
  const fallback = primary === img ? game.image : img
  const src = failed === primary ? fallback : primary
  return (
    <span className={s.cover}>
      {!src || failed === fallback ? (
        <Gamepad2 size={25} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(src)} />
      )}
    </span>
  )
}
type Props = { games: Game[]; select: (g: Game) => void; placeholder?: string }

export function GamePicker({ games, select, placeholder: hint }: Props) {
  const en = useEnglish()
  const placeholder = hint ?? (en ? 'Search Steam by title or AppID' : 'Steam 게임 이름 또는 AppID 검색')

  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [hits, setHits] = useState<Game[]>()
  const [error, setError] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('focusin', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('focusin', close)
    }
  }, [open])
  useEffect(() => {
    const q = query.trim()
    if (!q || !open) return
    const abort = new AbortController(),
      signal = abort.signal
    async function search() {
      const found = new Map<number, Game>()
      let ok = false
      try {
        const res = await fetch(
          (en ? '/api/catalog?lang=en&mode=all&q=' : '/api/catalog?mode=all&q=') + encodeURIComponent(q),
          { signal },
        )
        if (res.ok) {
          const rows: Game[] = (await res.json()).items
          for (const g of rows) found.set(g.id, g)
          ok = true
        }
      } catch {}
      if (signal.aborted) return
      if (found.size && !isAppId(q)) setHits([...found.values()])
      if (found.size < 8 || isAppId(q)) {
        try {
          const meta = await (await fetch('/steam-index/index.json', { signal })).json()
          const list = await getIndex(meta)
          if (signal.aborted) return
          for (const [id, title] of findTitles(list, q).slice(0, 40))
            if (!found.has(id)) found.set(id, { id, title })
          ok = true
        } catch {}
      }
      if (signal.aborted) return
      const rows = [...found.values()]
      if (isAppId(q)) rows.sort((a, b) => Number(b.id === Number(q)) - Number(a.id === Number(q)))
      setHits(rows)
      setError(!ok)
    }
    const timer = setTimeout(search, 300)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [open, query, en])
  function pick(g: Game) {
    setOpen(false)
    setQuery('')
    setHits(undefined)
    select(g)
  }
  const results = query.trim() ? hits : games
  return (
    <div
      ref={root}
      className={s.search}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.preventDefault()
          setOpen(false)
        }
      }}
    >
      <Search size={18} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={100}
        value={query}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
          setHits(undefined)
          setError(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            if (open && results?.length && query.trim()) pick(results[0])
          }
        }}
      />
      {open && (
        <button type="button" aria-label={en ? 'Close search' : '검색 닫기'} onClick={() => setOpen(false)}>
          <X size={16} />
        </button>
      )}
      {open && (
        <div className={s.hits}>
          {!results ? (
            <p>{en ? 'Searching Steam…' : 'Steam에서 찾고 있어요…'}</p>
          ) : !results.length ? (
            <p>
              {error
                ? en
                  ? 'Search failed. Please try again.'
                  : '검색을 불러오지 못했어요.'
                : query
                  ? en
                    ? 'Try another title or the game’s AppID.'
                    : '다른 이름이나 영문명으로 검색해 보세요.'
                  : en
                    ? 'Enter a game title.'
                    : '게임 이름을 입력하세요.'}
            </p>
          ) : (
            results.map((g) => (
              <button type="button" key={g.id} onClick={() => pick(g)}>
                <Cover key={g.id} game={g} />
                <span>
                  {g.title}
                  <small>AppID {g.id}</small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
