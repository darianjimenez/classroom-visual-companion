// Teacher accounts: signing in with Google, and keeping the teacher's saved lessons, word pictures, settings and a
// history of their classes in their account, so they follow the teacher from computer to computer.
//
// The device keeps its own copy, so Plato works with no internet. Changes made while signed in wait in an outbox (kept on the
// device too) until they reach the account; the account's copy is fetched on sign-in and whenever the page comes back into view.
// Signing out takes the teacher's things off the computer, and waits until nothing is left in the outbox.
//
// The teacher's own visuals go up with the first saved lesson that uses them, as their own rows (their files are read from
// the browser when sent), and come down only to the computers whose lessons need them.
//
// Without an account service (the site built without one, or Plato inside another page) none of this shows and everything
// stays on the device, as before.
import { toast } from "sonner"
import { accountsOn, connect, type AccountService, type Provider, type Teacher, type VisualFile } from "../account/supabase.ts"
import { adopt, changes, enqueue, HISTORY_SHOWN, merge, same, visualsOf, type Entry, type Mine, type Op } from "../account/sync.ts"
import { clearVisuals, fromBase64, getVisual, putVisual, toBase64, visualArrived, visualIds } from "../visuals/files.ts"
import { refreshFrames, setBoardHeading } from "./board.ts"
import { LESSONS, NEAR_LIST, get, set, subscribe } from "./core.ts"
import { clearLesson, selectLesson } from "./lessons.ts"
import { EXTRA_DEFAULTS, KEYS, drop, load, save } from "./persist.ts"
import { rt } from "./runtime.ts"
import { allLessons, curLesson, renderUnsure } from "./scenes.ts"
import { exitTalk } from "./talk.ts"
import { plural, randomId } from "./text.ts"
import type { AppState } from "./types.ts"

export type { Entry, Provider, Teacher }
export type AccountState = {
  /** accounts are offered on this site */
  on: boolean
  status: "checking" | "out" | "in"
  teacher: Teacher | null
  /** saved: everything is in the account; saving: on its way; waiting: no connection, changes kept here; error: the account
   * refused them (the message says why) */
  sync: "saved" | "saving" | "waiting" | "error"
  /** changes not in the account yet */
  waiting: number
  error: string
  busy: "" | Provider | "out" | "delete"
}
export const ACCOUNT_START: AccountState = { on: false, status: "out", teacher: null, sync: "saved", waiting: 0, error: "", busy: "" }

let svc: AccountService | null = null
/** changes waiting to go up, and those on their way now */
let outbox: Op[] = []
let inflight: Op[] = []
/** true while the account's copy is being put in place, so it isn't sent straight back */
let applying = false
let flushing: Promise<void> | null = null
let pulling = false, lastPull = 0, retryMs = 0
let flushTimer: ReturnType<typeof setTimeout> | undefined, retryTimer: ReturnType<typeof setTimeout> | undefined
/** the Just talk now being recorded in the history */
let talkEntry: string | null = null

const setAccount = (patch: Partial<AccountState>) => set((s) => ({ account: { ...s.account, ...patch } }))
const signedIn = () => get().account.status === "in" && !!get().account.teacher
const mineOf = (s: AppState): Mine => ({ mine: s.mine, extra: s.extra, prefs: s.prefs, history: s.history })
const now = () => new Date().toISOString()

/** start: called once by the store's init. svcFor is for the tests. */
export function initAccount(svcFor: () => Promise<AccountService> = connect, on = accountsOn) {
  if (!on) return
  outbox = load<Op[]>(KEYS.outbox, [])
  setAccount({ on: true, status: "checking", waiting: outbox.length })
  subscribe((s, prev) => {
    if (applying || !signedIn()) return
    if (s.mine === prev.mine && s.extra === prev.extra && s.prefs === prev.prefs && s.history === prev.history) return
    send(changes(mineOf(prev), mineOf(s), now()))
  })
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("online", () => { void (lastPull ? flush() : refresh()) })
    // back to the page (another tab, or the laptop opened again): fetch what changed on the teacher's other computers
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - lastPull > 60_000) void refresh() })
  }
  svcFor().then((s) => {
    svc = s
    const back = (s as { returned?: string }).returned
    if (back) toast("Sign-in didn't finish", { ...NEAR_LIST, description: back })
    s.watch((t) => { void arrive(t) })
  }).catch(() => setAccount({ status: "out", sync: "error", error: "Couldn't load sign-in. Check the internet connection and reload." }))
}

