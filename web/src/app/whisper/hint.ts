// What Whisper is told came just before. It copies the hint's wording and style, so the hint is always ordinary text: never a
// list of words, or it starts writing "Gregor, Mendel, studied".

/** Reading a script aloud: the sentence just read, this one and the next, as written. It fixes the names Whisper would hear as
 * everyday words ("Upon its square" is "A Punnett square" again), and in tests it didn't put script words into an aside the
 * teacher made, or into a cough. Follow-along only uses the words to keep its place, so a wrong guess can't draw a picture. */
export function scriptHint(sentences: string[], cur: number): string {
  return sentences.slice(Math.max(0, cur - 1), cur + 2).join(" ")
}

/** Just talk: the last things said, about 60 words, leaving out words Whisper wasn't sure of */
export function talkHint(said: string[], unsure: (word: string) => boolean): string {
  const words = said.join(" ").split(/\s+/).filter((w) => w && !unsure(w))
  return words.slice(-60).join(" ")
}
