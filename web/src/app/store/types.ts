// The store's state and actions, as the components see them.
import type { Extra, OwnCard, PlanItem, Scene, SceneItem } from "../../engine/index.js"
import type { Lesson, Visual } from "../../engine/lessons.js"
import type { Choice } from "../visuals/storyboard.ts"
import type { AccountState, Entry, Provider } from "./account.ts"

export type { AccountState, Choice, Entry, Extra, Lesson, OwnCard, PlanItem, Provider, Scene, SceneItem, Visual }

/** A scene on the board. n counts up from 1; si is its sentence in the script, or -1 for live talk and diagrams. */
export type Frame = {
  n: number; si: number; scene: Scene; svg: string; done: boolean
  /** when a later sentence changed this picture (Just talk), so the board can show it was corrected */
  revised?: number
}
export type TickerWord = { t: string; hit: boolean; unsure: boolean; id: number }
export type Prefs = {
  speed: number; pauseEach: boolean; drawMode: "new" | "all"; calm: boolean; labels: boolean
  tickerOn: boolean; unsure: boolean; autoRecap: boolean; follow: boolean
  /** seconds each picture stays up in Just talk before the next one (without the flow chart) */
  liveSeconds: number
  /** Just talk's scenes so far build into a flow chart under the picture, and each picture goes up the moment it's heard
   * (off: a strip of earlier pictures, and each waits for the last to have had its time) */
  flow: boolean
  /** recognise speech on this device with Whisper, even where Chrome's online service is available */
  onDevice: boolean
  /** on-device voice keeps to Whisper's small model (41 MB), instead of the most accurate one this computer keeps up with */
  quickVoice: boolean
}
/** the settings that are on or off */
export type Toggle = { [K in keyof Prefs]: Prefs[K] extends boolean ? K : never }[keyof Prefs]
export type Panel = "script" | "settings" | "pictures" | "account" | null
export type WordNow = { kind: "off" | "icon" | "emoji" | "symbol" | "unsure" | "none"; text: string; icon?: string; emoji?: string; sym?: string }
export type Heading = { tag: string; color: string; title: string }
export type StartCard = { mode: "ready" | "reading" | "listening"; icons: string[]; title: string; meta: string; hasScript: boolean }
export type Dot = { done: boolean; current: boolean; hasScene: boolean }
/** the four ways in, from the guide */
export type Way = "talk" | "play" | "step" | "read"
/** one sentence of the storyboard the Lesson panel shows before class */
export type StoryboardRow = {
  /** its number, from 1 */
  n: number
  text: string
  /** what the teacher chose for it, if they did */
  choice: Choice | null
  /** the picture it shows, if it's one of the teacher's */
  image: string | null
  /** the card's words, if it shows a word card: what the teacher can edit */
  card: OwnCard | null
  svg: string
}

export interface AppData {
  // lessons and the script
  mine: Lesson[]; extra: Extra
  lessonId: string | null; filter: string; query: string; script: string; saveTitle: string
  /** the teacher's own pictures for the lesson being written, and what they chose for some sentences (store/visuals.ts) */
  visuals: Visual[]; chosen: Record<number, Choice>
  /** the home screen is showing: three ways to start and the teacher's own lessons, nothing on the board yet. The app opens on it
   * (after the first visit's tour), and the logo goes back to it */
  home: boolean
  // the board
  heading: Heading; start: StartCard
  stage: "empty" | "hero" | "recap"
  frames: Frame[]; viewing: number | null; activeN: number | null; revealAt: number; heroMode: "" | "enter" | "history" | "settled"
  recapOpen: boolean; recap: { title: string; restartLabel: string; canSave: boolean }
  ticker: TickerWord[]; dots: Dot[]
  /** words heard but not drawn yet: the sentence still being said, and one waiting for what comes next */
  hearing: string
  count: { cur: number; total: number; done: boolean } | null; progress: string; paceStat: number
  fullscreen: boolean; omVersion: number
  // playback, Just talk and the microphone
  playing: boolean; listening: boolean; talk: boolean; boardIsTalk: boolean; lastTalk: string[]
  live: { msg: string; miss: boolean }; talkBig: string
  source: { kind: "rule" | "cur" | "ai" | "own"; msg: string }; wordCount: { words: number; sentences: number }; unsureWords: string[]
  prefs: Prefs
  /** onDevice: the browser's own speech service refused, so voice runs on this device this visit */
  voice: { supported: boolean; status: string; interim: string; log: string[]; onDevice: boolean }
  ai: { available: boolean; status: string; planning: boolean; useAi: boolean }
  // the teacher's account, and the classes they taught while signed in (newest first)
  account: AccountState; history: Entry[]
  // panels and dialogs
  panel: Panel; guideOpen: boolean; commandOpen: boolean
  /** the intro tour's step, or null when it isn't showing. It shows on every visit until it has been gone through to the end or
   * skipped */
  intro: number | null
  /** the tour has been gone through to the end, or skipped, on this device */
  introDone: boolean
  wordDialog: { open: boolean; word: string; now: WordNow | null; overridden: boolean }
}

