# Plato

Plato draws what a teacher says. As the teacher reads a lesson or just talks, each idea goes up on the board as a simple
picture or a labelled diagram ("the sun heats the ocean": a sun, an arrow, the ocean), so students can see what they hear.
It runs in the browser, works offline after the first visit, and needs no account.

**Live site:** https://darianjimenez.github.io/classroom-visual-companion/

## How it works

```
what the teacher says (the microphone) or reads (a script)
  → sentences: a script is split at its full stops; live speech, which has no punctuation, where a new idea starts
  → a scene for each sentence, from the picture engine, the first of these that has one:
       the teacher's own picture or choice for that sentence (made in the Lesson panel)
       a labelled diagram, when the sentence names a whole topic ("the water cycle", "the parts of a flower")
       the scene planned for it: picked by hand in a ready-made lesson, or by Claude (only when Plato runs inside Claude)
       the engine's own reading: a picture for each thing the sentence names, joined by the action said between them
       nothing to picture: the sentence's key point in words, with its key words in bold (a word card)
  → the board: the scene draws itself part by part as its words are said
       ├─ the storyboard: every scene so far, at the end of the lesson or whenever the teacher asks (R)
       └─ in Just talk, a flow chart under the picture: the scenes so far, joined by what was said between them
```

The picture engine ([web/src/engine/](web/src/engine/)) uses no network and no AI. It runs on word lists and rules worked
out by replaying real lessons: which word shows which picture, which meaning a word has here ("bat" the animal or the bat in
baseball), which words are people's names, and how the things in a sentence are joined. It draws each scene as a small SVG
from 383 hand-drawn pictures, about 1,100 OpenMoji emoji, about 1,500 Mulberry Symbols and 97 diagrams.

The board leaves repeats out: the same picture twice in a row adds nothing, and by default a scene goes up only when it shows
a new idea. A sentence whose pictures are all up already but says something new gets its key point in words instead.

## Features

- **Ready-made lessons.** 25 lessons in science, history, math, reading and health, plus a 35-second Welcome to Plato that
  shows what it does. Every sentence has a scene picked by hand. A lesson can play at a reading pace (Slow, Normal, Fast,
  or any words a minute in Settings), go one sentence at a time (→ or a presentation clicker), or follow the teacher reading
  it aloud: the microphone keeps the place in the script, even when they slow down or skip a line.
- **Just talk.** No script and no setup: turn on the microphone and teach. Each idea becomes a picture the moment it's said,
  and the pictures so far build into a flow chart under it. Later words can correct a picture ("grab your brush … clean your
  teeth" turns a paintbrush into a toothbrush), half a sentence waits for the rest, and a time said on its own ("65 million
  years ago") goes with what happened then. Sentences can be typed instead. At the end, the whole talk is a slideshow, and
  can be saved as a lesson.
- **Your own lessons.** In the Lesson panel a teacher types, pastes or uploads a script (.txt, .md or Word .docx) and adds
  up to 40 pictures of their own: photos, diagrams, slides. Each picture is named with words the teacher will say, and goes
  on the sentence that says them. The teacher looks over the storyboard before class and can change any sentence: another of
  their pictures, Plato's picture, just the words, or a word card in their own words with their own bold words. Saved under
  My lessons, it plays exactly as reviewed. Nothing is lost when the teacher moves on: a script they didn't save, changes
  to one of their lessons, or a ready-made lesson they played or changed (as a copy) is kept under My lessons.
- **Diagrams.** 97 labelled diagrams (64 drawn in code, 33 from Wikimedia Commons, credited on the site) come up when a
  sentence names their topic, or from search and the Pictures panel.
- **Word pictures.** Any word in the spoken-word line under the board can be given a different picture, an emoji, or none.
  Settings can underline the words Plato left without a picture because they could mean different things.
- **Voice.** In Chrome and Edge, the browser's own speech service. Everywhere else, or when the teacher chooses, speech is
  recognised on the computer (Whisper and Moonshine, with the Silero speech detector), so the audio never leaves the room.
  Settings → Live voice explains which is in use, and why the microphone isn't working if it isn't.
- **For the room.** Full screen for a projector, a calm mode with less movement and more time on each picture, word labels on
  pictures, the spoken words along the bottom of the board, keyboard shortcuts (Space, ← →, T, M, R, F, ⌘K), light and dark
  following the device, and a phone layout. An intro tour shows each part of the screen on the first visit.
- **Works offline.** After the first visit the site is cached, and can be installed as an app. Pictures and the voice models
  are cached the first time they're used.
- **Accounts (optional).** Signing in with Google keeps a teacher's lessons, their pictures, word pictures, settings and a list
  of the classes they taught in their account, so they follow the teacher from computer to computer.
- **Claude.** When Plato runs inside Claude, "Plan scenes" asks Claude to plan a scene for every sentence of a script.

## Accounts and privacy

Without signing in, everything a teacher saves stays in their browser. Signing in is only for having lessons on more than
one computer. Plato never records or keeps audio or what is said in class: speech becomes pictures as it happens and is let
go, and the history of a Just talk keeps only when it happened and how many pictures it made. In Chrome and Edge, the
browser's speech service sends the audio to Google to turn it into words; on-device voice doesn't. Signing out takes the
teacher's things off the computer, and they can delete their account and everything in it from Plato itself. There are no
ads, no analytics and no tracking.

The full policy is [web/public/privacy.html](web/public/privacy.html) (on the site at `privacy.html`). How accounts work, and
how to set them up with Supabase and Google, is in [web/docs/accounts.md](web/docs/accounts.md).

## Install, run, test and build

Needs Node 20.19 or later (the deploy uses Node 22). Everything runs in [`web/`](web/):

```bash
cd web
npm install
```

```bash
npm run dev
```

opens the app at http://localhost:5173 and reloads as you edit.

```bash
npm test
```

runs the engine, store, accounts and voice tests in Node's own test runner (no browser needed). A change to what the board
shows fails the scene snapshots until you run `npm run test:update` and commit the new snapshot, after reading its diff.

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm run build
```

type-checks and builds the site into `web/dist/`; `npm run preview` serves it. Sign-in only appears when the site is built
with a Supabase project (`web/.env.production` for the published site, `web/.env.local` for `npm run dev`; see
[web/.env.example](web/.env.example)). Without one, Plato keeps everything on the device.

Every push to `main` lints, tests, builds and publishes the site to GitHub Pages
([.github/workflows/deploy.yml](.github/workflows/deploy.yml)). [web/README.md](web/README.md) has the rest: how the code
fits together, the folders, each test file, and the picture tools.

## What's here

| Path | What it is |
| --- | --- |
| [`web/`](web/) | The app: React, TypeScript, Zustand and Tailwind with shadcn/ui, built with Vite. Start with [web/README.md](web/README.md). |
| [`web/src/engine/`](web/src/engine/) | The picture engine, which reads a sentence and draws its scene, and the ready-made lessons ([its own README](web/src/engine/README.md)). |
| [`web/src/app/store/`](web/src/app/store/) | What the app does: playing lessons, Just talk, the microphone, the teacher's lessons and pictures, accounts. |
| [`web/src/components/app/`](web/src/components/app/) | The screens: the home screen, the board, the lesson list, the side panels and dialogs. |
| [`web/docs/`](web/docs/) | Teacher accounts (setting up and testing sign-in), and notes on two features: how they were planned and tested. |
| [`web/public/privacy.html`](web/public/privacy.html) | The privacy page shown on the site. |
| [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) | On every push to `main`: lint, test, build and publish to GitHub Pages. |
