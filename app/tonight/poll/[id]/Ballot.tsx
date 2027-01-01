'use client'
import { apiError } from '@/lib/locale'
import { useEnglish } from '@/app/components/Locale'
import Link from '@/app/components/Locale'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { Cover } from '@/app/community/GamePicker'
import { type Game } from '@/lib/community'
import s from '../../night.module.css'

type Poll = { games: Game[]; counts: Record<string, number>; mine: number | null; expires: string }
export default function Ballot({ id, embedded = false }: { id: string; embedded?: boolean }) {
  const en = useEnglish()

  const [poll, set] = useState<Poll>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [done, close] = useState(false)
  const [copied, note] = useState('')
  const pending = useRef<'vote' | number | null>(null)
  const sequence = useRef(0)
  const load = useCallback(
    async (choice?: number) => {
      if (pending.current === 'vote' || (pending.current !== null && !choice)) return
      const token = ++sequence.current
      pending.current = choice ? 'vote' : token
      if (choice) wait(true)
      try {
        const res = choice
          ? await fetch('/api/polls', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ id, choice }),
            })
          : await fetch('/api/polls?id=' + id, { cache: 'no-store' })
        const data = await res.json()
        if (token !== sequence.current) return
        if (res.status === 404) {
          set(undefined)
          close(true)
          if (embedded) {
            fail('')
            return
          }
        }
        if (res.ok) {
          set(data)
          fail('')
        } else fail(apiError(data.error, en)!)
      } catch {
        if (token === sequence.current)
          fail(en ? 'Connection failed. Please try again.' : '연결하지 못했어요. 잠시 후 다시 시도해 주세요.')
      } finally {
        if (token === sequence.current) {
          pending.current = null
          wait(false)
        }
      }
    },
    [id, en, embedded],
  )
  useEffect(() => {
    if (done) return
    void load()
    const interval = setInterval(() => {
      if (!document.hidden) void load()
    }, 12000)
    const refresh = () => {
      if (!document.hidden) void load()
    }
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load, done])
  async function share() {
    try {
      await navigator.clipboard.writeText(location.href)
      note(en ? 'Link copied. Send it to friends.' : '링크를 복사했어요. 친구들에게 보내 주세요.')
    } catch {
      note(location.href)
    }
  }
  const total = Object.values(poll?.counts ?? {}).reduce((sum, n) => sum + n, 0)
  const best = Math.max(0, ...Object.values(poll?.counts ?? {}))
  const top = poll?.games.filter((g) => poll.counts[g.id] === best) ?? []
  return (
    <section className={s.ballot}>
      {!embedded && (
        <div className={s.art}>
          <span>GAME NIGHT　/　VOTE</span>
          <h1>{en ? 'Game night' : '오늘 뭐 하지?'}</h1>
        </div>
      )}
      <div className={s.inside}>
        {error && <p role="alert">{error}</p>}
        {embedded && done && <p>{en ? 'This 24-hour poll has closed.' : '24시간 투표가 종료됐어요.'}</p>}
        {!poll && !error && !done && <p>{en ? 'Loading poll…' : '투표를 불러오는 중…'}</p>}
        {poll && (
          <>
            <h2 aria-live="polite">
              {total
                ? total +
                  (en ? ' votes · ' : '표 · ') +
                  (top.length > 1
                    ? (en ? 'Tied ' : '공동 1위 ') + top.length + (en ? ' games' : '개')
                    : top[0].title + (en ? ' Leading' : ' 선두'))
                : en
                  ? 'Cast the first vote'
                  : '첫 번째 표를 남겨 보세요'}
            </h2>
            <p className={s.note}>
              {new Date(poll.expires).toLocaleString(en ? 'en-US' : 'ko-KR', {
                timeZone: 'Asia/Seoul',
                month: 'long',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}{' '}
              {en
                ? 'KST deadline · One vote per browser. Change it until voting closes. Results update automatically.'
                : '한국 시간 마감 · 이 브라우저에서 한 표를 바꿔 가며 투표할 수 있어요. 결과는 자동 갱신됩니다.'}
            </p>
            {poll.games.map((g) => (
              <button
                key={g.id}
                className={s.option}
                disabled={busy}
                aria-pressed={poll.mine === g.id}
                onClick={() => load(g.id)}
              >
                <i style={{ width: ((poll.counts[g.id] ?? 0) / Math.max(1, total)) * 100 + '%' }} />
                <Cover game={g} />
                <b>{g.title}</b>
                {poll.mine === g.id && <Check size={18} />}
                <strong>
                  {poll.counts[g.id] ?? 0}
                  {en ? ' votes' : '표'}
                </strong>
              </button>
            ))}
            {total > 0 && top.length === 1 && (
              <Link className={s.primary} href={'/community?game=' + top[0].id}>
                {top[0].title} {en ? 'Find teammates →' : '파티 찾기 →'}
              </Link>
            )}
            {total > 0 && top.length > 1 && (
              <Link
                className={s.primary}
                href={'/tonight?games=' + top.map((g) => g.id).join(',') + '#shortlist'}
              >
                {en ? 'Break the tie at random →' : '공동 1위 중 하나 뽑으러 가기 →'}
              </Link>
            )}
            {!embedded && (
              <button className={s.secondary} onClick={share}>
                <Link2 size={18} />
                {en ? 'Copy poll link' : '투표 링크 복사'}
              </button>
            )}
            <p role="status">{copied}</p>
          </>
        )}
        {!embedded && (
          <Link className={s.return} href="/tonight">
            {en ? '← Pick new games' : '← 새 게임 고르기'}
          </Link>
        )}
      </div>
    </section>
  )
}
