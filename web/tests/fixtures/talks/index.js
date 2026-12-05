// Seventy-three three-minute lessons for Just talk, kindergarten to high school, played by talks.test.js and the report
// (tests/talk-report.mjs). Each has a title, the terms a student must find on the board, and the text as the teacher says it.
// The last eighteen (fresh.js) were written after the engine was tuned on the others, as a check that it holds up on new talk.
import { ELEMENTARY } from "./elementary.js"
import { MIDDLE } from "./middle.js"
import { HIGH } from "./high.js"
import { SPECIALS } from "./specials.js"
import { FRESH } from "./fresh.js"

export const TALKS = [...ELEMENTARY, ...MIDDLE, ...HIGH, ...SPECIALS, ...FRESH]
