'use client'
import { useState, useEffect } from 'react'
import { BellRing, CalendarDays, Check, Gamepad2, Mic, UsersRound } from 'lucide-react'
import { useRouter } from 'next/navigation'
import Link, { useEnglish } from '@/app/components/Locale'
import { useAuth } from '@/app/context/AuthContext'
import { localPath } from '@/lib/locale'
import { days, slots, voices, styles, friends, type Schedule } from '@/lib/friends'
import { boardUrl, type Filter, type Post } from '@/lib/board'
import { trackEvent } from '@/lib/analytics'
import { GamePicker } from '../GamePicker'
import s from './friends.module.css'

type Labels = Record<string, string[]>
function Options({ labels }: { labels: Labels }) {
  const en = useEnglish()
  return (
    <>
      {Object.entries(labels).map(([k, n]) => (
        <option key={k} value={k}>
          {n[en ? 1 : 0]}
        </option>
      ))}
    </>
  )
}
export function Preferences({
  value: v,
  set,
  edit,
}: {
  value: Schedule
  set: (s: Schedule) => void
  edit: boolean
}) {
  const en = useEnglish()
  return (
    <section className={s.panel}>
      <h3>
        <CalendarDays size={18} />{' '}
        {en ? 'When can you play? · KST (UTC+9)' : '주로 언제 플레이하나요? · 한국 시간'}
      </h3>
      <div className={s.days}>
        {Object.entries(days).map(([k, n]) => (
          <button
            type="button"
            key={k}
            aria-pressed={v.days.includes(k)}
            onClick={() =>
              set({ ...v, days: v.days.includes(k) ? v.days.filter((d) => d !== k) : [...v.days, k] })
            }
          >
            {n[en ? 1 : 0]}
          </button>
        ))}
      </div>
      <div className={s.fields}>
        {(
          [
            ['slot', slots, en ? 'Time' : '시간대'],
            ['mic', voices, en ? 'Voice' : '마이크'],
            ['style', styles, en ? 'Style' : '플레이 성향'],
          ] as const
        ).map(([key, labels, name]) => (
          <label key={key}>
            {name}
            <select value={v[key]} onChange={(e) => set({ ...v, [key]: e.target.value })}>
              <Options labels={labels} />
            </select>
          </label>
        ))}
      </div>
      <div className={s.pair}>
        <label>
          <input
            type="checkbox"
            checked={v.rookie}
            onChange={(e) => set({ ...v, rookie: e.target.checked })}
          />{' '}
          {en ? 'Beginners welcome' : '초보 환영'}
        </label>
        {edit && (
          <label>
            <input
              type="checkbox"
              checked={v.closed}
              onChange={(e) => set({ ...v, closed: e.target.checked })}
            />{' '}
            {en ? 'Close listing' : '모집 마감'}
          </label>
        )}
      </div>
      <p>
        {en
          ? 'Choose at least one day and one game. Listings appear for 30 days after posting or editing. Closing removes it from the finder. The public thread remains until deleted.'
          : '요일과 아래 게임을 하나 이상 골라 주세요. 등록·수정 후 30일간 친구 찾기에 표시돼요. 모집을 마감해도 공개 게시글은 직접 삭제할 때까지 남아요.'}
      </p>
    </section>
  )
}

export function Details({ post, owned }: { post: Post; owned?: Set<number> }) {
  const en = useEnglish(),
    i = en ? 1 : 0
  const [now, tick] = useState(0)
  useEffect(() => {
    tick(Date.now())
  }, [])
  const v = post.schedule
  if (!v) return null
  const common = post.games.filter((g) => owned?.has(g.id))
  const tag = (labels: Labels, key: string) => labels[key]?.[i]
  const until = Date.parse(post.edited || post.created) + 30 * 86400000
  return (
    <div className={s.tags}>
      {(v.closed || until <= now) && <strong>{en ? 'Closed' : '모집 마감'}</strong>}
      <span>
        <CalendarDays size={14} />
        {v.days.length === 7 ? (en ? 'Daily' : '매일') : v.days.map((d) => tag(days, d)).join(' ')} ·{' '}
        {tag(slots, v.slot)} KST
      </span>
      <span>
        <Mic size={14} />
        {tag(voices, v.mic)}
      </span>
      <span>{tag(styles, v.style)}</span>
      {v.rookie && <span>{en ? 'Beginners welcome' : '초보 환영'}</span>}
      {common.length > 0 && (
        <b>
          <Check size={14} /> {en ? 'In your library' : '내 보유 게임'} ·{' '}
          {common.map((g) => g.title).join(', ')}
        </b>
      )}
    </div>
  )
}

