// Keeping a teacher's things in their account: the bookkeeping, with no network. What changed on this device, what is still
// waiting to go up, and what the device should show once the account's copy arrives. store/account.ts does the rest.
import type { Extra, Lesson, Prefs } from "../store/types.ts"

/** a class taught: a lesson played, stepped through or read aloud, or a Just talk (how many pictures, never what was said) */
export type Entry = { id: string; at: string; kind: "lesson" | "talk"; lessonId: string | null; title: string; scenes: number }
export type Settings = { prefs: Partial<Prefs>; words: Extra }
/** one change on its way to the account. Each can be sent again safely: the last one for a lesson, the settings or a history
 * entry is what the account keeps. */
export type Op =
  | { t: "lesson"; lesson: Lesson; at: string }
  | { t: "unlesson"; id: string }
  | { t: "settings"; settings: Settings }
  | { t: "history"; entry: Entry }
/** the account's copy */
export type Snapshot = { lessons: { lesson: Lesson; at: string }[]; settings: Settings | null; history: Entry[] }
/** the teacher's things as the device has them */
export type Mine = { mine: Lesson[]; extra: Extra; prefs: Prefs; history: Entry[] }

/** how many classes the device keeps to show; the account keeps them all */
export const HISTORY_SHOWN = 200

// these two depend on the computer (is there a graphics card, does the browser have Chrome's speech service), not the teacher
const DEVICE_PREFS = ["onDevice", "accurateVoice"] as const
export function teacherPrefs(p: Partial<Prefs>): Partial<Prefs> {
  const o = { ...p }
  for (const k of DEVICE_PREFS) delete o[k]
  return o
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const time = (iso: string) => Date.parse(iso) || 0
const newestFirst = <T>(at: (x: T) => string) => (a: T, b: T) => time(at(b)) - time(at(a))

/** what changed on the device between two states, as changes to send */
export function changes(prev: Mine, next: Mine, now: string): Op[] {
  const ops: Op[] = []
  if (prev.mine !== next.mine) {
    const before = new Map(prev.mine.map((L) => [L.id, L])), after = new Set(next.mine.map((L) => L.id))
    for (const L of next.mine) { const B = before.get(L.id); if (!B || !same(B, L)) ops.push({ t: "lesson", lesson: L, at: savedAt(L, now) }) }
    for (const id of before.keys()) if (!after.has(id)) ops.push({ t: "unlesson", id })
  }
  if (!same(prev.extra, next.extra) || !same(teacherPrefs(prev.prefs), teacherPrefs(next.prefs)))
    ops.push({ t: "settings", settings: { prefs: teacherPrefs(next.prefs), words: next.extra } })
  if (prev.history !== next.history) {
    const before = new Map(prev.history.map((h) => [h.id, h]))
    for (const h of next.history) { const B = before.get(h.id); if (!B || !same(B, h)) ops.push({ t: "history", entry: h }) }
  }
  return ops
}

const opKey = (o: Op) => (o.t === "lesson" ? "L:" + o.lesson.id : o.t === "unlesson" ? "L:" + o.id : o.t === "settings" ? "S" : "H:" + o.entry.id)
/** add changes to the outbox: a newer change to the same lesson, settings or history entry replaces the older one */
export function enqueue(queue: Op[], ops: Op[]): Op[] {
  let q = queue
  for (const o of ops) { const k = opKey(o); q = q.filter((x) => opKey(x) !== k).concat(o) }
  return q
}

/** what the device shows once the account's copy arrives: that copy, with the changes still on their way laid over it */
export function merge(snap: Snapshot, pending: Op[], local: Mine): Mine {
  const lessons = new Map(snap.lessons.map((x) => [x.lesson.id, x]))
  const history = new Map(snap.history.map((h) => [h.id, h]))
  let settings = snap.settings
  for (const o of pending) {
    if (o.t === "lesson") lessons.set(o.lesson.id, { lesson: o.lesson, at: o.at })
    else if (o.t === "unlesson") lessons.delete(o.id)
    else if (o.t === "settings") settings = o.settings
    else history.set(o.entry.id, o.entry)
  }
  return {
    mine: [...lessons.values()].sort(newestFirst((x) => x.at)).map((x) => x.lesson),
    extra: settings ? settings.words : local.extra,
    // the computer's own two settings stay as they are
    prefs: settings ? { ...local.prefs, ...teacherPrefs(settings.prefs) } : local.prefs,
    history: [...history.values()].sort(newestFirst((h) => h.at)).slice(0, HISTORY_SHOWN),
  }
}

/** The first time a teacher signs in on a device, what was saved there before comes into their account: lessons the account
 * doesn't have, and word pictures (the account's own win where both have the same word, unless the device's were changed). The
 * account's settings win if it has any; otherwise the device's go up. */
export function adopt(local: Mine, snap: Snapshot, defaultWords: Extra, now: string): Op[] {
  const have = new Set(snap.lessons.map((x) => x.lesson.id))
  const ops: Op[] = local.mine.filter((L) => !have.has(L.id)).map((L) => ({ t: "lesson", lesson: L, at: savedAt(L, now) }))
  const untouched = same(local.extra, defaultWords)
  const words = snap.settings ? (untouched ? snap.settings.words : { ...snap.settings.words, ...local.extra }) : local.extra
  const prefs = snap.settings ? snap.settings.prefs : teacherPrefs(local.prefs)
  if (!snap.settings || !same(words, snap.settings.words)) ops.push({ t: "settings", settings: { prefs, words } })
  return ops
}

/** lessons saved by the app are named after the moment they were saved */
export function savedAt(L: Lesson, now: string): string {
  const m = /^my-(\d{12,14})$/.exec(L.id)
  return m ? new Date(Number(m[1])).toISOString() : now
}

/** a lesson as it comes back from the account, checked: a damaged one is left out rather than breaking the lesson list */
export function isLesson(x: unknown): x is Lesson {
  const L = x as Lesson
  return !!L && typeof L === "object" && typeof L.id === "string" && typeof L.title === "string" && typeof L.text === "string" && typeof L.subject === "string"
}
