// Offline test of the exact script used by GitHub Actions. No external services or credentials.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const source = await readFile(new URL('./sync-steam.mjs', import.meta.url), 'utf8')
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const script = new AsyncFunction('fetch', 'process', 'console', 'setTimeout', source)
const stamp = '2027-01-01T01:23:45.000Z'
async function run(event, mode = 'ok') {
  const log = []
  const proc = {
    env: {
      GITHUB_EVENT_NAME: event,
      CHECK_ONLY: 'true',
      ACTIONS_ID_TOKEN_REQUEST_URL: 'https://local.invalid/token',
    },
  }
  const fakeFetch = async (url, options = {}) => {
    if (url instanceof URL) return Response.json({ value: 'mock' })
    if (url.endsWith('/sitemap.xml')) {
      log.push('verify')
      return new Response('<loc>https://guildeline.com/games/123</loc>', {
        headers: {
          'X-Search-Updated-At': mode === 'stale' ? '2023-01-01' : stamp,
          'X-Search-Catalog': 'daily',
        },
      })
    }
    const { sync, check } = JSON.parse(options.body)
    log.push((check ? 'check ' : '') + sync)
    if (sync === 'search')
      return Response.json({ search: true, checkOnly: check, refreshedAt: stamp, games: 1 })
    if (mode === sync) return Response.json({ error: 'Failed' }, { status: 400 })
    return Response.json({ checkOnly: check, lane: sync, scanned: 1, tagged: 1, multiplayer: 1, more: false })
  }
  await script(fakeFetch, proc, { log() {}, warn() {}, error() {} }, (cb) => cb())
  return { log, exit: proc.exitCode }
}
assert.deepEqual((await run('schedule')).log, ['changed', 'rotation', 'search', 'verify'])
assert.deepEqual((await run('workflow_dispatch')).log, [
  'check changed',
  'check rotation',
  'check search',
  'verify',
])
assert.deepEqual((await run('push')).log, [
  'check search',
  'check rotation',
  'changed',
  'rotation',
  'search',
  'verify',
])
for (const mode of ['changed', 'rotation']) {
  const { exit, log } = await run('schedule', mode)
  assert.equal(exit, 1)
  assert.deepEqual(log, ['changed', 'rotation'])
}
await assert.rejects(run('schedule', 'stale'), /sitemap/)
console.log('PASS scheduled, dry-run, push, both partial failures and stale publication')
