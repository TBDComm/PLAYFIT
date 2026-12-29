// Player ranges describe the mode in the note. Minutes are editorial session
// plans (including a suggested stopping point), not measured completion times.
export type PickGame = {
  id: number
  title: string
  min: number
  max: number
  minutes: 30 | 60 | 120
  mood: '협동' | '대결' | '느긋하게'
  free: boolean
  mic: '추천' | '선택' | '필수'
  plan: string
  tip: string
}
export const picks: PickGame[] = [
  {
    id: 548430,
    title: 'Deep Rock Galactic',
    min: 2,
    max: 4,
    minutes: 60,
    mood: '협동',
    free: false,
    mic: '추천',
    plan: '첫 임무는 짧은 채굴로',
    tip: '길을 밝히는 사람과 발판을 놓는 사람이 한 팀으로 움직여 보세요. 집결이 어렵다면 마지막 광석을 캔 뒤 탈출 버튼을 누를 사람부터 정하세요.',
  },
  {
    id: 1509960,
    title: 'PICO PARK',
    min: 2,
    max: 8,
    minutes: 30,
    mood: '협동',
    free: false,
    mic: '추천',
    plan: '한 구역만 깨고 교대',
    tip: '여럿이 동시에 점프할 때 한 명만 신호를 주세요. 실패한 사람 대신 신호를 맡은 사람을 매번 바꾸면 기다리는 친구도 할 일이 생겨요.',
  },
  {
    id: 291550,
    title: 'Brawlhalla',
    min: 2,
    max: 8,
    minutes: 30,
    mood: '대결',
    free: true,
    mic: '선택',
    plan: '비공개 방에서 세 판',
    tip: '실력 차가 크면 첫 판은 개인전으로 해 보세요. 다음 판부터 상위 두 명을 다른 팀에 두면 함께 익히기 좋아요.',
  },
  {
    id: 413150,
    title: 'Stardew Valley',
    min: 2,
    max: 8,
    minutes: 60,
    mood: '느긋하게',
    free: false,
    mic: '선택',
    plan: '게임 속 사흘을 목표로',
    tip: '농사와 낚시를 나눠 맡고 마지막 날에는 번 돈으로 뭘 살지 함께 정하세요. 기존 농장에 합류한다면 새 멤버가 쓸 오두막도 확인하세요.',
  },
  {
    id: 620,
    title: 'Portal 2',
    min: 2,
    max: 2,
    minutes: 60,
    mood: '협동',
    free: false,
    mic: '선택',
    plan: '협동 캠페인 한 코스',
    tip: '퍼즐을 먼저 푼 친구는 답을 말하는 대신 시선이 닿는 곳에 표시만 해 보세요. 두 사람의 포털 색을 구분하는 것부터 시작하면 좋아요.',
  },
  {
    id: 582500,
    title: 'We Were Here',
    min: 2,
    max: 2,
    minutes: 60,
    mood: '협동',
    free: true,
    mic: '필수',
    plan: '첫 수수께끼부터 차근차근',
    tip: '둘이 보는 단서가 달라요. 시작 전에 마이크를 확인하고 기호 하나를 예로 들어 어떤 이름으로 부를지 정하세요. 화면 공유는 잠시 꺼 두는 편을 추천해요.',
  },
  {
    id: 1426210,
    title: 'It Takes Two',
    min: 2,
    max: 2,
    minutes: 120,
    mood: '협동',
    free: false,
    mic: '추천',
    plan: '둘이 한 챕터 이어가기',
    tip: '구매하기 전 친구 패스 초대 조건을 확인하세요. 둘의 도구가 다른 구간에서는 먼저 각자 할 수 있는 동작을 보여 주면 시행착오가 줄어요.',
  },
  {
    id: 945360,
    title: 'Among Us',
    min: 4,
    max: 15,
    minutes: 30,
    mood: '대결',
    free: false,
    mic: '선택',
    plan: '같은 맵으로 두 판',
    tip: '맵이 낯선 친구가 있다면 처음에는 사망 위치와 마지막으로 본 장소만 말해 보세요. 소수로 시작할 때는 임포스터 한 명으로 맞춰 보세요.',
  },
  {
    id: 1966720,
    title: 'Lethal Company',
    min: 2,
    max: 4,
    minutes: 60,
    mood: '협동',
    free: false,
    mic: '추천',
    plan: '첫 할당량에 도전',
    tip: '배에서 길을 알려 줄 사람과 물건을 나를 조를 정하세요. 전원이 처음이라면 무리하게 깊이 들어가지 말고 출구까지 왕복하는 연습부터 해 보세요.',
  },
  {
    id: 892970,
    title: 'Valheim',
    min: 2,
    max: 10,
    minutes: 120,
    mood: '느긋하게',
    free: false,
    mic: '선택',
    plan: '비를 피할 첫 거점 짓기',
    tip: '한 사람은 목재를 모으고 다른 사람은 지붕과 침대를 준비해 보세요. 다음 모임이 불확실하면 보스 공략보다 거점 완성을 마무리 기준으로 삼으세요.',
  },
  {
    id: 1568590,
    title: 'Goose Goose Duck',
    min: 5,
    max: 16,
    minutes: 60,
    mood: '대결',
    free: true,
    mic: '추천',
    plan: '기본 역할로 두 판',
    tip: '첫 판에 역할을 너무 많이 켜지 마세요. 회의 때 마지막 동선을 한 문장씩 이야기하면 말수가 적은 친구도 추리에 끼기 쉬워요.',
  },
  {
    id: 632360,
    title: 'Risk of Rain 2',
    min: 2,
    max: 4,
    minutes: 120,
    mood: '협동',
    free: false,
    mic: '선택',
    plan: '캐릭터를 달리해 한 번 도전',
    tip: '아이템이 한 사람에게 몰리지 않게 다음 상자를 열 친구를 정하세요. 같은 지역에 오래 머물면 난도가 올라가니 이동 시점부터 합의하는 게 좋아요.',
  },
  {
    id: 1217060,
    title: 'Gunfire Reborn',
    min: 2,
    max: 4,
    minutes: 60,
    mood: '협동',
    free: false,
    mic: '선택',
    plan: '서로 다른 무기로 한 번 도전',
    tip: '원하는 무기 종류를 먼저 나눠 두면 쓸 만한 장비를 넘겨주기 편해요. 첫 도전에서는 적이 몰려올 때 다시 모일 위치를 정해 보세요.',
  },
  {
    id: 1782210,
    title: 'Crab Game',
    min: 4,
    max: 35,
    minutes: 30,
    mood: '대결',
    free: true,
    mic: '선택',
    plan: '방을 만들고 짧은 미니게임',
    tip: '일찍 탈락한 사람이 오래 기다리지 않게 다음 게임까지 시간을 정해 두세요. 친구가 적을 때는 탈락 후 관전 시간이 짧은 종목 위주로 골라 보세요.',
  },
]
export const steamUrl = (id: number) => 'https://store.steampowered.com/app/' + id + '/'
export function options(players: number, minutes: number, mood: string, free: boolean) {
  return picks.filter(
    (g) =>
      g.min <= players &&
      players <= g.max &&
      g.minutes <= minutes &&
      (!mood || g.mood === mood) &&
      (!free || g.free),
  )
}
export function multiTag(tags: Record<string, number>) {
  return Object.keys(tags).some((tag) =>
    /^(multi-?player|(?:online |local |split screen )?co-op|local multiplayer|online pvp|massively multiplayer|mmorpg)$/i.test(
      tag,
    ),
  )
}

export function supportsGroup(id: number, players: number) {
  const game = picks.find((g) => g.id === id)
  return !game || (players >= game.min && players <= game.max)
}
