// Speech recognition on the device, with Whisper, for browsers without Chrome's speech service (Safari, Firefox, Brave) or
// for teachers who'd rather the audio stayed in the room. It looks like the browser's own recogniser to the rest of the app.
import type { Recognizer, SpeechResults } from "../store/speech.ts"
import { LIVE_MODEL, MODELS, modelKey, modelPlan, type Device, type FromVad, type FromWorker, type ToVad, type WhisperModel } from "./protocol.ts"
import { cleanText, Resampler, type SegmentEvent } from "./segmenter.ts"
import type { HeardWord } from "./transcribe.ts"

type Nav = Navigator & { gpu?: { requestAdapter(): Promise<{ features: { has(f: string): boolean } } | null> } }

/** does this browser have what on-device recognition needs? */
export const whisperSupported = () =>
  typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && typeof AudioWorkletNode !== "undefined" &&
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia

/** a graphics card (WebGPU), and whether it does 16-bit sums: what decides the models this computer can run */
async function device(): Promise<Device> {
  try {
    const g = (navigator as Nav).gpu, a = g ? await g.requestAdapter() : null
    if (a) return { gpu: true, f16: a.features.has("shader-f16") }
  } catch { /* no WebGPU */ }
  return { gpu: false, f16: false }
}

// What this browser remembers about the models between visits: which it has loaded (so its cache has them, and they load in
// seconds), and which this computer couldn't keep up with (tried again after a week: it may only have been busy that day)
const READY = "plato.voice.ready", SLOW = "plato.voice.slow", WEEK = 7 * 864e5
function remembered<T>(k: string, empty: T): T { try { return JSON.parse(localStorage.getItem(k) || "null") ?? empty } catch { return empty } }
function remember(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode: not kept */ } }
const readyModels = () => remembered<string[]>(READY, [])
function markReady(m: WhisperModel) { const r = readyModels(); if (!r.includes(modelKey(m))) remember(READY, r.concat(modelKey(m))) }
function slowModels(): string[] {
  const s = remembered<Record<string, number>>(SLOW, {})
  return Object.keys(s).filter((k) => Date.now() - s[k] < WEEK)
}
function markSlow(m: WhisperModel) { remember(SLOW, { ...remembered<Record<string, number>>(SLOW, {}), [modelKey(m)]: Date.now() }) }

// ---------- the workers, kept between listening sessions so the models load once ----------
// W: Whisper, for finished sentences (and first guesses until L is ready). U: the Whisper model that takes over from W once it
// has loaded: a more accurate one arriving, or a quicker one when this computer fell behind. L: Moonshine, for first guesses.
type Slot = { worker: Worker | null; model: WhisperModel | null; ready: boolean; busy: number; to: ((m: FromWorker) => void) | null; failed: boolean; retired: boolean }
const slot = (): Slot => ({ worker: null, model: null, ready: false, busy: 0, to: null, failed: false, retired: false })
let W = slot(), U = slot()
const L = slot()
const has = (S: Slot, model: WhisperModel) => !!S.worker && !!S.model && modelKey(S.model) === modelKey(model)
function ensureWorker(S: Slot, model: WhisperModel) {
  if (has(S, model)) return
  S.worker?.terminate()
  S.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })
  S.model = model; S.ready = false; S.busy = 0
  S.worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data
    if (m.type === "ready") { S.ready = true; if (!model.live) markReady(model) }
    if (m.type === "result") S.busy = Math.max(0, S.busy - 1)
    // the model didn't load (a dropped download): start afresh next time rather than keep a worker with no model
    if (m.type === "error" && !S.ready) { S.worker?.terminate(); S.worker = null; S.model = null }
    S.to?.(m)
    // a model that has been replaced goes once it has answered everything it was given
    if (S.retired && S.busy === 0) { S.worker?.terminate(); S.worker = null }
  }
  S.worker.onerror = (e) => { S.to?.({ type: "error", message: e.message || "the speech worker stopped" }); S.worker?.terminate(); S.worker = null; S.model = null }
  S.worker.postMessage({ type: "load", model })
}
/** U takes over finished sentences from W; W still answers what it was given (to the same listener), then goes */
function promote() {
  const old = W
  W = U; U = slot()
  W.to = old.to
  old.retired = true
  if (old.busy === 0) { old.worker?.terminate(); old.worker = null }
}
function run(S: Slot, id: number, audio: Float32Array, final: boolean, hint: string) {
  S.busy++
  S.worker?.postMessage({ type: "run", id, audio, final, hint }, [audio.buffer])
}

// ---------- the speech detector's worker, also kept between sessions ----------
const V: { worker: Worker | null; silero: boolean; to: ((m: FromVad) => void) | null } = { worker: null, silero: false, to: null }
function vadWorker() {
  if (!V.worker) {
    V.worker = new Worker(new URL("./vad-worker.ts", import.meta.url), { type: "module" })
    V.worker.onmessage = (e: MessageEvent<FromVad>) => { if (e.data.type === "detector") V.silero = e.data.silero; V.to?.(e.data) }
  }
  return V.worker
}
const toVad = (m: ToVad, transfer: Transferable[] = []) => vadWorker().postMessage(m, transfer)

