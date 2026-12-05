// Just talk: no script. Each idea spoken (or typed) becomes a picture, and at the end there is a slideshow.
import { toast } from "sonner"
import { clearBoard, dropFrameScene, fileFrame, finishActive, hideRecap, replaceFrameScene, revealTo, sceneSig, setBoardHeading, shouldSkip, showRecap, startFrame, talkHeading, tick, wordsInstead } from "./board.ts"
import { noteTalkEnd } from "./account.ts"
import { E, get, set } from "./core.ts"
import { pause, resetPlayback } from "./playback.ts"
import { lessonContext } from "./scenes.ts"
import { rt } from "./runtime.ts"
import { canListen } from "./speech.ts"
import { plural, scrollToBoard, splitSentences } from "./text.ts"
import type { Scene } from "./types.ts"
import { startListening, stopListening } from "./voice.ts"

/** the status line under the board in Just talk; miss marks it as a problem */
export const setLive = (msg: string, miss?: boolean) => set({ live: { msg, miss: !!miss } })
const liveHold = () => 1000 * (get().prefs.calm ? Math.max(get().prefs.liveSeconds, 10) : get().prefs.liveSeconds)
function showLiveScene(sc: Scene) {
  finishActive()
  startFrame("v" + ++rt.voiceSeq, sc, -1)
  revealTo(Infinity); finishActive()
  rt.lastLiveAt = Date.now()
  if (get().talk) { set({ boardIsTalk: true }); talkHeading() }
}
// Live pictures each get a few seconds on screen, so students have time to look, and ones that arrive faster wait their
// turn. But the board keeps up with the teacher: once a picture is ready it waits at most about 3 seconds, and a backlog
// (a long stretch without a pause becomes several ideas at once) goes up 2 seconds apart. Without that, a 13-second
// run-on left the last picture 16 seconds behind. The newest few are kept. Calm mode never hurries.
const queuedAt = new WeakMap<Scene, number>()
function pumpLive() {
  clearTimeout(rt.liveTimer)
  const q = rt.liveQueue
  if (!q.length) return
  let showAt = rt.lastLiveAt + liveHold()
  if (!get().prefs.calm) {
    const quick = rt.lastLiveAt + Math.min(2000, liveHold())
    showAt = Math.min(showAt, q.length > 1 ? quick : Math.max(quick, (queuedAt.get(q[0]) ?? Date.now()) + 3000))
  }
  const wait = showAt - Date.now()
  if (wait > 0) { rt.liveTimer = setTimeout(pumpLive, wait); return }
  showLiveScene(q.shift()!)
  pumpLive()
}
// finishing: anything still waiting goes straight into the slideshow
function flushLive() { clearTimeout(rt.liveTimer); while (rt.liveQueue.length) showLiveScene(rt.liveQueue.shift()!) }
function queueScene(sc: Scene) {
  if (!get().talk) set({ heading: { tag: "Live", color: "var(--live)", title: "Listening…" } })
  const q = rt.liveQueue
  q.push(sc); queuedAt.set(sc, Date.now())
  // too many waiting: one goes straight into the storyboard, so nothing said is lost and the screen stays current. The one
  // that shows nothing new (its pictures and key words have all been up) goes first, otherwise the oldest.
  while (q.length > 4) {
    const k = q.findIndex((x) => E.sceneWords(x).every((w) => rt.shownWords[w]))
    fileFrame(q.splice(k >= 0 && k < q.length - 1 ? k : 0, 1)[0])
  }
  if (get().talk) talkHeading()
  pumpLive()
}

