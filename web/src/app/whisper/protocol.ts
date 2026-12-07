// What the app and its two workers say to each other (worker.ts runs a speech model, vad-worker.ts finds the sentences), and
// which model a device gets.
import type { SegmentEvent } from "./segmenter.ts"
import type { HeardWord } from "./transcribe.ts"

export type WhisperModel = {
  id: string
  device: "webgpu" | "wasm"
  dtype: Record<string, "fp32" | "fp16" | "q8" | "q4">
  /** megabytes downloaded the first time */
  mb: number
  /** for first guesses only: no hint, no confidence, but fast on a few seconds of speech */
  live?: boolean
}

// Words wrong on six test recordings made to sound like a classroom (the room's echo, pupils chatting, a laptop microphone
// a few metres away), and on the same recordings clean, with each model given the app's hint:
//   tiny 25% / 1.9%   base 16% / 2.8%   small 6% / 0.9%   (distil-small 38%: it was trained without the hint, and fails on it)
// Time for a 3–6 second sentence in the browser on a 2024 MacBook: tiny 1.1 s; base 2.6 s, or 0.9–1.4 s on the graphics card
// (WebGPU); small 2–3.5 s on the graphics card, but 9–12 s with its 8-bit encoder (the card unpacks it on every run) and far
// too slow without a graphics card. So small is used where the graphics card does 16-bit sums, and base elsewhere (ladder).
export const MODELS = {
  quick: { id: "onnx-community/whisper-tiny.en", device: "wasm", dtype: { encoder_model: "q8", decoder_model_merged: "q8" }, mb: 41 },
  accurate: { id: "onnx-community/whisper-base.en", device: "wasm", dtype: { encoder_model: "q8", decoder_model_merged: "q8" }, mb: 77 },
  accurateGpu: { id: "onnx-community/whisper-base.en", device: "webgpu", dtype: { encoder_model: "fp32", decoder_model_merged: "q8" }, mb: 136 },
  mostAccurate: { id: "onnx-community/whisper-small.en", device: "webgpu", dtype: { encoder_model: "fp16", decoder_model_merged: "q8" }, mb: 334 },
} satisfies Record<string, WhisperModel>

/** what this computer can run: a graphics card (WebGPU), and whether it does 16-bit sums */
export type Device = { gpu: boolean; f16: boolean }
/** how a model is remembered between visits (base runs on the graphics card or the processor: two entries) */
export const modelKey = (m: WhisperModel) => m.id + "|" + m.device

/** the models worth trying on this computer, most accurate first: small needs a graphics card that does 16-bit sums, base
 * runs on any graphics card or (more slowly) on the processor, and tiny keeps up anywhere */
export function ladder(d: Device): WhisperModel[] {
  return d.gpu ? (d.f16 ? [MODELS.mostAccurate, MODELS.accurateGpu, MODELS.quick] : [MODELS.accurateGpu, MODELS.quick]) : [MODELS.accurate, MODELS.quick]
}

/** Which model listens. The most accurate one this computer keeps up with, unless the teacher asked for the small download.
 * One that hasn't been downloaded yet would keep the teacher waiting (up to 334 MB), so tiny listens first and the better
 * one takes over once it has arrived. ready: the models this browser has loaded before (its cache has them); tooSlow: the
 * ones this computer fell behind with. start: listens from the first sentence; then: takes over once downloaded */
export function modelPlan(d: Device, o: { quick: boolean; ready: string[]; tooSlow: string[] }): { start: WhisperModel; then: WhisperModel | null } {
  const best = o.quick ? MODELS.quick : ladder(d).find((m) => !o.tooSlow.includes(modelKey(m))) ?? MODELS.quick
  if (best === MODELS.quick || o.ready.includes(modelKey(best))) return { start: best, then: null }
  return { start: MODELS.quick, then: best }
}

// Moonshine (MIT licence) for the first guesses while the teacher is still talking. Whisper pads every piece to 30 seconds,
// so a guess at one second of speech costs as much as a whole sentence; Moonshine's cost follows the audio. Timed on the
// same machine: a guess at 1 to 4 seconds of speech took 50–110 ms, against Whisper's 200–270 ms. It can't be given the
// lesson's words or say how sure it is, so the finished sentence still goes to Whisper.
export const LIVE_MODEL: WhisperModel = { id: "onnx-community/moonshine-tiny-ONNX", device: "wasm", dtype: { encoder_model: "q8", decoder_model_merged: "q8" }, mb: 28, live: true }

export type ToWorker =
  | { type: "load"; model: WhisperModel }
  | { type: "run"; id: number; audio: Float32Array; final: boolean; hint: string }

export type FromWorker =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready"; model: WhisperModel; ms: number }
  | { type: "result"; id: number; text: string; words: HeardWord[]; final: boolean; ms: number }
  | { type: "error"; message: string }

// the speech detector's worker: microphone audio in (16 kHz), sentences out
export type ToVad = { type: "audio"; samples: Float32Array } | { type: "reset" }
export type FromVad = { type: "events"; events: SegmentEvent[] } | { type: "detector"; silero: boolean; error?: string }
