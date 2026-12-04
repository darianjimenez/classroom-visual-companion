// A lesson script from a file: plain text (.txt, .md) or Word (.docx, which Google Docs also downloads as). A Word file is a
// zip of XML, so it's opened here with the browser's own decompression: no library needed.

export const SCRIPT_TYPES = ".txt,.md,.text,.docx"

/** the script and a title for it, from the file's first line if that is a heading, otherwise from the file's name */
export async function readScriptFile(file: File): Promise<{ title: string; text: string }> {
  const ext = (/\.([A-Za-z0-9]+)$/.exec(file.name)?.[1] ?? "").toLowerCase()
  let paras: string[]
  if (ext === "docx") paras = await docxParagraphs(await file.arrayBuffer())
  else if (["txt", "md", "text", ""].includes(ext) || file.type.startsWith("text/")) paras = textParagraphs(await file.text())
  else throw new Error("Plato reads plain text (.txt) and Word (.docx) files. For a PDF or another kind, copy the text and paste it in.")
  return toScript(paras, file.name.replace(/\.[A-Za-z0-9]+$/, "").replace(/[_-]+/g, " ").trim())
}

/** paragraphs of plain text or Markdown, without the Markdown marks */
export function textParagraphs(text: string): string[] {
  return text.replace(/\r\n?/g, "\n").split(/\n\s*\n|\n(?=\s*(?:#|[-*•]\s|\d+[.)]\s))/)
    .map((p) => p.replace(/^\s*#+\s*/, "").replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").replace(/[*_`]+/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
}

/** Paragraphs into a script. A short first line without a full stop is the title. A paragraph that doesn't end its sentence
 * (a heading, a list item) gets a full stop, so it isn't run into the next sentence. */
export function toScript(paras: string[], fallbackTitle: string): { title: string; text: string } {
  let title = fallbackTitle
  const rest = paras.slice()
  if (rest.length > 1 && rest[0].split(" ").length <= 10 && !/[.!?]["')\]]*$/.test(rest[0])) title = rest.shift()!.replace(/:$/, "")
  const text = rest.map((p) => (/[.!?]["')\]]*$/.test(p) ? p : p.replace(/[:;,]$/, "") + ".")).join(" ")
  return { title: title.slice(0, 60), text }
}

// ---------- Word ----------
/** the paragraphs of a .docx file's main text */
export async function docxParagraphs(buf: ArrayBuffer): Promise<string[]> {
  const xml = await unzipText(buf, "word/document.xml")
  if (xml == null) throw new Error("That Word file couldn't be opened. Try saving it again, or paste the text in.")
  const out: string[] = []
  for (const p of xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []) {
    // the paragraph's text runs, with its tabs and line breaks as spaces
    const text = (p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>|<w:(?:tab|br|cr)\b[^>]*\/>/g) ?? [])
      .map((t) => (/^<w:t[\s>]/.test(t) ? t.replace(/<[^>]+>/g, "") : " ")).join("")
    const clean = unescapeXml(text).replace(/\s+/g, " ").trim()
    if (clean) out.push(clean)
  }
  return out
}
function unescapeXml(s: string) {
  return s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[0-9a-f]+);/gi, (_, e: string) =>
    e === "lt" ? "<" : e === "gt" ? ">" : e === "quot" ? '"' : e === "apos" ? "'" : e === "amp" ? "&"
      : String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)))
}
/** One file out of a zip, as text: the zip's directory at its end says where the file is and how it's packed (stored, or
 * deflated, which DecompressionStream unpacks). */
async function unzipText(buf: ArrayBuffer, name: string): Promise<string | null> {
  const v = new DataView(buf), bytes = new Uint8Array(buf)
  let end = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break }
  if (end < 0) return null
  let p = v.getUint32(end + 16, true)
  for (let k = v.getUint16(end + 10, true); k > 0; k--) {
    if (p + 46 > buf.byteLength || v.getUint32(p, true) !== 0x02014b50) return null
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nameLen = v.getUint16(p + 28, true)
    const skip = nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true), local = v.getUint32(p + 42, true)
    if (new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen)) === name) {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true)
      const data = bytes.slice(start, start + size)
      if (method === 0) return new TextDecoder().decode(data)
      if (method !== 8) return null
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))
      return new Response(stream).text()
    }
    p += 46 + skip
  }
  return null
}
