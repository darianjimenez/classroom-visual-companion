// The bar along the top: the logo (back to the home screen), Lessons / Just talk, search (⌘K), and the buttons for the side panels, the guide and the
// teacher's account. On a phone those buttons don't fit beside the tabs, so they're in one menu (the teacher's picture stays out).
import type * as React from "react"
import { Menu } from "@base-ui/react/menu"
import { BookOpen, CircleHelp, Images, LogIn, Menu as MenuIcon, Mic, Search, SlidersHorizontal } from "lucide-react"
import { useApp } from "@/app/store"
import { AccountButton } from "@/components/app/account"
import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
// Plato's logo: the word with figures standing on its letters (the original's white background made transparent)
import logo from "@/assets/plato-logo.png"

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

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
          className="flex shrink-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <img src={logo} alt="" width={222} height={144} className="h-9 w-auto sm:h-11" draggable={false} />
        </button>
        <Tabs value={home ? null : talk ? "talk" : "lessons"} onValueChange={(v) => (v === "talk" ? a.enterTalk() : a.showLessons())} className="mx-auto">
          <TabsList>
            {/* the narrowest phones drop the tabs' icons, so the words still fit */}
            <TabsTrigger value="lessons" className="px-2 sm:px-3 max-[359px]:[&_svg]:hidden"><BookOpen />Lessons</TabsTrigger>
            <TabsTrigger value="talk" className="px-2 sm:px-3 max-[359px]:[&_svg]:hidden" data-tour="talk-tab"><Mic />Just talk</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="hidden items-center gap-1 sm:flex">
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
        <div className="flex items-center gap-1 sm:hidden">
          <span data-tour="account" className="inline-flex empty:hidden"><AccountButton compact /></span>
          <PhoneMenu />
        </div>
      </div>
    </header>
  )
}

const ITEM = "flex min-h-10 cursor-default items-center gap-2.5 rounded-md px-2.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"

/** the phone's menu: what the buttons on the right do on a wider screen */
function PhoneMenu() {
  const a = useApp((s) => s.actions)
  const account = useApp((s) => s.account)
  // signing in goes here too while the teacher isn't (signed in, their picture sits beside the menu)
  const signIn = account.on && account.status !== "checking" && (account.status === "out" || !account.teacher)
  return (
    <Menu.Root>
      <Menu.Trigger render={<Button variant="ghost" size="icon" aria-label="Menu" data-tour="menu" />}><MenuIcon /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={6} className="isolate z-50">
          <Menu.Popup className="min-w-52 origin-(--transform-origin) rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
            <Menu.Item className={ITEM} onClick={() => a.setCommandOpen(true)}><Search />Search</Menu.Item>
            <Menu.Item className={ITEM} onClick={() => a.openPanel("pictures")}><Images />Pictures and diagrams</Menu.Item>
            <Menu.Item className={ITEM} onClick={() => a.openPanel("settings")}><SlidersHorizontal />Settings</Menu.Item>
            <Menu.Item className={ITEM} onClick={a.openGuide}><CircleHelp />Guide</Menu.Item>
            {signIn && <Menu.Item className={ITEM} onClick={() => a.openPanel("account")}><LogIn />Sign in</Menu.Item>}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
