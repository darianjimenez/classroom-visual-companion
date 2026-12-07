// The intro tour. Until a teacher has gone through it to the end or skipped it, it opens over the app on every visit and nothing
// else can be used: each step lights up one part of the real screen and says what it does. Back and Next go through it; the last
// step's button lets them in, and "Skip tour" (or Escape) does at any step. The guide (the ? at the top) can start it again.
import * as React from "react"
import { createPortal } from "react-dom"
import {
  BookOpen, Check, CircleHelp, Images, LayoutGrid, LogIn, Mic, MousePointerClick, Play, Plus, Search, SkipForward, SlidersHorizontal, Sparkles,
  type LucideIcon,
} from "lucide-react"
import { E, LESSONS, useApp } from "@/app/store"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

/** target: the data-tour names of what to light up, the first one on screen wins (on a phone, the header's menu holds the
 * buttons on the right); none (or none showing): the card sits in the middle. account: only when sign-in is set up */
type Step = { target?: string[]; icon: LucideIcon; title: string; body: string; account?: boolean }
const STEPS: Step[] = [
  { icon: Sparkles, title: "Welcome to Plato",
    body: "Plato puts a simple picture of each idea on the board as you teach, so students can see what they hear. This short tour shows you everything it does, one part at a time." },
  { target: ["lesson-list"], icon: BookOpen, title: "Ready-made lessons",
    body: LESSONS.filter((L) => L.subject !== "Getting started").length + " lessons in science, history, math, reading and health, and a short one about Plato itself. Search them or filter by subject. Lessons you write or change are kept under My lessons." },
  { target: ["start", "board"], icon: Play, title: "Start a lesson",
    body: "Start lesson reads it at your pace and draws each idea. One sentence at a time waits for you to move on. Read it aloud follows your voice as you read the script to the class." },
  { target: ["controls"], icon: SkipForward, title: "The controls",
    body: "Play or pause with Space. Step with → and ←, or a presentation clicker. Choose a slow, normal or fast pace. The microphone button (M) turns listening on and off." },
  { target: ["ticker"], icon: MousePointerClick, title: "Fix a picture in one tap",
    body: "The words you say show up here. Tap any one to choose its drawing, an emoji, or no picture at all. Plato remembers your choice. The arrow at the start of the line hides them, to give the pictures more room." },
  { target: ["board-tools"], icon: LayoutGrid, title: "Edit, review and project",
    body: "The pencil opens the lesson to edit it. The grid lays out every scene so far (R), and they're all laid out again when a lesson ends. Full screen (F) makes the pictures big enough for the back of the room." },
  { target: ["talk-tab"], icon: Mic, title: "Just talk",
    body: "No script needed. Turn on the microphone and teach the way you normally do: each idea becomes a picture the moment you say it, the pictures so far build into a flow chart under it, and at the end you get a slideshow to replay or save. No microphone? Type sentences instead." },
  { target: ["new-lesson"], icon: Plus, title: "Write your own",
    body: "Paste or upload your script, and add your own photos, diagrams or slides named with the words you'll say. Check the whole storyboard before class. Your work is saved to My lessons whenever you move on." },
  { target: ["pictures", "menu"], icon: Images, title: "Pictures and diagrams",
    body: E.diagramCount + " labelled diagrams for whole topics: say “the water cycle” and it appears, with the part you mention highlighted. Browse them here with every drawing, and tap a diagram to start a lesson with it." },
  { target: ["search", "menu"], icon: Search, title: "Search",
    body: "Find any lesson, diagram or action. Press " + (isMac ? "⌘" : "Ctrl") + " K from anywhere." },
  { target: ["settings", "menu"], icon: SlidersHorizontal, title: "Settings",
    body: "Reading pace, calm mode with no motion, drawing only new ideas, and keeping your voice on this computer if your school needs that." },
  { target: ["account", "menu"], icon: LogIn, title: "Your account", account: true,
    body: "Signing in with Google is optional. It keeps your lessons and pictures on every computer you use. Without it, everything stays in this browser." },
  { target: ["guide", "menu"], icon: CircleHelp, title: "Help is always here",
    body: "The question mark opens the full guide, with tips for class and how Plato handles privacy. You can take this tour again from there." },
  { icon: Check, title: "You're ready",
    body: "Plato never records or keeps what's said in class. Next, choose how to start: just talk, pick a lesson, or write your own." },
]

/** the first of these on screen: not hidden, and with a size */
function findTarget(names?: string[]) {
  for (const n of names ?? []) {
    for (const el of document.querySelectorAll<HTMLElement>('[data-tour="' + n + '"]')) {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) return el
    }
  }
  return null
}

/** the tour, over everything else, while the store says which step is showing (the account step only where accounts are on) */
export function IntroTour() {
  const step = useApp((s) => s.intro)
  const accountOn = useApp((s) => s.account.on)
  const steps = React.useMemo(() => STEPS.filter((x) => !x.account || accountOn), [accountOn])
  if (step == null) return null
  return createPortal(<Tour steps={steps} i={Math.min(step, steps.length - 1)} />, document.body)
}

