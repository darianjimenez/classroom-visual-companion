// Can a student follow Just talk? Seventy-three three-minute lessons, kindergarten to high school (fixtures/talks), are spoken into
// the store the way the microphone delivers them: by the browser's recogniser (no punctuation, a phrase at every pause) and by
// Whisper on the device (punctuated, up to 12 seconds at a time). Each board is then checked the way a student meets it
// (talk-judge.js): the lesson's terms are there to see, every caption is what was said, nothing goes up that was wrong before,
// few scenes are scraps of a sentence or come late, none is lost, and the pace is one a class can read.
//
// The limits only go up. To read a board as a student would: node --import ./tests/ts-hooks.mjs tests/talk-report.mjs [title]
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
const EACH = { madeUp: 0, wrongPics: 0, unseen: 0, fragments: 4, terms: 0.5, late: 0.2, perMin: 14 }
// all lessons together
// (when this was written: 491 and 495 of 547 terms; scraps 15 and 17 in about 2,500 scenes; late 101 and 69; none lost off
// screen. Before the work it was written for, 80% of terms, a fifth of the scenes run-on sentences, and made-up captions.)
const ALL = {
  chrome: { terms: 0.89, scraps: 0.008, late: 0.042, unseen: 0 },
  whisper: { terms: 0.89, scraps: 0.008, late: 0.03, unseen: 0 },
}

for (const mode of ["chrome", "whisper"]) {
  test(`Just talk, heard by ${mode === "chrome" ? "the browser" : "Whisper"}: a student can follow every lesson`, (t) => {
    const problems = []
    let scenes = 0, termsSeen = 0, termsAll = 0, scraps = 0, late = 0, unseen = 0
    for (const L of TALKS) {
      const r = playTalk({ useApp, talk }, L.text, mode), j = judge(L, r), s = j.stats
      const [seen, of] = s.terms.split("/").map(Number)
      scenes += s.scenes; termsSeen += seen; termsAll += of; scraps += s.fragments; late += s.late; unseen += s.unseen
      const wrong = []
      if (s.madeUp > EACH.madeUp) wrong.push(s.madeUp + " captions that weren't said")
      if (s.wrongPics > EACH.wrongPics) wrong.push("wrong pictures")
      if (s.unseen > EACH.unseen) wrong.push(s.unseen + " scenes never on screen")
      if (s.fragments > EACH.fragments) wrong.push(s.fragments + " scraps of sentences")
      if (seen / of < EACH.terms) wrong.push("terms " + s.terms + " (missing " + s.missing.join(", ") + ")")
      if (s.late > EACH.late * s.scenes) wrong.push(s.late + " of " + s.scenes + " scenes late")
      if (s.perMin > EACH.perMin) wrong.push(s.perMin + " scenes a minute")
      if (wrong.length) {
        const flagged = r.board.filter((f) => j.flags[f.n]).slice(0, 6).map((f) => "    " + JSON.stringify(f.scene.caption || f.scene.words?.say) + ": " + j.flags[f.n].join("; "))
        problems.push(L.title + ": " + wrong.join(", ") + "\n" + flagged.join("\n"))
      }
    }
    const lim = ALL[mode]
    t.diagnostic(`${TALKS.length} lessons, ${scenes} scenes: terms on the board ${termsSeen}/${termsAll}, scraps ${scraps}, late ${late}, never on screen ${unseen}`)
    assert.ok(!problems.length, problems.join("\n"))
    assert.ok(termsSeen / termsAll >= lim.terms, "terms on the board: " + termsSeen + "/" + termsAll)
    assert.ok(scraps <= lim.scraps * scenes, "scraps of sentences: " + scraps)
    assert.ok(late <= lim.late * scenes, "late scenes: " + late)
    assert.ok(unseen <= lim.unseen, "scenes never on screen: " + unseen)
  })
}
