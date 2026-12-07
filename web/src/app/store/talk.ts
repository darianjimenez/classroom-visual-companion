// Just talk: no script. Each idea spoken (or typed) becomes a picture, and the pictures so far build into a flow chart under it
// (flow.ts). At the end there is a slideshow.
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
/** a live picture goes up on the board, drawn in full at once (its words have been said already) */
function showLiveScene(sc: Scene) {
  finishActive()
  startFrame("v" + ++rt.voiceSeq, sc, -1)
  revealTo(Infinity); finishActive()
  rt.lastLiveAt = Date.now()
  if (get().talk) { set({ boardIsTalk: true }); talkHeading() }
}
// With the flow chart under the picture, every picture stays in view, so none has to wait for the last to have had its time:
// each goes up the moment it's ready.
const flowing = () => get().prefs.flow
// One picture at a time, live pictures each get a few seconds on screen, so students have time to look, and ones that
// arrive faster wait their turn. But the board keeps up with the teacher: once a picture is ready it waits at most about 3 seconds, and a backlog
// (a long stretch without a pause becomes several ideas at once) goes up 2 seconds apart. Without that, a 13-second
// run-on left the last picture 16 seconds behind. The newest few are kept. Calm mode never hurries.
const queuedAt = new WeakMap<Scene, number>()
/** puts up the next waiting picture when its turn comes, and sets a timer for the one after */
function pumpLive() {
  clearTimeout(rt.liveTimer)
  const q = rt.liveQueue
  if (!q.length) return
  if (flowing()) { while (q.length) showLiveScene(q.shift()!); return }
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
/** a live picture, ready: it waits its turn (pumpLive), or with the flow chart goes up now */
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
/** take a scene down if it's still waiting, or the newest on the board; whether it was */
function dropLatest(old: Scene) {
  const i = rt.liveQueue.indexOf(old)
  if (i >= 0) { rt.liveQueue.splice(i, 1); return true }
  const f = get().frames
  if (!f.length || f[f.length - 1].scene !== old) return false
  dropFrameScene(old)
  return true
}
/** take down a picture put up while its sentence was being said: it had no picture after all */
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
  const heardAt = Date.now()
  if (!(key in rt.heardFirst)) rt.heardFirst[key] = heardAt
  rt.heardLast[key] = heardAt
  // the sentence after a time said on its own has started: the pause before it says where the time goes
  if (rt.pendingTime && key > rt.pendingTime.key) settleTime(rt.heardFirst[key] - rt.pendingTime.end, rt.heard[key])
  holdHalf()
  // the last word may still change ("vol…" becomes "volcano"), and two or three words are too few to go on. With the flow chart
  // two will do: a first guess is changed where it is when the sentence is in, and the chart keeps every picture anyway
  const ws = String(raw).trim().split(/\s+/).filter(Boolean)
  // the next sentence starts as a continuation of this one ("…textiles" + "which means cloth"): wait for it
  const goesOn = ws.length >= 2 && E.continues(ws.join(" "))
  if (rt.pending && goesOn) holdHalf(true)
  finishHalf(key, ws.slice(0, -1))
  const flow = flowing()
  if (ws.length < (flow ? 3 : 4) || goesOn) return
  // (in a flow chart, without the words already drawn with the half sentence before it)
  const text = ws.slice(flow ? rt.used[key]?.length || 0 : 0, -1).join(" ")
  // an earlier sentence is still on its way (being written, or waiting to be drawn): its pictures go up first, so the board
  // keeps the order things were said in
  if (!rt.early[key]?.scs.some(Boolean) && (rt.pending || Object.keys(rt.heard).some((k) => +k < key))) return
  const e = rt.early[key] || (rt.early[key] = { text: "", scs: [] })
  if (!text || e.text === text) return
  e.text = text
  const now = Date.now(), shaky = new Set(unsure.map(E.normalize))
  const doubt = text.split(/\s+/).map(E.normalize).filter((w) => rt.doubt[w] > now || shaky.has(w))
  // one picture for the words so far; a flow chart has one for each whole thought in them, so a long stretch without a pause
  // ("…sheds its skin kind of like taking off a jacket…") puts each up as it's said rather than all at its end
  const parts = flow ? E.splitSpoken(text) : [text], q = rt.liveQueue
  parts.forEach((part, i) => {
    const sc = E.analyze(part, get().extra, { ...rt.talkCtx, next: [], doubt })
    if (!sc.show || sc.words) return
    const had = e.scs[i]
    if (had) { if (sceneSig(had) !== sceneSig(sc)) { swapScene(had, sc); e.scs[i] = sc } return }
    // (never after a picture of something said later)
    if (e.scs.slice(i + 1).some(Boolean) || shouldSkip(sc) || (q.length && sceneSig(q[q.length - 1]) === sceneSig(sc))) return
    e.scs[i] = sc
    queueScene(sc)
  })
}
/** listening stopped or restarted: a sentence that was being said won't be finished, so its picture stays as it is */
export function forgetEarly() { rt.early = {}; rt.heard = {}; rt.used = {}; showHearing() }

