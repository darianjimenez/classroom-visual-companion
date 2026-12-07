// The home screen: where the app opens (after the first visit's tour) and where the logo goes. A picture of what Plato does,
// one question, the Welcome to Plato lesson for someone new, three ways to start, and the teacher's own lessons to pick up
// again. Nothing goes on the board until they choose.
import { BookOpen, ChevronRight, Mic, PenLine, Play } from "lucide-react"
import { LESSONS, plural, splitSentences, useApp } from "@/app/store"
import teacher from "@/assets/home-teacher.webp"

const WAYS = [
  { how: "talk", icon: Mic, title: "Just talk", body: "Teach out loud. Pictures appear as you speak." },
  { how: "lessons", icon: BookOpen, title: "Pick a lesson", body: LESSONS.length + " ready-made lessons to play or read aloud." },
  { how: "write", icon: PenLine, title: "Write your own", body: "Paste your script and add your own pictures." },
] as const
const SHOWN = 3

export function Home() {
  const a = useApp((s) => s.actions)
  const mine = useApp((s) => s.mine)
  return (
    <main className="mx-auto flex min-h-[calc(100svh-3.5rem)] max-w-3xl flex-col justify-center px-4 py-10 sm:px-6">
      {/* what Plato does, as a picture: a teacher talking, and what they say appearing as pictures for the class. The drawing
          has its own white background (faces and the speech bubble's pictures are white too), so it sits on a white card */}
      <img src={teacher} width={880} height={657} draggable={false}
        alt="A teacher explains the water cycle, and a picture of each step appears beside them for the class to see."
        className="mx-auto mb-8 w-full max-w-xs rounded-2xl bg-white ring-1 ring-black/5 sm:max-w-sm dark:ring-white/10" />
      <h1 className="text-center font-caption text-3xl font-semibold tracking-tight text-balance sm:text-4xl">What are you teaching today?</h1>
      <p className="mx-auto mt-3 max-w-lg text-center text-pretty text-muted-foreground">
        Plato puts a simple picture of each idea on the board as you teach, so your class can see what they hear.
      </p>
      {/* Plato saying what it is, in its own pictures: it starts playing on the board */}
      <button type="button" onClick={() => a.enterApp("welcome")}
        className="press mx-auto mt-5 inline-flex items-center gap-2 rounded-full border bg-card py-2 pr-4 pl-3 text-sm font-medium outline-none transition-colors hover:border-brand/60 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="flex size-6 items-center justify-center rounded-full bg-brand text-brand-foreground"><Play className="size-3 fill-current" aria-hidden="true" /></span>
        New here? Watch the one-minute welcome
      </button>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {WAYS.map((w) => (
          <button key={w.how} type="button" onClick={() => a.enterApp(w.how)}
            className="press flex items-center gap-4 rounded-xl border bg-card p-4 text-left outline-none transition-colors hover:border-brand/60 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-col sm:gap-3 sm:px-5 sm:py-7 sm:text-center">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand"><w.icon className="size-6" aria-hidden="true" /></span>
            <span className="flex flex-col gap-1">
              <span className="text-base font-semibold">{w.title}</span>
              <span className="text-sm leading-relaxed text-muted-foreground">{w.body}</span>
            </span>
          </button>
        ))}
      </div>

      {mine.length > 0 && (
        <section className="mt-10" aria-labelledby="home-mine">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="home-mine" className="text-sm font-medium text-muted-foreground">Your lessons</h2>
            {mine.length > SHOWN && (
              <button type="button" onClick={() => a.enterApp("mine")} className="text-sm text-link underline-offset-4 hover:underline">
                See all {mine.length}
              </button>
            )}
          </div>
          <ul className="mt-2 divide-y overflow-hidden rounded-xl border bg-card">
            {mine.slice(0, SHOWN).map((L) => (
              <li key={L.id}>
                <button type="button" onClick={() => a.selectLesson(L)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted">
                  <span className="min-w-0 flex-1 truncate font-medium">{L.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{plural(splitSentences(L.text).length, "sentence", "sentences")}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
