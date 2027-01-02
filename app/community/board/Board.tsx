'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Eye,
  Flame,
  Gamepad2,
  Image as ImageIcon,
  MessageCircle,
  MessagesSquare,
  PenLine,
  Pin,
  RefreshCw,
  Search,
  Shield,
  Star,
  ThumbsUp,
  UsersRound,
  X,
} from 'lucide-react'
import Link, { useEnglish } from '@/app/components/Locale'
import { useAuth } from '@/app/context/AuthContext'
import { friends } from '@/lib/friends'
import { trackEvent } from '@/lib/analytics'
import { Finder, Details, Weekend } from './Friends'
import { board, boardUrl, type BoardData, type Filter, type Topic } from '@/lib/board'
import { localPath } from '@/lib/locale'
import { type Game } from '@/lib/community'
import { Composer, login, label, categories, type Draft, type Perform } from './Composer'
import { Discussion, Author, DateLabel, Queue, Pager } from './Discussion'
import { Cover, GamePicker } from '../GamePicker'
import c from '../community.module.css'
import s from './board.module.css'

const messages: Record<string, [string, string]> = {
  limit: [
    '짧은 시간에 요청이 많아요. 잠시 후 다시 시도해 주세요.',
    'Too many requests. Please try again later.',
  ],
  forbidden: ['이 작업을 할 권한이 없어요.', 'You do not have permission to do that.'],
  invalid: ['입력한 내용을 확인해 주세요.', 'Check your entries.'],
  image: ['사진을 올리지 못했어요. 다른 이미지를 선택해 보세요.', 'Upload failed. Please try another image.'],
  missing: ['삭제되었거나 숨겨진 글이에요.', 'This post is no longer available.'],
  game: ['Steam에서 확인할 수 없는 게임이 있어요.', 'Could not verify one of these Steam games.'],
  spam: ['외부 링크는 세 개까지만 적어 주세요.', 'Please include at most three links.'],
  login: ['로그인이 필요해요.', 'Please sign in.'],
  unavailable: [
    '게시판을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
    'Could not load the forum. Please try again.',
  ],
}
const saved: Record<string, [string, string]> = {
  flag: ['신고가 접수됐어요.', 'Reported for review.'],
  block: ['차단했어요. 내 글 메뉴에서 해제할 수 있어요.', 'Blocked. Manage blocked players under My posts.'],
  reply: ['댓글을 등록했어요.', 'Comment added.'],
  delete: ['삭제했어요.', 'Deleted.'],
  restore: ['복구했어요.', 'Restored.'],
  hide: ['숨김 처리했어요.', 'Hidden.'],
  dismiss: ['신고를 기각했어요.', 'Report dismissed.'],
  unblock: ['차단을 해제했어요.', 'Unblocked.'],
}
const featured: Game[] = [
  { id: 548430, title: 'Deep Rock Galactic' },
  { id: 1966720, title: 'Lethal Company' },
  { id: 413150, title: 'Stardew Valley' },
  { id: 3241660, title: 'R.E.P.O.' },
]
export default function Board({ initial, filter: f }: { initial: BoardData | null; filter: Filter }) {
  const en = useEnglish(),
    lang = en ? 1 : 0,
    { session, authState } = useAuth(),
    token = session?.access_token
  const [sync, set] = useState<{ user?: string; data: BoardData | null }>({ data: initial })
  const user = session?.user.id
  const data = sync.user === user ? sync.data : null
  const post = f.id ? data?.items[0] : undefined
  const finder = f.category === 'friend'
  const [library, compare] = useState<{ uid?: string; games: Set<number> }>()
  const owned = library?.uid === user ? library?.games : undefined
  const [draft, write] = useState<Draft>()
  const [busy, wait] = useState(false),
    [loading, load] = useState(false)
  const [error, warn] = useState(''),
    [note, tell] = useState('')
  const [game, choose] = useState<Game>()
  const router = useRouter()
  const current = useRef<AbortController | null>(null)
  const reload = useCallback(async () => {
    current.current?.abort()
    const ctrl = new AbortController()
    current.current = ctrl
    load(true)
    warn('')
    try {
      const r = await fetch(boardUrl(f, true), {
        cache: 'no-store',
        headers: token ? { Authorization: 'Bearer ' + token } : {},
        signal: ctrl.signal,
      })
      const value = await r.json()
      if (ctrl.signal.aborted) return
      if (!r.ok) throw Error(value.error)
      set({ user, data: value })
    } catch (e) {
      if (!ctrl.signal.aborted) warn((messages[(e as Error).message] || messages.unavailable)[lang])
    } finally {
      if (!ctrl.signal.aborted) load(false)
    }
  }, [token, f, user, lang])
  useEffect(() => {
    if (token) void reload()
    else {
      set({ data: initial })
      if (authState === 'anon') write((d) => (d?.post ? undefined : d))
    }
    return () => current.current?.abort()
  }, [token, reload, initial, authState])
  useEffect(() => {
    if (!f.game) return
    const ctrl = new AbortController()
    fetch('/api/community?game=' + f.game, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (f.game && !ctrl.signal.aborted && d.gameName) choose({ id: f.game, title: d.gameName })
      })
      .catch(() => {})
    return () => ctrl.abort()
  }, [f.game])
  useEffect(() => {
    if (!f.id || !post || post.mine || authState === 'loading') return
    try {
      const key = 'board-view-' + f.id
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
      fetch('/api/board', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'view', id: f.id }),
      }).catch(() => sessionStorage.removeItem(key))
    } catch {}
  }, [f.id, post, authState])
  useEffect(() => {
    if (note) {
      const timer = setTimeout(() => tell(''), 4200)
      return () => clearTimeout(timer)
    }
  }, [note])
  const act: Perform = async (payload, image) => {
    if (!token) {
      login()
      return null
    }
    if (busy) return null
    wait(true)
    warn('')
    tell('')
    try {
      const headers: Record<string, string> = { Authorization: 'Bearer ' + token }
      const json = JSON.stringify(payload)
      let body: string | FormData = json
      if (image) {
        body = new FormData()
        body.set('data', json)
        body.set('image', image, 'image.webp')
      } else headers['content-type'] = 'application/json'
      const res = await fetch('/api/board', { method: 'POST', headers, body })
      const result = await res.json()
      if (!res.ok) {
        warn((messages[result.error] || messages.unavailable)[lang])
        return null
      }
      const op = String(payload.action)
      if (op === 'post')
        trackEvent(payload.category === 'friend' ? 'friend_listing_created' : 'forum_post_created')
      if (op === 'reply' && post?.schedule) trackEvent('friend_reply')
      if (op === 'post' || op === 'edit') location.assign(localPath(board + '/' + result.id, en))
      else if (f.id && payload.id === f.id && ['block', 'delete', 'hide'].includes(op))
        location.assign(localPath(board, en))
      else {
        if (saved[op]) tell(saved[op][lang])
        await reload()
      }
      return result.id || 'ok'
    } catch {
      warn(
        en
          ? 'Connection lost. Refresh to check whether your changes were saved.'
          : '연결이 끊겼어요. 새로고침해서 등록 여부를 확인해 주세요.',
      )
      return null
    } finally {
      wait(false)
    }
  }
  const commands = { act, busy, logged: !!token }
  const privateTab = f.sort === 'matches' || f.sort === 'mine' || f.sort === 'mod'
  const ref = (params: Partial<Filter>) => boardUrl({ ...f, page: 1, ...params })
  const newPost = (category?: Topic, title?: string) => {
    warn('')
    write({
      game:
        game ||
        (f.game
          ? { id: f.game, title: featured.find((g) => g.id === f.game)?.title || 'Steam · ' + f.game }
          : undefined),
      category: category || f.category,
      title,
    })
    window.scrollTo({ top: 0 })
  }
  const authoring = !!draft
  const filtered = !!(f.category || f.game || f.q || f.sort || f.page > 1)
  const active = f.game ? game || featured.find((g) => g.id === f.game) : null
  return (
    <div className={c.page}>
      {!f.id && !authoring && (
        <section className={finder ? c.banner : s.banner}>
          <div>
            <span>
              <MessagesSquare size={16} /> COMMUNITY
            </span>
            <h1>
              {finder
                ? en
                  ? 'Find gaming friends on Steam'
                  : '스팀 게임 친구 찾기'
                : en
                  ? 'Community forum'
                  : '자유게시판'}
            </h1>
            <p>
              {finder
                ? en
                  ? 'Find someone who plays when you do. Plan a first session in the comments.'
                  : '나와 게임하는 시간이 맞는 사람을 찾고 댓글로 첫 약속을 잡아 보세요.'
                : en
                  ? 'Swap tips, share a good run or vote on your next game.'
                  : '게임 이야기부터 다음에 함께할 게임 투표까지, 자유롭게 나눠요.'}
            </p>
          </div>
        </section>
      )}
      <div className={s.grid} data-flat={!!f.id || authoring}>
        <div className={s.column}>
          <nav className={c.tabs} aria-label={en ? 'Community navigation' : '커뮤니티 메뉴'}>
            <Link
              href={friends + (f.game ? '?game=' + f.game : '')}
              prefetch={false}
              aria-current={finder || post?.schedule ? 'page' : undefined}
            >
              {en ? 'Friends' : '친구 찾기'}
            </Link>
            <Link
              href={board}
              prefetch={false}
              aria-current={!finder && !post?.schedule ? 'page' : undefined}
            >
              <MessagesSquare />
              {en ? 'Forum' : '자유게시판'}
            </Link>
            <Link href="/community">
              <UsersRound />
              {en ? 'Find players' : '파티 모집'}
            </Link>
            <Link href="/community?tab=reviews">
              <Star />
              {en ? 'Reviews' : '게임 평가'}
            </Link>
            <Link href="/community?tab=mine">{en ? 'My parties' : '내 파티'}</Link>
            <button
              onClick={() => reload()}
              disabled={loading || authoring}
              aria-label={en ? 'Refresh' : '새로고침'}
            >
              <RefreshCw size={16} />
            </button>
          </nav>
          {error && (
            <div className={s.alert} role="alert">
              {error}
              <button onClick={() => warn('')} aria-label={en ? 'Dismiss' : '닫기'}>
                <X size={16} />
              </button>
            </div>
          )}
          {note && (
            <div role="status" className={s.toast}>
              {note}
            </div>
          )}
          {draft ? (
            <Composer
              draft={draft}
              close={() => {
                write(undefined)
                warn('')
              }}
              commands={commands}
            />
          ) : f.id ? (
            post ? (
              <Discussion
                post={post}
                commands={commands}
                data={data!}
                filter={f}
                edit={() => {
                  write({ post })
                  window.scrollTo({ top: 0 })
                }}
              />
            ) : (
              <div className={s.empty}>
                {loading
                  ? en
                    ? 'Loading…'
                    : '불러오는 중…'
                  : data
                    ? en
                      ? 'Post unavailable or blocked.'
                      : '차단했거나 볼 수 없는 글이에요.'
                    : messages.unavailable[lang]}
                <Link href={board}>{en ? 'Back to the forum' : '목록으로'}</Link>
              </div>
            )
          ) : (
            <>
              <div className={s.between}>
                <div className={s.sort}>
                  <Link
                    prefetch={false}
                    href={ref({ sort: undefined })}
                    aria-current={!f.sort ? 'page' : undefined}
                  >
                    {en ? 'Latest' : '최신글'}
                  </Link>
                  {finder ? (
                    <Link
                      prefetch={false}
                      href={ref({ sort: 'matches' })}
                      aria-current={f.sort === 'matches' ? 'page' : undefined}
                    >
                      {en ? 'Matches' : '맞는 친구'}
                    </Link>
                  ) : (
                    <Link
                      prefetch={false}
                      href={ref({ sort: 'hot' })}
                      aria-current={f.sort === 'hot' ? 'page' : undefined}
                    >
                      <Flame size={17} />
                      {en ? 'Popular' : '인기글'}
                    </Link>
                  )}
                  <Link
                    prefetch={false}
                    href={ref({ sort: 'mine' })}
                    aria-current={f.sort === 'mine' ? 'page' : undefined}
                  >
                    {en ? 'My posts' : '내 글'}
                  </Link>
                  {data?.admin && !finder && (
                    <Link
                      prefetch={false}
                      href={board + '?sort=mod'}
                      aria-current={f.sort === 'mod' ? 'page' : undefined}
                    >
                      <Shield size={15} />
                      {en ? 'Mod' : '관리'}
                    </Link>
                  )}
                </div>
                <button className={c.primary} onClick={() => newPost()}>
                  <PenLine size={17} />
                  {finder ? (en ? 'Post hours' : '친구 모집') : en ? 'New post' : '글쓰기'}
                </button>
              </div>
              {f.sort !== 'mod' && (
                <>
                  {finder ? (
                    <Finder filter={f} checked={!!owned} compare={(games) => compare({ uid: user, games })} />
                  ) : (
                    <div className={s.filterRow}>
                      <div className={s.categories}>
                        <Link
                          prefetch={false}
                          href={ref({ category: undefined })}
                          aria-current={!f.category ? 'page' : undefined}
                        >
                          {en ? 'All' : '전체'}
                        </Link>
                        {categories.map((k) => (
                          <Link
                            prefetch={false}
                            key={k}
                            href={ref({ category: k })}
                            aria-current={f.category === k ? 'page' : undefined}
                          >
                            {label(k, en)}
                          </Link>
                        ))}
                      </div>
                      <form
                        className={s.search}
                        onSubmit={(e) => {
                          e.preventDefault()
                          const q = String(new FormData(e.currentTarget).get('q') || '').trim()
                          router.push(localPath(ref({ q }), en))
                        }}
                      >
                        <input
                          type="search"
                          name="q"
                          aria-label={en ? 'Search posts' : '게시글 검색'}
                          maxLength={60}
                          defaultValue={f.q}
                          placeholder={en ? 'Posts or games' : '제목, 내용, 게임 검색'}
                        />
                        <button aria-label={en ? 'Search' : '검색'}>
                          <Search size={17} />
                        </button>
                      </form>
                    </div>
                  )}
                  {(f.game || f.q || f.sort === 'hot') && (
                    <div className={s.inline}>
                      {f.game && (
                        <Link className={s.outline} href={ref({ game: undefined })}>
                          {active?.title || 'Steam · ' + f.game} <X size={14} />
                        </Link>
                      )}
                      {f.q && (
                        <Link className={s.outline} href={ref({ q: undefined })}>
                          {f.q} <X size={14} />
                        </Link>
                      )}
                      {f.sort === 'hot' && (
                        <small>
                          {en ? 'Most liked in the last 30 days' : '최근 30일 동안 올라온 글 중 추천순'}
                        </small>
                      )}
                    </div>
                  )}
                </>
              )}
              {f.sort === 'mine' && !!data?.blocks?.length && (
                <details className={s.pin}>
                  <summary>
                    <Shield size={16} />
                    {en ? 'Blocked players' : '차단 관리'} · {data.blocks.length}
                    <ChevronDown size={15} />
                  </summary>
                  {data.blocks.map((b) => (
                    <div key={b.id} className={s.between}>
                      {en ? 'Player ' : '대원 '}
                      {b.author}
                      <button
                        className={s.outline}
                        disabled={busy}
                        onClick={() => act({ action: 'unblock', id: b.id })}
                      >
                        {en ? 'Unblock' : '해제'}
                      </button>
                    </div>
                  ))}
                </details>
              )}
              {privateTab && !token ? (
                <div className={s.empty}>
                  <button className={c.primary} onClick={login}>
                    {en ? 'Sign in' : '로그인하기'}
                  </button>
                </div>
              ) : !data ? (
                <div className={s.empty}>
                  {loading ? (en ? 'Loading…' : '불러오는 중…') : error || messages.unavailable[lang]}
                  <button className={s.outline} onClick={() => reload()}>
                    {en ? 'Retry' : '다시 불러오기'}
                  </button>
                </div>
              ) : f.sort === 'mod' ? (
                <>
                  <Queue data={data} commands={commands} />
                  <Pager filter={f} more={data.more} />
                </>
              ) : (
                <div className={s.list}>
                  {!filtered && (
                    <details className={s.pin}>
                      <summary>
                        <Pin size={16} />
                        <b>{en ? 'Pinned' : '공지'}</b>
                        {en ? 'Forum rules & game polls' : '게시판 이용 안내와 게임 투표 방법'}
                        <ChevronDown size={16} />
                      </summary>
                      <p>
                        {en
                          ? 'Everyone can read posts. Sign in to write, comment or like. Use a topic and keep invite codes in private party chat. Advertising, harassment and personal information are not allowed. Report problems below the post.'
                          : '글은 누구나 읽을 수 있어요. 로그인하면 글쓰기와 댓글, 추천이 가능해요. 초대 코드는 파티 대화에서만 공유해 주세요. 광고, 욕설, 개인정보는 올리지 말고 문제가 있는 글은 신고해 주세요.'}
                      </p>
                      <p>
                        {en
                          ? 'Attach Steam games by name or AppID. Select Game poll with 2–5 games to open voting for 24 hours.'
                          : '글쓰기를 누르고 게임 이름이나 AppID로 검색해 보세요. 게임 투표를 켜고 후보를 2~5개 선택하면 24시간 동안 투표할 수 있어요.'}
                      </p>
                    </details>
                  )}
                  {data.items.map((item) => (
                    <Link key={item.id} href={board + '/' + item.id} prefetch={false} className={s.row}>
                      <div className={s.info}>
                        <div className={s.headline}>
                          <span className={s.tag} data-topic={item.category}>
                            {label(item.category, en)}
                          </span>
                          <b>{item.title}</b>
                          {item.image && <ImageIcon size={15} />}
                          {item.poll && <BarChart3 size={16} />}
                        </div>
                        <Details post={item} owned={owned} />
                        <div className={s.meta}>
                          <Author entry={item} />
                          <DateLabel date={item.created} />
                          {item.games.length > 0 && (
                            <span className={s.attached}>
                              <Gamepad2 size={14} />
                              {item.games[0].title}
                              {item.games.length > 1 ? ' +' + (item.games.length - 1) : ''}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className={s.counts}>
                        <span>
                          <Eye />
                          {item.views}
                        </span>
                        <span>
                          <ThumbsUp />
                          {item.likes}
                        </span>
                        <span>
                          <MessageCircle />
                          {item.comments}
                        </span>
                      </div>
                    </Link>
                  ))}
                  {!data.items.length && finder && (
                    <div className={s.empty}>
                      <h2>
                        {f.sort === 'matches'
                          ? en
                            ? 'No matches yet'
                            : '아직 시간이 맞는 친구가 없어요'
                          : en
                            ? 'No listings here yet'
                            : '아직 모집글이 없어요'}
                      </h2>
                      <p>
                        {en
                          ? 'Share your games and hours. Look for the match notice here or in the party lounge.'
                          : '게임과 가능한 시간을 등록하면 조건이 맞는 새 친구를 이곳과 파티 라운지에서 알려 드려요.'}
                      </p>
                      <button className={c.primary} onClick={() => newPost('friend')}>
                        <PenLine size={16} />
                        {en ? 'Post my schedule' : '내 시간으로 친구 모집하기'}
                      </button>
                    </div>
                  )}
                  {!data.items.length && !finder && (
                    <div className={s.empty}>
                      <div className={s.bubble}>
                        <MessagesSquare size={29} />
                      </div>
                      <h2>
                        {filtered
                          ? en
                            ? 'No matching discussions'
                            : '조건에 맞는 글이 없어요'
                          : en
                            ? 'Start the first discussion'
                            : '첫 이야기를 들려주세요'}
                      </h2>
                      <p>
                        {filtered
                          ? en
                            ? 'Try a different topic or keyword.'
                            : '다른 말머리나 검색어로 찾아보세요.'
                          : en
                            ? 'Ask a question or share the last game your group loved.'
                            : '친구들과 재밌게 한 게임이나 궁금했던 점을 나눠 보세요.'}
                      </p>
                      {filtered ? (
                        <Link className={s.outline} href={board}>
                          {en ? 'View all posts' : '전체 글 보기'}
                        </Link>
                      ) : (
                        <div className={s.starters}>
                          <button
                            className={s.outline}
                            onClick={() =>
                              newPost(
                                'question',
                                en
                                  ? 'What should we play with four people?'
                                  : '4명이서 할 만한 게임 추천해 주세요',
                              )
                            }
                          >
                            <MessageCircle size={16} />
                            {en ? 'Ask for picks' : '게임 추천 요청'}
                          </button>
                          <button
                            className={s.outline}
                            onClick={() =>
                              newPost(
                                'pick',
                                en ? 'A co-op game worth trying' : '같이 하면 더 재밌는 협동 게임',
                              )
                            }
                          >
                            <Gamepad2 size={16} />
                            {en ? 'Share a game' : '게임 소개하기'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  <Pager filter={f} more={data.more} />
                </div>
              )}
            </>
          )}
        </div>
        <aside className={s.rail}>
          {finder && !authoring && (
            <Weekend
              start={(id, name, title) => {
                write({
                  category: 'friend',
                  title,
                  game: { id, title: name },
                  body: en
                    ? 'Beginners welcome. Let’s play for an hour and decide together whether to meet next week. Leave your preferred time below.'
                    : '초보자도 환영해요. 한 시간 정도 같이 해 보고 다음 주에도 만날지 정해요. 가능한 시간을 댓글로 알려 주세요.',
                })
                window.scrollTo({ top: 0 })
              }}
            />
          )}
          <section>
            <h2>
              <Gamepad2 size={20} />{' '}
              {finder
                ? en
                  ? 'Browse by game'
                  : '게임별 친구 찾기'
                : en
                  ? 'Game discussions'
                  : '게임별 이야기'}
            </h2>
            <GamePicker
              placeholder={en ? 'Find a Steam game' : 'Steam 게임으로 찾기'}
              games={featured}
              select={(g) =>
                router.push(localPath(boardUrl({ category: finder ? 'friend' : undefined, game: g.id }), en))
              }
            />
            {featured.map((g) => (
              <Link key={g.id} href={(finder ? friends : board) + '?game=' + g.id} prefetch={false}>
                <Cover game={g} />
                <span>{g.title}</span>
                <ChevronRight size={16} />
              </Link>
            ))}
            <Link href="/games">
              {en ? 'Browse all games' : '전체 게임 탐색'} <ArrowRight size={15} />
            </Link>
          </section>
          <Link className={s.party} href={'/community?create=1' + (f.game ? '&game=' + f.game : '')}>
            <UsersRound size={22} />
            <div>
              <strong>{en ? 'Host a party' : '함께할 파티 만들기'}</strong>
              <p>{en ? 'Choose a game and open a room.' : '게임을 고르고 팀원을 모집해요.'}</p>
            </div>
            <ChevronRight size={18} />
          </Link>
        </aside>
      </div>
    </div>
  )
}
