import CatalogArt from './CatalogArt'
import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { ChevronLeft, ChevronRight, Compass, LayoutGrid, Shuffle } from 'lucide-react'
import { localPath, pageMeta } from '@/lib/locale'
import { catalogPath, perPage, pagesFor, pageWindow } from '@/lib/catalog-pages'
import { searchIds, cachedGame, topTags, type GameRow } from '@/lib/search-catalog'
import { supabase } from '@/lib/supabase'
import { displayTitle } from '@/lib/discovery'
import Link from 'next/link'
import JsonLd from '../components/JsonLd'
import Breadcrumb from '../components/Breadcrumb'
import s from './Catalog.module.css'

const origin = process.env.NEXT_PUBLIC_BASE_URL || 'https://guildeline.com'
type Props = { params: Promise<{ number?: string }> }
const read = cache(async (segment: string) => {
  if (!/^[1-9]\d{0,5}$/.test(segment)) return null
  const page = Number(segment)
  const ids = await searchIds()
  const pages = pagesFor(ids.length)
  if (page > pages) return null
  const start = (page - 1) * perPage
  const wanted = ids.slice(start, start + perPage)
  const { data, error } = await supabase
    .from('games_cache')
    .select('appid,name,tags,genres')
    .in('appid', wanted)
    .abortSignal(AbortSignal.timeout(4500))
  const byId = new Map<string, GameRow>((data || []).map((row) => [String(row.appid), row]))
  // SQL IN does not retain the catalog order. Restore it after the batched lookup.
  const games = wanted.map((id) => byId.get(id) ?? cachedGame(id)).filter((g): g is GameRow => !!g)
  if (!games.length || (error && games.length < wanted.length))
    throw Error('Game directory temporarily unavailable')
  return { games, page, pages, start, count: ids.length }
})

