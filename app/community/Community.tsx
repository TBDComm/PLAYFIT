'use client'
import { apiError, localPath } from '@/lib/locale'
import { optionLabel } from '@/lib/locale'
import { useEnglish } from '@/app/components/Locale'
import { useCallback, useEffect, useRef, useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from '@/app/components/Locale'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Gamepad2,
  MessageCircle,
  MessagesSquare,
  Mic,
  Plus,
  RefreshCw,
  Send,
  Star,
  UsersRound,
  X,
} from 'lucide-react'
import { useAuth } from '@/app/context/AuthContext'
import CommentsSection from '@/app/games/[appid]/CommentsSection'
import {
  isAppId,
  isRoom,
  type Game,
  type Feed,
  type Review,
  type Room,
  micOptions,
  teams,
} from '@/lib/community'
import { Cover, GamePicker } from './GamePicker'
import { RoomForm, type Action } from './RoomForm'
import s from './community.module.css'

const login = () => window.dispatchEvent(new Event('guildeline:open-login'))
const gameOf = (v: Review | Room) => ({ id: v.appid, title: v.game_name })
const gameUrl = (game?: Game, reviews = true) =>
  '/community?tab=' + (reviews ? 'reviews' : 'rooms') + (game ? '&game=' + game.id : '')
const time = (en: boolean, date: string) =>
  new Date(date).toLocaleTimeString(en ? 'en-US' : 'ko-KR', { hour: '2-digit', minute: '2-digit' })
