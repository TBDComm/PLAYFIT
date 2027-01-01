import { serviceSupabase as db } from '@/lib/supabase'
import type { BoardData, Filter } from '@/lib/board'

export const bucket = 'board-images'
export async function boardFeed(filter: Filter, uid: string | null = null): Promise<BoardData | null> {
  try {
    const { data, error } = await db
      .rpc('board_feed', { p_uid: uid, p_filter: filter })
      .abortSignal(AbortSignal.timeout(5000))
    return error ? null : data
  } catch {
    return null
  }
}
