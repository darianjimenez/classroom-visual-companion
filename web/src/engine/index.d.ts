// Types for the picture engine, which is plain JavaScript (the tests and the picture build use it too).

/** A word of a sentence: its text and where it is in the sentence. k: it carries meaning (not "the", "is"); b: it's one of the
 * card's key words, shown in bold. */
/** what a piece of speech needs to be a complete thought ("" when it is one): see SceneEngineApi.incomplete */
export type Incomplete = "" | "open" | "leads" | "trails" | "bare" | "time"
/** a time said in a lesson: see SceneEngineApi.timePhrases */
export interface TimePhrase { a: number; b: number; kind: "ago" | "year" | "date" | "span" | "era" | "then"; short: string }
export interface Token { t: string; at: number; k?: boolean; b?: boolean }

/** Something a scene shows: a drawing, an emoji or a symbol, and the word that asked for it. */
/** a picture in a scene. gone: something ended for it ("died", "wiped out"), so it's drawn greyed with these words */
export interface SceneItem { key: string; at: number; icon?: string; emoji?: string; sym?: string; label?: string; gone?: string }

/** A sentence's key point in words, for sentences with nothing to picture. */
export interface WordCard {
  kind: string; tag: string; label: string; say: string; sig: string
  main: Token[] | null; words: Token[]; first: number
}

/** What one sentence puts on the board: pictures and how they relate, a labelled diagram, or a word card. */
export interface Scene {
  show: boolean
  caption: string
  setting: string
  /** how the pictures are joined (links.js): an action kind (heats, becomes, needs…) or "acts" (any other action), drawn as an
   * arrow from subjects to objects; a place (on, under, above, near, around, contains); or, with no objects, "list" (side by
   * side), "then", "is", "word", "not", "combine" (+) or "does" (one picture and what it does). verb: the arrow's label or
   * the linking word */
  relation: string | null
  verb: string
  verbAt: number
  subjects: SceneItem[]
  objects: SceneItem[]
  then: { relation: string; verb: string; verbAt: number; objects: SceneItem[] } | null
  diagram?: string
  diagramAt?: number
  highlight?: string[]
  hlAts?: number[]
  imageDiagram?: boolean
  words?: WordCard
  /** one of the teacher's own pictures; href is empty until the file has loaded */
  photo?: Photo
  /** words of the caption to show in bold (lower case, as normalize gives them): when it happened, and the lesson's key words
   * the pictures don't show */
  bold?: string[]
  /** when what the sentence says happened, as a time tag shows it ("65 million years ago", "1770", "1939–1945") */
  when?: string
}

/** A teacher's picture, as a scene shows it. */
export interface Photo { id: string; name: string; href: string }

/** One sentence's scene as Claude plans it, or as a tuned lesson gives it. */
export interface PlanItem {
  i?: number
  show?: boolean
  subjects?: string[]
  relation?: string
  verb?: string
  objects?: string[]
  labels?: Record<string, string>
  then?: { relation: string; verb: string; objects: string[] }
  setting?: string
  caption?: string
  diagram?: string
  /** one of the teacher's own pictures (a Visual's id) */
  image?: string
  /** the teacher chose this sentence's picture themselves, so making the storyboard again keeps it */
  chosen?: boolean
  /** the teacher's own words for this sentence's card */
  card?: OwnCard
}

/** A word card in the teacher's own words: the text, and which of its words are bold (they get the card's pictures). */
export interface OwnCard { text: string; bold: string[] }

/** The teacher's own word pictures: an emoji, "@" and a drawing's name, or "-" for none. */
export type Extra = Record<string, string>

/** What a lesson (or the talk so far) says about its words, so a card bolds the right ones (lessonContext). */
export interface LessonContext { readonly n: number }

/** What live talk carries from one phrase to the next. */
export interface TalkContext {
  words: string[]; subject: SceneItem | null; next: string[]
  /** words the speech recogniser wasn't sure of: they get no picture */
  doubt?: string[]
  /** the last few scenes of the talk: "the cycle repeats" goes round what they showed */
  recent?: Scene[]
  /** the last diagram the talk showed: "the whole cycle starts again" brings back a cycle's diagram */
  diagram?: Scene | null
}

