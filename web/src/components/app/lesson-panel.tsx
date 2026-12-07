// The Lesson panel, where a lesson is made before class: its script (typed, pasted or from a file), the teacher's own
// pictures, and the storyboard Plato lays out from both, which the teacher looks over and can change sentence by
// sentence (another picture, or a word card in their own words with their own bold words). Then saving it. What happens is
// in app/store/ (visuals.ts, lessons.ts).
import * as React from "react"
import { FileUp, ImagePlus, Pencil, TriangleAlert, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { E, MAX_VISUALS, SCRIPT_TYPES, useApp, visualURL, type Choice, type StoryboardRow, type Visual } from "@/app/store"
import { Panel } from "@/components/app/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

/** a titled part of the panel */
function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** a button that opens the file picker */
function FileButton({ accept, multiple, onFiles, children }: { accept: string; multiple?: boolean; onFiles: (f: File[]) => void; children: React.ReactNode }) {
  const input = React.useRef<HTMLInputElement>(null)
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>{children}</Button>
      <input ref={input} type="file" accept={accept} multiple={multiple} hidden
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) onFiles(files) }} />
    </>
  )
}

// ---------- the script ----------
function ScriptPart() {
  const script = useApp((s) => s.script)
  const source = useApp((s) => s.source)
  const wc = useApp((s) => s.wordCount)
  const progress = useApp((s) => s.progress)
  const a = useApp((s) => s.actions)
  return (
    <Section title="Script" aside={<FileButton accept={SCRIPT_TYPES} onFiles={(f) => a.importScript(f[0])}><FileUp />Upload a script</FileButton>}>
      <Textarea
        value={script}
        onChange={(e) => a.setScript(e.target.value)}
        aria-label="Lesson script"
        placeholder="Paste or type what you'll say, or upload it. Name a topic, like “the water cycle”, to show its diagram."
        className="min-h-48 text-base leading-relaxed"
      />
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>{source.msg}</span>
        <span className="tabular shrink-0">{wc.words} words · {wc.sentences} sentences</span>
      </div>
      <p className="text-xs text-muted-foreground">Uploads can be plain text or Word (.docx). From Google Docs: File → Download → Microsoft Word.</p>
      {progress && <p className="text-xs text-muted-foreground">{progress}</p>}
    </Section>
  )
}

// ---------- the teacher's pictures ----------
function VisualCard({ v, where, crowded }: { v: Visual; where: number | null; crowded: boolean }) {
  useApp((s) => s.omVersion) // drawn again once the file has loaded
  const a = useApp((s) => s.actions)
  const url = visualURL(v.id)
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-2">
      <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-md bg-muted">
        {url ? <img src={url} alt={v.name} className="size-full object-contain" /> : <ImagePlus className="size-6 text-muted-foreground" />}
        <Button type="button" variant="secondary" size="icon-sm" aria-label={"Remove " + (v.name || "this picture")} onClick={() => a.removeVisual(v.id)}
          className="absolute top-1 right-1 size-7 opacity-90">
          <X />
        </Button>
      </div>
      <Input value={v.name} onChange={(e) => a.renameVisual(v.id, e.target.value)} placeholder="What it shows, like water cycle"
        aria-label="What this picture shows" className={cn("h-8 text-sm", !v.name.trim() && "border-amber-500")} />
      <p className={cn("text-xs", where ? "text-muted-foreground" : "text-amber-700 dark:text-amber-400")}>
        {where ? "Sentence " + where : crowded ? "Its sentence has another picture" : v.name.trim() ? "No sentence says this yet" : "Name it to place it"}
      </p>
    </div>
  )
}

/** the teacher's pictures: dropped or chosen, each named, and where in the storyboard it went */
function VisualsPart({ rows, crowded }: { rows: StoryboardRow[]; crowded: string[] }) {
  const visuals = useApp((s) => s.visuals)
  const signedIn = useApp((s) => s.account.status === "in")
  const a = useApp((s) => s.actions)
  const [over, setOver] = React.useState(false)
  const where = (id: string) => rows.find((r) => r.image === id)?.n ?? null
  const drop = (e: React.DragEvent) => { e.preventDefault(); setOver(false); a.addVisuals([...e.dataTransfer.files]) }
  return (
    <Section title={"Your pictures" + (visuals.length ? " (" + visuals.length + ")" : "")}
      aside={visuals.length < MAX_VISUALS && <FileButton accept="image/*" multiple onFiles={a.addVisuals}><ImagePlus />Add pictures</FileButton>}>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}
        className={cn("rounded-lg transition-colors", over && "bg-muted ring-2 ring-ring/50")}>
        {visuals.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {visuals.map((v) => <VisualCard key={v.id} v={v} where={where(v.id)} crowded={crowded.includes(v.id)} />)}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            Add photos, diagrams or slides for this lesson, or drop them here. Name each one with the words you'll say, and
            Plato puts it on the sentence that says them.
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {signedIn ? "Kept in your account with the lesson once you save it." : "Kept in this browser with the lesson once you save it."}{" "}
        Please don't add photos that show students.
      </p>
    </Section>
  )
}