// the AudioWorklet that hands the microphone's samples over, about 20 times a second
const TAP = `class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0 }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]
    if (ch) for (let i = 0; i < ch.length; i++) { this.b[this.n++] = ch[i]; if (this.n === 2048) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(2048); this.n = 0 } }
    return true
  }
}
registerProcessor("plato-tap", Tap)`

const mb = (n: number) => Math.round(n / 1e6)
/** a model as Voice diagnostics names it: "whisper-small.en on the graphics card" */
const name = (m: WhisperModel | null) => (m ? m.id.split("/").pop() + (m.device === "webgpu" ? " on the graphics card" : "") : "no model")

export class WhisperRecognizer implements Recognizer {
  continuous = true; interimResults = true; lang = "en-US"
  /** only the small model (41 MB), never a larger one: for a slow connection or an old computer */
  quick = false
  onstart: (() => void) | null = null
  onaudiostart: (() => void) | null = null
  onspeechstart: (() => void) | null = null
  onresult: ((e: { resultIndex: number; results: SpeechResults }) => void) | null = null
  onerror: ((e: { error: string; message?: string }) => void) | null = null
  onend: (() => void) | null = null
  /** download progress and other news for the status line */
  onstatus: ((msg: string) => void) | null = null
  /** the words to expect: asked for each time, since the place in the lesson moves */
  hint: () => string = () => ""
  /** notes for Settings → Voice diagnostics */
  onlog: ((msg: string) => void) | null = null

  private on = false
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private seq = 0
  private results: { isFinal: boolean; 0: { transcript: string; words: HeardWord[] } }[] = []
  private speechMs: Record<number, number> = {}
  private dev: Device | null = null
  /** the more accurate model to fetch once the first one is listening */
  private pending: WhisperModel | null = null
  /** what U is loading: a more accurate model, or a quicker one */
  private switching: "up" | "down" = "up"
  /** finished sentences sent in a row while two were still waiting */
  private behind = 0

  start() {
    this.on = true
    this.onstart?.()
    this.begin().catch((err: Error) => {
      if (!this.on) return
      const name = err?.name || ""
      this.fail(name === "NotAllowedError" ? "not-allowed" : name === "NotFoundError" ? "audio-capture" : "whisper", err?.message || String(err))
    })
  }
  abort() {
    if (!this.on) return
    this.on = false
    if (W.to === this.hear) W.to = null
    // a model on its way keeps downloading, so it's ready next time
    if (U.to === this.arrived) U.to = null
    if (L.to === this.guessed) L.to = null
    if (V.to === this.detected) { V.to = null; toVad({ type: "reset" }) }
    this.stream?.getTracks().forEach((t) => t.stop())
    this.ctx?.close().catch(() => {})
    this.stream = null; this.ctx = null
    this.onend?.()
  }

  private fail(error: string, message?: string) { this.onerror?.({ error, message }); this.abort() }

