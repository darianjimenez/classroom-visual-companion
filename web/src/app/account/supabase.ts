// The account service: Supabase, for signing in with Google and keeping each teacher's things in their own rows
// (supabase/migrations/). The site talks to it directly with the project's publishable key, which is safe in a web page: the
// database's row level security lets a signed-in teacher reach only their own rows.
//
// Only switched on when the site is built with a project (VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, see
// docs/accounts.md). Without one, Plato keeps everything on the device as before. The library itself (about 50 KB) is only
// fetched when accounts are on.
import type { SupabaseClient, User } from "@supabase/supabase-js"
import type { Lesson } from "../store/types.ts"
import { HISTORY_SHOWN, isLesson, type Entry, type Op, type Settings, type Snapshot } from "./sync.ts"

/** Google only for now. Adding another (Microsoft is "azure") takes its button, its setup in Supabase, and for Microsoft
 * `scopes: "email"` below, since Microsoft only gives an email address when asked for it */
export type Provider = "google"
export type Teacher = { id: string; name: string; email: string; provider: string }
export interface AccountService {
  /** called with the teacher signed in on this device once the client has looked (and finished a sign-in that just came back),
   * then again whenever that changes */
  watch(cb: (t: Teacher | null) => void): void
  /** goes off to Google and comes back signed in; resolves with a message only if it couldn't start */
  signIn(p: Provider): Promise<string | null>
  signOut(): Promise<void>
  /** resolves with a message if it failed */
  deleteAccount(): Promise<string | null>
  pull(): Promise<Snapshot>
  /** files: the files of the visuals the changes send, base64, by id */
  push(ops: Op[], uid: string, files?: Record<string, VisualFile>): Promise<void>
  /** the files of these visuals from the account */
  fetchVisuals(ids: string[]): Promise<(VisualFile & { id: string })[]>
}
/** a teacher's picture as the account keeps it: its type (image/webp, image/jpeg) and its bytes as base64 */
export type VisualFile = { type: string; data: string }

const env = ((import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {}) as Record<string, string | undefined>
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY
/** was the site built with an account service, and is Plato the page itself? (Google won't sign in inside another
 * page's frame, as when Plato runs inside Claude) */
export const accountsOn = !!(URL_ && KEY) && typeof window !== "undefined" && typeof location !== "undefined" && window.top === window.self

/** the browser's session is kept under this name in localStorage */
const AUTH_KEY = "plato-auth"

/** the Supabase client, once loaded */
export async function connect(): Promise<AccountService> {
  // a sign-in that came back with an error (the teacher pressed Cancel, or the school's account doesn't allow the app): tidy
  // the address bar before the client looks at it
  const back = returnedError()
  const { createClient } = await import("@supabase/supabase-js")
  const sb = createClient(URL_!, KEY!, {
    // PKCE: the sign-in comes back as a one-time code that only this browser can swap for a session
    auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true, storageKey: AUTH_KEY },
  })
  const svc = service(sb)
  if (back) svc.returned = back
  return svc
}

/** the error a sign-in came back with, if it did, taken out of the address bar */
function returnedError(): string | null {
  if (typeof location === "undefined") return null
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ""))
  const msg = q.get("error_description") || h.get("error_description") || q.get("error") || h.get("error")
  if (!msg) return null
  for (const k of ["error", "error_code", "error_description", "state"]) q.delete(k)
  const rest = q.toString()
  history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : ""))
  return msg.replace(/\+/g, " ")
}

function teacherOf(u: User): Teacher {
  const m = (u.user_metadata ?? {}) as Record<string, string | undefined>
  const email = u.email || m.email || ""
  return { id: u.id, email, name: m.full_name || m.name || email.split("@")[0] || "Teacher", provider: String(u.app_metadata?.provider ?? "") }
}

type Row = { [k: string]: unknown }
const check = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message) }
/** A project set up before teachers could add their own pictures has no visuals table until its newer migration is run
 * (docs/accounts.md). Lessons, settings and history still work meanwhile; the pictures stay on each computer. */
const noVisualsTable = (r: { error: { code?: string; message: string } | null }) =>
  !!r.error && (r.error.code === "PGRST205" || r.error.code === "42P01" || /visuals/.test(r.error.message) && /does not exist|could not find/i.test(r.error.message))

