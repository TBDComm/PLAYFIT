'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { Check, Plus, X, Dices, Vote, ArrowUpRight, Settings2 } from 'lucide-react'
import { GamePicker, Cover } from '../community/GamePicker'
import { type Game, isAppId } from '@/lib/community'
import { picks, options, steamUrl } from '@/lib/tonight'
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
  const games = options(players, minutes, mood, free)
  const list = custom ?? games.slice(0, 3)
  const reset = () => {
    clearInterval(timer.current)
    roll(false)
    choose(undefined)
    say('')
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
                  reset()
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
                  reset()
                }}
              >
                {n === 30 ? '30분' : n === 60 ? '1시간' : '2시간 이상'}
              </button>
            ))}
          </div>
          <div>
            <b>분위기</b>
            {['', '협동', '대결', '느긋하게'].map((m) => (
              <button
                key={m}
                aria-pressed={mood === m}
                onClick={() => {
                  change(m)
                  reset()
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
                  reset()
                }}
              />
              무료만
            </label>
          </div>
        </div>
        <div className={s.row}>
          <h2>
            {players}명이 즐길 게임 <em>{games.length}</em>
          </h2>
          <a className={s.jump} href="#shortlist">
            후보 {list.length}개 · 뽑기 / 투표 ↑
          </a>
        </div>
        <p className={s.note}>
          직접 고른 {picks.length}개 게임 중 조건에 맞는 추천입니다. 시간은 한 모임의 권장 길이예요. 다른
          게임은 Steam 검색으로 직접 담아 보세요.
        </p>
        {!games.length && (
          <div className={s.empty}>
            <Settings2 />
            <p>이 조건에 맞는 추천이 없어요.</p>
            <button
              onClick={() => {
                toggle(false)
                change('')
                duration(60)
                reset()
              }}
            >
              인원만 유지하고 다시 찾기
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
                    {g.free ? '무료' : '유료'} · {g.mood}
                  </small>
                </div>
                <div className={s.copy}>
                  <h3>{g.title}</h3>
                  <p className={s.spec}>
                    {g.min === g.max ? g.min : g.min + '~' + g.max}명　·　
                    {g.minutes === 30 ? '30분' : g.minutes / 60 + '시간'}　·　마이크 {g.mic}
                  </p>
                  <b>{g.plan}</b>
                  <p>{g.tip}</p>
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
            <b>{custom ? '직접 고른 목록' : '추천에서 자동 선택'}</b>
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
          {!busy && list.length < 8 && (
            <GamePicker
              games={games.filter((g) => !list.some((x) => x.id === g.id))}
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
