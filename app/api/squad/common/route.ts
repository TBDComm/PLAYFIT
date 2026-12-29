import { getAllLibraryGames, resolveVanityUrl, type LibraryGame } from '@/lib/steam'
import { partyPrices } from '@/lib/party-prices'
import { multiTag, supportsGroup, picks } from '@/lib/tonight'
import { almostShared, sharedLibrary } from '@/lib/shared-library'
import { getTagsForGames } from '@/lib/supabase'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

const reply = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  })

export async function POST(req: Request) {
  if (
    !req.headers.get('content-type')?.startsWith('application/json') ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  )
    return reply({ message: '요청을 확인해 주세요.' }, 403)
  const body = await req.json().catch(() => null)
  const inputs: unknown = body?.memberUrls
  if (!Array.isArray(inputs) || inputs.length < 2 || inputs.length > 4)
    return reply({ message: '서로 다른 두 명에서 네 명까지 입력해 주세요.' }, 400)
  try {
    const ids = new Set<string>()
    for (const value of inputs) {
      const match =
        typeof value === 'string' &&
        value
          .trim()
          .match(
            /^(?:https?:\/\/)?(?:www\.)?steamcommunity\.com\/(?:profiles\/(\d{17})|id\/([\w-]{2,64}))(?:[/?#].*)?$/i,
          )
      if (!match) return reply({ message: 'Steam 프로필 주소를 확인해 주세요.' }, 400)
      const id = match[1] || (await resolveVanityUrl(match[2]))
      if (!id) return reply({ message: 'Steam 프로필을 찾을 수 없어요.' }, 400)
      if (ids.has(id)) return reply({ message: '같은 계정을 두 번 입력했어요.' }, 400)
      ids.add(id)
    }
    const lists: LibraryGame[][] = []
    for (const id of ids) {
      const games = await getAllLibraryGames(id)
      if (games === 'PRIVATE_PROFILE')
        return reply(
          {
            message:
              '목록을 읽을 수 없는 멤버가 있어요. 모두 Steam 게임 세부 정보를 공개했는지 확인해 주세요.',
          },
          400,
        )
      lists.push(games)
    }
    const shared = sharedLibrary(lists)
    // Tag lookup is optional. Never discard a matching game for lack of tags.
    const near = almostShared(lists)
    const all = [...shared.slice(0, 1500), ...near.slice(0, 300)]
    const multiplayer = new Set<number>(picks.map((g) => g.id))
    const batches = []
    for (let i = 0; i < all.length; i += 90) {
      batches.push(
        getTagsForGames(all.slice(i, i + 90).map((g) => g.appid)).then((tags) => {
          for (const [id, votes] of tags) if (multiTag(votes)) multiplayer.add(id)
        }),
      )
    }
    await Promise.allSettled(batches)
    const fits = (g: { appid: number }) => multiplayer.has(g.appid) && supportsGroup(g.appid, lists.length)
    const shortlist = near.filter(fits).slice(0, 6)
    const prices = await partyPrices(shortlist, 6).catch(() => null)
    const almost = shortlist.map((g) => ({ ...g, price: prices?.get(g.appid)?.price_krw ?? null }))
    return reply({
      games: shared.map((g) => ({ ...g, multi: multiplayer.has(g.appid), fits: fits(g) })),
      almost,
    })
  } catch {
    return reply({ message: 'Steam에서 목록을 가져오지 못했어요. 잠시 후 다시 시도해 주세요.' }, 502)
  }
}