// ---------- signing in, and the account's copy ----------
async function arrive(t: Teacher | null) {
  const cur = get().account
  if (!t) {
    setAccount({ status: "out", teacher: null, busy: "" })
    // signed out elsewhere, or the session ended: their things leave this computer, unless some never reached the account
    if (load<{ id?: string }>(KEYS.owner, {}).id && !outbox.length && !inflight.length) forget()
    return
  }
  if (cur.status === "in" && cur.teacher?.id === t.id) { setAccount({ teacher: t }); return }
  const owner = load<{ id?: string }>(KEYS.owner, {}).id
  // another teacher's copy is still here (their session ended without signing out): it goes, with anything it hadn't sent
  if (owner && owner !== t.id) forget()
  setAccount({ status: "in", teacher: t, sync: "saving", busy: "", error: "" })
  await refresh()
}

/** send what's waiting, then fetch the account's copy and show it (with anything still on its way laid over it) */
export async function refresh() {
  if (!svc || !signedIn() || pulling) return
  pulling = true
  const t = get().account.teacher!
  try {
    await flush()
    const snap = await svc.pull()
    if (!signedIn() || get().account.teacher?.id !== t.id) return
    // the first sign-in on this computer: what was saved here before goes into the account
    if (load<{ id?: string }>(KEYS.owner, {}).id !== t.id) {
      const before = new Set(snap.lessons.map((x) => x.lesson.id))
      const moved = get().mine.filter((L) => !before.has(L.id)).length
      queue(adopt(mineOf(get()), snap, EXTRA_DEFAULTS, now()))
      save(KEYS.owner, { id: t.id })
      if (moved) toast(plural(moved, "lesson", "lessons") + " from this computer added to your account", NEAR_LIST)
    }
    show(merge(snap, inflight.concat(outbox), mineOf(get())))
    lastPull = Date.now(); retryMs = 0
    if (!outbox.length && !inflight.length) setAccount({ sync: "saved", error: "" })
    await flush()
    await fetchVisuals(snap.visuals ?? [])
  } catch (e) { failed(e) } finally { pulling = false }
}

/** the files of the visuals this computer's lessons use but doesn't have yet (saved on another computer) */
async function fetchVisuals(inAccount: string[]) {
  if (!svc) return
  const here = new Set(await visualIds().catch(() => [] as string[])), there = new Set(inAccount)
  const missing = [...visualsOf(get().mine)].filter((id) => !here.has(id) && there.has(id))
  if (!missing.length) return
  for (const f of await svc.fetchVisuals(missing)) {
    const blob = fromBase64(f.data, f.type)
    await putVisual(f.id, blob)
    visualArrived(f.id, blob)
  }
}

/** put the account's copy on the device, without sending it back */
function show(m: Mine) {
  const s = get(), patch: Partial<AppState> = {}
  if (!same(s.mine, m.mine)) patch.mine = m.mine
  if (!same(s.extra, m.extra)) patch.extra = m.extra
  if (!same(s.prefs, m.prefs)) patch.prefs = m.prefs
  if (!same(s.history, m.history)) patch.history = m.history
  if (!Object.keys(patch).length) return
  applying = true
  try {
    set(patch)
    save(KEYS.mine, m.mine); save(KEYS.extra, m.extra); save(KEYS.history, m.history)
    if (patch.extra) { refreshFrames(); renderUnsure() }
    if (patch.mine) setBoardHeading()
  } finally { applying = false }
}

