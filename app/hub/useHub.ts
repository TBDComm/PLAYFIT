"use client";
import { useEffect, useRef, useState } from "react";
import { initial, member, samples, type Profile, type Room } from "@/lib/hub";

type Changes = {
  action: string;
  profile?: Profile;
  id?: string;
  game?: number;
  text?: string;
  room?: object;
};

import { useAuth } from "@/app/context/AuthContext";

type Result = {
  profile?: Profile;
  rooms?: Room[];
  room?: Room;
  closed?: string;
  error?: string;
  local?: boolean;
};
function localHub(key: string, body?: Changes): Result {
  const now = Date.now();
  const stored = JSON.parse(localStorage.getItem(key) || "{}") as {
    profile?: Profile;
    rooms?: Room[];
  };
  const profile = body?.profile || stored.profile || initial;
  const rooms = (stored.rooms || []).filter(
    (r) => r.starts + r.minutes * 60000 > now,
  );
  const result: Result = { local: true, profile, rooms };
  if (body?.action === "create") {
    const form = body.room as Room;
    result.room = {
      ...form,
      starts: form.starts || now,
      id: crypto.randomUUID(),
      members: [member(profile)],
      messages: [],
    };
    rooms.unshift(result.room);
  } else if (body?.id) {
    const r = rooms.find((r) => r.id === body.id);
    if (!r) throw new Error("종료된 연습 파티예요.");
    if (body.action === "close") {
      rooms.splice(rooms.indexOf(r), 1);
      result.closed = r.id;
    } else {
      if (body.action === "vote")
        r.members[0].vote =
          r.members[0].vote === body.game ? undefined : body.game;
      if (body.action === "select") r.selected = body.game;
      if (body.action === "message" && body.text)
        r.messages = [
          ...r.messages,
          { name: r.members[0].name, text: body.text },
        ].slice(-40);
      result.room = r;
    }
  }
  if (body || rooms.length !== (stored.rooms || []).length)
    localStorage.setItem(key, JSON.stringify({ profile, rooms }));
  return result;
}
export function useHub() {
  const { session } = useAuth();
  const key = "guildeline:hub:v1:" + (session?.user.id || "guest");
  const exampleKey = key + ":examples";
  const [local, setLocal] = useState(!session);
  const token = useRef(session?.access_token);
  token.current = session?.access_token;
  async function request(body?: Changes): Promise<Result> {
    if (!token.current || (body && local)) return localHub(key, body);
    const response = await fetch("/api/hub", {
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + token.current,
      },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const data = (await response.json()) as Result;
    if (!response.ok) throw Error(data.error || "다시 시도해 주세요.");
    if (data.local) return localHub(key, body);
    return data;
  }
  const [profile, setProfile] = useState(initial);
  const [posts, setPosts] = useState<Room[]>([]);
  const [examples, setExamples] = useState(samples);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const [notice, setNotice] = useState("");
  const version = useRef(0),
    timer = useRef(0),
    lock = useRef(false);
  function toast(s: string) {
    setNotice(s);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(""), 3000);
  }
  useEffect(() => {
    try {
      const cached = localStorage.getItem(exampleKey);
      if (cached) setExamples(JSON.parse(cached));
    } catch {}
    let active = true;
    const refresh = async () => {
      setNow(Date.now());
      if (document.hidden || lock.current) return;
      const n = ++version.current;
      try {
        const data = await request();
        if (!active || n !== version.current) return;
        setLocal(!!data.local);
        setProfile(data.profile ?? initial);
        setPosts(data.rooms ?? []);
        setReady(true);
        setError("");
      } catch (e) {
        if (active && n === version.current)
          setError(
            e instanceof Error && /로그인/.test(e.message)
              ? e.message
              : "파티 목록에 연결하지 못했어요. 잠시 후 자동으로 다시 시도합니다.",
          );
      }
    };
    refresh();
    const interval = setInterval(refresh, 8000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  async function change(body: Changes): Promise<boolean | Room> {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    version.current++;
    try {
      const sample = examples.find((r) => r.id === body.id);
      if (sample) {
        const copy = structuredClone(sample),
          me = copy.members.find((m) => m.me);
        if (body.action === "join" && !me && copy.members.length < copy.cap)
          copy.members.push(member(profile));
        if (body.action === "leave")
          copy.members = copy.members.filter((m) => !m.me);
        if (body.action === "vote" && me)
          me.vote = me.vote === body.game ? undefined : body.game;
        const updated = examples.map((r) => (r.id === body.id ? copy : r));
        localStorage.setItem(exampleKey, JSON.stringify(updated));
        setExamples(updated);
        return copy;
      }
      const data = await request(body);
      if (data.profile) setProfile(data.profile);
      if (data.closed)
        setPosts((old) => old.filter((r) => r.id !== data.closed));
      const changed = data.room;
      if (changed)
        setPosts((old) => [changed, ...old.filter((r) => r.id !== changed.id)]);
      setNow(Date.now());
      return data.room ?? true;
    } catch (e) {
      toast(e instanceof Error ? e.message : "저장하지 못했어요.");
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function save(next: Profile) {
    return !!(await change({ action: "profile", profile: next }));
  }
  async function bookmark(id: string) {
    const had = profile.saved.includes(id);
    if (
      await save({
        ...profile,
        saved: had
          ? profile.saved.filter((v) => v !== id)
          : [...profile.saved, id],
      })
    )
      toast(had ? "저장 목록에서 삭제했어요." : "파티를 저장했어요.");
  }
  return {
    profile,
    local,
    signedIn: !!session,
    posts,
    examples,
    ready,
    error,
    busy,
    now,
    notice,
    toast,
    change,
    save,
    bookmark,
  };
}
export type Hub = ReturnType<typeof useHub>;
