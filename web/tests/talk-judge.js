// Can a student follow the board? Measures one played lesson (live-talk.js playTalk) the way a student meets it: are the
// lesson's terms there to see (a picture's label, a card's bold word, a diagram), is each scene a complete thought rather than
// a piece of a sentence (thoughts.js), does it go up while it's still being talked about, and is the pace one a student can
// read.
import { SceneEngine as E } from "../src/engine/index.js"
import { sentencesOf, thoughts } from "./thoughts.js"

const stem = (w) => {
  w = E.normalize(w)
  // "melting" is there when "melts" is
  if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3)
  else if (w.length > 4 && /ed$/.test(w)) w = w.slice(0, -2)
  return w.length > 4 && /(ches|shes|xes|zes|sses)$/.test(w) ? w.slice(0, -2) : w.length > 3 && /ies$/.test(w) ? w.slice(0, -3) + "y"
    : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w
}
const SMALL = new Set(["the", "a", "an", "of", "and", "or", "to", "in", "on", "plus", "equals"])
const termWords = (t) => String(t).split(/[\s-]+/).map(stem).filter((w) => w && !SMALL.has(w))

/** what a scene puts in front of a student, as words: picture labels, the action, a card's bold words, a diagram */
export function visible(sc) {
  const out = []
  if (!sc || !sc.show) return out
  const add = (t) => String(t || "").split(/[\s-]+/).forEach((w) => { const s = stem(w); if (s) out.push(s) })
  if (sc.words) {
    (sc.words.main || []).concat(sc.words.words).forEach((t) => { if (t.b) add(t.t) })
    ;(sc.subjects || []).forEach((x) => add(x.label))
  } else if (sc.diagram) {
    add(sc.diagram); (sc.highlight || []).forEach(add); add(sc.caption)
    E.sceneWords(sc).forEach(add)
  } else if (sc.photo) add(sc.photo.name)
  else {
    (sc.subjects || []).concat(sc.objects || [], sc.then ? sc.then.objects : []).forEach((x) => add(x.label))
    add(sc.verb); if (sc.then) add(sc.then.verb)
    ;(sc.bold || []).forEach(add)
  }
  return out
}
// words as said, digits kept ("1765"), for finding a scene's words in what the teacher said
const norm = (t) => String(t).replace(/^[A-Za-z ]+: /, "").replace(/…$/, "").split(/\s+/).map((w) => w.toLowerCase().replace(/[^a-z0-9']/g, "").replace(/'s$/, "").replace(/'/g, "")).filter(Boolean)
/** Pictures joined by "+", or by nothing, while the teacher said how they're connected ("dinosaurs + earth" for "Dinosaurs
 * walk the earth"): the words said between the first two, or "" if that's fair (a list, "plus", nothing said between). */
export function plusSaid(sc) {
  const S = sc.subjects || [], O = sc.objects || [], rel = sc.relation
  if (!sc.show || sc.words || sc.diagram || sc.photo || O.length || S.length < 2) return ""
  if (!(rel == null || rel === "and" || rel === "combine" || rel === "list" && !sc.verb)) return ""
  // where the pictures' names are in the caption (what was said, word for word)
  const ws = String(sc.caption || "").split(/\s+/).map((w) => w.toLowerCase().replace(/[^a-z0-9']/g, ""))
  const where = (x) => { const last = stem(String(x.label || "").split(/[\s&]+/).filter(Boolean).pop() || ""); return ws.findIndex((w) => last && stem(w) === last) }
  const at = S.map(where).filter((i) => i >= 0).sort((a, b) => a - b)
  if (at.length < 2) return ""
  const between = ws.slice(at[0] + 1, at[1]).filter(Boolean)
  return between.some((w) => !/^(and|or|the|a|an|plus|also|some|many|other|its|their|our|your|his|her|my|this|that|these|those)$/.test(w)) ? between.join(" ") : ""
}
/** the text a scene is about: its caption, or what its card says */
const textOf = (sc) => (sc.words ? (sc.words.main || []).concat(sc.words.words).map((x) => x.t).join(" ") : sc.caption) || ""

/** r: playTalk's result. Returns stats for the lesson and, by scene number, what a student would trip over. */
export function judge(L, r) {
  const flags = {}, flag = (f, why) => { (flags[f.n] = flags[f.n] || []).push(why) }
  const seen = new Set()
  let plus = 0, timeAlone = 0, fragments = 0, late = 0, unseen = 0, waits = 0, cards = 0, pics = 0, diagrams = 0, repeats = 0, prev = "", madeUp = 0, wrongPics = 0
  const spoken = " " + r.phrases.map((p) => norm(p.said).join(" ")).join(" ") + " "
  // every word said, with when the phrase it was in was finished
  const stream = r.phrases.flatMap((p) => norm(p.said).map((w) => ({ w, at: p.at })))
  // a complete thought, not a piece of a sentence: every caption and card but a diagram's, and the cards built around a
  // term ("Key word: orbit", "Topic: the water cycle")
  const said = r.board.filter((f) => !f.scene.diagram && textOf(f.scene) && !(f.scene.words && /^(topic|means|example)$/.test(f.scene.words.kind)))
  const whole = new Map(thoughts(sentencesOf(L.text), said.map((f) => textOf(f.scene))).map((why, i) => [said[i], why]))
  r.board.forEach((f) => {
    const sc = f.scene, t = textOf(sc)
    visible(sc).forEach((w) => seen.add(w))
    if (sc.words) cards++; else if (sc.diagram) diagrams++; else pics++
    if (whole.get(f)) { fragments++; flag(f, "not a complete thought (" + whole.get(f) + ")") }
    if (whole.get(f) === "a time on its own") timeAlone++
    const ps = plusSaid(sc)
    if (ps) { plus++; flag(f, "no link where the teacher said “" + ps + "”") }
    // a caption is what was said, word for word: never put together from the pictures' names
    if (!sc.words && !sc.diagram && sc.caption && !spoken.includes(" " + norm(sc.caption).join(" ") + " ")) { madeUp++; flag(f, "caption not said: " + sc.caption) }
    const wrong = E.sceneKeys(sc).filter((k) => (L.not || []).includes(k))
    if (wrong.length) { wrongPics += wrong.length; flag(f, "wrong picture " + wrong.join(", ")) }
    if (f.shownAt == null) { unseen++; flag(f, "never on screen") }
    else {
      // when it was said: when the words it ends on were finished being said (the latest time they were, before it went up),
      // since a scene is a whole thought and goes up once that thought is finished; its pictures go up while it's being
      // said. A scene changed once the rest of its sentence came in counts from then. A diagram's caption is its name, not
      // what was said, so it isn't timed.
      const by = Math.max(f.shownAt, f.changedAt || 0) + 500, ws = norm(t)
      const doneAt = (key) => {
        let at = null
        for (let i = 0; i + key.length <= stream.length; i++) {
          if (key.every((w, k) => stream[i + k].w === w) && stream[i + key.length - 1].at <= by) at = stream[i + key.length - 1].at
        }
        return at
      }
      const end = doneAt(ws.slice(-3)) ?? (r.phrases.some((x) => x.at > by && norm(x.said).join(" ").includes(ws.slice(-3).join(" "))) ? f.shownAt : doneAt(ws.slice(0, 3)))
      const wait = sc.diagram || end == null ? 0 : Math.max(0, f.shownAt - end)
      waits += wait
      if (wait > 6000) { late++; flag(f, "up " + Math.round(wait / 1000) + " s after it was said") }
    }
    const sig = E.sceneKeys(sc).join("|") + (sc.words ? sc.words.say : "")
    if (sig === prev) { repeats++; flag(f, "same as the one before") }
    prev = sig
  })
  const terms = L.terms.map((t) => ({ t, ok: termWords(t).every((w) => seen.has(w)) }))
  const missing = terms.filter((x) => !x.ok).map((x) => x.t)
  const minutes = r.length / 60000
  return {
    flags, missing,
    stats: {
      scenes: r.board.length, perMin: +(r.board.length / minutes).toFixed(1), pics, cards, diagrams,
      terms: terms.length - missing.length + "/" + terms.length, missing, fragments, timeAlone, plus, late, unseen, repeats, madeUp, wrongPics,
      wait: r.board.length ? +(waits / Math.max(1, r.board.length - unseen) / 1000).toFixed(1) : 0,
    },
  }
}
