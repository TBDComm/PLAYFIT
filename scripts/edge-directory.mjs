import { perPage, pageWindow, pagesFor, catalogPath } from '../lib/catalog-pages.ts'

const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const top = (tags) =>
  Object.entries(tags || {})
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([t]) => t)
    .join(' · ')
const site = 'https://guildeline.com'

// Keep the same order as search-catalog.ts, without parsing the full Next
// search index or making a second request for each language on every visit.
export function directoryData({ get, featured, now = Date.now }) {
  const pending = new Map(),
    recent = new Map()
  async function load(key, ttl, read) {
    const hit = recent.get(key)
    if (hit && hit.expires > now()) {
      recent.delete(key)
      recent.set(key, hit)
      return hit.value
    }
    if (pending.has(key)) return pending.get(key)
    const work = read()
      .then((value) => {
        if (value) {
          recent.delete(key)
          if (recent.size >= 48) recent.delete(recent.keys().next().value)
          recent.set(key, { value, expires: now() + ttl })
        }
        return value
      })
      .finally(() => pending.delete(key))
    pending.set(key, work)
    return work
  }
  return async (page, env) => {
    const ids = await load('ids', 120000, async () => {
      const data = await get('search_catalog_parts?select=payload&part=eq.ids', env, true)
      const daily = data[0]?.payload
      if (!Array.isArray(daily) || !daily.length) throw Error('No catalog')
      return [...new Set([...featured.keys(), ...daily.map(String)])]
    })
    const start = (page - 1) * perPage
    if (start >= ids.length) return null
    const wanted = ids.slice(start, start + perPage)
    if (!wanted.every((id) => /^[1-9]\d{0,9}$/.test(id))) throw Error('Invalid catalog')
    const games = await load(wanted.join(','), 120000, async () => {
      const rows = await get(
        'games_cache?select=appid,name,tags&appid=in.(' + wanted.join(',') + ')',
        env,
        false,
      )
      const map = new Map(rows.map((g) => [String(g.appid), g]))
      return wanted.map((id) => {
        const g = map.get(id),
          name = g?.name || featured.get(id)?.title
        if (!name) throw Error('Incomplete catalog')
        return { id, name, tags: top(g?.tags) || 'Steam · ' + id }
      })
    })
    return { games, start, count: ids.length }
  }
}

