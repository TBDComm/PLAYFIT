import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import {
  parseSteamUrl,
  resolveVanityUrl,
  getOwnedGames,
  sleep,
  getPopularMultiplayerGames,
} from '@/lib/steam'
import { picks, multiTag, steamUrl, supportsGroup } from '@/lib/tonight'
import { partyPrices } from '@/lib/party-prices'
import {
  isDbReady,
  getTagsForGames,
  getUserTagWeights,
  scoreCandidates,
  saveSquadSession,
} from '@/lib/supabase'
import { buildTagProfile, analyzeSquad, rankSquad, affordable } from '@/lib/squad'
import type { ErrorCode, SquadMember, SquadRecommendationCard } from '@/types'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

// URL에서 steamId 추출 — vanity면 API 조회
async function resolveSteamId(url: string): Promise<string | null> {
  const parsed = parseSteamUrl(url.trim())
  if (parsed.type === 'invalid') return null
  if (parsed.type === 'steamid') return parsed.steamId
  return resolveVanityUrl(parsed.vanity)
}

// share_token 생성 — crypto.randomUUID() hex 앞 24자
function generateShareToken(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 24)
}

export async function POST(request: NextRequest) {
  const [cookieStore, body] = await Promise.all([
    cookies(),
    request.json() as Promise<{ memberUrls?: unknown; budget?: unknown; freeOnly?: unknown }>,
  ])

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {},
      },
    },
  )

  try {
    // 1. 입력 검증
    const memberUrls = Array.isArray(body.memberUrls) ? (body.memberUrls as string[]) : []
    if (
      memberUrls.length < 2 ||
      memberUrls.length > 4 ||
      memberUrls.some((u) => typeof u !== 'string' || u.length > 250)
    ) {
      return NextResponse.json(
        { error: 'INVALID_URL' satisfies ErrorCode, message: 'Squad requires 2–4 members' },
        { status: 400 },
      )
    }
    const freeOnly = body.freeOnly === true
    const budget = !freeOnly && typeof body.budget === 'number' ? body.budget : null

    // 2. 호스트 세션 + DB 준비 병렬 체크
    const [
      {
        data: { user },
      },
      dbReady,
    ] = await Promise.all([supabase.auth.getUser(), isDbReady()])
    if (!dbReady) {
      return NextResponse.json({ error: 'DB_NOT_READY' satisfies ErrorCode }, { status: 503 })
    }
    const hostUserId = user?.id ?? null

    // 3. URL → steamId 변환 (병렬 가능 — API rate limit 낮음)
    const steamIdResults = await Promise.all(memberUrls.map(resolveSteamId))
    const steamIds = steamIdResults.filter((id): id is string => id !== null)
    if (steamIds.length !== memberUrls.length || new Set(steamIds).size !== steamIds.length) {
      return NextResponse.json(
        { error: 'INVALID_URL' satisfies ErrorCode, message: 'Could not resolve Steam URLs' },
        { status: 400 },
      )
    }

    // 4. 각 멤버 Steam 게임 목록 순차 조회 (200ms 딜레이 — Steam rate limit 방어)
    type OwnedResult = {
      steamId: string
      playHistory: import('@/types').PlayHistory[]
      ownedAppIds: number[]
    }
    const validMembers: OwnedResult[] = []
    const skippedReasons: string[] = []

    for (const steamId of steamIds) {
      const result = await getOwnedGames(steamId)
      if (result === 'PRIVATE_PROFILE' || result === 'INSUFFICIENT_HISTORY') {
        skippedReasons.push(`${steamId}: ${result}`)
      } else {
        validMembers.push({ steamId, ...result })
      }
      if (steamId !== steamIds[steamIds.length - 1]) await sleep(200)
    }

    // 유효 멤버 2명 미만이면 에러
    if (validMembers.length === 0) {
      return NextResponse.json({ error: 'ALL_PRIVATE' satisfies ErrorCode }, { status: 400 })
    }
    if (validMembers.length < 2) {
      return NextResponse.json({ error: 'NOT_ENOUGH_MEMBERS' satisfies ErrorCode }, { status: 400 })
    }

    // 5. 모든 멤버 appId 합집합으로 태그 한 번에 조회
    const allPlayedAppIds = [...new Set(validMembers.flatMap((m) => m.playHistory.map((g) => g.appid)))]

    const [gameTags, hostWeights] = await Promise.all([
      getTagsForGames(allPlayedAppIds),
      // 호스트 weights: 로그인 유저 ID 우선, 없으면 첫 멤버 steamId
      hostUserId
        ? getUserTagWeights(hostUserId, 'user_id')
        : getUserTagWeights(validMembers[0].steamId, 'steam_id'),
    ])

    // 6. 각 멤버 TagProfile 생성 → Squad 분석
    const squadMembers: SquadMember[] = validMembers.map((m) => ({
      steamId: m.steamId,
      tagProfile: buildTagProfile(m.playHistory, gameTags),
      ownedAppIds: m.ownedAppIds,
    }))

    const analysis = analyzeSquad(squadMembers)

    if (Object.keys(analysis.mergedProfile).length === 0) {
      return NextResponse.json({ error: 'TAG_EXTRACTION_FAILED' satisfies ErrorCode }, { status: 400 })
    }

    const excluded = new Set(analysis.allExcludedAppIds)
    const n = squadMembers.length
    const freeSuggestions = picks.filter((g) => g.free && !excluded.has(g.id) && supportsGroup(g.id, n))
    const [pool, popular, extraTags] = await Promise.all([
      scoreCandidates(analysis.mergedProfile, hostWeights, Array.from(excluded, String), 180),
      getPopularMultiplayerGames(),
      (freeOnly || budget !== null) && freeSuggestions.length
        ? getTagsForGames(freeSuggestions.map((g) => g.id))
        : Promise.resolve(null),
    ])
    if (extraTags) {
      for (const g of freeSuggestions) {
        if (!pool.some((c) => Number(c.appid) === g.id))
          pool.push({
            appid: String(g.id),
            name: g.title,
            tags: { Multiplayer: 1, ...extraTags.get(g.id) },
            score: 0,
          })
      }
    }
    const ranked = rankSquad(
      pool.filter((g) => multiTag(g.tags) && supportsGroup(Number(g.appid), n)),
      squadMembers,
      analysis.mergedProfile,
    )
    const other = popular.filter((g) => !excluded.has(g.appid) && supportsGroup(g.appid, n))
    // Prefer checking plausible free games when the price cache is cold.
    // Always confirm the actual price separately before applying a budget.
    const likelyFree = new Set(pool.filter((g) => g.tags?.['Free to Play']).map((g) => Number(g.appid)))
    const knownFree = new Set(freeSuggestions.map((g) => g.id))
    const priority = (g: { appid: number }) => (knownFree.has(g.appid) ? 2 : likelyFree.has(g.appid) ? 1 : 0)
    const queue = freeOnly || budget === 0 ? [...ranked].sort((a, b) => priority(b) - priority(a)) : ranked
    const byId = new Map(
      [...queue.slice(0, 10), ...other.slice(0, 4), ...queue.slice(10), ...other.slice(4)].map((g) => [
        g.appid,
        g,
      ]),
    )
    const prices = await partyPrices(Array.from(byId.values()), 12)
    const eligible = (g: { appid: number }) => affordable(prices.get(g.appid), freeOnly, budget)
    const choices = ranked.filter(eligible)
    if (!choices.length)
      return NextResponse.json({ error: 'NO_GAMES_IN_BUDGET' satisfies ErrorCode }, { status: 400 })
    function card(g: { appid: number; name: string }): SquadRecommendationCard {
      const price = prices.get(g.appid)
      return {
        appid: g.appid,
        name: g.name,
        price_krw: price?.price_krw ?? null,
        is_free: price?.is_free ?? false,
        metacritic_score: price?.metacritic_score,
        store_url: steamUrl(g.appid),
        tag_snapshot: [],
        reason: 'Steam 멀티플레이 인기작',
      }
    }
    function pick(g: (typeof choices)[number], member?: number) {
      const score = member === undefined ? g.fit : g.scores[member]
      const tags =
        member === undefined
          ? g.tags
          : Object.keys(squadMembers[member].tagProfile)
              .filter((t) => g.tags.includes(t))
              .sort((a, b) => squadMembers[member].tagProfile[b] - squadMembers[member].tagProfile[a])
      const match = tags.length
        ? tags.slice(0, 3).join(' · ') +
          ' 태그가 ' +
          (member === undefined ? '우리 취향' : '내 취향') +
          '과 겹쳐요.'
        : '멀티플레이 태그가 있는 후보예요.'
      const base = card(g)
      const total = base.is_free
        ? '기본 게임 무료'
        : base.price_krw
          ? n + '명 개별 구매 시 약 ' + (n * base.price_krw).toLocaleString('ko-KR') + '원'
          : '상점에서 가격 확인'
      return { ...base, reason: match + ' ' + total, tag_snapshot: tags, match_score: score }
    }
    const groupRecs = choices.slice(0, 5).map((g) => pick(g))
    const memberPicks: Record<string, SquadRecommendationCard[]> = {}
    squadMembers.forEach((member, i) => {
      memberPicks[member.steamId] = [...choices]
        .filter((g) => g.scores[i] > 0)
        .sort((a, b) => b.scores[i] - a.scores[i])
        .slice(0, 2)
        .map((g) => pick(g, i))
    })
    const analysisReason =
      '게임별 점수는 멤버별 태그 유사도 평균 65%, 가장 낮은 유사도 25%, 그룹 취향과의 유사도 10%를 합산했어요. 인원 제한과 온라인 지원 여부, 패스와 실제 결제 금액은 Steam에서 확인하세요.'
    const used = new Set([...groupRecs, ...Object.values(memberPicks).flat()].map((g) => g.appid))
    const popularMultiplayer = other
      .filter((g) => !used.has(g.appid) && eligible(g))
      .slice(0, 5)
      .map(card)

    const shareToken = generateShareToken()
    await saveSquadSession({
      share_token: shareToken,
      host_user_id: hostUserId,
      member_steam_ids: validMembers.map((m) => m.steamId),
      member_count: validMembers.length,
      merged_profile: analysis.mergedProfile,
      result_cards: groupRecs,
      match_scores: analysis.matchScores,
      avg_match_score: analysis.avgMatchScore,
      top_shared_tags: analysis.topSharedTags,
      conflict_tags: analysis.conflictTags,
      budget_krw: budget,
      free_only: freeOnly,
      member_picks: memberPicks,
      analysis_reason: analysisReason || undefined,
      popular_multiplayer: popularMultiplayer.length > 0 ? popularMultiplayer : undefined,
    })

    return NextResponse.json({
      shareToken,
      shareUrl: `/squad/${shareToken}`,
      avgMatchScore: analysis.avgMatchScore,
      matchScores: analysis.matchScores,
      topSharedTags: analysis.topSharedTags,
      conflictTags: analysis.conflictTags,
      recommendations: groupRecs,
      memberPicks,
      skipped: skippedReasons,
    })
  } catch (e: unknown) {
    const err = e as Error
    console.error('[squad] GENERAL_ERROR:', err.message, err.stack)
    return NextResponse.json({ error: 'GENERAL_ERROR' satisfies ErrorCode }, { status: 500 })
  }
}
