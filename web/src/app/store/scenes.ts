// Which scene each sentence gets. In order: the teacher's own pictures and choices (the storyboard made before class), then
// Claude's plan, then a tuned lesson's own scenes, and otherwise the built-in reader.
import { visualURL } from "../visuals/files.ts"
import { placeVisuals, type Choice, type Placement } from "../visuals/storyboard.ts"
import { E, LESSONS, get, set } from "./core.ts"
import { rt } from "./runtime.ts"
import { sentenceCaption, splitSentences } from "./text.ts"
import type { LessonContext } from "../../engine/index.js"
import type { AppData, Lesson, PlanItem, Scene, Visual } from "./types.ts"

/** is Claude's plan for this script (trimmed), and in use? */
const aiActive = (txt: string) => !!(get().ai.useAi && rt.aiPlan && rt.aiPlan.script === txt)
export const allLessons = (): Lesson[] => LESSONS.concat(get().mine)
export function curLesson(): Lesson | null { const s = get(); return allLessons().find((L) => L.id === s.lessonId) || null }
/** does this script (trimmed) belong to a lesson with scenes of its own? */
const curatedActive = (txt: string) => { const L = curLesson(); return !!(L && L.plan && L.text.trim() === txt) }

// Where the teacher's pictures go in the script on screen, and what they chose: worked out again only when one of those
// changes (visuals/storyboard.ts does the placing).
let placed: { script: string; visuals: Visual[]; chosen: Record<number, Choice>; result: Placement } | null = null
export function placement(): Placement {
  const { script, visuals, chosen } = get()
  if (!placed || placed.script !== script || placed.visuals !== visuals || placed.chosen !== chosen)
    placed = { script, visuals, chosen, result: placeVisuals(splitSentences(script), visuals, chosen) }
  return placed.result
}

// What the lesson on screen, or in Just talk the talk so far, says about its words: the terms it defines, its title, the words
// it keeps coming back to. Word cards use it to bold the right words. Worked out again only when the script or talk changes.
let context: { key: string; ctx: LessonContext } | null = null
export function lessonContext(): LessonContext {
  const s = get(), L = curLesson()
  const title = L && L.text.trim() === s.script.trim() ? L.title : s.saveTitle
  const key = s.talk ? "talk:" + rt.transcript.length : s.script + "\n" + title
  if (!context || context.key !== key)
    context = { key, ctx: s.talk ? E.lessonContext(rt.transcript.slice(-80)) : E.lessonContext(splitSentences(s.script), title) }
  return context.ctx
}

/** the plan item sentence n (from 1) of a script gets, and where it comes from. txt: the script, trimmed */
export function itemFor(n: number, txt: string): { mode: "own" | "ai" | "cur" | "rule"; item: PlanItem | null } {
  const own = txt === get().script.trim() ? placement().plan[n] : undefined
  if (own) return { mode: "own", item: own }
  if (aiActive(txt)) return { mode: "ai", item: rt.aiPlan?.scenes[n - 1] ?? null }
  if (curatedActive(txt)) return { mode: "cur", item: curLesson()?.plan?.[n] ?? null }
  return { mode: "rule", item: null }
}

/** a sentence's scene, from a plan item if it has one: the teacher's own (one of their pictures, or their choice of Plato's
 * picture or just the words), Claude's, or a tuned lesson's. visuals: the pictures the item may name */
export function sceneForText(text: string, planItem?: PlanItem | null, visuals: Visual[] = get().visuals): Scene {
  if (planItem?.image) {
    const id = planItem.image, v = visuals.find((x) => x.id === id)
    if (v) return E.photoScene(text, { id: v.id, name: v.name, href: visualURL(v.id) })
    planItem = null
  }
  if (planItem?.card) return E.wordScene(text, { card: planItem.card })
  if (planItem?.chosen) return planItem.show === false ? E.wordScene(text, { lesson: lessonContext() }) : sceneForText(text, null, visuals)
  // a sentence that names a whole topic gets its labelled diagram, even in tuned lessons
  let sc = planItem && planItem.diagram ? null : E.diagramScene(text)
  // a tuned lesson keeps its own pictures: only the drawn diagrams step in there, not the detailed ones from Wikimedia Commons
  if (sc && sc.imageDiagram && planItem) sc = null
  if (sc) return sc
  if (planItem) {
    sc = E.sceneFromAI(planItem, text, get().extra)
    if (sc && sc.show && !planItem.caption) { const c = sentenceCaption(text); if (c) sc.caption = c }
  }
  sc = sc || E.analyze(text, get().extra)
  // nothing to picture: the key point goes up in words instead, so no sentence leaves a gap in the storyboard
  return sc.show ? sc : E.wordScene(text, { lesson: lessonContext() })
}
/** the scene for sentence si of the loaded script, worked out once per picture source */
export function sceneFor(si: number): Scene {
  if (rt.wordsFor[si]) return rt.wordsFor[si]
  const { mode, item } = itemFor(si + 1, rt.scriptText)
  const key = si + ":" + mode
  if (!(key in rt.cache)) rt.cache[key] = sceneForText(rt.sentences[si].text, item)
  return rt.cache[key]
}
/** the first few drawings in a lesson, for its card in the list */
export function lessonIcons(L: Lesson): string[] {
  if (rt.icons[L.id]) return rt.icons[L.id]
  const seen: Record<string, number> = {}, out: string[] = []
  splitSentences(L.text).forEach((s, i) => {
    if (out.length >= 3) return
    const sc = sceneForText(s, L.plan ? L.plan[i + 1] : null, L.visuals ?? [])
    if (!sc.show) return
    E.sceneIcons(sc).forEach((k) => { if (out.length < 3 && !seen[k]) { seen[k] = 1; out.push(k) } })
  })
  rt.icons[L.id] = out
  return out
}

/** the line under the script that says where the pictures come from */
export function updateSource() {
  const s = get(), txt = s.script.trim(), L = curLesson()
  let source: AppData["source"] = { kind: "rule", msg: "Pictures come from the built-in reader" }
  if (Object.values(placement().plan).some((it) => it.image)) source = { kind: "own", msg: "Your pictures where they fit, Plato's for the rest" }
  else if (aiActive(txt)) source = { kind: "ai", msg: "Pictures come from Claude's plan" }
  else if (L && L.subject !== "My lessons" && L.text.trim() === txt) source = { kind: "cur", msg: "Pictures are tuned for this lesson" }
  const n = txt ? txt.split(/\s+/).length : 0
  set({ source, wordCount: { words: n, sentences: splitSentences(txt).length } })
}
/** words in the script that get no picture because they could mean different things */
export function renderUnsure() {
  const seen: Record<string, boolean> = {}, words: string[] = []
  get().script.split(/\s+/).forEach((t) => {
    const w = E.normalize(t)
    if (w && !seen[w] && E.isUnsure(w, get().extra)) { seen[w] = true; words.push(w) }
  })
  set({ unsureWords: words.slice(0, 40) })
}
