// Silero VAD (MIT licence): a 2 MB model that tells speech from other sound. Loudness alone takes a chair scraping, a
// keyboard or the heating for talking, so sentences get cut in the wrong places; this hears voices.
import { AutoModel, Tensor, type PretrainedConfig } from "@huggingface/transformers"

export const SILERO = { id: "onnx-community/silero-vad", mb: 2 }
// its own advice: speech starts at 0.5 and carries on until the score falls below 0.35
const START = 0.5, STOP = 0.35

// Silero goes deaf after exact digital silence: 5 seconds of zeros before a noisy recording, and it missed nearly all the
// speech in the 20 seconds after (the same recording without them, it heard fine). Real microphones hiss, but noise
// suppression and noise gates (the browser's own, a headset's, the computer's voice isolation) can send exact zeros
// between sentences. So a frame that quiet gets an inaudible trace of noise, like a real microphone's, before Silero hears it.
let seed = 1
function isHush(f: Float32Array) {
  for (let i = 0; i < f.length; i++) if (Math.abs(f[i]) > 1e-3) return false
  return true
}
function dither(f: Float32Array): Float32Array {
  if (!isHush(f)) return f
  const g = new Float32Array(f.length)
  for (let i = 0; i < f.length; i++) { seed = (seed * 16807) % 2147483647; g[i] = f[i] + (seed / 2147483647 - 0.5) * 0.004 }
  return g
}
export async function loadSilero() {
  const model = await AutoModel.from_pretrained(SILERO.id, { config: { model_type: "custom" } as unknown as PretrainedConfig, dtype: "fp32" })
  const sr = new Tensor("int64", BigInt64Array.from([16000n]), [])
  const fresh = () => new Tensor("float32", new Float32Array(2 * 128), [2, 1, 128])
  let state = fresh(), talking = false, hush = 0
  return {
    /** one 512-sample frame at 16 kHz: is someone talking? */
    async speech(frame: Float32Array): Promise<boolean> {
      // after half a second or more of that silence, sound starts it afresh, as if it had just been switched on
      const quiet = isHush(frame)
      if (!quiet && hush >= 16) { state = fresh(); talking = false }
      hush = quiet ? hush + 1 : 0
      const out = await model({ input: new Tensor("float32", dither(frame), [1, frame.length]), sr, state })
      state = out.stateN
      const p = (out.output as Tensor).data[0] as number
      talking = p >= (talking ? STOP : START)
      return talking
    },
    reset() { state = fresh(); talking = false },
  }
}