// ---------- pictures while the sentence is still being said ----------
// The recogniser's first guesses arrive word by word. As soon as they name something, its picture goes up; when the whole
// sentence is in, that picture is swapped for the sentence's own scene, or taken down if the sentence had none.
function swapScene(old: Scene, sc: Scene, revised?: boolean) {
  const i = rt.liveQueue.indexOf(old)
  if (i >= 0) { rt.liveQueue[i] = sc; queuedAt.set(sc, queuedAt.get(old) ?? Date.now()) }
  else replaceFrameScene(old, sc, revised)
}
function dropEarly(old: Scene) {
  const i = rt.liveQueue.indexOf(old)
  if (i >= 0) rt.liveQueue.splice(i, 1)
  else dropFrameScene(old)
}
// The spoken-word line shows words as they're heard, faint until the sentence is drawn: what is waiting to be drawn, then
// the recogniser's guess at what is being said now.
function showHearing() {
  const guesses = Object.keys(rt.heard).map(Number).sort((a, b) => a - b).map((k) => rt.heard[k])
  const h = [rt.pending, ...guesses].filter(Boolean).join(" ")
  if (h !== get().hearing) set({ hearing: h })
}
/** a first guess at the sentence being said (key: which sentence, as the recogniser numbers them) */
export function voiceInterim(key: number, raw: string, unsure: string[] = []) {
  rt.heard[key] = String(raw).trim(); showHearing()
  holdHalf()
  // the last word may still change ("vol…" becomes "volcano"), and two or three words are too few to go on
  const ws = String(raw).trim().split(/\s+/).filter(Boolean)
  // the next sentence starts as a continuation of this one ("…textiles" + "which means cloth"): wait for it
  if (rt.pending && ws.length >= 2 && E.continues(ws.join(" "))) holdHalf(true)
  finishHalf(key, ws.slice(0, -1))
  if (ws.length < 4) return
  const text = ws.slice(0, -1).join(" ")
  // an earlier sentence is still on its way (being written, or waiting to be drawn): its pictures go up first, so the board
  // keeps the order things were said in
  if (!rt.early[key]?.sc && (rt.pending || Object.keys(rt.heard).some((k) => +k < key))) return
  const e = rt.early[key] || (rt.early[key] = { text: "", sc: null })
  if (e.text === text) return
  e.text = text
  const now = Date.now(), shaky = new Set(unsure.map(E.normalize))
  const doubt = text.split(/\s+/).map(E.normalize).filter((w) => rt.doubt[w] > now || shaky.has(w))
  const sc = E.analyze(text, get().extra, { ...rt.talkCtx, next: [], doubt })
  if (!sc.show || sc.words) return
  if (e.sc) { if (sceneSig(e.sc) !== sceneSig(sc)) { swapScene(e.sc, sc); e.sc = sc } return }
  const q = rt.liveQueue
  if (shouldSkip(sc) || (q.length && sceneSig(q[q.length - 1]) === sceneSig(sc))) return
  e.sc = sc
  queueScene(sc)
}
/** listening stopped or restarted: a sentence that was being said won't be finished, so its picture stays as it is */
export function forgetEarly() { rt.early = {}; rt.heard = {}; rt.used = {}; showHearing() }

// ---------- second thoughts about the last few pictures ----------
// found: what the engine first made of it, which may not be what went up ("the pyramids were built…" right after a pyramid
// becomes its key words instead, so the same picture isn't shown twice)
function remember(text: string, before: typeof rt.talkCtx, next: string[], found: Scene, sc: Scene) {
  rt.liveRecent.push({ text, ...before, after: (next || []).slice(), found: found.show ? sceneSig(found) : "", sc })
  if (rt.liveRecent.length > REVISE) rt.liveRecent.shift()
}
// What a word means often only shows later: "Grab your brush … go to the sink … clean your teeth" is a toothbrush, not a
// paintbrush; "the bat" turns out to be baseball. The last few pictures are read again with everything said since, and one
// that comes out differently from the first reading is changed where it is.
const REVISE = 3
function reviseRecent(words: string[]) {
  for (const r of rt.liveRecent) {
    r.after = r.after.concat(words).slice(0, 40)
    const now = Date.now(), doubt = r.text.split(/\s+/).map(E.normalize).filter((w) => rt.doubt[w] > now)
    const sc = E.analyze(r.text, get().extra, { words: r.words, subject: r.subject, recent: r.recent, diagram: r.diagram, next: r.after, doubt })
    // only a better picture: never one taken away, or turned into words, and only when the reading changed
    if (!sc.show || sc.words || sceneSig(sc) === r.found) continue
    swapScene(r.sc, sc, true)
    r.sc = sc; r.found = sceneSig(sc)
  }
}

