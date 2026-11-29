// Finds the sentences in the microphone's stream, in a worker of its own so it keeps up while Whisper is busy writing out the
// last one. Silero does the listening once it has loaded (2 MB, then cached); until then, or if it can't load, loudness does.
import { env } from "@huggingface/transformers"
import type { FromVad, ToVad } from "./protocol.ts"
import { Framer, Loudness, Segmenter } from "./segmenter.ts"
import { loadSilero } from "./silero.ts"

env.allowLocalModels = false
const post = (m: FromVad, transfer: Transferable[] = []) => self.postMessage(m, { transfer })

let vad: Awaited<ReturnType<typeof loadSilero>> | null = null
loadSilero().then((v) => { vad = v; post({ type: "detector", silero: true }) })
  .catch((err: Error) => post({ type: "detector", silero: false, error: err?.message || String(err) }))

let seg = new Segmenter(), framer = new Framer(), loud = new Loudness()
async function handle(m: ToVad) {
  if (m.type === "reset") { seg = new Segmenter(); framer = new Framer(); loud = new Loudness(); vad?.reset(); return }
  const events = []
  for (const f of framer.push(m.samples)) events.push(...seg.frame(f, vad ? await vad.speech(f) : loud.speech(f, seg.talking)))
  if (events.length) post({ type: "events", events }, events.flatMap((e) => ("audio" in e ? [e.audio.buffer] : [])))
}
// one message at a time, in order: the detector remembers what it heard
let queue = Promise.resolve()
self.onmessage = (e: MessageEvent<ToVad>) => { queue = queue.then(() => handle(e.data)).catch(() => {}) }
