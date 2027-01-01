'use client'
import { apiError, localPath } from '@/lib/locale'
import { optionLabel } from '@/lib/locale'
import { useEnglish } from '@/app/components/Locale'

import { useState, useEffect, useRef } from 'react'
import Link from '@/app/components/Locale'
import {
  Check,
  Plus,
  X,
  Dices,
  Vote,
  ArrowUpRight,
  Settings2,
  Shuffle,
  List,
  Search,
  RotateCcw,
} from 'lucide-react'
import { trackEvent } from '@/lib/analytics'
import { GamePicker, Cover } from '../community/GamePicker'
import { type Game, isAppId } from '@/lib/community'
import { steamUrl } from '@/lib/tonight'
import { type Batch, moods } from '@/lib/party-finder'
import Remaining from './Remaining'
import s from './night.module.css'

export default function Picker() {
  const en = useEnglish()

  const [players, count] = useState(0)
  const [minutes, duration] = useState(120)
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
    if (p.get('free') === '1') toggle(true)
    const time = Number(p.get('minutes'))
    if (time === 30 || time === 60) duration(time)
    if (p.get('strict') === '0') setStrict(false)
    const title = p.get('q')?.slice(0, 80)
    if (title) {
      type(title)
      search(title)
    }
    const style = p.get('mood')
    if (style && moods.includes(style)) change(style)
    const games = p.get('games')?.split(',')
    if (!games?.length || games.length > 8 || !games.every(isAppId)) return
    const cancel = new AbortController()
    setCustom([])
    wait(true)
    fetch((en ? '/api/polls?lang=en&games=' : '/api/polls?games=') + games.join(','), {
      signal: cancel.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const data = await res.json()
        if (cancel.signal.aborted) return
        setCustom(data.games)
        if (data.games.length < games.length)
          say(
            en ? 'We left out games unavailable on the store.' : '상점에서 확인할 수 없는 게임은 제외했어요.',
          )
      })
      .catch(() => {
        if (!cancel.signal.aborted)
          say(
            en
              ? 'Couldn’t load your shortlist. Try adding games by search.'
              : '후보를 불러오지 못했어요. 검색으로 추가해 보세요.',
          )
      })
      .finally(() => {
        if (!cancel.signal.aborted) {
          wait(false)
          if (location.hash === '#shortlist')
            requestAnimationFrame(() => document.getElementById('shortlist')?.scrollIntoView())
        }
      })
    return () => cancel.abort()
  }, [en])
  useEffect(() => () => clearInterval(timer.current), [])
  const [strict, setStrict] = useState(true)
  const [term, type] = useState('')
  const [query, search] = useState('')
  const [retry, refresh] = useState(0)
  const [state, receive] = useState<{ key: string; batch?: Batch; error?: string }>()
  const key = new URLSearchParams({
    lang: en ? 'en' : 'ko',
    players: String(players),
    minutes: String(minutes),
    strict: strict ? '1' : '0',
    mood,
    free: free ? '1' : '0',
    q: query,
  }).toString()
  // Carry filters and explicitly selected games over only when switching languages.
  useEffect(() => {
    const carry = (event: Event) => {
      const params = (event as CustomEvent<URLSearchParams>).detail
      const defaults: Record<string, string> = {
        players: '0',
        minutes: '120',
        strict: '1',
        mood: '',
        free: '0',
        q: '',
      }
      for (const [k, v] of new URLSearchParams(key)) {
        if (k === 'lang') continue
        if (v === defaults[k]) params.delete(k)
        else params.set(k, v)
      }
      if (custom?.length) params.set('games', custom.map((g) => g.id).join(','))
      else if (custom) params.delete('games')
    }
    window.addEventListener('guildeline:localize', carry)
    return () => window.removeEventListener('guildeline:localize', carry)
  }, [key, custom])
  const current = state?.key === key ? state : null
  const batch = current?.batch
  const loading = !current
  const [expanded, expand] = useState<Batch>()
  const remaining = batch ? batch.total - batch.games.length : 0
  const open = !!batch && expanded === batch && remaining > 0
  const reveal = () => {
    if (open) {
      const el = document.getElementById('remaining-games')
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'start' })
    } else expand(batch)
  }
  const close = () => {
    expand(undefined)
    document.getElementById('browse-remaining')?.focus({ preventScroll: true })
    document.getElementById('recommendations')?.scrollIntoView({ block: 'start' })
  }
  useEffect(() => {
    const abort = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/tonight?' + key, {
          signal: abort.signal,
          cache: 'no-store',
        })
        const body = await res.json()
        if (!abort.signal.aborted)
          receive(res.ok ? { key, batch: body } : { key, error: apiError(body.error, en) })
      } catch {
        if (!abort.signal.aborted)
          receive({
            key,
            error: en
              ? 'Couldn’t reach the catalog. Try again.'
              : '목록에 연결할 수 없어요. 다시 시도해 주세요.',
          })
      }
    }, 150)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [key, retry, en])
  const games = batch?.games ?? []
  const list = custom ?? games.slice(0, 3)
  const reset = () => {
    clearInterval(timer.current)
    roll(false)
    choose(undefined)
    say('')
  }
  function retryNow(scroll = false) {
    reset()
    if (scroll)
      document
        .getElementById(window.matchMedia('(max-width:780px)').matches ? 'recommendations' : 'matches')
        ?.scrollIntoView({ block: 'start' })
    receive(undefined)
    refresh((n) => n + 1)
  }
  const adjust = (next: Game[] | null) => {
    reset()
    setCustom(next)
  }
  function add(game: Game) {
    if (list.some((g) => g.id === game.id)) {
      say(en ? 'Already on the list.' : '이미 담은 게임이에요.')
      return
    }
    if (list.length >= 8) {
      say(
        en
          ? 'Remove a game first. You can add up to eight.'
          : '후보는 최대 8개예요. 다른 게임을 먼저 빼 주세요.',
      )
      return
    }
    trackEvent('shortlist_add', { game_id: game.id })
    adjust([...list, game])
  }
  function toggleCandidate(game: Game) {
    if (list.some((g) => g.id === game.id)) adjust(list.filter((g) => g.id !== game.id))
    else add(game)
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
      const res = await fetch(en ? '/api/polls?lang=en' : '/api/polls', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ games: list.map((g) => g.id) }),
      })
      const data = await res.json()
      if (!res.ok) {
        say(apiError(data.error, en)!)
        wait(false)
        return
      }
      trackEvent('poll_created', { candidate_count: list.length, transport_type: 'beacon' })
      location.assign(localPath('/tonight/poll/' + data.id, en))
    } catch {
      say(
        en ? 'Couldn’t create poll. Try again later.' : '투표를 만들지 못했어요. 잠시 후 다시 시도해 주세요.',
      )
      wait(false)
    }
  }
  return (
    <div className={s.grid}>
      <div className={s.left}>
        <div className={s.controls}>
          <div>
            <b>{en ? 'Players' : '인원'}</b>
            {[0, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                aria-pressed={n === players}
                onClick={() => {
                  count(n)
                  reset()
                }}
              >
                {n ? (en ? n : n + '명') : en ? 'All' : '전체'}
              </button>
            ))}
          </div>
          <div>
            <b>{en ? 'Time' : '시간'}</b>
            {[30, 60, 120].map((n) => (
              <button
                key={n}
                aria-pressed={minutes === n}
                onClick={() => {
                  duration(n)
                  reset()
                }}
              >
                {n === 30
                  ? en
                    ? '30 min'
                    : '30분 이내'
                  : n === 60
                    ? en
                      ? '1 hour'
                      : '1시간 이내'
                    : en
                      ? 'Any'
                      : '제한 없음'}
              </button>
            ))}
          </div>
          <div>
            <b>{en ? 'Style' : '분위기'}</b>
            {moods.map((m) => (
              <button
                key={m}
                aria-pressed={mood === m}
                onClick={() => {
                  change(m)
                  reset()
                }}
              >
                {optionLabel(m, en) || (en ? 'All' : '전체')}
              </button>
            ))}
            <label>
              <input
                type="checkbox"
                checked={free}
                onChange={(e) => {
                  toggle(e.target.checked)
                  reset()
                }}
              />
              {en ? 'Free only' : '무료만'}
            </label>
          </div>
          <div className={s.extra}>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                search(term.trim())
                reset()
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
                    reset()
                  }
                }}
                placeholder={en ? 'Search by title or AppID' : '게임 제목 또는 AppID 검색'}
                aria-label={en ? 'Game title' : '멀티게임 제목'}
                maxLength={80}
              />
              <button type="submit">{en ? 'Search' : '검색'}</button>
            </form>
            {players > 0 && (
              <label>
                <input
                  type="checkbox"
                  checked={!strict}
                  onChange={(e) => {
                    setStrict(!e.target.checked)
                    reset()
                  }}
                />
                {en ? 'Include unknown player limits' : '인원 미확인 게임도 포함'}
              </label>
            )}
          </div>
        </div>
        <div className={s.row} id="matches">
          <h2>
            {players
              ? players + (en ? ' players · picks' : '명 모임 추천')
              : en
                ? 'Random picks'
                : '오늘의 랜덤 추천'}
          </h2>
          <a className={s.jump} href="#shortlist">
            {en ? 'Shortlist' : '후보'} {list.length}
            {en ? ' · draw / vote ↑' : '개 · 뽑기 / 투표 ↑'}
          </a>
        </div>
        <div className={s.scope} id="recommendations" aria-live="polite">
          {loading ? (
            <p role="status">
              {en ? 'Drawing from all matching games…' : '조건에 맞는 게임 전체에서 뽑고 있어요…'}
            </p>
          ) : batch ? (
            <>
              <div>
                <span>
                  {batch.catalog.toLocaleString(en ? 'en-US' : 'ko-KR')}
                  {en ? ' games ·' : '개 중'}{' '}
                  <b>
                    {batch.total.toLocaleString(en ? 'en-US' : 'ko-KR')}
                    {en ? ' games' : '개'}
                  </b>{' '}
                  {en ? ' match' : '일치'}
                </span>
                {batch.total > 1 && (
                  <div className={s.actions}>
                    <button onClick={() => retryNow()}>
                      <Shuffle size={16} />
                      {en ? 'Shuffle' : '다시 추천받기'}
                    </button>
                    {remaining > 0 && (
                      <button
                        id="browse-remaining"
                        className={s.browse}
                        onClick={reveal}
                        aria-expanded={open}
                        aria-controls={open ? 'remaining-games' : undefined}
                      >
                        <List size={17} />
                        {en ? 'Browse remaining games' : '남은 게임 보기'}
                      </button>
                    )}
                  </div>
                )}
              </div>
              {batch.total > 0 && (
                <p>
                  {batch.total > games.length
                    ? (en ? 'Random picks from all matches · ' : '조건에 맞는 전체 목록에서 ') +
                      games.length +
                      (en ? ' games.' : '개를 무작위로 뽑았어요.')
                    : en
                      ? 'Showing all matches.'
                      : '조건에 맞는 게임을 모두 표시했어요.'}{' '}
                  {players > 0 && strict
                    ? en
                      ? 'Games with unknown limits are hidden.'
                      : '인원 미확인 게임은 제외했어요.'
                    : ''}
                </p>
              )}
              <p>
                {en
                  ? 'Player limits come from store descriptions, tags and guides. Times are suggested session lengths.'
                  : '인원은 상점 설명과 태그, 가이드를 참고해요. 시간은 한 번 모여서 즐기기 좋은 길이를 추정한 값이에요.'}
              </p>
              {batch.fallback && (
                <p>
                  {en
                    ? 'Some Steam details are unavailable. Check the store for current prices.'
                    : 'Steam 상세 정보를 일부 불러오지 못했어요. 최신 가격은 상점에서 확인하세요.'}
                </p>
              )}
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
            <button onClick={() => retryNow()}>
              <RotateCcw size={14} /> {en ? 'Retry' : '다시 시도'}
            </button>
          </div>
        )}
        {batch && !games.length && (
          <div className={s.empty}>
            <Settings2 />
            <p>
              {en
                ? 'No matches. Try another group size or time.'
                : '조건에 맞는 게임이 없어요. 인원이나 시간을 넓혀 보세요.'}
            </p>
            <button
              onClick={() => {
                toggle(false)
                change('')
                duration(120)
                type('')
                search('')
                setStrict(true)
                count(0)
                reset()
              }}
            >
              {en ? 'Reset filters' : '모든 조건 초기화'}
            </button>
          </div>
        )}
        <div className={s.cards}>
          {games.map((g) => {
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
                  <h3>
                    <Link prefetch={false} href={'/games/' + g.id}>
                      {g.title}
                    </Link>
                  </h3>
                  <p className={s.spec}>
                    {g.range
                      ? g.source === 'local'
                        ? en
                          ? '4 local players'
                          : '로컬 4명'
                        : (g.range[0] === g.range[1] ? g.range[0] : g.range.join('~')) +
                          (en ? ' players' : '명') +
                          (g.source === 'guide'
                            ? en
                              ? ' suggested'
                              : ' 추천'
                            : en
                              ? ' · store description'
                              : ' · 상점 설명')
                      : en
                        ? 'Check player count'
                        : '인원 확인 필요'}{' '}
                    ·{' '}
                    {g.minutes === 30
                      ? en
                        ? '30 min'
                        : '30분'
                      : g.minutes === 60
                        ? en
                          ? '1 hour'
                          : '1시간'
                        : en
                          ? '2+ hours'
                          : '2시간 이상'}{' '}
                    {en ? 'session' : '권장'}
                  </p>
                  <b>{g.plan}</b>
                  <p>{g.tip}</p>
                  {!!g.reviews && g.positive !== undefined && (
                    <span className={s.rating}>
                      {en ? 'Steam positive' : 'Steam 긍정 평가'} {g.positive}% ·{' '}
                      {g.reviews.toLocaleString(en ? 'en-US' : 'ko-KR')}
                      {en ? ' reviews' : '건'}
                    </span>
                  )}
                  <div className={s.row}>
                    <a target="_blank" rel="noreferrer" href={steamUrl(g.id)}>
                      Steam <ArrowUpRight size={15} />
                    </a>
                    <button
                      aria-pressed={active}
                      aria-label={
                        g.title +
                        (active ? (en ? ' Remove' : ' 후보 빼기') : en ? ' Shortlist' : ' 후보 담기')
                      }
                      disabled={busy || (!active && list.length >= 8)}
                      onClick={() => toggleCandidate(g)}
                    >
                      {active ? <Check size={16} /> : <Plus size={16} />}
                      {active ? (en ? 'Added' : '담았어요') : en ? 'Shortlist' : '후보 담기'}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        {batch && batch.total > 1 && (
          <div className={s.next}>
            {remaining > 0 && !open && (
              <button className={s.primary} onClick={reveal}>
                <List size={18} /> {en ? 'More games' : '남은 게임'}{' '}
                {remaining.toLocaleString(en ? 'en-US' : 'ko-KR')}
                {en ? ' to browse' : '개 보기'}
              </button>
            )}
            <button className={s.secondary} onClick={() => retryNow(true)}>
              <Shuffle size={17} /> {en ? 'Shuffle with these filters' : '같은 조건으로 다시 추천받기'}
            </button>
          </div>
        )}
        {open && (
          <Remaining
            filters={key}
            excluded={games.map((g) => g.id).join(',')}
            total={remaining}
            list={list}
            busy={busy}
            toggle={toggleCandidate}
            close={close}
          />
        )}
      </div>
      <aside className={s.panel} id="shortlist">
        <div className={s.art}>
          <span>GAME NIGHT</span>
          <h2>
            {en ? 'Shortlist' : '오늘의 후보'} <em>{list.length}</em>
            <small> / 8</small>
          </h2>
        </div>
        <div className={s.inside}>
          <div className={s.row}>
            <b>
              {custom
                ? en
                  ? 'Your choices'
                  : '직접 고른 목록'
                : loading
                  ? en
                    ? 'Loading choices…'
                    : '후보 검색 중…'
                  : en
                    ? 'Auto-selected'
                    : '추천에서 자동 선택'}
            </b>
            <button disabled={busy} onClick={() => adjust(custom ? null : [])}>
              {custom ? (en ? 'Use suggestions' : '추천으로 채우기') : en ? 'Clear all' : '모두 비우기'}
            </button>
          </div>
          {custom && (
            <p className={s.note}>
              {en
                ? 'Your picks stay on the list when you change pages or filters.'
                : '페이지나 조건을 바꿔도 직접 담은 후보는 유지돼요.'}
            </p>
          )}
          {list.map((g) => (
            <div className={s.item} key={g.id}>
              <Cover game={g} />
              <b>{g.title}</b>
              <button
                disabled={busy}
                aria-label={g.title + (en ? ' Delete' : ' 삭제')}
                onClick={() => adjust(list.filter((x) => x.id !== g.id))}
              >
                <X size={17} />
              </button>
            </div>
          ))}
          {!custom && list.some((g) => games.find((x) => x.id === g.id && !x.range)) && (
            <p className={s.note}>
              {en
                ? 'Some player limits are unknown. Check Steam before deciding.'
                : '인원 미확인 후보가 있어요. Steam 상점에서 지원 인원을 확인하세요.'}
            </p>
          )}
          {!busy && list.length < 8 && (
            <GamePicker
              games={games.filter((g) => !list.some((x) => x.id === g.id)).slice(0, 8)}
              select={add}
              placeholder={en ? 'Add from all of Steam' : 'Steam 전체에서 후보 추가'}
            />
          )}
          {winner && (
            <div className={s.winner} aria-live="polite" aria-busy={rolling}>
              <small>
                {rolling ? (en ? 'Choosing…' : '고르는 중…') : en ? 'Tonight’s game' : '오늘의 한 판'}
              </small>
              <h3>{winner.title}</h3>
              {!rolling && (
                <div>
                  <Link href={'/community?game=' + winner.id}>{en ? 'Find teammates →' : '파티 찾기 →'}</Link>
                  <a href={steamUrl(winner.id)} target="_blank" rel="noreferrer">
                    Steam ↗
                  </a>
                </div>
              )}
            </div>
          )}
          {status && <p role="alert">{status}</p>}
          <button className={s.primary} disabled={!list.length || busy || rolling} onClick={draw}>
            <Dices size={20} />{' '}
            {winner
              ? en
                ? 'Pick again'
                : '후보에서 다시 뽑기'
              : en
                ? 'Pick one at random'
                : '후보에서 하나 뽑기'}
          </button>
          <button className={s.secondary} disabled={list.length < 2 || busy || rolling} onClick={publish}>
            <Vote size={19} />
            {busy ? (en ? 'One moment…' : '잠시만요…') : en ? 'Start a poll' : '친구 투표 만들기'}
          </button>
          <p className={s.note}>
            {en
              ? 'Add 2–8 games and send friends a link. They can vote for 24 hours without signing in.'
              : '후보 2~8개로 투표를 만들면 링크를 받은 친구들이 로그인 없이 24시간 동안 참여할 수 있어요.'}
          </p>
        </div>
      </aside>
    </div>
  )
}