export interface Actions {
  init(): void
  // lessons
  lessonIcons(L: Lesson): string[]
  allLessons(): Lesson[]
  selectLesson(L: Lesson): void
  setFilter(filter: string): void
  setQuery(query: string): void
  deleteLesson(L: Lesson): void
  newLesson(): void
  setScript(script: string): void
  setSaveTitle(title: string): void
  /** a new lesson; update: save over the teacher's own lesson that is open */
  saveLesson(update?: boolean): void
  importScript(file: File): void
  // the teacher's own pictures and the storyboard
  addVisuals(files: File[]): void
  renameVisual(id: string, name: string): void
  removeVisual(id: string): void
  chooseScene(n: number, choice: Choice | null): void
  storyboard(): { rows: StoryboardRow[]; unplaced: string[]; crowded: string[] }
  // playback and the board
  play(): void
  pause(): void
  togglePlay(): void
  start(): void
  restart(): void
  nextSentence(): void
  prevScene(): void
  viewFrame(n: number): void
  viewSentence(i: number): void
  toggleRecap(): void
  hideRecap(): void
  recapRestart(): void
  recapSave(): void
  toggleFullscreen(): void
  // Just talk and the microphone
  enterTalk(): void
  exitTalk(showSlides?: boolean): void
  micToggle(): void
  readAloud(): void
  voiceButton(): void
  talkOrb(): void
  sayTyped(text: string): void
  sayExample(text: string): void
  finishTalk(): void
  // settings and pictures
  setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): void
  showDiagram(key: string, title: string): void
  startWithDiagram(key: string, title: string): void
  openWord(raw: string): void
  closeWord(): void
  setWordPicture(word: string, value: string | null): void
  addWord(word: string, emoji: string): boolean
  removeWord(word: string): void
  resetWords(): void
  // the teacher's account
  signIn(provider: Provider): void
  signOut(): void
  deleteAccount(): void
  openFromHistory(entry: Entry): void
  // Claude
  setUseAi(useAi: boolean): void
  planWithClaude(): void
  // panels and dialogs
  openPanel(panel: Exclude<Panel, null>): void
  closePanel(): void
  showLessons(): void
  /** the logo: the home screen, with nothing playing, open or chosen (what was being worked on is saved first) */
  goHome(): void
  /** a way in from the home screen: Just talk, the lesson list (or My lessons), a new script, or the Welcome to Plato lesson,
   * playing */
  enterApp(how: "talk" | "lessons" | "mine" | "write" | "welcome"): void
  openGuide(): void
  closeGuide(): void
  /** the intro tour: from the start (the guide's "Take the tour"), to a step, and finished (its last step's button, or
   * "Skip tour") */
  startIntro(): void
  setIntro(step: number): void
  finishIntro(): void
  setCommandOpen(open: boolean): void
  tryWay(how: Way): void
}

export interface AppState extends AppData {
  actions: Actions
}
