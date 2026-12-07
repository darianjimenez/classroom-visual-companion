// The app's state and behaviour. React draws what is in the store (components/app/), and calls its actions; the parts in
// this folder do the work:
//   scenes.ts    which scene each sentence gets
//   board.ts     the board: heading, scenes as they go up, the storyboard, the spoken-word line, the progress dots
//   playback.ts  playing a lesson, or stepping through it
//   talk.ts      Just talk, where each idea spoken or typed becomes a picture
//   flow.ts      Just talk's flow chart under the picture: the scenes as boxes joined by what was said between them
//   voice.ts     the microphone, and following along a script read aloud
//   speech.ts    which speech recogniser this browser gets (its own, or Whisper on the device)
//   lessons.ts   the lesson list and the script
//   visuals.ts   the teacher's own pictures for a lesson, and the storyboard made with them before class
//   pictures.ts  settings, word pictures and diagrams
//   claude.ts    planning scenes with Claude
//   account.ts   signing in, and keeping the teacher's lessons, settings and class history in their account
//   ui.ts        full screen, panels, the guide
// and what they share:
//   types.ts     the state and the actions, as the components see them
//   core.ts      the store itself (get, set), the picture engine and fixed lists
//   runtime.ts   working state React never draws (timers, the loaded script, what has been shown)
//   persist.ts   what is remembered on this device
//   text.ts      small helpers: splitting sentences, plurals, ids, bringing the board into view
// The parts call each other directly (board.ts → account.ts → lessons.ts …); this file only puts them together.
import { create } from "zustand"
import { ACCOUNT_START, deleteAccount, initAccount, openFromHistory, signIn, signOut } from "./account.ts"
import { hideRecap, refreshFrames, setBoardHeading, toggleRecap, updatePace, viewFrame, viewSentence } from "./board.ts"
import { initSample, planWithClaude, setUseAi } from "./claude.ts"
import { BASE, E, LESSONS, bind, get, set } from "./core.ts"
import { deleteLesson, leaving, newLesson as newLessonNow, recapSave, saveLesson, selectLesson, setScript } from "./lessons.ts"
import { EXTRA_DEFAULTS, KEYS, load, loadPrefs, save } from "./persist.ts"
import { addWord, closeWord, openWord, removeWord, resetWords, setPref, setWordPicture, showDiagram, startWithDiagram } from "./pictures.ts"
import { nextSentence, pause, play, prevScene, restart, start, togglePlay } from "./playback.ts"
import { allLessons, lessonIcons, renderUnsure, updateSource } from "./scenes.ts"
import { canListen, voiceBlurb } from "./speech.ts"
import { enterTalk, exitTalk, finishTalk, micToggle, recapRestart, sayExample, sayTyped, talkOrb } from "./talk.ts"
import type { Actions, AppData, AppState, Extra, Lesson } from "./types.ts"
import { closeGuide, closePanel, enterApp, finishIntro, goHome, openGuide, openPanel, setCommandOpen, setIntro, showLessons, startIntro, syncFullscreen, toggleFullscreen, tryWay } from "./ui.ts"
import { addVisuals, chooseScene, importScript, initVisuals, removeVisual, renameVisual, storyboard } from "./visuals.ts"
import { readAloud, voiceButton } from "./voice.ts"

export { E, LESSONS, PACES, SUBJECTS, SUBJECT_COLORS } from "./core.ts"
export { plural, splitSentences } from "./text.ts"
export { flowUnits, type FlowBox, type FlowJoin, type FlowUnit } from "./flow.ts"
export { NATIVE, ON_DEVICE, usesWhisper } from "./speech.ts"
export { MAX_VISUALS, visualURL } from "../visuals/files.ts"
export { SCRIPT_TYPES } from "../visuals/script-file.ts"
export type * from "./types.ts"

/** start: called by App when the page opens */
function init() {
  // a first visit opens on the tour, which points at a lesson on the board; after that the app opens on the home screen
  if (get().intro != null) { set({ home: false }); if (LESSONS[0]) selectLesson(LESSONS[0], true) }
  setBoardHeading(); renderUnsure(); updateSource(); updatePace()
  initSample()
  initVisuals()
  initAccount()
  // bundled OpenMoji pictures: fetched once (then cached offline), swapped in without disturbing the lesson
  fetch(BASE + "openmoji-bundle.json").then((r) => (r.ok ? r.json() : null)).then((o) => { if (o) { E.setOpenMoji(o); refreshFrames() } }).catch(() => {})
  // the table of which word shows which symbol: small, and needed only once a lesson says one of those words
  fetch(BASE + "symbols/index.json").then((r) => (r.ok ? r.json() : null)).then((o) => { if (o) { E.setSymbols(o); refreshFrames() } }).catch(() => {})
}

