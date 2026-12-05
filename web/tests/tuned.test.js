// Just talk against the hand-tuned lessons: each tuned lesson spoken sentence by sentence, the way live talk reads it (recent
// words, the last subject and scenes, the next sentence), compared with the scenes picked by hand. The rule reader is what
// Just talk has, so this is how close it comes. The floors only go up: a change that makes it worse fails here.
import { test } from "node:test"
import assert from "node:assert/strict"
import { loadEngine, describe, splitSentences } from "./engine.js"

const { E, LESSONS } = loadEngine()
const caption = (t) => (t.split(/\s+/).length <= 16 ? t.replace(/[.!?;:,]+$/, "") : null)
const isPic = (sc) => sc && sc.show && !sc.words
const arrow = (sc) => !!(sc && sc.relation && sc.relation !== "and" && ((sc.objects && sc.objects.length) || sc.relation === "cycle"))
const keys = (sc) => E.sceneKeys(sc).slice().sort().join("+")

// the tuned scene, as the app plays a built-in lesson (scenes.ts)
function tuned(text, item) {
  let sc = item.diagram ? null : E.diagramScene(text)
  if (sc && sc.imageDiagram) sc = null
  if (sc) return sc
  sc = E.sceneFromAI(item, text, {})
  if (sc && sc.show && !item.caption) { const c = caption(text); if (c) sc.caption = c }
  return sc.show ? sc : E.wordScene(text)
}
// what Just talk makes of a lesson spoken one sentence at a time
function spoken(sents) {
  const ctx = { words: [], subject: null, recent: [], diagram: null }
  return sents.map((t, i) => {
    const parts = E.splitSpoken(t), out = []
    parts.forEach((part, k) => {
      const next = parts.slice(k + 1).concat(sents[i + 1] || "").join(" ").split(/\s+/).filter(Boolean).slice(0, 24).map(E.normalize)
      const sc = E.analyze(part, {}, { ...ctx, next })
      ctx.words = ctx.words.concat(part.split(/\s+/).filter(Boolean).map(E.normalize)).slice(-100)
      const shown = sc.show ? sc : E.wordScene(part, { live: true })
      const subj = E.talkSubject(shown, part)
      if (subj !== undefined) ctx.subject = subj
      if (sc.diagram) ctx.diagram = sc
      if (isPic(sc)) ctx.recent = ctx.recent.concat(sc).slice(-4)
      out.push(shown)
    })
    return out.find(isPic) || out[0]
  })
}

test("Just talk comes close to the hand-tuned lessons", (t) => {
  let n = 0, same = 0, arrows = 0, tunedArrows = 0
  for (const L of LESSONS) {
    if (!L.plan || !Object.keys(L.plan).length) continue
    const sents = splitSentences(L.text), live = spoken(sents)
    sents.forEach((s, i) => {
      const item = L.plan[i + 1]
      if (!item) return
      const pre = tuned(s, item), lp = live[i]
      n++
      if (isPic(pre) && isPic(lp) && keys(pre) === keys(lp)) same++
      if (arrow(pre)) { tunedArrows++; if (arrow(lp)) arrows++ }
    })
  }
  t.diagnostic(`same picture ${same}/${n}, an action arrow where the tuned scene has one ${arrows}/${tunedArrows}`)
  // 33/88 and 50/74 before the rule reader learnt from the tuned lessons
  assert.ok(same >= 50, "same picture: " + same + "/" + n)
  assert.ok(arrows >= 53, "arrows: " + arrows + "/" + tunedArrows)
})

test("what the rule reader learnt from the tuned lessons", () => {
  const read = (s, ctx) => describe(E.analyze(s, {}, ctx))
  // what is turned is between the action and "into", next to what turns it
  assert.match(read("Using the sun's energy, the leaf turns water and carbon dioxide into sugar."), /leaf.*water.*carbon dioxide.*turns into→ sugar/)
  // from one place to another is an arrow
  assert.match(read("Many families moved from farms to crowded cities."), /^farms=\S+ moved to→ cities/)
  // "made of" says what it is, it isn't a second change
  assert.deepEqual(E.sceneKeys(E.analyze("Over time, the bones turned into fossils made of stone.", {})), ["i:bone", "i:fossil"])
  // a helper verb gives way to the action
  assert.match(read("A pulley helps you lift a load."), /pulley=\S+ lift→ load/)
  // two things on either side of the action keep their own pictures
  assert.match(read("Congress writes the laws."), /congress=i:columns writes→ laws=i:scroll/)
  // a verb that is also a noun isn't drawn as the noun
  assert.ok(!E.sceneKeys(E.analyze("A vaccine trains the immune system.", {})).includes("i:train"))
  assert.doesNotMatch(read("A scale measures weight."), /ruler/)
  // light from the sun isn't a light bulb
  assert.doesNotMatch(read("A telescope collects light so we can see distant stars."), /bulb/)
  // live: "it" for any action, and "the cycle repeats" goes round what the talk has been about
  const caterpillar = E.analyze("The caterpillar eats leaves.", {}).subjects[0]
  assert.match(read("Then it wraps itself in a chrysalis.", { words: [], subject: caterpillar, next: [] }), /caterpillar.*wraps→ chrysalis/)
  const talk = ["The egg hatches into a hungry caterpillar.", "The caterpillar eats leaves.", "The caterpillar transforms into a butterfly."]
  const recent = talk.map((s) => E.analyze(s, {}))
  assert.match(read("The butterfly lays new eggs, and the cycle repeats.", { words: [], subject: null, next: [], recent }), /caterpillar/)
})
