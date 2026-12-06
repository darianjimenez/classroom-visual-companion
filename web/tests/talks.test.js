// Can a student follow Just talk? Seventy-four three-minute lessons, kindergarten to high school (fixtures/talks), are spoken into
// the store the way the microphone delivers them: by the browser's recogniser (no punctuation, a phrase at every pause) and by
// Whisper on the device (punctuated, up to 12 seconds at a time). Each board is then checked the way a student meets it
// (talk-judge.js): the lesson's terms are there to see, every caption is what was said, nothing goes up that was wrong before,
// every scene is a complete thought rather than a piece of a sentence (thoughts.js) bar a handful in all, no time is a scene of
// its own, pictures are joined as the teacher said (no "+" for a link that was said), few come late
// (counted from when their thought was finished being said), none is lost, and the pace is one a class can read.
//
// Just talk runs as it does by default, as a flow chart: every picture goes up as soon as it's ready (the store tests cover one
// picture at a time). The limits only go up. To read a board as a student would: node --import ./tests/ts-hooks.mjs tests/talk-report.mjs [title]
import { test } from "node:test"
import assert from "node:assert/strict"
import { standInBrowser } from "./browser.js"
import { playTalk } from "./live-talk.js"
import { judge } from "./talk-judge.js"
import { TALKS } from "./fixtures/talks/index.js"

standInBrowser(1_700_000_000_000)
const { useApp } = await import("../src/app/store/index.ts")
const talk = await import("../src/app/store/talk.ts")
useApp.getState().actions.init()
for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))

// every lesson: limits a board must keep to
const EACH = { madeUp: 0, wrongPics: 0, unseen: 0, fragments: 1, timeAlone: 0, terms: 0.5, late: 0.2, perMin: 14 }
// all lessons together
// (when this was written, with 74 lessons: 497 and 507 of 554 terms; 2 and 2 scenes not a complete thought in about 2,500
// scenes, from 103 and 74 before that work; no time on its own; pictures with no link where the teacher said one, 313 and
// 297, from 540 and 526 joined by "+"; late 40 and 14; none lost off screen. Before the work the first limits were written
// for, 80% of terms, a fifth of the scenes run-on sentences, and made-up captions.)
const ALL = {
  chrome: { terms: 0.89, scraps: 0.002, unlinked: 0.14, late: 0.02, unseen: 0 },
  whisper: { terms: 0.9, scraps: 0.002, unlinked: 0.125, late: 0.006, unseen: 0 },
}

for (const mode of ["chrome", "whisper"]) {
  test(`Just talk, heard by ${mode === "chrome" ? "the browser" : "Whisper"}: a student can follow every lesson`, (t) => {
    const problems = []
    let scenes = 0, termsSeen = 0, termsAll = 0, scraps = 0, unlinked = 0, late = 0, unseen = 0
    for (const L of TALKS) {
      const r = playTalk({ useApp, talk }, L.text, mode), j = judge(L, r), s = j.stats
      const [seen, of] = s.terms.split("/").map(Number)
      scenes += s.scenes; termsSeen += seen; termsAll += of; scraps += s.fragments; unlinked += s.plus; late += s.late; unseen += s.unseen
      const wrong = []
      if (s.madeUp > EACH.madeUp) wrong.push(s.madeUp + " captions that weren't said")
      if (s.wrongPics > EACH.wrongPics) wrong.push("wrong pictures")
      if (s.unseen > EACH.unseen) wrong.push(s.unseen + " scenes never on screen")
      if (s.fragments > EACH.fragments) wrong.push(s.fragments + " scenes not a complete thought")
      if (s.timeAlone > EACH.timeAlone) wrong.push(s.timeAlone + " times on their own")
      if (seen / of < EACH.terms) wrong.push("terms " + s.terms + " (missing " + s.missing.join(", ") + ")")
      if (s.late > EACH.late * s.scenes) wrong.push(s.late + " of " + s.scenes + " scenes late")
      if (s.perMin > EACH.perMin) wrong.push(s.perMin + " scenes a minute")
      if (wrong.length) {
        const flagged = r.board.filter((f) => j.flags[f.n]).slice(0, 6).map((f) => "    " + JSON.stringify(f.scene.caption || f.scene.words?.say) + ": " + j.flags[f.n].join("; "))
        problems.push(L.title + ": " + wrong.join(", ") + "\n" + flagged.join("\n"))
      }
    }
    const lim = ALL[mode]
    t.diagnostic(`${TALKS.length} lessons, ${scenes} scenes: terms on the board ${termsSeen}/${termsAll}, not a complete thought ${scraps}, no link where one was said ${unlinked}, late ${late}, never on screen ${unseen}`)
    assert.ok(!problems.length, problems.join("\n"))
    assert.ok(termsSeen / termsAll >= lim.terms, "terms on the board: " + termsSeen + "/" + termsAll)
    assert.ok(scraps <= lim.scraps * scenes, "scenes not a complete thought: " + scraps)
    assert.ok(unlinked <= lim.unlinked * scenes, "pictures with no link where the teacher said one: " + unlinked)
    assert.ok(late <= lim.late * scenes, "late scenes: " + late)
    assert.ok(unseen <= lim.unseen, "scenes never on screen: " + unseen)
  })
}
