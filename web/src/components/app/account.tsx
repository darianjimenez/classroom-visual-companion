// The teacher's account: the button in the header, and the panel for signing in with Google or Microsoft, seeing whether
// everything is saved, the classes taught, signing out and deleting the account.
import * as React from "react"
import { BookOpen, Check, CloudOff, LoaderCircle, LogIn, Mic, TriangleAlert } from "lucide-react"
import { cn } from "@/lib/utils"
import { LESSONS, plural, useApp, type AccountState, type Entry, type Provider } from "@/app/store"
import { Panel } from "@/components/app/panel"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

// the two companies' own marks, as their sign-in guidelines ask
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-[18px]">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
function MicrosoftMark() {
  return (
    <svg viewBox="0 0 21 21" aria-hidden="true" className="size-[18px]">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  )
}

const initials = (name: string) => name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?"
const viaName = (p: string) => (p === "google" ? "Google" : p === "azure" ? "Microsoft" : "")

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-foreground", className)}>
      {initials(name)}
    </span>
  )
}

/** the header's button: Sign in, or the teacher's initials */
export function AccountButton() {
  const account = useApp((s) => s.account)
  const a = useApp((s) => s.actions)
  if (!account.on) return null
  if (account.status === "checking") return <span className="mx-0.5 size-7 animate-pulse rounded-full bg-muted" aria-hidden="true" />
  if (account.status === "out" || !account.teacher)
    return <Button variant="outline" size="sm" onClick={() => a.openPanel("account")}><LogIn />Sign in</Button>
  const t = account.teacher
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label={"Your account: " + t.name} onClick={() => a.openPanel("account")} className="relative" />}>
        <Avatar name={t.name} />
        {account.sync !== "saved" && (
          <span className={cn("absolute right-0.5 bottom-0.5 size-2.5 rounded-full ring-2 ring-background", account.sync === "saving" ? "bg-muted-foreground" : account.sync === "waiting" ? "bg-amber-500" : "bg-destructive")} aria-hidden="true" />
        )}
      </TooltipTrigger>
      <TooltipContent>{t.name}</TooltipContent>
    </Tooltip>
  )
}

function SyncLine({ account }: { account: AccountState }) {
  const { sync, waiting, error } = account
  const [Icon, text, tone] =
    sync === "saving" ? [LoaderCircle, "Saving to your account…", ""] as const
    : sync === "waiting" ? [CloudOff, waiting ? "Not connected. " + plural(waiting, "change is", "changes are") + " kept on this computer and will be saved when you're back online." : "Not connected. You're seeing the copy from your last visit.", "text-amber-700 dark:text-amber-400"] as const
    : sync === "error" ? [TriangleAlert, "Couldn't save to your account (" + error + "). Plato will keep trying.", "text-destructive"] as const
    : [Check, "Everything is saved to your account.", ""] as const
  return (
    <p className={cn("flex items-start gap-2 text-sm text-muted-foreground", tone)} role="status">
      <Icon className={cn("mt-0.5 size-4 shrink-0", sync === "saving" && "animate-spin")} aria-hidden="true" />
      {text}
    </p>
  )
}

