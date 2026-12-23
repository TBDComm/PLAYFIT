"use client";
import { useEffect, useRef, type ReactNode } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  Clock3,
  Mic,
  MicOff,
  UsersRound,
  X,
} from "lucide-react";
import {
  art,
  game,
  games,
  icon,
  duration,
  playing,
  isMine,
  startText,
  type Room,
} from "@/lib/hub";
import type { Hub } from "./useHub";
const colors = [
  "#b4a2ff",
  "#f6b76b",
  "#80c8ff",
  "#d39975",
  "#82d4a2",
  "#fa9dc0",
  "#e6dc7a",
  "#8ed7df",
];
export function Avatar({ n, size = 34 }: { n: number; size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 20 20"
      shapeRendering="crispEdges"
      className="avatar"
      style={{ background: colors[n], flexShrink: 0 }}
    >
      <path
        fill="#312643"
        d={
          n % 3 === 1
            ? "M6 3h8v2h2v2h2v9h-2v2H4v-2H2V7h2V5h2z"
            : n % 3 === 2
              ? "M4 8V4H2V2h4v2h2v2h4V4h2V2h4v2h-2v4h2v8h-2v2H4v-2H2V8z"
              : "M3 4h3v1h2v2h4V5h2V4h3v5h1v7h-2v2H4v-2H2V9h1z"
        }
      />
      <path
        fill={n % 2 ? "#ffe2b8" : "#fff6ee"}
        d="M4 9h2V8h8v1h2v2h1v4h-2v2H5v-2H3v-4h1z"
      />
      {n % 3 === 0 ? (
        <path fill="#fff6ee" d="M4 6h1v1h1v3H4zm12 0h-1v1h-1v3h2z" />
      ) : n % 3 === 1 ? (
        <path fill="#f39049" d="M6 5h8v1h2v3h-3V8h-2v1H6v2H4V7h2z" />
      ) : (
        <path fill="#4f425e" d="M5 9h10v6H5z" />
      )}
      <path
        fill={n % 3 === 2 ? colors[n] : "#272035"}
        d="M6 10h2v3H6zm6 0h2v3h-2zM9 13h2v1H9z"
      />
      <path fill="#ff948a" d="M4 13h2v1H4zm10 0h2v1h-2z" />
    </svg>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
  notice,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
  notice?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className={wide ? "wide" : ""}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="modalhead">
          <h2>{title}</h2>
          <button className="plain" aria-label="닫기" onClick={close}>
            <X size={23} />
          </button>
        </div>
        {children}
      </div>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </dialog>
  );
}
export function Select({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string | number;
  items: (string | [string | number, string])[];
  onChange: (s: string) => void;
}) {
  return (
    <span className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {items.map((item) =>
          typeof item === "string" ? (
            <option key={item}>{item}</option>
          ) : (
            <option key={item[0]} value={item[0]}>
              {item[1]}
            </option>
          ),
        )}
      </select>
      <ChevronDown size={16} />
    </span>
  );
}
export function Picks({
  value,
  onChange,
}: {
  value: number[];
  onChange: (a: number[]) => void;
}) {
  return (
    <div className="picks">
      {games.map((g) => (
        <button
          type="button"
          key={g.id}
          aria-pressed={value.includes(g.id)}
          disabled={value.length >= 5 && !value.includes(g.id)}
          onClick={() =>
            onChange(
              value.includes(g.id)
                ? value.filter((n) => n !== g.id)
                : [...value, g.id],
            )
          }
        >
          <img src={icon(g.id)} alt="" />
          <span>{g.name}</span>
          {value.includes(g.id) && <Check size={15} />}
        </button>
      ))}
    </div>
  );
}
export function TimeBadge({ room: r, now }: { room: Room; now: number }) {
  const time = startText(r, now);
  return (
    <span className="time">
      {time === "지금 시작" ? <i /> : <Clock3 size={14} />}
      {time}
    </span>
  );
}
export function PartyCard({
  r,
  open,
  hub: h,
  match,
}: {
  r: Room;
  open: () => void;
  hub: Hub;
  match?: number;
}) {
  const id = playing(r),
    saved = h.profile.saved.includes(r.id),
    full = r.members.length === r.cap;
  return (
    <article className="card">
      <button
        className="cardlink"
        aria-label={game(id).name + " · " + r.title}
        onClick={open}
      />
      <div className="cover">
        <img
          src={art(id)}
          alt=""
          style={{
            objectPosition: id === 3241660 || !id ? "right center" : "center",
          }}
        />
        <div className="badges">
          <TimeBadge room={r} now={h.now} />
          {isMine(r) ? <span>참여 중</span> : full ? <span>마감</span> : null}
        </div>
        <button
          className={"bookmark " + (saved ? "saved" : "")}
          aria-pressed={saved}
          aria-label={r.title + (saved ? " 저장 취소" : " 저장")}
          onClick={() => h.bookmark(r.id)}
        >
          <Bookmark size={19} fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="cardbody">
        <div className="row gameline">
          <span>{game(id).name}</span>
          {match !== undefined ? (
            <strong>취향 {match}%</strong>
          ) : (
            <span className="capacity">
              <UsersRound size={16} />
              <b>{r.members.length}</b>/{r.cap}
            </span>
          )}
        </div>
        <h3>{r.title}</h3>
        <div className="tags">
          <span>{r.mode}</span>
          <span>
            {r.mic === "노마이크" ? <MicOff /> : <Mic />}
            {r.mic}
          </span>
          <span>{duration(r.minutes)}</span>
        </div>
        <div className="cardbase row">
          <div className="host">
            <Avatar n={r.members[0].avatar} size={25} />
            {r.members[0].name}
            {r.demo && <small>예시</small>}
          </div>
          {match !== undefined ? (
            <span className="capacity">
              <UsersRound size={15} />
              {r.members.length}/{r.cap}
            </span>
          ) : (
            <div className="slots" aria-label={r.members.length + "명 참여"}>
              {Array.from({ length: r.cap }, (_, i) => (
                <i key={i} className={i < r.members.length ? "filled" : ""} />
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