// next: the words said just after this phrase. Live talk waits for them, so "it" and "they", and what a word means, can settle.
// early: pictures already up from this phrase while it was being said; the first scene takes the first one's place.
function phraseScene(text: string, next: string[], early: Scene[] = []): "none" | "same" | "words" | "shown" {
  if (get().talk) rt.transcript.push(text)
  const words = text.split(/\s+/).filter(Boolean), now = Date.now()
  const doubt = words.map(E.normalize).filter((w) => rt.doubt[w] > now)
  reviseRecent(words.map(E.normalize))
  const before = { ...rt.talkCtx }
  const found = E.analyze(text, get().extra, { ...before, next: next || [], doubt })
  let sc = found.show ? found : E.wordScene(text, { live: true, lesson: lessonContext() })
  // the lesson's word the pictures don't show is bold in the caption ("That's a PHYSICAL CHANGE when ice melts…")
  if (sc.show && !sc.words) { const bold = E.captionKeys(sc, lessonContext()); if (bold.length) sc = { ...sc, bold } }
  const hl = E.highlightAts(sc)
  words.forEach((w, k) => tick(w, hl[k], doubt.includes(E.normalize(w))))
  rt.talkCtx.words = rt.talkCtx.words.concat(words.map(E.normalize)).slice(-100)
  if (!sc.show) return "none"
  const subject = E.talkSubject(sc, text)
  if (subject !== undefined) rt.talkCtx.subject = subject
  if (sc.diagram) rt.talkCtx.diagram = sc
  if (!sc.words) rt.talkCtx.recent = rt.talkCtx.recent.concat(sc).slice(-4)
  // even with the same pictures, the caption is the whole sentence now
  if (early.length && sceneSig(early[0]) === sceneSig(sc)) {
    swapScene(early.shift()!, sc)
    remember(text, before, next, found, sc)
    return "shown"
  }
  const q = rt.liveQueue
  if (shouldSkip(sc) || (q.length && sceneSig(q[q.length - 1]) === sceneSig(sc))) {
    const w = sc.words ? null : wordsInstead(text, true)
    // the same idea again ("an array is objects in rows and columns" with the array up): the picture guessed while it was
    // being said goes, and nothing new goes up
    if (!w || (q.length && sceneSig(q[q.length - 1]) === sceneSig(w))) { if (early.length) dropEarly(early.shift()!); return "same" }
    sc = w
  }
  if (early.length) {
    // a sentence that turned out to be something else, or words, takes its early picture's place, so the board keeps the
    // order things were said in
    swapScene(early.shift()!, sc)
    remember(text, before, next, found, sc)
    return sc.words ? "words" : "shown"
  }
  queueScene(sc)
  remember(text, before, next, found, sc)
  return sc.words ? "words" : "shown"
}
// One phrase becomes pictures. Long ones are split into ideas; recent words, the last subject and the words that
// follow go along, so "it", "they" and the lesson's topic carry over.
function drawPhrase(raw: string, nextText: string, early: Scene[] = []) {
  const text = String(raw).trim()
  if (!text) { early.forEach(dropEarly); return }
  let made = 0, words = 0, same = 0
  const parts = E.splitSpoken(text)
  parts.forEach((part, k) => {
    const next = parts.slice(k + 1).concat(nextText || "").join(" ").split(/\s+/).filter(Boolean).slice(0, 24).map(E.normalize)
    const r = phraseScene(part, next, early)
    if (r === "shown") made++; else if (r === "words") words++; else if (r === "same") same++
  })
  early.forEach(dropEarly)
  if (!get().talk) return
  const heard = "“" + (text.length > 90 ? text.slice(0, 88) + "…" : text) + "”"
  if (made && words) setLive(heard + " · " + (made + words) + " scenes")
  else if (made) setLive(heard + (made > 1 ? " · " + made + " pictures" : ""))
  else if (words) setLive(heard + " · the key words, with their pictures")
  else if (same) setLive(heard + " · same idea, the picture stays")
  else setLive(heard + " · no picture. Try naming something, like “volcano” or “plant”.", true)
}
// The recogniser sends a phrase whenever the speaker pauses. Each one waits a moment before it is drawn: if the pause split
// one idea ("we're learning about American" … "football"), the two halves are joined; otherwise the next phrase becomes
// context for this one. A picture drawn while it was being said is already up, so the wait doesn't hold the board back.
const LOOKAHEAD_MS = 1200
// A phrase that stops mid-idea ("today we're gonna talk about" … "the pyramids") waits longer for the rest: on-device voice
// only sends the second half once it too has ended, often 2 to 5 seconds later. While the teacher is still talking it keeps
// waiting, up to a limit, so a half sentence is never drawn on its own just because the other half was long.
const HALF_MS = 3000, HALF_MAX_MS = 10000
function holdHalf(more?: boolean) {
  if (!rt.pending || !(more || E.dangling(rt.pending))) return
  const left = rt.pendingAt + HALF_MAX_MS - Date.now()
  if (left <= 0) return
  clearTimeout(rt.pendingTimer)
  rt.pendingTimer = setTimeout(flushPending, Math.min(HALF_MS, left))
}
// A half sentence's other half can be long ("the elephant eats a" … "banana, noun, noun and verb, can you find them…", ten
// seconds without a pause). As soon as the words heard so far finish its idea, it is drawn, and those words are left out
// when their sentence's final version arrives.
function finishHalf(key: number, ws: string[]) {
  if (!rt.pending || !E.dangling(rt.pending) || ws.length < 3 || rt.used[key]) return
  const parts = E.splitSpoken(rt.pending + " " + ws.join(" "))
  if (parts.length < 2) return
  const took = parts[0].split(/\s+/).length - rt.pending.split(/\s+/).length
  if (took <= 0) return
  clearTimeout(rt.pendingTimer)
  const t = parts[0], early = rt.pendingEarly
  rt.pending = ""; rt.pendingEarly = []
  rt.used[key] = ws.slice(0, took)
  drawPhrase(t, parts.slice(1).join(" "), early)
  showHearing()
}
/** a sentence's final version, without the words already drawn with the half sentence before it */
function unused(key: number | undefined, text: string) {
  const used = key != null ? rt.used[key] : null
  if (key != null) delete rt.used[key]
  if (!used) return text
  const ws = text.split(/\s+/), same = used.every((w, k) => E.normalize(w) === E.normalize(ws[k] || ""))
  return same ? ws.slice(used.length).join(" ") : text
}
export function voicePhrase(raw: string, unsure: string[] = [], key?: number) {
  const mine = key != null && rt.early[key] ? rt.early[key].sc : null
  if (key != null) delete rt.early[key]
  let text = unused(key, String(raw).trim()), early = mine ? [mine] : []
  // this sentence's guesses (and any older ones left over) give way to its final version, even an empty one (a cough)
  for (const k of Object.keys(rt.heard)) if (key == null || +k <= key) delete rt.heard[+k]
  if (!text) { early.forEach(dropEarly); showHearing(); return }
  const until = Date.now() + 30000
  unsure.forEach((w) => { const k = E.normalize(w); if (k) rt.doubt[k] = until })
  clearTimeout(rt.pendingTimer)
  if (rt.pending && (E.dangling(rt.pending) || E.continues(text))) { text = rt.pending + " " + text; early = rt.pendingEarly.concat(early) }
  else if (rt.pending) drawPhrase(rt.pending, text, rt.pendingEarly)
  // a long stretch that stops mid-idea ("…the rabbit is the prey and the fox is the" … "predator"): its whole sentences are
  // drawn now, and only the unfinished one waits for the rest
  if (E.dangling(text)) {
    const parts = E.splitSpoken(text)
    if (parts.length > 1) {
      const last = parts.pop()!
      drawPhrase(parts.join(" "), last, early)
      text = last; early = []
    }
  }
  rt.pending = text; rt.pendingEarly = early; rt.pendingAt = Date.now()
  showHearing()
  rt.pendingTimer = setTimeout(flushPending, E.dangling(text) ? HALF_MS : LOOKAHEAD_MS)
}
export function flushPending() {
  clearTimeout(rt.pendingTimer)
  const t = rt.pending, early = rt.pendingEarly
  rt.pending = ""; rt.pendingEarly = []
  if (t) drawPhrase(t, "", early)
  showHearing()
}

