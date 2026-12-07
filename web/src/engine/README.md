# The picture engine

Reads a sentence and draws its scene: a few pictures and the action between them ("the sun heats the ocean": a sun, an
arrow, the ocean), a labelled diagram of a whole topic, the sentence's key point in words, or one of the teacher's own
pictures. No network and no AI: it runs
on word lists and rules found by replaying real lessons. The app, the tests and the picture build (tools/pictures) all use
it, so it is plain JavaScript that runs as is in the browser and in Node. Its types are in [index.d.ts](index.d.ts) and
[lessons.d.ts](lessons.d.ts).

Everything outside this folder goes through `SceneEngine` in [index.js](index.js).

## A sentence's way through

```
sentence
  ├─ the teacher put one of their pictures here? ─→ photos.js  photoScene (the app decides where: app/visuals/storyboard.ts)
  ├─ names a topic? ─────────────→ diagrams/registry.js  diagramScene: that topic's labelled diagram
  ├─ Claude's plan or a tuned lesson gives the scene? ─→ analyze.js  sceneFromAI
  └─ otherwise ──────────────────→ analyze.js  analyze:
        each word looked up          lookup.js (spellings, the teacher's own pictures), vocabulary.js (which word shows which
                                     picture), phrases.js ("power plant" is one thing), names.js ("Rosa Parks" is a person),
                                     senses.js (which meaning: "bat" the animal or the bat in baseball), relations.js (actions)
        then how the things are joined: a known action (relations.js), else what was said between them (links.js: any
        action, "is", "like", "not", "then", a place, or side by side), what ended for them ("died"), when it happened
        (speech.js timePhrases, for the time tag) and a caption
  nothing to picture? ───────────→ word-cards.js  wordScene: the key point in words; keywords.js picks the one to three
                                     key words (bold, with pictures), using the lesson around it (lessonContext)
                                     ↓
                               Scene (index.d.ts)
                                     ↓
render.js  renderScene: a 320×200 SVG, with a backdrop, the pictures laid out, the arrow and labels. Each part carries the
           number of the word that brings it in (data-at), so the board can draw it as that word is said.
```

Live talk (Just talk) uses the same `analyze`, with what was said around the sentence as context (`TalkContext` in
index.d.ts). Speech from the browser's recogniser has no punctuation, so [speech.js](speech.js) finds where sentences start
(`splitSpoken`), says when a phrase stops before its idea and should wait for the next (`dangling`, `continues`), and what "it"
means in the next sentence (`talkSubject`). Every scene is a complete thought: `incomplete` says what a piece of speech still
needs ("after getting hit by an asteroid" leads into something, "because thick clouds trap the heat" finishes something, "a
giant ball of hot glowing gas" has no verb), `splitSpoken` puts such a piece back with the one it belongs to, and live talk
folds one said after a pause into the scene of the sentence it finishes. A time said on its own ("65 million years ago") goes
with what happened then, never up by itself: `timePhrases` finds it, and the store decides which side it belongs to from the
pauses around it (app/store/talk.ts, `sayWhen`).

## Files

| File | What it holds |
| --- | --- |
| [index.js](index.js) | `SceneEngine`, the engine's interface, and small helpers the app needs (what a scene shows, and when). |
| [analyze.js](analyze.js) | Reading a sentence into a scene, captions (always the words that were said), and turning Claude's plan into scenes. |
| [speech.js](speech.js) | Live speech: where sentences start with no punctuation, whether a piece is a complete thought, the actions and the times said in it, phrases that wait for the rest, what "it" refers to ([words/speech.json](words/speech.json)). |
| [links.js](links.js) | How a scene's pictures are joined when no known action links them: an arrow with any verb as said, "is", "like", "or", "not", "then", where one thing is (on, under, around…), side by side; and the pictures something ended for ("died", "wiped out"), drawn greyed. |
| [lookup.js](lookup.js) | Looking a word up: plurals and spellings, the teacher's own pictures, words too loose to picture. |
| [vocabulary.js](vocabulary.js) | Which word shows which picture: drawings, then emoji, then symbols. Also each drawing's backdrop. |
| [phrases.js](phrases.js), [names.js](names.js), [senses.js](senses.js), [relations.js](relations.js) | Phrases, people's names, words with more than one meaning, and action words. |
| [word-cards.js](word-cards.js) | A sentence's key point in words, for sentences with nothing to picture, or a card in the teacher's own words. |
| [keywords.js](keywords.js) | A card's key words: the ones the lesson defines, names or comes back to, not everyday words ([words/everyday.json](words/everyday.json)). |
| [photos.js](photos.js) | The teacher's own pictures: the words that name one (`photoWords`), and one as a scene. |
| [render.js](render.js), [primitives.js](primitives.js) | Drawing a scene as SVG, and the small SVG helpers everything is drawn with. |
| [sets.js](sets.js) | `toSet`: a word list as a lookup table, which the other files use for their lists. |
| [drawings.js](drawings.js) | The hand-drawn pictures (`I`, each in a 100×100 box), and the ones drawn with OpenMoji artwork instead. |
| [openmoji.js](openmoji.js) | The OpenMoji artwork, which arrives after the first screen (public/openmoji-bundle.json). |
| [diagrams/](diagrams/) | `registry.js`: how diagrams are defined, found and drawn. `drawn.js`: the diagrams drawn in code. `images.js`: the ones kept as files (Wikimedia Commons). |
| [prompt.js](prompt.js) | The prompt that asks Claude to plan a lesson's scenes. |
| [lessons.js](lessons.js) | The built-in lessons, each with its scenes picked by hand. |
| [words/](words/) | The word lists, edited by hand. Each file says what it is for (`about`, `notes`). |
| [data/](data/) | Lists made by the picture build (`npm run pictures:build`); don't edit them by hand. |

## Changing what a word shows

- A word for an existing drawing: add it to the drawing's list in [words/drawings.json](words/drawings.json).
- A word that should get no picture, or only loosely fits one: [words/rules.json](words/rules.json).
- A phrase: [words/phrases.json](words/phrases.json). A word with two meanings: [senses.js](senses.js) and
  [words/senses.json](words/senses.json).
- Which words of a card are bold: [keywords.js](keywords.js) scores them; an everyday word that shouldn't count goes in
  [words/everyday.json](words/everyday.json).
- A new diagram: a `dgm(key, title, backdrop, phrases that name it, parts, draw)` call in
  [diagrams/drawn.js](diagrams/drawn.js).

- Where live speech is split into sentences: [words/speech.json](words/speech.json) and [speech.js](speech.js). Measure a
  change against all the spoken lessons: `node --import ./tests/ts-hooks.mjs tests/talk-report.mjs` prints every board.

Then `npm test`. [tests/behaviour.test.js](../../tests/behaviour.test.js) holds one case for each problem found so far; add
one for yours. A wrong picture found in a spoken lesson goes in that lesson's `not` list in
[tests/fixtures/talks/](../../tests/fixtures/talks/). [tests/scenes.test.js](../../tests/scenes.test.js) compares every lesson's scenes with a saved snapshot, so
it shows everything your change moved. When the changes are what you meant, run `npm run test:update` and read the
snapshot's diff before committing it.
