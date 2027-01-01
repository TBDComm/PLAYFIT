'use client'
import { optionLabel } from '@/lib/locale'
import { useEnglish } from '@/app/components/Locale'
import { useEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { type Game, stylesOfPlay, micOptions, starts } from '@/lib/community'
import { Cover, GamePicker } from './GamePicker'
import s from './community.module.css'

export type Action = (body: Record<string, unknown>) => Promise<boolean>
export function RoomForm({
  initial,
  request,
  games,
  close,
  act,
  busy,
  error,
  loggedIn,
  login,
}: {
  request: number
  initial?: Game
  games: Game[]
  close: () => void
  act: Action
  busy: boolean
  error: string
  loggedIn: boolean
  login: () => void
}) {
  const en = useEnglish()

  const dialog = useRef<HTMLDialogElement>(null)
  const [game, setGame] = useState(initial)
  const [waiting, setWaiting] = useState(0)
  const [prompt, setPrompt] = useState('')
  useEffect(() => {
    const el = dialog.current!
    if (waiting === request && !loggedIn) {
      el.close()
      return
    }
    if (!el.open) el.showModal()
    return () => el.close()
  }, [waiting, loggedIn, request])
  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      aria-labelledby="new-title"
    >
      <div className={s.line}>
        <h2 id="new-title">{en ? 'Create a party' : '파티 만들기'}</h2>
        <button type="button" disabled={busy} onClick={close} aria-label={en ? 'Close' : '닫기'}>
          <X />
        </button>
      </div>
      <form
        className={s.form}
        onSubmit={async (e) => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          if (!game) {
            setPrompt(en ? 'Select a game.' : '모집할 게임을 선택해 주세요.')
            return
          }
          if (!String(data.title).trim()) {
            setPrompt(en ? 'Enter a room title.' : '방 제목을 적어 주세요.')
            return
          }
          setPrompt('')
          await act({
            ...data,
            action: 'create',
            appid: game.id,
            delay: Number(data.delay),
            capacity: Number(data.capacity),
          })
        }}
      >
        <div>
          <p className={s.label}>{en ? 'Game' : '게임'}</p>
          {game ? (
            <div className={s.chosen}>
              <Cover game={game} />
              <strong>{game.title}</strong>
              <button type="button" onClick={() => setGame(undefined)}>
                {en ? 'Change' : '변경'}
              </button>
            </div>
          ) : (
            <GamePicker
              games={games}
              select={(g) => {
                setGame(g)
                setPrompt('')
              }}
            />
          )}
        </div>
        <label>
          {en ? 'Room title' : '방 제목'}
          <input
            name="title"
            required
            maxLength={60}
            placeholder={en ? 'First playthrough, taking it slow' : '첫 플레이부터 천천히 같이 하실 분'}
          />
        </label>
        <div className={s.pair}>
          <label>
            {en ? 'Players including you' : '정원 · 방장 포함'}
            <select name="capacity" defaultValue="4">
              {Array.from({ length: 15 }, (_, i) => (
                <option key={i} value={i + 2}>
                  {i + 2}
                  {en ? ' players' : '명'}
                </option>
              ))}
            </select>
          </label>
          <label>
            {en ? 'Start time' : '시작 시간'}
            <select name="delay">
              {starts.map((t) => (
                <option key={t} value={t}>
                  {t === 0
                    ? en
                      ? 'Right now'
                      : '지금 바로'
                    : t < 60
                      ? t + (en ? ' min from now' : '분 뒤')
                      : t / 60 + (en ? ' hr from now' : '시간 뒤')}
                </option>
              ))}
            </select>
          </label>
          <label>
            {en ? 'Play style' : '플레이 성향'}
            <select name="style">
              {stylesOfPlay.map((k) => (
                <option key={k} value={k}>
                  {optionLabel(k, en)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {en ? 'Mic' : '마이크'}
            <select name="mic">
              {micOptions.map((k) => (
                <option key={k} value={k}>
                  {optionLabel(k, en)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {en ? 'Details (optional)' : '추가 설명 (선택)'}
          <textarea
            name="note"
            rows={2}
            maxLength={300}
            placeholder={
              en
                ? 'Share your goal, difficulty and expected session length.'
                : '목표, 난이도, 예상 플레이 시간을 알려 주세요.'
            }
          />
        </label>
        <p className={s.helper}>
          {en
            ? 'Anyone can see this listing. Share invite codes in party chat only. Rooms close three hours after the start time.'
            : '누구나 볼 수 있는 공개 모집 글이에요. 초대 코드는 참여자 대화에서만 공유하세요. 시작 3시간 후 방이 닫혀요.'}
        </p>
        {(prompt || error) && <p role="alert">{prompt || error}</p>}
        {loggedIn ? (
          <button className={s.primary} disabled={busy}>
            <Plus size={18} />
            {busy ? (en ? 'Posting…' : '등록 중…') : en ? 'Publish room' : '모집방 공개하기'}
          </button>
        ) : (
          <button
            type="button"
            className={s.primary}
            onClick={() => {
              setWaiting(request)
              dialog.current?.close()
              login()
            }}
          >
            {en ? 'Sign in to create a room' : '로그인하고 방 만들기'}
          </button>
        )}
      </form>
    </dialog>
  )
}
