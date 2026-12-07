// The board, where the pictures go up: its heading and progress dots, the start card or Just talk's screen, the picture
// being shown (or every scene at the end), the strip of earlier pictures, the spoken-word line and the playback controls.
// In Just talk, the scenes so far build into a flow chart under the picture instead (flow-chart.tsx).
// It only draws the store's state; what happens when is in app/store/ (board.ts, playback.ts, talk.ts).
import * as React from "react"
import NumberFlow from "@number-flow/react"
import {
  ChevronDown, ChevronUp, LayoutGrid, Maximize, Mic, MicOff, Minimize, Pause, Pencil, Play, RotateCcw, SkipBack, SkipForward, StepForward, Workflow,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { E, PACES, useApp } from "@/app/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useMediaQuery } from "@/hooks/use-media-query"
import { FlowChart } from "./flow-chart"
import { When } from "./when"

// buttons that sit on the board, in its colours (white in light mode, deep indigo in dark mode)
const onBoard = "text-board-foreground/85 hover:bg-board-hover hover:text-board-foreground aria-pressed:bg-board-press aria-pressed:text-board-foreground dark:hover:bg-board-hover"

/** an icon button on the board, with its name as a tooltip */
function BoardButton({ label, onClick, pressed, disabled, className, children }: {
  label: string; onClick: () => void; pressed?: boolean; disabled?: boolean; className?: string; children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button variant="ghost" size="icon" aria-label={label} aria-pressed={pressed} disabled={disabled}
            onClick={onClick} className={cn(onBoard, className)} />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** the board's heading: the subject or mode, the lesson's title, how far it has got, and the buttons at the top right */
function BoardHeader() {
  const heading = useApp((s) => s.heading)
  const count = useApp((s) => s.count)
  const recapOpen = useApp((s) => s.recapOpen)
  const fullscreen = useApp((s) => s.fullscreen)
  const talk = useApp((s) => s.talk)
  const talkBoard = useApp((s) => s.boardIsTalk)
  const flow = useApp((s) => s.prefs.flow)
  const a = useApp((s) => s.actions)
  return (
    <div className="flex items-center gap-2" data-tour="board-tools">
      <div className="flex min-w-0 items-center gap-3">
        <span className="shrink-0 text-xs font-medium tracking-wide text-board-muted uppercase">{heading.tag}</span>
        <h2 className="board-title truncate text-base font-semibold text-board-foreground">{heading.title}</h2>
        {!talk && (
          <BoardButton label="Edit the lesson" onClick={() => a.openPanel("script")} className="size-7"><Pencil className="size-3.5" /></BoardButton>
        )}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {count && (
          <span className="tabular mr-1 hidden text-sm text-board-muted sm:inline">
            {count.done ? <>All {count.total} sentences</> : <>Sentence <NumberFlow value={count.cur} /> of {count.total}</>}
          </span>
        )}
        {talkBoard && <BoardButton label="Flow chart" onClick={() => a.setPref("flow", !flow)} pressed={flow}><Workflow /></BoardButton>}
        <BoardButton label="Every scene so far (R)" onClick={a.toggleRecap} pressed={recapOpen}><LayoutGrid /></BoardButton>
        <BoardButton label={fullscreen ? "Exit full screen (F)" : "Full screen (F)"} onClick={a.toggleFullscreen}>{fullscreen ? <Minimize /> : <Maximize />}</BoardButton>
      </div>
    </div>
  )
}

/** a dot for each sentence of the lesson: said, being said, and which put up a scene (those bring it back) */
function Dots() {
  const dots = useApp((s) => s.dots)
  const talk = useApp((s) => s.talk)
  const a = useApp((s) => s.actions)
  // Just talk has no sentence list; lessons always keep the row, so the board does not shift when one loads
  if (talk) return null
  if (!dots.length) return <div className="mt-2 h-4" />
  return (
    <div className="mt-2 flex gap-1" aria-label="Lesson progress">
      {dots.map((d, i) => (
        <button key={i} type="button" aria-label={"Sentence " + (i + 1)} aria-current={d.current ? "step" : undefined} disabled={!d.hasScene} onClick={() => a.viewSentence(i)}
          className={cn("group flex h-4 w-6 min-w-0 items-center", d.hasScene && "cursor-pointer")}>
          <span className={cn("h-1 w-full rounded-full bg-board-track transition-colors", d.done && "bg-board-track-done", d.current && "bg-board-foreground", d.hasScene && "group-hover:bg-board-foreground")} />
        </button>
      ))}
    </div>
  )
}

/** what the board shows before a lesson starts: its first pictures and the Start button, or, with the microphone on, a
 * prompt to start reading or talking */
function StartCard() {
  const start = useApp((s) => s.start)
  const voice = useApp((s) => s.voice)
  const a = useApp((s) => s.actions)
  if (start.mode !== "ready") {
    return (
      <div className="flex max-w-md flex-col items-center gap-2 text-center">
        <span className="live-dot mb-2 size-3 rounded-full" />
        <h3 className="font-caption text-3xl font-medium text-board-foreground">{start.mode === "reading" ? "Start reading" : "Listening…"}</h3>
        <p className="text-sm text-board-muted">
          {start.mode === "reading" ? "The pictures follow along as you read the script out loud." : "Talk to the class. Pictures appear as you speak."}
        </p>
        <p className="mt-1 text-xs text-board-muted">Press M or the microphone to stop.</p>
      </div>
    )
  }
  const icons = start.icons.map((k) => E.iconSVG(k)).join("")
  return (
    <div className="flex max-w-lg flex-col items-center text-center" data-tour="start">
      {icons && <div className="mb-6 flex gap-3 rounded-lg bg-paper px-4 py-3 shadow-[var(--shadow-thumb)] ring-1 ring-board-line [&_svg]:size-11 sm:[&_svg]:size-12" dangerouslySetInnerHTML={{ __html: icons }} />}
      <h3 className="font-caption text-3xl leading-tight font-medium text-board-foreground sm:text-4xl">{start.title}</h3>
      <p className="mt-2 text-sm text-board-muted">{start.meta}</p>
      <Button onClick={a.start} className="mt-8 h-11 gap-2 bg-brand px-6 text-base font-semibold text-brand-foreground hover:bg-brand/90">
        <Play className="fill-current" />{start.hasScript ? "Start lesson" : "Choose a lesson"}
      </Button>
      {start.hasScript && (
        <div className="mt-4 flex flex-wrap justify-center gap-1">
          <Button variant="ghost" className={onBoard} onClick={a.nextSentence}><StepForward />One sentence at a time</Button>
          <Button variant="ghost" className={onBoard} onClick={a.readAloud} disabled={!voice.supported}
            title={voice.supported ? "Read the script aloud and the pictures keep up with you" : "This browser can't listen to the microphone"}>
            <Mic />Read it aloud
          </Button>
        </div>
      )}
      <button type="button" onClick={a.enterTalk} className="mt-2 py-1 text-sm text-board-muted underline-offset-4 hover:text-board-foreground hover:underline">
        or just start talking
      </button>
    </div>
  )
}

const EXAMPLES = [
  "The sun heats the ocean and the water turns into vapor.",
  "A caterpillar eats leaves and turns into a butterfly.",
  "Today we will learn the parts of a plant.",
  "Volcanoes erupt when hot magma rises.",
]

/** Just talk before anything has been said: the big microphone, and example sentences to try without one */
function TalkScreen() {
  const talkBig = useApp((s) => s.talkBig)
  const listening = useApp((s) => s.listening)
  const flow = useApp((s) => s.prefs.flow)
  const a = useApp((s) => s.actions)
  return (
    <div className="flex max-w-lg flex-col items-center text-center">
      <button type="button" onClick={a.talkOrb} aria-label={listening ? "Turn the microphone off" : "Turn the microphone on"}
        className={cn("press flex size-20 items-center justify-center rounded-full shadow-[var(--shadow-thumb)] transition-colors [@media(max-height:860px)]:size-14 [@media(max-height:860px)]:[&_svg]:size-6",
          listening ? "bg-live text-white" : "bg-brand text-brand-foreground hover:bg-brand/90")}>
        {listening ? <Mic className="size-8" /> : <MicOff className="size-8" />}
      </button>
      <h3 className="mt-6 font-caption text-3xl font-medium text-board-foreground [@media(max-height:860px)]:mt-4">{talkBig}</h3>
      <p className="mt-2 max-w-[56ch] text-sm text-balance text-board-muted">Talk the way you would to your class. {flow ? "Each idea becomes a picture the moment you say it, and they build into a flow chart under the board" : "Each idea becomes a picture"}, and naming a topic like “the water cycle” shows its diagram.</p>
      <div className="mt-6 flex flex-col items-center gap-2 [@media(max-height:860px)]:mt-4">
        <span className="text-xs text-board-muted">No microphone? Try one:</span>
        {EXAMPLES.map((t) => (
          <button key={t} type="button" onClick={() => a.sayExample(t)}
            className="press rounded-lg border border-board-edge px-3 py-2 font-caption text-sm text-board-foreground transition-colors hover:bg-board-hover [@media(max-height:860px)]:py-1">
            {t}
          </button>
        ))}
      </div>
    </div>
  )
}

/** the scene on the board, large, with its caption: drawn in part by part as its words are said */
function Hero() {
  const frames = useApp((s) => s.frames)
  const viewing = useApp((s) => s.viewing)
  const activeN = useApp((s) => s.activeN)
  const revealAt = useApp((s) => s.revealAt)
  const heroMode = useApp((s) => s.heroMode)
  const frame = frames.find((f) => f.n === viewing)
  const art = React.useRef<HTMLDivElement>(null)
  const slot = React.useRef<HTMLDivElement>(null)
  const cap = React.useRef<HTMLParagraphElement>(null)
  const caption = frame ? frame.scene.caption : ""
  // a long caption gets a smaller font instead of a taller slot, so the picture never moves
  React.useLayoutEffect(() => {
    const box = slot.current, p = cap.current
    if (!box || !p) return
    const fit = () => {
      p.style.fontSize = ""
      let size = parseFloat(getComputedStyle(p).fontSize)
      while (p.offsetHeight > box.clientHeight + 1 && size > 14) { size -= 2; p.style.fontSize = size + "px" }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [caption])
  // the scene's parts appear as the matching words are spoken
  React.useLayoutEffect(() => {
    const live = frame && frame.n === activeN
    art.current?.querySelectorAll(".el").forEach((g) => g.classList.toggle("pending", !!live && +(g.getAttribute("data-at") || 0) > revealAt))
  }, [frame, activeN, revealAt])
  if (!frame) return null
  return (
    <div className="hero flex w-full flex-col items-center gap-3 self-stretch" data-mode={heroMode}>
      {/* pictures are 16:10; the card takes the largest size that fits the slot, leaving room for the number badge */}
      <div className="flex min-h-0 w-full flex-1 items-center justify-center [container-type:size]">
        <div key={frame.n} className="hero-card relative w-[min(calc(100cqw-24px),calc((100cqh-16px)*1.6+16px))] rounded-xl bg-paper p-2 shadow-[var(--shadow-card)] ring-1 ring-board-line">
          <span className="tabular absolute -top-3 -left-3 z-10 flex size-6 items-center justify-center rounded-full bg-board text-xs font-semibold text-board-foreground ring-1 ring-board-edge">{frame.n}</span>
          {frame.scene.when && <When when={frame.scene.when} className="-top-3.5 right-3 text-sm" />}
          <div ref={art} key={frame.revised} className={cn("overflow-hidden rounded-sm", frame.revised && "revised-art")} dangerouslySetInnerHTML={{ __html: frame.svg }} />
        </div>
      </div>
      <div ref={slot} className="hero-caption-slot h-[2lh] w-full max-w-[34ch] shrink-0 text-center font-caption text-2xl leading-snug text-board-foreground sm:text-3xl">
        {/* a word card already shows its words; a screen reader still hears them */}
        <p ref={cap} className="hero-caption text-balance" aria-live="polite">{caption ? <Caption text={caption} bold={frame.scene.bold} /> : <span className="sr-only">{frame.scene.words?.say}</span>}</p>
      </div>
    </div>
  )
}

/** a caption, with the lesson's key words the pictures don't show in bold */
function Caption({ text, bold }: { text: string; bold?: string[] }) {
  if (!bold?.length) return <>{text}</>
  return <>{text.split(/(\s+)/).map((w, i) => (w.trim() && bold.includes(E.boldWord(w)) ? <strong key={i} className="font-semibold">{w}</strong> : w))}</>
}

/** every scene so far as a grid (the storyboard, or the slideshow after Just talk); each one brings its scene back up */
function Recap() {
  const frames = useApp((s) => s.frames)
  const recap = useApp((s) => s.recap)
  const a = useApp((s) => s.actions)
  return (
    <div className="recap flex min-h-0 w-full flex-col self-stretch">
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-center gap-2">
        <h3 className="mr-2 font-caption text-2xl font-medium text-board-foreground">{recap.title}</h3>
        <Button variant="ghost" className={onBoard} onClick={a.recapRestart}><RotateCcw />{recap.restartLabel}</Button>
        {recap.canSave && <Button variant="ghost" className={onBoard} onClick={a.recapSave}>Save as a lesson</Button>}
        <Button variant="ghost" className={onBoard} onClick={a.hideRecap}>Close</Button>
      </div>
      <div className="thumb-scroll grid min-h-0 flex-1 grid-cols-[repeat(auto-fill,minmax(190px,1fr))] content-start gap-4 overflow-y-auto p-2">
        {frames.map((f) => (
          <button key={f.n} type="button" onClick={() => a.viewFrame(f.n)}
            className="press relative rounded-lg bg-paper p-1 text-left shadow-[var(--shadow-thumb)] ring-1 ring-board-line outline-none focus-visible:ring-2 focus-visible:ring-board-foreground">
            <span className="tabular absolute -top-2 -left-2 flex size-5 items-center justify-center rounded-full bg-board text-xs font-semibold text-board-foreground ring-1 ring-board-edge">{f.n}</span>
            {f.scene.when && <When when={f.scene.when} className="-top-2.5 right-2 text-xs" />}
            <div className="overflow-hidden rounded-sm" dangerouslySetInnerHTML={{ __html: f.svg }} />
            {f.scene.caption && <p className="mt-2 px-1 pb-1 text-center font-caption text-sm leading-tight text-neutral-800"><Caption text={f.scene.caption} bold={f.scene.bold} /></p>}
          </button>
        ))}
      </div>
    </div>
  )
}

/** the strip of earlier pictures under the scene (when the flow chart is off, or for a lesson) */
function Filmstrip() {
  const frames = useApp((s) => s.frames)
  const viewing = useApp((s) => s.viewing)
  const stage = useApp((s) => s.stage)
  const a = useApp((s) => s.actions)
  const ref = React.useRef<HTMLDivElement>(null)
  const done = frames.filter((f) => f.done).slice(-60)
  const last = done.length ? done[done.length - 1].n : 0
  // a full row wraps onto a new line; the strip keeps its height and shows the newest row (earlier rows scroll up), also when
  // the screen changes size (a tablet turned round, full screen) and the rows re-flow
  React.useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight }, [last])
  React.useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return
    let w = el.clientWidth
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; el.scrollTop = el.scrollHeight } })
    ro.observe(el)
    return () => ro.disconnect()
  }, [stage])
  if (stage !== "hero") return null
  return (
    <div ref={ref} className="thumb-scroll flex h-25 shrink-0 flex-wrap content-start gap-3 overflow-x-hidden overflow-y-auto border-t border-board-line px-2 pt-3 pb-1" aria-label="Scenes so far">
      {!done.length && <p className="self-center px-1 text-sm text-board-muted">Earlier pictures line up here.</p>}
      {done.map((f) => (
        <button key={f.n + "-" + (f.revised || 0)} type="button" onClick={() => a.viewFrame(f.n)} aria-label={"Scene " + f.n + ": " + (f.scene.caption || f.scene.words?.say)}
          title={(f.scene.caption || f.scene.words?.say || "") + (f.revised ? " (changed after what was said next)" : "")}
          className={cn(f.revised && "revised", "press relative w-28 shrink-0 self-start rounded-lg bg-paper p-1 text-left opacity-80 ring-1 ring-board-line transition-opacity outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-board-foreground",
            f.n === viewing && "opacity-100 ring-2 ring-board-foreground")}>
          <span className="tabular absolute -top-2 -left-2 flex size-5 items-center justify-center rounded-full bg-board text-xs font-semibold text-board-foreground ring-1 ring-board-edge">{f.n}</span>
          <div className="overflow-hidden rounded-sm" dangerouslySetInnerHTML={{ __html: f.svg }} />
        </button>
      ))}
    </div>
  )
}

