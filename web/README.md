# Plato: the app

Turns what a teacher says into a live picture storyboard for the class. A static site: React and TypeScript, with Zustand
for the state and Tailwind with shadcn/ui for the look, built with Vite, published to GitHub Pages, and working offline after
the first visit. [The README one folder up](../README.md) says what Plato does and lists its features; this one is for
working on the code.

## Commands

Run these in `web/` (Node 20.19 or later; the deploy uses 22).

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # the engine, store, accounts and voice tests
npm run test:update    # after a change you meant to make: rewrites the snapshots (read their diff before committing)
npm run typecheck      # TypeScript, for the app and vite.config.ts
npm run lint           # ESLint, for everything including the engine, tests and tools
npm run build          # type-checks, then builds the site into dist/
npm run preview        # serves dist/
```

Two more, rarely needed:

- `npm run test:accounts` checks the account tables and their security against a local Supabase (needs Docker; see
  [docs/accounts.md](docs/accounts.md#testing)).
- `npm run pictures:fetch` then `npm run pictures:build` rebuild the picture files from OpenMoji, Mulberry Symbols and
  Wikimedia Commons ([tools/pictures/build.mjs](tools/pictures/build.mjs) says what each writes).

Pushing to `main` lints, tests, builds and publishes the site ([.github/workflows/deploy.yml](../.github/workflows/deploy.yml)).

## How it fits together

```
components/app/   React: draws the store's state and calls its actions
      ↓ ↑
app/store/        the app's state and behaviour (zustand), in parts: playback, Just talk, the microphone, lessons…
      ↓
