"use client";
import { useState } from "react";
import { ChevronDown as Caret, Check, Plus, Sparkles } from "lucide-react";
import {
  game,
  games,
  icon,
  modes,
  mics,
  periods,
  duration,
  analyze,
  type Profile,
} from "@/lib/hub";
import type { Hub } from "./useHub";
import { Avatar, Picks, Select } from "./ui";

export function ProfileForm({
  h,
  match,
  done,
}: {
  h: Hub;
  match: boolean;
  done: (p: Profile) => void;
}) {
  const [p, set] = useState(h.profile);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const profile = { ...p, name: p.name.trim() };
        if (await h.save(profile)) done(profile);
      }}
    >
      {!match && (
        <>
          <label>
            닉네임
            <input
              required
              maxLength={14}
              pattern=".*\S.*"
              value={p.name}
              onChange={(e) => set({ ...p, name: e.target.value })}
            />
          </label>
          <div className="avatars">
            {Array.from({ length: 8 }, (_, i) => (
              <button
                type="button"
                key={i}
                aria-label={"아바타 " + (i + 1)}
                aria-pressed={p.avatar === i}
                onClick={() => set({ ...p, avatar: i })}
              >
                <Avatar n={i} />
              </button>
            ))}
          </div>
        </>
      )}
      {match && (
        <p>
          좋아하는 게임을 고르면 같은 태그를 즐기는 파티부터 보여드려요. 시간과
          마이크 조건도 맞춰 볼 수 있어요.
        </p>
      )}
      <div>
        <div className="row">
          <b>좋아하는 게임</b>
          <small>{p.likes.length} / 5</small>
        </div>
        <Picks value={p.likes} onChange={(likes) => set({ ...p, likes })} />
      </div>
      <div className="pair">
        <label>
          플레이 시간
          <Select
            label="플레이 시간"
            value={p.minutes}
            items={[
              [0, "제한 없음"],
              ...periods.map(
                (m) => [m, duration(m) + " 이내"] as [number, string],
              ),
            ]}
            onChange={(v) => set({ ...p, minutes: +v })}
          />
        </label>
        <label>
          음성 채팅
          <Select
            label="음성 채팅"
            value={p.mic}
            items={[
              ["", "상관없음"],
              [mics[1], "마이크 가능"],
              [mics[2], "마이크 불가"],
            ]}
            onChange={(mic) => set({ ...p, mic })}
          />
        </label>
      </div>
      <small>
        취향은 프로필에 저장되고, 파티에 참가할 때 선택한 게임이 파티 추천에
        반영돼요.
      </small>
      <button
        className="primary"
        disabled={!h.ready || h.busy || (match && !p.likes.length)}
      >
        {match ? (
          <>
            <Sparkles />
            맞는 파티 보기
          </>
        ) : (
          <>
            <Check />
            저장하기
          </>
        )}
      </button>
    </form>
  );
}
export function Composer({
  h,
  initial,
  done,
}: {
  h: Hub;
  initial: number;
  done: (id: string) => void;
}) {
  const [id, setId] = useState(initial),
    [cap, setCap] = useState(Math.min(4, game(initial).limit)),
    [when, setWhen] = useState("0");
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          now = Date.now();
        let starts = +when ? now + Number(when) * 60000 : 0;
        if (when === "custom") {
          const [hours, minutes] = String(f.get("time")).split(":").map(Number);
          const d = new Date(now);
          d.setHours(hours, minutes, 0, 0);
          if (d.getTime() < now) d.setDate(d.getDate() + 1);
          starts = d.getTime();
        }
        const room = await h.change({
          action: "create",
          room: {
            game: id,
            cap,
            starts,
            minutes: Number(f.get("minutes")),
            title: f.get("title"),
            note: f.get("note"),
            mic: f.get("mic"),
            mode: f.get("mode"),
          },
        });
        if (typeof room === "object") done(room.id);
      }}
    >
      <div>
        <label>
          플레이할 게임
          <Select
            label="플레이할 게임"
            value={id}
            onChange={(v) => {
              setId(+v);
              setCap(Math.min(game(+v).limit, 4));
            }}
            items={[
              [0, "모여서 정하기"],
              ...games.map((g) => [g.id, g.name] as [number, string]),
            ]}
          />
        </label>
        {!id && (
          <p className="hint">
            멤버가 모이면 공통 취향으로 게임을 추천하고 투표를 열어요.
          </p>
        )}
      </div>
      <label>
        파티 제목
        <input
          name="title"
          maxLength={48}
          required
          pattern=".*\S.*"
          placeholder="어떤 사람과 함께하고 싶나요?"
        />
      </label>
      <div className="pair">
        <label>
          정원 (나 포함)
          <Select
            label="정원"
            value={cap}
            items={Array.from({ length: game(id).limit - 1 }, (_, i) => [
              i + 2,
              i + 2 + "명",
            ])}
            onChange={(s) => setCap(+s)}
          />
        </label>
        <label>
          플레이 시간
          <span className="select">
            <select name="minutes" defaultValue={60}>
              {periods.map((m) => (
                <option key={m} value={m}>
                  {duration(m)}
                </option>
              ))}
            </select>
            <Caret />
          </span>
        </label>
      </div>
      <div className="pair">
        <label>
          시작 시간
          <Select
            label="시작 시간"
            value={when}
            items={[
              [0, "지금 시작"],
              [15, "15분 뒤"],
              [30, "30분 뒤"],
              [60, "1시간 뒤"],
              ["custom", "시간 지정"],
            ]}
            onChange={setWhen}
          />
        </label>
        {when === "custom" ? (
          <label>
            현지 시각 (24시간 이내)
            <input type="time" required name="time" />
          </label>
        ) : (
          <label>
            플레이 스타일
            <span className="select">
              <select name="mode">
                {modes.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <Caret />
            </span>
          </label>
        )}
      </div>
      {when === "custom" && (
        <label>
          플레이 스타일
          <span className="select">
            <select name="mode">
              {modes.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <Caret />
          </span>
        </label>
      )}
      <label>
        음성 채팅
        <span className="select">
          <select name="mic">
            {mics.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <Caret />
        </span>
      </label>
      <label>
        상세 설명 (선택)
        <textarea
          name="note"
          rows={2}
          maxLength={300}
          placeholder="진행 방식이나 필요한 역할을 적어 주세요."
        />
      </label>
      <small>
        {h.local
          ? "이 기기에만 저장되는 연습 파티예요. 다른 사용자에게는 보이지 않습니다."
          : "설정한 플레이 시간이 끝나면 모집글과 채팅이 목록에서 사라져요."}
      </small>
      <button className="primary" disabled={h.busy || !h.ready}>
        <Plus /> {h.local ? "연습 파티 만들기" : "파티 만들기"}
      </button>
    </form>
  );
}
export function Analyzer({
  h,
  create,
}: {
  h: Hub;
  create: (id: number) => void;
}) {
  const [groups, set] = useState<number[][]>([h.profile.likes, []]);
  const [tab, choose] = useState(0);
  const [show, run] = useState(false);
  const result = analyze(groups);
  return (
    <div className="stack">
      {!show ? (
        <>
          <p>
            나와 친구들이 좋아하는 게임을 각각 골라 보세요. 2~4명의 취향을
            비교해 함께 즐길 게임을 찾아요.
          </p>
          <div className="choices">
            {groups.map((v, i) => (
              <button
                key={i}
                aria-pressed={i === tab}
                onClick={() => choose(i)}
              >
                {i ? "친구 " + i : "나"} {v.length > 0 && <Check size={14} />}
              </button>
            ))}
            {groups.length < 4 && (
              <button
                onClick={() => {
                  set([...groups, []]);
                  choose(groups.length);
                }}
              >
                <Plus size={15} />
                친구
              </button>
            )}
          </div>
          <div>
            <div className="row">
              <b>{tab ? "친구 " + tab + "의" : "내가"} 좋아하는 게임</b>
              <small>{groups[tab].length} / 5</small>
            </div>
            <Picks
              value={groups[tab]}
              onChange={(likes) =>
                set(groups.map((g, i) => (i === tab ? likes : g)))
              }
            />
          </div>
          <div className="row">
            <a
              className="textlink"
              href="/squad"
              target="_blank"
              rel="noreferrer"
            >
              기존 Steam 프로필로 분석하기
            </a>
            {groups.length > 2 && tab > 0 && (
              <button
                className="textlink"
                onClick={() => {
                  set(groups.filter((_, i) => i !== tab));
                  choose(0);
                }}
              >
                이 친구 제외
              </button>
            )}
          </div>
          {groups.every((a) => a.length) ? (
            <button className="primary" onClick={() => run(true)}>
              <Sparkles />
              우리 취향 분석하기
            </button>
          ) : (
            <button
              className="primary"
              disabled={!groups[tab].length}
              onClick={() => choose(groups.findIndex((a) => !a.length))}
            >
              다음 멤버 선택
            </button>
          )}
        </>
      ) : (
        <>
          <div className="score">
            <small>멤버 간 평균 취향 일치도</small>
            <strong>{result.avgMatchScore}%</strong>
            <div className="tags">
              {result.topSharedTags
                .filter((t) =>
                  groups.every((a) =>
                    a.some((id) => game(id).tags.includes(t)),
                  ),
                )
                .map((t) => (
                  <span key={t}>{t}</span>
                ))}
            </div>
          </div>
          <b>{groups.length}명이 함께할 추천 게임</b>
          {result.picks.slice(0, 3).map((g) => (
            <div className="pickrow" key={g.id}>
              <img alt="" src={icon(g.id)} />
              <div>
                <b>{g.name}</b>
                <small>
                  {g.per
                    .map((v, i) => (i ? "친구 " + i : "나") + " (" + v + "%)")
                    .join(" · ")}
                </small>
              </div>
              <button onClick={() => create(g.id)}>파티 만들기</button>
            </div>
          ))}
          <small>
            멤버별 태그 일치도의 평균과 최저점, 공통 태그를 함께 반영했어요.
            분석용 선택은 이 창에만 남아요.
          </small>
          <button className="secondary" onClick={() => run(false)}>
            게임 다시 고르기
          </button>
        </>
      )}
    </div>
  );
}
