// What Whisper is told to expect. Reading a script aloud, that's the lesson's own words (Punnett, Pangaea, photosynthesis),
// which it would otherwise hear as everyday ones; in Just talk, what was said just before.

// long words every lesson uses, which tell Whisper nothing
const COMMON = new Set(("because before another between without something everything important remember different " +
  "together usually really little people always called really through around school students everyone sometimes").split(" "))

/** the distinctive words of a script, in order: names, and words of six letters or more */
export function lessonWords(text: string, max = 40): string[] {
  const seen = new Set<string>(), out: string[] = []
  for (const raw of String(text).split(/\s+/)) {
    const w = raw.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, "").replace(/'s$/, "")
    const k = w.toLowerCase()
    if (!w || seen.has(k) || COMMON.has(k)) continue
    if (w.length >= 6 || (/^[A-Z]/.test(w) && w.length >= 3 && k !== "the")) { seen.add(k); out.push(w) }
    if (out.length >= max) break
  }
  return out
}

/** Whisper reads the hint as text that came before; a list of the lesson's words, then what was just said */
export function whisperHint(lesson: string[], before: string): string {
  return [lesson.length ? lesson.join(", ") + "." : "", before].filter(Boolean).join(" ")
}