// ---------- the outbox ----------
/** the outbox kept on the device, and its count shown */
function keep() {
  save(KEYS.outbox, inflight.concat(outbox))
  setAccount({ waiting: inflight.length + outbox.length })
}
/** changes into the outbox, to go up with the next flush */
function queue(ops: Op[]) {
  if (!ops.length) return
  outbox = enqueue(outbox, ops)
  keep()
}
/** a change made while signed in: sent a moment later, so a run of them (a slider being dragged) goes up together */
function send(ops: Op[]) {
  if (!ops.length) return
  queue(ops)
  if (get().account.sync !== "waiting") setAccount({ sync: "saving" })
  clearTimeout(flushTimer)
  flushTimer = setTimeout(() => { void flush() }, 2000)
}
/** sends what's in the outbox (one send at a time: a second call waits for the first) */
export function flush(): Promise<void> {
  if (flushing) return flushing
  if (!svc || !signedIn() || !outbox.length) return Promise.resolve()
  const uid = get().account.teacher!.id, account = svc
  inflight = outbox; outbox = []
  setAccount({ sync: "saving" })
  flushing = filesFor(inflight).then((files) => account.push(inflight, uid, files)).then(() => {
    inflight = []; keep(); retryMs = 0
    setAccount({ sync: outbox.length ? "saving" : "saved", error: "" })
    if (outbox.length) { clearTimeout(flushTimer); flushTimer = setTimeout(() => { void flush() }, 300) }
  }, (e) => {
    // nothing is lost: what was on its way goes back in the outbox, under anything newer
    outbox = enqueue(inflight, outbox); inflight = []; keep()
    failed(e)
  }).finally(() => { flushing = null })
  return flushing
}
/** the files of the visuals these changes send, read from the browser. One that's gone (the lesson was deleted on this
 * computer meanwhile) is simply not sent. */
async function filesFor(ops: Op[]): Promise<Record<string, VisualFile>> {
  const files: Record<string, VisualFile> = {}
  for (const o of ops) {
    if (o.t !== "visual") continue
    const blob = await getVisual(o.id)
    if (blob) files[o.id] = { type: blob.type || "image/jpeg", data: await toBase64(blob) }
  }
  return files
}
/** the account couldn't be reached, or refused: shown in the account panel, and tried again later */
function failed(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e)
  const offline = (typeof navigator !== "undefined" && navigator.onLine === false) || /fetch|network|load failed|offline/i.test(msg)
  setAccount({ sync: offline ? "waiting" : "error", error: offline ? "" : msg })
  // try again later, waiting longer each time (15 seconds, then up to 5 minutes)
  retryMs = Math.min(retryMs ? retryMs * 2 : 15_000, 300_000)
  clearTimeout(retryTimer)
  retryTimer = setTimeout(() => { void (lastPull ? flush() : refresh()) }, retryMs)
}

// ---------- the account panel's buttons ----------
/** the account panel's sign-in button: the page goes to Google and comes back signed in (arrive) */
export async function signIn(p: Provider) {
  if (!svc) { toast("Sign-in is still loading. Try again in a moment."); return }
  if (typeof navigator !== "undefined" && navigator.onLine === false) { toast("Connect to the internet to sign in."); return }
  setAccount({ busy: p })
  const err = await svc.signIn(p)
  // on success the page is on its way to Google
  if (err) { setAccount({ busy: "" }); toast("Couldn't start signing in", { description: err }) }
}
/** signs out once everything has reached the account, then takes the teacher's things off this computer */
export async function signOut() {
  if (!svc || !signedIn()) return
  setAccount({ busy: "out" })
  await flush()
  if (outbox.length || inflight.length) {
    setAccount({ busy: "" })
    toast("Not signed out yet", { ...NEAR_LIST, description: "Some changes haven't reached your account. Connect to the internet, then sign out." })
    return
  }
  await svc.signOut()
  forget()
  setAccount({ status: "out", teacher: null, busy: "", sync: "saved", error: "" })
  toast("Signed out", { ...NEAR_LIST, description: "Your lessons are in your account, and no longer on this computer." })
}
/** deletes the account and everything in it, and the teacher's things on this computer */
export async function deleteAccount() {
  if (!svc || !signedIn()) return
  setAccount({ busy: "delete" })
  const err = await svc.deleteAccount()
  if (err) { setAccount({ busy: "" }); toast("Couldn't delete your account", { description: err }); return }
  outbox = []; inflight = []
  forget()
  setAccount({ status: "out", teacher: null, busy: "", sync: "saved", error: "" })
  toast("Your account is deleted", { ...NEAR_LIST, description: "Your lessons, word pictures, settings and history are gone from it and from this computer." })
}

