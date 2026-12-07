// Small helpers the store shares: sentences, plurals, ids, and bringing the board into view.
// "Martin Luther King Jr. led…", "Dr. Lee said…": a title's full stop doesn't end the sentence
const TITLE = /(^|\s)(Mr|Mrs|Ms|Dr|Jr|Sr|St|Mt|Prof|Gen|Capt|Lt|Sgt|Rev|Gov|Sen|Rep|Pres)\.$/
export function splitSentences(text: string): string[] {
  const m = String(text).replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || []
  const out: string[] = []
  m.map((s) => s.trim()).filter(Boolean).forEach((s) => {
    if (out.length && TITLE.test(out[out.length - 1])) out[out.length - 1] += " " + s
    else out.push(s)
  })
  return out
}
/** a short sentence can be its own caption */
export function sentenceCaption(t: string) { return t.split(/\s+/).length <= 16 ? t.replace(/[.!?;:,]+$/, "") : null }
export function plural(n: number, one: string, many: string) { return n + " " + (n === 1 ? one : many) }
/** an id no other picture or history entry has (the browser's own random id where it has one) */
export function randomId() { return typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2) }
function isNarrow() { return window.matchMedia("(max-width: 960px)").matches }
/** on a narrow screen the board is above the lesson list: bring it up, just under the header. A jump, not a glide: the board
 * redrawing for the new lesson cancels a smooth scroll for some lessons, which left the teacher looking at the list */
export function scrollToBoard() { if (isNarrow()) document.getElementById("board")?.scrollIntoView({ block: "start" }) }
