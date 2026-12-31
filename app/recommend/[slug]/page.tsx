import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowUpRight, UsersRound, Vote } from 'lucide-react'
import { collections, gamesFor, voteLink } from '@/lib/discovery'
import { steamUrl } from '@/lib/tonight'
import Breadcrumb from '@/app/components/Breadcrumb'
import JsonLd from '@/app/components/JsonLd'
import DiscoverLinks from '@/app/components/DiscoverLinks'
import s from './guide.module.css'

type Props = { params: Promise<{ slug: string }> }
export const dynamicParams = false
export function generateStaticParams() {
  return collections.map(({ slug }) => ({ slug }))
}
function group(slug: string) {
  return collections.find((g) => g.slug === slug) ?? notFound()
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const c = group(slug)
  const title = c.title + ' | Guildeline',
    description = c.intro,
    url = '/recommend/' + slug
  const images = ['https://cdn.akamai.steamstatic.com/steam/apps/' + c.ids[0] + '/header.jpg']
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}
export default async function Guide({ params }: Props) {
  const c = group((await params).slug)
  const games = gamesFor(c)
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://guildeline.com'
  const query = new URLSearchParams()
  if (c.players) query.set('players', String(c.players))
  if (c.free) query.set('free', '1')
  if (c.coop) query.set('mood', '협동')
  const poll = voteLink(c.ids)
  return (
    <main id="main-content" className={s.main}>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: c.title,
          numberOfItems: games.length,
          itemListElement: games.map((g, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: g.title,
            url: base + '/games/' + g.id,
          })),
        }}
      />
      <Breadcrumb
        items={[{ label: '홈', href: '/' }, { label: '오늘 뭐 하지?', href: '/tonight' }, { label: c.label }]}
      />
      <header className={s.header}>
        <div>
          <span className={s.eyebrow}>같이 할 게임 · {games.length}개 비교</span>
          <h1>{c.title}</h1>
          <p>{c.intro}</p>
          <div className={s.links}>
            <Link href={poll} className={s.button}>
              <Vote size={18} />
              친구 투표 후보에 담기
            </Link>
            <Link href={query.size ? '/tonight?' + query : '/tonight'}>전체 멀티게임에서 뽑기 →</Link>
          </div>
        </div>
        <Image
          unoptimized
          alt=""
          width={460}
          height={215}
          src={'https://cdn.akamai.steamstatic.com/steam/apps/' + games[0].id + '/header.jpg'}
        />
      </header>
      <h2>우리 모임에 맞는 선택</h2>
      <p>{c.advice}</p>
      <ol className={s.list}>
        {games.map((g) => (
          <li key={g.id}>
            <Link href={'/games/' + g.id} prefetch={false} className={s.art}>
              <Image
                unoptimized
                alt={g.title}
                width={460}
                height={215}
                loading="lazy"
                src={'https://cdn.akamai.steamstatic.com/steam/apps/' + g.id + '/header.jpg'}
              />
            </Link>
            <div>
              <div className={s.spec}>
                <UsersRound size={15} />
                {g.range} · {g.mode} · {g.free ? '기본 무료' : '유료'}
                {c.notes?.[g.id] && ' · ' + c.notes[g.id]}
              </div>
              <h3>
                <Link prefetch={false} href={'/games/' + g.id}>
                  {g.title} <ArrowUpRight size={17} />
                </Link>
              </h3>
              <p>{g.note}</p>
              <div className={s.links}>
                <Link href={'/games/' + g.id} prefetch={false}>
                  비슷한 게임
                </Link>
                <Link href={'/community?game=' + g.id}>파티 찾기</Link>
                <Link href={'/community?tab=reviews&game=' + g.id}>평점과 후기</Link>
                <a href={steamUrl(g.id)} target="_blank" rel="noopener noreferrer">
                  Steam 상점 ↗
                </a>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p className={s.foot}>
        인원은 소개한 모임 방식 기준이에요. 현재 가격과 한국어 지원, 시스템 요구 사항은 각 게임의 Steam
        상점에서 확인하세요.
      </p>
      <div className={s.links}>
        <Link className={s.button} href={poll}>
          후보 {games.length}개로 투표 준비
        </Link>
        <Link href={'/blog/' + c.blog}>관련 가이드 읽기 →</Link>
      </div>
      <DiscoverLinks omit={c.slug} />
    </main>
  )
}
