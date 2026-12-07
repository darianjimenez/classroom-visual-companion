// The board: its heading and start card, scenes as they go up, the storyboard, the spoken-word line and the progress dots.
import { toast } from "sonner"
import { noteFrame } from "./account.ts"
import { E, SUBJECT_COLORS, get, set } from "./core.ts"
import { rt } from "./runtime.ts"
import { curLesson, lessonContext, lessonIcons, sceneFor } from "./scenes.ts"
import { plural, splitSentences } from "./text.ts"
import type { Frame, Scene } from "./types.ts"

// ---------- heading and start card ----------
/** the heading in Just talk: how many scenes so far */
export function talkHeading() {
  const n = get().frames.length
  set({ heading: { tag: "Just talk", color: "var(--live)", title: n ? plural(n, "scene so far", "scenes so far") : "Live slideshow" } })
}
/** the heading over the board: the lesson's subject and title, or "Your script" for writing that isn't a saved lesson */
export function setBoardHeading() {
  if (get().talk) { talkHeading(); return }
  const txt = get().script.trim(), L = curLesson()
  if (L && L.text.trim() === txt) set({ heading: { tag: L.subject, color: SUBJECT_COLORS[L.subject] || "var(--sub-mine)", title: L.title } })
  else set({ heading: { tag: "Your script", color: "var(--sub-mine)", title: txt ? "Custom lesson" : "No lesson yet" } })
  renderStart()
}
/** the card the board shows before anything has been played: the lesson's first pictures, its title and length */
function renderStart() {
  if (get().listening || get().talk) return
  const txt = get().script.trim(), L0 = curLesson()
  const L = L0 && L0.text.trim() === txt ? L0 : null
  const n = splitSentences(txt).length
  set({
    start: {
      mode: "ready", icons: L ? lessonIcons(L) : [],
      title: L ? L.title : txt ? "Your script" : "Nothing to show yet",
      meta: !txt ? "Choose a lesson, or start a new one." : [L && L.subject !== "My lessons" ? L.subject : "", L && L.grade ? L.grade : "", plural(n, "sentence", "sentences")].filter(Boolean).join(" · "),
      hasScript: !!txt,
    },
  })
}

// ---------- scenes ----------
const newOnly = () => get().prefs.calm || get().prefs.drawMode === "new"
/** a scene's signature: the pictures and the action it shows. Two scenes with the same one look the same on the board */
export const sceneSig = (sc: Scene) => E.sceneKeys(sc).join("|")
// Teachers repeat themselves: the same picture twice in a row, or a diagram that was up in the last 20 scenes, adds nothing.
function isRepeat(sc: Scene) {
  const sig = sceneSig(sc), r = rt.recent
  return sc.diagram ? r.slice(-20).indexOf(sig) >= 0 : r.length > 0 && r[r.length - 1] === sig
}
// "Only when a new idea appears" skips a scene that has been up before, exactly as it was. The same things in a new way
// ("the caterpillar eats leaves" after a caterpillar and a leaf) are a new idea, and get their picture.
export const shouldSkip = (sc: Scene) => isRepeat(sc) || (newOnly() && !!rt.shownSigs[sceneSig(sc)])
// A sentence whose pictures are all on the board already can still say something new ("Metals tend to lose electrons"
// after the electron picture): then its key point goes up in words, so the idea isn't skipped.
export function wordsInstead(text: string, live?: boolean): Scene | null {
  const w = E.wordScene(text, { live: !!live, lesson: lessonContext() })
  if (!w.show || shouldSkip(w)) return null
  const fresh = E.sceneWords(w).filter((k) => !rt.shownWords[k])
  return fresh.length >= (live && !w.words?.words.some((t) => t.b && fresh.includes(E.normalize(t.t))) || get().prefs.calm ? 2 : 1) ? w : null
}
const makeFrame = (n: number, sc: Scene, si: number): Frame => ({ n, scene: sc, si, svg: E.renderScene(sc), done: false })
/** remember a scene as shown, for shouldSkip and wordsInstead */
function markShown(sc: Scene) {
  E.sceneWords(sc).forEach((w) => { rt.shownWords[w] = true })
  rt.shownSigs[sceneSig(sc)] = true
  rt.recent.push(sceneSig(sc))
  if (rt.recent.length > 20) rt.recent.shift()
}

