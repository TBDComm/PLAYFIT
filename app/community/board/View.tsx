import { cache } from 'react'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { pageMeta, localPath } from '@/lib/locale'
import { isRoom } from '@/lib/community'
import { friends } from '@/lib/friends'
import { board, boardFilter, boardUrl, type Filter } from '@/lib/board'
import { boardFeed } from '@/lib/board-server'
import HubNav from '@/app/components/HubNav'
import hub from '@/app/discovery.module.css'
import Board from './Board'

type Props = {
  params: Promise<{ id?: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}
const get = cache((key: string) => boardFeed(JSON.parse(key) as Filter))
async function resolve({ params, searchParams }: Props, finder: boolean) {
  const { id } = await params,
    query = await searchParams
  if (id && !isRoom(id)) notFound()
  const values = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (k !== 'id' && typeof v === 'string') values.set(k, v)
  if (id) values.set('id', id)
  if (finder) values.set('category', 'friend')
  const filter = boardFilter(values)
  const data = ['mine', 'matches', 'mod'].includes(filter.sort || '')
    ? null
    : await get(JSON.stringify(filter))
  if (id && data && !data.items.length) notFound()
  return { filter, data, post: id ? data?.items[0] : undefined }
}
export function localized(en: boolean, finder = false) {
  async function generateMetadata(props: Props): Promise<Metadata> {
    const { filter, data, post } = await resolve(props, finder)
    const title = en ? 'Community forum' : '자유게시판'
    const description = en
      ? 'Talk about multiplayer games, ask for Steam recommendations and vote on what to play with your friends.'
      : '스팀 멀티플레이 게임을 추천하고 질문과 공략을 나눠 보세요. 게임 투표로 오늘 함께할 게임도 정할 수 있어요.'
    const path = post ? board + '/' + post.id : finder ? friends : board
    return pageMeta(
      {
        title: finder
          ? en
            ? 'Find Steam gaming friends by game and schedule'
            : '스팀 게임 친구 찾기 · 같이 할 사람 구하기'
          : post
            ? post.title + ' · ' + title
            : title + ' · ' + (en ? 'Multiplayer games & polls' : '멀티게임 이야기와 투표'),
        description: finder
          ? en
            ? 'Find gaming friends on Steam who share your games, play hours and voice preferences. Post your schedule, meet in the comments and form a party.'
            : '스팀 게임 친구를 찾고 있나요? 게임과 접속 요일, 시간대, 마이크 사용, 초보 환영 여부로 같이 할 사람을 찾고 댓글로 약속을 잡으세요.'
          : post
            ? post.body.replace(/\s+/g, ' ').slice(0, 155)
            : description,
        alternates: { canonical: path },
        robots:
          !data ||
          filter.sort ||
          filter.q ||
          filter.game ||
          filter.page > 1 ||
          (filter.category && !finder) ||
          filter.day ||
          filter.slot ||
          filter.mic ||
          filter.rookie ||
          filter.style
            ? { index: false, follow: true }
            : undefined,
        ...(post
          ? {
              openGraph: {
                type: 'article' as const,
                publishedTime: post.created,
                modifiedTime: post.edited || undefined,
              },
            }
          : {}),
      },
      en,
    )
  }
  async function Page(props: Props) {
    const { filter, data, post } = await resolve(props, finder)
    const url = 'https://guildeline.com' + localPath(boardUrl({ id: post?.id }), en)
    const schema = post && {
      '@context': 'https://schema.org',
      '@type': 'DiscussionForumPosting',
      url,
      headline: post.title,
      text: post.body,
      datePublished: post.created,
      dateModified: post.edited || post.created,
      author: { '@type': 'Person', name: (en ? 'Player ' : '대원 ') + post.author },
      commentCount: post.comments,
    }
    return (
      <main className={hub.home} id="main-content">
        <HubNav community />
        <div className={hub.shell}>
          {schema && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replaceAll('<', '\\u003c') }}
            />
          )}
          <Board key={boardUrl(filter)} initial={data} filter={filter} />
        </div>
      </main>
    )
  }
  return { Page, generateMetadata }
}
