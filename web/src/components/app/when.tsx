// The time tag on a scene ("65 million years ago", "1770"): on the board's picture and on the flow chart's boxes.
import { CalendarDays } from "lucide-react"
import { cn } from "@/lib/utils"

/** when what a scene shows happened ("65 million years ago", "1770"), on the edge of its card so it covers no picture */
export function When({ when, className }: { when: string; className?: string }) {
  return (
    <span className={cn("tabular absolute z-10 flex max-w-[70%] items-center gap-1 truncate rounded-full bg-board px-2 py-0.5 font-semibold text-board-foreground ring-1 ring-board-edge", className)}>
      <CalendarDays className="size-[1.1em] shrink-0" aria-hidden="true" /><span className="truncate">{when}</span>
    </span>
  )
}