export function enterTalk() {
  if (get().talk) { if (canListen && !get().listening) startListening(); return }
  pause(); hideRecap()
  if (get().listening) stopListening()
  rt.loaded = false; rt.transcript = []; rt.talkCtx = { words: [], subject: null, recent: [], diagram: null }
  set({ talk: true, boardIsTalk: true, ticker: [], dots: [], count: null, panel: null })
  clearBoard()
  talkHeading()
  set({ talkBig: canListen ? "Start talking" : "Type to begin" })
  if (canListen) { setLive("Starting the microphone…"); startListening() }
  else setLive("Live voice doesn't work in this browser. You can type sentences below instead.", true)
  scrollToBoard()
}
export function exitTalk(showSlides?: boolean) {
  if (!get().talk) return
  if (get().listening) stopListening()
  flushPending(); flushLive()
  set({ talk: false, lastTalk: rt.transcript.slice() })
  noteTalkEnd(get().frames.length)
  if (!get().frames.length) { set({ boardIsTalk: false }); clearBoard(); setBoardHeading(); return }
  const n = get().frames.length
  set({ heading: { tag: "Your talk", color: "var(--live)", title: plural(n, "scene", "scenes") } })
  if (showSlides) showRecap()
}
export function micToggle() {
  if (get().listening) { stopListening(); return }
  if (get().talk || !get().prefs.follow || !get().script.trim()) enterTalk()
  else if (canListen) startListening()
}
export function talkOrb() {
  if (!canListen) { setLive("Live voice doesn't work in this browser. Type sentences below instead.", true); return }
  micToggle()
}
// typed sentences are complete already, so they're drawn straight away, each with the next one as context
export function sayTyped(raw: string) {
  const t = String(raw).trim(); if (!t || !get().talk) return
  flushPending()
  const ss = splitSentences(t)
  ss.forEach((x, k) => drawPhrase(x, ss[k + 1] || ""))
}
export function sayExample(t: string) { flushPending(); drawPhrase(t, "") }
export function finishTalk() {
  flushPending(); flushLive()
  if (!get().frames.length) { exitTalk(false); toast("No pictures yet, so there's no slideshow."); return }
  exitTalk(true)
}
/** the storyboard's restart button: talk again after a talk, otherwise play the lesson from the start */
export function recapRestart() { if (get().boardIsTalk && !get().talk) enterTalk(); else resetPlayback() }
