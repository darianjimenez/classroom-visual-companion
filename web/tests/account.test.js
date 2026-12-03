// Teacher accounts: the bookkeeping on its own (what changed, what waits to go up, what shows once the account's copy arrives),
// then the store driven the way a teacher would, against a stand-in account service that keeps everything in memory and can
// lose its connection. Row level security, the real tables and Google/Microsoft themselves aren't tested here: see
// docs/accounts.md for checking those against a real project.
import { test, mock } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, existsSync } from "node:fs"

// ---------- a browser just big enough for the store ----------
const storage = new Map()
globalThis.window = globalThis
globalThis.localStorage = { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) }
globalThis.matchMedia = () => ({ matches: false })
const el = () => ({ setAttribute() {}, appendChild() {}, style: {}, styleSheet: null })
globalThis.document = { addEventListener() {}, getElementById() { return null }, fullscreenElement: null, head: el(),
  getElementsByTagName: () => [el()], createElement: el, createTextNode: () => ({}) }
const PUBLIC = new URL("../public/", import.meta.url)
globalThis.fetch = async (url) => {
  const u = new URL(String(url).replace(/^\.\//, ""), PUBLIC)
  return existsSync(u) ? { ok: true, json: async () => JSON.parse(readFileSync(u, "utf8")) } : { ok: false }
}
mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: Date.parse("2026-12-03T09:00:00Z") })

const sync = await import("../src/app/account/sync.ts")
const { useApp } = await import("../src/app/store/index.ts")
const account = await import("../src/app/store/account.ts")
const S = () => useApp.getState()
const a = () => S().actions
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)) }
const wait = async (ms) => { mock.timers.tick(ms); await settle() }

const PREFS = { speed: 130, pauseEach: false, drawMode: "new", calm: false, labels: true, tickerOn: true, unsure: false, autoRecap: true, follow: true, liveSeconds: 4, onDevice: false, accurateVoice: false }
const lesson = (id, title = id) => ({ id, subject: "My lessons", grade: "", title, text: title + " is a lesson.", plan: {} })
const mine = (o = {}) => ({ mine: [], extra: {}, prefs: PREFS, history: [], ...o })

// ---------- the bookkeeping ----------
test("a change on the device becomes a change to send", () => {
  const A = lesson("my-1764750000000", "Volcanoes"), B = lesson("my-1764750100000", "Rivers")
  const was = mine({ mine: [A] })
  assert.deepEqual(sync.changes(was, mine({ mine: [B, A] }), "now"), [{ t: "lesson", lesson: B, at: "2025-12-03T08:21:40.000Z" }], "a saved lesson goes up, dated when it was saved")
  assert.deepEqual(sync.changes(was, mine({ mine: [] }), "now"), [{ t: "unlesson", id: A.id }], "a deleted one is deleted")
  assert.deepEqual(sync.changes(was, { ...was, prefs: { ...PREFS, accurateVoice: true } }, "now"), [], "the computer's own voice settings stay on the computer")
  const ops = sync.changes(was, { ...was, prefs: { ...PREFS, speed: 170 }, extra: { owl: "🦉" } }, "now")
  assert.equal(ops.length, 1)
  assert.equal(ops[0].t, "settings")
  assert.deepEqual(ops[0].settings.words, { owl: "🦉" })
  assert.equal(ops[0].settings.prefs.speed, 170)
  assert.ok(!("accurateVoice" in ops[0].settings.prefs) && !("onDevice" in ops[0].settings.prefs))
})

test("the outbox keeps only the newest change to each thing", () => {
  const A = lesson("a"), s1 = { prefs: { speed: 100 }, words: {} }, s2 = { prefs: { speed: 170 }, words: {} }
  let q = sync.enqueue([], [{ t: "lesson", lesson: A, at: "t" }, { t: "settings", settings: s1 }])
  q = sync.enqueue(q, [{ t: "settings", settings: s2 }, { t: "unlesson", id: "a" }])
  assert.deepEqual(q, [{ t: "settings", settings: s2 }, { t: "unlesson", id: "a" }])
})

