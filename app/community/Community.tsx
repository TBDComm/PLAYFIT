'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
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
const time = (date: string) =>
  new Date(date).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
function schedule(iso: string) {
  const start = new Date(iso)
  if (start.getTime() <= Date.now()) return '지금 플레이'
  return (start.toDateString() === new Date().toDateString() ? '오늘 ' : '내일 ') + time(iso)
}
function Report({ id }: { id: string }) {
  return (
    <a
      className={s.report}
      href={
        'mailto:contact@guildeline.com?subject=' +
        encodeURIComponent('커뮤니티 신고') +
        '&body=' +
        encodeURIComponent(id + '\n신고 사유 ')
      }
    >
      신고
    </a>
  )
}
function RoomMeta({ r }: { r: Room }) {
  return (
    <div className={s.meta}>
      <span>
        <Clock3 />
        {schedule(r.starts_at)}
      </span>
      <span>
        <Mic />
        마이크 {r.mic}
      </span>
      <span>{r.style}</span>
    </div>
  )
}
function Occupancy({ r }: { r: Room }) {
  return (
    <span className={s.seats} data-open={r.members < r.capacity}>
      {r.joined ? (r.host ? '내가 만든 방' : '참여 중') : r.members >= r.capacity ? '정원 마감' : '모집 중'} ·{' '}
      {r.members}/{r.capacity}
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
            {r.members >= r.capacity ? '정원이 찼어요' : '파티 참여하기'}
          </button>
        ) : (
          <button
            className={s.secondary}
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  r.host ? '방을 닫으면 참여 기록과 대화도 삭제됩니다. 닫을까요?' : '파티에서 나갈까요?',
                )
              )
                void act({ action: r.host ? 'close' : 'leave', room: r.id })
            }}
          >
            {r.host ? '방 닫기' : '방 나가기'}
          </button>
        )}
        <button
          className={s.secondary}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.origin + '/community?room=' + r.id)
              copied('복사 완료')
            } catch {
              copied('주소창의 링크를 복사해 주세요.')
            }
          }}
        >
          {copy ? <Check size={15} /> : <Copy size={15} />}
          {copy || '초대 링크'}
        </button>
        <Report id={'방 ' + r.id} />
      </div>
      <div className={s.chat}>
        <h3>
          <MessageCircle size={19} />
          참여자 대화
        </h3>
        <p className={s.helper}>
          {r.joined
            ? '현재 참여자에게만 보입니다. 최근 50개까지 표시됩니다.'
            : '참여 후 대화를 볼 수 있어요.'}{' '}
          {time(r.expires_at)}에 방이 닫혀요.
        </p>
        {r.joined && (
          <>
            <div className={s.messages} ref={chat} role="log">
              {!messages.length && <p>첫 인사를 건네고 접속 방법을 정해 보세요.</p>}
              {messages.map((m) => (
                <div key={m.id}>
                  <small>
                    {m.host ? '방장 · ' : ''}
                    {m.mine ? '나' : m.author} · {time(m.created_at)}{' '}
                    {!m.mine && <Report id={'방 ' + r.id + ' 메시지 ' + m.id} />}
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
                aria-label="메시지"
                maxLength={240}
                value={message}
                disabled={busy}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="메시지를 입력하세요"
              />
              <button className={s.primary} aria-label="보내기" disabled={!message.trim() || busy}>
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
          {v.rating}점
        </strong>
        <span>{v.team}</span>
        <span>{v.mine ? '내 평가' : v.author}</span>
        <span>{new Date(v.updated_at).toLocaleDateString('ko-KR')}</span>
        {!v.mine && <Report id={'게임 ' + v.appid + ' 평가 ' + v.author + ' ' + v.updated_at} />}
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
  const mine = feed.reviews.find((v) => v.mine)
  const [rating, rate] = useState(mine?.rating ?? 0)
  const [team, group] = useState(mine?.team ?? teams[0])
  const [body, text] = useState(mine?.body ?? '')
  const [over, hover] = useState(0)
  return (
    <section className={s.box}>
      <div className={s.line}>
        <h2>함께 플레이하기 어땠나요?</h2>
        <strong className={s.score}>
          <Star size={20} fill="currentColor" />
          {feed.stats.average?.toFixed(1) ?? '–'}
          <small> / 5 · {feed.stats.count}명</small>
        </strong>
      </div>
      <div className={s.tools}>
        <div className={s.stars} role="group" aria-label="멀티플레이 평점" onMouseLeave={() => hover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rating === n}
              aria-label={n + '점'}
              onClick={() => rate(n)}
              onMouseEnter={() => hover(n)}
              data-lit={n <= (over || rating)}
            >
              <Star fill="currentColor" />
            </button>
          ))}
        </div>
        <select value={team} aria-label="함께한 인원" onChange={(e) => group(e.target.value)}>
          {teams.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <textarea
        maxLength={400}
        value={body}
        aria-label="멀티플레이 후기"
        onChange={(e) => text(e.target.value)}
        placeholder="역할 분담, 소통, 난이도 등 같이 해 본 소감을 남겨 주세요. (선택)"
        rows={3}
      />
      <div className={s.line}>
        <span className={s.helper}>{body.length}/400</span>
        {mine && (
          <button
            disabled={busy}
            onClick={() => {
              if (confirm('내 평가를 삭제할까요?')) void act({ action: 'remove_review', appid: game.id })
            }}
          >
            삭제
          </button>
        )}
        <button
          className={s.primary}
          disabled={busy || (loggedIn && !rating)}
          onClick={() => act({ action: 'rate', appid: game.id, rating, team, body })}
        >
          {!loggedIn ? '로그인하고 평가하기' : mine ? '평가 수정' : '평가 등록'}
        </button>
      </div>
      {feed.reviews.map((v) => (
        <Post key={v.author + v.updated_at} review={v} showGame={false} />
      ))}
    </section>
  )
}

export default function Community() {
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
  const [snapshot, setSnapshot] = useState<{ key: string; data: Feed }>()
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
    fetch('/api/catalog?mode=multi', { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.items)) setGames(data.items.slice(0, 10))
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])
  const load = useCallback(async () => {
    current.current?.abort()
    const ctrl = new AbortController()
    current.current = ctrl
    const params = new URLSearchParams()
    if (room) params.set('room', room)
    else if (gameId) params.set('game', String(gameId))
    if (mine) params.set('mine', '1')
    try {
      if (room && !isRoom(room)) throw Error('유효하지 않은 초대 링크예요.')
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
            ? e.message
            : '목록을 가져오지 못했어요. 다시 시도해 주세요.',
        )
    }
  }, [token, gameId, key, mine, room])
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
    show(0)
    filter('')
    restrict(false)
  }, [room, gameId, tab])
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
        fail(result.error || '요청을 처리하지 못했어요.')
        return false
      }
      if (body.action === 'create') trackEvent('party_created')
      if (body.action === 'join') trackEvent('party_joined')
      if (body.action === 'rate') trackEvent('review_saved')
      if (result.room) {
        show(0)
        router.push('/community?room=' + result.room)
      } else if (body.action === 'close') router.replace('/community')
      else await load()
      return true
    } catch {
      fail('요청을 확인하지 못했어요. 새로고침 후 다시 확인해 주세요.')
      return false
    } finally {
      setBusy(false)
    }
  }
  function create() {
    fail('')
    show((n) => n + 1)
  }
  const select = (g: Game) => router.push(gameUrl(g, reviews), { scroll: false })
  return (
    <div className={s.page}>
      <section className={s.banner}>
        <div>
          <span>
            <MessagesSquare size={17} /> COMMUNITY
          </span>
          <h1>파티 라운지</h1>
          <p>함께할 팀원을 찾고, 게임마다 달랐던 멀티플레이 경험을 나눠요.</p>
        </div>
        <button className={s.primary} onClick={create}>
          <Plus size={21} />방 만들기
        </button>
      </section>
      <div className={s.layout}>
        <div className={s.content}>
          <nav className={s.tabs} aria-label="커뮤니티 메뉴">
            <Link
              aria-current={!reviews && !mine ? 'page' : undefined}
              scroll={false}
              href={gameUrl(game, false)}
            >
              <UsersRound />
              파티 모집
            </Link>
            <Link aria-current={reviews ? 'page' : undefined} scroll={false} href={gameUrl(game)}>
              <Star />
              게임 평가
            </Link>
            <Link aria-current={mine ? 'page' : undefined} scroll={false} href="/community?tab=mine">
              내 파티
            </Link>
            <button onClick={() => load()} title="새로고침" aria-label="새로고침">
              <RefreshCw size={17} />
            </button>
          </nav>
          {room ? (
            <Link className={s.back} href="/community">
              <ArrowLeft size={16} />
              모집 목록
            </Link>
          ) : (
            !mine && (
              <>
                <div className={s.filters}>
                  <GamePicker games={games} select={select} />
                  {!reviews && (
                    <>
                      <select aria-label="마이크 필터" value={mic} onChange={(e) => filter(e.target.value)}>
                        <option value="">마이크 전체</option>
                        {micOptions.map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      <button
                        aria-pressed={openOnly}
                        className={s.toggle}
                        onClick={() => restrict(!openOnly)}
                      >
                        <Check size={14} />
                        모집 중만
                      </button>
                    </>
                  )}
                </div>
                {game && (
                  <div className={s.chosen}>
                    <Cover key={game.id} game={game} />
                    <h2><Link prefetch={false} href={'/games/'+game.id}>{game.title} ↗</Link></h2>
                    <Link href={gameUrl(game, !reviews)} scroll={false}>
                      {reviews ? '파티 보기' : '평가·댓글'}
                    </Link>
                    <Link aria-label="게임 선택 해제" href={gameUrl(undefined, reviews)} scroll={false}>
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
                다시 불러오기
              </button>
            </p>
          )}
          {!feed ? (
            !problem && (
              <div className={s.empty} role="status">
                커뮤니티를 불러오고 있어요…
              </div>
            )
          ) : room ? (
            party ? (
              <RoomDetail key={room} r={party} messages={feed.messages} busy={busy} act={act} />
            ) : (
              <div className={s.empty}>모집이 끝났거나 삭제된 방이에요.</div>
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
                <h2>어떤 게임을 함께 해봤나요?</h2>
                <div className={s.tiles}>
                  {games.slice(0, 6).map((g) => (
                    <Link key={g.id} href={gameUrl(g)} scroll={false}>
                      <Cover game={g} />
                      <strong>{g.title}</strong>
                      <small>
                        <Star size={14} /> 평가·댓글 보기
                      </small>
                    </Link>
                  ))}
                </div>
                <section className={s.box}>
                  <h2>최근 멀티플레이 평가</h2>
                  {feed.reviews.length ? (
                    feed.reviews.map((v) => <Post key={v.author + v.updated_at} review={v} showGame />)
                  ) : (
                    <p className={s.helper}>
                      게임을 선택해 첫 별점을 남겨 보세요. 인원별 후기도 함께 볼 수 있어요.
                    </p>
                  )}
                </section>
              </>
            )
          ) : mine && !session ? (
            <div className={s.empty}>
              <h2>참여한 파티를 한눈에</h2>
              <button className={s.primary} onClick={login}>
                로그인하고 보기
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
                  ? '아직 참여한 파티가 없어요'
                  : openOnly || mic
                    ? '조건에 맞는 방이 없어요'
                    : '첫 파티를 열어 보세요'}
              </h2>
              <p>
                {mine
                  ? '모집 중인 방에서 함께할 팀원을 만나 보세요.'
                  : openOnly || mic
                    ? '마이크나 모집 조건을 바꿔 보세요.'
                    : '게임과 시작 시간, 원하는 인원을 정하면 여기에 방이 공개돼요.'}
              </p>
              {mine ? (
                <Link className={s.secondary} href="/community">
                  파티 찾기
                </Link>
              ) : openOnly || mic ? (
                <button
                  className={s.secondary}
                  onClick={() => {
                    filter('')
                    restrict(false)
                  }}
                >
                  필터 초기화
                </button>
              ) : (
                <button className={s.secondary} onClick={create}>
                  <Plus size={17} />첫 모집방 만들기
                </button>
              )}
            </div>
          )}
        </div>
        <aside className={s.rail}>
          <section className={s.side}>
            <h2>
              <Gamepad2 size={22} /> {reviews ? '게임별 파티 찾기' : '게임별 평가·댓글'}
            </h2>
            {games.slice(reviews ? 4 : 0, reviews ? 10 : 6).map((g) => (
              <Link key={g.id} className={s.game} href={gameUrl(g, !reviews)}>
                <Cover game={g} />
                <strong>{g.title}</strong>
                <ChevronRight size={16} />
              </Link>
            ))}
            <Link className={s.more} href="/#explore">
              Steam 전체 게임 탐색 <ArrowUpRight size={16} />
            </Link>
          </section>
          <div className={s.tip}>
            <h3>
              <MessagesSquare size={17} />
              파티 에티켓
            </h3>
            <p>
              시작 시간과 음성 채팅 여부를 확인해 주세요. 참여가 어려워졌다면 미리 방을 나가 자리를 비워
              주세요.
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
