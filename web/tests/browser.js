// A browser just big enough for the store to run in Node: localStorage, a page that does nothing, fetch reading from
// public/, and the test runner's clock (timers and Date only move when a test moves them). Call it before importing the store.
import { mock } from "node:test"
import { readFileSync, existsSync } from "node:fs"

const PUBLIC = new URL("../public/", import.meta.url)

/** now: the clock's start, in milliseconds */
export function standInBrowser(now) {
  const storage = new Map()
  globalThis.window = globalThis
  globalThis.localStorage = { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) }
  globalThis.matchMedia = () => ({ matches: false })
  globalThis.scrollTo = () => {}
  const el = () => ({ setAttribute() {}, appendChild() {}, style: {}, styleSheet: null })
  globalThis.document = { addEventListener() {}, getElementById() { return null }, fullscreenElement: null, head: el(),
    getElementsByTagName: () => [el()], createElement: el, createTextNode: () => ({}) }
  globalThis.fetch = async (url) => {
    const u = new URL(String(url).replace(/^\.\//, ""), PUBLIC)
    return existsSync(u) ? { ok: true, json: async () => JSON.parse(readFileSync(u, "utf8")) } : { ok: false }
  }
  mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now })
}
