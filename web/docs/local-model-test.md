# Test: a small model on the device, for Just talk's links

Could a language model running in the browser join Just talk's pictures the way the teacher said, where the rules leave
them side by side? Tested in December 2026 on a MacBook with an M4 chip and 16 GB, in a Chrome-engine browser with
WebGPU, before building anything. The answer for now is no: it isn't worth it yet (the end says why, and what to try
instead).

## The job

In the 74 recorded talks ([tests/fixtures/talks/](../tests/fixtures/talks/)), the rules leave two pictures with no link
while the teacher said one 316 times as the browser hears the talks and 307 times as Whisper does: "eggs + pencil" for
"the eggs are about the size of the tip of a pencil", "britain + coal" for "Britain had lots of coal and iron". The talk
tests count these as "no link where one was said".

For each of those 623 scenes the model was given the sentence, the one before it, and the things in it that have a
picture, and asked for its main link:

```
{"doer":"britain","action":"had","receiver":"coal","follows":""}
```

The engine then draws it: the pictures come from its own lookup, the link type from `words/relations.json` ("kills",
"turns into"), and any other action is an arrow labelled with the teacher's word. The caption stays what the teacher
said. `follows`, the thing from the sentence before that this one carries on about, would join the flow chart's boxes
with a real arrow instead of a dashed one; it was asked for on 150 more scenes that follow another picture.

Four short examples came with the instructions (none of them from the talks). The model never chooses a picture.

## Speed

24 sentences from across the talks, on this Mac, one at a time as Just talk would ask:

| Model | Download | Usable answers | Median per sentence | Slowest |
| --- | --- | --- | --- | --- |
| Qwen2.5 0.5B Instruct | 483 MB | 6 of 24 | 3.3 s | 9.6 s |
| Qwen3.5 0.8B | 469 MB | 24 of 24 | 0.87 s | 1.0 s |
| LFM2 700M | 496 MB | 23 of 24 | 0.84 s | 1.3 s |
| LFM2 1.2B | 760 MB | (full run only) | 0.90 s | 1.1 s (90%) |
| Qwen3 1.7B | 1.4 GB | didn't load: out of memory setting it up | | |

- Qwen2.5 0.5B, the model first planned, gives garbled answers on the graphics card at half precision, in the browser
  and in Node alike. On the processor its answers are fine but take about 5 seconds.
- Qwen3.5 0.8B takes 23 seconds to get ready even once it's in the browser's cache, before its first answer.
- Not tested on a school Chromebook, whose graphics are much slower than an M4's.

## Quality

All 623 scenes, both ways of hearing. Each talk was played again with the model's link swapped in where it passed the
checks, and judged as the talk tests judge it ([tests/talk-judge.js](../tests/talk-judge.js)). "Right" is read by hand
from an evenly spread sample of the links added: would a student read the arrow as what the teacher said?

| | Links added | No link where one was said (browser / Whisper) | Right, read by hand | New wrong pictures |
| --- | --- | --- | --- | --- |
| The rules alone | | 316 / 307 | | 0 |
| Qwen3.5 0.8B, light checks | 350 | 140 / 133 | 20 of 44 | 7 |
| Qwen3.5 0.8B, strict checks | 173 | 231 / 219 | 51 of 65 | 0 |
| LFM2 1.2B, strict checks | 85 | 276 / 262 | about 14 of 17 | 0 |
| No model: the first verb between the two pictures, strict checks | 326 | 154 / 143 | 22 of 41 | 0 |

- Light checks: the two things and the action must all be words the teacher said. Strict checks also ask that the link
  join two pictures the rules already showed, in the order said, with the action between them, and that the action not
  be a description ("is hungry"). Without them, the model brings in wrong pictures the tests forbid (a belt for "the
  asteroid belt", a bow and arrow for "the arrow shows") and more than half its links are wrong: "thumbs —up→ idea",
  "beak —gets→ tool", "sand —pour→ water".
- Right, with strict checks: "antibodies —lock onto→ germ", "Germany —declared war→ Russia", "the sun —lights up→ the
  moon", "predators —keep→ populations". Wrong: "whiteboard —write→ number", "prices —dropped→ people",
  "the republic —comes from→ the people" (it comes from Latin).
- LFM2 1.2B gets through the strict checks half as often, and often names a whole phrase ("lots and lots of trash"),
  which then goes under a picture, cut short.
- Nothing else changed: the terms on the board went up by one or two at most, every caption is still what was said, and
  no scene became a piece of a sentence or late.
- `follows`: Qwen3.5 0.8B named something on the scene before for 13 of the 150; LFM2 1.2B for 43, mostly by
  repeating the whole sentence before. Neither is usable for the flow chart's arrows.

## What it means

The best of these, Qwen3.5 0.8B with the strict checks, links over a quarter of the pictures the rules leave unlinked,
right about four times in five: over the 74 talks, about 135 more arrows that say what the teacher said, and about 40
that say something else. That costs a 470 MB download, 23 seconds to start, a computer with good graphics, and no help
with the flow chart's arrows. A wrong arrow misleads a student more than two pictures side by side, and the gain is
small, so this doesn't clearly beat the rules and isn't worth building now. A bigger model might, but 1.7B doesn't load
in the browser as it's published.

Nearly every right link the model found is the same shape: the verb said between the two pictures, in the order said.
The plain rule in the last row finds more of those than the model, but takes the wrong word as often as the right one
("you'll", "living", "tip"). Choosing that word better, inside the engine, is the cheaper way to most of this gain,
with no download.

Worth trying again when a better small model, or Chrome's built-in one, can run on ordinary school computers. The test
page and scoring scripts weren't kept; this page says what they did.

## Afterwards: the rules

The model's right links showed where the rules' guards in [links.js](../src/engine/links.js) were stricter than they
needed to be:
- an amount before "of" was taken for a place ("had lots of coal", "kills most of the bacteria");
- "that" after "was" or "said" hid the doer of the clause it starts ("the idea was that alliances would keep the peace");
- "helps the flowers grow" and "a writing system called hieroglyphics" looked like a clause of their own;
- "it" only ever meant the talk's subject from sentences before, never the thing just named ("when you take an antibiotic,
  it kills…").

Loosening only those, plus "for" and "to" + a verb in the arrow's label ("competing for", "came to defend"), links 24
more scenes as the browser hears the talks (316 to 292) and 20 more as Whisper does (307 to 287). Every new link was
read, and nothing else the tests measure changed. That's under a third of what the model added. But it costs nothing to
download, and none of the new arrows is wrong: the one wrong link found while reading them ("popcorn —crunch→ taste") was
fixed. The wrong arrows the model drew are now test cases that must stay unlinked.
