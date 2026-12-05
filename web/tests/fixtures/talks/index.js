// Fifty-five three-minute lessons for Just talk, kindergarten to high school, played by talks.test.js and the report
// (tests/talk-report.mjs). Each has a title, the terms a student must find on the board, and the text as the teacher says it.
import { ELEMENTARY } from "./elementary.js"
import { MIDDLE } from "./middle.js"
import { HIGH } from "./high.js"
import { SPECIALS } from "./specials.js"

export const TALKS = [...ELEMENTARY, ...MIDDLE, ...HIGH, ...SPECIALS]