/** the state the app opens with: what this device remembers, and an empty board (types.ts says what each field is) */
function initial(): AppData {
  const prefs = loadPrefs()
  return {
    // lessons and the script
    mine: load<Lesson[]>(KEYS.mine, []), extra: load<Extra>(KEYS.extra, { ...EXTRA_DEFAULTS }),
    home: true, lessonId: null, filter: "All", query: "", script: "", saveTitle: "", visuals: [], chosen: {},
    // the board
    heading: { tag: "Lesson", color: "var(--sub-mine)", title: "" }, start: { mode: "ready", icons: [], title: "", meta: "", hasScript: false },
    stage: "empty", frames: [], viewing: null, activeN: null, revealAt: Infinity, heroMode: "",
    recapOpen: false, recap: { title: "The storyboard", restartLabel: "Start over", canSave: false },
    ticker: [], hearing: "", dots: [], count: null, progress: "", paceStat: 0, fullscreen: false, omVersion: 0,
    // playback, Just talk and the microphone
    playing: false, listening: false, talk: false, boardIsTalk: false, lastTalk: [],
    live: { msg: "", miss: false }, talkBig: "Start talking",
    source: { kind: "rule", msg: "" }, wordCount: { words: 0, sentences: 0 }, unsureWords: [],
    prefs,
    voice: { supported: canListen, status: voiceBlurb(prefs), interim: "", log: [], onDevice: false },
    ai: { available: false, status: "", planning: false, useAi: true },
    account: ACCOUNT_START, history: load(KEYS.history, []),
    // panels and dialogs
    panel: null, guideOpen: false, commandOpen: false, intro: load(KEYS.intro, null) ? null : 0, introDone: !!load(KEYS.intro, null),
    wordDialog: { open: false, word: "", now: null, overridden: false },
  }
}

const actions: Actions = {
  init,
  // lessons
  lessonIcons, allLessons,
  selectLesson: (L) => { if (L.id !== useApp.getState().lessonId) leaving(() => selectLesson(L)) },
  setFilter: (filter) => useApp.setState({ filter }),
  setQuery: (query) => useApp.setState({ query }),
  setSaveTitle: (saveTitle) => useApp.setState({ saveTitle }),
  deleteLesson, newLesson: () => leaving(newLessonNow), setScript, saveLesson: (update) => saveLesson(update), importScript: (file) => { void importScript(file) },
  // the teacher's own pictures and the storyboard
  addVisuals: (files) => { void addVisuals(files) }, renameVisual, removeVisual, chooseScene, storyboard,
  // playback and the board
  play, pause, togglePlay, start, restart, nextSentence, prevScene, viewFrame, viewSentence,
  toggleRecap, hideRecap, recapRestart, recapSave, toggleFullscreen,
  // Just talk and the microphone
  enterTalk: () => leaving(enterTalk), exitTalk, micToggle, readAloud, voiceButton, talkOrb, sayTyped, sayExample, finishTalk,
  // settings and pictures
  setPref, showDiagram, startWithDiagram: (k, t) => leaving(() => startWithDiagram(k, t)), openWord, closeWord, setWordPicture, addWord, removeWord, resetWords,
  // the teacher's account
  signIn: (p) => { void signIn(p) }, signOut: () => { void signOut() }, deleteAccount: () => { void deleteAccount() }, openFromHistory,
  // Claude
  setUseAi, planWithClaude,
  // panels and dialogs
  openPanel, closePanel, showLessons, goHome: () => leaving(goHome), enterApp, openGuide, closeGuide, startIntro, setIntro, finishIntro, setCommandOpen, tryWay,
}

export const useApp = create<AppState>()((_set, _get, api) => {
  bind(api)
  return { ...initial(), actions }
})

setInterval(updatePace, 3000)
document.addEventListener("fullscreenchange", syncFullscreen)
document.addEventListener("webkitfullscreenchange", syncFullscreen)
// remember the teacher's settings on this device
useApp.subscribe((s, prev) => { if (s.prefs !== prev.prefs) save(KEYS.prefs, s.prefs) })