// ---------- the storyboard ----------
const valueOf = (c: Choice | null) => (c == null ? "" : typeof c === "string" ? c : "card" in c ? "card" : "v:" + c.image)
const choiceOf = (v: string): Choice | null => (v === "" ? null : v.startsWith("v:") ? { image: v.slice(2) } : (v as "auto" | "words"))

/** A card in the teacher's own words: they write it, and tap the words to show in bold (those get the card's pictures). */
function CardEditor({ row, onDone }: { row: StoryboardRow; onDone: () => void }) {
  const a = useApp((s) => s.actions)
  const [text, setText] = React.useState(row.card?.text ?? row.text)
  const [bold, setBold] = React.useState<string[]>(row.card?.bold ?? [])
  const words = text.split(/\s+/).filter(Boolean)
  const toggle = (w: string) => { const k = E.normalize(w); if (k) setBold((b) => (b.includes(k) ? b.filter((x) => x !== k) : b.concat(k))) }
  const save = () => {
    const kept = bold.filter((k) => words.some((w) => E.normalize(w) === k))
    a.chooseScene(row.n, words.length ? { card: { text: words.join(" "), bold: kept } } : null)
    onDone()
  }
  return (
    <div className="flex flex-col gap-2 rounded-md border p-2">
      <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={140} aria-label={"Words for sentence " + row.n} className="h-8 text-sm"
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save() } if (e.key === "Escape") { e.stopPropagation(); onDone() } }} />
      {words.length > 0 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Tap a word to make it bold">
          {words.map((w, i) => {
            const on = bold.includes(E.normalize(w))
            return (
              <button key={i + w} type="button" onClick={() => toggle(w)} aria-pressed={on}
                className={cn("rounded px-1.5 py-0.5 text-sm transition-colors hover:bg-muted", on ? "bg-muted font-bold text-foreground" : "text-muted-foreground")}>
                {w}
              </button>
            )
          })}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Tap a word to make it bold. Bold words get pictures, if Plato has one.</p>
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={save}>Use these words</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}

/** one sentence of the storyboard: its scene, and a choice of what it shows instead (items) */
function StoryRow({ row, items }: { row: StoryboardRow; items: { value: string; label: string }[] }) {
  const a = useApp((s) => s.actions)
  const [editing, setEditing] = React.useState(false)
  return (
    <li className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 border-b py-3 last:border-b-0 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <div className="self-start overflow-hidden rounded-md bg-paper ring-1 ring-black/5">
        {row.svg
          ? <div className="[&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: row.svg }} />
          : <div className="flex aspect-[16/10] items-center justify-center px-2 text-center text-xs text-muted-foreground">No picture</div>}
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-sm leading-snug"><span className="tabular mr-1.5 text-muted-foreground">{row.n}</span>{row.text}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={valueOf(row.choice)} items={items}
            onValueChange={(v) => (v === "card" ? setEditing(true) : a.chooseScene(row.n, choiceOf(v as string)))}>
            <SelectTrigger size="sm" className="w-full max-w-56" aria-label={"Picture for sentence " + row.n}><SelectValue /></SelectTrigger>
            <SelectContent>
              {items.map((it) => <SelectItem key={it.value} value={it.value}>{it.label}</SelectItem>)}
            </SelectContent>
          </Select>
          {row.card && !editing && (
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(true)}><Pencil />Edit words</Button>
          )}
        </div>
        {editing && <CardEditor row={row} onDone={() => setEditing(false)} />}
      </div>
    </li>
  )
}

/** the storyboard: every sentence with the scene it will show, and the pictures no sentence names */
function StoryboardPart({ rows, unplaced }: { rows: StoryboardRow[]; unplaced: string[] }) {
  const visuals = useApp((s) => s.visuals)
  const items = React.useMemo(() => [
    { value: "", label: "Automatic" },
    { value: "auto", label: "Plato's picture" },
    { value: "words", label: "Just the words" },
    { value: "card", label: "Your own words" },
    ...visuals.map((v, i) => ({ value: "v:" + v.id, label: "Yours: " + (v.name.split(",")[0].trim() || "picture " + (i + 1)) })),
  ], [visuals])
  const missing = visuals.filter((v) => unplaced.includes(v.id))
  if (!rows.length) return null
  return (
    <Section title="Storyboard">
      <p className="text-xs text-muted-foreground">
        What each sentence will show: {visuals.length ? "your picture where its name is said, otherwise Plato's own" : "Plato's own pictures"}.
        Change any of them, then press Start on the board to try it.
      </p>
      {missing.length > 0 && (
        <p className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <TriangleAlert className="mt-px size-4 shrink-0" />
          <span>
            Not on the storyboard: {missing.map((v) => v.name.trim() || "picture " + (visuals.indexOf(v) + 1)).join(", ")}.
            Name {missing.length === 1 ? "it" : "them"} with words from the script, or choose {missing.length === 1 ? "it" : "them"} for a sentence below.
          </span>
        </p>
      )}
      <ol className="flex flex-col">{rows.map((r) => <StoryRow key={r.n + ":" + r.text} row={r} items={items} />)}</ol>
    </Section>
  )
}