function schedule(en: boolean, iso: string) {
  const start = new Date(iso)
  if (start.getTime() <= Date.now()) return en ? 'Play now' : '지금 플레이'
  return (
    (start.toDateString() === new Date().toDateString()
      ? en
        ? 'Today '
        : '오늘 '
      : en
        ? 'Tomorrow '
        : '내일 ') + time(en, iso)
  )
}
function Report({ id }: { id: string }) {
  const en = useEnglish()

  return (
    <a
      className={s.report}
      href={
        'mailto:contact@guildeline.com?subject=' +
        encodeURIComponent(en ? 'Community report' : '커뮤니티 신고') +
        '&body=' +
        encodeURIComponent(id + (en ? 'Reason for reporting ' : '\n신고 사유 '))
      }
    >
      {en ? 'Report' : '신고'}
    </a>
  )
}
function RoomMeta({ r }: { r: Room }) {
  const en = useEnglish()

  return (
    <div className={s.meta}>
      <span>
        <Clock3 />
        <time suppressHydrationWarning dateTime={r.starts_at}>
          {schedule(en, r.starts_at)}
        </time>
      </span>
      <span>
        <Mic />
        {en ? 'Mic' : '마이크'} {optionLabel(r.mic, en)}
      </span>
      <span>{optionLabel(r.style, en)}</span>
    </div>
  )
}
function Occupancy({ r }: { r: Room }) {
  const en = useEnglish()

  return (
    <span className={s.seats} data-open={r.members < r.capacity}>
      {r.joined
        ? r.host
          ? en
            ? 'Hosting'
            : '내가 만든 방'
          : en
            ? 'Joined'
            : '참여 중'
        : r.members >= r.capacity
          ? en
            ? 'Full'
            : '정원 마감'
          : en
            ? 'Open'
            : '모집 중'}{' '}
      · {r.members}/{r.capacity}
    </span>
  )
}
function RoomDetail({
  r,
  messages,
  busy,
  act,
}: {
  r: Room
  messages: Feed['messages']
  busy: boolean
  act: Action
}) {
  const en = useEnglish()

  const [copy, copied] = useState('')
  const [message, setMessage] = useState('')
  const chat = useRef<HTMLDivElement>(null)
  const last = messages.at(-1)?.id
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight
  }, [last])
  return (
    <article className={s.box}>
      <div className={s.line}>
        <Link className={s.game} href={gameUrl(gameOf(r))}>
          <Cover game={gameOf(r)} />
          {r.game_name}
          <ChevronRight size={16} />
        </Link>
        <Occupancy r={r} />
      </div>
      <h2 className={s.roomTitle}>{r.title}</h2>
      <RoomMeta r={r} />
      {r.note && <p className={s.body}>{r.note}</p>}
      <div className={s.tools}>
        {!r.joined ? (
          <button
            className={s.primary}
            disabled={busy || r.members >= r.capacity}
            onClick={() => act({ action: 'join', room: r.id })}
          >
            <UsersRound size={17} />
            {r.members >= r.capacity
              ? en
                ? 'Room full'
                : '정원이 찼어요'
              : en
                ? 'Join party'
                : '파티 참여하기'}
          </button>
        ) : (
          <button
            className={s.secondary}
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  r.host
                    ? en
                      ? 'Closing this room deletes its chat and membership history. Close it?'
                      : '방을 닫으면 참여 기록과 대화도 삭제됩니다. 닫을까요?'
                    : en
                      ? 'Leave this party?'
                      : '파티에서 나갈까요?',
                )
              )
                void act({ action: r.host ? 'close' : 'leave', room: r.id })
            }}
          >
            {r.host ? (en ? 'Close room' : '방 닫기') : en ? 'Leave party' : '방 나가기'}
          </button>
        )}
        <button
          className={s.secondary}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.origin + localPath('/community?room=', en) + r.id)
              copied(en ? 'Copied' : '복사 완료')
            } catch {
              copied(en ? 'Copy the link from your address bar.' : '주소창의 링크를 복사해 주세요.')
            }
          }}
        >
          {copy ? <Check size={15} /> : <Copy size={15} />}
          {copy || (en ? 'Invite link' : '초대 링크')}
        </button>
        <Report id={(en ? 'room ' : '방 ') + r.id} />
      </div>
      <div className={s.chat}>
        <h3>
          <MessageCircle size={19} />
          {en ? 'Party chat' : '참여자 대화'}
        </h3>
        <p className={s.helper}>
          {r.joined
            ? en
              ? 'Only current members can read the last 50 messages.'
              : '현재 참여자에게만 보입니다. 최근 50개까지 표시됩니다.'
            : en
              ? 'Join to see the chat.'
              : '참여 후 대화를 볼 수 있어요.'}{' '}
          {en ? 'Closes at ' : ''}
          {time(en, r.expires_at)}
          {en ? '' : '에 방이 닫혀요.'}
        </p>
        {r.joined && (
          <>
            <div className={s.messages} ref={chat} role="log">
              {!messages.length && (
                <p>
                  {en
                    ? 'Say hello and agree on how to join the game.'
                    : '첫 인사를 건네고 접속 방법을 정해 보세요.'}
                </p>
              )}
              {messages.map((m) => (
                <div key={m.id}>
                  <small>
                    {m.host ? (en ? 'Host · ' : '방장 · ') : ''}
                    {m.mine ? (en ? 'You' : '나') : m.author} · {time(en, m.created_at)}{' '}
                    {!m.mine && (
                      <Report id={(en ? 'room ' : '방 ') + r.id + (en ? ' Message ' : ' 메시지 ') + m.id} />
                    )}
                  </small>
                  <p>{m.body}</p>
                </div>
              ))}
            </div>
            <form
              className={s.send}
              onSubmit={async (e) => {
                e.preventDefault()
                if (message.trim() && (await act({ action: 'message', room: r.id, body: message })))
                  setMessage('')
              }}
            >
              <input
                aria-label={en ? 'Message' : '메시지'}
                maxLength={240}
                value={message}
                disabled={busy}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={en ? 'Write a message' : '메시지를 입력하세요'}
              />
              <button
                className={s.primary}
                aria-label={en ? 'Send' : '보내기'}
                disabled={!message.trim() || busy}
              >
                <Send size={18} />
              </button>
            </form>
          </>
        )}
      </div>
    </article>
  )
}

