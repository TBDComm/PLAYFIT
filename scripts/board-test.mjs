// Isolated Postgres fixture. Install @electric-sql/pglite@0.6.4 as in community-test.mjs.
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import fs from 'node:fs'
const db = new PGlite({ extensions: { pg_trgm } })
const sql = (fn) => fs.readFileSync('supabase/migrations/' + fn, 'utf8')
try {
  await db.exec(
    'create role anon; create role authenticated; create role service_role bypassrls; create schema auth;create table auth.users(id uuid primary key);create schema extensions;create table public.squad_sessions(dummy int);create schema storage;create table storage.buckets(id text,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);',
  )
  await db.exec(sql('20261228003000_multiplayer_community.sql'))
  await db.exec(sql('20261229091707_squad_picks_and_party_poll.sql'))
  await db.exec(sql('20270101173851_community_board.sql'))

  await db.exec(sql('20270102085340_friend_finder.sql'))
  await db.exec(fs.readFileSync('scripts/friend-test.sql', 'utf8'))
  await db.exec(fs.readFileSync('scripts/board-test.sql', 'utf8'))
  console.log('PASS local board including RLS, threads, search, polls, blocking and moderation')
  await db.close()
} catch (e) {
  console.error(e.message, e.detail, e.where, e.position)
  process.exit(1)
}