/** Just talk's line under the board: what was just heard, a box to type a sentence, and Finish */
function TalkBar() {
  const live = useApp((s) => s.live)
  const hasPictures = useApp((s) => s.frames.length > 0)
  const a = useApp((s) => s.actions)
  const [text, setText] = React.useState("")
  // a phone has no Enter key to mention, and no room for it
  const keyboard = useMediaQuery("(min-width: 640px)")
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-board-line pt-3">
      {/* a phone shows the whole message (how to allow the microphone, say), the picture above giving up the room */}
      <p className={cn("flex min-w-0 items-start gap-2 text-sm text-board-foreground sm:items-center", live.miss && "text-board-muted")} aria-live="polite" title={live.msg}>
        <span className="live-dot mt-[5px] size-2.5 shrink-0 rounded-full sm:mt-0" /><span className="sm:truncate">{live.msg}</span>
      </p>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); a.sayTyped(text); setText("") }}>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={keyboard ? "Or type a sentence and press Enter" : "Or type a sentence"} aria-label="Type a sentence to show as a picture"
          className="min-w-[180px] flex-1 border-board-edge bg-board-field text-board-foreground placeholder:text-board-muted dark:bg-board-field" />
        <Button type="submit" variant="ghost" className={cn("border border-board-edge", onBoard)}>Show</Button>
        {/* only the main action once there is something to show; until then the microphone is */}
        <Button type="button" onClick={a.finishTalk} disabled={!hasPictures} variant={hasPictures ? "default" : "ghost"}
          className={hasPictures ? "bg-brand font-semibold text-brand-foreground hover:bg-brand/90" : cn("border border-board-edge", onBoard)}>
          Finish & see slideshow
        </Button>
      </form>
    </div>
  )
}

