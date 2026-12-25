// 300 people join one event over 5 minutes, then keep refreshing the room like the app does.
// Local stack only. Usage: node scripts/load-test.mjs [people] [seconds]
import { db, join, newEvent, quickMember, rpc, sql } from '../supabase/tests-api/helpers.mjs';

const PEOPLE = Number(process.argv[2] ?? 300);
const SECONDS = Number(process.argv[3] ?? 300);
const REFRESH = 25_000;

const times = { join: [], room: [] };
const errors = {};
const timed = async (bucket, work) => {
  const start = performance.now();
  try {
    const result = await work();
    if (result?.ok === false) errors[result.error] = (errors[result.error] ?? 0) + 1;
    return result;
  } catch (e) {
    errors[e.message.slice(0, 60)] = (errors[e.message.slice(0, 60)] ?? 0) + 1;
  } finally {
    times[bucket].push(performance.now() - start);
  }
};
const stats = (list) => {
  const s = [...list].sort((a, b) => a - b);
  const at = (p) => Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0);
  return { count: s.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

console.log(`creating ${PEOPLE} accounts`);
const people = [];
for (let i = 0; i < PEOPLE; i += 10) {
  people.push(...(await Promise.all(Array.from({ length: Math.min(10, PEOPLE - i) }, (_, k) =>
    quickMember(`L${i + k}`, (i + k) % 2 ? 'man' : 'woman')))));
}
const event = await newEvent({ capacity: 500 });

console.log(`joining over ${SECONDS}s`);
const end = Date.now() + SECONDS * 1000 + 30_000;
await Promise.all(people.map(async (p, i) => {
  await sleep((i * SECONDS * 1000) / PEOPLE);
  await timed('join', () => join(p, event));
  await sleep(Math.random() * 1000);
  while (Date.now() < end) {
    await timed('room', () => rpc(p, 'get_room_members', { p_event_id: event }));
    await sleep(REFRESH);
  }
}));

const [{ n }] = await sql('select count(*)::int as n from public.room_sessions where event_id=$1 and left_at is null', [event]);
const last = await rpc(people.at(-1), 'get_room_members', { p_event_id: event });
console.log(JSON.stringify({ people: PEOPLE, inRoom: n, visibleToOne: last.length, joinMs: stats(times.join), roomMs: stats(times.room), errors }, null, 2));
await sql("update public.events set status='ended', ends_at=now() where id=$1", [event]);
await db.end();
