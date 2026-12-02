// One stretch of speech to text with Whisper, with two things the plain pipeline doesn't give: a hint of the words the lesson
// uses (Whisper reads it as the text that came before), and how sure it was of each word.
import { LogitsProcessor, LogitsProcessorList, type AutomaticSpeechRecognitionPipeline, type Tensor } from "@huggingface/transformers"

export type HeardWord = { w: string; p: number }
export type Heard = { text: string; words: HeardWord[] }

/** Whisper reads at most 223 tokens of earlier text; a short hint helps most and costs least */
const HINT_TOKENS = 120

// Records, for each word Whisper picks, the probability it gave that choice. It sees the scores after Whisper's own rules
// (banned tokens, no timestamps), so the probability is of the choice actually made.
class Confidence extends LogitsProcessor {
  probs: number[] = []
  private last: Float32Array | null = null
  _call(ids: bigint[][], logits: Tensor) {
    const row = ids[0]
    if (this.last) this.probs.push(prob(this.last, Number(row[row.length - 1])))
    this.last = Float32Array.from((logits as unknown as Tensor[])[0].data as Float32Array)
    return logits
  }
  /** the last token chosen, which no later step saw */
  end(id: number) { if (this.last) this.probs.push(prob(this.last, id)); this.last = null }
}
// Whisper can get stuck repeating itself ("he was like, he was like, …" to the end of a 5-second sentence). The library's own
// guard against repeats also counts the hint, so it would forbid writing the very sentence being read aloud; this one only
// looks at what Whisper has written for this piece, and forbids the word that would repeat a run of five.
const LOOP = 5
/** the tokens that would make the last LOOP tokens a run already written */
export function repeatBans(gen: number[], run = LOOP): number[] {
  const n = gen.length, out: number[] = []
  for (let i = 0; i + run - 1 < n; i++) {
    let same = true
    for (let k = 0; k < run - 1 && same; k++) same = gen[i + k] === gen[n - run + 1 + k]
    if (same) out.push(gen[i + run - 1])
  }
  return out
}
class NoLoop extends LogitsProcessor {
  private from: number
  constructor(from: number) { super(); this.from = from }
  _call(ids: bigint[][], logits: Tensor) {
    const scores = (logits as unknown as Tensor[])[0].data as Float32Array
    for (const t of repeatBans(ids[0].slice(this.from).map(Number))) scores[t] = -Infinity
    return logits
  }
}
function prob(scores: Float32Array, id: number) {
  let max = -Infinity
  for (let i = 0; i < scores.length; i++) if (scores[i] > max) max = scores[i]
  if (!isFinite(scores[id])) return 0
  let sum = 0
  for (let i = 0; i < scores.length; i++) sum += Math.exp(scores[i] - max)
  return Math.exp(scores[id] - max) / sum
}

export async function transcribe(asr: AutomaticSpeechRecognitionPipeline, audio: Float32Array, hint = ""): Promise<Heard> {
  const gc = asr.model.generation_config as unknown as Record<string, number>
  const start = [gc.decoder_start_token_id, gc.no_timestamps_token_id]
  let prefix = start
  const h = hint.replace(/\s+/g, " ").trim()
  if (h) {
    const ids = asr.tokenizer.encode(" " + h, { add_special_tokens: false }).slice(-HINT_TOKENS)
    prefix = [gc.prev_sot_token_id, ...ids, ...start]
  }
  const { input_features } = await asr.processor(audio)
  // the guard first, so the confidence is of the word actually written
  const conf = new Confidence(), processors = new LogitsProcessorList()
  processors.push(new NoLoop(prefix.length)); processors.push(conf)
  // fast speech is about 4 words (6 tokens) a second: room for that, and no room to ramble on
  const maxTokens = Math.min(200, Math.ceil(audio.length / 16000 * 8) + 12)
  // decoder_input_ids isn't in the library's types, but Whisper's generate reads it: it's how a prompt goes in
  const out = (await asr.model.generate({
    inputs: input_features, decoder_input_ids: prefix, logits_processor: processors, max_new_tokens: maxTokens,
  } as unknown as Parameters<typeof asr.model.generate>[0])) as Tensor
  const all = Array.from(out.data as BigInt64Array, Number)
  conf.end(all[all.length - 1])
  // the tokens Whisper wrote, and the probability of each (probs[0] is the first token after the prefix)
  const toks = all.slice(prefix.length), probs = conf.probs
  const words: HeardWord[] = []
  toks.forEach((t, k) => {
    if (t >= gc.eos_token_id) return // end of text and other special tokens
    const piece = asr.tokenizer.decode([t])
    const p = probs[k] ?? 1
    if (!words.length || /^\s/.test(piece)) words.push({ w: piece.trim(), p })
    else { const last = words[words.length - 1]; last.w += piece; last.p = Math.min(last.p, p) }
  })
  return { text: words.map((x) => x.w).filter(Boolean).join(" "), words: words.filter((x) => x.w) }
}
