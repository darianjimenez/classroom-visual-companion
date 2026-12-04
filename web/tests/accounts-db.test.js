// The account tables against a real database: the app's own sending and fetching (src/app/account/supabase.ts), and that row
// level security keeps each teacher to their own lessons, settings, history and visuals. Needs a local Supabase (Docker), so
// it only runs when asked:
//   npx supabase start        (in web/; the first time downloads its images)
//   npm run test:accounts
// Teachers here sign up with an email and a throwaway password, which only the local project allows; Google
// isn't involved, since what happens after sign-in is the same.
import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { randomBytes } from "node:crypto"

const on = !!process.env.PLATO_DB_TEST
let env = {}
if (on) {
  const out = execFileSync("npx", ["supabase", "status", "-o", "env"], { cwd: new URL("..", import.meta.url), encoding: "utf8" })
  for (const line of out.split("\n")) { const m = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim()); if (m) env[m[1]] = m[2] }
}
const URL_ = env.API_URL, KEY = env.PUBLISHABLE_KEY || env.ANON_KEY, ADMIN = env.SECRET_KEY || env.SERVICE_ROLE_KEY

test("each teacher's lessons, settings and history are theirs alone", { skip: !on && "set PLATO_DB_TEST=1 with a local Supabase running" }, async () => {
  // the client sets up live updates (unused here) at once, and Node before 22 has no WebSocket
  globalThis.WebSocket ??= class {}
  const { createClient } = await import("@supabase/supabase-js")
  const { service } = await import("../src/app/account/supabase.ts")
  const opts = { auth: { persistSession: false, autoRefreshToken: false } }
  async function teacher() {
    const sb = createClient(URL_, KEY, opts)
    const { data, error } = await sb.auth.signUp({ email: "teacher-" + randomBytes(4).toString("hex") + "@example.test", password: randomBytes(18).toString("base64url") })
    assert.ifError(error)
    return { sb, id: data.user.id, svc: service(sb) }
  }
  const A = await teacher(), B = await teacher()
  const L = { id: "my-1764750000000", subject: "My lessons", grade: "", title: "Orbits", text: "The moon goes around the earth.", plan: {} }
  const entry = { id: "h-1", at: "2026-12-03T09:00:00.000Z", kind: "lesson", lessonId: L.id, title: "Orbits", scenes: 1 }

  const picture = { type: "image/webp", data: Buffer.from("a volcano").toString("base64") }
  await A.svc.push([
    { t: "lesson", lesson: { ...L, visuals: [{ id: "v-1", name: "volcano", w: 8, h: 5 }] }, at: "2025-12-03T08:20:00.000Z" },
    { t: "settings", settings: { prefs: { speed: 170 }, words: { owl: "🦉" } } },
    { t: "history", entry },
    { t: "visual", id: "v-1" },
  ], A.id, { "v-1": picture })
  // sent twice (a retry after a dropped connection) and changed: still one of each
  await A.svc.push([{ t: "lesson", lesson: { ...L, title: "Orbits 2" }, at: "2025-12-03T08:20:00.000Z" }, { t: "history", entry: { ...entry, scenes: 3 } }], A.id)
  const a = await A.svc.pull()
  assert.deepEqual(a.lessons.map((x) => x.lesson.title), ["Orbits 2"])
  assert.deepEqual(a.visuals, ["v-1"], "which visuals the account has (not their files)")
  assert.deepEqual(await A.svc.fetchVisuals(["v-1", "v-none"]), [{ id: "v-1", ...picture }])
  assert.equal(Date.parse(a.lessons[0].at), Date.parse("2025-12-03T08:20:00.000Z"))
  assert.deepEqual(a.settings, { prefs: { speed: 170 }, words: { owl: "🦉" } })
  assert.deepEqual(a.history, [{ ...entry, at: a.history[0].at, scenes: 3 }])
  assert.equal(Date.parse(a.history[0].at), Date.parse(entry.at))

  // the other teacher sees none of it, and can't change it
  const b = await B.svc.pull()
  assert.deepEqual([b.lessons.length, b.settings, b.history.length, b.visuals.length], [0, null, 0, 0])
  assert.deepEqual(await B.svc.fetchVisuals(["v-1"]), [], "nor fetch another teacher's visual")
  await B.svc.push([{ t: "unvisual", id: "v-1" }], A.id)
  assert.equal((await A.svc.fetchVisuals(["v-1"])).length, 1, "nor delete it")
  const sneak = await B.sb.from("lessons").upsert({ user_id: A.id, id: "x", lesson: L })
  assert.ok(sneak.error, "can't write a row as someone else")
  await B.svc.push([{ t: "unlesson", id: L.id }], A.id)
  await B.sb.from("lessons").delete().eq("id", L.id)
  await B.sb.from("settings").update({ prefs: {} }).eq("user_id", A.id)
  const still = await A.svc.pull()
  assert.equal(still.lessons.length, 1, "nor delete one")
  assert.deepEqual(still.settings.prefs, { speed: 170 }, "nor change one")

  // signed out: nothing at all
  const anon = createClient(URL_, KEY, opts)
  const peek = await anon.from("lessons").select("*")
  assert.ok(peek.error || peek.data.length === 0)
  assert.ok((await anon.from("history").insert({ user_id: A.id, id: "x", at: entry.at, kind: "lesson", title: "x" })).error)

  // a damaged or huge lesson is refused, not stored
  assert.ok((await A.sb.from("lessons").upsert({ user_id: A.id, id: "big", lesson: { ...L, text: "x".repeat(400_000) } })).error)
  assert.ok((await A.sb.from("history").upsert({ user_id: A.id, id: "odd", at: entry.at, kind: "party", title: "x" })).error)
  assert.ok((await A.sb.from("visuals").upsert({ user_id: A.id, id: "huge", type: "image/webp", data: "A".repeat(2_000_001) })).error, "a visual over the size")
  assert.ok((await A.sb.from("visuals").upsert({ user_id: A.id, id: "page", type: "text/html", data: "PGh0bWw+" })).error, "or not a picture")
  const peekVisuals = await anon.from("visuals").select("id")
  assert.ok(peekVisuals.error || peekVisuals.data.length === 0, "signed out: no visuals either")

  // deleting a lesson
  await A.svc.push([{ t: "unlesson", id: L.id }], A.id)
  assert.equal((await A.svc.pull()).lessons.length, 0)

  // deleting the account takes every row with it
  assert.equal(await A.svc.deleteAccount(), null)
  const admin = createClient(URL_, ADMIN, opts)
  for (const table of ["lessons", "settings", "history", "visuals"]) {
    const r = await admin.from(table).select("user_id").eq("user_id", A.id)
    assert.ifError(r.error)
    assert.equal(r.data.length, 0, table + " emptied")
  }
  assert.equal((await admin.auth.admin.getUserById(A.id)).data.user, null, "the sign-in is gone")
  // the other teacher's account is untouched
  assert.ok((await admin.auth.admin.getUserById(B.id)).data.user)
  await admin.auth.admin.deleteUser(B.id)
})
