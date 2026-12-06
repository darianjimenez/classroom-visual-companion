// Just talk as a flow chart: every idea stays on the board as it's said, joined to the ones before by what was said between
// them. What goes where is worked out in app/store/flow.ts; this draws it, as large as the board allows, and keeps the newest
// in view.
import * as React from "react"
import { E, flowUnits, useApp, type FlowJoin, type FlowUnit, type SceneItem } from "@/app/store"
import { cn } from "@/lib/utils"
import { When } from "./when"

// the colours the scenes give these actions (engine/render.js), so an arrow looks the same in both
const REL_COLOR: Record<string, string> = { heats: "#E06D3A", cools: "#4A90C8", powers: "#E9A23B", rises: "#3F7FAF", falls: "#3F7FAF", needs: "#4F9D78", splits: "#D9674B" }
// the smallest pictures still readable from the back of the room; past that, the oldest scroll up out of view
const SMALLEST = 72
// the last this many scenes (the slideshow keeps every one)
const KEEP = 60

export function FlowChart() {
  const frames = useApp((s) => s.frames)
  const viewing = useApp((s) => s.viewing)
  const heroMode = useApp((s) => s.heroMode)
  const calm = useApp((s) => s.prefs.calm)
  const units = React.useMemo(() => flowUnits(frames.slice(-KEEP)), [frames])
  const box = React.useRef<HTMLDivElement>(null)
  // top: the largest pictures for this board; step: how many times the chart has outgrown it since
  const [fit, setFit] = React.useState({ top: 150, step: 0 })
  // (small steps, so it ends up close to the largest size that fits)
  const node = Math.max(SMALLEST, Math.round(fit.top * 0.93 ** fit.step))
  // a scene looked at again from the slideshow is outlined where it is
  const focus = heroMode === "history" ? viewing : null

  // the board's size (full screen, a tablet turned round) sets the largest pictures; the chart starts there again
  React.useLayoutEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === "undefined") return
    let w = 0, h = 0
    const ro = new ResizeObserver(() => {
      // (offset sizes: a scrollbar coming and going doesn't change them, so fitting can't flicker)
      if (el.offsetWidth === w && el.offsetHeight === h) return
      w = el.offsetWidth; h = el.offsetHeight
      setFit({ top: Math.round(Math.max(84, Math.min(184, h * 0.34, w * 0.2))), step: 0 })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // (a new talk starts large again: the board is empty in between, so the chart is made afresh)
  // the chart has outgrown the board: a step smaller, before the screen is drawn
  React.useLayoutEffect(() => {
    const el = box.current
    if (el && el.scrollHeight > el.clientHeight + 1 && node > SMALLEST) setFit((f) => ({ ...f, step: f.step + 1 }))
  }, [units, node])
  // the newest idea in view, or the one looked at again
  React.useEffect(() => {
    const el = box.current
    if (!el) return
    const behavior = calm || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    if (focus != null) el.querySelector('[data-n="' + focus + '"]')?.scrollIntoView({ block: "nearest", behavior })
    else el.scrollTo({ top: el.scrollHeight, behavior })
  }, [units.length, node, focus, calm])

  return (
    <div ref={box} role="region" aria-label="Flow chart of the talk" style={{ "--node": node + "px" } as React.CSSProperties}
      className="flow thumb-scroll flex size-full flex-col overflow-x-hidden overflow-y-auto">
      {/* my-auto: in the middle of the board while it fits, from the top once it scrolls */}
      <ol className="my-auto flex flex-wrap items-center justify-center gap-y-[calc(var(--node)*0.32)] px-2 py-4">
        {units.map((u) => <Step key={u.id} u={u} focus={u.n === focus} />)}
      </ol>
    </div>
  )
}

function Step({ u, focus }: { u: FlowUnit; focus: boolean }) {
  const b = u.box
  return (
    <li className="flow-step flex items-center self-stretch" data-n={u.n} aria-label={u.said}>
      {u.join && <Join j={u.join} />}
      {/* changed by what was said next: drawn in again, with a glow */}
      <div key={u.revised} className={cn("flow-box relative self-center rounded-xl bg-paper shadow-[var(--shadow-thumb)] ring-1 ring-board-line",
        u.revised && "revised", focus && "ring-[3px] ring-board-foreground ring-offset-2 ring-offset-board")}>
        {/* the time it happened, inside the box at the top (a box can be narrower than the time: it widens to fit, rather
            than the time running off the board) */}
        {u.when && <When when={u.when} className="static mx-auto mt-[calc(var(--node)*0.06)] -mb-1 w-fit max-w-none text-[max(11px,calc(var(--node)*0.12))] whitespace-nowrap" />}
        {b.kind === "card" ? (
          <div className="w-[calc(var(--node)*2.4)] overflow-hidden rounded-lg p-1" dangerouslySetInnerHTML={{ __html: b.svg }} />
        ) : (
          <div className="flex flex-col items-center px-[calc(var(--node)*0.08)] pt-[calc(var(--node)*0.06)] pb-[calc(var(--node)*0.05)]">
            <div className="flex items-start gap-[calc(var(--node)*0.08)]">
              {b.items.map((it) => <Item key={it.key + "|" + (it.gone || "")} it={it} faded={b.faded} />)}
            </div>
            {b.tag && <span className="flow-tag mt-0.5 max-w-[calc(var(--node)*2.4)] truncate font-caption text-[max(12px,calc(var(--node)*0.13))] leading-tight text-neutral-600 italic">{b.tag}</span>}
          </div>
        )}
      </div>
    </li>
  )
}

function Item({ it, faded }: { it: SceneItem; faded: boolean }) {
  const svg = React.useMemo(() => E.itemSVG(it, faded), [it, faded])
  return (
    <figure className="flow-item flex w-(--node) flex-col items-center">
      <span className="block size-(--node)" dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="flow-label w-full truncate text-center font-caption text-[max(13px,calc(var(--node)*0.15))] leading-tight font-semibold text-neutral-800">{it.label}</figcaption>
      {it.gone && <span className="flow-label w-full truncate text-center text-[max(11px,calc(var(--node)*0.11))] leading-tight text-neutral-500">{it.gone}</span>}
    </figure>
  )
}

/** what joins a box to the one before: an arrow with the action said, the linking word, "+", or a dashed arrow to the next idea.
 * The line sits level with the boxes' middle, the word just above it */
function Join({ j }: { j: FlowJoin }) {
  if (j.kind === "plus") return <span className="px-[calc(var(--node)*0.12)] font-caption text-[calc(var(--node)*0.3)] font-semibold text-board-foreground" aria-hidden="true">+</span>
  const next = j.kind === "next", len = Math.min(j.label.length, 18)
  return (
    <span aria-hidden="true" className={cn("flow-join grid shrink-0 grid-rows-[1fr_auto_1fr] items-center px-[calc(var(--node)*0.05)]", next ? "text-board-muted" : "text-board-foreground")}
      style={{ width: next ? "calc(var(--node) * 0.42)" : "max(calc(var(--node) * 0.62), calc(var(--node) * (0.3 + 0.085 * " + len + ")))" }}>
      <span className="flow-verb self-end pb-1 text-center font-caption text-[max(13px,calc(var(--node)*0.15))] leading-tight font-semibold text-balance">{j.label}</span>
      <span className="flow-line flex items-center" style={{ color: j.kind === "arrow" ? REL_COLOR[j.rel] : undefined }}>
        <span className={cn("h-0 flex-1 border-current", next ? "border-t-2 border-dashed" : j.rel === "becomes" ? "border-t-[3px] border-dashed" : "border-t-[3px]")} />
        {j.kind !== "word" && <svg viewBox="0 0 10 12" className={cn("-ml-px shrink-0 fill-current", next ? "h-2.5 w-2" : "h-3 w-2.5")}><path d="M0 0L10 6L0 12Z" /></svg>}
      </span>
      <span />
    </span>
  )
}
