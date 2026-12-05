// Prints what the board showed for each spoken lesson, interleaved with what was said, so a person can read it as a student
// would see it. Run in web/:
//   node --import ./tests/ts-hooks.mjs tests/talk-report.mjs [part of a title] [--whisper] [--fresh]
import { standInBrowser } from "./browser.js"
import { describe } from "./engine.js"
import { playTalk } from "./live-talk.js"
import { TALKS as ALL } from "./fixtures/talks/index.js"
import { FRESH } from "./fixtures/talks/fresh.js"
import { judge } from "./talk-judge.js"

standInBrowser(1_700_000_000_000)
const { useApp } = await import("../src/app/store/index.ts")
const talk = await import("../src/app/store/talk.ts")
useApp.getState().actions.init()
for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))

const args = process.argv.slice(2), mode = args.includes("--whisper") ? "whisper" : "chrome"
// --fresh: only the lessons written after the engine was tuned on the rest
const TALKS = args.includes("--fresh") ? FRESH : ALL
const only = args.filter((a) => !a.startsWith("--")).join(" ").toLowerCase()
const clock = (ms) => Math.floor(ms / 60000) + ":" + String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")

for (const L of TALKS) {
  if (only && !L.title.toLowerCase().includes(only)) continue
  const r = playTalk({ useApp, talk }, L.text, mode)
  const j = judge(L, r)
  console.log("\n=== " + L.title + " · " + clock(r.length) + " · " + r.words + " words · " + r.board.length + " scenes")
  const lines = []
  r.phrases.forEach((p) => lines.push({ at: p.at, s: "      " + clock(p.at) + "  “" + p.said + "”" }))
  r.board.forEach((f) => {
    const tag = f.shownAt == null ? " (storyboard only)" : f.changes ? " (changed " + f.changes + "×, first: " + describe(f.first) + ")" : ""
    lines.push({ at: f.at + 1, s: "  ▶ " + clock(f.shownAt ?? f.at) + "  " + describe(f.scene) + tag + (j.flags[f.n] ? "   ⚠ " + j.flags[f.n].join("; ") : "") })
  })
  lines.sort((a, b) => a.at - b.at).forEach((l) => console.log(l.s))
  console.log("  → " + JSON.stringify(j.stats))
}