// The spoken-word line. The arrow at its start folds it away to give the pictures the room (the same setting as Settings → Spoken words
// under the board), leaving only the arrow to bring it back.
function Ticker() {
  const ticker = useApp((s) => s.ticker)
  const hearing = useApp((s) => s.hearing)
  const on = useApp((s) => s.prefs.tickerOn)
  const a = useApp((s) => s.actions)
  const label = on ? "Hide the spoken words" : "Show the spoken words"
  return (
    <div data-tour="ticker" className="ticker mt-2 flex shrink-0 items-end gap-2 border-t border-board-line px-1 pt-2 text-sm leading-relaxed text-board-muted">
      {/* no background of its own, open or folded: only the arrow, which brightens on hover */}
      <Tooltip>
        <TooltipTrigger render={
          <Button variant="ghost" size="icon-sm" aria-label={label} aria-expanded={on} onClick={() => a.setPref("tickerOn", !on)}
            className="shrink-0 bg-transparent text-board-muted hover:bg-transparent hover:text-board-foreground aria-expanded:bg-transparent aria-expanded:text-board-muted aria-expanded:hover:text-board-foreground dark:hover:bg-transparent" />
        }>
          {on ? <ChevronDown /> : <ChevronUp />}
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      {on ? (
        <div className="flex h-[2lh] min-w-0 flex-1 flex-col justify-end overflow-hidden" aria-hidden="true">
          <p>
            {ticker.length === 0 && !hearing && <span className="italic opacity-70">Words show up here as you go. Tap one to change its picture.</span>}
            {ticker.map((w) => (
              <span key={w.id} onClick={() => a.openWord(w.t)} title="Choose a picture for this word"
                className={cn("cursor-pointer hover:underline hover:decoration-dotted hover:underline-offset-4", w.hit && "hit font-medium", w.unsure && "unsure")}>
                {w.t}{" "}
              </span>
            ))}
            {/* heard but not drawn yet */}
            {hearing && <span className="hearing">{hearing}</span>}
          </p>
        </div>
      ) : null}
    </div>
  )
}

