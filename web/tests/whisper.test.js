// On-device voice: how the microphone's audio is cut into sentences for Whisper, and what's thrown away from what it hears.
import { test } from "node:test"
import assert from "node:assert/strict"
import { cleanText, FRAME, RATE, Resampler, Segmenter } from "../src/app/whisper/segmenter.ts"
import { scriptHint, talkHint } from "../src/app/whisper/hint.ts"
import { repeatBans } from "../src/app/whisper/transcribe.ts"
import { MODELS, modelKey, modelPlan } from "../src/app/whisper/protocol.ts"
import { loadEngine } from "./engine.js"

// a stand-in for a voice: a tone loud enough to count as talking, and a quiet hiss for the room
const ms = (n) => Math.round(RATE * n / 1000)
const talk = (n) => Float32Array.from({ length: ms(n) }, (_, i) => 0.1 * Math.sin(i / 5))
const room = (n) => Float32Array.from({ length: ms(n) }, (_, i) => 0.001 * Math.sin(i * 1.7))
function feed(seg, parts) {
  const ev = []
  for (const p of parts) ev.push(...seg.push(p))
  return ev
}
const finals = (ev) => ev.filter((e) => e.type === "final")

test("a pause ends a sentence, and two sentences make two pieces", () => {
  const ev = feed(new Segmenter(), [room(500), talk(1500), room(1300), talk(2000), room(1300)])
  const f = finals(ev)
  assert.equal(f.length, 2)
  // each piece keeps a little of the quiet before it, so the first sound isn't cut off
  assert.ok(f[0].audio.length > ms(1500) && f[0].audio.length < ms(1500 + 300 + 1300))
  assert.ok(f[1].speechMs >= 1900 && f[1].speechMs <= 2100)
  assert.equal(ev.filter((e) => e.type === "speech").length, 2)
})

test("a click or a cough isn't a sentence", () => {
  assert.equal(finals(feed(new Segmenter(), [room(500), talk(120), room(1300)])).length, 0)
})

test("a short breath inside a sentence doesn't split it", () => {
  assert.equal(finals(feed(new Segmenter(), [room(300), talk(1000), room(400), talk(1000), room(1300)])).length, 1)
  // nor does a pause to think in the middle of one ("we're gonna talk about … the pyramids")
  assert.equal(finals(feed(new Segmenter(), [room(300), talk(1500), room(900), talk(1200), room(1300)])).length, 1)
})

test("a long stretch without a pause is cut, and nothing is lost", () => {
  const ev = feed(new Segmenter(), [room(300), talk(20000)])
  const f = finals(ev)
  assert.equal(f.length, 1)
  assert.ok(f[0].audio.length <= ms(12000))
  // while it goes on, a first guess is asked for more than once a second
  assert.ok(ev.filter((e) => e.type === "interim").length >= 15)
})

test("stopping keeps what was being said", () => {
  const seg = new Segmenter()
  feed(seg, [room(300), talk(1200)])
  const e = seg.flush()
  assert.equal(e?.type, "final")
  assert.equal(seg.flush(), null)
})

test("48 kHz microphones come down to 16 kHz", () => {
  const r = new Resampler(48000)
  let n = 0
  for (let i = 0; i < 10; i++) n += r.push(new Float32Array(4800).fill(0.5)).length
  assert.ok(Math.abs(n - 16000) <= 1)
  assert.ok(Math.abs(new Resampler(44100).push(new Float32Array(44100)).length - 16000) <= 1)
})

test("what Whisper says to silence is dropped; real words are kept", () => {
  assert.equal(cleanText(" Thank you.", 600), "")
  assert.equal(cleanText("[BLANK_AUDIO]", 3000), "")
  assert.equal(cleanText(" (upbeat music) ", 3000), "")
  assert.equal(cleanText(" Thank you.", 4000), "Thank you.")
  assert.equal(cleanText(" Plants need sunlight [inaudible] and water.", 3000), "Plants need sunlight and water.")
})

