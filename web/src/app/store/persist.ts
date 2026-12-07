// What the app remembers on this device: the teacher's settings, saved lessons and word pictures, and when they're signed in,
// their class history, who it all belongs to, and changes not yet in their account (store/account.ts).
import type { Extra, Prefs } from "./types.ts"

// localStorage keys. "cvc" is from the app's first name, Classroom Visual Companion; the names stay so nothing saved is lost.
export const KEYS = {
  /** the teacher's word pictures (types.ts Extra) */
  extra: "cvc-extra-words-v4",
  /** lessons the teacher saved */
  mine: "cvc-my-lessons-v1",
  /** settings */
  prefs: "cvc-prefs-v2",
  /** settings from the original single-file app, read once if there are no newer ones */
  oldPrefs: "cvc-prefs-v1",
  /** the guide has been seen, so it doesn't open by itself again */
  help: "cvc-help-seen-v1",
  /** the intro tour was gone through to the end or skipped; until then it opens on every visit */
  intro: "cvc-intro-done-v1",
  /** signed in: the classes taught (account/sync.ts Entry) */
  history: "cvc-history-v1",
  /** signed in: which teacher the things on this device belong to */
  owner: "cvc-owner-v1",
  /** signed in: changes not yet in the account */
  outbox: "cvc-outbox-v1",
}
/** word pictures every teacher starts with */
export const EXTRA_DEFAULTS: Extra = { animal: "🐾", switch: "🔘", soil: "🟫", friction: "🌀", weather: "⛅", game: "🎲", sport: "⚽", smile: "😊", dance: "💃", mud: "🟤" }

/** what is saved under key, or the fallback if there's nothing (or it can't be read) */
export function load<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); if (raw) { const v = JSON.parse(raw); if (v && typeof v === "object") return v } } catch { /* unreadable: use the fallback */ }
  return fallback
}
export function save(key: string, val: unknown) { try { localStorage.setItem(key, JSON.stringify(val)) } catch { /* storage full or blocked */ } }
export function drop(key: string) { try { localStorage.removeItem(key) } catch { /* blocked */ } }

const DEFAULT_PREFS: Prefs = { speed: 130, pauseEach: false, drawMode: "new", calm: false, labels: true, tickerOn: true, unsure: false, autoRecap: true, follow: true, liveSeconds: 4, flow: true, onDevice: false, quickVoice: false }
/** the settings this device remembers (or the first version of the app saved), with the defaults for any it doesn't */
export function loadPrefs(): Prefs {
  const p = load<Partial<Prefs> | null>(KEYS.prefs, null)
  // "More accurate voice" (off unless turned on) became the default: the setting it left behind is dropped
  if (p) { const m = { ...DEFAULT_PREFS, ...p } as Prefs & { accurateVoice?: boolean }; delete m.accurateVoice; return m }
  // settings saved by the previous version of the app
  const o = load<Record<string, unknown>>(KEYS.oldPrefs, {})
  const m = { ...DEFAULT_PREFS }
  if ("speedSlider" in o) m.speed = Number(o.speedSlider) || DEFAULT_PREFS.speed
  if ("pauseEach" in o) m.pauseEach = !!o.pauseEach
  if ("drawMode" in o) m.drawMode = o.drawMode as Prefs["drawMode"]
  if ("calmToggle" in o) m.calm = !!o.calmToggle
  if ("labelsToggle" in o) m.labels = !!o.labelsToggle
  if ("tickerToggle" in o) m.tickerOn = !!o.tickerToggle
  if ("unsureToggle" in o) m.unsure = !!o.unsureToggle
  if ("recapToggle" in o) m.autoRecap = !!o.recapToggle
  if ("followToggle" in o) m.follow = !!o.followToggle
  return m
}
