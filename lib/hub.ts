import { analyzeSquad, buildTagProfile, calcMatchScore } from "./squad";
export const games = [
  [
    578080,
    "배틀그라운드",
    "PUBG 배그 battlegrounds",
    4,
    "배틀로얄 슈팅 경쟁 생존 전술",
  ],
  [
    2357570,
    "오버워치 2",
    "Overwatch 2 옵치",
    5,
    "슈팅 팀플레이 경쟁 액션 전술",
  ],
  [
    2246340,
    "몬스터 헌터 와일즈",
    "Monster Hunter Wilds 몬헌",
    4,
    "액션 사냥 협동 탐험 RPG",
  ],
  [413150, "스타듀 밸리", "Stardew Valley 스듀", 8, "힐링 농사 생활 제작 협동"],
  [553850, "헬다이버즈 2", "Helldivers 2", 4, "슈팅 협동 액션 팀플레이 전술"],
  [3241660, "R.E.P.O.", "레포 repo", 6, "공포 협동 코미디 물리 탐험"],
  [1623730, "팰월드", "Palworld 팔월드", 4, "생존 탐험 제작 사냥 오픈월드"],
  [
    548430,
    "딥 락 갤럭틱",
    "Deep Rock Galactic 딥락",
    4,
    "협동 슈팅 탐험 팀플레이 액션",
  ],
  [1966720, "리썰 컴퍼니", "Lethal Company", 4, "공포 생존 협동 탐험 팀플레이"],
  [892970, "발헤임", "Valheim", 8, "생존 제작 오픈월드 탐험 협동"],
  [
    322330,
    "굶지마 투게더",
    "Don't Starve Together 돈스타브",
    6,
    "생존 제작 협동 탐험 농사",
  ],
  [
    1172470,
    "에이펙스 레전드",
    "Apex Legends",
    3,
    "배틀로얄 슈팅 경쟁 팀플레이 액션",
  ],
  [1426210, "잇 테이크 투", "It Takes Two", 2, "협동 퍼즐 모험 코미디 액션"],
  [620, "포탈 2", "Portal 2", 2, "퍼즐 협동 물리 코미디 모험"],
  [
    945360,
    "어몽 어스",
    "Among Us 어몽어스",
    8,
    "추리 파티 코미디 경쟁 팀플레이",
  ],
  [
    1086940,
    "발더스 게이트 3",
    "Baldur's Gate 3 발더게",
    4,
    "RPG 모험 전술 탐험 협동",
  ],
  [105600, "테라리아", "Terraria", 8, "탐험 제작 생존 협동 모험"],
  [
    632360,
    "리스크 오브 레인 2",
    "Risk of Rain 2",
    4,
    "액션 슈팅 생존 협동 로그라이크",
  ],
].map(([id, name, alias, limit, tags]) => ({
  id: Number(id),
  name: String(name),
  alias: String(alias),
  limit: Number(limit),
  tags: String(tags).split(" "),
}));
export const game = (id: number) =>
  games.find((g) => g.id === id) ?? {
    id: 0,
    name: "모여서 정하기",
    alias: "미정",
    limit: 8,
    tags: ["투표", "취향 매칭"],
  };
export const art = (id: number) =>
  id ? "/hub-art/games/" + id + ".jpg" : "/hub-art/camp.png";
export const icon = (id: number) =>
  [578080, 2357570, 2246340, 413150, 553850].includes(id)
    ? "/hub-art/games/" + id + "-icon.jpg"
    : art(id);
