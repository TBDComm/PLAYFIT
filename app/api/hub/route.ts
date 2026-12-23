import { getOptionalRequestContext } from "@cloudflare/next-on-pages";
import type { D1Database } from "@cloudflare/workers-types";
import { z } from "zod";
import { serviceSupabase } from "@/lib/supabase";
import {
  game,
  initial,
  modes,
  mics,
  periods,
  type Room,
  type Profile,
  type Member,
} from "@/lib/hub";

export const runtime = "edge";
export const dynamic = "force-dynamic";
type Player = Member & { uid: string };
type Stored = Omit<Room, "members"> & { members: Player[] };
const id = z
  .number()
  .int()
  .positive()
  .refine((n) => !!game(n).id);
const label = (n: number) => z.string().trim().min(1).max(n);
const prefs = z.object({
  name: label(14),
  avatar: z.number().int().min(0).max(7),
  likes: z
    .array(id)
    .max(5)
    .transform((a) => Array.from(new Set(a))),
  saved: z.array(label(64)).max(300),
  minutes: z.number().refine((n) => !n || periods.includes(n)),
  mic: z.string().refine((s) => !s || mics.includes(s)),
});
const draft = z.object({
  title: label(48),
  game: id.or(z.literal(0)),
  cap: z.number().int().min(2).max(8),
  starts: z.number().int().min(0),
  minutes: z.number().refine((n) => periods.includes(n)),
  mode: z.string().refine((s) => modes.includes(s)),
  mic: z.string().refine((s) => mics.includes(s)),
  note: z.string().trim().max(300),
});
const post = z.discriminatedUnion("action", [
  z.object({ action: z.literal("profile"), profile: prefs }),
  z.object({ action: z.literal("create"), room: draft }),
  z.object({ action: z.literal("vote"), id: z.string().uuid(), game: id }),
  z.object({ action: z.literal("select"), id: z.string().uuid(), game: id }),
  z.object({
    action: z.literal("message"),
    id: z.string().uuid(),
    text: label(200),
  }),
  z.object({
    action: z.enum(["join", "leave", "close"]),
    id: z.string().uuid(),
  }),
]);
function send(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const error = (error: string, status = 400) => send({ error }, status);
function database() {
  const env = getOptionalRequestContext()?.env as
    | { HUB_DB?: D1Database }
    | undefined;
  return env?.HUB_DB;
}
async function viewer(req: Request) {
  const bearer = req.headers.get("authorization");
  if (!bearer?.startsWith("Bearer ")) return null;
  const {
    data: { user },
    error,
  } = await serviceSupabase.auth.getUser(bearer.slice(7));
  return error ? null : (user?.id ?? null);
}
function person(uid: string, p: Profile): Player {
  return { uid, name: p.name, likes: p.likes, avatar: p.avatar };
}
async function profile(uid: string, db: D1Database) {
  const row = await db
    .prepare("SELECT preferences FROM hub_players WHERE id=?")
    .bind(uid)
    .first<{ preferences: string }>();
  return row
    ? (JSON.parse(row.preferences) as Profile)
    : {
        ...initial,
        name: initial.name + uid.slice(-3).replace(/[^a-z0-9]/gi, ""),
      };
}
function view(r: Stored, uid: string) {
  const inside = r.members.some((m) => m.uid === uid);
  return {
    ...r,
    members: r.members.map(({ uid: owner, ...m }) => ({
      ...m,
      me: uid === owner,
    })),
    messages: inside ? r.messages : [],
  };
}
export async function GET(req: Request) {
  const db = database();
  if (!db) return send({ local: true });
  const uid = await viewer(req);
  if (!uid) return error("로그인 후 이용해 주세요.", 401);
  const [p, rows] = await Promise.all([
    profile(uid, db),
    db
      .prepare(
        "SELECT data FROM hub_rooms WHERE expires>? ORDER BY created DESC LIMIT 250",
      )
      .bind(Date.now())
      .all<{ data: string }>(),
  ]);
  return send({
    profile: p,
    rooms: rows.results.map((row) => view(JSON.parse(row.data), uid)),
  });
}
export async function POST(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return error("잘못된 요청입니다.", 403);
  const uid = await viewer(req);
  if (!uid) return error("다시 로그인해 주세요.", 401);
  const parsed = post.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return error("입력한 내용을 다시 확인해 주세요.");
  const db = database();
  if (!db) return error("파티 저장소를 연결해 주세요.", 503);
  const body = parsed.data,
    now = Date.now();
  if (body.action === "profile") {
    await db
      .prepare(
        "INSERT INTO hub_players(id,preferences) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET preferences=excluded.preferences",
      )
      .bind(uid, JSON.stringify(body.profile))
      .run();
    return send({ profile: body.profile });
  }
  const p = await profile(uid, db);
  if (body.action === "create") {
    const { room } = body;
    if (room.cap > game(room.game).limit)
      return error("게임 인원 제한을 확인해 주세요.");
    const starts = room.starts || now;
    if (starts < now - 60000 || starts > now + 86400000)
      return error("시작 시간을 24시간 안으로 설정해 주세요.");
    const created: Stored = {
      ...room,
      starts,
      id: crypto.randomUUID(),
      members: [person(uid, p)],
      messages: [],
    };
    await db.batch([
      db.prepare("DELETE FROM hub_rooms WHERE expires<=?").bind(now),
      db
        .prepare(
          "INSERT INTO hub_rooms(id,data,created,expires) VALUES (?,?,?,?)",
        )
        .bind(
          created.id,
          JSON.stringify(created),
          now,
          starts + room.minutes * 60000,
        ),
    ]);
    return send({ room: view(created, uid) });
  }
  for (let i = 0; i < 4; i++) {
    const record = await db
      .prepare("SELECT data,version FROM hub_rooms WHERE id=? AND expires>?")
      .bind(body.id, Date.now())
      .first<{ data: string; version: number }>();
    if (!record) return error("종료된 파티입니다.", 404);
    const r: Stored = JSON.parse(record.data);
    const me = r.members.find((m) => m.uid === uid);
    const host = r.members[0].uid === uid;
    if (body.action === "join") {
      if (me) return send({ room: view(r, uid) });
      if (r.members.length >= r.cap) return error("이미 정원이 찼어요.", 409);
      r.members.push(person(uid, p));
    } else if (!me) return error("파티원만 이용할 수 있어요.", 403);
    else if (body.action === "close") {
      if (!host) return error("파티장만 종료할 수 있어요.", 403);
      const result = await db
        .prepare("DELETE FROM hub_rooms WHERE id=? AND version=?")
        .bind(r.id, record.version)
        .run();
      if (result.meta.changes) return send({ closed: r.id });
      continue;
    } else if (body.action === "leave") {
      if (host) return error("파티장은 파티를 종료할 수 있어요.");
      r.members = r.members.filter((m) => m.uid !== uid);
    } else if (body.action === "message") {
      r.messages = [...r.messages, { name: me.name, text: body.text }].slice(
        -40,
      );
    } else if (body.action === "vote" || body.action === "select") {
      if (r.game || r.selected || game(body.game).limit < r.cap)
        return error("투표할 수 없는 게임이에요.");
      if (body.action === "vote")
        me.vote = me.vote === body.game ? undefined : body.game;
      else {
        if (!host) return error("파티장만 결정할 수 있어요.", 403);
        r.selected = body.game;
      }
    }
    const result = await db
      .prepare(
        "UPDATE hub_rooms SET data=?,version=version+1 WHERE id=? AND version=?",
      )
      .bind(JSON.stringify(r), r.id, record.version)
      .run();
    if (result.meta.changes) return send({ room: view(r, uid) });
  }
  return error("파티 정보가 바뀌었습니다. 다시 시도해 주세요.", 409);
}
