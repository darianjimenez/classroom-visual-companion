// The app's store, driven the way a teacher drives it: a lesson stepped and played, a custom script, Just talk, saved lessons,
// word pictures and settings. What the board shows after each step is compared with the saved snapshot, so a change to the
// store's behaviour fails here. Runs in Node with a small stand-in browser and the test runner's clock.
import { test, mock } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { standInBrowser } from "./browser.js"
import { svgHash } from "./engine.js"

standInBrowser(1_700_000_000_000)

const { useApp } = await import("../src/app/store/index.ts")
const talk = await import("../src/app/store/talk.ts")
const { flowUnits } = await import("../src/app/store/flow.ts")
const { termsIn } = await import("../src/app/store/voice.ts")
const a = () => useApp.getState().actions
const S = () => useApp.getState()
let firstIntro
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)) }

// what a teacher would see: the board, its scenes, the progress dots, the spoken-word line, and the status line in Just talk
function board() {
  const s = S()
  return {
    stage: s.stage, heading: s.heading, count: s.count, progress: s.progress, playing: s.playing, talk: s.talk,
    viewing: s.viewing, revealAt: s.revealAt === Infinity ? "all" : s.revealAt, heroMode: s.heroMode,
    frames: s.frames.map((f) => [f.n, f.si, f.done, f.scene.words ? "words: " + f.scene.words.say : f.scene.diagram ? "diagram: " + f.scene.diagram : f.scene.caption, svgHash(f.svg)]),
    dots: s.dots.map((d) => (d.done ? "d" : "-") + (d.current ? "c" : "") + (d.hasScene ? "s" : "")).join(" "),
    ticker: s.ticker.map((w) => w.t + (w.hit ? "*" : "")).join(" "),
    live: s.live, recap: s.recapOpen ? s.recap : null, start: s.start, source: s.source,
  }
}

const FILE = new URL("./snapshots/store.json", import.meta.url)
const UPDATE = process.env.UPDATE_SNAPSHOTS === "1"
const saved = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {}
const next = {}
function check(key, value) {
  next[key] = JSON.parse(JSON.stringify(value))
  if (UPDATE) return
  const was = JSON.stringify(saved[key]), now = JSON.stringify(next[key])
  if (was !== now) assert.fail(key + "\n  saved: " + String(was).slice(0, 400) + "\n  now:   " + now.slice(0, 400))
}

test("opening the app: the first visit's tour, over the first lesson", async () => {
  a().init()
  firstIntro = S().intro
  assert.equal(S().home, false)
  await settle()
  check("open", board())
})

test("a lesson, one sentence at a time, then the storyboard", () => {
  for (let i = 1; i <= 3; i++) { a().nextSentence(); check("step " + i, board()) }
  while (!S().count || !S().count.done) a().nextSentence()
  check("lesson done", board())
  mock.timers.tick(2300)   // the storyboard opens by itself a moment after the end
  check("storyboard", board())
  a().prevScene(); a().prevScene()
  check("looking back", board())
})

test("a lesson played: the pictures build up word by word", () => {
  a().restart()
  a().play()
  mock.timers.tick(Math.ceil(60000 / 130) * 6)
  check("playing, six words in", board())
  mock.timers.tick(Math.ceil(60000 / 130) * 20)
  check("playing, more words", board())
  a().pause()
  check("paused", board())
})

test("a custom script: repeats become words, nothing is skipped", () => {
  a().setScript("Everything around you is made of matter, and matter is made of atoms. An atom has a nucleus with protons and neutrons, surrounded by electrons. " +
    "Isotopes are atoms of the same element with different numbers of neutrons. Valence electrons are the electrons in the outermost shell. " +
    "Metals tend to lose electrons and form positive ions. Nonmetals tend to gain electrons and form negative ions. Great job, that's exactly right. " +
    "A hypothesis is an educated guess about what will happen.")
  while (!S().count || !S().count.done) a().nextSentence()
  check("custom script", board())
  a().setPref("drawMode", "all")
  a().restart()
  while (!S().count || !S().count.done) a().nextSentence()
  check("custom script, every sentence", board())
  a().setPref("drawMode", "new")
})

