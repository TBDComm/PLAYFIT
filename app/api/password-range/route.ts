export const runtime = 'edge'
export const dynamic = 'force-dynamic'

const headers = {
  'Content-Type': 'text/plain; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
}

// A same-origin proxy keeps the user's IP, account and site cookies out of
// the range lookup. Do not log the prefix or include it in a site URL.
export async function POST(req: Request) {
  const invalid = () => new Response(null, { status: 400, headers })
  if (req.headers.get('sec-fetch-site') === 'cross-site' ||
      !req.headers.get('content-type')?.startsWith('text/plain') ||
      Number(req.headers.get('content-length')) > 5) return invalid()

  const prefix = await req.text()
  if (prefix.length !== 5 || !/^[A-F0-9]{5}$/.test(prefix)) return invalid()
  try {
    const upstream = await fetch('https://api.pwnedpasswords.com/range/' + prefix, {
      headers: { 'Add-Padding': 'true', 'User-Agent': 'Guildeline-Password-Check' },
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    })
    if (upstream.status === 200) return new Response(upstream.body, { headers })
  } catch {
    // Do not store any request details in logs.
  }
  return new Response(null, { status: 503, headers })
}
