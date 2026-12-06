// A teacher talking into Just talk, as the microphone delivers it: words arrive one at a time as first guesses, a phrase is
// sent whenever the teacher pauses (often mid-sentence, sometimes two sentences at once), and the store draws the board.
// Used by talks.test.js and by the report (talk-report.mjs), which prints each lesson's board for reading.
//
// Two ways of hearing: "chrome" (the browser's recogniser: no punctuation, lower case except names) and "whisper" (on the
// device: punctuated sentences). The speaking is seeded, so a lesson is said the same way every run.
import { mock } from "node:test"
import { splitSentences } from "../src/app/store/text.ts"

/** a seeded random number generator: the same seed, the same talk */
export function seeded(seed) {
  let s = (seed >>> 0) || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}
const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

// Both recognisers write numbers of ten and over as digits ("in 1765", "50 degrees", "2006"), and small ones as words.
const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 }
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }
const isNum = (w) => w in ONES || w in TENS || w === "hundred" || w === "thousand" || w === "million" || w === "oh"
export function digits(words) {
  const out = []
  for (let i = 0; i < words.length;) {
    const bare = (k) => (words[k] || "").toLowerCase().replace(/[^a-z]/g, "")
    let j = i
    while (j < words.length && isNum(bare(j)) && !(j > i && /[,.;:!?]$/.test(words[j - 1])) && !(bare(j) === "oh" && (j === i || !(bare(j - 1) in ONES || bare(j - 1) in TENS)))) j++
    if (j === i) { out.push(words[i++]); continue }
    const run = words.slice(i, j).map((_, k) => bare(i + k)), tail = words[j - 1].replace(/^.*?([^A-Za-z]*)$/, "$1")
    // two numbers from 10 to 99 side by side are a year: "seventeen sixty five", "nineteen fourteen"
    const groups = []
    // "eighteen oh three": a year
    const oh = run.indexOf("oh")
    if (oh === 1 && run.length === 3 && ONES[run[0]] >= 10 && ONES[run[2]] < 10) { out.push(String(ONES[run[0]] * 100 + ONES[run[2]]) + tail); i = j; continue }
    for (const w of run) {
      const last = groups[groups.length - 1]
      if (w in TENS) groups.push(TENS[w])
      else if (w in ONES && last != null && last % 10 === 0 && last >= 20 && last < 100 && ONES[w] < 10) groups[groups.length - 1] += ONES[w]
      else groups.push(w in ONES ? ONES[w] : w)
    }
    let value
    if (groups.length === 2 && groups.every((g) => typeof g === "number" && g >= 10 && g < 100)) value = groups[0] * 100 + groups[1]
    else {
      let total = 0, cur = 0, ok = true
      for (const g of groups) {
        if (g === "hundred") cur = (cur || 1) * 100
        else if (g === "thousand") { total += (cur || 1) * 1000; cur = 0 }
        else if (g === "million") { total += (cur || 1) * 1e6; cur = 0 }
        else if (cur % 100 === 0 || cur < g) cur += g
        else ok = false
      }
      value = ok ? total + cur : null
    }
    // "65 million": a scale word after a number written as digits stays a word
    if (value == null || (run.length === 1 && value < 10) || /^(hundred|thousand|million|billion)$/.test(run[0]) && /^\d/.test(out[out.length - 1] || "")) { out.push(...words.slice(i, j)); i = j; continue }
    out.push(value >= 1e6 && value % 1e6 === 0 ? value / 1e6 + " million" : String(value) + tail)
    i = j
  }
  return out
}

