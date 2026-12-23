"use client";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  Gamepad2,
  LayoutGrid,
  Plus,
  Radio,
  Search,
  SlidersHorizontal,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import {
  art,
  available,
  duration,
  fit,
  game,
  games,
  icon,
  isMine,
  mics,
  modes,
  periods,
  playing,
  startText,
  type Room,
} from "@/lib/hub";
import type { Session } from "@supabase/supabase-js";
import { useHub } from "./useHub";
import { Modal, PartyCard, Select, Avatar } from "./ui";
import { Analyzer, Composer, ProfileForm } from "./forms";
import { Details } from "./room";

type Page = "파티 찾기" | "게임 탐색" | "내 파티" | "저장한 파티";
type Panel =
  | "맞춤 파티 찾기"
  | "파티 만들기"
  | "파티 정보"
  | "내 프로필"
  | "스쿼드 분석"
  | "게임 선택"
  | "필터"
  | "";
const defaults = { mode: "", mic: "", minutes: 0, now: false, open: false };
const norm = (s: string) => s.toLowerCase().replace(/[\s.]+/g, "");
function has(id: number, search: string) {
  const g = game(id);
  return norm([g.name, g.alias, ...g.tags].join(" ")).includes(norm(search));
}
export default function Hub({ session }: { session?: Session | null }) {
  const h = useHub(session);
  const [page, go] = useState<Page>("파티 찾기"),
    [panel, open] = useState<Panel>("");
  const [query, search] = useState(""),
    [active, filter] = useState(-1),
    [sort, order] = useState("최신순");
  const [options, apply] = useState(defaults),
    [draft, edit] = useState(defaults),
    [examples, toggle] = useState(true);
  const [focused, focus] = useState(""),
    [gameId, init] = useState(0),
    [mobile, expand] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const home = page === "파티 찾기",
    catalog = page === "게임 탐색",
    matching = sort === "취향순";
  const all = [...h.posts, ...h.examples];
  const counts = (id: number) =>
    all.filter(
      (r) =>
        playing(r) === id && r.members.length < r.cap && (!r.demo || examples),
    ).length;
  const visible = all.filter((r) => {
    if (page === "내 파티" && !isMine(r)) return false;
    if (page === "저장한 파티" && !h.profile.saved.includes(r.id)) return false;
    if (home && !examples && r.demo) return false;
    if (active !== -1 && active !== playing(r)) return false;
    if (
      query &&
      !has(playing(r), query) &&
      !norm(
        [r.title, r.mode, r.note, r.mic, r.members[0].name].join(" "),
      ).includes(norm(query))
    )
      return false;
    if (
      (options.open && r.members.length >= r.cap) ||
      (options.now && startText(r, h.now) !== "지금 시작") ||
      (options.mode && options.mode !== r.mode) ||
      (options.mic && options.mic !== r.mic) ||
      (options.minutes && options.minutes < r.minutes)
    )
      return false;
    return !matching || available(h.profile, r);
  });
  const at = (r: Room) =>
    r.demo ? (r.delay || 0) * 60000 : Math.max(0, r.starts - h.now);
  visible.sort((a, b) =>
    matching
      ? fit(h.profile, b) - fit(h.profile, a)
      : sort === "시작 임박순"
        ? at(a) - at(b)
        : sort === "마감 임박순"
          ? (a.cap - a.members.length || 100) -
            (b.cap - b.members.length || 100)
          : 0,
  );
  const filters = Object.values(options).filter(Boolean).length;
  const current = all.find((r) => r.id === focused);
  function reset() {
    filter(-1);
    search("");
    order("최신순");
    apply(defaults);
  }
  function nav(p: Page) {
    go(p);
    reset();
    expand(false);
    window.scrollTo(0, 0);
  }
  function close() {
    open("");
    if (location.search.includes("party="))
      history.replaceState(null, "", location.pathname);
  }
  function details(id: string) {
    focus(id);
    open("파티 정보");
  }
  function create(id = 0) {
    init(id);
    open("파티 만들기");
  }
  function feed() {
    setTimeout(
      () => document.querySelector("#feed")?.scrollIntoView({ block: "start" }),
      40,
    );
  }
  function byGame(id: number) {
    if (!home) nav("파티 찾기");
    search("");
    filter(active === id ? -1 : id);
    close();
    if (!home) feed();
  }
  function setSort(value: string) {
    if (value === "취향순" && !h.profile.likes.length) {
      open("맞춤 파티 찾기");
      return;
    }
    order(value);
  }
  useEffect(() => {
    const param = new URLSearchParams(location.search).get("party");
    if (param) details(param);
    if (localStorage.getItem("guildeline:examples") === "off") toggle(false);
    function slash(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        !document.querySelector("dialog") &&
        !["INPUT", "SELECT", "TEXTAREA"].includes(
          document.activeElement?.tagName || "",
        )
      ) {
        e.preventDefault();
        expand(true);
        setTimeout(() => field.current?.focus(), 30);
      }
    }
    document.addEventListener("keydown", slash);
    return () => document.removeEventListener("keydown", slash);
  }, []);
  const chips = [0, ...games.slice(0, 6).map((g) => g.id)];
  if (!chips.includes(active) && active > 0) chips.splice(0, 0, active);
  return (
    <div id="guildeline-hub">
      <header>
        <div className="shell header">
          <a
            href="/hub"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              nav("파티 찾기");
            }}
          >
            <img src="/guildeline-logo.png" alt="" />
            <span>
              <em>GUILD</em>ELINE
            </span>
          </a>
          <nav aria-label="주 메뉴">
            {(
              ["파티 찾기", "게임 탐색", "스쿼드 분석", "내 파티"] as const
            ).map((n) => (
              <button
                key={n}
                className={n === page ? "active" : ""}
                onClick={() => (n === "스쿼드 분석" ? open(n) : nav(n))}
              >
                {n}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button
              className="plain mobileSearch"
              aria-label="검색 열기"
              onClick={() => {
                expand(!mobile);
                setTimeout(() => field.current?.focus(), 40);
              }}
            >
              <Search size={21} />
            </button>
            <div className={"search " + (mobile ? "expanded" : "")}>
              <Search size={18} />
              <input
                ref={field}
                placeholder="게임, 파티 검색"
                value={query}
                aria-label="게임, 파티 검색"
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    feed();
                    if (mobile) field.current?.blur();
                  }
                  if (e.key === "Escape") {
                    search("");
                    expand(false);
                    field.current?.blur();
                  }
                }}
              />
              {query || mobile ? (
                <button
                  className="plain"
                  aria-label="검색 지우기"
                  onClick={() => {
                    search("");
                    expand(false);
                  }}
                >
                  <X size={16} />
                </button>
              ) : (
                <kbd>/</kbd>
              )}
            </div>
            <button
              className={
                "plain savedNav " + (page === "저장한 파티" ? "green" : "")
              }
              title="저장한 파티"
              aria-label="저장한 파티"
              onClick={() => nav("저장한 파티")}
            >
              <Bookmark
                size={22}
                fill={page === "저장한 파티" ? "currentColor" : "none"}
              />
            </button>
            <button
              aria-label="내 프로필"
              className="profile"
              onClick={() => open("내 프로필")}
            >
              <Avatar n={h.profile.avatar} size={36} />
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" className="shell">
        {home && !query && (
          <section className="hero">
            <img
              className="scene"
              alt=""
              src="/hub-art/camp.png"
              fetchPriority="high"
            />
            <div className="heroCopy">
              <div className="eyebrow">
                <Gamepad2 size={21} strokeWidth={2.4} /> MULTIPLAYER HUB
              </div>
              <h1>
                오늘, <em>같이 한 판</em> 어때요?
              </h1>
              <p>게임 취향과 플레이 시간이 맞는 파티를 찾아보세요.</p>
              <div className="actions">
                <button
                  className="primary"
                  onClick={() => open("맞춤 파티 찾기")}
                >
                  <Sparkles />
                  맞춤 파티 찾기
                </button>
                <button
                  className="secondary"
                  onClick={() => create(active > 0 ? active : 0)}
                >
                  <Plus />
                  파티 만들기
                </button>
              </div>
            </div>
          </section>
        )}
        {h.local && (
          <div className="local-note">
            {session === undefined ? (
              "미리보기 · 연습 파티와 프로필은 이 브라우저에만 저장돼요."
            ) : h.signedIn ? (
              "공유 저장소 연결 전입니다. 이 기기에만 저장돼요."
            ) : (
              <>
                게스트 모드 · 이 기기에만 저장돼요.
                <button
                  onClick={() =>
                    window.dispatchEvent(new Event("guildeline:open-login"))
                  }
                >
                  로그인
                </button>
              </>
            )}
          </div>
        )}
        {h.error && <div className="example">{h.error}</div>}
        <section id="feed">
          <div className="heading">
            <div className="title">
              {home ? (
                <Radio />
              ) : catalog ? (
                <Gamepad2 />
              ) : page === "내 파티" ? (
                <UsersRound />
              ) : (
                <Bookmark />
              )}
              <h2>
                {home
                  ? query
                    ? "검색 결과"
                    : matching
                      ? "내 취향에 맞는 파티"
                      : "모집 중인 파티"
                  : page}
              </h2>
              <strong>
                {catalog
                  ? games.filter((g) => has(g.id, query)).length
                  : visible.length}
              </strong>
            </div>
            <div className="controls">
              {home && (
                <label className="demo-toggle">
                  <input
                    type="checkbox"
                    checked={examples}
                    onChange={(e) => {
                      toggle(e.target.checked);
                      localStorage.setItem(
                        "guildeline:examples",
                        e.target.checked ? "on" : "off",
                      );
                    }}
                  />
                  <span />
                  예시 포함
                </label>
              )}
              {!catalog && (
                <>
                  <Select
                    value={sort}
                    onChange={setSort}
                    label="정렬"
                    items={["최신순", "시작 임박순", "마감 임박순", "취향순"]}
                  />
                  <button
                    className={"filterbtn " + (filters ? "green" : "")}
                    onClick={() => {
                      edit(options);
                      open("필터");
                    }}
                  >
                    <SlidersHorizontal size={17} />
                    필터{filters ? " " + filters : ""}
                  </button>
                </>
              )}
              {!home && (
                <button className="primary small" onClick={() => create()}>
                  <Plus size={16} />
                  파티 만들기
                </button>
              )}
            </div>
          </div>
          {catalog ? (
            <>
              <p className="intro">
                플레이할 게임을 골라 파티를 찾거나 직접 모집하세요.
              </p>
              <div className="grid library">
                {games
                  .filter((g) => has(g.id, query))
                  .map((g) => (
                    <article className="card" key={g.id}>
                      <div className="cover">
                        <img src={art(g.id)} alt="" />
                      </div>
                      <div className="cardbody">
                        <h3>{g.name}</h3>
                        <p>{g.tags.slice(0, 3).join(" · ")}</p>
                        <div className="pair">
                          <a
                            href={
                              "https://store.steampowered.com/app/" + g.id + "/"
                            }
                            target="_blank"
                            rel="noreferrer"
                          >
                            Steam 상점
                          </a>
                          {counts(g.id) ? (
                            <button onClick={() => byGame(g.id)}>
                              파티 {counts(g.id)}개
                            </button>
                          ) : (
                            <button onClick={() => create(g.id)}>
                              파티 만들기
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
              </div>
              {!games.some((g) => has(g.id, query)) && (
                <div className="empty">
                  찾는 게임이 없어요.
                  <button className="secondary" onClick={reset}>
                    모든 게임 보기
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              {home && (
                <div className="chipbar">
                  <div className="chips">
                    <button
                      aria-pressed={active === -1}
                      onClick={() => filter(-1)}
                    >
                      <LayoutGrid size={16} />
                      전체
                    </button>
                    {chips.map((id) => (
                      <button
                        key={id}
                        aria-pressed={active === id}
                        onClick={() => byGame(id)}
                      >
                        {id ? (
                          <img src={icon(id)} alt="" />
                        ) : (
                          <Sparkles size={16} />
                        )}
                        {game(id).name}
                      </button>
                    ))}
                  </div>
                  <button className="more" onClick={() => open("게임 선택")}>
                    더보기
                    <ChevronDown size={15} />
                  </button>
                </div>
              )}
              {matching && (
                <div className="matchline">
                  <Sparkles size={17} />
                  <span>
                    {h.profile.likes.map((id) => game(id).name).join(", ")} 기준
                    · 게임과 파티원의 취향 비교
                  </span>
                  <button onClick={() => open("맞춤 파티 찾기")}>
                    조건 변경
                  </button>
                  <button onClick={() => order("최신순")}>해제</button>
                </div>
              )}
              {visible.length ? (
                <div className="grid">
                  {visible.map((r) => (
                    <PartyCard
                      r={r}
                      key={r.id}
                      hub={h}
                      open={() => details(r.id)}
                      match={matching ? fit(h.profile, r) : undefined}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty">
                  <Gamepad2 size={40} />
                  <h3>
                    {home
                      ? "조건에 맞는 파티가 없어요."
                      : page === "내 파티"
                        ? "참여한 파티가 없어요."
                        : "저장한 파티가 없어요."}
                  </h3>
                  <div className="actions">
                    <button
                      className="secondary"
                      onClick={() => nav("파티 찾기")}
                    >
                      {home ? "조건 초기화" : "파티 찾기"}
                    </button>
                    <button
                      className="primary"
                      onClick={() => create(active > 0 ? active : 0)}
                    >
                      <Plus />
                      파티 만들기
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>
      <footer className="shell">
        <b>GUILDELINE</b>
        <a target="_blank" rel="noreferrer" href={session === undefined ? "https://guildeline.com/" : "/"}>
          Steam 게임 추천
        </a>
        <a target="_blank" rel="noreferrer" href="/blog">
          블로그
        </a>
        <a target="_blank" rel="noreferrer" href="/about">
          서비스 소개
        </a>
      </footer>
      {panel ? (
        <Modal
          key={panel}
          title={panel}
          close={close}
          notice={h.notice}
          wide={["맞춤 파티 찾기", "내 프로필", "스쿼드 분석"].includes(panel)}
        >
          {panel === "파티 정보" &&
            (current ? (
              <Details h={h} r={current} close={close} />
            ) : (
              <p>
                {h.ready
                  ? "종료되었거나 찾을 수 없는 파티예요."
                  : "불러오는 중…"}
              </p>
            ))}
          {panel === "파티 만들기" && (
            <Composer
              h={h}
              initial={gameId}
              done={(id) => {
                nav("내 파티");
                details(id);
                h.toast("파티를 만들었어요.");
              }}
            />
          )}
          {panel === "스쿼드 분석" && <Analyzer h={h} create={create} />}
          {(panel === "내 프로필" || panel === "맞춤 파티 찾기") && (
            <ProfileForm
              h={h}
              match={panel === "맞춤 파티 찾기"}
              done={(p) => {
                if (panel === "맞춤 파티 찾기") {
                  nav("파티 찾기");
                  order("취향순");
                  apply({ ...defaults, open: true });
                  feed();
                } else {
                  if (!p.likes.length) order("최신순");
                  h.toast("프로필을 저장했어요.");
                }
                close();
              }}
            />
          )}
          {panel === "게임 선택" && (
            <div className="gameList">
              {[game(0), ...games].map((g) => (
                <button
                  key={g.id}
                  aria-pressed={active === g.id}
                  onClick={() => byGame(g.id)}
                >
                  <img src={icon(g.id)} alt="" />
                  {g.name}
                  <small>{counts(g.id)}개</small>
                </button>
              ))}
            </div>
          )}
          {panel === "필터" && (
            <div className="stack">
              <label>
                플레이 스타일
                <Select
                  label="플레이 스타일"
                  value={draft.mode}
                  items={[["", "전체"], ...modes]}
                  onChange={(mode) => edit({ ...draft, mode })}
                />
              </label>
              <label>
                음성 채팅
                <Select
                  label="음성 채팅"
                  value={draft.mic}
                  items={[["", "전체"], ...mics]}
                  onChange={(mic) => edit({ ...draft, mic })}
                />
              </label>
              <label>
                플레이 시간
                <Select
                  label="플레이 시간"
                  value={draft.minutes}
                  items={[
                    [0, "전체"],
                    ...periods.map(
                      (m) => [m, duration(m) + " 이내"] as [number, string],
                    ),
                  ]}
                  onChange={(s) => edit({ ...draft, minutes: +s })}
                />
              </label>
              <div className="choices">
                <button
                  aria-pressed={draft.now}
                  onClick={() => edit({ ...draft, now: !draft.now })}
                >
                  {draft.now && <Check size={15} />}지금 시작
                </button>
                <button
                  aria-pressed={draft.open}
                  onClick={() => edit({ ...draft, open: !draft.open })}
                >
                  {draft.open && <Check size={15} />}빈자리만
                </button>
              </div>
              <div className="pair">
                <button className="secondary" onClick={() => edit(defaults)}>
                  초기화
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    apply(draft);
                    close();
                  }}
                >
                  적용하기
                </button>
              </div>
            </div>
          )}
        </Modal>
      ) : (
        h.notice && (
          <div role="status" className="toast">
            {h.notice}
          </div>
        )
      )}
    </div>
  );
}
