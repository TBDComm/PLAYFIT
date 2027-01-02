'use client'
import { useEffect, useRef, useState } from 'react'
import { BarChart3, ImagePlus, Gamepad2, X, Send, ArrowLeft, Check } from 'lucide-react'
import { useEnglish } from '@/app/components/Locale'
import { friday } from '@/lib/friends'
import { Preferences } from './Friends'
import { topics, type Topic, type Post } from '@/lib/board'
import { type Game } from '@/lib/community'
import { Cover, GamePicker } from '../GamePicker'
import c from '../community.module.css'
import s from './board.module.css'

export type Perform = (body: Record<string, unknown>, image?: Blob) => Promise<string | null>
export const login = () => window.dispatchEvent(new Event('guildeline:open-login'))
export type Commands = { act: Perform; busy: boolean; logged: boolean }
export const label = (topic: Topic, en: boolean) => topics[topic][en ? 1 : 0]
export const categories = Object.keys(topics) as Topic[]
export type Draft = { post?: Post; category?: Topic; title?: string; game?: Game; body?: string }
function Attach({
  games,
  set,
  max,
  locked = false,
}: {
  games: Game[]
  set: (next: Game[]) => void
  max: number
  locked?: boolean
}) {
  const en = useEnglish()
  return (
    <div className={s.attachment}>
      {!locked && games.length < max && (
        <GamePicker
          games={[]}
          placeholder={en ? 'Find a Steam game by title or AppID' : 'Steam 게임 이름 또는 AppID로 검색'}
          select={(game) => {
            if (!games.some((g) => g.id === game.id)) set([...games, game])
          }}
        />
      )}
      {!!games.length && (
        <div className={s.chips}>
          {games.map((g) => (
            <div key={g.id}>
              <Cover game={g} />
              <span>{g.title}</span>
              {!locked && (
                <button
                  type="button"
                  aria-label={(en ? 'Remove ' : '삭제 ') + g.title}
                  onClick={() => set(games.filter((x) => x.id !== g.id))}
                >
                  <X size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Re-encode locally. Strip EXIF, avoid uploading originals, and cap bandwidth.
async function compress(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10485760) throw Error()
  const img = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    for (const limit of [1600, 1200, 900]) {
      const scale = Math.min(1, limit / Math.max(img.width, img.height))
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw Error()
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.84))
      if (out?.type === 'image/webp' && out.size <= 1048576) return out
    }
    throw Error()
  } finally {
    img.close()
  }
}
export function Composer({
  draft,
  close,
  commands,
}: {
  draft: Draft
  close: () => void
  commands: Commands
}) {
  const { post } = draft
  const { act, busy, logged } = commands
  const en = useEnglish()
  const [category, topic] = useState<Topic>(post?.category || draft.category || 'chat')
  const [title, setTitle] = useState(post?.title || draft.title || '')
  const [body, setBody] = useState(post?.body || draft.body || '')
  const [schedule, plan] = useState(post?.schedule || friday)
  const finder = category === 'friend'
  const [games, set] = useState<Game[]>(post?.games || (draft.game ? [draft.game] : []))
  const [poll, toggle] = useState(!!post?.poll)
  const [image, pick] = useState<Blob>()
  const [preview, show] = useState('')
  const [removed, remove] = useState(false)
  const [processing, processFile] = useState(false)
  const [problem, warn] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!image) {
      show('')
      return
    }
    const url = URL.createObjectURL(image)
    show(url)
    return () => URL.revokeObjectURL(url)
  }, [image])
  const photo = preview || (!removed && post?.image ? '/api/board/image?id=' + post.id : '')
  const valid =
    !!title.trim() &&
    !!body.trim() &&
    (!poll || games.length >= 2) &&
    (!finder || (games.length > 0 && schedule.days.length > 0))
  const cancel = () => {
    if (
      !(title || body || image || games.length) ||
      confirm(en ? 'Discard your changes?' : '작성하던 내용을 버릴까요?')
    )
      close()
  }
  return (
    <form
      className={s.editor}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!logged) {
          login()
          return
        }
        if (valid && !busy && !processing)
          await act(
            {
              action: post ? 'edit' : 'post',
              id: post?.id,
              category,
              title,
              body,
              games: games.map((g) => g.id),
              poll,
              schedule: finder ? schedule : undefined,
              removeImage: removed,
            },
            image,
          )
      }}
    >
      <div className={s.between}>
        <h2>{post ? (en ? 'Edit post' : '게시글 수정') : en ? 'New post' : '글쓰기'}</h2>
        <button type="button" onClick={cancel} disabled={busy}>
          <ArrowLeft size={16} />
          {en ? 'Back' : '취소'}
        </button>
      </div>
      <div className={s.inputs}>
        <select
          aria-label={en ? 'Topic' : '말머리'}
          value={category}
          disabled={!!post?.poll}
          onChange={(e) => {
            topic(e.target.value as Topic)
            if (e.target.value === 'friend') toggle(false)
          }}
        >
          {categories.map((k) => (
            <option key={k} value={k}>
              {label(k, en)}
            </option>
          ))}
        </select>
        <input
          aria-label={en ? 'Title' : '제목'}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          placeholder={en ? 'Give your post a title' : '제목을 입력해 주세요'}
          maxLength={100}
        />
      </div>
      {finder && <Preferences value={schedule} set={plan} edit={!!post} />}
      <textarea
        rows={finder ? 4 : 8}
        aria-label={en ? 'Post' : '본문'}
        required
        maxLength={5000}
        placeholder={
          finder
            ? en
              ? 'What would you like to play together?'
              : '함께하고 싶은 플레이 방식과 첫 모임 계획을 적어 보세요.'
            : en
              ? 'What would you like to talk about?'
              : '나누고 싶은 게임 이야기를 들려주세요.'
        }
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className={s.between}>
        <div className={s.inline}>
          <input
            hidden
            type="file"
            ref={fileInput}
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              processFile(true)
              warn('')
              try {
                pick(await compress(file))
                remove(false)
              } catch {
                warn(
                  en
                    ? 'Choose a JPG, PNG or WebP up to 10 MB.'
                    : '10MB 이하 JPG, PNG, WebP 이미지를 선택해 주세요.',
                )
              } finally {
                processFile(false)
              }
            }}
          />
          <button
            className={s.outline}
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={processing || busy}
          >
            <ImagePlus size={17} />
            {processing ? '…' : en ? 'Image' : '사진 첨부'}
          </button>
          {!post && !finder && (
            <button className={s.outline} type="button" aria-pressed={poll} onClick={() => toggle(!poll)}>
              {poll ? <Check size={17} /> : <BarChart3 size={17} />}
              {en ? 'Game poll' : '게임 투표'}
            </button>
          )}
        </div>
        <small>{body.length}/5000</small>
      </div>
      {problem && <p role="alert">{problem}</p>}
      {photo && (
        <div className={s.preview}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt={en ? 'Attachment preview' : '첨부 이미지 미리보기'} />
          <button
            type="button"
            className={s.outline}
            onClick={() => {
              pick(undefined)
              remove(true)
            }}
          >
            <X size={15} />
            {en ? 'Remove' : '사진 삭제'}
          </button>
        </div>
      )}
      <div className={s.field}>
        <b>
          <Gamepad2 size={18} />{' '}
          {finder
            ? en
              ? 'Games to play · required'
              : '함께할 게임 · 필수'
            : poll
              ? en
                ? 'Poll choices'
                : '투표 후보'
              : en
                ? 'Attach games'
                : '게임 첨부'}{' '}
          · {games.length}/5
        </b>
        {poll && (
          <p>
            {post
              ? en
                ? 'Poll choices cannot be changed.'
                : '등록한 투표 후보는 변경할 수 없어요.'
              : en
                ? 'Pick 2–5 games. Voting closes after 24 hours, one vote per browser.'
                : '게임을 2~5개 선택하세요. 투표는 24시간 동안 브라우저당 한 표씩 진행돼요.'}
          </p>
        )}
        <Attach games={games} set={set} max={5} locked={!!post?.poll} />
      </div>
      <p>
        {en
          ? 'Public posts may appear in search results. Keep personal information and invite codes out of posts.'
          : '공개 글은 검색 결과에 노출될 수 있어요. 개인정보나 초대 코드는 적지 마세요.'}
      </p>
      <div className={s.end}>
        <button
          formNoValidate={!logged}
          className={c.primary}
          disabled={busy || processing || (logged && !valid)}
        >
          <Send size={17} />
          {!logged
            ? en
              ? 'Sign in to post'
              : '로그인하고 등록하기'
            : busy
              ? en
                ? 'Saving…'
                : '저장 중…'
              : post
                ? en
                  ? 'Save changes'
                  : '수정 완료'
                : en
                  ? 'Publish'
                  : '게시글 등록'}
        </button>
      </div>
    </form>
  )
}
export function ReplyForm({
  id,
  parent,
  commands,
  close,
}: {
  id: string
  parent?: string
  commands: Commands
  close?: () => void
}) {
  const en = useEnglish(),
    { busy, act, logged } = commands
  const [text, write] = useState(''),
    [games, set] = useState<Game[]>([]),
    [pick, show] = useState(false)
  return (
    <form
      className={s.respond}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!logged) {
          login()
          return
        }
        if (
          text.trim() &&
          (await act({ action: 'reply', id, parent, body: text, games: games.map((g) => g.id) }))
        ) {
          write('')
          set([])
          show(false)
          close?.()
        }
      }}
    >
      <textarea
        rows={2}
        required
        maxLength={800}
        aria-label={en ? 'Comment' : '댓글'}
        value={text}
        onChange={(e) => write(e.target.value)}
        placeholder={
          parent
            ? en
              ? 'Write a reply…'
              : '답글을 입력하세요'
            : en
              ? 'Share your thoughts or suggest a game…'
              : '의견을 남기거나 게임을 추천해 보세요.'
        }
      />
      {pick && <Attach max={1} games={games} set={set} />}
      <div className={s.between}>
        <button
          type="button"
          aria-pressed={pick}
          onClick={() => {
            show(!pick)
            set([])
          }}
        >
          <Gamepad2 size={18} />
          {en ? 'Add game' : '게임 첨부'}
        </button>
        <div className={s.inline}>
          {close && (
            <button type="button" onClick={close}>
              {en ? 'Cancel' : '취소'}
            </button>
          )}
          {logged ? (
            <button className={c.primary} disabled={!text.trim() || busy}>
              {parent ? (en ? 'Reply' : '답글 등록') : en ? 'Comment' : '댓글 등록'}
            </button>
          ) : (
            <button type="button" onClick={login} className={c.primary}>
              {en ? 'Sign in' : '로그인'}
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
