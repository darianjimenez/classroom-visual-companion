// Before class: where the teacher's own pictures go in their lesson. Each picture goes on the sentence that names it best,
// by the words of its name (in any order, singular or plural); every other sentence keeps Plato's own picture. The teacher
// then looks over the storyboard and can change any sentence. Nothing is guessed: a picture whose name no sentence says is
// left out, and listed, for the teacher to place.
import { SceneEngine as E, type OwnCard, type PlanItem } from "../../engine/index.js"
import type { Visual } from "../../engine/lessons.js"

/** what the teacher chose for one sentence: one of their pictures, Plato's own picture, just the words, or a card in their
 * own words */
export type Choice = { image: string } | { card: OwnCard } | "auto" | "words"
/** the storyboard: the plan items for the teacher's pictures and choices, by sentence number from 1 (like a lesson's plan),
 * and the pictures that aren't on it. crowded: those of them whose name is said, but only where another picture went */
export type Placement = { plan: Record<number, PlanItem>; unplaced: string[]; crowded: string[] }

/** each way of saying what a picture shows (the name, split at commas), as its words' spellings */
function namings(v: Visual): string[][][] {
  return v.name.split(",").map((part) => E.photoWords(part).map((w) => E.photoKeys(w))).filter((words) => words.length > 0)
}
/** How well a picture fits a sentence: the most words of one way of naming it that the sentence says, or 0. A short name
 * ("volcano", "plant cell") must be said in full; a longer one ("the parts of a plant cell") may miss one word. */
function fit(said: Set<string>, ways: string[][][]): number {
  let best = 0
  for (const words of ways) {
    const hit = words.filter((keys) => keys.some((k) => said.has(k))).length
    const enough = words.length <= 2 ? hit === words.length : hit >= words.length - 1
    if (enough && hit > best) best = hit
  }
  return best
}
function saidIn(sentence: string): Set<string> {
  return new Set(E.photoWords(sentence).flatMap((w) => E.photoKeys(w)))
}

/** Lays out the storyboard: the teacher's choices first, then each remaining picture on the free sentence that names it
 * best (the earlier sentence when two fit as well). */
export function placeVisuals(sentences: string[], visuals: Visual[], chosen: Record<number, Choice>): Placement {
  const plan: Record<number, PlanItem> = {}
  const known = new Set(visuals.map((v) => v.id)), placed = new Set<string>()
  for (const [key, c] of Object.entries(chosen)) {
    const n = Number(key)
    if (!(n >= 1 && n <= sentences.length)) continue
    if (c === "auto") plan[n] = { chosen: true }
    else if (c === "words") plan[n] = { show: false, chosen: true }
    else if ("card" in c) plan[n] = { card: c.card, chosen: true }
    else if (known.has(c.image)) { plan[n] = { image: c.image, chosen: true }; placed.add(c.image) }
  }
  const said = sentences.map(saidIn), named = new Set<string>()
  const offers: { score: number; n: number; order: number; id: string }[] = []
  visuals.forEach((v, order) => {
    if (placed.has(v.id)) return
    const ways = namings(v)
    said.forEach((s, i) => {
      const score = fit(s, ways)
      if (score > 0) named.add(v.id)
      if (score > 0 && !plan[i + 1]) offers.push({ score, n: i + 1, order, id: v.id })
    })
  })
  offers.sort((a, b) => b.score - a.score || a.n - b.n || a.order - b.order)
  for (const o of offers) {
    if (plan[o.n] || placed.has(o.id)) continue
    plan[o.n] = { image: o.id }
    placed.add(o.id)
  }
  const unplaced = visuals.filter((v) => !placed.has(v.id)).map((v) => v.id)
  return { plan, unplaced, crowded: unplaced.filter((id) => named.has(id)) }
}

/** the teacher's choices in a saved plan */
export function choicesOf(plan: Record<number, PlanItem> | undefined): Record<number, Choice> {
  const out: Record<number, Choice> = {}
  for (const [n, item] of Object.entries(plan ?? {})) {
    if (!item || !item.chosen) continue
    out[Number(n)] = item.image ? { image: item.image } : item.card ? { card: item.card } : item.show === false ? "words" : "auto"
  }
  return out
}

/** a sentence as compared: lower case, single spaces */
const plain = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim()
/** The script changed: each choice moves with its sentence (found by its words), and goes if the sentence did. */
export function carryChoices(before: string[], chosen: Record<number, Choice>, after: string[]): Record<number, Choice> {
  const out: Record<number, Choice> = {}, taken = new Set<number>()
  for (const [key, c] of Object.entries(chosen)) {
    const text = before[Number(key) - 1]
    if (text === undefined) continue
    const i = after.findIndex((t, k) => !taken.has(k) && plain(t) === plain(text))
    if (i < 0) continue
    taken.add(i)
    out[i + 1] = c
  }
  return out
}

/** A name for a picture from its file name, if the file name says anything: "water-cycle.png" is "water cycle", but a
 * camera's "IMG_2034.JPG" or "Screenshot 2026-12-04 at 10.15.22" is "". */
export function nameFromFile(file: string): string {
  const base = file.replace(/\.[A-Za-z0-9]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim()
  if (/^(img|image|dsc|dscn|pxl|photo|pic|picture|screenshot|screen shot|scan|untitled|download)\b/i.test(base)) return ""
  const words = base.split(" ").filter((w) => /[A-Za-z]{2,}/.test(w) && !/\d/.test(w))
  return words.join(" ").toLowerCase().slice(0, 80)
}
