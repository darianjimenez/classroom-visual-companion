// The teacher's own pictures for the lesson being written: adding, naming and removing them, what they chose for each
// sentence, and the storyboard the Lesson panel shows before class. Also reading a script from a file. Where the pictures go
// is worked out by visuals/storyboard.ts; their files are kept by visuals/files.ts, and in the teacher's account by
// account.ts. A lesson saved with pictures keeps them (lessons.ts).
import { toast } from "sonner"
import { MAX_FILE_MB, MAX_VISUALS, dropVisual, visualArrived, visualIds, prepareVisual, putVisual, whenVisualsLoad } from "../visuals/files.ts"
import { readScriptFile } from "../visuals/script-file.ts"
import { carryChoices, nameFromFile, type Choice } from "../visuals/storyboard.ts"
import { refreshFrames } from "./board.ts"
import { E, NEAR_LIST, get, set } from "./core.ts"
import { setScript } from "./lessons.ts"
import { rt } from "./runtime.ts"
import { itemFor, placement, sceneForText, updateSource } from "./scenes.ts"
import { plural, splitSentences } from "./text.ts"
import type { AppState, OwnCard, Scene, StoryboardRow, Visual } from "./types.ts"

const newId = () => "v-" + (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
const isPicture = (f: File) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg|avif|bmp|heic|heif)$/i.test(f.name)

/** start: pictures draw themselves once their files load, and files no lesson uses any more are let go */
export function initVisuals() {
  whenVisualsLoad(() => refreshFrames())
  void sweepVisuals()
}

/** the pictures or their choices changed: the board and the line about where pictures come from follow */
function changed() { refreshFrames(); updateSource() }

/** a picture already made ready (prepareVisual), added to the lesson being written. Returns its id. */
export async function addVisual(blob: Blob, w: number, h: number, name: string): Promise<string> {
  const id = newId()
  await putVisual(id, blob)
  visualArrived(id, blob)
  set((s) => ({ visuals: s.visuals.concat({ id, name, w, h }) }))
  changed()
  return id
}

/** files the teacher picked or dropped */
export async function addVisuals(files: File[]) {
  const pics = files.filter(isPicture), room = MAX_VISUALS - get().visuals.length
  if (!pics.length) { toast("Those aren't pictures Plato can use.", { ...NEAR_LIST, description: "Try photos or diagrams saved as JPEG, PNG or WebP." }); return }
  if (room <= 0) { toast("A lesson can have " + MAX_VISUALS + " pictures.", NEAR_LIST); return }
  let added = 0, unnamed = 0
  const failed: string[] = []
  for (const file of pics.slice(0, room)) {
    try {
      const { blob, w, h } = await prepareVisual(file)
      const name = nameFromFile(file.name)
      await addVisual(blob, w, h, name)
      added++
      if (!name) unnamed++
    } catch (e) {
      failed.push((e as Error).message === "too big" ? file.name + " (over " + MAX_FILE_MB + " MB)" : file.name)
    }
  }
  if (failed.length) toast("Couldn't open " + failed.join(", "), { ...NEAR_LIST, description: "Save it as JPEG or PNG and try again." })
  if (pics.length > room) toast("Only " + room + " more fit: a lesson can have " + MAX_VISUALS + " pictures.", NEAR_LIST)
  if (added) {
    toast(plural(added, "picture", "pictures") + " added", { ...NEAR_LIST, description: unnamed
      ? "Name " + (unnamed === 1 ? "it" : "them") + " with words you'll say, and Plato puts each on the sentence that says them."
      : "Each goes on the sentence that says its name. Check the storyboard." })
  }
}