// ---------- second thoughts about the last few pictures ----------
// found: what the engine first made of it, which may not be what went up ("the pyramids were built…" right after a pyramid
// becomes its key words instead, so the same picture isn't shown twice)
function remember(text: string, before: typeof rt.talkCtx, next: string[], found: Scene, sc: Scene) {
  const r = { text, ...before, after: (next || []).slice(), found: found.show ? sceneSig(found) : "", sc }
  rt.liveRecent.push(r)
  if (rt.liveRecent.length > REVISE) rt.liveRecent.shift()
  rt.lastDrawn = r; rt.lastDrawnAt = Date.now()
}
// What a word means often only shows later: "Grab your brush … go to the sink … clean your teeth" is a toothbrush, not a
// paintbrush; "the bat" turns out to be baseball. The last few pictures are read again with everything said since, and one
// that comes out differently from the first reading is changed where it is.
const REVISE = 3
/** the last few pictures read again with the words just said; one that comes out differently is changed where it is */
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

/** the caption's bold words: its time ("65 million years ago") and the lesson's word the pictures don't show */
function withBold(sc: Scene) { return [...new Set([...(sc.bold || []), ...E.captionKeys(sc, lessonContext())])] }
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
  if (sc.show && !sc.words) { const bold = withBold(sc); if (bold.length) sc = { ...sc, bold } }
  const hl = E.highlightAts(sc)
  words.forEach((w, k) => tick(w, hl[k], doubt.includes(E.normalize(w))))
  rt.talkCtx.words = rt.talkCtx.words.concat(words.map(E.normalize)).slice(-100)
  rt.lastDrawn = null; rt.lastBlank = ""
  if (!sc.show) { rt.lastBlank = text; rt.lastDrawnAt = Date.now(); return "none" }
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
    if (!w || (q.length && sceneSig(q[q.length - 1]) === sceneSig(w))) { if (early.length) dropEarly(early.shift()!); rt.lastBlank = text; rt.lastDrawnAt = Date.now(); return "same" }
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
// A piece said after a pause that only finishes the sentence before it ("the dinosaurs died out" … "after getting hit by an
// asteroid", "the sun is a star" … "a giant ball of hot glowing gas") goes into that sentence's scene, which changes where
// it is, rather than up on its own as half a thought. Only while that sentence is still the last one drawn, and a moment
// ago. Returns what is left of the phrase to draw, or null if it doesn't finish the last sentence.
const AMEND_MS = 8000
let finishing = false
function amendLast(text: string, leads?: boolean): string | null {
  const r = rt.lastDrawn
  // (the talk is finishing: the last thing said goes into the last scene however long ago that went up)
  if (Date.now() - rt.lastDrawnAt > AMEND_MS && !finishing) return null
  // leads: also an opening clause or time that nothing after it finished ("the dinosaurs died out" … "after getting hit by an
  // asteroid" … "okay, now mammals")
  const need = E.opening(text)
  if (need !== "trails" && need !== "bare" && need !== "time" && !(leads && need === "leads")) return null
  // the sentence before put nothing up ("it has three digits" … "three four and seven"): the two are drawn as one
  if (!r) {
    if (!rt.lastBlank) return null
    const t = rt.lastBlank
    rt.lastBlank = ""
    if (get().talk && rt.transcript[rt.transcript.length - 1] === t) rt.transcript.pop()
    return t + " " + text
  }
  const had = r.text.split(/\s+/).filter(Boolean), said = String(text).split(/\s+/).filter(Boolean), all = had.concat(said)
  // the sentence as it now reads, which may also give words back ("…to another it" + "shows who eats whom": "it shows who
  // eats whom" is a sentence of its own)
  const first = E.splitSpoken(all.join(" "))[0].split(/\s+/).filter(Boolean)
  if (first.length === had.length || first.length > 32 || first.length < 3) return null
  const was = Math.min(had.length, first.length), added = first.slice(had.length), joined = first.join(" "), rest = all.slice(first.length)
  const now = Date.now(), doubt = first.map(E.normalize).filter((w) => rt.doubt[w] > now)
  const found = E.analyze(joined, get().extra, { words: r.words, subject: r.subject, recent: r.recent, diagram: r.diagram, next: rest.slice(0, 24).map(E.normalize), doubt })
  let sc = found.show ? found : E.wordScene(joined, { live: true, lesson: lessonContext() })
  if (!sc.show) {
    // what's left of the last sentence has nothing to show ("here's why this matters" once "if there's a mistake in the DNA"
    // goes with what follows): its scene comes down, if it's still the newest, and the rest is drawn
    if (first.length >= had.length || !dropLatest(r.sc)) return null
    rt.lastDrawn = null
    if (get().talk && rt.transcript.length) rt.transcript[rt.transcript.length - 1] = joined
    return rest.join(" ")
  }
  if (!sc.words) { const bold = withBold(sc); if (bold.length) sc = { ...sc, bold } }
  swapScene(r.sc, sc, true)
  const hl = E.highlightAts(sc)
  added.forEach((w, k) => tick(w, hl[was + k], doubt.includes(E.normalize(w))))
  rt.talkCtx.words = rt.talkCtx.words.concat(added.map(E.normalize)).slice(-100)
  rt.talkCtx.recent = rt.talkCtx.recent.map((x) => (x === r.sc ? sc : x))
  if (get().talk && rt.transcript.length) rt.transcript[rt.transcript.length - 1] = joined
  const subject = E.talkSubject(sc, joined)
  if (subject !== undefined) rt.talkCtx.subject = subject
  r.text = joined; r.sc = sc; r.found = found.show ? sceneSig(found) : ""
  rt.lastDrawnAt = Date.now()
  return rest.join(" ")
}
// One phrase becomes pictures. Long ones are split into ideas; recent words, the last subject and the words that
// follow go along, so "it", "they" and the lesson's topic carry over.
function drawPhrase(raw: string, nextText: string, early: Scene[] = []) {
  const text = String(raw).trim()
  if (!text) { early.forEach(dropEarly); return }
  let made = 0, words = 0, same = 0
  let parts = E.splitSpoken(text)
  // its first idea isn't a whole thought: it finishes the sentence already up
  if (parts.length && /^(trails|bare|leads|time)$/.test(E.incomplete(parts[0]))) {
    const rest = amendLast(parts.join(" "), true)
    if (rest != null) parts = rest ? E.splitSpoken(rest) : []
  }
  // a time with nothing to go with yet never goes up on its own: it goes in front of what's said next
  if (parts.length && E.onlyTime(parts[0])) rt.carry = [rt.carry, parts.shift()].filter(Boolean).join(" ")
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
/** the phrase waiting stops mid-idea, so it waits for the rest */
const waits = () => rt.pendingOpen || E.dangling(rt.pending)
/** the teacher is still talking: the half sentence waiting waits a little longer (up to HALF_MAX_MS in all). more: wait
 * even if it doesn't look unfinished */
function holdHalf(more?: boolean) {
  if (!rt.pending || !(more || waits())) return
  const left = rt.pendingAt + HALF_MAX_MS - Date.now()
  if (left <= 0) return
  clearTimeout(rt.pendingTimer)
  rt.pendingTimer = setTimeout(flushPending, Math.min(HALF_MS, left))
}
// A half sentence's other half can be long ("the elephant eats a" … "banana, noun, noun and verb, can you find them…", ten
// seconds without a pause). As soon as the words heard so far finish its idea, it is drawn, and those words are left out
// when their sentence's final version arrives.
function finishHalf(key: number, ws: string[]) {
  if (!rt.pending || !waits() || ws.length < 3 || rt.used[key]) return
  const parts = E.splitSpoken(rt.pending + " " + ws.join(" "))
  if (parts.length < 2) return
  const took = parts[0].split(/\s+/).length - rt.pending.split(/\s+/).length
  if (took <= 0) return
  clearTimeout(rt.pendingTimer)
  const t = parts[0], early = rt.pendingEarly
  rt.pending = ""; rt.pendingEarly = []; rt.pendingOpen = false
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
/** A finished phrase from the recogniser (key: its number for the sentence; unsure: words it wasn't sure of). It is joined
 * to what came before or after where it is only half a thought, and waits a moment for what comes next before it is drawn
 * (flushPending). */
export function voicePhrase(raw: string, unsure: string[] = [], key?: number) {
  const mine = key != null && rt.early[key] ? rt.early[key].scs.filter((x): x is Scene => !!x) : []
  if (key != null) delete rt.early[key]
  let text = unused(key, String(raw).trim()), early = mine
  // this sentence's guesses (and any older ones left over) give way to its final version, even an empty one (a cough)
  for (const k of Object.keys(rt.heard)) if (key == null || +k <= key) delete rt.heard[+k]
  if (!text) { early.forEach(dropEarly); showHearing(); return }
  const until = Date.now() + 30000
  unsure.forEach((w) => { const k = E.normalize(w); if (k) rt.doubt[k] = until })
  // how long the pause before it was: from when the last sentence ended to when this one was first heard
  const end = (key != null && rt.heardLast[key]) || Date.now(), before = ((key != null && rt.heardFirst[key]) || end) - rt.spokeEnd
  rt.spokeEnd = end
  if (key != null) for (const k of Object.keys(rt.heardFirst)) if (+k < key - 8) { delete rt.heardFirst[+k]; delete rt.heardLast[+k] }
  if (rt.carry) { text = rt.carry + " " + text; rt.carry = "" }
  const time = E.onlyTime(text)
  if (time && sayWhen(text, time, key ?? -1, before, end, early)) return
  clearTimeout(rt.pendingTimer)
  // the phrase before stopped mid-idea, or this one only finishes it ("… | because thick clouds trap the heat", "… | a giant
  // ball of hot glowing gas"): one phrase
  const opens = E.opening(text)
  if (rt.pending && (waits() || E.continues(text) || opens === "trails" || opens === "bare")) { text = rt.pending + " " + text; early = rt.pendingEarly.concat(early) }
  else if (rt.pending) drawPhrase(rt.pending, text, rt.pendingEarly)
  rt.pending = ""
  // the sentence it finishes is already up ("the sun is a star" … "a giant ball of hot glowing gas"): it goes into that scene
  if (!E.dangling(text)) {
    const rest = amendLast(text)
    if (rest != null) {
      text = rest
      if (!text) { early.forEach(dropEarly); showHearing(); return }
    }
  }
  // a long stretch that stops mid-idea ("…the rabbit is the prey and the fox is the" … "predator"): its whole sentences are
  // drawn now, and only the unfinished one waits for the rest
  const open = E.dangling(text)
  if (open) {
    const parts = E.splitSpoken(text)
    if (parts.length > 1) {
      const last = parts.pop()!
      drawPhrase(parts.join(" "), last, early)
      text = last; early = []
    }
  }
  rt.pending = text; rt.pendingEarly = early; rt.pendingAt = Date.now(); rt.pendingOpen = open
  // a flow chart doesn't wait for what's said next to put up a whole thought: its picture goes up now, the same way as a
  // first guess, and is read again with what follows when the wait is over
  if (flowing() && !open && !early.length) showNow(text)
  showHearing()
  rt.pendingTimer = setTimeout(flushPending, open ? HALF_MS : LOOKAHEAD_MS)
}
/** the flow chart puts a whole thought's picture up straight away, as a first guess, while the phrase waits */
function showNow(text: string) {
  const now = Date.now(), doubt = text.split(/\s+/).map(E.normalize).filter((w) => rt.doubt[w] > now)
  const sc = E.analyze(text, get().extra, { ...rt.talkCtx, next: [], doubt })
  if (!sc.show || sc.words || shouldSkip(sc)) return
  rt.pendingEarly = [sc]
  queueScene(sc)
}
// ---------- a time said on its own ----------
// "Dinosaurs walk the earth" … "65 million years ago" … "they were wiped out": the time goes with what happened then, the
// sentence before it or the one after, and never up on its own. A comma or full stop from on-device voice says which; so
// does a sentence that already has a time of its own (one each); otherwise the pauses do: a teacher pauses longer between
// sentences than inside one, so the time goes with the side of the shorter pause. When they're about the same, "how long
// ago" finishes the sentence before and "in 1770" opens the next.
const TIME_WAIT_MS = 1500, TIE_MS = 300
function sayWhen(text: string, time: { kind: string; short: string }, key: number, before: number, end: number, early: Scene[]): boolean {
  // the sentence before stops mid-idea ("dinosaurs walked the"): the usual joining
  if (rt.pending && waits()) return false
  early.forEach(dropEarly)
  if (rt.pending) { clearTimeout(rt.pendingTimer); const t = rt.pending, e = rt.pendingEarly; rt.pending = ""; rt.pendingEarly = []; rt.pendingOpen = false; drawPhrase(t, text, e) }
  const last = rt.lastDrawn, lastTimes = last ? E.timePhrases(last.text) : []
  // the same time again ("65 million years ago. Yes, 65 million years ago!"): already up
  if (lastTimes.some((x) => x.short.toLowerCase() === time.short.toLowerCase())) { showHearing(); return true }
  const mark = /,["')\]]*$/.test(text) ? "ahead" : /[.!?]["')\]]*$/.test(text) ? "back" : ""
  const recent = !!last && Date.now() - rt.lastDrawnAt <= AMEND_MS
  const go = mark || (!recent || lastTimes.length ? "ahead" : "")
  if (go === "back" && timeBack(text)) return true
  holdTime(text, go ? null : { key, before, end, kind: time.kind })
  return true
}
/** the time goes into the scene before it; false if that scene can't take it */
function timeBack(text: string) {
  const rest = amendLast(text)
  if (rest == null || rest) return false
  showHearing()
  return true
}
/** the time waits for the pause after it (t: what settleTime needs), or, where it goes is already known (t null), for what's
 * said next */
function holdTime(text: string, t: typeof rt.pendingTime) {
  clearTimeout(rt.pendingTimer)
  rt.pending = text; rt.pendingEarly = []; rt.pendingAt = Date.now(); rt.pendingOpen = true; rt.pendingTime = t
  showHearing()
  // nothing more said for a moment: it finishes the sentence before
  rt.pendingTimer = setTimeout(t ? () => settleTime(null, "") : flushPending, t ? TIME_WAIT_MS : HALF_MS)
  // the next sentence may have started already
  if (t) { const later = Object.keys(rt.heardFirst).map(Number).filter((k) => k > t.key); if (later.length) { const k = Math.min(...later); settleTime(rt.heardFirst[k] - t.end, rt.heard[k] || "") } }
}
/** the pause after a time said on its own is known (after: how long it was, or null if nothing more was said): it goes
 * with the side of the shorter pause, as sayWhen says */
function settleTime(after: number | null, next: string) {
  const t = rt.pendingTime
  if (!t || !rt.pending) return
  rt.pendingTime = null
  const back = after == null || E.timePhrases(next).length > 0 || t.before < after - TIE_MS ||
    !(after < t.before - TIE_MS) && (t.kind === "ago" || t.kind === "then")
  clearTimeout(rt.pendingTimer)
  if (back && timeBack(rt.pending)) { rt.pending = ""; rt.pendingOpen = false; return }
  // it opens what comes next, and waits for it
  rt.pendingTimer = setTimeout(flushPending, HALF_MS)
}

/** the phrase waiting is drawn now, with nothing after it as context */
export function flushPending() {
  clearTimeout(rt.pendingTimer)
  const t = rt.pending, early = rt.pendingEarly
  rt.pending = ""; rt.pendingEarly = []; rt.pendingOpen = false; rt.pendingTime = null
  if (t) drawPhrase(t, "", early)
  showHearing()
}

/** Just talk: an empty board, and the microphone on (or typing, where the browser can't listen) */
export function enterTalk() {
  if (get().talk) { if (canListen && !get().listening) startListening(); return }
  pause(); hideRecap()
  if (get().listening) stopListening()
  rt.loaded = false; rt.transcript = []; rt.talkCtx = { words: [], subject: null, recent: [], diagram: null }
  set({ home: false, talk: true, boardIsTalk: true, ticker: [], dots: [], count: null, panel: null })
  clearBoard()
  talkHeading()
  set({ talkBig: canListen ? "Start talking" : "Type to begin" })
  if (canListen) { setLive("Starting the microphone…"); startListening() }
  else setLive("Live voice doesn't work in this browser. You can type sentences below instead.", true)
  scrollToBoard()
}
/** Just talk ends: anything still waiting is drawn, and the talk stays on the board. showSlides: show every scene of it */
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
/** the microphone button (M): off if it's on; otherwise reading the script aloud, or Just talk if that's already open,
 * there's no script, or Settings says not to follow along */
export function micToggle() {
  if (get().listening) { stopListening(); return }
  if (get().talk || !get().prefs.follow || !get().script.trim()) enterTalk()
  else if (canListen) startListening()
}
/** the big microphone in Just talk */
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
/** one of the example sentences Just talk offers, drawn as if it was said */
export function sayExample(t: string) { flushPending(); drawPhrase(t, "") }
/** Just talk's Finish button: the last things said go up, and the slideshow of the whole talk opens */
export function finishTalk() {
  // the last thing said goes up, a time into the last scene
  finishing = true
  flushPending()
  if (rt.carry) { const c = rt.carry; rt.carry = ""; if (amendLast(c) == null) rt.carry = "" }
  finishing = false
  flushLive()
  if (!get().frames.length) { exitTalk(false); toast("No pictures yet, so there's no slideshow."); return }
  exitTalk(true)
}
/** the storyboard's restart button: talk again after a talk, otherwise play the lesson from the start */
export function recapRestart() { if (get().boardIsTalk && !get().talk) enterTalk(); else resetPlayback() }