/** the teacher's things leave this computer: lessons and their visuals, word pictures, history, and what's on the board */
function forget() {
  clearTimeout(flushTimer); clearTimeout(retryTimer)
  outbox = []; inflight = []; keep()
  drop(KEYS.owner)
  lastPull = 0; talkEntry = null
  applying = true
  try {
    set({ mine: [], extra: { ...EXTRA_DEFAULTS }, history: [], lastTalk: [], visuals: [], chosen: {} })
    save(KEYS.mine, []); save(KEYS.extra, { ...EXTRA_DEFAULTS }); save(KEYS.history, [])
    void clearVisuals().catch(() => {})
    if (get().talk) exitTalk(false)
    // on the home screen nothing is chosen; elsewhere the first lesson takes the board
    if (get().home) clearLesson()
    else if (LESSONS[0]) selectLesson(LESSONS[0], true)
    refreshFrames(); renderUnsure()
  } finally { applying = false }
}

// ---------- the history: what was taught, and when ----------
const SAME_CLASS_MS = 30 * 60 * 1000
/** a class into the history, newest first (replacing the entry with its id, if there is one) */
function addEntry(e: Entry) { set((s) => ({ history: [e, ...s.history.filter((h) => h.id !== e.id)].slice(0, HISTORY_SHOWN) })) }

/** a picture is going up on the board (from board.ts): the first one of a lesson, or of a talk, starts a history entry */
export function noteFrame(si: number) {
  if (!signedIn()) return
  const s = get()
  if (s.talk) {
    const n = s.frames.length + 1
    if (!s.frames.length || !talkEntry) { talkEntry = randomId(); addEntry({ id: talkEntry, at: now(), kind: "talk", lessonId: null, title: "Just talk", scenes: n }) }
    else countTalk(n)
    return
  }
  if (si < 0 || s.frames.length) return
  const L = curLesson(), txt = s.script.trim()
  const lesson = L && L.text.trim() === txt ? L : null
  const title = lesson ? lesson.title : txt.split(/\s+/).slice(0, 6).join(" ") + "…"
  // played again soon after (or restarted): the same class
  const last = s.history[0]
  if (last && last.kind === "lesson" && last.lessonId === (lesson?.id ?? null) && last.title === title && Date.now() - Date.parse(last.at) < SAME_CLASS_MS) return
  addEntry({ id: randomId(), at: now(), kind: "lesson", lessonId: lesson?.id ?? null, title, scenes: rt.sentences.length })
}
/** the talk being recorded now has n pictures */
function countTalk(n: number) {
  const h = get().history.find((x) => x.id === talkEntry)
  if (h && h.scenes !== n) addEntry({ ...h, scenes: n })
}
/** the talk is over (from talk.ts): its final count of pictures */
export function noteTalkEnd(n: number) {
  if (talkEntry && signedIn()) countTalk(n)
  talkEntry = null
}
/** a lesson in the history, opened again */
export function openFromHistory(e: Entry) {
  const L = e.lessonId ? allLessons().find((x) => x.id === e.lessonId) : null
  if (!L) return
  set({ panel: null })
  selectLesson(L)
}