export function catalog(en: boolean) {
  const title = en ? 'Multiplayer Steam games' : '스팀 멀티플레이 게임 목록'
  const url = (page: number) => localPath(catalogPath(page), en)
  const fmt = (n: number) => n.toLocaleString(en ? 'en-US' : 'ko-KR')
  const get = async ({ params }: Props) => {
    const number = (await params).number
    if (number === '1') permanentRedirect(url(1))
    return read(number || '1')
  }
  async function generateMetadata(props: Props): Promise<Metadata> {
    const result = await get(props)
    if (!result)
      return {
        title: en ? 'Page not found' : '페이지를 찾을 수 없습니다',
        robots: { index: false },
        alternates: { canonical: null },
      }
    const { games, page, count } = result
    const sample = games
      .slice(0, 3)
      .map((g) => g.name)
      .join(', ')
    return pageMeta(
      {
        title: title + (page > 1 ? (en ? ' · Page ' + page : ' · ' + page + '페이지') : '') + ' | Guildeline',
        description: en
          ? 'Browse ' +
            fmt(count) +
            ' multiplayer titles by their strongest Steam tags. This page includes ' +
            sample +
            '. Compare similar games and find teammates.'
          : '멀티플레이 태그가 뚜렷한 스팀 게임 ' +
            fmt(count) +
            '개를 모았어요. ' +
            sample +
            ' 등의 주요 태그와 비슷한 게임, 파티 모집을 확인하세요.',
        alternates: { canonical: catalogPath(page) },
      },
      en,
    )
  }
  async function Page(props: Props) {
    const data = await get(props)
    if (!data) notFound()
    const { games, page, pages, start, count } = data
    const home = localPath('/', en)
    const label = en ? 'Page ' + page : page + '페이지'
    const pager = (position: string) => (
      <nav className={s.pager} aria-label={position}>
        {page > 1 ? (
          <Link prefetch={false} aria-label={en ? 'Previous page' : '이전 페이지'} href={url(page - 1)}>
            <ChevronLeft size={18} />
          </Link>
        ) : (
          <span />
        )}
        {pageWindow(page, pages).map((n) => (
          <Link prefetch={false} key={n} href={url(n)} aria-current={page === n ? 'page' : undefined}>
            {n}
          </Link>
        ))}
        {page < pages ? (
          <Link prefetch={false} aria-label={en ? 'Next page' : '다음 페이지'} href={url(page + 1)}>
            <ChevronRight size={18} />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    )
    return (
      <main className={s.page} id="main-content">
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                name: title + ' · ' + label,
                url: origin + url(page),
                inLanguage: en ? 'en' : 'ko',
                mainEntity: {
                  '@type': 'ItemList',
                  numberOfItems: count,
                  itemListElement: games.map((g, i) => ({
                    '@type': 'ListItem',
                    name: g.name,
                    position: start + i + 1,
                    url: origin + localPath('/games/' + g.appid, en),
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', name: en ? 'Home' : '홈', position: 1, item: origin + home },
                  { '@type': 'ListItem', name: title, position: 2, item: origin + url(1) },
                  ...(page > 1 ? [{ '@type': 'ListItem', name: label, position: 3 }] : []),
                ],
              },
            ],
          }}
        />
        <Breadcrumb
          items={[
            { label: en ? 'Home' : '홈', href: '/' },
            { label: title, href: page > 1 ? '/games' : undefined },
            ...(page > 1 ? [{ label }] : []),
          ]}
        />
        <header className={s.intro}>
          <div>
            <span className={s.kicker}>
              <Compass size={15} /> STEAM MULTIPLAYER
            </span>
            <h1>{title}</h1>
            <p>
              {en
                ? 'Explore games with strong multiplayer tags. The list starts with our editors’ picks, then weighs multiplayer tags against each game’s other tags and total votes.'
                : '길드라인이 직접 고른 게임에 이어, 멀티플레이 태그의 상대적인 비중과 전체 태그 투표 수를 반영해 정렬했어요.'}
            </p>
          </div>
          <div className={s.tools}>
            <Link href={localPath('/tonight', en)}>
              <Shuffle size={16} />
              {en ? 'Pick by group size' : '인원별 추천'}
            </Link>
            <Link href={localPath('/genre', en)}>
              <LayoutGrid size={16} />
              {en ? 'Browse genres' : '장르별 탐색'}
            </Link>
          </div>
        </header>
        <div className={s.row}>
          <strong>
            {fmt(start + 1)}–{fmt(start + games.length)}{' '}
            <span>
              / {fmt(count)} {en ? 'games' : '게임'}
            </span>
          </strong>
          {pager(en ? 'Top pagination' : '상단 페이지 이동')}
        </div>
        <ol className={s.grid} start={start + 1}>
          {games.map((game, i) => (
            <li key={game.appid}>
              <Link href={localPath('/games/' + game.appid, en)} prefetch={false}>
                <span className={s.art} aria-hidden>
                  <CatalogArt id={game.appid} />
                </span>
                <span className={s.copy}>
                  <small>{String(start + i + 1).padStart(2, '0')}</small>
                  <b>{en ? game.name : displayTitle(game.appid, game.name)}</b>
                  <span>{topTags(game.tags, 3).join(' · ') || 'Steam · ' + game.appid}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
        {pager(en ? 'Bottom pagination' : '하단 페이지 이동')}
        <details className={s.jump}>
          <summary>
            {en ? 'Jump to a page' : '페이지 바로가기'} · {page} / {pages}
          </summary>
          <nav aria-label={en ? 'All pages' : '전체 페이지'}>
            {Array.from({ length: pages }, (_, i) => (
              <Link
                key={i}
                href={url(i + 1)}
                prefetch={false}
                aria-current={page === i + 1 ? 'page' : undefined}
              >
                {i + 1}
              </Link>
            ))}
          </nav>
        </details>
      </main>
    )
  }
  return { Page, generateMetadata }
}
