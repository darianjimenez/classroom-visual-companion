// Turns the microphone's stream into sentences for Whisper: brings the audio down to 16,000 samples a second, finds where
// the teacher is talking, and cuts at the pauses. Whisper works on whole stretches of audio, so this decides what it hears.
export const RATE = 16000
/** 32 ms: the window Silero reads */
export const FRAME = 512
const MS = FRAME / RATE * 1000

/** Brings the microphone's 48 or 44.1 kHz down to the 16 kHz Whisper reads, by averaging each run of samples. On paper a
 * proper low-pass filter is better (averaging lets some sound above 8 kHz fold back into the speech band), so one was tried
 * against it on recordings made to sound like a classroom. Whisper did worse with the filter: words wrong, averaging against
 * filtered, were 29% vs 38% with Whisper tiny and 6% vs 10% with Whisper small, and the best offline conversion scored like
 * the filter. Averaging also turns 4 to 8 kHz down a little, where a room's echo and hiss sit, and Whisper does better for
 * it. On clean speech they were the same. So: averaging, and the browser isn't asked to convert either. */
export class Resampler {
  private r: number; private t = 0; private sum = 0; private n = 0
  constructor(from: number) { this.r = from / RATE }
  push(x: Float32Array): Float32Array {
    if (this.r === 1) return x
    const out = new Float32Array(Math.ceil(x.length / this.r) + 1)
    let k = 0
    for (let i = 0; i < x.length; i++) {
      this.sum += x[i]; this.n++; this.t += 1
      if (this.t >= this.r) { out[k++] = this.sum / this.n; this.sum = 0; this.n = 0; this.t -= this.r }
    }
    return out.subarray(0, k)
  }
}

export type SegmentEvent =
  | { type: "speech" }
  | { type: "interim"; audio: Float32Array }
  | { type: "final"; audio: Float32Array; speechMs: number }

const SEGMENT = {
  /** quiet this long ends a sentence. Whisper gets a sentence wrong far more often when a pause mid-sentence ("we're gonna
   * talk about … the pyramids") cuts it in two: in a classroom recording (echo, pupils chatting), 0.6 s got 29% of words
   * wrong and 1.05 s 25%, and on clean speech 2.5% and 1.9%. Longer still runs sentences together (4% on clean at 1.2 s).
   * The words on screen while someone talks come from the first guesses, so waiting longer here doesn't hold them up. */
  endSilenceMs: 1050,
  /** kept from just before the talking starts, so the first sound isn't clipped */
  preRollMs: 300,
  /** shorter than this is a cough or a chair, not words */
  minSpeechMs: 250,
  /** a stretch with no pause is cut here, at its quietest moment in the last 3 seconds */
  maxMs: 12000,
  /** how often a sentence still being spoken is sent for a first guess (skipped while the model is still busy with the last
   * one), so its words show and its pictures can go up before it ends */
  interimMs: 300,
}

/** cuts a stream into the 32 ms frames the speech detectors read */
export class Framer {
  private f = new Float32Array(FRAME); private n = 0
  push(x: Float32Array): Float32Array[] {
    const out: Float32Array[] = []
    for (let i = 0; i < x.length; i++) {
      this.f[this.n++] = x[i]
      if (this.n === FRAME) { out.push(this.f); this.f = new Float32Array(FRAME); this.n = 0 }
    }
    return out
  }
}
/** how loud a frame is */
function rms(f: Float32Array) {
  let s = 0
  for (let i = 0; i < f.length; i++) s += f[i] * f[i]
  return Math.sqrt(s / f.length)
}
/** The simple detector: louder than the room. Used until the Silero model has loaded, or if it can't. Chairs, clicks and
 * the heating count as talking to it. */
export class Loudness {
  private floor = 0.002
  speech(f: Float32Array, talking: boolean) {
    const r = rms(f), loud = r > Math.max(0.005, this.floor * 2.5)
    // the room's own noise level, followed while nobody is talking
    if (!talking && !loud) this.floor = Math.max(0.0005, this.floor * 0.95 + r * 0.05)
    return loud
  }
}