/** The symbol table in public/symbols/index.json. */
export interface SymbolTable { words: Record<string, string>; phrases: Record<string, string>; minor?: string[]; override?: string[] }

export interface SceneEngineApi {
  // reading sentences
  analyze(text: string, extra: Extra, context?: TalkContext): Scene
  sceneFromAI(item: PlanItem, text: string, extra: Extra): Scene | null
  wordScene(text: string, opt?: { live?: boolean; lesson?: LessonContext | null; card?: OwnCard }): Scene
  /** what a lesson's sentences say about its words: the terms it defines, its title's words, how often each comes up */
  lessonContext(sentences: string[], title?: string): LessonContext
  diagramScene(text: string, key?: string): Scene | null
  photoScene(text: string, photo: Photo): Scene
  /** the words of a text that could name a teacher's picture: lower case, singular, without small words */
  photoWords(text: string): string[]
  /** the spellings one of those words can have ("leave" may be "leaf") */
  photoKeys(word: string): string[]
  renderScene(sc: Scene): string
  /** one picture of a scene on its own (100×100 SVG), for the flow chart. faded: what something is not */
  itemSVG(item: SceneItem, faded?: boolean): string
  splitSpoken(text: string): string[]
  /** what "it" or "they" in the next sentence can mean after this scene: its first thing that isn't an action or a
   * description. undefined: keep the talk's subject (the sentence was itself about "it", or has no such thing); null: forget it */
  talkSubject(sc: Scene, text?: string): SceneItem | null | undefined
  /** the caption's words to show in bold: a key word of the lesson that the pictures don't show */
  captionKeys(sc: Scene, lesson: LessonContext | null): string[]
  /** a caption word as Scene.bold lists it (lower case; a number keeps its digits) */
  boldWord(word: string): string
  /** a short piece that only finishes the phrase before it ("work and play", "sleet or hail"): joined to it */
  continues(text: string): boolean
  dangling(text: string): boolean
  /** "" if the words stand alone as a complete thought; otherwise what they need: "open" (stops before its idea, "is the"),
   * "leads" (an opening clause or time without its main clause, "if you mix red and blue"), "trails" (finishes what came
   * before, "because thick clouds trap the heat"), "bare" (a thing with no verb, "a giant ball of hot glowing gas") */
  incomplete(text: string): Incomplete
  /** what the first piece of a stretch of speech needs ("trails" and "bare" go with what was said before them) */
  opening(text: string): Incomplete
  /** the times in a stretch of speech that say when something happened ("65 million years ago", "in 1770", "during the ice
   * age"), not the classroom's time or a habit: word numbers a..b, the kind, and how a time tag says it ("1770", "1930s") */
  timePhrases(text: string | string[]): TimePhrase[]
  /** the time, if the words are nothing but one ("so 65 million years ago") */
  onlyTime(text: string | string[]): TimePhrase | null
  normalize(word: string): string
  lookup(word: string, extra: Extra): { icon?: string; emoji?: string; sym?: string; key?: string } | null | undefined
  isUnsure(word: string, extra: Extra): boolean
  // what a scene shows and when
  firstAt(sc: Scene): number
  highlightAts(sc: Scene): Record<number, boolean>
  sceneKeys(sc: Scene): string[]
  sceneWords(sc: Scene): string[]
  sceneIcons(sc: Scene): string[]
  buildPlanPrompt(sentences: string[], extraWords: string[]): string
  // galleries and counts for the Pictures panel
  iconSVG(key: string): string
  iconGallery(): { key: string; name: string; words: string[]; svg: string }[]
  diagramGallery(): { key: string; title: string; say: string[]; svg: string }[]
  readonly iconCount: number
  readonly diagramCount: number
  readonly wordCount: number
  readonly symbolCount: number
  readonly emojiCount: number
  // pictures that arrive after the first screen
  setOpenMoji(bundle: unknown): void
  setSymbols(table: SymbolTable): void
  setAssetBase(base: string): void
  // for the asset tests
  symbolTable(): { words: Record<string, string>; phrases: Record<string, string> }
  imageDiagrams(): { key: string; title: string; file: string }[]
  emojiList(): string[]
}

export declare const SceneEngine: SceneEngineApi
