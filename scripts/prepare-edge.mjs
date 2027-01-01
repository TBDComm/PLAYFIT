// This module is bundled into the Pages worker. Only copy deliberately public fields.
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const publicConfig = {
  revision: randomUUID(),
  css: readFileSync('app/games/Catalog.module.css', 'utf8'),
  analytics: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '',
  ads: process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || '',
  database: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
}
writeFileSync('lib/edge-public.generated.mjs', 'export default ' + JSON.stringify(publicConfig) + '\n')