test("Just talk one picture at a time, typed: pictures, word cards, the slideshow", () => {
  a().setPref("flow", false)
  a().enterTalk()
  check("talk open", board())
  a().sayTyped("Virginia and Massachusetts were two of the first colonies.")
  check("talk 1", board())
  a().sayTyped("A hypothesis is an educated guess about what will happen. The heart has four chambers: two atria and two ventricles.")
  check("talk 2, waiting their turn", board())
  mock.timers.tick(6000)
  check("talk 2, next shown", board())
  a().sayTyped("Great job, that's exactly right.")
  a().sayTyped("Electrons move around the nucleus of an atom.")
  a().sayTyped("Metals tend to lose electrons and form positive ions.")
  a().finishTalk()
  check("talk finished", board())
  check("talk transcript", S().lastTalk)
  a().recapSave()
  check("talk saved as a script", { script: S().script, panel: S().panel })
  a().setPref("flow", true)
})

test("lessons: save, find, delete", () => {
  a().setSaveTitle("Atoms review")
  a().saveLesson()
  check("saved", { mine: S().mine.map((L) => [L.id, L.title, L.subject]), filter: S().filter, lessonId: S().lessonId, heading: S().heading, stored: localStorage.getItem("cvc-my-lessons-v1") })
  a().deleteLesson(S().mine[0])
  check("deleted", { mine: S().mine.length, lessonId: S().lessonId, heading: S().heading })
})

test("word pictures: what a word shows, and changing it", () => {
  const kinds = {}
  for (const w of ["dog", "volcano", "pour", "virginia", "kangaroo", "zzyzx", "bat"]) { a().openWord(w); kinds[w] = S().wordDialog.now }
  check("word dialog", kinds)
  a().setWordPicture("kangaroo", "🦘")
  a().openWord("kangaroo")
  check("own picture", { now: S().wordDialog.now, overridden: S().wordDialog.overridden, extra: S().extra.kangaroo })
  a().removeWord("kangaroo")
  a().resetWords()
  check("words reset", S().extra)
})

test("settings are remembered on this device", () => {
  a().setPref("speed", 170)
  a().setPref("calm", true)
  check("prefs", { prefs: S().prefs, stored: JSON.parse(localStorage.getItem("cvc-prefs-v2")) })
  a().setPref("calm", false)
  a().setPref("speed", 130)
})

test("no microphone in this browser: Just talk says so", () => {
  a().showLessons()
  a().micToggle()
  check("mic without speech recognition", { talk: S().talk, live: S().live, voice: S().voice.status, talkBig: S().talkBig })
  a().talkOrb()
  check("talk orb", S().live)
  a().showLessons()
})

test("Just talk: a picture changes when what's said next shows what a word meant", () => {
  a().enterTalk()
  a().sayTyped("Grab your brush.")
  a().sayTyped("Then go to the sink.")
  const keys = () => S().frames.map((f) => f.scene.objects.concat(f.scene.subjects).map((x) => x.key).join("+"))
  assert.match(keys()[0], /paintbrush/)
  // two sentences on, the teeth make it a toothbrush, in the same place on the board
  a().sayTyped("Clean your teeth.")
  mock.timers.tick(20000)
  assert.match(keys()[0], /🪥/)
  assert.ok(S().frames[0].revised)
  // only the last three are read again: older pictures stay as they were
  for (const t of ["The bat sleeps in the cave.", "A whale swims in the ocean.", "The rocket flies to the moon.", "The farmer feeds the cow."]) a().sayTyped(t)
  a().sayTyped("We hit the ball in the baseball game.")
  mock.timers.tick(60000)
  assert.ok(!keys().some((k) => /⚾/.test(k) && /bat/.test(k)))
  a().finishTalk(); a().showLessons()
})

