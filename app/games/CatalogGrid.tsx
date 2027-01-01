'use client'

import { catalogPath } from '@/lib/catalog-pages'
import CatalogArt from './CatalogArt'
import s from './Catalog.module.css'

// The initial HTML still contains every link. Only compact data crosses the
// server component boundary, without a router or a prefetch observer per card.
type Card = { id: string; name: string; tags: string }
export function CatalogGrid({ cards, start, en }: { cards: Card[]; start: number; en: boolean }) {
  const prefix = en ? '/en/games/' : '/games/'
  return (
    <ol className={s.grid} start={start + 1}>
      {cards.map(({ id, name, tags }, i) => (
        <li key={id}>
          <a href={prefix + id}>
            <span className={s.art} aria-hidden>
              <CatalogArt id={id} />
            </span>
            <span className={s.copy}>
              <small>{String(start + i + 1).padStart(2, '0')}</small>
              <b>{name}</b>
              <span>{tags}</span>
            </span>
          </a>
        </li>
      ))}
    </ol>
  )
}

export function PageIndex({ page, pages, en }: { page: number; pages: number; en: boolean }) {
  const prefix = en ? '/en' : ''
  return (
    <details className={s.jump}>
      <summary>
        {en ? 'Jump to a page' : '페이지 바로가기'} · {page} / {pages}
      </summary>
      <nav aria-label={en ? 'All pages' : '전체 페이지'}>
        {Array.from({ length: pages }, (_, i) => (
          <a key={i} href={prefix + catalogPath(i + 1)} aria-current={page === i + 1 ? 'page' : undefined}>
            {i + 1}
          </a>
        ))}
      </nav>
    </details>
  )
}
