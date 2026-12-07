// Just talk's scenes so far as a flow chart, under the picture on the board: each scene's pictures joined by what was said between them ("the sun
// —heats→ the ocean"), and each new idea carries on from the one before. When a sentence starts with the thing the last one
// ended on ("…forms clouds" + "the clouds get heavy…"), the chart goes on from that picture instead of drawing it again,
// so the water cycle reads as one chain. This only works out what to draw, from the board's scenes; components/app/flow-chart.tsx
// draws it.
import type { Frame, Scene, SceneItem } from "./types.ts"

/** how one box is joined to the one before it. arrow: an action that was said (rel: its kind, for its colour and style);
 * word: a linking word with no direction ("is", "like", "on", "vs"); plus: put together; next: the next idea said, with no
 * link said between them */
export type FlowJoin = { kind: "arrow" | "word" | "plus" | "next"; label: string; rel: string }
/** a box: one to three pictures with their words (tag: what they do, when nothing pictured does it), or a whole scene as a
 * card (a diagram, a word card, one of the teacher's pictures) */
export type FlowBox =
  | { kind: "items"; items: SceneItem[]; faded: boolean; tag: string }
  | { kind: "card"; svg: string }
/** one step of the chart: the join that leads into it and its box. id stays the same while the scene is changed (a first
 * guess, then the whole sentence), so the board only animates what's new. n: the scene it comes from; revised: when a later
 * sentence changed that scene; said: the sentence, for a screen reader */
export type FlowUnit = { id: string; n: number; join: FlowJoin | null; box: FlowBox; when: string; said: string; revised: number }

const MAX = 3
// a link with no direction: drawn as the word between the two boxes, not as an arrow
const PLACES = new Set(["on", "under", "above", "near", "around", "versus", "is", "word", "not"])
const items = (xs: SceneItem[], faded = false, tag = ""): FlowBox => ({ kind: "items", items: xs.slice(0, MAX), faded, tag })
const keysOf = (b: FlowBox) => (b.kind === "items" ? b.items.map((x) => x.key) : [])

/** a scene as boxes, each but the first with the join that leads into it */
function steps(sc: Scene, svg: string): { box: FlowBox; join: FlowJoin | null }[] {
  const S = sc.subjects || [], O = sc.objects || [], T = sc.then ? sc.then.objects : [], rel = sc.relation || ""
  if (sc.photo || sc.words || sc.diagram || rel === "cycle" || !S.length && !O.length) return [{ box: { kind: "card", svg }, join: null }]
  const link = (r: string, verb: string): FlowJoin => (PLACES.has(r) ? { kind: "word", label: verb || (r === "versus" ? "vs" : r), rel: r } : { kind: "arrow", label: verb, rel: r })
  if (S.length && O.length) {
    const out = [{ box: items(S), join: null as FlowJoin | null }, { box: items(O), join: link(rel, sc.verb) }]
    if (T.length && sc.then) out.push({ box: items(T), join: link(sc.then.relation, sc.then.verb) })
    return out
  }
  const row = (S.length ? S : O).slice(0, MAX)
  // one after another, or put together: a box each
  if ((rel === "then" || rel === "combine") && row.length > 1)
    return row.map((x, i) => ({ box: items([x]), join: i ? { kind: rel === "then" ? "arrow" : "plus", label: "", rel: "leads" } as FlowJoin : null }))
  // "a whale is a mammal", "a bat is not a bird": the word between them
  if ((rel === "is" || rel === "word" || rel === "not") && row.length > 1)
    return [{ box: items([row[0]]), join: null }, { box: items(row.slice(1), rel === "not"), join: { kind: "word", label: sc.verb || "is", rel } }]
  // side by side in one box, with what they do ("erupts"), or what was done to them when nothing pictured did it
  return [{ box: items(row, false, !S.length || rel === "does" || rel === "list" ? sc.verb || "" : ""), join: null }]
}

/** the board's scenes (newest last) as the flow chart's boxes, in the order they were said */
export function flowUnits(frames: Frame[]): FlowUnit[] {
  const out: FlowUnit[] = []
  let lastKeys: string[] = []
  for (const f of frames) {
    let st = steps(f.scene, f.svg)
    let from = 0
    const lastKey = lastKeys[lastKeys.length - 1], b0 = st[0].box
    // things side by side, the first of them what the last sentence ended on ("…forms clouds" + "when the clouds get heavy
    // it rains"): the chart goes on from that picture to the rest
    if (st.length === 1 && b0.kind === "items" && b0.items.length > 1 && b0.items[0].key === lastKey)
      st = [{ box: items([b0.items[0]]), join: null }, { box: { ...b0, items: b0.items.slice(1) }, join: { kind: "next", label: "", rel: "" } }]
    // the sentence starts with what the last one ended on: the chart goes on from that picture
    const first = keysOf(st[0].box)
    if (st.length > 1 && first.length && lastKeys.length && (first.join("|") === lastKeys.join("|") || first.length === 1 && first[0] === lastKey)) from = 1
    const said = (f.scene.caption || f.scene.words?.say || "").trim()
    st.slice(from).forEach((x, i) => {
      const k = from + i
      out.push({
        id: f.n + "." + k, n: f.n,
        join: x.join || (out.length ? { kind: "next", label: "", rel: "" } : null),
        box: x.box, when: i === 0 ? f.scene.when || "" : "", said, revised: f.revised || 0,
      })
    })
    lastKeys = keysOf(st[st.length - 1].box)
  }
  return out
}