export function directoryHtml(
  { en, page, path },
  { games, count, start },
  { css, analytics, ads },
  displayTitle,
) {
  const lang = en ? 'en' : 'ko',
    prefix = en ? '/en' : '',
    home = prefix || '/'
  const pages = pagesFor(count),
    url = (n) => prefix + catalogPath(n)
  const ko = catalogPath(page),
    canonical = site + path,
    other = en ? ko : '/en' + ko
  const title = en ? 'Multiplayer Steam games' : '스팀 멀티플레이 게임 목록'
  const label = en ? 'Page ' + page : page + '페이지'
  const heading = title + (page > 1 ? ' · ' + label : '') + ' | Guildeline'
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const sample = games
    .slice(0, 3)
    .map((g) => g.name)
    .join(', ')
  const desc = escape(
    en
      ? `Browse ${fmt(count)} multiplayer titles by their strongest Steam tags. This page includes ${sample}. Compare similar games and find teammates.`
      : `멀티플레이 태그가 뚜렷한 스팀 게임 ${fmt(count)}개를 모았어요. ${sample} 등의 주요 태그와 비슷한 게임, 파티 모집을 확인하세요.`,
  )
  const img = site + (en ? '/hub-art/camp.png' : '/opengraph-image')
  const item = (id) => prefix + '/games/' + id
  const structured = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: title + ' · ' + label,
        url: canonical,
        inLanguage: lang,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: count,
          itemListElement: games.map((g, i) => ({
            '@type': 'ListItem',
            name: g.name,
            position: start + i + 1,
            url: site + item(g.id),
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: en ? 'Home' : '홈', item: site + home },
          { '@type': 'ListItem', position: 2, name: title, item: site + url(1) },
          ...(page > 1 ? [{ '@type': 'ListItem', position: 3, name: label }] : []),
        ],
      },
    ],
  }
  const pageLink = (n) => `<a href="${url(n)}"${page === n ? ' aria-current="page"' : ''}>${n}</a>`
  const pager = (position) => `<nav class="pager" aria-label="${position}">
 ${page > 1 ? `<a aria-label="${en ? 'Previous page' : '이전 페이지'}" href="${url(page - 1)}">‹</a>` : '<span></span>'}
 ${pageWindow(page, pages).map(pageLink).join('')}
 ${page < pages ? `<a aria-label="${en ? 'Next page' : '다음 페이지'}" href="${url(page + 1)}">›</a>` : '<span></span>'}
 </nav>`
  const list = games
    .map(
      ({ id, name, tags }, i) =>
        `<li><a href="${item(id)}"><span class="art" aria-hidden="true"><img loading="lazy" decoding="async" alt="" width="460" height="215" src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg"></span><span class="copy"><small>${String(start + i + 1).padStart(2, '0')}</small><b>${escape(en ? name : displayTitle(id, name))}</b><span>${escape(tags)}</span></span></a></li>`,
    )
    .join('')
  const links = [
    ['tonight', 'Game night', '오늘 뭐 하지?'],
    ['games', 'Multiplayer games', '멀티게임 목록'],
    ['genre', 'Browse genres', '장르별 탐색'],
    ['blog', 'Guides &amp; picks', '블로그 &amp; 게임 추천'],
    ['about', 'About us', '서비스 소개'],
    ['privacy', 'Privacy Policy', '개인정보처리방침'],
    ['terms', 'Terms of Use', '이용약관'],
  ]
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#09090b">
 <title>${heading}</title><meta name="description" content="${desc}"><link rel="canonical" href="${canonical}">
 <link rel="alternate" hreflang="ko" href="${site + ko}"><link rel="alternate" hreflang="en" href="${site + '/en' + ko}"><link rel="alternate" hreflang="x-default" href="${site + ko}">
 <link rel="alternate" type="application/rss+xml" href="${prefix}/rss"><link rel="icon" href="/guildeline-logo.png">
 <meta property="og:title" content="${heading}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta property="og:url" content="${canonical}"><meta property="og:locale" content="${en ? 'en_US' : 'ko_KR'}"><meta property="og:image" content="${img}">
 <meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${heading}"><meta name="twitter:description" content="${desc}"><meta name="twitter:image" content="${img}">
 ${/^ca-pub-\d+$/.test(ads) ? `<meta name="google-adsense-account" content="${ads}">` : ''}
 ${/^G-[A-Z0-9]+$/.test(analytics) ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${analytics}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${analytics}')</script>` : ''}
 <script type="application/ld+json">${JSON.stringify(structured).replaceAll('<', '\\u003c')}</script>
 <style>*{margin:0;box-sizing:border-box}body{--accent:#c8f135;--text-primary:#ededed;font:16px system-ui,sans-serif;background:#09090b;color:var(--text-primary)}a{color:inherit;text-decoration:none}
 .bar,footer,footer nav,.brand,.bar div{display:flex;align-items:center;gap:10px}.bar{position:sticky;top:0;z-index:2;padding:14px 3%;background:#09090bf2;justify-content:space-between}.brand{letter-spacing:-.04em;font-size:18px;font-weight:800;gap:5px}.brand b,.crumb a:hover,footer a:hover{color:var(--accent)}.bar div a{font-size:14px;padding:9px 13px;background:#191b21;border-radius:6px;font-weight:600}.bar div a:last-child{background:var(--accent);color:#11140a}
 .crumb,footer{color:#a0a4ab;font-size:13px}.crumb{padding-top:23px}footer,footer nav{justify-content:center;flex-wrap:wrap;gap:18px}footer{padding:30px;border-top:1px solid #292b30;flex-direction:column}.skip{position:fixed;top:-60px;z-index:3;background:black;padding:10px}.skip:focus{top:0}.art:before{content:'◇';color:#a0a4ab;font-size:24px}.pager a[aria-label]{font-size:22px}
 ${css}
 main.page{padding-top:0}@media(max-width:500px){.bar div a{padding:7px 9px;font-size:12px}.brand{font-size:15px}.bar div{gap:5px}.crumb{padding-top:12px}}</style>
 <script>document.addEventListener('error',function(e){if(e.target.tagName==='IMG')e.target.hidden=true},true)</script></head>
 <body><a class="skip" href="#main-content">${en ? 'Skip to content' : '본문으로 바로가기'}</a>
 <header class="bar"><a class="brand" href="${home}"><img src="/guildeline-logo.png" width="19" height="19" alt=""><span><b>GUILD</b>ELINE</span></a><div><a href="${other}" lang="${en ? 'ko' : 'en'}">${en ? '한국어' : 'English'}</a><a href="${path}?signin=1">${en ? 'Sign in' : '로그인'}</a></div></header>
 <main class="page" id="main-content">
 <nav class="crumb" aria-label="Breadcrumb"><a href="${home}">${en ? 'Home' : '홈'}</a> › ${page > 1 ? `<a href="${url(1)}">${title}</a> › ${label}` : title}</nav>
 <header class="intro"><div><span class="kicker">◉ STEAM MULTIPLAYER</span><h1>${title}</h1><p>${en ? 'Explore games with strong multiplayer tags. The list starts with our editors’ picks, then weighs multiplayer tags against each game’s other tags and total votes.' : '길드라인이 직접 고른 게임에 이어, 멀티플레이 태그의 상대적인 비중과 전체 태그 투표 수를 반영해 정렬했어요.'}</p></div>
 <div class="tools"><a href="${prefix}/tonight">⇄ ${en ? 'Pick by group size' : '인원별 추천'}</a><a href="${prefix}/genre">▦ ${en ? 'Browse genres' : '장르별 탐색'}</a></div></header>
 <div class="row"><strong>${fmt(start + 1)}–${fmt(start + games.length)} <span>/ ${fmt(count)} ${en ? 'games' : '게임'}</span></strong>${pager(en ? 'Top pagination' : '상단 페이지 이동')}</div>
 <ol class="grid" start="${start + 1}">${list}</ol>${pager(en ? 'Bottom pagination' : '하단 페이지 이동')}
 <details class="jump"><summary>${en ? 'Jump to a page' : '페이지 바로가기'} · ${page} / ${pages}</summary><nav aria-label="${en ? 'All pages' : '전체 페이지'}">${Array.from({ length: pages }, (_, i) => pageLink(i + 1)).join('')}</nav></details></main>
 <footer><nav>${links.map(([key, a, b]) => `<a href="${prefix}/${key}">${en ? a : b}</a>`).join('')}</nav><p>© 2026 Guildeline</p></footer></body></html>`
}
