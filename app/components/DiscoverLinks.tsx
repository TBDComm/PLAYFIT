'use client'
import { useEnglish } from '@/app/components/Locale'
import Link from '@/app/components/Locale'
import { guideData, gamesFor } from '@/lib/discovery'
import s from './DiscoverLinks.module.css'

export default function DiscoverLinks({ article, omit }: { article?: string; omit?: string }) {
  const en = useEnglish()

  const { collections } = guideData(en)
  const group = collections.find((c) => c.blog === article) || collections[0]
  const options = [group, ...collections.filter((c) => c !== group)].filter((c) => c.slug !== omit)
  return (
    <section className={s.section}>
      <h2>{en ? 'Steam games to play with friends' : '친구와 할 스팀 게임 찾기'}</h2>
      <div className={s.topics}>
        <Link prefetch={false} href="/community/friends">{en?'Find gaming friends':'스팀 게임 친구 찾기'} →</Link>
        <Link href="/games">{en ? 'Browse multiplayer games' : '멀티게임 목록 보기'} →</Link>
        {options.map((c) => (
          <Link key={c.slug} href={'/recommend/' + c.slug}>
            {c.label}
          </Link>
        ))}
      </div>
      {!omit && (
        <div className={s.more}>
          <strong>
            {group.label} {en ? 'games' : '게임'}
          </strong>
          {gamesFor(group)
            .slice(0, 4)
            .map((g) => (
              <Link key={g.id} prefetch={false} href={'/games/' + g.id}>
                {g.title}
              </Link>
            ))}
        </div>
      )}
      {!article && !omit && (
        <div className={s.more}>
          <strong>{en ? 'Find alternatives' : '비슷한 게임 찾기'}</strong>
          <Link href="/games/252490">{en ? 'Alternatives to Rust' : '러스트 같은 게임'}</Link>
          <Link href="/games/105600">{en ? 'Games like Terraria' : '테라리아 비슷한 게임'}</Link>
          <Link href="/games/108600">{en ? 'Games like Project Zomboid' : '좀보이드 같은 게임'}</Link>
        </div>
      )}
    </section>
  )
}
