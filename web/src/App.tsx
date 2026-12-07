// The whole page: the header, then the home screen or the board and the lesson list, the side panels and dialogs, and the keyboard shortcuts.
// Everything it shows comes from the store (app/store/).
import * as React from "react"
import { useApp } from "@/app/store"
import { AccountPanel } from "@/components/app/account"
import { Board } from "@/components/app/board"
import { CommandMenu, GuideDialog, WordDialog } from "@/components/app/dialogs"
import { IntroTour } from "@/components/app/intro"
import { Home } from "@/components/app/home"
import { Header } from "@/components/app/header"
import { LessonList } from "@/components/app/lesson-list"
import { LessonPanel } from "@/components/app/lesson-panel"
import { PicturesPanel, SettingsPanel } from "@/components/app/panels"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"

/** the keyboard shortcuts the guide lists (Space, the arrows, T, M, R, F, ?, ⌘K), ignored while typing or with a dialog open */
function useShortcuts() {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useApp.getState(), a = s.actions
      // the intro tour takes the keyboard until it is done
      if (s.intro != null) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); a.setCommandOpen(!s.commandOpen); return }
      const t = e.target as HTMLElement | null, tag = t?.tagName
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT" || t?.isContentEditable) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (s.guideOpen || s.wordDialog.open || s.commandOpen || s.panel) return
      // on the home screen there is nothing to play yet: only Just talk and the guide
      if (s.home && e.key !== "t" && e.key !== "T" && e.key !== "?") return
      // let focused buttons handle Space and Enter themselves
      if ((e.key === " " || e.key === "Enter") && (tag === "BUTTON" || t?.getAttribute("role") === "button")) return
      if (s.talk && e.key === " ") { e.preventDefault(); a.micToggle(); return }
      switch (e.key) {
        case " ": e.preventDefault(); a.togglePlay(); break
        case "t": case "T": a.enterTalk(); break
        case "ArrowRight": case "PageDown": e.preventDefault(); a.nextSentence(); break
        case "ArrowLeft": case "PageUp": e.preventDefault(); a.prevScene(); break
        case "r": case "R": a.toggleRecap(); break
        case "f": case "F": a.toggleFullscreen(); break
        case "m": case "M": a.micToggle(); break
        case "?": a.openGuide(); break
        case "Escape": a.hideRecap(); break
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])
}

export default function App() {
  const talk = useApp((s) => s.talk)
  const home = useApp((s) => s.home)
  React.useEffect(() => { useApp.getState().actions.init() }, [])
  useShortcuts()
  return (
    <TooltipProvider delay={400}>
      <Header />
      {home ? <Home /> : <main className={talk
        ? "mx-auto grid max-w-[1100px] grid-cols-[minmax(0,1fr)] gap-5 px-3 py-4 sm:px-5 sm:py-5"
        : "mx-auto grid max-w-[1440px] items-start gap-5 px-3 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(0,1fr)_360px]"}>
        <Board />
        {!talk && <LessonList />}
      </main>}
      <LessonPanel />
      <SettingsPanel />
      <PicturesPanel />
      <AccountPanel />
      <GuideDialog />
      <WordDialog />
      <CommandMenu />
      <IntroTour />
      <Toaster position="bottom-center" />
    </TooltipProvider>
  )
}