export function renameVisual(id: string, name: string) {
  set((s) => ({ visuals: s.visuals.map((v) => (v.id === id ? { ...v, name: name.slice(0, 120) } : v)) }))
  changed()
}
/** off the lesson being written; its file goes once no saved lesson uses it (sweepVisuals) */
export function removeVisual(id: string) {
  set((s) => ({
    visuals: s.visuals.filter((v) => v.id !== id),
    chosen: Object.fromEntries(Object.entries(s.chosen).filter(([, c]) => !(typeof c === "object" && "image" in c && c.image === id))),
  }))
  changed()
}
/** the teacher's own choice for sentence n, or null to let the storyboard decide again */
export function chooseScene(n: number, choice: Choice | null) {
  set((s) => {
    const chosen = { ...s.chosen }
    if (choice) chosen[n] = choice
    else delete chosen[n]
    return { chosen }
  })
  changed()
}
/** the script changed: the teacher's choices move with their sentences */
export function carryOver(before: string, after: string) {
  const c = get().chosen
  if (Object.keys(c).length) set({ chosen: carryChoices(splitSentences(before), c, splitSentences(after)) })
}

// ---------- the storyboard, as the Lesson panel shows it ----------
type Storyboard = { rows: StoryboardRow[]; unplaced: string[]; crowded: string[] }
let shown: { key: unknown[]; result: Storyboard } | null = null
/** every sentence of the script on screen, with the scene it will show and what the teacher chose for it, and the pictures
 * that aren't on it (crowded: their name is said, but another picture or choice has that sentence) */
export function storyboard(): Storyboard {
  const s: AppState = get()
  const key = [s.script, s.visuals, s.chosen, s.extra, s.omVersion, s.lessonId, s.ai.useAi, rt.aiPlan]
  if (shown && shown.key.every((k, i) => k === key[i])) return shown.result
  const txt = s.script.trim(), { unplaced, crowded } = placement()
  const rows = splitSentences(txt).map((text, i): StoryboardRow => {
    const { item } = itemFor(i + 1, txt)
    const sc = sceneForText(text, item)
    return { n: i + 1, text, choice: s.chosen[i + 1] ?? null, image: sc.photo ? sc.photo.id : null, card: cardOf(sc), svg: sc.show ? E.renderScene(sc) : "" }
  })
  shown = { key, result: { rows, unplaced, crowded } }
  return shown.result
}

/** a word card's words as the teacher would edit them: its big word, then the rest, and which are bold */
function cardOf(sc: Scene): OwnCard | null {
  if (!sc.words) return null
  const main = sc.words.main ?? [], toks = main.concat(sc.words.words)
  const text = main.map((t) => t.t).join(" ") + (main.length && sc.words.words.length ? ": " : "") + sc.words.words.map((t) => t.t).join(" ")
  return { text: text.replace(/…$/, ""), bold: toks.filter((t) => t.b).map((t) => E.normalize(t.t)).filter(Boolean) }
}

// ---------- a script from a file ----------
export async function importScript(file: File) {
  try {
    const { title, text } = await readScriptFile(file)
    if (!text.trim()) { toast("That file has no text in it.", NEAR_LIST); return }
    setScript(text)
    if (!get().saveTitle.trim()) set({ saveTitle: title })
    toast("Script from “" + file.name + "”", { ...NEAR_LIST, description: plural(splitSentences(text).length, "sentence", "sentences") + ". Check the storyboard below." })
  } catch (e) {
    toast("Couldn't read “" + file.name + "”", { ...NEAR_LIST, description: (e as Error).message })
  }
}

// ---------- files no lesson uses ----------
/** the pictures in use: those of the teacher's saved lessons and of the lesson being written */
export function visualsInUse(): Set<string> {
  const s = get()
  return new Set(s.mine.flatMap((L) => L.visuals ?? []).concat(s.visuals).map((v: Visual) => v.id))
}
/** lets go of the files of pictures no lesson uses (a deleted lesson's, or ones added and never saved) */
export async function sweepVisuals() {
  try {
    const keep = visualsInUse()
    for (const id of await visualIds()) if (!keep.has(id)) await dropVisual(id)
  } catch { /* the browser's store is unavailable: nothing to sweep */ }
}