  private async begin() {
    const d = this.dev = await device()
    const plan = modelPlan(d, { quick: this.quick, ready: readyModels(), tooSlow: slowModels() })
    const model = plan.start
    this.use(model)
    this.pending = plan.then
    if (W.ready) this.fetchPending()
    if (!L.failed) { L.to = this.guessed; ensureWorker(L, LIVE_MODEL) }
    V.to = this.detected
    toVad({ type: "reset" })
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    if (!this.on) { stream.getTracks().forEach((t) => t.stop()); return }
    this.stream = stream
    const ctx = this.ctx = new AudioContext()
    if (ctx.state === "suspended") await ctx.resume().catch(() => {})
    const url = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }))
    try { await ctx.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) }
    if (!this.on) return
    const src = ctx.createMediaStreamSource(stream), tap = new AudioWorkletNode(ctx, "plato-tap"), mute = ctx.createGain()
    mute.gain.value = 0
    src.connect(tap); tap.connect(mute); mute.connect(ctx.destination)
    const rs = new Resampler(ctx.sampleRate)
    tap.port.onmessage = (e: MessageEvent<Float32Array>) => {
      if (!this.on) return
      const x = rs.push(e.data)
      toVad({ type: "audio", samples: x }, [x.buffer])
    }
    this.onlog?.(V.silero ? "speech detector: Silero" : "speech detector: loudness, until Silero has loaded")
    this.onaudiostart?.()
    this.onstatus?.(W.ready ? "Listening on this device. Say a few sentences out loud."
      : "Getting the speech models ready (" + (model.mb + (L.failed ? 0 : LIVE_MODEL.mb)) + " MB the first time; after that they work offline)…")
  }

  private feed(events: SegmentEvent[]) {
    for (const e of events) {
      if (e.type === "speech") this.onspeechstart?.()
      // until the model is ready, what's said is let go rather than drawn minutes late
      else if (!W.ready) continue
      // first guesses: Moonshine when it's ready, and only when it has finished the last one, so guesses never queue up
      else if (e.type === "interim") {
        if (L.ready && !L.failed) { if (L.busy === 0) run(L, this.seq, e.audio, false, "") }
        else if (W.busy === 0) run(W, this.seq, e.audio, false, this.hint())
      }
      else { this.keepUp(); this.speechMs[this.seq] = e.speechMs; run(W, this.seq++, e.audio, true, this.hint()) }
    }
  }

  /** W listens with this model: already there, waiting in U (it loaded after the last session ended), or loaded now */
  private use(model: WhisperModel) {
    W.to = this.hear
    if (has(W, model)) return
    if (has(U, model)) { promote(); W.to = this.hear; return }
    ensureWorker(W, model)
  }
  /** once the first model is listening, the more accurate one downloads in U and takes over when it's ready */
  private fetchPending() {
    const m = this.pending
    this.pending = null
    if (!m || has(W, m)) return
    this.switch(m, "up")
    this.onlog?.("listening with " + name(W.model) + " for now; " + name(m) + " is downloading and takes over when it's ready")
  }
  private switch(m: WhisperModel, way: "up" | "down") {
    this.switching = way
    if (U.worker && !has(U, m)) { U.worker.terminate(); U = slot() }
    U.to = this.arrived
    if (!has(U, m)) ensureWorker(U, m)
    else if (U.ready) this.arrived({ type: "ready", model: m, ms: 0 })
  }
  // Falling behind: two finished sentences still waiting when the next one comes, twice in a row. This computer is too slow
  // for the model (an older graphics card, or a busy one), so the next quicker one takes over, and is used from the start
  // next time. Meanwhile the slow one keeps going, so nothing said is lost.
  private keepUp() {
    if (W.busy < 2) { this.behind = 0; return }
    if (++this.behind < 2 || !W.model || !this.dev || modelKey(W.model) === modelKey(MODELS.quick) || (U.worker && this.switching === "down")) return
    markSlow(W.model)
    const plan = modelPlan(this.dev, { quick: this.quick, ready: readyModels(), tooSlow: slowModels() })
    const next = plan.then ?? plan.start
    if (has(W, next)) return
    this.behind = 0; this.pending = null
    this.onlog?.("this computer fell behind with " + name(W.model) + "; switching to " + name(next))
    this.switch(next, "down")
  }

  // arrow functions: they are handed to the workers as their listeners
  private detected = (m: FromVad) => {
    if (!this.on) return
    if (m.type === "detector") this.onlog?.(m.silero ? "speech detector: Silero loaded" : "Silero couldn't load (" + m.error + "); listening by loudness")
    else this.feed(m.events)
  }
  // Moonshine's first guesses: shown like Whisper's. If it can't run here, first guesses come from Whisper as before.
  private guessed = (m: FromWorker) => {
    if (!this.on) return
    if (m.type === "ready") this.onlog?.("first guesses: Moonshine ready (" + m.ms + " ms)")
    else if (m.type === "error") { L.failed = true; this.onlog?.("Moonshine couldn't run (" + m.message + "); first guesses come from Whisper") }
    else if (m.type === "result") this.hear(m)
  }
  // the model in U: its download, then taking over from W
  private arrived = (m: FromWorker) => {
    if (!this.on) return
    const up = this.switching === "up"
    if (m.type === "progress") {
      if (m.total) this.onstatus?.("Listening on this device. A " + (up ? "more accurate" : "quicker") + " speech model is downloading in the background (" + mb(m.loaded) + " of " + mb(m.total) + " MB, once) and takes over when it's ready.")
    } else if (m.type === "ready") {
      const from = W.model
      promote(); W.to = this.hear
      this.onlog?.(name(W.model) + " takes over from " + name(from))
      this.onstatus?.(up ? "Listening on this device, with the more accurate speech model." : "Listening on this device, with a quicker speech model this computer keeps up with.")
    } else if (m.type === "error") {
      this.onlog?.(name(U.model) + " couldn't load (" + m.message + "); still listening with " + name(W.model))
      U.worker?.terminate(); U = slot()
    }
  }
  private hear = (m: FromWorker) => {
    if (!this.on) return
    if (m.type === "progress") { if (m.total) this.onstatus?.("Downloading the speech model: " + mb(m.loaded) + " of " + mb(m.total) + " MB. This happens once.") }
    else if (m.type === "ready") { this.onstatus?.("Listening on this device. Say a few sentences out loud."); this.fetchPending() }
    else if (m.type === "error") this.fail("whisper", m.message)
    else if (m.type === "result") {
      const k = m.id
      if (this.results[k]?.isFinal) return
      const text = cleanText(m.text, m.final ? this.speechMs[k] ?? 0 : 9999)
      if (!m.final && !text) return
      const words = text ? m.words.filter((x) => /[A-Za-z0-9]/.test(x.w) && !/^[[(*♪]/.test(x.w)) : []
      this.results[k] = { isFinal: m.final, 0: { transcript: text, words } }
      this.onresult?.({ resultIndex: k, results: this.results as unknown as SpeechResults })
    }
  }
}
