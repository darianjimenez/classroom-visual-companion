// Just talk's storyboard, under the big picture: everything said so far as a flow chart, each idea joined to the ones before
// by what was said between them. It grows to the right as the teacher talks, keeping the newest in view; a box brings its
// scene back up on the board. What goes where is worked out in app/store/flow.ts.
import * as React from "react"
import { E, flowUnits, useApp, type FlowJoin, type FlowUnit, type SceneItem } from "@/app/store"
import { cn } from "@/lib/utils"
import { When } from "./when"

// the colours the scenes give these actions (engine/render.js), so an arrow looks the same in both
const REL_COLOR: Record<string, string> = { heats: "#E06D3A", cools: "#4A90C8", powers: "#E9A23B", rises: "#3F7FAF", falls: "#3F7FAF", needs: "#4F9D78", splits: "#D9674B" }
// the last this many scenes (the slideshow keeps every one)
const KEEP = 60

export function FlowChart() {
  const frames = useApp((s) => s.frames)
  const viewing = useApp((s) => s.viewing)
  const stage = useApp((s) => s.stage)
  const calm = useApp((s) => s.prefs.calm)
  const units = React.useMemo(() => flowUnits(frames.slice(-KEEP)), [frames])
  const box = React.useRef<HTMLDivElement>(null)
  // the newest idea in view, or the one on the board if it was brought back from further along
  React.useEffect(() => {
    const el = box.current
    if (!el) return
    const behavior = calm || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    const last = units.length ? units[units.length - 1].n : null
    if (viewing != null && viewing !== last) el.querySelector('[data-n="' + viewing + '"]')?.scrollIntoView({ inline: "nearest", block: "nearest", behavior })
    else el.scrollTo({ left: el.scrollWidth, behavior })
  }, [units.length, viewing, calm, units])
  if (stage !== "hero") return null
  return (
    <div ref={box} role="region" aria-label="Flow chart of the talk so far"
      className="flow thumb-scroll flex h-[calc(var(--node)+72px)] shrink-0 items-center overflow-x-auto overflow-y-hidden border-t border-board-line px-2 pt-2">
      {!units.length && <p className="px-1 text-sm text-board-muted">The flow chart of what you say builds up here.</p>}
      {/* (mx-auto: in the middle while it's short, from the start once it's longer than the board) */}
      <ol className="mx-auto flex w-max items-center py-1">
        {units.map((u) => <Step key={u.id} u={u} current={u.n === viewing} />)}
      </ol>
    </div>
  )
}

/** one box of the chart with the join that leads into it; it brings its scene back up on the board */
function Step({ u, current }: { u: FlowUnit; current: boolean }) {
  const b = u.box
  const view = useApp((s) => s.actions.viewFrame)
  return (
    <li className="flow-step flex items-center self-stretch" data-n={u.n}>
      {u.join && <Join j={u.join} />}
      {/* the scene on the board now is outlined; one changed by what was said next is drawn in again, with a glow */}
      <button type="button" key={u.revised} onClick={() => view(u.n)} aria-label={"Scene " + u.n + ": " + u.said} title={u.said}
        className={cn("flow-box press relative self-center rounded-xl bg-paper text-left shadow-[var(--shadow-thumb)] ring-1 ring-board-line outline-none focus-visible:ring-2 focus-visible:ring-board-foreground",
          u.revised && "revised", current && "ring-[3px] ring-board-foreground ring-offset-2 ring-offset-board")}>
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
      </button>
    </li>
  )
}

/** one picture in a box, with its word under it */
function Item({ it, faded }: { it: SceneItem; faded: boolean }) {
  const svg = React.useMemo(() => E.itemSVG(it, faded), [it, faded])
  return (
    // (a word can be wider than its picture: "caterpillar" under a small drawing)
    <span className="flow-item flex max-w-[calc(var(--node)*1.9)] min-w-(--node) flex-col items-center">
      <span className="block size-(--node)" dangerouslySetInnerHTML={{ __html: svg }} />
      <span className="flow-label max-w-full truncate px-0.5 text-center font-caption text-[max(13px,calc(var(--node)*0.15))] leading-tight font-semibold text-neutral-800">{it.label}</span>
      {it.gone && <span className="flow-label max-w-full truncate px-0.5 text-center text-[max(11px,calc(var(--node)*0.11))] leading-tight text-neutral-500">{it.gone}</span>}
    </span>
  )
}

/** what joins a box to the one before: an arrow with the action said, the linking word, "+", or a dashed arrow to the next idea.
 * The line sits level with the boxes' middle, the word just above it */
function Join({ j }: { j: FlowJoin }) {
  if (j.kind === "plus") return <span className="px-[calc(var(--node)*0.12)] font-caption text-[calc(var(--node)*0.3)] font-semibold text-board-foreground" aria-hidden="true">+</span>
  const next = j.kind === "next", len = Math.min(j.label.length, 18)
  // (wide enough for its word at the size it's drawn: em is the word's own size here)
  return (
    <span aria-hidden="true" className={cn("flow-join grid shrink-0 grid-rows-[1fr_auto_1fr] items-center px-[calc(var(--node)*0.05)] font-caption text-[max(13px,calc(var(--node)*0.15))]", next ? "text-board-muted" : "text-board-foreground")}
      style={{ width: next ? "calc(var(--node) * 0.42)" : "max(calc(var(--node) * 0.62), calc(" + len + " * 0.6em + 1.2em))" }}>
      <span className="flow-verb self-end pb-1 text-center leading-tight font-semibold text-balance">{j.label}</span>
      <span className="flow-line flex items-center" style={{ color: j.kind === "arrow" ? REL_COLOR[j.rel] : undefined }}>
        <span className={cn("h-0 flex-1 border-current", next ? "border-t-2 border-dashed" : j.rel === "becomes" ? "border-t-[3px] border-dashed" : "border-t-[3px]")} />
        {j.kind !== "word" && <svg viewBox="0 0 10 12" className={cn("-ml-px shrink-0 fill-current", next ? "h-2.5 w-2" : "h-3 w-2.5")}><path d="M0 0L10 6L0 12Z" /></svg>}
      </span>
      <span />
    </span>
  )
}
