// This module is bundled into the Pages worker. Only copy deliberately public fields.
import { brotliDecompressSync } from 'node:zlib'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const publicConfig = {
  revision: randomUUID(),
  css: readFileSync('app/games/Catalog.module.css', 'utf8'),
  analytics: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '',
  ads: process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || '',
  database: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
}
writeFileSync('lib/edge-public.generated.mjs', 'export default ' + JSON.stringify(publicConfig) + '\n')

// Static assets keep backup pages out of the Worker bundle. No account or room data.
const directory = JSON.parse(
  brotliDecompressSync(readFileSync('scripts/directory-recovery.json.br')).toString(),
)
const perPage = Number(
  readFileSync('lib/catalog-pages.ts', 'utf8').match(/export const perPage = (\d+)/)?.[1],
)
if (!perPage || !directory.length) throw Error('Invalid public directory')
const root = 'public/steam-index/recovery'
mkdirSync(root, { recursive: true })
for (let i = 0; i < directory.length; i += perPage) {
  const games = directory
    .slice(i, i + perPage)
    .map(([id, name, tags]) => ({ id, name, tags: tags.join(' · ') || 'Steam · ' + id }))
  writeFileSync(
    root + '/' + (i / perPage + 1) + '.json',
    JSON.stringify({ games, start: i, count: directory.length }),
  )
}
