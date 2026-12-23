"use client";
import { useState } from "react";
import { Bookmark, Check, Copy, Crown, Send, UsersRound } from "lucide-react";
import {
  analyze,
  art,
  duration,
  fit,
  game,
  games,
  icon,
  isMine,
  playing,
  type Room,
} from "@/lib/hub";
import { Avatar, TimeBadge, Select } from "./ui";
import type { Hub } from "./useHub";
function Forecast({ h, r }: { h: Hub; r: Room }) {
  const groups = r.members.map((m) => m.likes);
  const [trial, tryGame] = useState(0);
  const favorites = trial ? [trial] : h.profile.likes;
  const before = analyze(groups, r.cap).picks[0];
  const top = analyze([...groups, favorites], r.cap).picks[0];
  const tags = top.tags
    .filter((t) => favorites.some((id) => game(id).tags.includes(t)))
    .slice(0, 3);
  return (
    <div className="forecast">
      <b>내가 합류하면?</b>
      <p className="hint">
        좋아하는 게임을 바꿔가며 이 파티의 추천 결과를 미리 보세요.
      </p>
      <Select
        label="합류 전 취향 미리보기"
        value={trial}
        items={[
          [
            0,
            h.profile.likes.length ? "내 프로필로 비교" : "좋아하는 게임 선택",
          ],
          ...games.map((g) => [g.id, g.name] as [number, string]),
        ]}
        onChange={(s) => tryGame(+s)}
      />
      {favorites.length > 0 && (
        <>
          <div className="comparison">
            {[before, top].map((g, i) => (
              <div key={i}>
                <small>{i ? "합류 후 1순위" : "현재 1순위"}</small>
                <img src={art(g.id)} alt="" />
                <b>{g.name}</b>
              </div>
            ))}
          </div>
          <p className="hint">
            {top.id === before.id
              ? "같은 게임이 1순위를 유지해요."
              : "추천 1순위가 바뀌어요."}{" "}
            {tags.length > 0 &&
              "내 취향과 겹치는 태그는 " + tags.join(" · ") + "입니다."}
          </p>
          {trial > 0 && (
            <button
              className="textlink"
              disabled={h.busy}
              onClick={async () => {
                if (await h.save({ ...h.profile, likes: favorites })) {
                  tryGame(0);
                  h.toast("프로필의 선호 게임을 변경했어요.");
                }
              }}
            >
              프로필의 선호 게임을 이 게임으로 변경
            </button>
          )}
        </>
      )}
    </div>
  );
}
export function Details({
  h,
  r,
  close,
}: {
  h: Hub;
  r: Room;
  close: () => void;
}) {
  const [confirm, set] = useState(false);
  const [msg, type] = useState("");
  const [link, show] = useState("");
  const joined = isMine(r),
    host = r.members[0].me,
    full = r.members.length >= r.cap;
  const selected = playing(r),
    saved = h.profile.saved.includes(r.id),
    me = r.members.find((m) => m.me);
  const picks = analyze(
    r.members.map((m) => m.likes),
    r.cap,
  ).picks;
  const extra = r.members.map((m) => m.vote).filter(Boolean);
  const choices = picks.filter((g, i) => i < 3 || extra.includes(g.id));
  const action = async (action: string, id?: number) =>
    await h.change({ action, id: r.id, game: id });
  return (
    <div className="stack">
      <div className="roomart">
        <img src={art(selected)} alt="" />
        <TimeBadge room={r} now={h.now} />
        <strong>{game(selected).name}</strong>
      </div>
      <div>
        <h3>{r.title}</h3>
        <div className="tags">
          <span>{r.mode}</span>
          <span>{r.mic}</span>
          <span>{duration(r.minutes)}</span>
          {h.profile.likes.length > 0 && !joined && (
            <span>취향 {fit(h.profile, r)}%</span>
          )}
        </div>
        {r.note && <p className="note">{r.note}</p>}
      </div>
      {h.local && !r.demo && (
        <div className="example">이 기기에만 보이는 연습 파티입니다.</div>
      )}
      {r.demo && (
        <div className="example">
          예시 파티예요. 참여와 투표는 이 기기에만 저장됩니다.
        </div>
      )}
      {!selected && !joined && !full && <Forecast h={h} r={r} />}
      <div className="members">
        <b>
          <UsersRound size={17} />
          파티원 {r.members.length}/{r.cap}
        </b>
        {r.members.map((m, i) => (
          <span key={i}>
            <Avatar n={m.avatar} size={24} />
            {m.name}
            {i === 0 && <Crown size={15} />}
            {m.me && " (나)"}
          </span>
        ))}
      </div>
      {!selected && (
        <>
          <div>
            <b>함께할 게임 투표</b>
            <p className="hint">
              {r.members.some((m) => m.likes.length)
                ? "참가할 때 고른 게임의 태그를 비교했어요."
                : "선호 게임이 없어 정원에 맞는 게임을 골랐어요."}{" "}
              {joined
                ? "한 표씩 투표하고 파티장이 최종 결정해요."
                : "파티에 합류하면 투표할 수 있어요."}
            </p>
          </div>
          {choices.map((g) => (
            <div className="pickrow" key={g.id}>
              <img src={icon(g.id)} alt="" />
              <div>
                <b>{g.name}</b>
                <small>{g.tags.slice(0, 3).join(" · ")}</small>
              </div>
              <button
                aria-label={g.name + " 투표"}
                aria-pressed={me?.vote === g.id}
                onClick={() => action("vote", g.id)}
                disabled={!joined || h.busy}
              >
                {me?.vote === g.id && <Check size={15} />}
                {r.members.filter((m) => m.vote === g.id).length}표
              </button>
              {host && (
                <button
                  disabled={h.busy}
                  onClick={() => action("select", g.id)}
                >
                  확정
                </button>
              )}
            </div>
          ))}
        </>
      )}
      {joined && !r.demo && (
        <div className="chat">
          <b>파티 채팅</b>
          {!r.messages.length && (
            <p className="hint">
              파티원에게만 보여요. 만날 서버나 초대 코드를 남겨보세요.
            </p>
          )}
          <div className="messages">
            {r.messages
              .slice()
              .reverse()
              .map((m, i) => (
                <p key={i}>
                  <b>{m.name}</b> {m.text}
                </p>
              ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                msg.trim() &&
                (await h.change({ action: "message", id: r.id, text: msg }))
              )
                type("");
            }}
          >
            <input
              aria-label="메시지"
              placeholder="메시지 입력"
              maxLength={200}
              value={msg}
              onChange={(e) => type(e.target.value)}
            />
            <button
              className="primary"
              disabled={h.busy || !msg.trim()}
              aria-label="보내기"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      )}
      {link && (
        <input
          aria-label="파티 주소"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      )}
      {confirm ? (
        <>
          <p>
            {host
              ? "모집글과 채팅을 종료할까요? 파티원 모두에게서 사라집니다."
              : "이 파티에서 나갈까요?"}
          </p>
          <div className="pair">
            <button className="secondary" onClick={() => set(false)}>
              취소
            </button>
            <button
              className="danger"
              disabled={h.busy}
              onClick={async () => {
                if (await action(host ? "close" : "leave")) {
                  close();
                  h.toast(host ? "파티를 종료했어요." : "파티에서 나왔어요.");
                }
              }}
            >
              {host ? "파티 종료" : "나가기"}
            </button>
          </div>
        </>
      ) : (
        <div className="roomactions">
          <button
            className={"secondary " + (saved ? "green" : "")}
            aria-label="파티 저장"
            aria-pressed={saved}
            onClick={() => h.bookmark(r.id)}
          >
            <Bookmark size={19} fill={saved ? "currentColor" : "none"} />
          </button>
          {!h.local && !r.demo && (
            <button
              className="secondary"
              aria-label="파티 링크 복사"
              onClick={async () => {
                const url =
                  location.origin + location.pathname + "?party=" + r.id;
                try {
                  await navigator.clipboard.writeText(url);
                  h.toast(
                    "파티 링크를 복사했어요. 사이트 접근 권한이 있는 사람만 열 수 있어요.",
                  );
                } catch {
                  show(url);
                }
              }}
            >
              <Copy size={18} />
              링크
            </button>
          )}
          {joined ? (
            <button className="secondary" onClick={() => set(true)}>
              {host ? "파티 종료하기" : "파티 나가기"}
            </button>
          ) : (
            <button
              className="primary"
              disabled={h.busy || full || !h.ready}
              onClick={async () => {
                if (await action("join"))
                  h.toast(
                    r.demo ? "예시 파티에 참여했어요." : "파티에 참여했어요.",
                  );
              }}
            >
              {full
                ? "모집 마감"
                : r.demo
                  ? "예시 파티 참여하기"
                  : "파티 참여하기"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