test("the account's copy shows, with changes still on their way laid over it", () => {
  const snap = {
    lessons: [{ lesson: lesson("old"), at: "2026-11-01T10:00:00+00:00" }, { lesson: lesson("gone"), at: "2026-11-02T10:00:00.5+00:00" }],
    settings: { prefs: { speed: 100, accurateVoice: true }, words: { owl: "🦉" } },
    history: [{ id: "h1", at: "2026-12-01T10:00:00Z", kind: "lesson", lessonId: "old", title: "old", scenes: 3 }],
  }
  const pending = [{ t: "lesson", lesson: lesson("new"), at: "2026-12-03T09:00:00.000Z" }, { t: "unlesson", id: "gone" }]
  const m = sync.merge(snap, pending, mine({ prefs: { ...PREFS, onDevice: true } }))
  assert.deepEqual(m.mine.map((L) => L.id), ["new", "old"], "newest first, the deletion still on its way already gone")
  assert.equal(m.prefs.speed, 100, "the teacher's settings come from the account")
  assert.equal(m.prefs.onDevice, true, "this computer's voice settings stay")
  assert.equal(m.prefs.accurateVoice, false)
  assert.deepEqual(m.extra, { owl: "🦉" })
  assert.equal(m.history.length, 1)
})

test("the first sign-in on a computer brings what was saved there", () => {
  const defaults = { animal: "🐾" }
  const snap = { lessons: [{ lesson: lesson("both"), at: "t" }], settings: { prefs: { speed: 100 }, words: { owl: "🦉" } }, history: [] }
  const local = mine({ mine: [lesson("both"), lesson("here")], extra: { ...defaults }, prefs: { ...PREFS, speed: 170 } })
  const ops = sync.adopt(local, snap, defaults, "now")
  assert.deepEqual(ops.map((o) => o.t + ":" + (o.lesson ? o.lesson.id : "")), ["lesson:here"], "only the lesson the account lacks; untouched word pictures and the device's settings don't overwrite the account's")
  const ops2 = sync.adopt({ ...local, extra: { ...defaults, owl: "🐦" } }, snap, defaults, "now")
  assert.deepEqual(ops2[1].settings, { prefs: { speed: 100 }, words: { owl: "🐦", animal: "🐾" } }, "word pictures chosen on this computer are kept")
  const ops3 = sync.adopt(local, { lessons: [], settings: null, history: [] }, defaults, "now")
  assert.equal(ops3.at(-1).settings.prefs.speed, 170, "a new account takes this computer's settings")
})

// ---------- the store, signed in and out ----------
/** an account service in memory: one database shared by every teacher, a connection that can drop */
function fakeService() {
  const db = new Map()
  const rows = (uid) => { if (!db.has(uid)) db.set(uid, { lessons: new Map(), settings: null, history: new Map() }); return db.get(uid) }
  let cb = null, who = null
  const svc = {
    online: true, db, rows, pushes: 0,
    watch(f) { cb = f; f(who) },
    async signIn(p) { who = { id: svc.next, name: "Ms Rivera", email: svc.next + "@school.test", provider: p }; cb(who); return null },
    async signOut() { who = null; cb(null) },
    async deleteAccount() { db.delete(who.id); who = null; cb(null); return null },
    async pull() {
      if (!svc.online) throw new TypeError("Failed to fetch")
      const r = rows(who.id)
      return { lessons: [...r.lessons.values()], settings: r.settings, history: [...r.history.values()] }
    },
    async push(ops, uid) {
      if (!svc.online) throw new TypeError("Failed to fetch")
      svc.pushes++
      const r = rows(uid)
      for (const o of ops) {
        if (o.t === "lesson") r.lessons.set(o.lesson.id, { lesson: o.lesson, at: o.at })
        else if (o.t === "unlesson") r.lessons.delete(o.id)
        else if (o.t === "settings") r.settings = o.settings
        else r.history.set(o.entry.id, o.entry)
      }
    },
  }
  return svc
}

