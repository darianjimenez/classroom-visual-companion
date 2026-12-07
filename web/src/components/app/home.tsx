// The home screen: where the app opens (after the first visit's tour) and where the logo goes. The question and what Plato
// does on one side, a picture of it in a class on the other, with the 35-second welcome for someone new. Under them the three
// ways in, each showing a piece of what it opens (Plato's own pictures and lessons, not icons standing for them), then the
// teacher's own lessons to pick up again. Nothing goes on the board until they choose.
import * as React from "react"
import { ArrowRight, FileText, ImagePlus, Play } from "lucide-react"
import { E, LESSONS, SUBJECT_COLORS, plural, splitSentences, useApp, type Lesson } from "@/app/store"
import { cn } from "@/lib/utils"
import teacher from "@/assets/home-teacher.webp"

const SHOWN = 3
// the ready-made lessons a teacher would teach from (the one about Plato itself isn't one of them)
const READY = LESSONS.filter((L) => L.subject !== "Getting started")
// one lesson from each of three subjects, for the Pick a lesson card
const SAMPLE = ["Science", "History", "Math"].map((s) => READY.find((L) => L.subject === s)).filter((L): L is Lesson => !!L)

export function Home() {
  const a = useApp((s) => s.actions)
  const mine = useApp((s) => s.mine)
  useApp((s) => s.omVersion)
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-8 pb-14 sm:px-6 lg:pt-10">
      <section className="grid items-center gap-8 md:grid-cols-2 lg:gap-14 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
          <h1 className="text-[2.5rem] leading-[1.05] font-extrabold tracking-[-0.03em] text-balance sm:text-[3.25rem] md:text-5xl lg:text-[4.25rem]">
            What are you teaching today?
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-pretty text-muted-foreground md:text-base lg:text-lg">
            Plato puts a simple picture of each idea on the board as you teach, so your class can see what they hear.
          </p>
          {/* Plato saying what it is, in its own pictures: it starts playing on the board */}
          <button type="button" onClick={() => a.enterApp("welcome")}
            className="group mt-8 flex items-center gap-3 rounded-full py-1 pr-4 pl-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-chalk text-chalk-foreground transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
              <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-semibold underline-offset-4 group-hover:underline">Watch the 35-second welcome</span>
              <span className="block text-sm text-muted-foreground">New here? Plato shows what it does, in its own pictures.</span>
            </span>
          </button>
        </div>
        {/* a teacher talking, and what they say appearing as pictures for the class. The drawing has its own white
            background (faces and the speech bubble's pictures are white too), so it keeps a white sheet in dark mode */}
        <img src={teacher} width={880} height={657} draggable={false}
          alt="A teacher explains the water cycle, and a picture of each step appears beside them for the class to see."
          className="w-full rounded-3xl bg-white ring-1 ring-black/5 dark:ring-white/10" />
      </section>

      {/* side by side on a laptop; on a tablet each one is a row, its picture beside its words */}
      <div className="mt-10 grid gap-4 lg:mt-12 lg:grid-cols-3">
        <Way onClick={() => a.enterApp("talk")} title="Just talk" body="Teach out loud, with no script. Each idea becomes a picture as you say it." preview={TalkPreview} />
        <Way onClick={() => a.enterApp("lessons")} title="Pick a lesson"
          body={READY.length + " ready-made lessons in science, history, math, reading and health."} preview={LessonsPreview} />
        <Way onClick={() => a.enterApp("write")} title="Write your own" body="Paste or upload your script, and add your own photos and slides." preview={WritePreview} />
      </div>

      {mine.length > 0 && (
        <section className="mt-12" aria-labelledby="home-mine">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="home-mine" className="text-lg font-bold">Your lessons</h2>
            {mine.length > SHOWN && (
              <button type="button" onClick={() => a.enterApp("mine")} className="text-sm text-link underline-offset-4 hover:underline">
                See all {mine.length}
              </button>
            )}
          </div>
          <ul className="mt-3 grid gap-2 md:grid-cols-3 md:gap-4">
            {mine.slice(0, SHOWN).map((L) => (
              <li key={L.id}>
                <button type="button" onClick={() => a.selectLesson(L)}
                  className="flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left outline-none transition-[translate,box-shadow,border-color,scale] duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-[var(--shadow-card)] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] motion-reduce:hover:translate-y-0">
                  <Strip L={L} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{L.title}</span>
                    <span className="block text-xs text-muted-foreground">{plural(splitSentences(L.text).length, "scene", "scenes")}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

/** one way in: what it opens, shown small above its name. The pointer coming onto it plays the picture again */
function Way({ title, body, preview: Preview, onClick }: { title: string; body: string; preview: React.ComponentType; onClick: () => void }) {
  const [run, setRun] = React.useState(0)
  return (
    <button type="button" onClick={onClick} onPointerEnter={(e) => { if (e.pointerType === "mouse") setRun((n) => n + 1) }}
      className="group flex flex-col overflow-hidden rounded-2xl border bg-card text-left sm:max-lg:flex-row outline-none transition-[translate,box-shadow,border-color,scale] duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-[var(--shadow-card)] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] motion-reduce:hover:translate-y-0">
      <div aria-hidden="true" className="flex h-36 flex-col justify-center border-b bg-secondary px-5 sm:max-lg:h-auto sm:max-lg:w-1/2 sm:max-lg:shrink-0 sm:max-lg:border-r sm:max-lg:border-b-0 sm:max-lg:py-5 lg:h-32">
        <Preview key={run} />
      </div>
      <span className="flex flex-1 flex-col gap-1 p-5 sm:max-lg:justify-center">
        <span className="flex items-center justify-between gap-2 text-lg font-bold">
          {title}
          <ArrowRight className="size-5 text-muted-foreground transition-[translate,color] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
        </span>
        <span className="text-sm leading-relaxed text-pretty text-muted-foreground">{body}</span>
      </span>
    </button>
  )
}

/** a picture of Plato's own on a sheet of paper, as the board shows them */
function Pic({ k, className, style }: { k: string; className?: string; style?: React.CSSProperties }) {
  return (
    <span style={style} className={cn("flex size-14 items-center justify-center rounded-lg bg-paper shadow-[var(--shadow-thumb)] ring-1 ring-black/5 [&_svg]:size-10", className)}
      dangerouslySetInnerHTML={{ __html: E.iconSVG(k) }} />
  )
}

// Just talk: a sentence being said, its words lighting up as they're heard and each one's picture coming up with it
const SAID: [string, string | null][] = [["The", null], ["sun", "sun"], ["warms", null], ["the", null], ["sea", "wave"], ["and", null], ["makes", null], ["clouds.", "cloud"]]
const STEP = 0.2
/** the Just talk card's preview: SAID's words light up one by one, and their pictures come up with them */
function TalkPreview() {
  const calm = useApp((s) => s.prefs.calm)
  let pic = 0
  return (
    <div className={cn("home-talk", calm && "calm")}>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-live" />
        <span>
          {SAID.map(([w, k], i) => (
            <span key={i} className={cn("word", k && "font-semibold text-foreground")} style={{ animationDelay: i * STEP + "s" }}>{w} </span>
          ))}
        </span>
      </p>
      <div className="mt-3 flex items-center gap-2">
        {SAID.map(([, k], i) => k && (
          <React.Fragment key={k}>
            {pic++ > 0 && <ArrowRight className="pic size-4 shrink-0 text-muted-foreground" style={{ animationDelay: i * STEP + "s" }} />}
            <Pic k={k} className="pic" style={{ animationDelay: i * STEP + "s" }} />
          </React.Fragment>
        ))}
      </div>
    </div>
  )
}

/** a lesson's first pictures, as the lesson list shows them (a lesson with none yet: a page) */
function Strip({ L, small }: { L: Lesson; small?: boolean }) {
  const a = useApp((s) => s.actions)
  const icons = a.lessonIcons(L)
  const box = cn("flex shrink-0 items-center justify-center gap-1 rounded-sm bg-paper ring-1 ring-black/5", small ? "h-7 w-14 [&_svg]:size-4" : "h-10 w-18 [&_svg]:size-5")
  if (!icons.length) return <span className={cn(box, "text-[#5C5C5C]")}><FileText aria-hidden="true" /></span>
  return <span className={box} dangerouslySetInnerHTML={{ __html: icons.map((k) => E.iconSVG(k)).join("") }} />
}

// Pick a lesson: three of them, as they are in the list
function LessonsPreview() {
  return (
    <ul className="flex flex-col gap-2">
      {SAMPLE.map((L) => (
        <li key={L.id} className="flex items-center gap-3 text-sm">
          <Strip L={L} small />
          <span className="min-w-0 flex-1 truncate font-medium">{L.title}</span>
          <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full" style={{ background: SUBJECT_COLORS[L.subject] }} />{L.subject}
          </span>
        </li>
      ))}
    </ul>
  )
}

// Write your own: a script's sentences with the picture each will show, one waiting for the teacher's own
function WritePreview() {
  return (
    <ul className="flex flex-col gap-2">
      <li className="flex items-center gap-3 text-sm">
        <span className="min-w-0 flex-1"><b className="font-semibold">Volcanoes</b> form where two plates meet.</span>
        <Pic k="volcano" className="size-11 [&_svg]:size-8" />
      </li>
      <li className="flex items-center gap-3 text-sm">
        <span className="min-w-0 flex-1">Mount Etna erupts every few years.</span>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/40 text-muted-foreground">
          <ImagePlus className="size-5" />
        </span>
      </li>
    </ul>
  )
}