/** a new scene goes up; it draws in as its words are said, until finishActive. id: its sentence number, or a made-up id for
 * live talk and diagrams. si: its sentence in the script, or -1 */
export function startFrame(id: number | string, sc: Scene, si: number) {
  hideRecap()
  noteFrame(si)
  rt.frameCount++
  const rec = makeFrame(rt.frameCount, sc, si)
  markShown(sc)
  rt.popTimes.push(Date.now())
  rt.active = { id, n: rec.n }
  clearTimeout(rt.settleTimer)
  set((s) => ({ frames: s.frames.concat(rec), stage: "hero", viewing: rec.n, heroMode: "enter", activeN: rec.n, revealAt: -1 }))
  updatePace()
}
/** a scene the live board had no time to show: it goes into the storyboard without taking the screen */
export function fileFrame(sc: Scene) {
  rt.frameCount++
  markShown(sc)
  set((s) => ({ frames: s.frames.concat({ ...makeFrame(rt.frameCount, sc, -1), done: true }) }))
}
/** A picture drawn mid-sentence, now that the whole sentence is in: show the better scene in its place */
export function replaceFrameScene(old: Scene, sc: Scene, revised?: boolean) {
  const f = get().frames.find((x) => x.scene === old)
  if (!f) return
  E.sceneWords(sc).forEach((w) => { rt.shownWords[w] = true })
  const i = rt.recent.lastIndexOf(sceneSig(old))
  if (i >= 0) rt.recent[i] = sceneSig(sc)
  rt.shownSigs[sceneSig(sc)] = true
  set((s) => ({ frames: s.frames.map((x) => (x === f ? { ...x, scene: sc, svg: E.renderScene(sc), revised: revised ? Date.now() : x.revised } : x)) }))
}
/** ...or take it down, if the whole sentence turned out to have no picture (only while it's still the newest) */
export function dropFrameScene(old: Scene) {
  const frames = get().frames, f = frames[frames.length - 1]
  if (!f || f.scene !== old) return
  if (rt.active?.n === f.n) rt.active = null
  const i = rt.recent.lastIndexOf(sceneSig(old))
  if (i >= 0) rt.recent.splice(i, 1)
  const rest = frames.slice(0, -1), prev = rest.length ? rest[rest.length - 1].n : null
  set({ frames: rest, viewing: prev, activeN: null })
  if (!rest.length) showEmpty()
}
/** scene n large on the board. live: it's going up now, so it animates in; otherwise an older one looked at again is outlined */
export function renderHero(n: number, live: boolean) {
  clearTimeout(rt.settleTimer)
  const frames = get().frames
  const last = frames.length ? frames[frames.length - 1].n : null
  set({ stage: "hero", viewing: n, heroMode: live ? "enter" : n !== last ? "history" : "" })
}
/** the scene going up shows the parts named by its first k words (each part carries the word it waits for, data-at) */
export function revealTo(k: number) { if (rt.active) set({ revealAt: k }) }
/** the scene going up is drawn in full; a while later the board dims it ("settled") until the next one */
export function finishActive() {
  if (!rt.active) return
  const n = rt.active.n
  rt.active = null
  set((s) => ({ revealAt: Infinity, activeN: null, frames: s.frames.map((f) => (f.n === n ? { ...f, done: true } : f)) }))
  clearTimeout(rt.settleTimer)
  rt.settleTimer = setTimeout(() => set({ heroMode: "settled" }), get().prefs.calm ? 12000 : 8000)
  updateDots()
}
function showEmpty() { set({ stage: "empty" }) }
/** an empty board: every scene taken down, and everything remembered about what was shown or is waiting to be drawn forgotten */
export function clearBoard() {
  clearTimeout(rt.settleTimer); clearTimeout(rt.recapTimer)
  rt.active = null; rt.frameCount = 0
  rt.shownSigs = {}; rt.skipped = {}; rt.popTimes = []; rt.recent = []; rt.shownWords = {}; rt.wordsFor = {}
  clearTimeout(rt.liveTimer); rt.liveQueue = []; rt.lastLiveAt = 0
  clearTimeout(rt.pendingTimer); rt.pending = ""; rt.pendingOpen = false; rt.pendingTime = null; rt.carry = ""; rt.heardFirst = {}; rt.heardLast = {}; rt.spokeEnd = 0; rt.heard = {}; rt.doubt = {}; rt.early = {}; rt.pendingEarly = []; rt.liveRecent = []; rt.lastDrawn = null; rt.lastBlank = ""; rt.used = {}
  set({ frames: [], viewing: null, activeN: null, revealAt: Infinity, heroMode: "", recapOpen: false, hearing: "" })
  showEmpty()
  updatePace()
}
/** pictures in the last minute, for the Settings panel */
export function updatePace() {
  const now = Date.now()
  rt.popTimes = rt.popTimes.filter((t) => now - t < 60000)
  set({ paceStat: rt.popTimes.length })
}
/** pictures changed (more arrived, or the teacher picked their own): draw the board's scenes again */
export function refreshFrames() {
  rt.cache = {}; rt.icons = {}
  set((s) => ({ omVersion: s.omVersion + 1 }))
  if (!get().frames.length) return
  finishActive()
  set((s) => ({
    frames: s.frames.map((f) => {
      const sc = f.si >= 0 && rt.loaded && rt.sentences[f.si] ? sceneFor(f.si) : f.scene
      const scene = sc && sc.show ? sc : f.scene
      return { ...f, scene, svg: E.renderScene(scene) }
    }),
  }))
}
/** a scene from the strip, the flow chart or the storyboard, brought back up on the board */
export function viewFrame(n: number) { finishActive(); hideRecap(); renderHero(n, false) }
/** the scene of sentence i (a progress dot), brought back up */
export function viewSentence(i: number) { const rec = get().frames.find((r) => r.si === i); if (rec) { finishActive(); hideRecap(); renderHero(rec.n, false) } }