/** the service on a client: the app's, or a test's */
export function service(sb: SupabaseClient): AccountService & { returned?: string } {
  return {
    watch(cb) {
      // the callback mustn't wait on the client itself (the client holds a lock while it runs), so it is handed on
      sb.auth.onAuthStateChange((_event, session) => { setTimeout(() => cb(session ? teacherOf(session.user) : null), 0) })
    },
    async signIn(p) {
      const { error } = await sb.auth.signInWithOAuth({
        provider: p,
        options: {
          // back to this page, wherever it is served from (the address must be on the project's list of redirect URLs)
          redirectTo: location.origin + location.pathname,
          // classroom computers are shared: ask which account every time rather than use whoever is signed in to the browser
          queryParams: { prompt: "select_account" },
        },
      })
      return error ? error.message : null
    },
    async signOut() {
      // this computer only: the teacher stays signed in on their others
      const { error } = await sb.auth.signOut({ scope: "local" })
      if (error) { try { localStorage.removeItem(AUTH_KEY) } catch { /* nothing to remove */ } }
    },
    async deleteAccount() {
      const { error } = await sb.rpc("delete_my_account")
      if (error) return error.message
      await this.signOut()
      return null
    },
    async pull() {
      const [l, s, h, v] = await Promise.all([
        sb.from("lessons").select("lesson, saved_at").order("saved_at", { ascending: false }),
        sb.from("settings").select("prefs, words").maybeSingle(),
        sb.from("history").select("id, at, kind, lesson_id, title, scenes").order("at", { ascending: false }).limit(HISTORY_SHOWN),
        // which visuals the account has, not their files
        sb.from("visuals").select("id"),
      ])
      check(l); check(s); check(h)
      if (!noVisualsTable(v)) check(v)
      const settings = s.data as Row | null
      return {
        lessons: ((l.data ?? []) as Row[]).filter((r) => isLesson(r.lesson)).map((r) => ({ lesson: r.lesson as Lesson, at: String(r.saved_at) })),
        settings: settings ? { prefs: (settings.prefs ?? {}) as Settings["prefs"], words: (settings.words ?? {}) as Settings["words"] } : null,
        history: ((h.data ?? []) as Row[]).map((r): Entry => ({
          id: String(r.id), at: String(r.at), kind: r.kind === "talk" ? "talk" : "lesson",
          lessonId: r.lesson_id == null ? null : String(r.lesson_id), title: String(r.title), scenes: Number(r.scenes) || 0,
        })),
        visuals: v.error ? [] : ((v.data ?? []) as Row[]).map((r) => String(r.id)),
      }
    },
    async push(ops, uid, files = {}) {
      // coalesced already: at most one change per lesson, one for the settings and one per history entry or visual, so the
      // order doesn't matter
      const lessons = ops.flatMap((o) => (o.t === "lesson" ? [{ user_id: uid, id: o.lesson.id, lesson: o.lesson, saved_at: o.at }] : []))
      const gone = ops.flatMap((o) => (o.t === "unlesson" ? [o.id] : []))
      const settings = ops.flatMap((o) => (o.t === "settings" ? [o.settings] : [])).pop()
      const history = ops.flatMap((o) => (o.t === "history" ? [{
        user_id: uid, id: o.entry.id, at: o.entry.at, kind: o.entry.kind, lesson_id: o.entry.lessonId, title: o.entry.title.slice(0, 300), scenes: o.entry.scenes,
      }] : []))
      if (lessons.length) check(await sb.from("lessons").upsert(lessons))
      if (gone.length) check(await sb.from("lessons").delete().eq("user_id", uid).in("id", gone))
      if (settings) check(await sb.from("settings").upsert({ user_id: uid, prefs: settings.prefs, words: settings.words, updated_at: new Date().toISOString() }))
      if (history.length) check(await sb.from("history").upsert(history))
      // visuals one at a time: each can be a megabyte, and one request for many could be too big to send
      for (const o of ops) {
        if (o.t !== "visual" || !files[o.id]) continue
        const r = await sb.from("visuals").upsert({ user_id: uid, id: o.id, type: files[o.id].type, data: files[o.id].data })
        if (noVisualsTable(r)) throw new Error("This site's database can't keep pictures yet: run its newest migration (docs/accounts.md). Your pictures are safe on this computer.")
        check(r)
      }
      const unvisual = ops.flatMap((o) => (o.t === "unvisual" ? [o.id] : []))
      if (unvisual.length) {
        const r = await sb.from("visuals").delete().eq("user_id", uid).in("id", unvisual)
        if (!noVisualsTable(r)) check(r)
      }
    },
    async fetchVisuals(ids) {
      const out: (VisualFile & { id: string })[] = []
      // a few at a time, for the same reason
      for (let i = 0; i < ids.length; i += 4) {
        const r = await sb.from("visuals").select("id, type, data").in("id", ids.slice(i, i + 4))
        check(r)
        for (const row of (r.data ?? []) as Row[]) out.push({ id: String(row.id), type: String(row.type), data: String(row.data) })
      }
      return out
    },
  }
}
