// The teacher's own visuals, before class: where each picture goes in the storyboard, what the teacher's choices do, names
// from file names, reading a script from a text or Word file, and a picture as a scene on the board.
import { test } from "node:test"
import assert from "node:assert/strict"
import { deflateRawSync } from "node:zlib"
import { SceneEngine as E } from "../src/engine/index.js"
import { carryChoices, choicesOf, nameFromFile, placeVisuals } from "../src/app/visuals/storyboard.ts"
import { docxParagraphs, readScriptFile, textParagraphs, toScript } from "../src/app/visuals/script-file.ts"

const v = (id, name) => ({ id, name, w: 800, h: 500 })
const where = (p) => Object.fromEntries(Object.entries(p.plan).map(([n, it]) => [n, it.image ?? (it.show === false ? "words" : "auto")]))

const LESSON = [
  "Today we're learning about volcanoes.",            // 1
  "A volcano is an opening in the Earth's crust.",   // 2
  "Deep underground, hot magma rises.",              // 3
  "Plant cells have a cell wall.",                   // 4
  "Animal cells have no cell wall, only a membrane.", // 5
  "In fall the leaves change color.",                // 6
]

test("each picture goes on the sentence that names it, once", () => {
  const p = placeVisuals(LESSON, [v("a", "volcano"), v("b", "Magma"), v("c", "leaf")], {})
  assert.deepEqual(where(p), { 1: "a", 3: "b", 6: "c" }, "the first sentence that says it; plural or singular; any case")
  assert.deepEqual([p.unplaced, p.crowded], [[], []])
})

test("the name that fits best wins: all its words, or all but one of a long one", () => {
  const p = placeVisuals(LESSON, [v("plant", "plant cell"), v("animal", "animal cell"), v("parts", "an animal cell membrane diagram")], {})
  assert.equal(where(p)[4], "plant")
  assert.equal(where(p)[5], "parts", "three of its four words beat the two of \"animal cell\"")
  assert.deepEqual(placeVisuals(LESSON, [v("x", "volcano eruption diagram")], {}).unplaced, ["x"], "but one word of three isn't enough")
  assert.deepEqual(p.unplaced, ["animal"])
  assert.deepEqual(p.crowded, ["animal"], "its name is said, but another picture has that sentence")
  assert.deepEqual(where(placeVisuals(LESSON, [v("x", "plant cell")], {})), { 4: "x" }, "a two-word name must be said in full: not on 5")
})

test("commas give other ways of saying it; a name nobody says isn't guessed", () => {
  const p = placeVisuals(LESSON, [v("m", "lava, magma chamber, magma"), v("q", "photosynthesis"), v("n", "")], {})
  assert.deepEqual(where(p), { 3: "m" })
  assert.deepEqual(p.unplaced, ["q", "n"])
  assert.deepEqual(p.crowded, [])
})

test("the teacher's choices come first, and a picture they place isn't placed again", () => {
  const visuals = [v("a", "volcano"), v("b", "magma")]
  const p = placeVisuals(LESSON, visuals, { 2: { image: "a" }, 3: "words", 4: "auto", 9: { image: "b" }, 5: { image: "gone" } })
  assert.deepEqual(p.plan[2], { image: "a", chosen: true })
  assert.deepEqual(p.plan[3], { show: false, chosen: true })
  assert.deepEqual(p.plan[4], { chosen: true })
  assert.equal(p.plan[1], undefined, "the volcano moved to sentence 2")
  assert.equal(p.plan[5], undefined, "a removed picture is no choice")
  assert.deepEqual(p.unplaced, ["b"], "magma's only sentence is the teacher's \"just the words\" (and sentence 9 doesn't exist)")
  assert.deepEqual(p.crowded, ["b"])
  assert.deepEqual(choicesOf(p.plan), { 2: { image: "a" }, 3: "words", 4: "auto" }, "saved in the plan and read back")
  const card = { text: "Magma rises", bold: ["magma"] }
  const q = placeVisuals(LESSON, visuals, { 3: { card } })
  assert.deepEqual(q.plan[3], { card, chosen: true }, "a card in the teacher's own words")
  assert.deepEqual(choicesOf(q.plan), { 3: { card } })
})

test("choices move with their sentences when the script changes", () => {
  const after = ["A new first sentence.", ...LESSON.slice(0, 3), "Deep underground, hot magma rises."]
  assert.deepEqual(carryChoices(LESSON, { 2: "words", 3: { image: "b" }, 5: "auto" }, after), { 3: "words", 4: { image: "b" } })
})

