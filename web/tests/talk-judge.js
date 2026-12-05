// Can a student follow the board? Measures one played lesson (live-talk.js playTalk) the way a student meets it: are the
// lesson's terms there to see (a picture's label, a card's bold word, a diagram), is each scene a whole idea rather than a
// scrap of a sentence, does it go up while it's still being talked about, and is the pace one a student can read.
import { SceneEngine as E } from "../src/engine/index.js"
import { isVerb, leadsIn } from "../src/engine/speech.js"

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
// a card that stops before its idea: "the size of the", "and the" (a sentence may end on "about" or "of": "what we're talking
// about", "an honor she doesn't dream of")
const ENDS_MID = /^(the|a|an|and|or|but|my|your|our|their|his|her|its|very)$/
/** the text a scene is about: its caption, or what its card says */
const textOf = (sc) => (sc.words ? (sc.words.main || []).concat(sc.words.words).map((x) => x.t).join(" ") : sc.caption) || ""

/** r: playTalk's result. Returns stats for the lesson and, by scene number, what a student would trip over. */
export function judge(L, r) {
  const flags = {}, flag = (f, why) => { (flags[f.n] = flags[f.n] || []).push(why) }
  const seen = new Set()
  let fragments = 0, late = 0, unseen = 0, waits = 0, cards = 0, pics = 0, diagrams = 0, repeats = 0, prev = "", madeUp = 0, wrongPics = 0
  const spoken = " " + r.phrases.map((p) => norm(p.said).join(" ")).join(" ") + " "
  r.board.forEach((f) => {
    const sc = f.scene, t = textOf(sc), n = t.split(/\s+/).filter(Boolean).length
    visible(sc).forEach((w) => seen.add(w))
    if (sc.words) cards++; else if (sc.diagram) diagrams++; else pics++
    // …or is only a lead-in to it: "At a divergent boundary", "When people stopped buying"
    if (sc.words && (n < 3 && !sc.words.main && !norm(t).some(isVerb) || ENDS_MID.test(norm(t).pop() || "") ||
      !sc.words.main && sc.words.kind !== "question" && /^(in|on|at|after|before|during|for|from|with|without|inside|under|over|by|between|when|if|once)\b/i.test(t) &&
      leadsIn(t.replace(/[.!?…]+$/, "")))) { fragments++; flag(f, "scrap of a sentence") }
    // a caption is what was said, word for word: never put together from the pictures' names
    if (!sc.words && !sc.diagram && sc.caption && !spoken.includes(" " + norm(sc.caption).join(" ") + " ")) { madeUp++; flag(f, "caption not said: " + sc.caption) }
    const wrong = E.sceneKeys(sc).filter((k) => (L.not || []).includes(k))
    if (wrong.length) { wrongPics += wrong.length; flag(f, "wrong picture " + wrong.join(", ")) }
    if (f.shownAt == null) { unseen++; flag(f, "never on screen") }
    else {
      // when it was said: the last phrase before it went up that holds the start of its text
      const key = norm(t).slice(0, 3).join(" "), p = r.phrases.filter((x) => x.at <= f.shownAt + 500 && norm(x.said).join(" ").includes(key)).pop()
      const wait = p ? Math.max(0, f.shownAt - p.at) : 0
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
      terms: terms.length - missing.length + "/" + terms.length, missing, fragments, late, unseen, repeats, madeUp, wrongPics,
      wait: r.board.length ? +(waits / Math.max(1, r.board.length - unseen) / 1000).toFixed(1) : 0,
    },
  }
}