test("the cutter takes any detector's word for what is speech", () => {
  const seg = new Segmenter(), f = new Float32Array(FRAME)
  const said = (on, n) => Array.from({ length: n }, () => seg.frame(f, on)).flat()
  // even silent frames count as talking if the detector says so (Silero hears quiet voices that loudness misses)
  const ev = [...said(false, 10), ...said(true, 40), ...said(false, 40)]
  assert.equal(ev.filter((e) => e.type === "final").length, 1)
  assert.equal(seg.talking, false)
})

test("the hint is ordinary text: the script around the teacher's place, or what was just said", () => {
  const script = ["One.", "Two.", "A Punnett square.", "Four.", "Five."]
  assert.equal(scriptHint(script, 0), "One. Two.")
  assert.equal(scriptHint(script, 2), "Two. A Punnett square. Four.")
  assert.equal(scriptHint(script, 4), "Four. Five.")
  // words Whisper wasn't sure of stay out, so a mishearing isn't repeated
  assert.equal(talkHint(["Beast visit flowers.", "They drink nectar."], (w) => w === "Beast"), "visit flowers. They drink nectar.")
})

test("a word the recogniser wasn't sure of gets no picture", async () => {
  const { E } = loadEngine()
  const ctx = (doubt) => ({ words: [], subject: null, next: [], doubt })
  const keys = (sc) => E.sceneKeys(sc).join(" ")
  // "Peace visit flowers": a dove for a misheard "bees" is worse than no picture
  assert.match(keys(E.analyze("Peace visit flowers to drink nectar.", {}, ctx([]))), /dove/)
  const unsure = keys(E.analyze("Peace visit flowers to drink nectar.", {}, ctx(["peace"])))
  assert.doesNotMatch(unsure, /dove/)
  assert.match(unsure, /flower/)
  // nor does a phrase with a doubtful word in it
  assert.doesNotMatch(keys(E.analyze("We read about the power plant.", {}, ctx(["plant"]))), /factory/)
})

test("Whisper can't get stuck repeating itself", () => {
  // "he was like, he was like, …": after one full round, the word that would start the run again is barred
  const he = 1, was = 2, like = 3, comma = 4
  assert.deepEqual(repeatBans([9, he, was, like, comma, he, was, like, comma]), [he])
  // words can come back, just not a whole run of five again ("the Egyptians, the Egyptians build them")
  assert.deepEqual(repeatBans([5, 6, 7, 5, 6]), [])
  assert.deepEqual(repeatBans([1, 2, 3]), [])
})

test("each computer listens with the most accurate model it keeps up with, starting small while that one downloads", () => {
  const f16 = { gpu: true, f16: true }, gpu = { gpu: true, f16: false }, cpu = { gpu: false, f16: false }
  const none = { quick: false, ready: [], tooSlow: [] }
  // the first time: tiny listens straight away, and the better model takes over once it has arrived
  assert.deepEqual(modelPlan(f16, none), { start: MODELS.quick, then: MODELS.mostAccurate })
  assert.deepEqual(modelPlan(gpu, none), { start: MODELS.quick, then: MODELS.accurateGpu })
  assert.deepEqual(modelPlan(cpu, none), { start: MODELS.quick, then: MODELS.accurate })
  // after that it's in the browser's cache, so it listens from the start
  assert.deepEqual(modelPlan(f16, { ...none, ready: [modelKey(MODELS.mostAccurate)] }), { start: MODELS.mostAccurate, then: null })
  // a computer that fell behind with small gets base, and one that fell behind with base too keeps to tiny
  const slowSmall = { ...none, ready: [modelKey(MODELS.accurateGpu)], tooSlow: [modelKey(MODELS.mostAccurate)] }
  assert.deepEqual(modelPlan(f16, slowSmall), { start: MODELS.accurateGpu, then: null })
  assert.deepEqual(modelPlan(cpu, { ...none, tooSlow: [modelKey(MODELS.accurate)] }), { start: MODELS.quick, then: null })
  // "Smaller voice download"
  assert.deepEqual(modelPlan(f16, { ...none, quick: true }), { start: MODELS.quick, then: null })
})