// ---------- the storyboard ----------
/** every scene so far, at the end of a lesson or a talk: the storyboard, or the slideshow after Just talk */
export function showRecap() {
  if (!get().frames.length) { toast("No scenes yet. Press play first."); return }
  finishActive()
  const talked = get().boardIsTalk && !get().talk
  set({ recapOpen: true, stage: "recap", recap: { title: talked ? "Your slideshow" : "The storyboard", restartLabel: talked ? "Talk again" : "Start over", canSave: talked && get().lastTalk.length > 0 } })
}
export function hideRecap() {
  clearTimeout(rt.recapTimer)
  if (!get().recapOpen) return
  set({ recapOpen: false })
  if (get().frames.length) set({ stage: "hero" })
  else showEmpty()
}
export const toggleRecap = () => (get().recapOpen ? hideRecap() : showRecap())

// ---------- the spoken-word line ----------
let tickSeq = 0
/** a word onto the spoken-word line. hit: it got a picture; misheard: the recogniser wasn't sure of it. The line keeps the
 * last 18 */
export function tick(raw: string, hit?: boolean, misheard?: boolean) {
  set((s) => {
    const t = s.ticker.concat({ t: raw, hit: !!hit, unsure: !!misheard || E.isUnsure(raw, s.extra), id: ++tickSeq })
    return { ticker: t.slice(-18) }
  })
}

// ---------- dots and progress ----------
/** a dot for each sentence: said, being said, and whether it put a scene up */
export function updateDots() {
  const cur = rt.idx < rt.words.length ? rt.wordMap[rt.idx].s : rt.sentences.length
  const started = rt.idx > 0 ? rt.wordMap[rt.idx - 1].s : -1
  const frames = get().frames
  set({
    dots: rt.sentences.map((_, i) => ({
      done: i < cur,
      current: rt.idx > 0 && i === started && !(rt.wordMap[rt.idx - 1] && rt.wordMap[rt.idx - 1].last),
      hasScene: frames.some((r) => r.si === i),
    })),
  })
}
/** the sentence count on the board, and the line that says where playback is */
export function updateProgress() {
  if (!rt.words.length) { set({ count: null, progress: "" }); return }
  const cur = rt.idx > 0 ? rt.wordMap[rt.idx - 1].s + 1 : 1
  const done = rt.idx >= rt.words.length
  const s = rt.idx < rt.words.length ? rt.wordMap[rt.idx].s + 1 : rt.sentences.length
  set({
    count: rt.idx === 0 ? null : { cur, total: rt.sentences.length, done },
    progress: done ? "Finished: " + plural(get().frames.length, "scene", "scenes") + ". Press Start over or pick another lesson."
      : "Sentence " + s + " of " + rt.sentences.length + " · word " + rt.idx + " of " + rt.words.length,
  })
}
