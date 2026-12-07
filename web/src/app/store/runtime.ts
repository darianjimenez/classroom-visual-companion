// Things that change many times a second, or that React never draws, live here rather than in the store.
import type { Sample } from "./claude.ts"
import type { Recognizer } from "./speech.ts"
import type { PlanItem, Scene } from "./types.ts"
import type { SceneItem } from "../../engine/index.js"

type Timer = ReturnType<typeof setTimeout>

/** a live picture, with what was said around it: read again as more is said */
export type LiveRecent = { text: string; words: string[]; subject: SceneItem | null; recent: Scene[]; diagram: Scene | null; after: string[]; found: string; sc: Scene }
export const rt = {
  // the loaded script, word by word, and where playback is
  sentences: [] as { text: string; tokens: string[] }[],
  words: [] as string[],
  wordMap: [] as { s: number; k: number; last: boolean }[],
  idx: 0, timer: undefined as Timer | undefined, scriptText: "", loaded: false,
  /** beats of the reading pace still to wait before the next sentence (a lesson's rest after each one) */
  resting: 0,
  // scenes worked out so far (by sentence and where they came from), and lesson-card icons
  cache: {} as Record<string, Scene>, icons: {} as Record<string, string[]>,
  // what has been on the board, so repeats can be left out
  skipped: {} as Record<number, boolean>, shownSigs: {} as Record<string, boolean>, shownWords: {} as Record<string, boolean>,
  wordsFor: {} as Record<number, Scene>, recent: [] as string[],
  frameCount: 0, active: null as { id: number | string; n: number } | null,
  settleTimer: undefined as Timer | undefined, recapTimer: undefined as Timer | undefined, popTimes: [] as number[],
  // Just talk
  liveQueue: [] as Scene[], liveTimer: undefined as Timer | undefined, lastLiveAt: 0, voiceSeq: 0,
  transcript: [] as string[], talkCtx: { words: [] as string[], subject: null as SceneItem | null, recent: [] as Scene[], diagram: null as Scene | null },
  pending: "", pendingTimer: undefined as Timer | undefined, pendingAt: 0,
  /** the phrase waiting to be drawn was cut off mid-sentence (the end of a longer one that stopped without a full stop) */
  pendingOpen: false,
  /** the phrase waiting is a time said on its own ("65 million years ago"): the pause before it, when it ended, and what kind
   * of time, until the pause after it shows which sentence it goes with */
  pendingTime: null as { key: number; before: number; end: number; kind: string } | null,
  /** a time that couldn't go with anything yet: it goes in front of what's said next */
  carry: "",
  /** when each sentence the recogniser is writing was first and last heard, by its number, and when the last one ended */
  heardFirst: {} as Record<number, number>, heardLast: {} as Record<number, number>, spokeEnd: 0,
  /** the recogniser's latest guess at each sentence not yet finished, by its number: the next one can start before the last
   * one's final version arrives */
  heard: {} as Record<number, string>,
  /** the last few pictures of the talk and what was said around them, read again as more is said */
  liveRecent: [] as LiveRecent[],
  /** the last sentence drawn and when, while a piece said after it can still join it ("the dinosaurs died out" … "after
   * getting hit by an asteroid") */
  lastDrawn: null as LiveRecent | null, lastDrawnAt: 0,
  /** …or the last sentence, if it put nothing up ("it has three digits" with the number already showing) */
  lastBlank: "",
  /** pictures put up from sentences still being said, by the recogniser's number for each (the next sentence can start before
   * the last one's final version arrives), and those of the phrase waiting to be drawn. scs: one for the words so far, or in a
   * flow chart one for each whole thought in them, in order (none where a thought had no picture) */
  early: {} as Record<number, { text: string; scs: (Scene | undefined)[] }>, pendingEarly: [] as Scene[],
  /** words of a sentence still being said that were already drawn, with the half sentence before it */
  used: {} as Record<number, string[]>,
  /** words the recogniser wasn't sure of, and until when that counts: they get no picture */
  doubt: {} as Record<string, number>,
  // Claude
  aiPlan: null as { script: string; scenes: (PlanItem | null)[] } | null,
  sample: null as Sample | null, planning: null as AbortController | null,
  // the microphone, and following along a script read aloud
  recognition: null as Recognizer | null, nativeFailed: false, micOk: false,
  /** Chrome's recogniser refused the phrases it was given to expect: it listens without them from now on */
  phrasesOff: false, restarts: [] as number[], restartTimer: undefined as Timer | undefined,
  follow: { on: false, processed: {} as Record<number, number>, miss: [] as string[] },
}
