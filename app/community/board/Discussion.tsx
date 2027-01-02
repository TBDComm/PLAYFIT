'use client'
import { useState } from 'react'
import { useEnglish } from '@/app/components/Locale'
import Link from '@/app/components/Locale'
import {
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Check,
  CornerDownRight,
  Eye,
  Flag,
  Link2,
  MessageSquare,
  Shield,
  ThumbsUp,
  UsersRound,
} from 'lucide-react'
import { board, boardUrl, type Entry, type BoardData, type Filter, type Post } from '@/lib/board'
import { type Game } from '@/lib/community'
import { Cover } from '../GamePicker'
import Ballot from '@/app/tonight/poll/[id]/Ballot'
import { Details } from './Friends'
import { label, ReplyForm, type Commands } from './Composer'
import s from './board.module.css'

export function Author({ entry }: { entry: Entry }) {
  const en = useEnglish()
  return (
    <span className={s.author}>
      {en ? 'Player ' : '대원 '}
      {entry.author}
      {entry.mine && <b>{en ? 'You' : '나'}</b>}
    </span>
  )
}
export function DateLabel({ date }: { date: string }) {
  const d = new Date(date)
  return (
    <time dateTime={date} title={d.toUTCString()}>
      {d.toISOString().slice(0, 10).replaceAll('-', '.')}
    </time>
  )
}
export function Pager({ filter, more }: { filter: Filter; more: boolean }) {
  const en = useEnglish()
  if (!more && filter.page === 1) return null
  return (
    <nav className={s.pager}>
      {filter.page > 1 && (
        <Link prefetch={false} href={boardUrl({ ...filter, page: filter.page - 1 })}>
          {en ? '← Previous' : '← 이전'}
        </Link>
      )}
      <strong>{filter.page}</strong>
      {more && (
        <Link prefetch={false} href={boardUrl({ ...filter, page: filter.page + 1 })}>
          {en ? 'Next →' : '다음 →'}
        </Link>
      )}
    </nav>
  )
}
function Games({ games }: { games: Game[] }) {
  const en = useEnglish()
  if (!games.length) return null
  return (
    <div className={s.games}>
      {games.map((g) => (
        <div key={g.id}>
          <Link href={'/games/' + g.id} prefetch={false}>
            <Cover game={g} />
            <b>{g.title}</b>
            <ArrowUpRight size={15} />
          </Link>
          <div>
            <Link href={'/community?tab=reviews&game=' + g.id}>{en ? 'Reviews' : '후기'}</Link>
            <Link href={'/community?game=' + g.id}>{en ? 'Parties' : '파티 찾기'}</Link>
            <Link href={'/community?create=1&game=' + g.id}>
              <UsersRound size={14} />
              {en ? 'Host' : '방 만들기'}
            </Link>
          </div>
        </div>
      ))}
    </div>
  )
}
const reasons: Record<string, [string, string]> = {
  spam: ['광고·도배', 'Spam'],
  abuse: ['욕설·괴롭힘', 'Harassment'],
  other: ['기타 부적절한 내용', 'Other violation'],
}
function Menu({
  entry,
  commands,
  admin,
  edit,
}: {
  entry: Entry
  commands: Commands
  admin: boolean
  edit?: () => void
}) {
  const { act, busy } = commands,
    en = useEnglish(),
    id = entry.id
  const [report, toggle] = useState(false)
  const ask = (action: string, message: string) => {
    if (confirm(message)) void act({ action, id })
  }
  return (
    <div className={s.inline}>
      {entry.mine ? (
        <>
          {edit && (
            <button disabled={busy} onClick={edit}>
              {en ? 'Edit' : '수정'}
            </button>
          )}
          <button
            disabled={busy}
            onClick={() =>
              ask(
                'delete',
                edit
                  ? en
                    ? 'Permanently delete this post and its comments?'
                    : '게시글과 댓글을 모두 삭제할까요?'
                  : en
                    ? 'Delete this comment?'
                    : '이 댓글을 삭제할까요?',
              )
            }
          >
            {en ? 'Delete' : '삭제'}
          </button>
        </>
      ) : (
        <>
          <button disabled={busy} onClick={() => toggle(!report)} aria-expanded={report}>
            <Flag size={13} />
            {en ? 'Report' : '신고'}
          </button>
          <button
            disabled={busy}
            onClick={() =>
              ask(
                'block',
                en
                  ? 'Hide posts and comments from this player?'
                  : '이 작성자의 글과 댓글을 내 게시판에서 숨길까요?',
              )
            }
          >
            <Ban size={13} />
            {en ? 'Block' : '차단'}
          </button>
          {report && (
            <div className={s.inline}>
              {Object.entries(reasons).map(([reason, labels]) => (
                <button
                  key={reason}
                  className={s.outline}
                  disabled={busy}
                  onClick={async () => {
                    if (await act({ action: 'flag', id, reason })) toggle(false)
                  }}
                >
                  {labels[en ? 1 : 0]}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {admin && (
        <button
          disabled={busy}
          onClick={() => ask('hide', en ? 'Hide this for everyone?' : '모든 사용자에게서 숨길까요?')}
        >
          <Shield size={14} />
          {en ? 'Hide' : '관리자 숨김'}
        </button>
      )}
    </div>
  )
}
export function Queue({ data, commands }: { data: BoardData; commands: Commands }) {
  const en = useEnglish(),
    { act, busy } = commands
  return (
    <section className={s.panel}>
      <h2>{en ? 'Reports & hidden content' : '신고 및 숨김 관리'}</h2>
      {!data.queue?.length && <p>{en ? 'Nothing to review.' : '처리할 신고나 숨긴 글이 없어요.'}</p>}
      {data.queue?.map((item) => (
        <article className={s.comment} key={item.id}>
          <strong>
            {item.hidden
              ? en
                ? 'Hidden'
                : '숨김'
              : item.flags?.map((x) => reasons[x]?.[en ? 1 : 0]).join(', ')}
          </strong>
          <p>{item.title}</p>
          <p>{item.body}</p>
          <div className={s.inline}>
            {!item.hidden && (
              <Link prefetch={false} href={board + '/' + (item.thread || item.id)}>
                {en ? 'Open thread' : '게시글 보기'}
              </Link>
            )}
            {(item.hidden ? ['restore'] : ['dismiss', 'hide']).map((action) => (
              <button
                className={s.outline}
                key={action}
                disabled={busy}
                onClick={() => act({ action, id: item.id })}
              >
                {action === 'restore'
                  ? en
                    ? 'Restore'
                    : '복구'
                  : action === 'dismiss'
                    ? en
                      ? 'Dismiss'
                      : '신고 기각'
                    : en
                      ? 'Hide'
                      : '숨김 처리'}
              </button>
            ))}
          </div>
        </article>
      ))}
    </section>
  )
}
export function Discussion({
  post,
  data,
  commands,
  filter,
  edit,
}: {
  post: Post
  data: BoardData
  commands: Commands
  filter: Filter
  edit: () => void
}) {
  const en = useEnglish()
  const [reply, set] = useState(''),
    [copied, copy] = useState('')
  const { act, busy } = commands
  const comments = data.replies || []
  return (
    <>
      <Link href={post.schedule ? '/community/friends' : board} prefetch={false} className={s.back}>
        <ArrowLeft size={17} />
        {en ? 'All discussions' : '목록으로'}
      </Link>
      <article className={s.panel}>
        <span className={s.tag} data-topic={post.category}>
          {label(post.category, en)}
        </span>
        <h1 className={s.subject}>{post.title}</h1>
        <div className={s.between}>
          <div className={s.meta}>
            <Author entry={post} />
            <DateLabel date={post.created} />
            {post.edited && (en ? 'Edited' : '수정됨')}
            <span>
              <Eye size={15} />
              {post.views}
            </span>
          </div>
          <Menu entry={post} commands={commands} admin={data.admin} edit={edit} />
        </div>
        <Details post={post} />
        <p className={s.body}>{post.body}</p>
        {post.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className={s.photo}
            alt={post.title}
            src={
              '/api/board/image?id=' + post.id + (post.edited ? '&v=' + encodeURIComponent(post.edited) : '')
            }
          />
        )}
        <Games games={post.games} />
        {post.poll && (
          <div className={s.poll}>
            <Ballot embedded id={post.poll} />
          </div>
        )}
        <div className={s.vote}>
          <button
            className={s.outline}
            aria-pressed={post.liked}
            disabled={post.mine || busy}
            onClick={() => act({ action: 'like', id: post.id, on: !post.liked })}
          >
            <ThumbsUp size={17} />
            {en ? 'Like' : '추천'} {post.likes}
          </button>
          <button
            className={s.outline}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.origin + location.pathname)
                copy(en ? 'Copied' : '복사 완료')
              } catch {
                copy(location.href)
              }
            }}
          >
            {copied ? <Check size={17} /> : <Link2 size={17} />}
            {copied || (en ? 'Share' : '공유')}
          </button>
        </div>
      </article>
      <section className={s.panel} id="comments">
        <h2>
          <MessageSquare size={18} /> {en ? 'Comments' : '댓글'} {post.comments}
        </h2>
        <ReplyForm id={post.id} commands={commands} />
        {comments.map((r) => (
          <article key={r.id} className={s.comment} data-child={!!r.parent} id={'reply-' + r.id}>
            <div className={s.between}>
              <div className={s.meta}>
                {r.parent && <CornerDownRight size={16} />}
                <Author entry={r} />
                <DateLabel date={r.created} />
              </div>
              <Menu entry={r} commands={commands} admin={data.admin} />
            </div>
            <p>
              {r.replying && <b>@{r.replying} </b>}
              {r.body}
            </p>
            <Games games={r.games} />
            {!r.parent && (
              <button onClick={() => set(reply === r.id ? '' : r.id)}>{en ? 'Reply' : '답글 달기'}</button>
            )}
            {reply === r.id && (
              <ReplyForm id={post.id} commands={commands} parent={r.id} close={() => set('')} />
            )}
          </article>
        ))}
        <Pager filter={filter} more={data.more} />
      </section>
    </>
  )
}
