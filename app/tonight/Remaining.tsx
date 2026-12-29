'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Plus,
  RotateCcw,
} from 'lucide-react'
import { Cover } from '../community/GamePicker'
import type { Game } from '@/lib/community'
import { steamUrl } from '@/lib/tonight'
import { type RemainingPage, remainingSize } from '@/lib/remaining-games'
import type { Title } from '@/lib/party-finder'
import s from './night.module.css'

type Props = {
  filters: string
  excluded: string
  total: number
  list: Game[]
  busy: boolean
  toggle: (game: Game) => void
  close: () => void
}
function members(game: Title) {
  if (!game.range) return '인원 확인 필요'
  if (game.source === 'local') return '로컬 4명'
  const [a, b] = game.range
  return (a === b ? String(a) : a + '~' + b) + '명'
}

function Pages({
  page,
  count,
  go,
  label,
}: {
  page: number
  count: number
  go: (n: number) => void
  label: string
}) {
  if (count < 2) return null
  return (
    <nav className={s.pages} aria-label={label}>
      <button aria-label="첫 페이지" disabled={page === 1} onClick={() => go(1)}>
        <ChevronsLeft size={17} />
      </button>
      <button aria-label="이전 페이지" disabled={page === 1} onClick={() => go(page - 1)}>
        <ChevronLeft size={17} />
      </button>
      <form
        key={page}
        onSubmit={(e) => {
          e.preventDefault()
          const n = Number(new FormData(e.currentTarget).get('page'))
          if (Number.isInteger(n) && n >= 1 && n <= count) go(n)
        }}
      >
        <input
          type="number"
          name="page"
          aria-label="이동할 페이지"
          min={1}
          max={count}
          defaultValue={page}
          inputMode="numeric"
          required
        />
        <span>/ {count.toLocaleString('ko-KR')}</span>
        <button type="submit">이동</button>
      </form>
      <button aria-label="다음 페이지" disabled={page === count} onClick={() => go(page + 1)}>
        <ChevronRight size={17} />
      </button>
      <button aria-label="마지막 페이지" disabled={page === count} onClick={() => go(count)}>
        <ChevronsRight size={17} />
      </button>
    </nav>
  )
}

export default function Remaining({ filters, excluded, total, list, busy, toggle, close }: Props) {
  const [page, go] = useState(1)
  const [order, sort] = useState('title')
  const [retry, refresh] = useState(0)
  const [state, receive] = useState<{ key: string; data?: RemainingPage; error?: boolean }>()
  const root = useRef<HTMLElement>(null)
  const query = new URLSearchParams(filters)
  query.set('exclude', excluded)
  query.set('page', String(page))
  query.set('order', order)
  const key = query.toString()
  const active = state?.key === key ? state : null
  const result = active?.data
  const remaining = result?.total ?? total
  const count = Math.max(1, Math.ceil(remaining / remainingSize))
  const offset = (page - 1) * remainingSize
  useEffect(() => {
    root.current?.focus({ preventScroll: true })
    root.current?.scrollIntoView({ block: 'start' })
    const abort = new AbortController()
    fetch('/api/tonight?' + key, { cache: 'no-store', signal: abort.signal })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const data: RemainingPage = await res.json()
        if (abort.signal.aborted) return
        if (!data.games.length && page > 1) {
          go(1)
          return
        }
        receive({ key, data })
      })
      .catch(() => {
        if (!abort.signal.aborted) receive({ key, error: true })
      })
    return () => abort.abort()
  }, [key, page, retry])
  const navigation = { page, count, go }
  return (
    <section
      className={s.remaining}
      id="remaining-games"
      aria-labelledby="remaining-title"
      tabIndex={-1}
      ref={root}
    >
      <div className={s.remHead}>
        <h2 id="remaining-title">
          남은 게임 <em>{remaining.toLocaleString('ko-KR')}</em>
        </h2>
        <button onClick={close}>
          <ArrowUp size={16} />
          추천으로 돌아가기
        </button>
      </div>
      <div className={s.remBar}>
        <span aria-live="polite">
          {result && remaining > 0
            ? (offset + 1).toLocaleString('ko-KR') +
              '–' +
              (offset + result.games.length).toLocaleString('ko-KR') +
              '번째 · '
            : null}
          처음 추천한 8개 제외
        </span>
        <select
          aria-label="남은 게임 정렬"
          value={order}
          onChange={(e) => {
            sort(e.target.value)
            go(1)
          }}
        >
          <option value="title">게임명순</option>
          <option value="recent">AppID 높은 순</option>
          <option value="oldest">AppID 낮은 순</option>
        </select>
      </div>
      <Pages {...navigation} label="남은 게임 페이지 상단" />
      {!active && (
        <p className={s.remWait} role="status">
          남은 게임을 불러오고 있어요…
        </p>
      )}
      {active?.error && (
        <div role="alert" className={s.empty}>
          <p>목록을 불러오지 못했어요.</p>
          <button
            onClick={() => {
              receive(undefined)
              refresh((x) => x + 1)
            }}
          >
            <RotateCcw size={15} /> 다시 시도
          </button>
        </div>
      )}
      {result?.fallback && <p className={s.note}>일부 게임의 가격과 평가는 Steam에서 확인해 주세요.</p>}
      {result && remaining === 0 && <p className={s.note}>현재 조건에 맞는 게임을 모두 봤어요.</p>}
      {result && (
        <ul className={s.remList}>
          {result.games.map((g) => {
            const selected = list.some((game) => game.id === g.id)
            return (
              <li key={g.id}>
                <a href={steamUrl(g.id)} target="_blank" rel="noreferrer">
                  <Cover game={g} />
                  <div>
                    <strong>
                      {g.title} <ArrowUpRight size={14} />
                    </strong>
                    <span>
                      {g.price} · {members(g)} · {g.mode}
                    </span>
                    <small>
                      {g.minutes === 30 ? '30분' : g.minutes === 60 ? '1시간' : '2시간 이상'} 권장
                      {g.plan !== g.mode ? ' · ' + g.plan : ''}
                      {g.reviews && g.positive !== undefined
                        ? ' · 긍정 ' + g.positive + '% (' + g.reviews.toLocaleString('ko-KR') + '건)'
                        : ''}
                    </small>
                  </div>
                </a>
                <button
                  aria-label={g.title + (selected ? ' 후보 빼기' : ' 후보 담기')}
                  aria-pressed={selected}
                  onClick={() => toggle(g)}
                  disabled={busy || (!selected && list.length >= 8)}
                >
                  {selected ? <Check size={16} /> : <Plus size={16} />}
                  <span>{selected ? '담았어요' : '후보 담기'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {result && <Pages {...navigation} label="남은 게임 페이지 하단" />}
      <div className={s.remFoot}>
        <a href="#shortlist">후보 {list.length}개 · 뽑기 / 투표 ↑</a>
        <button onClick={close}>목록 접기</button>
      </div>
    </section>
  )
}