/** the browser's recogniser: no punctuation, and lower case except names and "I" (a word capitalised somewhere mid-sentence) */
export function asChrome(text) {
  const named = new Set()
  for (const s of splitSentences(text)) s.split(/\s+/).slice(1).forEach((w) => { const c = w.replace(/[^A-Za-z']/g, ""); if (/^[A-Z]/.test(c)) named.add(c) })
  return (sentence) => digits(sentence.split(/\s+/).filter(Boolean)).map((w, i) => {
    let c = w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9'%]+$/g, "").replace(/[“”"]/g, "")
    if (i === 0 && !named.has(c) && !/^I('|$)/.test(c) && !/^[A-Z]{2,}$/.test(c)) c = c.toLowerCase()
    return c
  }).filter(Boolean)
}

// Where a teacher pauses mid-sentence: after a comma, or a hesitation after a small word ("we're going to talk about … the
// pyramids"). A sentence ends with a pause most of the time, longer than one inside a sentence; a fast talker runs two
// together.
const HESITATE = new Set(["about", "the", "is", "are", "called", "of", "and", "to", "that", "a", "so", "because", "like"])

/** A lesson as the recogniser hears it: phrases, each a list of words with when each word is said (ms from the start), and
 * when its final version arrives. mode: "chrome" or "whisper" */
export function speak(text, mode = "chrome", seed = hash(text)) {
  const rnd = seeded(seed), shape = mode === "chrome" ? asChrome(text) : (s) => digits(s.split(/\s+/).filter(Boolean))
  const phrases = []
  let t = 1500, cur = []
  const end = (gap) => {
    if (!cur.length) return
    // the recogniser sends the final version a moment after the pause starts
    phrases.push({ words: cur, finalAt: t + (mode === "chrome" ? 500 + rnd() * 400 : 900 + rnd() * 900) })
    cur = []; t += gap
  }
  for (const sentence of splitSentences(text)) {
    const raw = digits(sentence.split(/\s+/).filter(Boolean)), heard = shape(sentence)
    heard.forEach((w, i) => {
      // on the device, a stretch with no pause is cut after 12 seconds (src/app/whisper/segmenter.ts)
      if (mode === "whisper" && cur.length && t - cur[0].at > 12000) end(0)
      cur.push({ w, at: t })
      t += 280 + rnd() * 220 + (/[,;:]$/.test(raw[i] || "") ? 150 : 0)
      const last = i === heard.length - 1
      if (last) return
      const comma = /[,;:—]$/.test(raw[i] || ""), small = HESITATE.has(w.toLowerCase())
      // Whisper cuts only at real silences; the browser's recogniser also at short ones
      // (a pause inside a sentence is shorter than one between sentences)
      if (comma && rnd() < (mode === "chrome" ? 0.3 : 0.12)) end(300 + rnd() * 350)
      else if (small && i >= 2 && rnd() < (mode === "chrome" ? 0.05 : 0.02)) end(700 + rnd() * 900)
    })
    if (rnd() < (mode === "chrome" ? 0.78 : 0.65)) end(650 + rnd() * 800)
    else t += 150
  }
  end(0)
  return phrases
}

/** Plays a lesson into the store's Just talk and records the board: every scene with when it went up, what it showed and
 * whether it was changed later. store: { useApp, talk } (the store must already run in a stand-in browser) */
export function playTalk(store, text, mode = "chrome") {
  const { useApp, talk } = store, S = () => useApp.getState()
  S().actions.enterTalk(); if (S().leaveAsk) S().actions.answerLeave(false)
  const start = Date.now(), phrases = speak(text, mode)
  const events = []
  phrases.forEach((p, key) => {
    // a first guess as each word arrives (whisper: every few words), then the final version
    p.words.forEach((x, i) => { if (mode === "chrome" || i % 3 === 2) events.push({ at: x.at + 150, run: () => talk.voiceInterim(key, p.words.slice(0, i + 1).map((y) => y.w).join(" ")) }) })
    const said = p.words.map((y) => y.w).join(" ")
    events.push({ at: p.finalAt, said, run: () => talk.voicePhrase(said, [], key) })
  })
  events.sort((a, b) => a.at - b.at)
  const frames = new Map(), log = []
  const unsub = useApp.subscribe((s, prev) => {
    const now = Date.now() - start
    if (s.viewing !== prev.viewing && s.viewing != null && frames.has(s.viewing)) { const f = frames.get(s.viewing); if (f.shownAt == null) f.shownAt = now }
    if (s.frames === prev.frames) return
    for (const f of s.frames) {
      const had = frames.get(f.n)
      if (!had) frames.set(f.n, { n: f.n, scene: f.scene, at: now, shownAt: s.viewing === f.n ? now : null, first: f.scene, changes: 0 })
      else if (had.scene !== f.scene) { had.scene = f.scene; had.changes++; had.changedAt = now }
    }
    // a picture taken down again (its sentence turned out to have none)
    for (const [n, f] of frames) if (!s.frames.some((x) => x.n === n) && !f.dropped) f.dropped = now
  })
  for (const e of events) {
    while (Date.now() - start + 100 <= e.at) mock.timers.tick(100)
    if (e.said) log.push({ at: e.at, said: e.said })
    e.run()
  }
  for (let i = 0; i < 150; i++) mock.timers.tick(100)
  const length = Date.now() - start
  S().actions.finishTalk()
  unsub()
  const board = [...frames.values()].filter((f) => !f.dropped)
  S().actions.showLessons()
  return { phrases: log, board, length, words: phrases.reduce((n, p) => n + p.words.length, 0) }
}
