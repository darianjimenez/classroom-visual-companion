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
  if (!quiet) set({ home: false })
  set({ lessonId: L.id, script: L.text, visuals: L.visuals ?? [], chosen: choicesOf(L.plan) })
  if (quiet) { loadScript(); updateSource(); return }
  resetPlayback(); renderUnsure(); setBoardHeading(); updateSource()
  toast("Ready: “" + L.title + "”", NEAR_LIST)
  scrollToBoard()
}
/** one of the teacher's saved lessons (not a built-in one) */
const isMine = (L: Lesson) => get().mine.some((x) => x.id === L.id)
/** one of the teacher's saved lessons, deleted (its pictures' files go too, if no other lesson uses them) */
export function deleteLesson(L: Lesson) {
  const mine = get().mine.filter((x) => x.id !== L.id)
  set({ mine })
  save(KEYS.mine, mine)
  if (get().lessonId === L.id) set({ lessonId: null })
  setBoardHeading()
  toast("Deleted “" + L.title + "”", NEAR_LIST)
  void sweepVisuals()
}
/** no lesson chosen: an empty script, and a board waiting for one */
export function clearLesson() {
  set({ lessonId: null, script: "", saveTitle: "", visuals: [], chosen: {} })
  resetPlayback(); setBoardHeading(); updateSource(); renderUnsure()
}
/** Starting something new: a lesson from the list (built-in or saved) is cleared away, but writing nobody has saved stays,
 * to come back to */
export function clearForNew() {
  const txt = get().script.trim(), L = curLesson()
  if (!txt || (L && L.text.trim() === txt)) clearLesson()
}
/** the Lesson panel, open on a new script */
export function newLesson() {
  clearForNew()
  if (get().talk) exitTalk(false)
  set({ home: false, panel: "script" })
}
/** the script changed (typed, pasted or read from a file): the board, the storyboard choices and Claude's plan follow */
export function setScript(script: string) {
  const before = get().script
  set({ script })
  carryOver(before, script)
  pause()
  setBoardHeading(); updateSource(); renderUnsure()
  if (rt.aiPlan && rt.aiPlan.script !== script.trim()) setAi({ status: "The script changed since Claude's plan. Plan again to use it." })
}
/** a saved lesson's id: "my-" and the moment it was saved (account/sync.ts reads that back as its date) */
const newId = () => { let t = Date.now(); while (get().mine.some((x) => x.id === "my-" + t)) t++; return "my-" + t }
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
  const L: Lesson = { id: editing ? editing.id : newId(), subject: "My lessons", grade: "", title, text, plan, ...(visuals.length ? { visuals } : {}) }
  const mine = editing ? get().mine.map((x) => (x.id === L.id ? L : x)) : [L].concat(get().mine)
  delete rt.icons[L.id]
  set({ mine, lessonId: L.id, saveTitle: "", query: "" })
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

// ---------- autosave ----------
/** Keep the teacher's work before the screen changes: a script nobody saved, changes to one of their lessons, or a premade
 * lesson that was played or changed (as a copy in My lessons; the original stays as it was). A premade lesson only looked at
 * is not copied, and neither is Welcome to Plato just watched: it isn't class material to come back to. */
function autosave() {
  const s = get(), text = s.script.trim(), L = curLesson()
  if (!text || s.talk) return
  const premade = !!L && LESSONS.some((x) => x.id === L.id), same = !!L && L.text.trim() === text
  if (premade && same && (!s.frames.length || L?.subject === "Getting started")) return
  if (L && !premade) { if (!same || (L.visuals?.length ?? 0) !== s.visuals.length) saveLesson(true); return }
  const title = premade && L ? L.title : s.saveTitle.trim()
  if (s.mine.some((x) => x.text.trim() === text && (!title || x.title === title))) return
  set({ saveTitle: title })
  saveLesson()
}
/** Run `go`, which leaves what is on the board, after keeping the work */
export function leaving(go: () => void) { autosave(); go() }