// ---------- the rest ----------
function UnsurePart() {
  const unsure = useApp((s) => s.unsureWords)
  const a = useApp((s) => s.actions)
  if (!unsure.length) return null
  return (
    <Section title="Words that need your help">
      <p className="text-xs text-muted-foreground">These can mean different things, so they show no picture yet. Tap one to choose.</p>
      <div className="flex flex-wrap gap-2">
        {unsure.map((w) => (
          <Badge key={w} variant="outline" render={<button type="button" onClick={() => a.openWord(w)} />} className="cursor-pointer hover:bg-muted">{w}</Badge>
        ))}
      </div>
    </Section>
  )
}

/** "Plan with Claude": only where the page can reach Claude */
function ClaudePart() {
  const ai = useApp((s) => s.ai)
  const a = useApp((s) => s.actions)
  if (!ai.available) return null
  return (
    <Section title="Plan with Claude">
      <p className="text-xs text-muted-foreground">Claude reads the whole lesson once and picks pictures by meaning. It uses your Claude account. Your own pictures still go first.</p>
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" onClick={a.planWithClaude} disabled={ai.planning}>{ai.planning ? "Planning…" : "Plan scenes"}</Button>
        <div className="flex items-center gap-2">
          <Label htmlFor="use-ai" className="text-sm">Use the plan</Label>
          <Switch id="use-ai" checked={ai.useAi} onCheckedChange={(v) => a.setUseAi(!!v)} />
        </div>
      </div>
      {ai.status && <p className="text-xs text-muted-foreground">{ai.status}</p>}
    </Section>
  )
}

/** the lesson's title, and saving it (as a new lesson, or over the teacher's own one that is open) */
function SavePart() {
  const saveTitle = useApp((s) => s.saveTitle)
  const signedIn = useApp((s) => s.account.status === "in")
  const editing = useApp((s) => s.mine.find((L) => L.id === s.lessonId) ?? null)
  const a = useApp((s) => s.actions)
  return (
    <Section title={editing ? "Save “" + editing.title + "”" : "Save for next time"}>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); a.saveLesson(!!editing) }}>
        <Input value={saveTitle} onChange={(e) => a.setSaveTitle(e.target.value)} placeholder={editing ? editing.title : "Title, like Parts of a plant"}
          maxLength={60} aria-label="Lesson title" className="min-w-48 flex-1" />
        <Button type="submit">{editing ? "Save changes" : "Save"}</Button>
        {editing && <Button type="button" variant="ghost" onClick={() => a.saveLesson(false)}>Save as a new lesson</Button>}
      </form>
      <p className="text-xs text-muted-foreground">
        {signedIn ? "Saved to your account under My lessons, with your pictures and storyboard." : "Saved in this browser under My lessons, with your pictures and storyboard."}
      </p>
    </Section>
  )
}

export function LessonPanel() {
  const open = useApp((s) => s.panel === "script")
  const a = useApp((s) => s.actions)
  // the storyboard changes with every keystroke; it's laid out again once typing pauses
  const script = React.useDeferredValue(useApp((s) => s.script))
  const visuals = useApp((s) => s.visuals), chosen = useApp((s) => s.chosen), om = useApp((s) => s.omVersion), extra = useApp((s) => s.extra)
  // (the store keeps the last one, so this costs nothing while nothing changed)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const board = React.useMemo(() => a.storyboard(), [script, visuals, chosen, om, extra])
  return (
    <Panel open={open} onClose={a.closePanel} wide title="Lesson"
      description="What you'll say, and pictures of your own. Plato lays out the storyboard before class: check it, then press Start.">
      <div className="flex flex-col gap-8">
        <ScriptPart />
        <VisualsPart rows={board.rows} crowded={board.crowded} />
        <StoryboardPart rows={board.rows} unplaced={board.unplaced} />
        <UnsurePart />
        <ClaudePart />
        <SavePart />
      </div>
    </Panel>
  )
}