export function Finder({
  filter: f,
  compare,
  checked,
}: {
  filter: Filter
  compare: (ids: Set<number>) => void
  checked: boolean
}) {
  const en = useEnglish(),
    router = useRouter(),
    { steamId } = useAuth()
  const [state, change] = useState('')
  const navigate = (o: Partial<Filter>) =>
    router.push(localPath(boardUrl({ ...f, ...o, page: 1 }), en), { scroll: false })
  async function library() {
    change('busy')
    try {
      const res = await fetch('/api/steam/library?steamId=' + encodeURIComponent(steamId!), {
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      })
      if (!res.ok) throw Error()
      const games = (await res.json()).games
      compare(new Set(games.map((g: { appid: number }) => Number(g.appid))))
      change('')
    } catch {
      change('private')
    }
  }
  return (
    <div className={s.panel}>
      <GamePicker
        games={[]}
        select={(g) => navigate({ game: g.id })}
        placeholder={en ? 'Find teammates by game name or AppID' : '게임 이름이나 AppID로 친구 찾기'}
      />
      {f.sort !== 'mine' && (
        <div className={s.fields}>
          {(
            [
              ['day', days, en ? 'Day' : '요일'],
              ['slot', slots, en ? 'Time · KST' : '시간대 · 한국'],
              ['mic', voices, en ? 'Voice' : '마이크'],
              ['style', styles, en ? 'Style' : '성향'],
            ] as const
          ).map(([k, labels, name]) => (
            <label key={k}>
              {name}
              <select value={f[k] || ''} onChange={(e) => navigate({ [k]: e.target.value || undefined })}>
                <option value="">{en ? 'Any' : '전체'}</option>
                <Options
                  labels={Object.fromEntries(
                    Object.entries(labels).filter(([id]) => !['any', 'either'].includes(id)),
                  )}
                />
              </select>
            </label>
          ))}
        </div>
      )}
      <div className={s.pair}>
        {f.sort !== 'mine' && (
          <label>
            <input
              type="checkbox"
              checked={!!f.rookie}
              onChange={(e) => navigate({ rookie: e.target.checked ? '1' : undefined })}
            />{' '}
            {en ? 'Beginners welcome' : '초보 환영'}
          </label>
        )}
        {steamId && (
          <button type="button" onClick={library} disabled={state === 'busy' || checked}>
            <Gamepad2 size={16} />{' '}
            {checked
              ? en
                ? 'Library compared'
                : '보유 게임 대조 완료'
              : state === 'busy'
                ? '…'
                : en
                  ? 'Check my Steam games'
                  : '내 스팀 보유 게임 대조'}
          </button>
        )}
        <Link prefetch={false} href={friends}>
          {en ? 'Clear filters' : '필터 초기화'}
        </Link>
      </div>
      {state === 'private' && (
        <p role="status">
          {en
            ? 'Could not read your library. Check Steam game privacy.'
            : 'Steam 라이브러리를 읽지 못했어요. 게임 세부 정보 공개 설정을 확인하세요.'}
        </p>
      )}
      <p>
        {f.sort === 'mine'
          ? en
            ? 'Edit to close a listing or renew it for 30 days.'
            : '내 글을 수정해 모집을 마감하거나 30일 더 모집할 수 있어요.'
          : en
            ? 'Matches use the games and play hours in your open posts and compatible mic settings. Your library stays private.'
            : '내 모집글과 게임·요일·시간대가 겹치고 마이크 조건이 맞으면 ‘맞는 친구’에 표시돼요. 내 보유 목록은 공개되지 않아요.'}
      </p>
    </div>
  )
}

export function MatchNotice() {
  const { session } = useAuth(),
    en = useEnglish()
  const [notice, set] = useState<{ uid: string; id: string }>()
  const token = session?.access_token,
    uid = session?.user.id
  useEffect(() => {
    if (!token || !uid) return
    const ctrl = new AbortController()
    const key = 'friends-seen:' + uid
    async function check() {
      if (document.hidden) return
      try {
        const r = await fetch(boardUrl({ category: 'friend', sort: 'matches' }, true), {
          headers: { Authorization: 'Bearer ' + token },
          cache: 'no-store',
          signal: ctrl.signal,
        })
        if (!r.ok) return
        const top = (await r.json()).items[0] as Post | undefined
        const id = top && top.id + ':' + (top.edited || top.created)
        if (!ctrl.signal.aborted) set(id && uid && localStorage.getItem(key) !== id ? { uid, id } : undefined)
      } catch {}
    }
    void check()
    const timer = setInterval(check, 120000)
    return () => {
      clearInterval(timer)
      ctrl.abort()
    }
  }, [token, uid])
  if (!notice || notice.uid !== uid) return null
  return (
    <Link
      href={friends + '?sort=matches'}
      prefetch={false}
      className={s.notice}
      onClick={() => {
        trackEvent('friend_match_opened')
        try {
          localStorage.setItem('friends-seen:' + uid, notice.id)
        } catch {}
        set(undefined)
      }}
    >
      <BellRing size={18} />
      {en ? 'New teammate match · See who can play →' : '게임과 시간이 맞는 친구가 있어요 · 확인하기 →'}
    </Link>
  )
}

export function Weekend({ start }: { start: (id: number, name: string, title: string) => void }) {
  const en = useEnglish()
  return (
    <div className={s.weekend}>
      <h2>
        <UsersRound size={18} /> {en ? 'Host a Friday game' : '금요일 게임 모임 열기'}
      </h2>
      <p>
        {en
          ? 'Invite beginners for a weekly 9 PM KST game. Choose a starter plan, then edit and publish it.'
          : '매주 금요일 저녁 9시, 초보자와 한 판 어때요? 게임을 골라 시간과 계획을 수정한 뒤 직접 모집해 보세요.'}
      </p>
      {(
        [
          [108600, 'Project Zomboid', '첫 은신처 만들기', 'Build a safe house'],
          [105600, 'Terraria', '첫 보스 준비하기', 'Prepare for the first boss'],
        ] as const
      ).map(([id, name, ko, us]) => (
        <button
          key={id}
          onClick={() =>
            start(
              id,
              name,
              (en ? 'Fridays at 9 PM KST · ' : '매주 금요일 밤 9시 · ') + name + ' ' + (en ? us : ko),
            )
          }
        >
          {name}
          <span>{en ? us : ko} ↗</span>
        </button>
      ))}
    </div>
  )
}