test("Just talk: half a sentence waits for its other half, and a repeated picture stays as words", () => {
  a().enterTalk()
  // a pause in the middle: on-device voice sends the second half 3 seconds later, while the first is still waiting
  talk.voicePhrase("Okay, um, so today we are gonna talk about", [], 0)
  mock.timers.tick(1500)
  talk.voiceInterim(1, "the pyramids in Egypt")
  mock.timers.tick(1500)
  talk.voicePhrase("the pyramids in Egypt.", [], 1)
  mock.timers.tick(3000)
  assert.equal(S().frames.length, 1)
  assert.match(S().frames[0].scene.caption, /talk about the pyramids in Egypt$/)
  // the same picture again becomes the key words, and reading it again later doesn't bring the picture back
  talk.voicePhrase("So the pyramids were built long ago.", [], 2)
  for (const [k, t] of [[3, "They used ramps and sleds."], [4, "It took many years."]]) { mock.timers.tick(1500); talk.voicePhrase(t, [], k) }
  mock.timers.tick(30000)
  const second = S().frames[1]
  assert.ok(second.scene.words, "the second pyramid sentence is a word card")
  assert.ok(!second.revised)
  a().finishTalk(); a().showLessons()
})

test("Just talk: every scene is a complete thought, even when a pause cuts a sentence in two", () => {
  a().enterTalk()
  const said = () => S().frames.map((f) => f.scene.caption || f.scene.words?.say || "")
  // the sentence goes up, then the rest of it comes after a pause: it goes into that scene rather than up on its own
  talk.voicePhrase("the dinosaurs went extinct", [], 0)
  mock.timers.tick(2500)
  talk.voicePhrase("after getting hit by an asteroid", [], 1)
  mock.timers.tick(6000)
  assert.deepEqual(said().filter((c) => /asteroid/i.test(c)), ["The dinosaurs went extinct after getting hit by an asteroid"], said().join(" | "))
  assert.ok(!said().some((c) => /^after/i.test(c)), said().join(" | "))
  // a thing said after a pause finishes the sentence before it
  talk.voicePhrase("the sun is a star", [], 2)
  mock.timers.tick(2500)
  talk.voicePhrase("a giant ball of hot glowing gas", [], 3)
  mock.timers.tick(6000)
  assert.ok(said().some((c) => /^The sun is a star a giant ball of hot glowing gas$/.test(c)), said().join(" | "))
  a().finishTalk(); a().showLessons()
})

test("Just talk: a time said on its own goes with what happened then, by the pauses around it", () => {
  // each phrase said word by word (first guesses), its final version, then a pause of the given length
  let key = 0
  const say = (text, pause) => {
    const ws = text.split(" "), k = key++
    ws.forEach((_, i) => { mock.timers.tick(350); talk.voiceInterim(k, ws.slice(0, i + 1).join(" ")) })
    mock.timers.tick(600); talk.voicePhrase(text, [], k); mock.timers.tick(pause)
  }
  const board = () => S().frames.map((f) => f.scene.caption || f.scene.words?.say || "")
  // a short pause before it and a long one after: it finishes the sentence before, which gets its time tag
  a().enterTalk()
  say("dinosaurs walk the earth", 300); say("65 million years ago", 1600); say("they were wiped out by an asteroid", 6000)
  mock.timers.tick(10000)
  assert.equal(board()[0], "Dinosaurs walk the earth 65 million years ago", board().join(" | "))
  assert.equal(S().frames[0].scene.when, "65 million years ago")
  a().finishTalk(); a().showLessons()
  // a long pause before it and a short one after: it opens the next
  a().enterTalk()
  say("the factories were small", 1600); say("in 1770", 300); say("british soldiers fired into a crowd", 6000)
  mock.timers.tick(10000)
  assert.ok(board().some((c) => /^In 1770 british soldiers fired into a crowd/.test(c)), board().join(" | "))
  a().finishTalk(); a().showLessons()
  // on-device voice: its comma says the time opens the next sentence
  a().enterTalk()
  say("Dinosaurs walked the earth.", 900); say("65 million years ago,", 900); say("they were wiped out by an asteroid.", 6000)
  mock.timers.tick(10000)
  assert.ok(board().some((c) => /^65 million years ago, they were wiped out/.test(c)), board().join(" | "))
  // never a scene of its own
  assert.ok(!board().some((c) => /^(65 million years ago|in 1770)$/i.test(c.replace(/^[A-Za-z ]+: /, ""))), board().join(" | "))
  a().finishTalk(); a().showLessons()
})

