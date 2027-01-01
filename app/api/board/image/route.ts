import { NextRequest } from 'next/server'
import { serviceSupabase as db } from '@/lib/supabase'
import { bucket } from '@/lib/board-server'
import { isRoom } from '@/lib/community'
export const dynamic = 'force-dynamic'
export const runtime = 'edge'
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') || ''
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
  if (isRoom(id)) {
    const { data } = await db
      .from('board_entries')
      .select('image')
      .eq('id', id)
      .eq('hidden', false)
      .maybeSingle()
    if (data?.image) {
      const { data: link } = await db.storage.from(bucket).createSignedUrl(data.image + '.webp', 120)
      if (link) return new Response(null, { status: 302, headers: { ...headers, Location: link.signedUrl } })
    }
  }
  return new Response(null, { status: 404, headers })
}
