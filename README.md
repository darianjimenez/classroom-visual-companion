# Plato

Plato turns what a teacher says into a live picture storyboard for the class. As the teacher reads a lesson or just talks,
each idea goes up on the board as a simple picture or a labelled diagram, so students can see what they hear.

**Live site:** https://darianjimenez.github.io/classroom-visual-companion/

## What's here

| Path | What it is |
| --- | --- |
| [`web/`](web/) | The app: a React and TypeScript site built with Vite. Start with [web/README.md](web/README.md). |
| [`web/src/engine/`](web/src/engine/) | The picture engine, which reads a sentence and draws its scene ([its own README](web/src/engine/README.md)). |
| [`web/docs/accounts.md`](web/docs/accounts.md) | Teacher accounts (sign in with Google): how they work and how to set them up. |
| [`web/public/privacy.html`](web/public/privacy.html) | The privacy page shown on the site. |
| [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) | On every push to `main`: lint, test, build and publish to GitHub Pages. |

## Running it

Needs Node 22 or later.

```bash
cd web
npm install
npm run dev
```

Then open http://localhost:5173. [web/README.md](web/README.md) lists the other commands (tests, build, picture tools).
