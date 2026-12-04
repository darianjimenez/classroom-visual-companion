// The teacher's pictures as files: made small enough to keep and send, kept in the browser (IndexedDB) so their lessons
// work offline, and shown through object URLs. When the teacher is signed in, store/account.ts also keeps them in their
// account. Where there is no IndexedDB (the tests), they're kept in memory.

/** the longest side a picture is kept at: sharp on a projector, and usually 100–400 KB */
const MAX_SIDE = 1600
/** larger files than this aren't opened at all */
export const MAX_FILE_MB = 30
/** pictures one lesson can have */
export const MAX_VISUALS = 40

// ---------- the browser's store ----------
const DB = "plato", STORE = "visuals"
let opening: Promise<IDBDatabase> | null = null
const memory = new Map<string, Blob>()

function open(): Promise<IDBDatabase> | null {
  if (typeof indexedDB === "undefined") return null
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { opening = null; reject(req.error) }
  })
  return opening
}
/** one request in its own transaction */
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()!
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function putVisual(id: string, blob: Blob) {
  if (!open()) { memory.set(id, blob); return }
  await run("readwrite", (s) => s.put(blob, id))
}
export async function getVisual(id: string): Promise<Blob | null> {
  if (!open()) return memory.get(id) ?? null
  return ((await run("readonly", (s) => s.get(id))) as Blob | undefined) ?? null
}
export async function visualIds(): Promise<string[]> {
  if (!open()) return [...memory.keys()]
  return ((await run("readonly", (s) => s.getAllKeys())) as IDBValidKey[]).map(String)
}
export async function dropVisual(id: string) {
  forgetURL(id)
  if (!open()) { memory.delete(id); return }
  await run("readwrite", (s) => s.delete(id))
}
export async function clearVisuals() {
  for (const id of [...urls.keys()]) forgetURL(id)
  if (!open()) { memory.clear(); return }
  await run("readwrite", (s) => s.clear())
}

// ---------- showing them ----------
const urls = new Map<string, string>(), loading = new Set<string>()
let loaded: () => void = () => {}
/** called whenever a picture's file has loaded, so scenes that showed its placeholder can be drawn again */
export function whenVisualsLoad(fn: () => void) { loaded = fn }
function forgetURL(id: string) {
  const u = urls.get(id)
  if (u) { urls.delete(id); try { URL.revokeObjectURL(u) } catch { /* not an object URL */ } }
}
/** the picture's address for an <image>, or "" while its file loads (then whenVisualsLoad's callback runs) */
export function visualURL(id: string): string {
  const u = urls.get(id)
  if (u) return u
  if (!loading.has(id)) {
    loading.add(id)
    getVisual(id).then((blob) => {
      if (blob) { urls.set(id, URL.createObjectURL(blob)); loaded() }
    }).catch(() => {}).finally(() => loading.delete(id))
  }
  return ""
}
/** a picture's file has just arrived (added, or fetched from the account) */
export function visualArrived(id: string, blob: Blob) {
  forgetURL(id)
  urls.set(id, URL.createObjectURL(blob))
  loaded()
}

// ---------- preparing a file the teacher picked ----------
async function decode(file: Blob): Promise<{ img: CanvasImageSource; w: number; h: number; done: () => void }> {
  if (typeof createImageBitmap === "function" && !/svg/.test(file.type)) {
    try {
      const bmp = await createImageBitmap(file)
      return { img: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close() }
    } catch { /* try the image element: some browsers only decode some formats there */ }
  }
  const url = URL.createObjectURL(file), img = new Image()
  img.src = url
  try { await img.decode() } catch { URL.revokeObjectURL(url); throw new Error("unreadable") }
  // an SVG without a size of its own
  const w = img.naturalWidth || 1200, h = img.naturalHeight || 900
  return { img, w, h, done: () => URL.revokeObjectURL(url) }
}
function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}
/** A picture the teacher picked, ready to keep: at most MAX_SIDE across, on white (so a transparent diagram stays
 * readable), as WebP, or JPEG where the browser can't write WebP (Safari). Throws if the browser can't open it. */
export async function prepareVisual(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error("too big")
  const d = await decode(file)
  try {
    const k = Math.min(1, MAX_SIDE / Math.max(d.w, d.h)), w = Math.max(1, Math.round(d.w * k)), h = Math.max(1, Math.round(d.h * k))
    const canvas = document.createElement("canvas")
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext("2d")!
    ctx.fillStyle = "#FFFFFF"
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(d.img, 0, 0, w, h)
    let blob = await toBlob(canvas, "image/webp", 0.82)
    if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", 0.86)
    if (!blob) throw new Error("unreadable")
    return { blob, w, h }
  } finally { d.done() }
}

// ---------- for the account, which keeps them as text ----------
export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let s = ""
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
export function fromBase64(data: string, type: string): Blob {
  const s = atob(data), bytes = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i)
  return new Blob([bytes], { type })
}