export class Segmenter {
  private framer = new Framer(); private loudness = new Loudness()
  private loud = 0 // speech frames in a row, before talking is counted as started
  private pre: Float32Array[] = []
  private seg: Float32Array[] = []; private levels: number[] = []
  private inSpeech = false; private quietMs = 0; private speechMs = 0; private sinceInterim = 0

  get talking() { return this.inSpeech }
  /** audio, with loudness deciding what is speech */
  push(x: Float32Array): SegmentEvent[] {
    return this.framer.push(x).flatMap((f) => this.frame(f, this.loudness.speech(f, this.inSpeech)))
  }
  /** the end of listening: whatever was being said */
  flush(): SegmentEvent | null {
    const e = this.inSpeech && this.speechMs >= SEGMENT.minSpeechMs ? { type: "final" as const, audio: join(this.seg), speechMs: this.speechMs } : null
    this.reset(); return e
  }
  private reset() { this.seg = []; this.levels = []; this.inSpeech = false; this.quietMs = 0; this.speechMs = 0; this.sinceInterim = 0 }

  /** one frame, and whether a detector heard speech in it */
  frame(f: Float32Array, speech: boolean): SegmentEvent[] {
    const ev: SegmentEvent[] = [], level = rms(f)
    if (!this.inSpeech) {
      this.pre.push(f); this.levels.push(level)
      if (this.pre.length > SEGMENT.preRollMs / MS) { this.pre.shift(); this.levels.shift() }
      this.loud = speech ? this.loud + 1 : 0
      if (this.loud >= 2) {
        this.inSpeech = true; this.seg = this.pre; this.pre = []
        this.speechMs = 2 * MS; this.quietMs = 0; this.sinceInterim = 0
        ev.push({ type: "speech" })
      }
      return ev
    }
    this.seg.push(f); this.levels.push(level)
    if (speech) { this.speechMs += MS; this.quietMs = 0 } else this.quietMs += MS
    this.sinceInterim += MS
    if (this.quietMs >= SEGMENT.endSilenceMs) {
      if (this.speechMs >= SEGMENT.minSpeechMs) ev.push({ type: "final", audio: join(this.seg), speechMs: this.speechMs })
      this.reset(); this.loud = 0
      return ev
    }
    if (this.seg.length * MS >= SEGMENT.maxMs) {
      // no pause: cut at the quietest frame of the last 3 seconds and carry the rest on
      const from = Math.max(1, this.seg.length - Math.round(3000 / MS))
      let cut = from
      for (let i = from; i < this.seg.length; i++) if (this.levels[i] < this.levels[cut]) cut = i
      ev.push({ type: "final", audio: join(this.seg.slice(0, cut)), speechMs: this.speechMs })
      this.seg = this.seg.slice(cut); this.levels = this.levels.slice(cut)
      this.speechMs = this.seg.length * MS; this.sinceInterim = 0
      return ev
    }
    if (this.sinceInterim >= SEGMENT.interimMs) { this.sinceInterim = 0; ev.push({ type: "interim", audio: join(this.seg) }) }
    return ev
  }
}

function join(parts: Float32Array[]) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
  let k = 0
  for (const p of parts) { out.set(p, k); k += p.length }
  return out
}

// Whisper was trained on subtitles, so near-silence can come back as "Thank you." or "[BLANK_AUDIO]".
const STAGE = /\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪+/g
const GHOSTS = new Set(["", "you", "thank you", "thanks", "thank you for watching", "thanks for watching", "bye", "okay", "so"])
export function cleanText(text: string, speechMs: number): string {
  const t = String(text).replace(STAGE, " ").replace(/\s+/g, " ").trim()
  const bare = t.toLowerCase().replace(/[^a-z' ]/g, "").trim()
  if (!bare) return ""
  if (GHOSTS.has(bare) && speechMs < 1500) return ""
  return t
}