export const modes = ["즐겜", "빡겜", "초보 환영", "힐링", "도전", "수다"];
export const mics = ["마이크 자유", "마이크 필수", "노마이크"];
export const periods = [30, 60, 90, 120, 180];
export const duration = (m: number) => (m % 60 ? m + "분" : m / 60 + "시간");
export type Profile = {
  name: string;
  avatar: number;
  likes: number[];
  saved: string[];
  minutes: number;
  mic: string;
};
export const initial: Profile = {
  name: "별빛모험가",
  avatar: 0,
  likes: [],
  saved: [],
  minutes: 0,
  mic: "",
};
export type Member = {
  name: string;
  avatar: number;
  likes: number[];
  me?: boolean;
  vote?: number;
};
export type Room = {
  id: string;
  title: string;
  game: number;
  cap: number;
  starts: number;
  minutes: number;
  mode: string;
  mic: string;
  note: string;
  members: Member[];
  messages: { name: string; text: string }[];
  demo?: boolean;
  delay?: number;
  selected?: number;
};
export function member(p: Profile): Member {
  return { name: p.name, avatar: p.avatar, likes: p.likes, me: true };
}
export const isMine = (r: Room) => r.members.some((m) => m.me);
export const playing = (r: Room) => r.selected || r.game;
export const startText = (r: Room, now: number) => {
  if (r.demo) return r.delay ? r.delay + "분 뒤" : "지금 시작";
  if (r.starts <= now) return "지금 시작";
  const time = new Date(r.starts);
  const today = new Date(now).toDateString() === time.toDateString();
  return (today ? "" : "내일 ") + time.toTimeString().slice(0, 5);
};
const weights = new Map(
  games.map((g) => [
    g.id,
    Object.fromEntries(g.tags.map((t, i) => [t, 5 - i * 0.6])),
  ]),
);
// Hand-selected games are equally weighted. No Steam playtime is inferred.
export function vector(likes: number[]) {
  return buildTagProfile(
    likes.map((appid) => ({
      appid,
      name: game(appid).name,
      playtime_hours: 1,
    })),
    weights,
  );
}
export function analyze(groups: number[][], size = groups.length) {
  const people = groups
    .filter((v) => v.length)
    .map((v, i) => ({
      steamId: String(i),
      tagProfile: vector(v),
      ownedAppIds: [],
    }));
  const result = analyzeSquad(people);
  const picks = games
    .filter((g) => g.limit >= size)
    .map((g) => {
      const gv = vector([g.id]);
      const per = people.map((p) => calcMatchScore(p.tagProfile, gv));
      const avg = people.length
        ? per.reduce((s, n) => s + n, 0) / people.length
        : 0;
      const score = Math.round(
        avg * 0.6 +
          (per.length ? Math.min(...per) : 0) * 0.25 +
          calcMatchScore(result.mergedProfile, gv) * 0.15,
      );
      return { ...g, score, per };
    })
    .sort((a, b) => b.score - a.score);
  return { ...result, picks };
}
export function fit(p: Profile, r: Room) {
  const likes = vector(p.likes),
    id = playing(r);
  const scores = r.members
    .filter((m) => !m.me && m.likes.length)
    .map((m) => calcMatchScore(likes, vector(m.likes)));
  const team = scores.length
    ? scores.reduce((s, n) => s + n, 0) / scores.length
    : 0;
  return id
    ? Math.round(
        calcMatchScore(likes, vector([id])) * (scores.length ? 0.65 : 1) +
          team * 0.35,
      )
    : Math.round(team);
}
export function available(p: Profile, r: Room) {
  return (
    (!p.minutes || r.minutes <= p.minutes) &&
    (!p.mic || p.mic === r.mic || r.mic === mics[0])
  );
}
const names = [
  "야간비행",
  "도토리",
  "감자기사",
  "새싹농부",
  "민트초코",
  "달토끼",
  "코코",
  "구름빵",
  "밤하늘",
  "냥냥펀치",
  "치즈볼",
  "모닥불",
];
function example(
  i: number,
  g: number,
  title: string,
  count: number,
  cap: number,
  mode: number,
  mic: number,
  delay: number,
  minutes: number,
  note: string,
  likes: number[][],
): Room {
  return {
    id: "demo-" + i,
    title,
    game: g,
    cap,
    mode: modes[mode],
    mic: mics[mic],
    minutes,
    note,
    starts: 0,
    demo: true,
    delay,
    members: Array.from({ length: count }, (_, n) => ({
      name: names[(i + n) % names.length],
      avatar: (i + n + 1) % 8,
      likes: likes[n] || [g],
    })),
    messages: [],
  };
}
export const samples = [
  example(
    0,
    578080,
    "스쿼드 한 자리, 치킨 먹으러 가요!",
    3,
    4,
    0,
    1,
    0,
    60,
    "에란겔 위주로 두세 판 가요. 브리핑은 짧게, 분위기는 편하게!",
    [
      [578080, 1172470],
      [578080, 2357570],
    ],
  ),
  example(
    1,
    2357570,
    "빠대 편하게 돌릴 분 구해요",
    2,
    5,
    2,
    0,
    0,
    60,
    "탱커와 지원가 대기 중이에요. 포지션 바꿔 가며 가볍게 즐겨요.",
    [[2357570, 553850]],
  ),
  example(
    2,
    2246340,
    "상위 몬스터 같이 사냥해요",
    2,
    4,
    5,
    0,
    30,
    90,
    "원하는 소재를 채팅에 남겨 주세요. 퀘스트는 돌아가며 올릴게요.",
    [[2246340, 1623730]],
  ),
  example(
    3,
    413150,
    "첫 봄부터 함께 농장 꾸며요",
    1,
    4,
    3,
    2,
    0,
    120,
    "새 농장에서 시작해요. 낚시도 광산도 하고 싶은 대로, 공략 없이 천천히!",
    [[413150, 105600]],
  ),
  example(
    4,
    553850,
    "슈퍼지구를 지킬 신병 환영!",
    3,
    4,
    2,
    1,
    15,
    60,
    "장비는 자유예요. 첫 작전부터 같이 배워요.",
    [[553850, 548430]],
  ),
  example(
    5,
    3241660,
    "겁쟁이들끼리 폐가 털러 갑니다",
    3,
    6,
    5,
    1,
    0,
    30,
    "비명 소리에 놀라지 않으시는 분! 첫 맵부터 차근차근 가요.",
    [[3241660, 1966720]],
  ),
  example(
    6,
    0,
    "오늘 할 게임, 모여서 골라요",
    2,
    4,
    0,
    0,
    20,
    90,
    "각자 좋아하는 게임을 골라서 투표해 봐요. 새로운 장르도 환영해요.",
    [
      [413150, 1623730],
      [892970, 105600],
    ],
  ),
  example(
    7,
    1623730,
    "거점 짓고 팰 잡으러 가실 분",
    2,
    4,
    3,
    0,
    0,
    120,
    "막 시작했어요. 각자 맡은 거점을 멋지게 꾸며 봐요.",
    [[1623730, 413150]],
  ),
  example(
    8,
    578080,
    "경쟁전 듀오, 합 맞춰서 가요",
    1,
    2,
    1,
    1,
    30,
    60,
    "저녁에 가볍게 연습하고 경쟁전 달려요.",
    [[578080, 1172470]],
  ),
  example(
    9,
    548430,
    "광산 탐사 두 판만 같이 해요",
    2,
    4,
    4,
    0,
    0,
    30,
    "직업 중복 좋아요. 광물 수집 위주로 짧게 달립니다.",
    [[548430, 553850]],
  ),
  example(
    10,
    2357570,
    "자유 경쟁전 같이 달려요",
    3,
    5,
    1,
    1,
    15,
    90,
    "플래티넘 근처 세 명이에요. 서로 존중하면서 합 맞춰요.",
    [[2357570, 1172470]],
  ),
  example(
    11,
    1426210,
    "첫 플레이, 스포 없이 천천히",
    1,
    2,
    2,
    0,
    45,
    120,
    "퍼즐을 풀며 오래 즐기고 싶어요. 처음 하는 분 환영!",
    [[1426210, 620]],
  ),
];
