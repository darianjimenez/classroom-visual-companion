// The bar along the top: the logo (back to the home screen), Lessons / Just talk, search (⌘K), and the buttons for the side panels, the guide and the
// teacher's account.
import type * as React from "react"
import { BookOpen, CircleHelp, Images, Mic, Search, SlidersHorizontal } from "lucide-react"
import { useApp } from "@/app/store"
import { AccountButton } from "@/components/app/account"
import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect x="2" y="5" width="28" height="22" rx="6" fill="var(--brand)" />
      <rect x="6.5" y="10" width="11" height="8.5" rx="2" fill="var(--paper)" />
      <circle cx="10" cy="14.2" r="2" fill="#F6C343" />
      <path d="M21 11.5h5M21 15.5h3.5M7.5 22h17" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    </svg>
  )
}

function IconButton({ label, onClick, children, className, tour }: { label: string; onClick: () => void; children: React.ReactNode; className?: string; tour?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label={label} onClick={onClick} className={className} data-tour={tour} />}>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function Header() {
  const talk = useApp((s) => s.talk)
  const home = useApp((s) => s.home)
  const a = useApp((s) => s.actions)
  return (
    <header className="sticky top-0 z-30 border-b bg-background">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-3 sm:gap-3 sm:px-5">
        <button type="button" onClick={a.goHome} aria-label="Plato, home"
          className="flex min-w-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Logo className="size-7 shrink-0" />
          <span className="hidden text-xl leading-none font-bold tracking-tight text-brand sm:inline">plato</span>
        </button>
        <Tabs value={home ? null : talk ? "talk" : "lessons"} onValueChange={(v) => (v === "talk" ? a.enterTalk() : a.showLessons())} className="mx-auto">
          <TabsList>
            <TabsTrigger value="lessons" className="px-2 sm:px-3"><BookOpen />Lessons</TabsTrigger>
            <TabsTrigger value="talk" className="px-2 sm:px-3" data-tour="talk-tab"><Mic />Just talk</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-1">
          <Button variant="outline" className="hidden w-44 justify-start gap-2 text-muted-foreground md:inline-flex" onClick={() => a.setCommandOpen(true)} data-tour="search">
            <Search />
            <span>Search</span>
            <KbdGroup className="ml-auto"><Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd><Kbd>K</Kbd></KbdGroup>
          </Button>
          <IconButton label="Search" onClick={() => a.setCommandOpen(true)} className="hidden sm:inline-flex md:hidden" tour="search"><Search /></IconButton>
          <IconButton label="Pictures and diagrams" onClick={() => a.openPanel("pictures")} tour="pictures"><Images /></IconButton>
          <IconButton label="Settings" onClick={() => a.openPanel("settings")} tour="settings"><SlidersHorizontal /></IconButton>
          <IconButton label="Guide" onClick={a.openGuide} tour="guide"><CircleHelp /></IconButton>
          <span data-tour="account" className="inline-flex"><AccountButton /></span>
        </div>
      </div>
    </header>
  )
}
