// Is each scene a complete thought? A student reads a scene on its own, so its words must be a whole sentence, or at least a
// clause that stands alone ("the dinosaurs died out"), never a piece of one ("after getting hit by an asteroid", "a giant
// ball of hot glowing gas", "because thick clouds trap the heat"). Used by talk-judge.js.
//
// The lesson as written says where its sentences are: a scene that is a run of whole sentences (give or take an "okay" or a
// "first" at the start) is fine whatever it says ("Red, orange, yellow…" is a list, but the teacher said it as one). A scene
// that is part of a sentence must stand alone: a subject and its verb, or an instruction, or a question; not an opening
// clause without its main one, not a trailing "because…" or "which…", not a thing without what it does.
import { isVerb } from "../src/engine/speech.js"
import { splitSentences } from "../src/app/store/text.ts"
import { digits } from "./live-talk.js"

const tok = (w) => String(w).toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]/g, "")
const said = (w) => String(w).toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9']/g, "")
// words said before a sentence or after it that a scene may leave off
const LEAD = new Set("okay ok alright all so now well um uh erm hmm oh and but yeah yes anyway basically actually also plus hey right everybody everyone guys class friends first second third fourth fifth next then finally lastly today remember great good nice awesome perfect exactly wow thanks".split(" "))
// …and before a card that says it in its label ("Remember: the farmer" for "And don't forget the farmer!")
const LABELLED = new Set("don't forget remember that you can need to have should".split(" "))
const TAIL = new Set("please okay ok alright guys hmm um uh right everyone everybody class friends too now".split(" "))

