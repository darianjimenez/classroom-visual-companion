// Speech recognition on the device, with Whisper, for browsers without Chrome's speech service (Safari, Firefox, Brave) or
// for teachers who'd rather the audio stayed in the room. It looks like the browser's own recogniser to the rest of the app.
import type { Recognizer, SpeechResults } from "../store/speech.ts"
import { LIVE_MODEL, MODELS, type FromVad, type FromWorker, type ToVad, type WhisperModel } from "./protocol.ts"
import { cleanText, Resampler, type SegmentEvent } from "./segmenter.ts"
import type { HeardWord } from "./transcribe.ts"

type Nav = Navigator & { gpu?: { requestAdapter(): Promise<{ features: { has(f: string): boolean } } | null> } }

/** does this browser have what on-device recognition needs? */
export const whisperSupported = () =>
  typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && typeof AudioWorkletNode !== "undefined" &&
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia

// "More accurate voice": Whisper small on a graphics card that does 16-bit sums, base on any other graphics card, and base on
// the processor without one (small would fall far behind there)
async function chooseModel(accurate: boolean): Promise<WhisperModel> {
  if (!accurate) return MODELS.quick
  try {
    const g = (navigator as Nav).gpu, a = g ? await g.requestAdapter() : null
    if (a) return a.features.has("shader-f16") ? MODELS.mostAccurate : MODELS.accurateGpu
  } catch { /* no WebGPU */ }
  return MODELS.accurate
}

// ---------- the workers, kept between listening sessions so the models load once ----------
// W: Whisper, for finished sentences (and first guesses until L is ready). L: Moonshine, for fast first guesses.
type Slot = { worker: Worker | null; model: WhisperModel | null; ready: boolean; busy: number; to: ((m: FromWorker) => void) | null; failed: boolean }
const slot = (): Slot => ({ worker: null, model: null, ready: false, busy: 0, to: null, failed: false })
const W = slot(), L = slot()
function ensureWorker(S: Slot, model: WhisperModel) {
  if (S.worker && S.model && S.model.id === model.id && S.model.device === model.device) return
  S.worker?.terminate()
  S.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })
  S.model = model; S.ready = false; S.busy = 0
  S.worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data
    if (m.type === "ready") S.ready = true
    if (m.type === "result") S.busy = Math.max(0, S.busy - 1)
    // the model didn't load (a dropped download): start afresh next time rather than keep a worker with no model
    if (m.type === "error" && !S.ready) { S.worker?.terminate(); S.worker = null; S.model = null }
    S.to?.(m)
  }
  S.worker.onerror = (e) => { S.to?.({ type: "error", message: e.message || "the speech worker stopped" }); S.worker?.terminate(); S.worker = null; S.model = null }
  S.worker.postMessage({ type: "load", model })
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

export class WhisperRecognizer implements Recognizer {
  continuous = true; interimResults = true; lang = "en-US"
  /** the larger, slower, more accurate model */
  accurate = false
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
    if (L.to === this.guessed) L.to = null
    if (V.to === this.detected) { V.to = null; toVad({ type: "reset" }) }
    this.stream?.getTracks().forEach((t) => t.stop())
    this.ctx?.close().catch(() => {})
    this.stream = null; this.ctx = null
    this.onend?.()
  }

  private fail(error: string, message?: string) { this.onerror?.({ error, message }); this.abort() }

  private async begin() {
    const model = await chooseModel(this.accurate)
    W.to = this.hear
    ensureWorker(W, model)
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
      else { this.speechMs[this.seq] = e.speechMs; run(W, this.seq++, e.audio, true, this.hint()) }
    }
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
  private hear = (m: FromWorker) => {
    if (!this.on) return
    if (m.type === "progress") { if (m.total) this.onstatus?.("Downloading the speech model: " + mb(m.loaded) + " of " + mb(m.total) + " MB. This happens once.") }
    else if (m.type === "ready") this.onstatus?.("Listening on this device. Say a few sentences out loud.")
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