/** the controls along the bottom: the microphone, start over, back, play or pause, next, and the reading pace (the last two
 * not in Just talk) */
function Controls() {
  const playing = useApp((s) => s.playing)
  const listening = useApp((s) => s.listening)
  const talk = useApp((s) => s.talk)
  const speed = useApp((s) => s.prefs.speed)
  const supported = useApp((s) => s.voice.supported)
  // while the start card shows, its Start button is the one main action
  const startShowing = useApp((s) => s.stage === "empty" && !s.talk)
  const a = useApp((s) => s.actions)
  return (
    <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-3 sm:grid-cols-[1fr_auto_1fr]" data-tour="controls">
      <div className="justify-self-start">
        <BoardButton label={listening ? "Stop listening (M)" : "Microphone (M)"} onClick={a.micToggle} pressed={listening} disabled={!supported}
          className={cn("size-10 rounded-full border border-board-edge", listening && "border-live bg-live text-white hover:bg-live/90 aria-pressed:bg-live")}>
          {listening ? <Mic /> : <MicOff />}
        </BoardButton>
      </div>
      <div className="flex items-center gap-2 justify-self-center">
        <BoardButton label="Start over" onClick={a.restart} className="size-10"><RotateCcw /></BoardButton>
        <BoardButton label="Previous scene (←)" onClick={a.prevScene} className="size-10"><SkipBack /></BoardButton>
        {!talk && (
          <Button aria-label={playing ? "Pause (Space)" : "Play (Space)"} onClick={a.togglePlay} variant={startShowing ? "ghost" : "default"}
            className={cn("size-12 rounded-full", startShowing ? cn("border border-board-edge", onBoard) : "bg-brand text-brand-foreground hover:bg-brand/90")}>
            {playing ? <Pause className="size-5 fill-current" /> : <Play className="size-5 translate-x-px fill-current" />}
          </Button>
        )}
        <BoardButton label="Next sentence (→)" onClick={a.nextSentence} className="size-10"><SkipForward /></BoardButton>
      </div>
      {!talk && (
        <ToggleGroup value={[String(speed)]} onValueChange={(v: string[]) => v[0] && a.setPref("speed", +v[0])} aria-label="Reading pace"
          className="col-span-2 justify-self-center rounded-lg border border-board-edge p-1 sm:col-span-1 sm:justify-self-end" spacing={0}>
          {PACES.map((p) => (
            <ToggleGroupItem key={p.wpm} value={String(p.wpm)} size="sm"
              className="h-6 rounded-sm px-3 text-xs font-medium text-board-muted hover:bg-board-hover hover:text-board-foreground data-[pressed]:bg-board-press data-[pressed]:text-board-foreground">
              {p.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </div>
  )
}

export function Board() {
  const stage = useApp((s) => s.stage)
  const talk = useApp((s) => s.talk)
  const listening = useApp((s) => s.listening)
  const fullscreen = useApp((s) => s.fullscreen)
  const prefs = useApp((s) => s.prefs)
  const chart = useApp((s) => s.boardIsTalk && s.prefs.flow)
  return (
    <section id="board" aria-label="Storyboard" data-tour="board"
      className={cn("board relative flex scroll-mt-16 h-[calc(100svh-6.25rem)] min-h-[560px] flex-col rounded-xl border border-board-line bg-board px-4 pt-4 pb-4 text-board-foreground shadow-[var(--shadow-board)] sm:px-5",
        talk && "talking", listening && "mic-on", fullscreen && "is-fullscreen", !prefs.labels && "no-labels", prefs.calm && "calm",
        prefs.unsure && "show-unsure")}>
      <BoardHeader />
      <Dots />
      {/* everything else has a fixed height; this middle area gets what is left and scrolls if a screen is very short */}
      <div className="relative flex min-h-0 flex-1 items-center-safe justify-center overflow-y-auto px-1 py-4">
        {stage === "empty" && (talk ? <TalkScreen /> : <StartCard />)}
        {stage === "hero" && <Hero />}
        {stage === "recap" && <Recap />}
      </div>
      {/* the scenes so far: Just talk's as a flow chart, a lesson's as a strip of pictures */}
      {chart ? <FlowChart /> : <Filmstrip />}
      {talk && <TalkBar />}
      <Ticker />
      <Controls />
    </section>
  )
}
