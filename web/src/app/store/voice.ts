// The microphone: the browser's speech recogniser, and following along when the teacher reads the script aloud.
import { toast } from "sonner"
import { hideRecap, setBoardHeading, updateDots, updateProgress } from "./board.ts"
import { E, get, set } from "./core.ts"
import { finished, loadScript, needsReload, pause, stepCore } from "./playback.ts"
import { rt } from "./runtime.ts"
import { scriptHint, talkHint } from "../whisper/hint.ts"
import { WhisperRecognizer } from "../whisper/recognizer.ts"
import { ON_DEVICE, recognizerFor, voiceBlurb, type RecognizerClass } from "./speech.ts"
import { flushPending, forgetEarly, setLive, voiceInterim, voicePhrase } from "./talk.ts"
import type { AppData } from "./types.ts"

/** Settings → Live voice shows this log, to work out why the microphone isn't working */
function logVoice(msg: string) {
  set((s) => ({ voice: { ...s.voice, log: s.voice.log.concat(new Date().toTimeString().slice(0, 8) + "  " + msg).slice(-40) } }))
}
const setVoice = (patch: Partial<AppData["voice"]>) => set((s) => ({ voice: { ...s.voice, ...patch } }))
/** a word as follow-along compares it: lower case, no punctuation, no "'s" */
function normWord(w: string) { return String(w).toLowerCase().replace(/[^a-z0-9']/g, "").replace(/'s$/, "").replace(/'/g, "") }
/** the word heard is the script's word: the same, the same without a plural ending, or one the start of the other
 * ("photosynthesis" heard as "photosynth") */
function sameWord(a: string, b: string) {
  if (!a || !b) return false
  if (a === b) return true
  const st = (x: string) => x.replace(/(es|s)$/, "")
  if (st(a) === st(b)) return true
  return a.length >= 4 && b.length >= 4 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)
}

// ---------- follow-along: match what's spoken to the loaded script ----------
/** the script read up to word n: its scenes go up as they would have when played */
function followTo(n: number) {
  while (rt.idx < n && rt.idx < rt.words.length) stepCore()
  updateDots(); updateProgress()
  if (rt.idx >= rt.words.length) { finished(); toast("That's the end of the script.") }
}
/** a word heard while the teacher reads aloud: moves the place in the script to it, if it's just ahead */
function followWord(w: string) {
  const f = rt.follow
  if (!w || rt.idx >= rt.words.length) return
  // short words (the, a, of) only match right next to where we are, so they can't cause jumps
  const win = w.length <= 3 ? 2 : 8, lim = Math.min(rt.words.length, rt.idx + win)
  for (let p = rt.idx; p < lim; p++) if (sameWord(w, normWord(rt.words[p]))) { f.miss = []; followTo(p + 1); return }
  // lost our place (skipped a sentence, ad-libbed)? re-sync on two words in a row
  f.miss.push(w)
  if (f.miss.length > 4) f.miss.shift()
  if (f.miss.length >= 2) {
    const a = f.miss[f.miss.length - 2], lim2 = Math.min(rt.words.length - 1, rt.idx + 40)
    for (let p = rt.idx; p < lim2; p++) {
      if (sameWord(a, normWord(rt.words[p])) && sameWord(w, normWord(rt.words[p + 1]))) { f.miss = []; followTo(p + 2); return }
    }
  }
}

// ---------- what Whisper should expect, and words it wasn't sure of ----------
/** below this, Whisper is guessing: in tests "Peace" for "Bees" scored 0.25 and "Upon its" for "Punnett" 0.16, while 99% of
 * words it got right scored higher */
const DOUBT = 0.4
/** what Whisper is told came just before what it's hearing (whisper/hint.ts) */
function hint(): string {
  // reading aloud: the script around where the teacher is
  if (rt.follow.on && rt.sentences.length) {
    const cur = rt.idx < rt.words.length ? rt.wordMap[rt.idx].s : rt.sentences.length - 1
    return scriptHint(rt.sentences.map((s) => s.text), cur)
  }
  // Just talk: what was said just before
  return talkHint(rt.transcript.slice(-6), (w) => !!rt.doubt[E.normalize(w)])
}

// ---------- what Chrome's recogniser should expect ----------
// Recent Chrome can be told phrases to listen for. Whisper gets the script or the talk so far as a hint (above); Chrome gets
// the words in it that are names or terms, which an everyday guess gets wrong ("Punnett" heard as "upon it", "mitosis" as "my
// toes is"). Common words are left out: boosting them only makes them turn up where they weren't said.
type PhraseClass = new (phrase: string, boost?: number) => object
const Phrase = (window as Window & { SpeechRecognitionPhrase?: PhraseClass }).SpeechRecognitionPhrase
const OPENERS = new Set(["The", "A", "An", "In", "On", "At", "So", "And", "But", "When", "Then", "This", "That", "These", "Those", "After", "Before", "During", "Today", "Now", "Our", "My", "Your", "His", "Her", "Their", "Its"])
/** the names and terms in some text: capitalised words inside a sentence ("Gregor Mendel", "Nile") and long words */
export function termsIn(sentences: string[]): string[] {
  const out = new Set<string>()
  for (const s of sentences) {
    const ws = s.split(/\s+/).map((w) => w.replace(/^[^A-Za-z]+|[^A-Za-z']+$/g, ""))
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i]
      if (!w) continue
      // a run of capitalised words is one name: after the first word, or from it when the next is capitalised too ("Gregor
      // Mendel crossed…", but not "The Nile…")
      if (/^[A-Z][a-z]/.test(w) && (i > 0 || (/^[A-Z][a-z]/.test(ws[1] || "") && !OPENERS.has(w)))) {
        let j = i
        while (j + 1 < ws.length && /^[A-Z][a-z]/.test(ws[j + 1])) j++
        out.add(ws.slice(i, j + 1).join(" ")); i = j; continue
      }
      if (w.length >= 8) out.add(w.toLowerCase())
    }
  }
  return [...out]
}
/** the names and terms Chrome's recogniser is told to expect */
function expected(): string[] {
  // reading aloud: the script from a sentence back onwards; Just talk: what was said so far, without the words Whisper doubted
  if (rt.follow.on && rt.sentences.length) {
    const cur = rt.idx < rt.words.length ? rt.wordMap[rt.idx].s : 0
    return termsIn(rt.sentences.slice(Math.max(0, cur - 1)).map((s) => s.text)).slice(0, 60)
  }
  return termsIn(rt.transcript).filter((w) => !rt.doubt[E.normalize(w)]).slice(-40)
}

// ---------- the recogniser ----------
/** a recogniser, of the browser's kind or Whisper, wired to the store: what it hears goes to follow-along or to Just talk,
 * and when it stops by itself it is started again (unless it keeps stopping) */
function makeRecognizer(Rec: RecognizerClass) {
  const r = new Rec()
  r.continuous = true; r.interimResults = true; r.lang = "en-US"
  if (r instanceof WhisperRecognizer) { r.quick = get().prefs.quickVoice; r.hint = hint; r.onlog = logVoice }
  else if (Phrase && !rt.phrasesOff && "phrases" in r) {
    const ps = expected()
    try { if (ps.length) { r.phrases = ps.map((p) => new Phrase(p, 3)); logVoice("expecting: " + ps.slice(0, 12).join(", ") + (ps.length > 12 ? "…" : "")) } }
    catch { rt.phrasesOff = true }
  }
  r.onstatus = (msg) => {
    // download progress arrives many times a second: the log keeps only news
    if (msg === get().voice.status) return
    if (!/^Downloading/.test(msg)) logVoice(msg)
    setVoice({ status: msg })
    if (get().talk) setLive(msg)
  }
  r.onstart = () => logVoice(r instanceof WhisperRecognizer ? "on-device recognizer (Whisper) started" : "recognizer started")
  r.onaudiostart = () => {
    logVoice("audio capture started"); setVoice({ status: "Listening. Say a few sentences out loud." })
    if (get().talk) { setLive("Listening… start talking."); set({ talkBig: "Listening…" }) }
  }
  r.onspeechstart = () => logVoice("speech detected")
  // each finished sentence is used once: if results arrive out of order, the loop below passes ones it already handled
  const handled = new Set<number>()
  r.onresult = (e) => {
    let interim = ""
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (!e.results[i] || handled.has(i)) continue
      const t = e.results[i][0].transcript, fin = e.results[i].isFinal
      if (fin) handled.add(i)
      const unsure = (e.results[i][0].words || []).filter((x) => x.p < DOUBT).map((x) => x.w)
      if (fin) logVoice('final: "' + t.trim() + '"' + (unsure.length ? " (unsure: " + unsure.join(", ") + ")" : ""))
      if (rt.follow.on) {
        // use words as they're heard (not just after pauses); hold back the last interim word, it may still change
        const ws = t.split(/\s+/).map(normWord).filter(Boolean), done = rt.follow.processed[i] || 0
        const upto = fin ? ws.length : Math.max(done, ws.length - 1)
        for (let k = done; k < upto; k++) followWord(ws[k])
        rt.follow.processed[i] = Math.max(done, upto)
      } else if (fin) voicePhrase(t, unsure, i)
      else voiceInterim(i, t, unsure)
      if (!fin) interim += t
    }
    setVoice({ interim: interim ? "hearing: " + interim : "" })
    if (get().talk && interim) setLive("Hearing: " + interim)
  }
  r.onerror = (e) => {
    logVoice("error: " + e.error + (e.message ? " (" + e.message + ")" : ""))
    if (e.error === "no-speech" || e.error === "aborted") return
    const native = !(r instanceof WhisperRecognizer)
    // the phrases to expect are new: if anything goes wrong with them given, listen without them (the restart below), rather
    // than stop. Chrome's online service may only take them on the device ("phrases-not-supported")
    if (native && r.phrases?.length && !rt.phrasesOff) { rt.phrasesOff = true; logVoice("listening without the phrases to expect"); return }
    // The browser has a speech recogniser, but the service behind it won't work here: Brave and Opera have no Google service
    // ("network"), Arc and other Chromium browsers refuse it, and Safari does when Dictation is off ("not-allowed",
    // "service-not-allowed", with the microphone already allowed). Whisper on the device needs only the microphone.
    const refused = e.error === "network" || e.error === "service-not-allowed" || (e.error === "not-allowed" && rt.micOk)
    if (native && refused && ON_DEVICE) {
      logVoice("this browser's speech service won't work here (" + e.error + "); switching to on-device recognition")
      rt.nativeFailed = true; rt.recognition = null
      try { r.abort() } catch { /* already stopped */ }
      const msg = "This browser's speech service isn't available, so voice runs on this device instead."
      setVoice({ status: msg, onDevice: true })
      if (get().talk) setLive(msg)
      startRecognizer()
      return
    }
    stopListening(e.error === "not-allowed" && (!rt.micOk || !native)
      ? "Microphone access was blocked. Allow the microphone for this site (the icon at the left of the address bar), then try again."
      : e.error === "not-allowed" || e.error === "service-not-allowed"
      ? "The microphone works, but this browser won't turn speech into text here. In Safari, turn on Dictation (System Settings → Keyboard); or use Google Chrome."
      : e.error === "audio-capture" ? "No microphone audio. On a Mac, check System Settings → Privacy & Security → Microphone."
      : e.error === "network" ? "Couldn't reach Chrome's speech service. Brave, Opera and some other Chromium browsers don't include it. Use Google Chrome."
      : e.error === "whisper" ? "The speech model couldn't start" + (e.message ? " (" + e.message + ")" : "") + ". Check the internet connection the first time, then try again."
      : "Voice stopped (" + e.error + ").")
  }
  r.onend = () => {
    logVoice("recognizer ended"); setVoice({ interim: "" })
    if (!get().listening || rt.recognition !== r) return
    const now = Date.now()
    rt.restarts = rt.restarts.filter((t) => now - t < 10000); rt.restarts.push(now)
    if (rt.restarts.length > 6) { stopListening("Voice kept stopping right after starting. Open “Voice diagnostics” to see why."); return }
    clearTimeout(rt.restartTimer)
    rt.restartTimer = setTimeout(() => { if (get().listening) { logVoice("restarting"); startRecognizer() } }, 350)
  }
  return r
}
/** a new recogniser, listening */
function startRecognizer() {
  const Rec = recognizerFor(get().prefs, rt.nativeFailed)
  if (!Rec) return
  rt.follow.processed = {}; forgetEarly()
  rt.recognition = makeRecognizer(Rec)
  try { rt.recognition.start() } catch (err) {
    const name = (err as Error).name
    logVoice("start() threw: " + name); stopListening("Couldn't start speech recognition (" + name + ").")
  }
}
/** the microphone on: asks for it first, then starts the recogniser. With a script and follow-along on, it reads along;
 * otherwise what's said is drawn as in Just talk */
export function startListening() {
  if (!recognizerFor(get().prefs, rt.nativeFailed)) return
  pause(); rt.restarts = []
  set({ listening: true })
  rt.follow.on = !get().talk && !!(get().prefs.follow && get().script.trim())
  rt.follow.miss = []
  if (rt.follow.on) { if (needsReload() || rt.idx >= rt.words.length) loadScript(); hideRecap() }
  if (!get().talk) {
    set({ start: { ...get().start, mode: rt.follow.on ? "reading" : "listening" }, heading: { ...get().heading, tag: "Live", color: "var(--live)" } })
  }
  setVoice({ status: "Asking for the microphone…" })
  logVoice("requesting microphone; secure: " + window.isSecureContext + "; framed: " + (window.top !== window.self))
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { startRecognizer(); return }
  navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
    logVoice("microphone granted"); rt.micOk = true
    stream.getTracks().forEach((t) => t.stop())
    if (get().listening) { setVoice({ status: "Starting…" }); startRecognizer() }
  }).catch((err: Error) => {
    logVoice("getUserMedia failed: " + err.name); rt.micOk = false
    stopListening(err.name === "NotAllowedError" ? "Microphone access was blocked. Allow the microphone for this site (the icon at the left of the address bar), then try again."
      : err.name === "NotFoundError" ? "No microphone found." : "Couldn't open the microphone (" + err.name + ").")
  })
}
/** the microphone off. msg: why it stopped, if it wasn't the teacher's choice */
export function stopListening(msg?: string) {
  set({ listening: false }); clearTimeout(rt.restartTimer)
  flushPending(); forgetEarly()
  const r = rt.recognition
  rt.recognition = null
  if (r) { try { r.abort() } catch { /* already stopped */ } }
  setVoice({ interim: "", status: msg || voiceBlurb(get().prefs, get().voice.onDevice) })
  if (msg) logVoice("stopped: " + msg)
  rt.follow.on = false
  if (get().talk) {
    set({ talkBig: "Tap the microphone to talk" })
    setLive(msg ? msg + " You can type sentences below instead." : "Microphone off. Press the microphone to talk again, or type below.", !!msg)
    return
  }
  setBoardHeading()
  if (msg) toast(/blocked/i.test(msg) ? "The microphone is blocked" : "Voice stopped", { description: "Settings → Live voice explains why." })
}
/** "Read it aloud" on the board: follow along the script */
export function readAloud() { set((s) => ({ prefs: { ...s.prefs, follow: true } })); startListening() }
/** the microphone button on the board */
export const voiceButton = () => (get().listening ? stopListening() : startListening())
