// Teacher accounts: the bookkeeping on its own (what changed, what waits to go up, what shows once the account's copy arrives),
// then the store driven the way a teacher would, against a stand-in account service that keeps everything in memory and can
// lose its connection. The real tables and their security are tested in accounts-db.test.js; Google itself can only be tried
// by signing in (docs/accounts.md).
import { test, mock } from "node:test"
import assert from "node:assert/strict"
import { standInBrowser } from "./browser.js"

standInBrowser(Date.parse("2026-12-03T09:00:00Z"))

const sync = await import("../src/app/account/sync.ts")
const { useApp } = await import("../src/app/store/index.ts")
const account = await import("../src/app/store/account.ts")
const visuals = await import("../src/app/store/visuals.ts")
const files = await import("../src/app/visuals/files.ts")
const S = () => useApp.getState()
const a = () => S().actions
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)) }
const wait = async (ms) => { mock.timers.tick(ms); await settle() }

const PREFS = { speed: 130, pauseEach: false, drawMode: "new", calm: false, labels: true, tickerOn: true, unsure: false, autoRecap: true, follow: true, liveSeconds: 4, flow: true, onDevice: false, accurateVoice: false }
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
  const rows = (uid) => { if (!db.has(uid)) db.set(uid, { lessons: new Map(), settings: null, history: new Map(), visuals: new Map() }); return db.get(uid) }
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
      return { lessons: [...r.lessons.values()], settings: r.settings, history: [...r.history.values()], visuals: [...r.visuals.keys()] }
    },
    async push(ops, uid, files = {}) {
      if (!svc.online) throw new TypeError("Failed to fetch")
      svc.pushes++
      const r = rows(uid)
      for (const o of ops) {
        if (o.t === "lesson") r.lessons.set(o.lesson.id, { lesson: o.lesson, at: o.at })
        else if (o.t === "unlesson") r.lessons.delete(o.id)
        else if (o.t === "settings") r.settings = o.settings
        else if (o.t === "history") r.history.set(o.entry.id, o.entry)
        else if (o.t === "visual" && files[o.id]) r.visuals.set(o.id, files[o.id])
        else if (o.t === "unvisual") r.visuals.delete(o.id)
      }
    },
    async fetchVisuals(ids) {
      if (!svc.online) throw new TypeError("Failed to fetch")
      svc.fetched = (svc.fetched ?? 0) + ids.length
      return ids.filter((id) => rows(who.id).visuals.has(id)).map((id) => ({ id, ...rows(who.id).visuals.get(id) }))
    },
  }
  return svc
}

// the stand-in account service, shared by the tests below (the store connects to it once)
let svc

test("a teacher signs in, teaches, loses the connection, signs out, and comes back", async () => {
  a().init()
  svc = fakeService()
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
  a().signIn("google")
  await settle()
  assert.equal(S().account.teacher.email, "teacher-b@school.test")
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

test("a lesson with the teacher's own visuals: in the account, fetched by another computer, gone with the lesson", async () => {
  svc.next = "teacher-c"
  a().signIn("google")
  await settle()
  a().newLesson()
  a().setScript("A volcano is a mountain. Hot magma rises inside it.")
  const id = await visuals.addVisual(new Blob(["a volcano"], { type: "image/webp" }), 40, 30, "volcano")
  assert.equal(a().storyboard().rows[0].image, id, "the picture goes on the sentence that names it")
  a().setSaveTitle("Volcanoes")
  a().saveLesson()
  await wait(2000)
  const saved = S().mine[0]
  assert.deepEqual(svc.rows("teacher-c").lessons.get(saved.id).lesson.visuals, [{ id, name: "volcano", w: 40, h: 30 }])
  assert.deepEqual(svc.rows("teacher-c").visuals.get(id), { type: "image/webp", data: Buffer.from("a volcano").toString("base64") }, "the file went up with it")

  // another computer has the lesson but not the file: it's fetched once
  await files.clearVisuals()
  await account.refresh()
  assert.equal(await (await files.getVisual(id)).text(), "a volcano")
  const fetched = svc.fetched
  await account.refresh()
  assert.equal(svc.fetched, fetched, "and not again")

  // the lesson deleted: its visual leaves the account. The script is still on screen, so the file stays on the computer
  // until nothing uses it, the next time Plato opens
  a().deleteLesson(saved)
  await wait(2000)
  assert.equal(svc.rows("teacher-c").visuals.size, 0)
  assert.deepEqual(await files.visualIds(), [id])
  a().setScript("")
  a().newLesson()
  await visuals.sweepVisuals()
  assert.deepEqual(await files.visualIds(), [])
  a().signOut()
  await settle()
})
