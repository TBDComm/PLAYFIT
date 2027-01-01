import type { Metadata } from 'next'

export const isEnglish = (path: string) => path === '/en' || path.startsWith('/en/')
export function localPath(path: string, en: boolean) {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  const bare = path.replace(/^\/en(?=\/|[?#]|$)/, '') || '/'
  if (!en) return bare.startsWith('/') ? bare : '/' + bare
  return '/en' + bare.replace(/^\/(?=[?#]|$)/, '')
}
export function alternates(path: string, en: boolean) {
  const ko = localPath(path, false)
  return { canonical: localPath(ko, en), languages: { ko, en: localPath(ko, true), 'x-default': ko } }
}

export function pageMeta(m: Metadata, en: boolean): Metadata {
  const canonical = m.alternates?.canonical
  if (typeof canonical !== 'string') return m
  const path = canonical.replace(/^https:\/\/guildeline\.com/, '')
  const alternatives = alternates(path, en)
  const locale = en ? 'en_US' : 'ko_KR'
  const images = [en ? '/hub-art/camp.png' : '/opengraph-image']
  return {
    ...m,
    alternates: alternatives,
    openGraph: {
      type: 'website',
      siteName: 'Guildeline',
      images,
      ...m.openGraph,
      locale,
      url: alternatives.canonical,
      title: m.title,
      description: m.description,
    },
    twitter: {
      card: 'summary_large_image',
      images,
      ...m.twitter,
      title: m.title,
      description: m.description,
    },
  } as Metadata
}

// These strings are identifiers shared with the Steam sync, SQL filters and existing rooms.
const labels: Record<string, string> = {
  협동: 'Co-op',
  대결: 'PvP',
  느긋하게: 'Relaxed',
  온라인: 'Online',
  로컬: 'Local',
  멀티플레이: 'Multiplayer',
  생존: 'Survival',
  자유: 'Optional',
  필수: 'Required',
  '사용 안 함': 'Off',
  즐겜: 'Casual',
  '초보 환영': 'Beginners welcome',
  진지하게: 'Competitive',
  '도전 과제': 'Achievements',
  둘이서: '2 players',
  '3~4명': '3–4 players',
  '5명 이상': '5+ players',
}
export const optionLabel = (value: string, en: boolean) => (en ? (labels[value] ?? value) : value)

const errors: Record<string, string> = {
  '로그인이 필요합니다.': 'Please sign in.',
  '다시 로그인해 주세요.': 'Sign in again.',
  '한 번에 방을 3개까지 열 수 있어요.': 'You can host up to three rooms at a time.',
  '시작 시간을 확인해 주세요.': 'Check your start time.',
  '잠시 후 다시 평가해 주세요.': 'Wait a moment before rating again.',
  '모집이 끝났거나 삭제된 방이에요.': 'This room has closed or been removed.',
  '방장만 방을 닫을 수 있어요.': 'Only the host can close this room.',
  '이미 정원이 찼어요.': 'This room is full.',
  '방장은 방을 닫아 주세요.': 'As host, please close the room.',
  '방에 참여한 후 대화할 수 있어요.': 'Join the room to chat.',
  '메시지를 너무 빨리 보내고 있어요.': 'Slow down before sending another message.',
  '하루에 투표를 12개까지 만들 수 있어요.': 'You can create up to 12 polls per day.',
  '투표 후보를 확인해 주세요.': 'Check your poll choices.',
  '링크와 선택한 게임을 확인해 주세요.': 'Check the link and selected games.',
  '투표가 끝났거나 링크가 올바르지 않아요.': 'Voting has ended or the link is invalid.',
  'Steam에서 확인되지 않는 게임이 있어요. 후보를 다시 확인해 주세요.':
    'A game is unavailable on Steam. Check your shortlist.',
  '서로 다른 두 명에서 네 명까지 입력해 주세요.': 'Enter 2–4 different profiles.',
  'Steam 프로필 주소를 확인해 주세요.': 'Check the Steam profile URL.',
  'Steam 프로필을 찾을 수 없어요.': 'Steam profile not found.',
  '같은 계정을 두 번 입력했어요.': 'Remove the duplicate account.',
  '목록을 읽을 수 없는 멤버가 있어요. 모두 Steam 게임 세부 정보를 공개했는지 확인해 주세요.':
    'Check that every player has made Game details public in Steam privacy settings.',
  '댓글은 1~500자 사이여야 합니다.': 'Enter 1–500 characters.',
  '원래 댓글을 찾지 못했습니다.': 'Original comment not found.',
  '1시간에 최대 5개의 댓글을 작성할 수 있습니다.': 'You can post up to five comments per hour.',
  '입력한 내용을 확인해 주세요.': 'Check your entries.',
  'Steam에서 게임을 확인하지 못했어요. 다른 게임을 선택하거나 잠시 후 다시 시도해 주세요.':
    'Steam could not verify the game. Try another title or retry later.',
  '검색 조건을 확인해 주세요.': 'Check your search filters.',
}
export function apiError(message: string | undefined, en: boolean) {
  if (!en || !message) return message
  return errors[message] ?? 'Couldn’t complete your request. Please try again later.'
}