test("a teacher signs in, teaches, loses the connection, signs out, and comes back", async () => {
  a().init()
  const svc = fakeService()
  svc.next = "teacher-a"
  account.initAccount(async () => svc, true)
  await settle()
  assert.equal(S().account.on, true)
  assert.equal(S().account.status, "out", "nobody signed in yet")

  // a lesson saved before signing in
  a().setScript("The moon goes around the earth. The earth goes around the sun.")
  a().setSaveTitle("Orbits")
  a().saveLesson()
  const orbits = S().mine[0].id

  a().signIn("google")
  await settle()
  assert.equal(S().account.status, "in")
  assert.equal(S().account.teacher.email, "teacher-a@school.test")
  assert.ok(svc.rows("teacher-a").lessons.has(orbits), "the lesson saved on this computer went into the account")
  assert.ok(svc.rows("teacher-a").settings, "and the settings")
  assert.equal(S().account.sync, "saved")

  // teaching: the first picture of a lesson goes in the history, once, however often it's restarted soon after
  a().selectLesson(S().mine[0])
  a().nextSentence()
  a().restart(); a().nextSentence()
  assert.equal(S().history.length, 1)
  assert.deepEqual([S().history[0].kind, S().history[0].title, S().history[0].lessonId, S().history[0].scenes], ["lesson", "Orbits", orbits, 2])
  await wait(2000)
  assert.equal(svc.rows("teacher-a").history.size, 1, "the history reached the account")

  // a Just talk: how many pictures, not what was said
  a().enterTalk()
  a().sayTyped("The volcano erupts and hot lava flows down the mountain.")
  await wait(500)
  a().exitTalk(false)
  const talk = S().history[0]
  assert.equal(talk.kind, "talk")
  assert.ok(talk.scenes >= 1)
  await wait(2000)
  const stored = svc.rows("teacher-a").history.get(talk.id)
  assert.deepEqual(Object.keys(stored).sort(), ["at", "id", "kind", "lessonId", "scenes", "title"], "nothing said in class goes up")

  // settings follow the teacher, except the computer's own voice settings
  a().setPref("speed", 170); a().setPref("accurateVoice", true)
  await wait(2000)
  assert.equal(svc.rows("teacher-a").settings.prefs.speed, 170)
  assert.ok(!("accurateVoice" in svc.rows("teacher-a").settings.prefs))

  // the connection drops: changes wait on the computer, and signing out waits for them
  svc.online = false
  a().setScript("Plants need light. Plants need water.")
  a().setSaveTitle("Plants")
  a().saveLesson()
  await wait(2000)
  assert.equal(S().account.sync, "waiting")
  assert.equal(S().account.waiting, 1)
  assert.equal(JSON.parse(localStorage.getItem("cvc-outbox-v1")).length, 1, "kept on the computer, so a reload doesn't lose it")
  a().signOut()
  await settle()
  assert.equal(S().account.status, "in", "not signed out while a change hasn't reached the account")
  assert.equal(S().mine.length, 2)

  // back online
  svc.online = true
  await account.flush()
  assert.equal(S().account.sync, "saved")
  assert.equal(svc.rows("teacher-a").lessons.size, 2)

  // saved on another computer: appears here when the page next fetches the account's copy
  svc.rows("teacher-a").lessons.set("my-1", { lesson: lesson("my-1", "From home"), at: new Date().toISOString() })
  await account.refresh()
  assert.ok(S().mine.some((L) => L.title === "From home"))

  // signing out takes everything off the computer; it stays in the account
  a().signOut()
  await settle()
  assert.equal(S().account.status, "out")
  assert.deepEqual([S().mine.length, S().history.length, localStorage.getItem("cvc-owner-v1")], [0, 0, null])
  assert.equal(JSON.parse(localStorage.getItem("cvc-my-lessons-v1")).length, 0)
  assert.equal(S().prefs.accurateVoice, true, "the computer's own setting stays")
  assert.equal(svc.rows("teacher-a").lessons.size, 3)

  // another teacher on the same computer sees none of it
  svc.next = "teacher-b"
  a().signIn("azure")
  await settle()
  assert.equal(S().account.teacher.provider, "azure")
  assert.deepEqual([S().mine.length, S().history.length], [0, 0])
  a().signOut()
  await settle()

  // the first teacher again, on this (or any) computer: everything comes back
  svc.next = "teacher-a"
  a().signIn("google")
  await settle()
  assert.deepEqual(S().mine.map((L) => L.title).sort(), ["From home", "Orbits", "Plants"])
  assert.equal(S().history.length, 2)
  assert.equal(S().prefs.speed, 170)

  // deleting the account
  a().deleteAccount()
  await settle()
  assert.equal(S().account.status, "out")
  assert.equal(svc.db.has("teacher-a"), false)
  assert.deepEqual([S().mine.length, S().history.length], [0, 0])
})