engine/           a sentence in, its scene and SVG out
```

- **A sentence becomes a picture.** [store/scenes.ts](src/app/store/scenes.ts) asks the [engine](src/engine/README.md)
  for each sentence's scene; [store/board.ts](src/app/store/board.ts) puts scenes on the board as their words are said;
  [components/app/board.tsx](src/components/app/board.tsx) draws them.
- **A lesson made before class.** In the Lesson panel ([components/app/lesson-panel.tsx](src/components/app/lesson-panel.tsx))
  a teacher writes, pastes or uploads a script (.txt, .md or Word) and adds pictures of their own. Each picture goes on the
  sentence that says its name ([visuals/storyboard.ts](src/app/visuals/storyboard.ts)); the teacher looks over the whole
  storyboard and can change any sentence, or rewrite a word card and choose its bold words. Saved with the lesson, it plays
  exactly as reviewed
  ([store/visuals.ts](src/app/store/visuals.ts)).
- **Voice.** [store/voice.ts](src/app/store/voice.ts) listens with the browser's own speech recogniser (Chrome and Edge) or
  with [Whisper on the device](src/app/whisper/README.md). What it hears either keeps the place in a script read aloud, or
  becomes pictures idea by idea, as in Just talk ([store/talk.ts](src/app/store/talk.ts)).
- **Just talk's flow chart.** By default each picture goes up as soon as its words are heard rather than in turn, and under
  it the scenes so far build into a flow chart, linked by what was said between them
  ([store/flow.ts](src/app/store/flow.ts) works out the boxes and arrows,
  [components/app/flow-chart.tsx](src/components/app/flow-chart.tsx) draws them). The button on the board, or Settings,
  switches back to a strip of earlier pictures, with each picture waiting its turn.
- **Accounts.** Optional sign-in with Google keeps a teacher's lessons, settings and class history in their account
  ([docs/accounts.md](docs/accounts.md)). Without it, everything stays in the browser ([store/persist.ts](src/app/store/persist.ts)).
- **Claude.** When Plato runs inside Claude, "Plan scenes" asks Claude to plan the lesson's pictures
  ([store/claude.ts](src/app/store/claude.ts)). On the website this isn't offered.
- **Offline.** A service worker caches the app ([vite.config.ts](vite.config.ts)); pictures and the voice models are
  cached the first time they're used.

[src/app/store/index.ts](src/app/store/index.ts) lists the store's parts and what each does.

## Folders

| Path | What's in it |
| --- | --- |
| `src/main.tsx`, `src/App.tsx` | Where the page starts, and the page itself. |
| `src/components/app/` | The screens: header, the home screen the app opens on ([home.tsx](src/components/app/home.tsx)), board (and the flow chart under Just talk's picture, [flow-chart.tsx](src/components/app/flow-chart.tsx)), lesson list, the Lesson panel, the other side panels, dialogs, the account panel, and the intro tour that opens on first use, which a teacher can go through or skip ([intro.tsx](src/components/app/intro.tsx)). |
| `src/components/ui/` | shadcn/ui components on Base UI, as generated (`npx shadcn add …`). `src/components/theme-provider.tsx` (light or dark, from the device) and `src/lib/utils.ts` (the class-name helper) come with them. |
| `src/hooks/` | `useMediaQuery`: whether a screen-size query matches, kept up to date (a phone gets drawers instead of side sheets). |
| `src/app/store/` | The app's state and behaviour. |
| `src/app/account/` | Teacher accounts: the Supabase service, and the sync bookkeeping. |
| `src/app/visuals/` | The teacher's own pictures: where they go in the storyboard, keeping their files in the browser, and reading a script from a file. |
| `src/app/whisper/` | Speech recognition on the device ([README](src/app/whisper/README.md)). |
| `src/engine/` | The picture engine and the lesson library ([README](src/engine/README.md)). |
| `src/assets/` | Plato's logo (the header) and the picture on the home screen. |
| `src/index.css` | Tailwind, the colours and the board's own styles. |
| `public/` | Icons, the OpenMoji bundle, symbol and diagram pictures, the credits and privacy pages, and `classroom-visual-companion.html` (old links to the first version land there and are sent on). |
| `supabase/` | The account database's tables and access rules ([migrations/](supabase/migrations/)), and the local test setup. |
| `tests/` | See below. |
| `tools/pictures/` | Rebuilds the picture data. `review.js` and `diagrams.js` hold the choices made by hand. |
| `docs/` | [accounts.md](docs/accounts.md): setting up and testing sign-in. [plan-time-and-links.md](docs/plan-time-and-links.md): the plan for time phrases that end up alone and "+" between pictures, and what was built. [local-model-test.md](docs/local-model-test.md): whether a small model in the browser could join Just talk's pictures (tested, not built). |
| `.env.production` | The Supabase project the published site signs in with (public values). `.env.local`, not committed, does the same for `npm run dev`. |

## Tests

They run in Node's own test runner, with no browser: [tests/browser.js](tests/browser.js) gives the store just enough of
one, and [tests/ts-loader.mjs](tests/ts-loader.mjs) lets the tests import the TypeScript.

| File | What it checks |
| --- | --- |
| `behaviour.test.js` | One case for each problem found in the engine: a sentence, what its scene must and mustn't show. |
| `scenes.test.js` | Every scene for the lessons, lectures ([fixtures/](tests/fixtures/)) and hard-to-picture talk, against a snapshot. |
| `tuned.test.js` | How close Just talk comes to the hand-picked scenes of the built-in lessons. |
| `talks.test.js` | 74 three-minute lessons spoken into Just talk (one, in found.js, is what a teacher said in the app), as the browser and Whisper hear them ([fixtures/talks/](tests/fixtures/talks/), [live-talk.js](tests/live-talk.js)): can a student follow each board ([talk-judge.js](tests/talk-judge.js)), is every scene a complete thought ([thoughts.js](tests/thoughts.js)), and are pictures joined as the teacher said? `node --import ./tests/ts-hooks.mjs tests/talk-report.mjs [title]` prints the boards. |
| `assets.test.js` | Every picture file the engine can ask for exists, and every Wikimedia diagram is credited. |
| `store.test.js` | The store driven like a teacher: lessons, Just talk, saving, word pictures, settings, a storyboard with their own pictures. Snapshot. |
| `visuals.test.js` | Where the teacher's pictures go, what their choices do, reading .txt and Word scripts, a picture as a scene. |
| `account.test.js` | Signing in and out, the outbox, the history and the teacher's pictures, against a stand-in account service. |
| `accounts-db.test.js` | The real tables and their security (only with `npm run test:accounts`). |
| `whisper.test.js` | Cutting audio into sentences, what's thrown away, the hints and the repeat guard. |

The snapshots are in [tests/snapshots/](tests/snapshots/). A change to what the board shows fails until you run
`npm run test:update` and commit the new snapshot.

## Code style

- Comments say what something is for and why, with the classroom sentence that led to a rule where there was one.
- The engine is plain JavaScript in an older style (`var`, `function`), from the original single-file app. It runs
  unchanged in the browser and in Node; its types are in `.d.ts` files beside it.
- The rest is TypeScript. ESLint and TypeScript are the checks; there is no formatter, so match the code around you.
