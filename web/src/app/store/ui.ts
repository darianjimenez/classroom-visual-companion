// Full screen, the side panels, the guide and the command menu.
import { toast } from "sonner"
import { LESSONS, get, set } from "./core.ts"
import { clearLesson, newLesson, selectLesson } from "./lessons.ts"
import { KEYS, save } from "./persist.ts"
import { nextSentence, play, resetPlayback } from "./playback.ts"
import { canListen } from "./speech.ts"
import { enterTalk, exitTalk } from "./talk.ts"
import { scrollToBoard } from "./text.ts"
import type { Panel, Way } from "./types.ts"
import { startListening, stopListening } from "./voice.ts"
import { hideRecap } from "./board.ts"

// ---------- full screen (Safari on older iPads only has the prefixed calls; iPhones have none) ----------
type Doc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | undefined }
type Board = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | undefined }
const doc = document as Doc
const fsElement = () => doc.fullscreenElement || doc.webkitFullscreenElement || null
export function toggleFullscreen() {
  const board = document.getElementById("board") as Board | null
  if (fsElement()) {
    const exit = doc.exitFullscreen || doc.webkitExitFullscreen, done = exit ? exit.call(doc) : null
    if (done && typeof done.catch === "function") done.catch(() => {})
    return
  }
  const req = board && (board.requestFullscreen || board.webkitRequestFullscreen)
  if (!board || !req) { toast("Full screen isn't available on this device."); return }
  const p = req.call(board)
  if (p && typeof p.catch === "function") p.catch(() => toast("Full screen isn't available here."))
}
/** the board went in or out of full screen (also by Escape): the state follows */
export function syncFullscreen() { const el = fsElement(); set({ fullscreen: !!el && el.id === "board" }) }

// ---------- panels and dialogs ----------
/** a side panel; its button again closes it */
export const openPanel = (panel: Exclude<Panel, null>) => set((s) => ({ panel: s.panel === panel ? null : panel }))
export const closePanel = () => set({ panel: null })
/** the Lessons tab in the header */
export function showLessons() { set({ panel: null, home: false }); if (get().talk) exitTalk(false) }
/** the logo: back to the home screen, with nothing playing, listening, open or chosen. (index.ts saves the teacher's work
 * before this runs: lessons.ts leaving.) */
export function goHome() {
  set({ panel: null, guideOpen: false, commandOpen: false })
  if (get().talk) exitTalk(false)
  if (get().listening) stopListening()
  hideRecap()
  clearLesson()
  set({ home: true })
  window.scrollTo({ top: 0 })
}
/** a way in from the home screen */
export function enterApp(how: "talk" | "lessons" | "mine" | "write" | "welcome") {
  if (how === "talk") { enterTalk(); return }
  if (how === "write") { newLesson(); return }
  // the lesson about Plato itself, playing straight away: for someone new, or a room being shown what Plato is
  if (how === "welcome") { const L = LESSONS.find((x) => x.id === "welcome"); if (L) { selectLesson(L); play() } return }
  set({ home: false, filter: how === "mine" ? "My lessons" : "All", query: "" })
  // side by side on a wide screen; on a narrow one the list is under the board, so bring it up
  if (!window.matchMedia("(min-width: 1024px)").matches)
    setTimeout(() => document.getElementById("lessons")?.scrollIntoView({ block: "start" }), 50)
}
export const openGuide = () => set({ guideOpen: true })
// ---------- the intro tour ----------
// taken again from the home screen: it goes back there at the end
let introFromHome = false
/** from the first step, on the lessons screen (the tour points at its parts, so a lesson goes on the board as the example if
 * none is chosen), with nothing open over it */
export function startIntro() {
  introFromHome = get().home
  set({ panel: null, guideOpen: false, commandOpen: false, home: false })
  if (get().talk) exitTalk(false)
  hideRecap()
  if (!get().script.trim() && LESSONS[0]) selectLesson(LESSONS[0], true)
  set({ intro: 0 })
}
export const setIntro = (intro: number) => set({ intro: Math.max(0, intro) })
/** gone through to the end, or skipped: it won't open by itself again, and neither will the guide */
export function finishIntro() {
  const first = !get().introDone
  set({ intro: null, introDone: true })
  save(KEYS.intro, { done: true }); save(KEYS.help, { seen: true })
  // the first time, and when it was taken from there: on to the home screen, to choose where to start
  if (first || introFromHome) { introFromHome = false; goHome() }
  else window.scrollTo({ top: 0 })
}
export function closeGuide() { set({ guideOpen: false }); save(KEYS.help, { seen: true }) }
export const setCommandOpen = (commandOpen: boolean) => set({ commandOpen })
/** the guide's "Try it" buttons */
export function tryWay(how: Way) {
  set({ guideOpen: false, home: false }); save(KEYS.help, { seen: true })
  if (how === "talk") { enterTalk(); return }
  if (get().talk) exitTalk(false)
  if (!get().script.trim() && LESSONS[0]) selectLesson(LESSONS[0], true)
  if (how === "play") { resetPlayback(); play() }
  else if (how === "step") { resetPlayback(); nextSentence() }
  else if (how === "read") {
    if (!canListen) { toast("Reading aloud needs a microphone, and this browser can't listen."); return }
    set((s) => ({ prefs: { ...s.prefs, follow: true } })); resetPlayback(); startListening()
  }
  scrollToBoard()
}