test("the logo goes to the home screen: nothing playing, open or chosen; each way in from there", () => {
  const view = () => ({ home: S().home, talk: S().talk, playing: S().playing, panel: S().panel, recap: S().recapOpen, frames: S().frames.length, lesson: S().lessonId, script: S().script })
  const home = { home: true, talk: false, playing: false, panel: null, recap: false, frames: 0, lesson: null, script: "" }
  // from part way through a lesson, with a panel open
  a().nextSentence(); a().nextSentence(); a().openPanel("settings")
  a().goHome()
  assert.deepEqual(view(), home)
  // Pick a lesson: the list, with nothing on the board until one is chosen
  a().enterApp("lessons")
  assert.deepEqual([S().home, S().lessonId, S().start.hasScript, S().filter], [false, null, false, "All"])
  // from Just talk, with something on the board
  a().enterTalk(); a().sayTyped("Volcanoes erupt when hot magma rises.")
  a().goHome()
  assert.deepEqual(view(), home)
  // Just talk, and the T key's way in
  a().enterApp("talk"); assert.deepEqual([S().home, S().talk], [false, true])
  a().goHome()
  // Write your own: a blank script in the Lesson panel
  a().enterApp("write"); assert.deepEqual([S().home, S().panel, S().script], [false, "script", ""])
  a().goHome()
  // Welcome to Plato: playing straight away, and not kept in My lessons once watched
  const mine = S().mine.length
  a().enterApp("welcome"); mock.timers.tick(Math.ceil(60000 / 130) * 12)
  assert.deepEqual([S().home, S().lessonId, S().playing, S().frames.length > 0], [false, "welcome", true, true])
  a().goHome(); assert.equal(S().mine.length, mine)
  // the header's Lessons tab, and a lesson chosen from the home screen's own list
  a().showLessons(); assert.equal(S().home, false)
  a().goHome(); a().selectLesson(a().allLessons()[0]); assert.deepEqual([S().home, S().lessonId], [false, a().allLessons()[0].id])
})

test("leaving a lesson keeps the work: a played premade lesson is copied to My lessons, a lesson only looked at is not", () => {
  if (S().talk) a().exitTalk(false)
  const first = a().allLessons()[0], before = S().mine.length
  // only looked at
  a().selectLesson(first); a().newLesson()
  assert.equal(S().mine.length, before)
  // played: a copy, once, and the original is untouched
  a().selectLesson(first); a().nextSentence(); a().enterTalk()
  assert.equal(S().mine.length, before + 1); assert.equal(S().mine[0].title, first.title)
  assert.equal(a().allLessons()[0].text, first.text)
  a().exitTalk(false); a().selectLesson(first); a().nextSentence(); a().enterTalk()
  assert.equal(S().mine.length, before + 1)
  // writing that was never saved
  a().exitTalk(false); a().newLesson(); a().setScript("Frogs start as tadpoles. They grow legs."); a().selectLesson(first)
  assert.equal(S().mine.length, before + 2); assert.ok(S().mine[0].text.startsWith("Frogs start"))
  // a lesson of the teacher's own, changed, is saved over itself
  a().selectLesson(S().mine[0]); a().setScript("Frogs start as tadpoles. They grow legs and lungs."); a().selectLesson(first)
  assert.equal(S().mine.length, before + 2); assert.ok(S().mine[0].text.endsWith("lungs."))
})

test("Just talk: words show as they're heard, before the sentence is drawn", () => {
  a().enterTalk()
  talk.voiceInterim(0, "The sun heats")
  assert.equal(S().hearing, "The sun heats")
  // a fast first-guess model can start on the next sentence before this one's final version arrives
  talk.voiceInterim(1, "A rocket")
  assert.equal(S().hearing, "The sun heats A rocket")
  talk.voicePhrase("The sun heats the ocean.", [], 0)
  assert.equal(S().hearing, "The sun heats the ocean. A rocket")
  // drawn: its words move to the line for good, with their pictures marked
  mock.timers.tick(1500)
  assert.equal(S().hearing, "A rocket")
  assert.match(S().ticker.map((w) => w.t).join(" "), /The sun heats the ocean\.$/)
  // an empty final (a cough) takes its guess away
  talk.voicePhrase("", [], 1)
  assert.equal(S().hearing, "")
  a().finishTalk(); a().showLessons()
})