function Post({ review: v, showGame }: { review: Review; showGame: boolean }) {
  const en = useEnglish()

  return (
    <article className={s.post}>
      {showGame && (
        <Link className={s.game} href={gameUrl(gameOf(v))}>
          <Cover game={gameOf(v)} />
          {v.game_name}
          <ChevronRight size={16} />
        </Link>
      )}
      <div className={s.meta}>
        <strong>
          <Star size={15} fill="currentColor" />
          {v.rating}
          {en ? ' stars' : '점'}
        </strong>
        <span>{optionLabel(v.team, en)}</span>
        <span>{v.mine ? (en ? 'Your review' : '내 평가') : v.author}</span>
        <span suppressHydrationWarning>
          {new Date(v.updated_at).toLocaleDateString(en ? 'en-US' : 'ko-KR')}
        </span>
        {!v.mine && (
          <Report
            id={
              (en ? 'Game ' : '게임 ') + v.appid + (en ? ' Rate ' : ' 평가 ') + v.author + ' ' + v.updated_at
            }
          />
        )}
      </div>
      {v.body && <p className={s.body}>{v.body}</p>}
    </article>
  )
}
function Rating({
  game,
  feed,
  act,
  busy,
  loggedIn,
}: {
  game: Game
  feed: Feed
  act: Action
  busy: boolean
  loggedIn: boolean
}) {
  const en = useEnglish()

  const mine = feed.reviews.find((v) => v.mine)
  const [rating, rate] = useState(mine?.rating ?? 0)
  const [team, group] = useState(mine?.team ?? teams[0])
  const [body, text] = useState(mine?.body ?? '')
  const [over, hover] = useState(0)
  return (
    <section className={s.box}>
      <div className={s.line}>
        <h2>{en ? 'How was multiplayer?' : '함께 플레이하기 어땠나요?'}</h2>
        <strong className={s.score}>
          <Star size={20} fill="currentColor" />
          {feed.stats.average?.toFixed(1) ?? '–'}
          <small>
            {' '}
            / 5 · {feed.stats.count}
            {en ? ' players' : '명'}
          </small>
        </strong>
      </div>
      <div className={s.tools}>
        <div
          className={s.stars}
          role="group"
          aria-label={en ? 'Multiplayer rating' : '멀티플레이 평점'}
          onMouseLeave={() => hover(0)}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rating === n}
              aria-label={n + (en ? ' stars' : '점')}
              onClick={() => rate(n)}
              onMouseEnter={() => hover(n)}
              data-lit={n <= (over || rating)}
            >
              <Star fill="currentColor" />
            </button>
          ))}
        </div>
        <select
          value={team}
          aria-label={en ? 'Group size' : '함께한 인원'}
          onChange={(e) => group(e.target.value)}
        >
          {teams.map((k) => (
            <option key={k} value={k}>
              {optionLabel(k, en)}
            </option>
          ))}
        </select>
      </div>
      <textarea
        maxLength={400}
        value={body}
        aria-label={en ? 'Multiplayer reviews' : '멀티플레이 후기'}
        onChange={(e) => text(e.target.value)}
        placeholder={
          en
            ? 'How did teamwork, communication or difficulty feel? (Optional)'
            : '역할 분담, 소통, 난이도 등 같이 해 본 소감을 남겨 주세요. (선택)'
        }
        rows={3}
      />
      <div className={s.line}>
        <span className={s.helper}>{body.length}/400</span>
        {mine && (
          <button
            disabled={busy}
            onClick={() => {
              if (confirm(en ? 'Delete your rating and review?' : '내 평가를 삭제할까요?'))
                void act({ action: 'remove_review', appid: game.id })
            }}
          >
            {en ? 'Delete' : '삭제'}
          </button>
        )}
        <button
          className={s.primary}
          disabled={busy || (loggedIn && !rating)}
          onClick={() => act({ action: 'rate', appid: game.id, rating, team, body })}
        >
          {!loggedIn
            ? en
              ? 'Sign in to rate'
              : '로그인하고 평가하기'
            : mine
              ? en
                ? 'Update rating'
                : '평가 수정'
              : en
                ? 'Submit rating'
                : '평가 등록'}
        </button>
      </div>
      {feed.reviews.map((v) => (
        <Post key={v.author + v.updated_at} review={v} showGame={false} />
      ))}
    </section>
  )
}