test("a picture's name from its file name, unless it's a camera's", () => {
  assert.equal(nameFromFile("water-cycle.png"), "water cycle")
  assert.equal(nameFromFile("Parts_of_a_Plant (2).JPG"), "parts of plant")
  for (const f of ["IMG_2034.JPG", "PXL_20261204_101522.jpg", "Screenshot 2026-12-04 at 10.15.22.png", "DSC00012.jpg", "1.png"]) assert.equal(nameFromFile(f), "", f)
})

// ---------- scripts from files ----------
test("a text or Markdown script: the heading is the title, list items are sentences", async () => {
  assert.deepEqual(textParagraphs("# Rocks\n\nRocks change.\n- Igneous\n- Sedimentary\n\n1. Melt it"), ["Rocks", "Rocks change.", "Igneous", "Sedimentary", "Melt it"])
  assert.deepEqual(toScript(["Rocks:", "Rocks change.", "Igneous rock cools"], "rocks"), { title: "Rocks", text: "Rocks change. Igneous rock cools." })
  assert.deepEqual(toScript(["Rocks change. They melt."], "my rocks"), { title: "my rocks", text: "Rocks change. They melt." })
  const file = new File(["Rocks\r\n\r\nRocks change.\r\nThey melt."], "rocks_unit.txt", { type: "text/plain" })
  assert.deepEqual(await readScriptFile(file), { title: "Rocks", text: "Rocks change. They melt." })
  await assert.rejects(readScriptFile(new File(["%PDF"], "rocks.pdf")), /paste/)
})

// a .docx as Word writes it: a zip, with the text deflated in word/document.xml
function docx(xml) {
  const files = [["[Content_Types].xml", "<Types/>", false], ["word/document.xml", xml, true]], parts = [], dir = []
  let off = 0
  for (const [name, text, deflate] of files) {
    const raw = Buffer.from(text), data = deflate ? deflateRawSync(raw) : raw, nb = Buffer.from(name)
    const h = Buffer.alloc(30)
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(deflate ? 8 : 0, 8); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nb.length, 26)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(deflate ? 8 : 0, 10); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42)
    parts.push(h, nb, data); dir.push(c, nb)
    off += 30 + nb.length + data.length
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22)
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(off, 16)
  return Buffer.concat([...parts, d, e])
}

test("a Word script: its paragraphs, with runs joined, tabs and breaks as spaces, and &amp; read back", async () => {
  const xml = `<w:document><w:body>
    <w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>The Water Cycle</w:t></w:r></w:p>
    <w:p><w:r><w:t xml:space="preserve">The sun heats the </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>ocean</w:t></w:r><w:r><w:t> &amp; lakes.</w:t></w:r></w:p>
    <w:p><w:r><w:t>Water</w:t><w:tab/><w:t>vapor rises</w:t><w:br w:type="page"/><w:t>and cools</w:t></w:r></w:p>
    <w:p></w:p></w:body></w:document>`
  const buf = docx(xml)
  assert.deepEqual(await docxParagraphs(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)), ["The Water Cycle", "The sun heats the ocean & lakes.", "Water vapor rises and cools"])
  assert.deepEqual(await readScriptFile(new File([buf], "unit 3.docx")), { title: "The Water Cycle", text: "The sun heats the ocean & lakes. Water vapor rises and cools." })
  await assert.rejects(readScriptFile(new File(["not a zip"], "broken.docx")), /couldn't be opened/)
})

// ---------- on the board ----------
test("a teacher's picture as a scene: the picture, the sentence as caption, the words that named it marked", () => {
  const sc = E.photoScene("In fall the leaves change color.", { id: "v1", name: "leaf, autumn", href: "blob:x/1\"" })
  assert.equal(sc.caption, "In fall the leaves change color")
  assert.deepEqual(Object.keys(E.highlightAts(sc)), ["3"], "\"leaves\" named the \"leaf\"")
  assert.deepEqual([E.firstAt(sc), E.sceneKeys(sc), E.sceneWords(sc)], [0, ["p:v1"], ["leaf", "autumn"]])
  const svg = E.renderScene(sc)
  assert.ok(svg.includes('<image href="blob:x/1&quot;"'), "the address is escaped")
  const waiting = E.renderScene(E.photoScene("Leaves fall.", { id: "v1", name: "leaf, autumn", href: "" }))
  assert.ok(!waiting.includes("<image") && waiting.includes(">leaf</text>"), "until the file loads: a frame with its name")
})