test("Just talk: an early picture is replaced by its own sentence, even when the next sentence has started", () => {
  a().enterTalk()
  talk.voiceInterim(0, "A volcano erupts with hot lava")
  mock.timers.tick(500)
  assert.equal(S().frames.length, 1)
  // the next sentence's first guess comes before this one is finished
  talk.voiceInterim(1, "The rocket flies to")
  talk.voicePhrase("A volcano erupts with hot lava and ash.", [], 0)
  mock.timers.tick(20000)
  const captions = S().frames.map((f) => f.scene.caption)
  assert.equal(captions.filter((c) => /volcano/i.test(c)).length, 1, captions.join(" | "))
  a().finishTalk(); a().showLessons()
})

test("Just talk: pictures keep the order things were said in", () => {
  a().enterTalk()
  // a fast talker: a long stretch is still being written when the next sentence's first guess comes in
  talk.voiceInterim(0, "The sun heats the ocean and")
  talk.voiceInterim(1, "Then the rain flows into rivers")
  talk.voicePhrase("The sun heats the ocean and the water evaporates. The vapor rises and cools and forms clouds.", [], 0)
  talk.voiceInterim(1, "Then the rain flows into rivers and back")
  mock.timers.tick(40000)
  const caps = S().frames.map((f) => f.scene.caption || "")
  const at = (re) => caps.findIndex((c) => re.test(c))
  assert.ok(at(/sun heats/i) >= 0 && at(/vapor rises/i) > at(/sun heats/i), caps.join(" | "))
  assert.ok(at(/rain/i) < 0 || at(/rain/i) > at(/vapor rises/i), caps.join(" | "))
  a().finishTalk(); a().showLessons()
})

test("Just talk one picture at a time: the board keeps up when several ideas come at once", () => {
  a().setPref("flow", false)
  a().enterTalk()
  a().sayTyped("A volcano erupts. The rocket flies to the moon. A whale swims in the ocean. The farmer feeds the cow. Bees visit flowers.")
  // a backlog goes up 2 seconds apart, not a full hold each, and nothing is left out (the clock steps a second at a time:
  // in one big step the test clock would already read the end when the first timer fires)
  for (let i = 0; i < 9; i++) mock.timers.tick(1000)
  assert.deepEqual(S().frames.map((f) => f.scene.caption), ["A volcano erupts", "The rocket flies to the moon", "A whale swims in the ocean", "The farmer feeds the cow", "Bees visit flowers"])
  // and a single picture kept waiting goes up within about 3 seconds of being ready
  a().sayTyped("The knight holds a shield.")
  for (let i = 0; i < 31; i++) mock.timers.tick(100)
  assert.equal(S().frames.length, 6)
  a().finishTalk(); a().showLessons()
  a().setPref("flow", true)
})

