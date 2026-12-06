// The lesson list and the script: picking a lesson, writing one, saving and deleting. A lesson brings its own pictures and
// the teacher's choices for its storyboard with it (visuals.ts).
import { toast } from "sonner"
import { choicesOf } from "../visuals/storyboard.ts"
import { setBoardHeading } from "./board.ts"
import { LESSONS, NEAR_LIST, get, set } from "./core.ts"
import { setAi } from "./claude.ts"
import { KEYS, save } from "./persist.ts"
import { loadScript, pause, resetPlayback } from "./playback.ts"
import { curLesson, placement, renderUnsure, updateSource } from "./scenes.ts"
import { exitTalk } from "./talk.ts"
import { scrollToBoard } from "./text.ts"
import type { Lesson, PlanItem } from "./types.ts"
import { rt } from "./runtime.ts"
import { carryOver, sweepVisuals } from "./visuals.ts"

/** quiet: on opening the app, with no notice and no scrolling */
export function selectLesson(L: Lesson, quiet?: boolean) {
  set({ lessonId: L.id, script: L.text, visuals: L.visuals ?? [], chosen: choicesOf(L.plan) })
  if (quiet) { loadScript(); updateSource(); return }
  resetPlayback(); renderUnsure(); setBoardHeading(); updateSource()
  toast("Ready: “" + L.title + "”", NEAR_LIST)
  scrollToBoard()
}
/** one of the teacher's saved lessons (not a built-in one) */
export const isMine = (L: Lesson) => get().mine.some((x) => x.id === L.id)
export function deleteLesson(L: Lesson) {
  const mine = get().mine.filter((x) => x.id !== L.id)
  set({ mine })
  save(KEYS.mine, mine)
  if (get().lessonId === L.id) set({ lessonId: null })
  setBoardHeading()
  toast("Deleted “" + L.title + "”", NEAR_LIST)
  void sweepVisuals()
}
export function newLesson() {
  const txt = get().script.trim(), L = curLesson()
  // a library or saved lesson is safe to clear; unsaved writing is kept
  if (!txt || (L && L.text.trim() === txt)) {
    set({ lessonId: null, script: "", saveTitle: "", visuals: [], chosen: {} })
    resetPlayback(); setBoardHeading(); updateSource(); renderUnsure()
  }
  if (get().talk) exitTalk(false)
  set({ panel: "script" })
}
export function setScript(script: string) {
  const before = get().script
  set({ script })
  carryOver(before, script)
  pause()
  setBoardHeading(); updateSource(); renderUnsure()
  if (rt.aiPlan && rt.aiPlan.script !== script.trim()) setAi({ status: "The script changed since Claude's plan. Plan again to use it." })
}
/** Saves the script, with the teacher's pictures and storyboard, as a new lesson under My lessons. update: save over the
 * teacher's own lesson that is open instead (the Lesson panel's "Save changes"). */
export function saveLesson(update = false) {
  const text = get().script.trim()
  if (!text) { toast("Write a script first."); return }
  const cur = curLesson(), editing = update && cur && isMine(cur) ? cur : null
  const title = get().saveTitle.trim() || editing?.title || text.split(/\s+/).slice(0, 5).join(" ") + "…"
  // a built-in lesson's hand-tuned scenes stay for the sentences the teacher's pictures and choices leave alone
  const kept = Object.entries(cur && cur.text.trim() === text ? cur.plan ?? {} : {}).filter(([, it]) => !it.image && !it.chosen)
  const plan: Record<number, PlanItem> = { ...Object.fromEntries(kept), ...placement().plan }
  const visuals = get().visuals
  const L: Lesson = { id: editing ? editing.id : "my-" + Date.now(), subject: "My lessons", grade: "", title, text, plan, ...(visuals.length ? { visuals } : {}) }
  const mine = editing ? get().mine.map((x) => (x.id === L.id ? L : x)) : [L].concat(get().mine)
  delete rt.icons[L.id]
  set({ mine, lessonId: L.id, saveTitle: "", query: "", filter: "My lessons" })
  save(KEYS.mine, mine)
  setBoardHeading(); updateSource()
  toast((editing ? "Saved your changes to “" : "Saved “") + title + "”", NEAR_LIST)
}
/** a finished talk becomes a script, ready to save */
export function recapSave() {
  const sents = get().lastTalk.map((raw) => { let t = raw.trim(); t = t.charAt(0).toUpperCase() + t.slice(1); return /[.!?]$/.test(t) ? t : t + "." })
  set({ lessonId: null, script: sents.join(" "), panel: "script", visuals: [], chosen: {} })
  setBoardHeading(); updateSource(); renderUnsure()
  toast("Your talk is now a script", { ...NEAR_LIST, description: "Add a title and press Save." })
}

// ---------- leaving a premade lesson ----------
/** Run `go`, which leaves the lesson on the board: if it's a premade one, ask first whether to keep a copy in My lessons.
 * onlyIfUsed: ask only when it has been played or changed (going home from a lesson nobody touched). */
export function leaving(go: () => void, onlyIfUsed = false) {
  const L = curLesson(), s = get()
  const premade = !!L && LESSONS.some((x) => x.id === L.id) && !s.talk
  if (premade && L && (!onlyIfUsed || s.frames.length > 0 || s.script.trim() !== L.text.trim())) set({ leaveAsk: { title: L.title, go } })
  else go()
}
/** the answer to that question: save a copy first (or not), then carry on; null for Cancel */
export function answerLeave(save: boolean | null) {
  const ask = get().leaveAsk
  if (!ask) return
  set({ leaveAsk: null })
  if (save === null) return
  if (save) { set({ saveTitle: ask.title }); saveLesson() }
  ask.go()
}
