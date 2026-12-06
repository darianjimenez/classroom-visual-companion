// The page the app opens on (and the logo returns to): what Plato is, three ways to start, and your recent lessons.
import { BookOpen, Mic, PenLine, Play } from "lucide-react"
import { E, LESSONS, plural, splitSentences, useApp } from "@/app/store"
import { Button } from "@/components/ui/button"

const WAYS = [
  { how: "talk" as const, icon: Mic, title: "Just talk", body: "Teach the way you normally do. Each idea goes up on the board as you say it, and you get the whole slideshow at the end." },
  { how: "lessons" as const, icon: BookOpen, title: "Pick a lesson", body: "Ready-made lessons in science, history, math, reading and health. Step through one sentence at a time, or have it read aloud." },
  { how: "write" as const, icon: PenLine, title: "Write your own", body: "Paste or upload your script and add your own photos and slides. Plato puts each one where you'll say it." },
]
const STEPS = [
  ["You say a sentence", "Read from a script, or just talk to the class."],
  ["Plato finds the idea", "The main things and how they connect: “the sun heats the ocean” is a sun, an arrow and the ocean."],
  ["The class sees it", "A simple picture, or a labelled diagram for a whole topic, goes up on the board as you speak."],
]

export function Landing() {
  const a = useApp((s) => s.actions)
  const mine = useApp((s) => s.mine)
  const diagram = (E.diagramGallery() as { svg: string; title: string }[])[0]
  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-16 px-4 py-10 sm:px-6 sm:py-16">
      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="text-sm font-semibold text-brand">Plato</p>
          <h1 className="mt-3 font-caption text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">Teach it, and your class sees it.</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Plato turns what you say into a live picture storyboard. As you read a lesson or just talk, each idea goes up on the board as a simple picture or a labelled diagram, so students can see what they hear.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button size="lg" className="h-11 gap-2 bg-brand px-6 text-base font-semibold text-brand-foreground hover:bg-brand/90" onClick={() => a.enterApp("talk")}><Mic />Start talking</Button>
            <Button size="lg" variant="outline" className="h-11 px-6 text-base" onClick={() => a.enterApp("lessons")}>Browse lessons</Button>
          </div>
          {LESSONS[0] && (
            <button type="button" onClick={() => a.enterApp("sample")} className="mt-5 inline-flex items-center gap-2 text-sm text-link underline-offset-4 hover:underline">
              <Play className="size-4" />See it first: watch “{LESSONS[0].title}” play
            </button>
          )}
        </div>
        {diagram && (
          <div className="rounded-2xl border bg-paper p-3 shadow-sm" aria-hidden="true">
            <div className="overflow-hidden rounded-xl [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: diagram.svg }} />
          </div>
        )}
      </section>

      <section aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="text-xl font-semibold">How it works</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-3">
          {STEPS.map(([t, b], i) => (
            <li key={t} className="rounded-xl border bg-card p-5">
              <span className="flex size-7 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-foreground">{i + 1}</span>
              <p className="mt-3 font-medium">{t}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{b}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="ways">
        <h2 id="ways" className="text-xl font-semibold">Three ways to start</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {WAYS.map((w) => (
            <button key={w.how} type="button" onClick={() => a.enterApp(w.how)}
              className="press flex flex-col items-start gap-2 rounded-xl border bg-card p-5 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
              <w.icon className="size-5 text-brand" />
              <span className="font-medium">{w.title}</span>
              <span className="text-sm leading-relaxed text-muted-foreground">{w.body}</span>
            </button>
          ))}
        </div>
      </section>

      {mine.length > 0 && (
        <section aria-labelledby="yours">
          <h2 id="yours" className="text-xl font-semibold">Your lessons</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {mine.slice(0, 3).map((L) => (
              <button key={L.id} type="button" onClick={() => a.selectLesson(L)}
                className="press rounded-xl border bg-card p-4 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                <span className="block truncate font-medium">{L.title}</span>
                <span className="text-sm text-muted-foreground">{plural(splitSentences(L.text).length, "scene", "scenes")}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="inside" className="rounded-2xl border bg-card p-6 sm:p-8">
        <h2 id="inside" className="text-xl font-semibold">Made for a real classroom</h2>
        <dl className="mt-5 grid grid-cols-2 gap-6 sm:grid-cols-4">
          {([[LESSONS.length, "ready-made lessons"], [E.diagramCount, "labelled diagrams"], [E.iconCount + E.emojiCount, "pictures and drawings"], ["0", "sign-ups needed"]] as [number | string, string][]).map(([n, l]) => (
            <div key={l}><dt className="text-3xl font-semibold tracking-tight">{n}</dt><dd className="mt-1 text-sm text-muted-foreground">{l}</dd></div>
          ))}
        </dl>
        <ul className="mt-6 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>It never records or stores what is said in class.</li>
          <li>Voice can stay on your computer, for schools that need it.</li>
          <li>Works offline after your first visit.</li>
          <li>No guessing: words with no clear picture get none, not a wrong one.</li>
        </ul>
        <p className="mt-5 text-sm text-muted-foreground">
          <button type="button" onClick={a.openGuide} className="text-link underline underline-offset-2">How Plato works</button> · <a href="privacy.html" target="_blank" rel="noopener" className="text-link underline underline-offset-2">Privacy</a>
        </p>
      </section>
    </div>
  )
}