test("the teacher's own pictures: the storyboard made before class, saved, opened again and taught", async () => {
  const visuals = await import("../src/app/store/visuals.ts")
  a().setScript("")
  a().newLesson()
  a().setScript("Today we will learn about volcanoes. Deep underground, hot magma rises. The volcano erupts. Lava cools into rock.")
  const volcano = await visuals.addVisual(new Blob(["v"], { type: "image/webp" }), 800, 500, "volcano")
  const magma = await visuals.addVisual(new Blob(["m"], { type: "image/webp" }), 800, 500, "magma")
  const images = () => a().storyboard().rows.map((r) => r.image)
  assert.deepEqual(images(), [volcano, magma, null, null], "each where it's first named")
  assert.equal(S().source.kind, "own")

  // looked over: the volcano goes on the eruption instead, and the last sentence is just its words
  a().chooseScene(3, { image: volcano })
  a().chooseScene(4, "words")
  assert.deepEqual(images(), [null, magma, volcano, null])
  const last = a().storyboard().rows[3]
  assert.ok(last.svg && !last.svg.includes("<image"), "a word card")
  assert.ok(last.card.text.startsWith("Lava"), "whose words the teacher can edit")
  a().chooseScene(4, { card: { text: "Lava cools into new rock", bold: ["rock"] } })
  assert.deepEqual(a().storyboard().rows[3].card, { text: "Lava cools into new rock", bold: ["rock"] })
  a().chooseScene(4, "words")
  // an edit to the script: the choices stay with their sentences
  a().setScript("Hello class. " + S().script)
  assert.deepEqual(S().chosen, { 4: { image: volcano }, 5: "words" })

  a().setSaveTitle("Volcanoes")
  a().saveLesson()
  const L = S().mine[0], count = S().mine.length
  assert.deepEqual(L.visuals.map((x) => x.name), ["volcano", "magma"])
  assert.deepEqual([L.plan[3], L.plan[4], L.plan[5]], [{ image: magma }, { image: volcano, chosen: true }, { show: false, chosen: true }])

  // another lesson, then back: the same storyboard
  a().selectLesson(a().allLessons()[0])
  assert.deepEqual([S().visuals, S().chosen], [[], {}])
  a().selectLesson(L)
  assert.deepEqual(images(), [null, null, magma, volcano, null])

  // taught: the teacher's pictures go up on their sentences, as the files they added
  for (let i = 0; i < 5; i++) a().nextSentence()
  await settle()
  const photos = S().frames.filter((f) => f.scene.photo)
  assert.deepEqual(photos.map((f) => [f.si, f.scene.photo.name]), [[2, "magma"], [3, "volcano"]])
  assert.ok(photos.every((f) => /<image href="blob:/.test(f.svg)))
  assert.ok(S().frames.at(-1).scene.words, "and the last sentence's words")

  // changed and saved over, then deleted
  a().removeVisual(magma)
  a().saveLesson(true)
  assert.equal(S().mine.length, count)
  assert.deepEqual(S().mine[0].visuals.map((x) => x.name), ["volcano"])
  a().deleteLesson(S().mine[0])
})

// (these come after the snapshot's steps, so they don't change what the steps before them start from)
/** the flow chart as a teacher reads it: each box's words, and what leads into it */
const chart = () => flowUnits(S().frames).map((u) => (u.join ? (u.join.kind === "next" ? "⇢ " : u.join.kind === "plus" ? "+ " : "—" + u.join.label + "→ ") : "") +
  (u.box.kind === "card" ? "[card]" : u.box.items.map((x) => x.label + (x.gone ? " (" + x.gone + ")" : "")).join(" & ")) + (u.when ? " @" + u.when : ""))

test("Just talk with its flow chart: every idea goes up at once, and the chart under it links each to the ones before", () => {
  assert.equal(S().prefs.flow, true, "the flow chart is the default")
  a().enterTalk()
  a().sayTyped("The sun heats the ocean. The water evaporates and becomes water vapor. The vapor rises into the sky and forms clouds. When the clouds get heavy it rains. The rain flows into rivers and back to the ocean.")
  // none waits for the one before to have had its time on screen: the newest is the one on the board
  assert.equal(S().frames.length, 5)
  assert.equal(S().viewing, S().frames[4].n)
  // a sentence that starts with what the last one ended on carries on from that picture rather than drawing it again
  assert.deepEqual(chart(), ["sun", "—heats→ ocean", "⇢ water", "—evaporates→ vapor", "—rises→ sky", "⇢ rains", "—flows→ rivers & ocean"])
  a().sayTyped("The dinosaurs died out 65 million years ago. A whale is a mammal. A caterpillar eats leaves and turns into a butterfly.")
  assert.deepEqual(chart().slice(7), ["⇢ dinosaurs (died out) @65 million years ago", "⇢ whale", "—is→ mammal", "⇢ caterpillar", "—eats→ leaves", "—turns into→ butterfly"])
  // finishing still ends on the slideshow, which can be saved
  a().finishTalk()
  assert.equal(S().recapOpen, true)
  assert.equal(S().recap.canSave, true)
  a().showLessons()
})

test("Just talk with its flow chart, spoken: a picture from the first words, and one for each idea of a long stretch", () => {
  a().enterTalk()
  // two words are enough for a first guess (the third may still change)
  talk.voiceInterim(0, "The volcano erupts")
  assert.deepEqual(chart(), ["volcano"])
  talk.voiceInterim(0, "The volcano erupts with hot lava and")
  // a long stretch without a pause: each whole thought in it goes up as it's said, in order
  talk.voiceInterim(0, "The volcano erupts with hot lava and ash the rocket flies to the moon and")
  assert.equal(S().frames.length, 2, chart().join(" | "))
  assert.match(S().frames[1].scene.caption, /rocket/i)
  // the final version takes the early pictures' places, in order, and adds nothing twice
  talk.voicePhrase("The volcano erupts with hot lava and ash. The rocket flies to the moon.", [], 0)
  mock.timers.tick(5000)
  assert.deepEqual(S().frames.map((f) => f.scene.caption), ["The volcano erupts with hot lava and ash", "The rocket flies to the moon"])
  // a sentence heard whole, with no first guess, goes up as soon as it's in rather than after the wait for what follows
  talk.voicePhrase("Bees visit flowers.", [], 1)
  assert.equal(S().frames.length, 3)
  mock.timers.tick(5000)
  assert.equal(S().frames.length, 3)
  a().finishTalk(); a().showLessons()
})

test("Just talk: a piece that only finishes the sentence before goes into its scene, never a key idea of its own", () => {
  a().enterTalk()
  talk.voicePhrase("The bread is shipped on trucks", [], 0)
  mock.timers.tick(800)
  talk.voicePhrase("to be stored in supermarkets", [], 1)
  mock.timers.tick(5000)
  assert.deepEqual(S().frames.map((f) => f.scene.caption || f.scene.words?.say), ["The bread is shipped on trucks to be stored in supermarkets"])
  a().finishTalk(); a().showLessons()
})

test("snapshot file", { skip: !UPDATE && "only written with UPDATE_SNAPSHOTS=1" }, () => {
  writeFileSync(FILE, JSON.stringify(next, null, 1) + "\n")
})

test("the intro tour: it opens on every visit until it is finished or skipped", () => {
  // a first visit: the tour was on its first step when the app opened, over the first lesson (it points at its parts)
  assert.equal(firstIntro, 0)
  a().setIntro(3); assert.equal(S().intro, 3)
  a().setIntro(-1); assert.equal(S().intro, 0)
  // not done yet: nothing remembered
  assert.equal(localStorage.getItem("cvc-intro-done-v1"), null)
  assert.equal(S().introDone, false)
  // (its last step's button, or "Skip tour" at any step)
  a().finishIntro()
  assert.deepEqual([S().intro, S().introDone], [null, true])
  assert.ok(localStorage.getItem("cvc-intro-done-v1"))
  // done the first time: on to the home screen, with nothing chosen
  assert.deepEqual([S().home, S().lessonId], [true, null])
  // taken again from the home screen: a lesson goes up as the example, and the end goes back home
  a().startIntro()
  assert.deepEqual([S().intro, S().home, !!S().lessonId], [0, false, true])
  a().finishIntro()
  assert.deepEqual([S().home, S().lessonId], [true, null])
  // the guide's "Take the tour" from Just talk, with the guide open: the end stays on the lessons
  a().enterTalk(); a().openGuide(); a().startIntro()
  assert.deepEqual([S().intro, S().talk, S().guideOpen], [0, false, false])
  a().finishIntro()
  assert.equal(S().home, false)
})

test("Chrome is told to expect a lesson's names and terms, not its everyday words", () => {
  assert.deepEqual(termsIn(["Gregor Mendel crossed pea plants.", "He drew a Punnett square to show inheritance."]),
    ["Gregor Mendel", "Punnett", "inheritance"])
  // what Chrome writes in Just talk: lower case, with capitals only on names
  assert.deepEqual(termsIn(["so photosynthesis happens in the leaves", "the Nile flooded every year", "The Romans built roads"]), ["photosynthesis", "Nile", "Romans"])
})