export default function Community({
  initial,
  picks,
}: {
  initial?: Feed
  picks: { appid: number; title: string; votes: number; score: number }[]
}) {
  const en = useEnglish()

  const router = useRouter()
  const query = useSearchParams()
  const id = query.get('game') || ''
  const gameId = isAppId(id) ? Number(id) : 0
  const room = query.get('room') || ''
  const tab = query.get('tab')
  const mine = tab === 'mine' && !room
  const reviews = tab === 'reviews' && !room
  const { session } = useAuth()
  const token = session?.access_token
  const [games, setGames] = useState<Game[]>([])
  const [mic, filter] = useState('')
  const [openOnly, restrict] = useState(false)
  const [modal, show] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, warn] = useState('')
  const [error, fail] = useState('')
  const [snapshot, setSnapshot] = useState<{ key: string; data: Feed } | undefined>(
    initial ? { key: '0//false/', data: initial } : undefined,
  )
  const current = useRef<AbortController | null>(null)
  const key = [gameId, room, mine, session?.user.id].join('/')
  const feed = snapshot?.key === key ? snapshot.data : undefined
  const game = gameId
    ? {
        id: gameId,
        title: feed?.gameName ?? games.find((g) => g.id === gameId)?.title ?? 'Steam · ' + gameId,
      }
    : undefined
  const party = feed?.rooms[0]
  const list =
    feed?.rooms.filter((r) => (!openOnly || r.members < r.capacity) && (!mic || r.mic === mic)) ?? []
  useEffect(() => {
    const controller = new AbortController()
    fetch(en ? '/api/catalog?mode=multi&lang=en' : '/api/catalog?mode=multi', { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.items)) setGames(data.items.slice(0, 10))
      })
      .catch(() => {})
    return () => controller.abort()
  }, [en])
  const load = useCallback(async () => {
    current.current?.abort()
    const ctrl = new AbortController()
    current.current = ctrl
    const params = new URLSearchParams()
    if (room) params.set('room', room)
    else if (gameId) params.set('game', String(gameId))
    if (mine) params.set('mine', '1')
    try {
      if (room && !isRoom(room))
        throw Error(en ? 'This invite link is invalid.' : '유효하지 않은 초대 링크예요.')
      const res = await fetch('/api/community?' + params, {
        signal: ctrl.signal,
        cache: 'no-store',
        headers: token ? { Authorization: 'Bearer ' + token } : {},
      })
      const data = await res.json()
      if (!res.ok) throw Error(data.error)
      if (!ctrl.signal.aborted) {
        setSnapshot({ key, data })
        warn('')
      }
    } catch (e) {
      if (!ctrl.signal.aborted)
        warn(
          e instanceof Error && /[가-힣]/.test(e.message)
            ? apiError(e.message, en)!
            : en
              ? 'Couldn’t load the list. Please try again.'
              : '목록을 가져오지 못했어요. 다시 시도해 주세요.',
        )
    }
  }, [token, gameId, key, mine, room, en])
  useEffect(() => {
    void load()
    const refresh = () => {
      if (!document.hidden) void load()
    }
    const timer = setInterval(refresh, room ? 8000 : 30000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      current.current?.abort()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load, room])
  useEffect(() => {
    fail('')
    show(query.get('create') === '1' && !room ? 1 : 0)
    filter('')
    restrict(false)
  }, [room, gameId, tab, query])
  const act: Action = async (body) => {
    if (!token) {
      login()
      return false
    }
    if (busy) return false
    fail('')
    setBusy(true)
    try {
      const res = await fetch('/api/community', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const result = await res.json()
      if (!res.ok) {
        fail(
          apiError(result.error, en) ||
            (en ? 'Couldn’t complete your request.' : '요청을 처리하지 못했어요.'),
        )
        return false
      }
      if (body.action === 'create') trackEvent('party_created')
      if (body.action === 'join') trackEvent('party_joined')
      if (body.action === 'rate') trackEvent('review_saved')
      if (result.room) {
        show(0)
        router.push(localPath('/community?room=' + result.room, en))
      } else if (body.action === 'close') router.replace(localPath('/community', en))
      else await load()
      return true
    } catch {
      fail(
        en
          ? 'Couldn’t confirm the change. Refresh to check.'
          : '요청을 확인하지 못했어요. 새로고침 후 다시 확인해 주세요.',
      )
      return false
    } finally {
      setBusy(false)
    }
  }
  function create() {
    fail('')
    show((n) => n + 1)
  }
  const select = (g: Game) => router.push(localPath(gameUrl(g, reviews), en), { scroll: false })
  return (
    <div className={s.page}>
      <section className={s.banner}>
        <div>
          <span>
            <MessagesSquare size={17} /> COMMUNITY
          </span>
          <h1>{en ? 'Steam party lounge' : '스팀 멀티플레이 파티 모집'}</h1>
          <p>
            {en
              ? 'Meet people to play with and share how each game feels with friends.'
              : '지금 같이 할 사람을 찾거나, 매주 만날 게임 친구를 구해 보세요.'}
          </p>
        </div>
        <button className={s.primary} onClick={create}>
          <Plus size={21} />
          {en ? 'Create room' : '방 만들기'}
        </button>
      </section>
      <div className={s.layout}>
        <div className={s.content}>
          <nav className={s.tabs} aria-label={en ? 'Community navigation' : '커뮤니티 메뉴'}>
            <Link prefetch={false} href={'/community/friends' + (gameId ? '?game=' + gameId : '')}>
              {en ? 'Friends' : '친구 찾기'}
            </Link>
            <Link href={'/community/board' + (gameId ? '?game=' + gameId : '')}>
              <MessagesSquare />
              {en ? 'Forum' : '자유게시판'}
            </Link>
            <Link
              aria-current={!reviews && !mine ? 'page' : undefined}
              scroll={false}
              href={gameUrl(game, false)}
            >
              <UsersRound />
              {en ? 'Find players' : '파티 모집'}
            </Link>
            <Link aria-current={reviews ? 'page' : undefined} scroll={false} href={gameUrl(game)}>
              <Star />
              {en ? 'Reviews' : '게임 평가'}
            </Link>
            <Link aria-current={mine ? 'page' : undefined} scroll={false} href="/community?tab=mine">
              {en ? 'My parties' : '내 파티'}
            </Link>
            <button
              onClick={() => load()}
              title={en ? 'Refresh' : '새로고침'}
              aria-label={en ? 'Refresh' : '새로고침'}
            >
              <RefreshCw size={17} />
            </button>
          </nav>
          {room ? (
            <Link className={s.back} href="/community">
              <ArrowLeft size={16} />
              {en ? 'Open rooms' : '모집 목록'}
            </Link>
          ) : (
            !mine && (
              <>
                <div className={s.filters}>
                  <GamePicker games={games} select={select} />
                  {!reviews && (
                    <>
                      <select
                        aria-label={en ? 'Mic filter' : '마이크 필터'}
                        value={mic}
                        onChange={(e) => filter(e.target.value)}
                      >
                        <option value="">{en ? 'Any mic' : '마이크 전체'}</option>
                        {micOptions.map((k) => (
                          <option key={k} value={k}>
                            {optionLabel(k, en)}
                          </option>
                        ))}
                      </select>
                      <button
                        aria-pressed={openOnly}
                        className={s.toggle}
                        onClick={() => restrict(!openOnly)}
                      >
                        <Check size={14} />
                        {en ? 'Open only' : '모집 중만'}
                      </button>
                    </>
                  )}
                </div>
                {game && (
                  <div className={s.chosen}>
                    <Cover key={game.id} game={game} />
                    <h2>
                      <Link prefetch={false} href={'/games/' + game.id}>
                        {game.title} ↗
                      </Link>
                    </h2>
                    <Link href={gameUrl(game, !reviews)} scroll={false}>
                      {reviews ? (en ? 'View parties' : '파티 보기') : en ? 'Reviews' : '평가·댓글'}
                    </Link>
                    <Link
                      aria-label={en ? 'Clear game' : '게임 선택 해제'}
                      href={gameUrl(undefined, reviews)}
                      scroll={false}
                    >
                      <X size={18} />
                    </Link>
                  </div>
                )}
              </>
            )
          )}
          {(problem || error) && !modal && (
            <p role="alert">
              {problem || error}{' '}
              <button
                onClick={() => {
                  fail('')
                  void load()
                }}
              >
                {en ? 'Retry' : '다시 불러오기'}
              </button>
            </p>
          )}
          {!feed ? (
            !problem && (
              <div className={s.empty} role="status">
                {en ? 'Loading community…' : '커뮤니티를 불러오고 있어요…'}
              </div>
            )
          ) : room ? (
            party ? (
              <RoomDetail key={room} r={party} messages={feed.messages} busy={busy} act={act} />
            ) : (
              <div className={s.empty}>
                {en ? 'This room has closed or been removed.' : '모집이 끝났거나 삭제된 방이에요.'}
              </div>
            )
          ) : reviews ? (
            game ? (
              <>
                <Rating
                  key={game.id + '-' + (feed.reviews.find((v) => v.mine)?.updated_at ?? 'new')}
                  game={game}
                  feed={feed}
                  busy={busy}
                  loggedIn={!!session}
                  act={act}
                />
                <div className={s.comments}>
                  <CommentsSection key={game.id} appid={String(game.id)} />
                </div>
              </>
            ) : (
              <>
                <h2>{en ? 'What did you play together?' : '어떤 게임을 함께 해봤나요?'}</h2>
                <div className={s.tiles}>
                  {games.slice(0, 6).map((g) => (
                    <Link key={g.id} href={gameUrl(g)} scroll={false}>
                      <Cover game={g} />
                      <strong>{g.title}</strong>
                      <small>
                        <Star size={14} /> {en ? 'Read reviews' : '평가·댓글 보기'}
                      </small>
                    </Link>
                  ))}
                </div>
                <section className={s.box}>
                  <h2>{en ? 'Latest multiplayer reviews' : '최근 멀티플레이 평가'}</h2>
                  {feed.reviews.length ? (
                    feed.reviews.map((v) => <Post key={v.author + v.updated_at} review={v} showGame />)
                  ) : (
                    <p className={s.helper}>
                      {en
                        ? 'Pick a game to give it a star rating or read reviews by group size.'
                        : '게임을 선택해 첫 별점을 남겨 보세요. 인원별 후기도 함께 볼 수 있어요.'}
                    </p>
                  )}
                </section>
              </>
            )
          ) : mine && !session ? (
            <div className={s.empty}>
              <h2>{en ? 'Keep track of your parties' : '참여한 파티를 한눈에'}</h2>
              <button className={s.primary} onClick={login}>
                {en ? 'Sign in to view' : '로그인하고 보기'}
              </button>
            </div>
          ) : list.length ? (
            <div className={s.rows}>
              {list.map((r) => (
                <Link className={s.row} href={'/community?room=' + r.id} key={r.id}>
                  <Cover game={gameOf(r)} />
                  <div>
                    <div className={s.line}>
                      <small>{r.game_name}</small>
                      <Occupancy r={r} />
                    </div>
                    <h3>{r.title}</h3>
                    <RoomMeta r={r} />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className={s.empty}>
              <div className={s.emblem}>
                <UsersRound size={38} />
                <Plus size={19} />
              </div>
              <h2>
                {mine
                  ? en
                    ? 'No parties yet'
                    : '아직 참여한 파티가 없어요'
                  : openOnly || mic
                    ? en
                      ? 'No rooms match'
                      : '조건에 맞는 방이 없어요'
                    : en
                      ? 'Start the first party'
                      : '첫 파티를 열어 보세요'}
              </h2>
              <p>
                {mine
                  ? en
                    ? 'Find teammates in an open room.'
                    : '모집 중인 방에서 함께할 팀원을 만나 보세요.'
                  : openOnly || mic
                    ? en
                      ? 'Try changing the mic or availability filters.'
                      : '마이크나 모집 조건을 바꿔 보세요.'
                    : en
                      ? 'Choose a game, start time and group size to list your room here.'
                      : '게임과 시작 시간, 원하는 인원을 정하면 여기에 방이 공개돼요.'}
              </p>
              {mine ? (
                <Link className={s.secondary} href="/community">
                  {en ? 'Find a party' : '파티 찾기'}
                </Link>
              ) : openOnly || mic ? (
                <button
                  className={s.secondary}
                  onClick={() => {
                    filter('')
                    restrict(false)
                  }}
                >
                  {en ? 'Clear filters' : '필터 초기화'}
                </button>
              ) : (
                <button className={s.secondary} onClick={create}>
                  <Plus size={17} />
                  {en ? 'Create the first room' : '첫 모집방 만들기'}
                </button>
              )}
            </div>
          )}
        </div>
        <aside className={s.rail}>
          <section className={s.side}>
            <h2>
              <UsersRound size={20} />
              {en ? 'Find gaming friends' : '게임 친구 찾기'}
            </h2>
            <p className={s.helper}>
              {en
                ? 'Meet regular teammates by schedule and mic preference.'
                : '접속 시간과 마이크 조건이 맞는 친구를 찾아보세요. 금요일 정기 모임도 열 수 있어요.'}
            </p>
            <Link
              className={s.more}
              prefetch={false}
              href={'/community/friends' + (gameId ? '?game=' + gameId : '')}
            >
              {en ? 'Find a regular group →' : '친구 모집글 보기 →'}
            </Link>
          </section>
          <section className={s.side}>
            <h2>
              <Star size={20} />
              {en ? 'Most reviewed · 30 days' : '최근 30일 인기 멀티게임'}
            </h2>
            <p className={s.helper}>
              {en
                ? 'Games with at least three ratings, ranked by rating count.'
                : '평가 3개 이상인 게임을 평가 참여자 수 순으로 보여 드려요.'}
            </p>
            {picks.map((p, i) => (
              <Link className={s.more} prefetch={false} key={p.appid} href={'/games/' + p.appid}>
                {i + 1}. {p.title} · ★ {Number(p.score).toFixed(1)} ({p.votes})
              </Link>
            ))}
            {!picks.length && (
              <Link className={s.more} href="/community?tab=reviews">
                {en ? 'Rate a game you played →' : '함께한 게임 평가하기 →'}
              </Link>
            )}
          </section>
          <section className={s.side}>
            <h2>
              <Gamepad2 size={22} />{' '}
              {reviews
                ? en
                  ? 'Parties by game'
                  : '게임별 파티 찾기'
                : en
                  ? 'Reviews by game'
                  : '게임별 평가·댓글'}
            </h2>
            {games.slice(reviews ? 4 : 0, reviews ? 10 : 6).map((g) => (
              <Link key={g.id} className={s.game} href={gameUrl(g, !reviews)}>
                <Cover game={g} />
                <strong>{g.title}</strong>
                <ChevronRight size={16} />
              </Link>
            ))}
            <Link className={s.more} href="/#explore">
              {en ? 'Browse all Steam games' : 'Steam 전체 게임 탐색'} <ArrowUpRight size={16} />
            </Link>
          </section>
          <div className={s.tip}>
            <h3>
              <MessagesSquare size={17} />
              {en ? 'Party etiquette' : '파티 에티켓'}
            </h3>
            <p>
              {en
                ? 'Check the start time and voice chat preferences. If you can’t make it, leave early to free up a spot.'
                : '시작 시간과 음성 채팅 여부를 확인해 주세요. 참여가 어려워졌다면 미리 방을 나가 자리를 비워 주세요.'}
            </p>
          </div>
        </aside>
      </div>
      {modal > 0 && (
        <RoomForm
          request={modal}
          initial={game ?? (room && party ? gameOf(party) : undefined)}
          games={games}
          act={act}
          busy={busy}
          error={error}
          close={() => {
            show(0)
            fail('')
          }}
          loggedIn={!!session}
          login={login}
        />
      )}
    </div>
  )
}
