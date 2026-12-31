import Link from 'next/link'
import { collections, gamesFor } from '@/lib/discovery'
import s from './DiscoverLinks.module.css'

export default function DiscoverLinks({ article, omit }: { article?: string; omit?: string }) {
  const group = collections.find((c) => c.blog === article) || collections[0]
  const options = [group, ...collections.filter((c) => c !== group)].filter((c) => c.slug !== omit)
  return (
    <section className={s.section}>
      <h2>친구와 할 스팀 게임 찾기</h2>
      <div className={s.topics}>
        {options.map((c) => (
          <Link key={c.slug} href={'/recommend/' + c.slug}>
            {c.label}
          </Link>
        ))}
      </div>
      {!omit && (
        <div className={s.more}>
          <strong>{group.label} 게임</strong>
          {gamesFor(group)
            .slice(0, 4)
            .map((g) => (
              <Link key={g.id} prefetch={false} href={'/games/' + g.id}>
                {g.title}
              </Link>
            ))}
        </div>
      )}
    </section>
  )
}