// ---------- the classes taught, by day ----------
const dayKey = (d: Date) => d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate()
function dayName(d: Date) {
  const today = new Date(), yesterday = new Date(Date.now() - 864e5)
  if (dayKey(d) === dayKey(today)) return "Today"
  if (dayKey(d) === dayKey(yesterday)) return "Yesterday"
  return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" })
}
function HistoryList() {
  const history = useApp((s) => s.history)
  const mine = useApp((s) => s.mine)
  const a = useApp((s) => s.actions)
  const days = React.useMemo(() => {
    const out: { day: string; items: Entry[] }[] = []
    for (const e of history) {
      const day = dayName(new Date(e.at)), last = out[out.length - 1]
      if (last && last.day === day) last.items.push(e); else out.push({ day, items: [e] })
    }
    return out
  }, [history])
  // a lesson can be opened again if it's still in the library or saved
  const known = React.useMemo(() => new Set(LESSONS.concat(mine).map((L) => L.id)), [mine])
  if (!history.length) return <p className="py-2 text-sm text-muted-foreground">Lessons you play and Just talks you give while signed in will show here.</p>
  return (
    <div className="flex flex-col gap-3">
      {days.map((g) => (
        <section key={g.day}>
          <h4 className="pb-1 text-xs font-medium text-muted-foreground">{g.day}</h4>
          <ul className="flex flex-col">
            {g.items.map((e) => {
              const Icon = e.kind === "talk" ? Mic : BookOpen
              const time = new Date(e.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
              const canOpen = !!e.lessonId && known.has(e.lessonId)
              const body = (
                <>
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{e.title}</span>
                    <span className="block text-xs text-muted-foreground">{time} · {e.kind === "talk" ? plural(e.scenes, "picture", "pictures") : plural(e.scenes, "scene", "scenes")}</span>
                  </span>
                </>
              )
              return (
                <li key={e.id}>
                  {canOpen
                    ? <button type="button" onClick={() => a.openFromHistory(e)} className="press flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50" aria-label={"Open " + e.title}>{body}</button>
                    : <div className="flex items-center gap-3 px-2 py-1.5">{body}</div>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function SignInButtons({ busy }: { busy: AccountState["busy"] }) {
  const a = useApp((s) => s.actions)
  const one = (p: Provider, label: string, Mark: () => React.ReactElement) => (
    <Button variant="outline" size="lg" className="h-11 w-full justify-center gap-3 text-sm" disabled={!!busy} onClick={() => a.signIn(p)}>
      {busy === p ? <LoaderCircle className="animate-spin" /> : <Mark />}
      {label}
    </Button>
  )
  return (
    <div className="flex flex-col gap-2">
      {one("google", "Continue with Google", GoogleMark)}
      {one("azure", "Continue with Microsoft", MicrosoftMark)}
    </div>
  )
}

function DeleteAccount({ busy }: { busy: AccountState["busy"] }) {
  const a = useApp((s) => s.actions)
  const [confirming, setConfirming] = React.useState(false)
  return (
    <section className="flex flex-col gap-2">
      {!confirming ? (
        <Button variant="ghost" size="sm" className="self-start text-muted-foreground hover:text-destructive" disabled={!!busy} onClick={() => setConfirming(true)}>
          Delete my account
        </Button>
      ) : (
        <div className="flex flex-col gap-3 rounded-lg border border-destructive/40 p-3">
          <p className="text-sm">This deletes your account and everything in it: saved lessons, word pictures, settings and history. It can't be undone.</p>
          <div className="flex gap-2">
            <Button variant="destructive" disabled={!!busy} onClick={a.deleteAccount}>
              {busy === "delete" && <LoaderCircle className="animate-spin" />}Delete everything
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </section>
  )
}

export function AccountPanel() {
  const open = useApp((s) => s.panel === "account")
  const account = useApp((s) => s.account)
  const saved = useApp((s) => s.mine.length)
  const a = useApp((s) => s.actions)
  const t = account.status === "in" ? account.teacher : null
  return (
    <Panel open={open && account.on} onClose={a.closePanel} title={t ? "Your account" : "Sign in"}
      description={t ? undefined : "Keep your lessons, word pictures, settings and the classes you've taught, on any computer."}>
      {!t ? (
        <div className="flex flex-col gap-5">
          <SignInButtons busy={account.busy} />
          {saved > 0 && <p className="text-sm text-muted-foreground">The {plural(saved, "lesson", "lessons")} saved on this computer will go into your account.</p>}
          <p className="text-xs text-muted-foreground">
            Works with school and personal accounts. What's said in class is never kept: only lessons you save, your word pictures and
            settings, and a list of which lessons you taught and when.
          </p>
          {account.status === "checking" && <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Checking whether you're signed in…</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <Avatar name={t.name} className="size-10 text-sm" />
            <div className="min-w-0">
              <p className="truncate font-medium">{t.name}</p>
              <p className="truncate text-sm text-muted-foreground">{t.email}{viaName(t.provider) ? " · " + viaName(t.provider) : ""}</p>
            </div>
          </div>
          <SyncLine account={account} />
          <Separator />
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-medium text-muted-foreground">Classes you've taught</h3>
            <HistoryList />
          </section>
          <Separator />
          <section className="flex flex-col gap-2">
            <Button variant="outline" className="self-start" disabled={!!account.busy} onClick={a.signOut}>
              {account.busy === "out" && <LoaderCircle className="animate-spin" />}Sign out
            </Button>
            <p className="text-xs text-muted-foreground">Signing out takes your lessons off this computer. They stay in your account.</p>
          </section>
          {/* a fresh confirmation each time the panel opens */}
          <DeleteAccount key={String(open)} busy={account.busy} />
        </div>
      )}
    </Panel>
  )
}
