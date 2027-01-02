import { plans, guides } from './english-guides'
import { optionLabel } from './locale'
import { picks } from './tonight'

export const genreNames: Record<string, string> = {
  Action: '액션',
  Adventure: '어드벤처',
  Casual: '캐주얼',
  Indie: '인디',
  'Massively Multiplayer': '대규모 멀티플레이',
  Racing: '레이싱',
  RPG: 'RPG',
  Simulation: '시뮬레이션',
  Sports: '스포츠',
  Strategy: '전략',
  'Free to Play': '무료',
  'Early Access': '앞서 해보기',
}
export function genreSlug(genre: string) {
  return genre.toLowerCase().replace(/\s+/g, '-')
}

export const featureGames = [
  ...picks.map((g) => ({
    id: g.id,
    title: g.title,
    free: g.free,
    range: g.min === g.max ? g.min + '인' : g.min + '~' + g.max + '인',
    note: g.tip,
    mode: g.mood,
    plan: g.plan,
  })),
  {
    id: 550,
    title: 'Left 4 Dead 2',
    free: false,
    range: '캠페인 4인',
    mode: '협동',
    plan: '안전실까지 한 구간',
    note: '맨 앞과 맨 뒤를 맡을 사람을 정하세요. 한 명을 구하러 흩어지기보다 둘씩 움직이면 첫 캠페인에서 낙오를 줄일 수 있어요.',
  },
  {
    id: 739630,
    title: 'Phasmophobia',
    free: false,
    range: '최대 4인',
    mode: '협동',
    plan: '작은 집에서 첫 조사',
    note: '장비를 하나씩 나눠 들고 증거를 말로 확인하세요. 공포에 약한 친구는 차량에서 활동 수치를 읽고 장비 위치를 안내해도 좋아요.',
  },
  {
    id: 105600,
    title: 'Terraria',
    free: false,
    range: '온라인 멀티',
    mode: '협동',
    plan: '첫 집 짓기와 지하 탐험',
    note: '한 명은 집과 작업대를, 나머지는 횃불과 밧줄을 준비해 보세요. 서로 다른 속도로 진행한다면 보스를 소환할 때만 전원 집결하는 규칙이 잘 맞아요.',
  },
  {
    id: 108600,
    title: 'Project Zomboid',
    free: false,
    range: '온라인 멀티',
    mode: '생존',
    plan: '첫 은신처에서 만나기',
    note: '시작 마을과 집결할 건물을 정하고 음식을 찾는 조와 출입구를 막을 조로 나눠 보세요. 좀비보다 제작과 건축이 좋다면 아래 후보의 건설 태그를 확인하세요.',
  },
  {
    id: 252490,
    title: 'Rust',
    free: false,
    range: '온라인 멀티',
    mode: '생존',
    plan: '거점을 짓기 전 서버 고르기',
    note: '접속 시간과 서버 초기화 주기를 먼저 맞추세요. 다른 팀의 습격보다 거점 건설을 좋아한다면 전투보다 제작과 탐험에 무게를 둔 게임을 비교해 보세요.',
  },
]
export const featured = new Map(featureGames.map((g) => [String(g.id), g]))
export const aliases: Record<string, string> = {
  252490: '러스트',
  105600: '테라리아',
  108600: '프로젝트 좀보이드',
  413150: '스타듀 밸리',
  1966720: '리썰 컴퍼니',
  620: '포탈 2',
  1568590: '구스 구스 덕',
  1509960: '피코 파크',
  739630: '파스모포비아',
  892970: '발하임',
  548430: '딥 록 갤럭틱',
  550: '레프트 4 데드 2',
  945360: '어몽 어스',
  291550: '브롤할라',
}
export function displayTitle(id: string, name: string) {
  return aliases[id] ? aliases[id] + ' (' + name + ')' : name
}

