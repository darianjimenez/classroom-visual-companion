// Silero VAD (MIT licence): a 2 MB model that tells speech from other sound. Loudness alone takes a chair scraping, a
// keyboard or the heating for talking, so sentences get cut in the wrong places; this hears voices.
import { AutoModel, Tensor, type PretrainedConfig } from "@huggingface/transformers"

export const SILERO = { id: "onnx-community/silero-vad", mb: 2 }
// its own advice: speech starts at 0.5 and carries on until the score falls below 0.35
const START = 0.5, STOP = 0.35

export async function loadSilero() {
  const model = await AutoModel.from_pretrained(SILERO.id, { config: { model_type: "custom" } as unknown as PretrainedConfig, dtype: "fp32" })
  const sr = new Tensor("int64", BigInt64Array.from([16000n]), [])
  const fresh = () => new Tensor("float32", new Float32Array(2 * 128), [2, 1, 128])
  let state = fresh(), talking = false
  return {
    /** one 512-sample frame at 16 kHz: is someone talking? */
    async speech(frame: Float32Array): Promise<boolean> {
      const out = await model({ input: new Tensor("float32", frame, [1, frame.length]), sr, state })
      state = out.stateN
      const p = (out.output as Tensor).data[0] as number
      talking = p >= (talking ? STOP : START)
      return talking
    },
    reset() { state = fresh(); talking = false },
  }
}