/** one step: the part of the screen it's about lit up, and a card beside it saying what it does */
function Tour({ steps, i }: { steps: Step[]; i: number }) {
  const a = useApp((s) => s.actions)
  const calm = useApp((s) => s.prefs.calm)
  const done = useApp((s) => s.introDone)
  const st = steps[i], last = i === steps.length - 1
  const spotRef = React.useRef<HTMLDivElement>(null)
  const cardRef = React.useRef<HTMLDivElement>(null)
  const nextRef = React.useRef<HTMLButtonElement>(null)
  const next = () => (last ? a.finishIntro() : a.setIntro(i + 1))
  const back = () => { if (i > 0) a.setIntro(i - 1) }

  // the app behind can't be clicked, typed in or tabbed to until the tour is done
  React.useEffect(() => {
    const root = document.getElementById("root")
    root?.setAttribute("inert", "")
    return () => root?.removeAttribute("inert")
  }, [])

  // bring this step's part of the screen into view, then keep the light on it and the card beside it as the page moves
  React.useEffect(() => {
    const still = calm || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const first = findTarget(st.target)
    first?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" })
    let raf = 0
    const place = () => {
      const spot = spotRef.current, card = cardRef.current
      if (spot && card) {
        const el = findTarget(st.target), vw = window.innerWidth, vh = window.innerHeight, m = 12, pad = 6
        const cw = card.offsetWidth, ch = card.offsetHeight
        let top: number, left: number
        if (!el) {
          // nothing to point at: the whole screen dims, the card in the middle
          Object.assign(spot.style, { top: vh / 2 + "px", left: vw / 2 + "px", width: "0px", height: "0px", outlineWidth: "0px" })
          top = (vh - ch) / 2; left = (vw - cw) / 2
        } else {
          const r = el.getBoundingClientRect()
          const t = Math.max(r.top - pad, 4), l = Math.max(r.left - pad, 4)
          const b = Math.min(r.bottom + pad, vh - 4), rt = Math.min(r.right + pad, vw - 4)
          Object.assign(spot.style, { top: t + "px", left: l + "px", width: Math.max(rt - l, 0) + "px", height: Math.max(b - t, 0) + "px", outlineWidth: "2px" })
          const across = Math.min(Math.max(r.left + r.width / 2 - cw / 2, m), vw - cw - m)
          const down = Math.min(Math.max(r.top, m), vh - ch - m)
          if (b + m + ch <= vh - m) { top = b + m; left = across }                  // below
          else if (t - m - ch >= m) { top = t - m - ch; left = across }             // above
          else if (rt + m + cw <= vw - m) { top = down; left = rt + m }             // to the right
          else if (l - m - cw >= m) { top = down; left = l - m - cw }               // to the left
          else { top = vh - ch - m; left = (vw - cw) / 2 }                          // too big for any of those: over its foot
        }
        card.style.top = Math.max(top, m) + "px"
        card.style.left = Math.max(left, m) + "px"
        card.style.opacity = "1"
      }
      raf = requestAnimationFrame(place)
    }
    place()
    return () => cancelAnimationFrame(raf)
  }, [st, calm])

  React.useEffect(() => { nextRef.current?.focus() }, [i])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); next() }
    else if (e.key === "ArrowLeft") { e.preventDefault(); back() }
    else if (e.key === "Escape") { e.preventDefault(); a.finishIntro() }
  }
  const moving = calm ? "" : "transition-[top,left,width,height] duration-300 ease-out motion-reduce:transition-none"
  return (
    <div className="fixed inset-0 z-[100]" data-testid="intro">
      <div ref={spotRef} aria-hidden="true"
        className={cn("pointer-events-none fixed rounded-xl outline-brand outline-offset-2 outline-solid shadow-[0_0_0_9999px_rgb(0_0_0/0.62)]", moving)} />
      <div ref={cardRef} role="dialog" aria-modal="true" aria-labelledby="intro-title" aria-describedby="intro-body" onKeyDown={onKey}
        className={cn("fixed w-[min(360px,calc(100vw-24px))] rounded-xl border bg-popover p-5 text-popover-foreground opacity-0 shadow-xl", moving)}>
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <st.icon className="size-4 text-brand" aria-hidden="true" />
          <span>{i === 0 ? "A quick tour" : last ? "All done" : "Step " + i + " of " + (steps.length - 2)}</span>
        </div>
        <h2 id="intro-title" className="mt-2 text-lg font-semibold">{st.title}</h2>
        <p id="intro-body" className="mt-1 text-sm leading-relaxed text-muted-foreground">{st.body}</p>
        <div className="mt-4 flex gap-1" aria-hidden="true">
          {steps.map((_, k) => <span key={k} className={cn("h-1 flex-1 rounded-full", k <= i ? "bg-brand" : "bg-muted")} />)}
        </div>
        {/* (on a narrow phone the main button goes onto a line of its own, still on the right) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            <Button variant="ghost" className="px-2.5" onClick={back} disabled={i === 0}>Back</Button>
            {/* skipping counts as done: it won't open by itself again ("Exit" when it was taken again from the guide) */}
            {!last && <Button variant="ghost" className="px-2.5 text-muted-foreground" onClick={a.finishIntro}>{done ? "Exit tour" : "Skip tour"}</Button>}
          </div>
          <Button ref={nextRef} onClick={next} className="ml-auto bg-brand px-5 font-semibold text-brand-foreground hover:bg-brand/90">
            {i === 0 ? "Show me" : last ? "Start using Plato" : "Next"}
          </Button>
        </div>
      </div>
    </div>
  )
}