type Collection = {
  slug: string
  label: string
  title: string
  intro: string
  advice: string
  ids: number[]
  players?: number
  free?: boolean
  coop?: boolean
  blog: string
  notes?: Record<number, string>
}
export const collections: Collection[] = [
  {
    slug: '4-player',
    label: '4인 협동',
    title: '스팀 4인 협동 게임 추천',
    players: 4,
    coop: true,
    blog: 'four-player-coop',
    intro:
      '넷이서 한 시간만 모인다면 임무가 끝나는 게임, 매주 만난다면 진행 상황을 이어갈 게임을 골라 보세요. 각자 맡을 일과 첫 판 목표를 비교했어요.',
    advice:
      '조작에 익숙하지 않은 친구가 있으면 피코 파크에서 시작해 보세요. 탐험과 전투를 나누고 싶다면 딥 록 갤럭틱, 대화가 어려운 날에는 핑으로도 움직이기 좋은 건파이어 리본을 권해요.',
    ids: [548430, 1509960, 1217060, 1966720, 632360],
  },
  {
    slug: 'free-multiplayer',
    label: '무료 멀티',
    title: '스팀 무료 멀티게임 추천',
    free: true,
    blog: 'free-party-games',
    intro:
      '기본 게임을 무료로 시작할 수 있는 스팀 멀티게임을 모았어요. 둘이 단서를 맞추는 퍼즐부터 여럿이 대화하는 추리까지 인원과 음성 채팅 여건에 맞춰 보세요.',
    advice:
      '둘이 마이크를 쓸 수 있다면 위 워 히어, 음성 채팅이 어렵다면 브롤할라로 시작하세요. 다섯 명 이상이라면 토론이 좋은지 짧은 라운드가 좋은지부터 투표해 보세요. 추가 콘텐츠는 유료일 수 있어요.',
    ids: [582500, 291550, 1568590, 1782210],
  },
  {
    slug: 'coop-horror',
    label: '협동 공포',
    title: '친구랑 할 스팀 4인 협동 공포 게임 추천',
    players: 4,
    coop: true,
    blog: 'horror-games',
    intro:
      '귀신을 조사할 때의 긴장감, 낯선 건물에서 마주치는 공포, 좀비 무리를 돌파하는 액션은 함께하는 방식도 달라요. 네 명이 온라인에서 할 수 있는 세 가지 선택을 비교해 보세요.',
    advice:
      '무서운 장면을 견디기 어려운 팀원이 있다면 차량이나 함선에서 동료를 안내하는 역할부터 맡아 보세요. 도중에 그만둘 수 있도록 첫 판 종료 기준을 함께 정하는 것도 좋아요.',
    ids: [739630, 1966720, 550],
  },
  {
    slug: '6-plus',
    label: '6인 이상',
    title: '6인 이상 함께하는 스팀 파티 게임 추천',
    players: 6,
    blog: 'free-party-games',
    intro:
      '여섯 명이 모여도 두 팀으로 나눌 필요가 없는 게임을 골랐어요. 여덟 명이 넘는 모임은 각 게임의 최대 인원을 먼저 확인하세요.',
    advice:
      '홀수로 남는 친구가 걱정되면 개인전이나 추리 게임이 편해요. 늦게 오는 친구가 있다면 한 판이 짧은 게임으로 시작하고 다 모였을 때 역할을 나눠 보세요.',
    ids: [945360, 1568590, 1509960, 291550, 1782210, 892970],
  },
  {
    slug: 'low-spec',
    label: '저사양 PC',
    title: '저사양 PC로 즐기는 스팀 멀티게임 추천',
    blog: 'budget-games',
    intro:
      'Steam에 표시된 Windows 최소 메모리가 4GB 이하인 게임을 비교했어요. 친구의 노트북에서 무리 없이 실행될지 구매 전에 상점의 그래픽과 운영체제 조건도 확인하세요.',
    advice:
      '메모리만으로 실행 여부를 보장할 수 없어요. 가장 느린 PC에서 먼저 튜토리얼을 돌려 보고, 화상 통화나 화면 공유를 끈 상태에서도 프레임이 떨어지는지 확인하세요.',
    notes: { 945360: '최소 메모리 1GB', 105600: '최소 메모리 2.5GB', 1509960: '최소 메모리 4GB' },
    ids: [945360, 105600, 1509960],
  },
  {
    slug: '2-player',
    label: '2인 협동',
    title: '둘이서 할 스팀 2인 협동 게임 추천',
    players: 2,
    coop: true,
    blog: 'two-player-puzzles',
    intro:
      '두 사람이 서로 다른 단서를 설명할지, 같은 장애물을 함께 넘을지 골라 보세요. 온라인에서 둘이 시작할 수 있는 퍼즐과 긴 호흡의 모험을 비교했어요.',
    advice:
      '오늘 처음 만난 친구와는 한 퍼즐씩 번갈아 설명하기 좋은 포탈 2를, 둘이 꾸준히 시간을 낼 수 있다면 잇 테이크 투를 추천해요. 구매 전에 친구 패스 조건도 살펴보세요.',
    ids: [620, 582500, 1426210, 1509960],
  },
  {
    slug: 'no-mic',
    label: '노마이크',
    title: '마이크 없이 친구랑 할 스팀 협동 게임 추천',
    coop: true,
    blog: 'coop-games',
    intro:
      '음성 채팅을 켜지 않는 날에는 둘이 같은 대상을 가리킬 수 있는지, 한 사람이 잠시 멈춰도 되는지가 중요해요. 핑으로 위치를 정하고 각자 할 일을 나눌 수 있는 게임을 골랐어요.',
    advice:
      '둘이라면 포탈 2에서 핑을 찍은 벽에 포탈을 열어 보세요. 네 명은 딥 록 갤럭틱에서 레이저 포인터로 광물과 이동 경로를 알려 주세요. 대화가 가끔 끊기는 날엔 테라리아에서 집을 짓고, 보스전 직전에만 채팅으로 모이는 편이 좋아요.',
    ids: [620, 548430, 105600, 413150],
  },
  {
    slug: 'one-hour',
    label: '한 시간 모임',
    title: '오늘 한 시간만 친구랑 할 수 있는 스팀 멀티게임 추천',
    blog: 'four-player-coop',
    intro:
      '설치와 업데이트가 끝난 친구들끼리 접속하고 60분 안에 마칠 수 있도록 한 판의 끝을 정해 봐요. 소개한 시간은 모임 운영 예시이며 전체 게임의 클리어 시간이 아니에요.',
    advice:
      '10분은 초대와 설정에, 마지막 10분은 마무리에 남겨 두세요. 한 명이 먼저 나가야 한다면 브롤할라에서 세 판만 하거나 피코 파크 한 구역에 도전하세요. 두 명이 끝까지 함께라면 포탈 2에서 한 코스를 정하고 막힌 퍼즐은 다음에 이어 가세요.',
    ids: [291550, 1509960, 620, 413150],
  },
  {
    slug: 'six-player-survival',
    label: '5~6인 생존',
    title: '친구 5~6명이 함께할 온라인 생존 게임 추천',
    players: 6,
    blog: 'open-world-games',
    intro:
      '다섯 명 이상이면 먼저 서버 정원과 파티 인원 제한을 확인하세요. 서버 설정이나 운영 규칙에 따라 같은 게임에서도 여섯 명이 한 팀으로 움직일 수 있는지가 달라져요.',
    advice:
      '첫날 모두 모이면 발하임에서 집 짓기, 식량, 탐험을 두 명씩 나눠 보세요. 좀보이드는 같은 버전과 모드를 맞추고 출발 마을을 통일해야 합류가 쉬워요. 러스트에서는 소규모 팀 전용 서버를 피하고 서버 설명에서 그룹 인원 규칙을 먼저 확인하세요.',
    ids: [892970, 108600, 252490],
  },
  {
    slug: 'survival',
    label: '온라인 생존',
    title: '온라인 생존 게임 추천 · 좀보이드와 러스트 다음에 할 게임',
    blog: 'open-world-games',
    intro:
      '약탈과 기지 방어, 자원 수집과 탐험, 좀비를 피해 버티는 생존 중 친구들과 가장 오래 즐긴 순간은 무엇이었나요? 함께할 목표로 다음 게임을 좁혀 보세요.',
    advice:
      '접속 시간이 달라 자주 만나기 어렵다면 발하임이나 테라리아에서 공동 거점을 만들고 함께 접속한 날에만 보스를 잡아 보세요. 다른 플레이어와의 긴장감을 원한다면 러스트의 서버 규칙을 먼저 비교하세요.',
    ids: [108600, 252490, 892970, 105600],
  },
]
export function gamesFor(c: Collection) {
  return c.ids.map((id) => featured.get(String(id))!)
}
export function voteLink(ids: (string | number)[]) {
  return '/tonight?games=' + ids.slice(0, 8).join(',') + '#shortlist'
}

export function guideData(en: boolean) {
  if (!en) return { collections, featured }
  const englishGames = new Map(
    featureGames.map((g) => {
      const [plan, note] = plans[g.id]
      const range = g.range.endsWith('인')
        ? g.range
            .replace('캠페인 ', 'Campaign · ')
            .replace('최대 ', 'Up to ')
            .replace('~', '–')
            .replace('인', ' players')
        : 'Online multiplayer'
      return [String(g.id), { ...g, plan, note, range, mode: optionLabel(g.mode, true) }] as const
    }),
  )
  const englishCollections = collections.map((c) => {
    const [label, title, intro, advice] = guides[c.slug]
    const notes =
      c.notes &&
      Object.fromEntries(
        Object.entries(c.notes).map(([id, n]) => [id, n.replace('최소 메모리 ', 'Minimum RAM ')]),
      )
    return { ...c, label, title, intro, advice, notes }
  })
  return { collections: englishCollections, featured: englishGames }
}