const SUB = /^(when|whenever|while|if|because|although|though|unless|whereas|cause|once|so that)$/
const SUB_OR_PREP = /^(after|before|since|until|till)$/
const PREP = /^(in|on|at|during|for|from|with|without|by|into|under|over|through|between|among|around|near|inside|outside|across|along|behind|beyond|toward|towards|of|than|like|about|as|unlike|instead|despite|within|throughout|upon|onto|against|except|besides|below|above|even|kind|sort)$/
const SUBJ = /^(i|we|you|they|he|she|it|there|everyone|everybody|someone|somebody|nobody|anyone|anybody|people|this|that|these|those)$/
const DETS = /^(the|a|an|my|your|our|their|his|her|its|this|that|these|those|some|any|every|each|no|one|two|three|four|five|all|most|many|more)$/
const NONFIN_BEFORE = /^(to|the|a|an|of|getting|get|got|gets|been|being|be|my|your|our|their|his|her|its|some|any|every|each|no|new|in|on|with|for|from|by|into|about|at|very|more|most|let's|lets)$/
const WH = /^(what|why|how|where|when|who|which|whose)$/
const AUX = /^(is|are|was|were|do|does|did|can|could|will|would|should|have|has|had|may|might|must|shall|am|isn't|aren't|don't|doesn't|didn't|can't|won't|wasn't|weren't)$/
const ENDS_MID = /^(the|a|an|and|or|but|my|your|our|their|his|her|its|very|of|to|with|because|than|from|into|is|are|was|were|by|for)$/

/** is word k a verb its sentence has: "they snap", "it loops", "is", "went"; not "to make", "the plant", "getting" */
function finite(ws, k) {
  const w = ws[k], p = ws[k - 1] || ""
  if (!w) return false
  if (AUX.test(w)) return !NONFIN_BEFORE.test(p)
  if (/'(s|re|ll|ve|d|m)$|n't$/.test(w) && !/^(let's|lets)$/.test(w)) return true
  const afterSubject = /^(i|we|you|they|he|she|it|can|could|will|would|should|must|might|may|don't|doesn't|didn't|won't|can't|usually|always|never|often|also|just|really)$/.test(p)
  if (!isVerb(w)) return afterSubject && /^[a-z]{3,}$/.test(w) && !/ly$/.test(w) && !DETS.test(w)
  if (/ing$/.test(w)) return /^(is|are|was|were|am|be|been)$/.test(p) || /'re$|'s$|'m$/.test(p)
  return !NONFIN_BEFORE.test(p)
}

// only a time: "65 million years ago", "in 1770", "during the ice age", "millions of years later" (judged on its own, in any
// scene, since a time alone never says what happened)
const NUM = "(\\d[\\d,]*|a|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|a few|many|several|hundreds|thousands|millions|billions)( (hundred|thousand|million|billion))?( of)?"
const TIME_ALONE = new RegExp("^(" + [
  "(about |around |nearly |almost |over |more than |some |roughly )?" + NUM + " (seconds|minutes|hours|days|weeks|months|years|decades|centuries) (ago|later|earlier)",
  "a long time ago", "long ago", "back then", "at that time",
  "(in|around|by|since|until|about) (the )?(early |late |mid )?\\d{3,4}s?( bc| ad| b c| a d)?",
  "(in|during|after|before|since|throughout) the [a-z ]{0,25}(age|ages|war|revolution|depression|era|period|century|empire|renaissance|times)",
  "(on |in )?(january|february|march|april|may|june|july|august|september|october|november|december)( [a-z0-9]+){0,2}( \\d{3,4})?",
  "\\d{3,4}",
].join("|") + ")$")
export function timeAlone(text) {
  const t = String(text).toLowerCase().replace(/[^a-z0-9, ]/g, "").replace(/,/g, "").replace(/\s+/g, " ").trim()
    .replace(/^(and |so |but |okay |then |now |finally |first |next )+/, "")
  return TIME_ALONE.test(t)
}

/** Why words that are part of a sentence don't stand alone, or "" if they do. raw: as written (commas kept) when known. */
export function notWhole(raw) {
  raw = raw.filter(Boolean)
  let ws = raw.map(said), k = 0, inverted = false
  while (k < ws.length && ((LEAD.has(ws[k]) && ws[k] !== "remember") || ws[k] === "after" && ws[k + 1] === "all" && ++k)) { if (/^(then|next|first|second|third|finally|here|there)$/.test(ws[k])) inverted = true; k++ }
  ws = ws.slice(k); raw = raw.slice(k)
  const n = ws.length
  if (!n) return ""
  // ("what time it is", "how bright the bulbs are" end well)
  if (n > 1 && ENDS_MID.test(ws[n - 1]) && !(/^(is|are|was|were)$/.test(ws[n - 1]) && (SUBJ.test(ws[n - 2]) || ws.slice(-6, -1).some((x) => WH.test(x))))) return "stops mid-sentence"
  // a question: "what makes…", "does anyone know…", "is one half bigger…"
  if (/\?$/.test(raw[n - 1]) || WH.test(ws[0]) && (AUX.test(ws[1] || "") || /'s$/.test(ws[1] || "") || finite(["it", ws[1]], 1)) ||
    AUX.test(ws[0]) && (SUBJ.test(ws[1] || "") || DETS.test(ws[1] || "") || /^[A-Z]/.test(raw[1] || ""))) return ""
  // an instruction: "wiggle your fingers up", "rinse your brush"
  if (/^(your|the|a|an|it|them|this|these|up|down|out)$/.test(ws[1] || "") && /^[a-z]+$/.test(ws[0]) && !/(s|ed|ing|ly)$/.test(ws[0]) && !DETS.test(ws[0]) && !PREP.test(ws[0]) && !SUBJ.test(ws[0]) && !SUB.test(ws[0]) && !WH.test(ws[0]) && n > 2) return ""
  const verbs = []
  for (let i = 0; i < n; i++) if (finite(ws, i)) verbs.push(i)
  const comma = (from) => raw.slice(from, -1).some((t, i) => /[,;:—]$/.test(t) && verbs.some((v) => v > from + i))
  // "if you have a battery…", "after a giant asteroid hit the earth", "because thick clouds trap the heat": no main clause
  if (SUB.test(ws[0]) || SUB_OR_PREP.test(ws[0]) && (SUBJ.test(ws[1] || "") || DETS.test(ws[1] || "") && verbs.length)) {
    return verbs.length >= 2 || comma(1) ? "" : "only a “" + ws[0] + "…” clause"
  }
  if (/^(which|who|whose)$/.test(ws[0]) && finite(ws, 1)) return "only a “" + ws[0] + "…” clause"
  // "that native fish depend on": describes the thing before it
  if (ws[0] === "that" && !AUX.test(ws[1] || "") && !finite(ws, 1) && /^(on|in|of|to|with|for|at|about|from)$/.test(ws[n - 1])) return "only a “that…” clause"
  if (ws[0] === "to" && isVerb(ws[1] || "") && !verbs.some((v) => v > 2)) return "only a “to…” phrase"
  if ((PREP.test(ws[0]) || SUB_OR_PREP.test(ws[0])) && !verbs.length) return "only a “" + ws[0] + "…” phrase"
  if (/ing$/.test(ws[0]) && isVerb(ws[0]) && !verbs.length && n >= 2) return "only an “-ing” phrase"
  // "takes about 165 years", "is the biggest planet", "led the army": what something does, without the something
  if (!inverted && (/^(is|are|was|were|has|does|isn't|wasn't|doesn't)$/.test(ws[0]) && !SUBJ.test(ws[1] || "") ||
    /^[a-z]+(s|ed)$/.test(ws[0]) && !/ss$/.test(ws[0]) && isVerb(ws[0]) && !finite(ws, 1) && !/^(and|or|in|of|like)$/.test(ws[1] || "") &&
    !/^(this|its|us|has|was|is|yes|plus|thus|less|lots|scientists|people|plants|animals|things|ones)$/.test(ws[0]))) return "no subject"
  if (!verbs.length && n >= 2 && !/^(let's|lets|please|don't|never|always)$/.test(ws[0]) && !isVerb(ws[0])) return "no verb"
  return ""
}

/** The lesson's words as the recognisers write them (numbers as digits), each with the sentence it is in. */
export function sentencesOf(text) {
  const words = [], sent = []
  splitSentences(text).forEach((s, i) => digits(s.split(/\s+/).filter(Boolean)).forEach((w) => {
    // "ti-ti" is one word; a dash between words ("—") is a pause
    if (!tok(w)) return
    words.push(w); sent.push(i)
  }))
  return { words, toks: words.map(tok), sent }
}

/** For each scene's text (in board order), why it isn't a complete thought, or "". lesson: sentencesOf(L.text) */
export function thoughts(lesson, texts) {
  const { words, toks, sent } = lesson
  let from = 0
  return texts.map((text) => {
    if (timeAlone(String(text).replace(/…$/, ""))) return "a time on its own"
    const cut = /…$/.test(text)
    const q = String(text).replace(/…$/, "").split(/\s+/).map(tok).filter(Boolean)
    if (!q.length) return ""
    const find = (a) => { for (let i = Math.max(0, a); i + q.length <= toks.length; i++) { let j = 0; while (j < q.length && toks[i + j] === q[j]) j++; if (j === q.length) return i } return -1 }
    let at = find(from - 40)
    if (at < 0) at = find(0)
    // a word said more than once ("the bird sings in the tree" … "Sings!"): the place where it is a sentence of its own
    for (let i = find(Math.max(0, from - 40)); i >= 0; i = find(i + 1)) {
      if (i > from + 400) break
      if ((i === 0 || sent[i - 1] !== sent[i]) && (i + q.length >= toks.length || sent[i + q.length] !== sent[i + q.length - 1])) { at = i; break }
    }
    // not found as said (a card's own words, a number written another way): nothing to go on
    if (at < 0) return ""
    from = at
    const b = at + q.length
    let s = at
    while (s > 0 && sent[s - 1] === sent[at] && (LEAD.has(said(words[s - 1])) || LABELLED.has(said(words[s - 1])))) s--
    let e = b
    while (e < toks.length && sent[e] === sent[b - 1] && TAIL.has(said(words[e]))) e++
    const starts = s === 0 || sent[s - 1] !== sent[at], ends = e >= toks.length || sent[e] !== sent[b - 1]
    if (starts && ends && !cut) return ""
    return notWhole(words.slice(at, b).map((w, i) => i === q.length - 1 && !cut ? w.replace(/[,;:]$/, "") : w))
  })
}
