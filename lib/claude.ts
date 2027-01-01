import Anthropic from '@anthropic-ai/sdk'
import type { Recommendation } from '@/types'

interface PlayHistoryForClaude {
  name: string
  playtime_hours: number
  top_tags: string[]
}

interface CandidateForClaude {
  appid: number
  name: string
  top_tags: string[]
}

// 모듈 수준 싱글톤 — 매 호출마다 재생성 방지
const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

const SYSTEM_PROMPT =
  "You are a Steam game recommendation engine. Match games to the user's taste based on tag overlap with their play history. Respond ONLY in valid JSON."

export async function getRecommendations(
  playHistory: PlayHistoryForClaude[],
  candidates: CandidateForClaude[],
  en = false,
): Promise<Recommendation[] | 'AI_PARSE_FAILURE'> {
  const userPrompt = `Play history (top 15 by playtime):
${JSON.stringify(playHistory)}

Candidate games:
${JSON.stringify(candidates)}

Rules:
- Select exactly 5 games with highest tag overlap to user history
- Write recommendation reason in 1 short ${en ? 'English' : 'Korean'} sentence
- Reference specific games from user history in the reason
- Never mention popularity or trending
- Never recommend games the user already owns

Response format:
{"recommendations": [{"appid": "", "reason": ""}]}`

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    })

    const raw = message.content[0]?.type === 'text' ? message.content[0].text : ''
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return 'AI_PARSE_FAILURE'
    const parsed = JSON.parse(jsonMatch[0]) as { recommendations: Recommendation[] }
    if (!Array.isArray(parsed.recommendations)) return 'AI_PARSE_FAILURE'
    return parsed.recommendations
  } catch (e) {
    console.error('[claude] AI_PARSE_FAILURE:', e)
    return 'AI_PARSE_FAILURE'
  }
}
