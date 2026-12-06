# Plan: time phrases that end up alone, and "+" between pictures

Two problems seen in a spoken lesson about dinosaurs and the ice age (December 2026):

1. A Key idea card said only "65 million years ago", not that dinosaurs lived then.
2. Pictures are joined with a "+" even when the teacher said how they're connected: "dinosaurs + earth" for "Dinosaurs
   walk the earth", "asteroid + planet + dinosaurs" for "an asteroid hit the planet and wiped out a lot of the dinosaurs".

This plan says what causes each, what to change, every case the change has to handle, and how to check it. It's built; the
last section says how it came out and where the build differs from the plan.

---

## 0. What happens now

The lesson, said with pauses where the teacher paused:

> hello today we're going to be learning about dinosaurs · dinosaurs walk the earth · 65 million years ago · they were wiped
> out when an asteroid hit the planet and wiped out a lot of the dinosaurs · this caused an ice age and many other animals
> also died during this time

| | The board you saw | The board the current code gives (7af6161) |
| --- | --- | --- |
| 1 | dinosaur · "Hello, today we're going to be learning about dinosaurs" | dinosaurs + earth · "Hello today we're going to be learning about dinosaurs dinosaurs walk the earth" |
| 2 | dinosaurs + earth · "Dinosaurs walk the earth" | Key idea: "65 million years ago they were wiped out" |
| 3 | Key idea: "65 million years ago" | planet + dinosaurs → ice age · "When an asteroid hit the planet and wiped out a lot of the dinosaurs this caused an ice age" |
| 4 | asteroid + planet + dinosaurs · "They were wiped out when…" | animals · "Many other animals also died during this time" |
| 5 | ice age + animals · "This caused an ice age and…" | |

The current code makes a different mistake: "65 million years ago" now joins the wrong sentence, and "dinosaurs walk the
earth" is glued to the greeting.

Across all 73 test lessons, 984 scenes show two or more pictures. **721 of them (73%) join their pictures with "+"**; 263
use an arrow.

---

## Part 1: time phrases

### 1.1 Causes

1. **"Walk" isn't seen as a verb.** It's on the list of words that are more often things ("a walk"), and such a word only
   counts as a verb after "they", "we", a helping verb and so on. So "dinosaurs walk the earth" looks like it has no verb,
   the engine treats it as unfinished, and it gets glued to whatever is next to it.
2. **A time phrase is always taken as the start of a sentence.** `incomplete` in `speech.js` calls anything ending in
   "ago"/"later" with a time word "leads", so it waits for the next sentence and joins it. In the lessons, time phrases
   come at the start of a sentence 19 times, at the end 14 times and in the middle 12 times. Both directions are common.
3. **A card can be made from a time and nothing else.** `keyPoint` in `word-cards.js` found three key words ("65",
   "million", "years") and made a Key idea card.
4. **Even when it's attached, the time only lives in the caption.** Nothing in the picture says when.

### 1.2 What counts as a time phrase

A new `timePhrase(words)` in `speech.js` finds them. It returns the word range and a short form for display.

| Kind | Examples | Short form |
| --- | --- | --- |
| How long ago or later | "65 million years ago", "about 350 years ago", "a few days later", "two weeks earlier", "a long time ago", "long ago", "millions of years ago" | "65 million years ago" |
| A year or decade | "in 1770", "in 509 B C", "in the 1930s", "in the early 1900s", "around 1760", "by 1865" | "1770", "509 BC", "1930s", "early 1900s" |
| A date | "on July fourth 1776", "June 28th 1914" | "July 4, 1776" |
| A span | "from 1939 to 1945", "between 1861 and 1865" | "1939–1945" |
| A period or event | "during the ice age", "during the Civil War", "after the war", "before the Industrial Revolution", "in the Middle Ages" | "during the ice age" |
| Back then | "back then", "at that time", "in those days" | (shown in the caption only) |

**Not** time phrases for this purpose. These stay part of their sentence as they are now:

- Classroom time: "today", "tomorrow", "tonight", "this week", "for homework", "right now", "in five minutes".
- Step words: "first", "next", "then", "finally".
- Habits and times of day: "every year", "at night", "during the day", "in the morning". These are part of what the sentence
  says ("deserts are hot during the day"), not when it happened.
- Measures: "for four years", "it takes 365 days", "nine hours of sleep", "about 4,000 miles". These are amounts.
- Ages: "millions of years old".

**Numbers.** Both recognisers write numbers as digits, sometimes oddly ("June 20 eighth", "19 thirties", "two thousand
six"). The matcher accepts digits, number words and mixtures, and the short form tidies them ("1930s", "June 28").

### 1.3 Which sentence a time phrase belongs to

The rule depends on where the pauses fell.

| Situation | Example | Goes with |
| --- | --- | --- |
| A main clause follows in the same breath | "65 million years ago dinosaurs walked the earth" | the clause after it (as now) |
| It ends a breath that started with a whole sentence | "dinosaurs walked the earth 65 million years ago" | the sentence before it |
| It's a breath on its own, the next breath starts a new sentence, and the pause before it was shorter than the pause after | "dinosaurs walk the earth" · "65 million years ago" ·· "they were wiped out…" | the sentence before it: that scene updates to "Dinosaurs walk the earth 65 million years ago" |
| It's a breath on its own, and the pause after it was the shorter one | "it began in Britain" ·· "around 1760" · "factories…" | the sentence after it |
| Whisper punctuation says so | "65 million years ago," → after; "65 million years ago." → before | what the punctuation says, always |
| The sentence before already has a time of its own | "In 1770 soldiers fired into a crowd" · "65 years later" · "…" | the sentence after it (one time per sentence) |
| The sentence after already has a time of its own | "dinosaurs lived" · "a long time ago" · "in 1990 scientists found…" | the sentence before it |
| The sentence before went up more than 8 seconds ago, or nothing went up yet | the first thing said | the sentence after it |
| It's the last thing said before Finish | "…and that was 65 million years ago" | the last scene, however long ago it went up |
| It's said again on its own as emphasis | "65 million years ago. Yes, 65 million years ago!" | nothing: the repeat goes up nowhere (same idea) |
| In the middle, between two clauses with no pause | "dinosaurs walked the earth 65 million years ago they were wiped out…" | an "ago/later" phrase finishes the clause before it; an "in/during/after" phrase opens the clause after it. If one side already has a time, the other side gets it |
| In a typed lesson | full stops say where sentences end | the sentence it's in (no change needed) |

**Pause lengths.** This needs timing that the store doesn't keep yet:

- when each breath's first word was heard (its first guess);
- when its final version arrived.

Then the gap before and after a lone time phrase can be compared. If the gaps are within 300 ms of each other, it's a tie,
and the next rules in the table decide. Waiting to see the gap after adds at most about a second, and only to breaths that
are nothing but a time.

**What can't be checked here.** The test lessons are spoken by a simulator, which puts these pauses in at random. The
pause rule can be tested in the simulator only after giving it a longer pause at sentence ends, which may not match real
teachers. So the rules must give a whole thought even when the pause cue says nothing. Every row in the table above does:
the time joins one sentence or the other, never neither. Recordings of real lessons would let me tune the 300 ms.

### 1.4 Never a card that's only a time or an amount

- `wordScene` makes no card from a phrase that is only a time phrase or an amount ("65 million years ago", "about 4,000
  miles", "three dollars"). Live talk keeps it waiting and puts it with the next sentence instead.
- The "is this a complete thought" check in the tests (`tests/thoughts.js`) already flags it ("no verb"). I'd add a named
  check, "a time on its own", so it shows up clearly in the report.

### 1.5 Showing the time

- **In the caption:** the time is bold ("Dinosaurs walk the earth **65 million years ago**"). `captionKeys` would treat a
  time phrase as one key unit, so all of it is bold, not one number.
- **A time tag on the scene:** a small calendar chip with the short form ("🗓 65 million years ago", "🗓 1770"), drawn above
  the caption in `board.tsx`, not in the picture, so it can't overlap a drawing. A new `Scene.when` holds it.
  - Only for times from 1.2, never for classroom time or habits.
  - Shown in the hero view, the storyboard and the slideshow; thumbnails show it only if it fits.
  - On a word card, the time is bold in the card instead, with no chip, since the card already shows the words.
  - With Claude's plans (`sceneFromAI`), whose captions are seven words at most, the tag comes from the sentence, so it
    survives a short caption.
  - It appears when the time is said, not before, like the rest of the scene.

### 1.6 The verb fix: "dinosaurs walk the earth"

A word that's usually a thing counts as a verb when **all** of these hold:

- the word before it is a plural word that starts the sentence ("dinosaurs", "plants", "students"), or "the/these + plural";
- the word after it is "the/a/an", "it/them", a preposition, an adverb, or nothing.

Cases:

| Sentence | Result |
| --- | --- |
| "dinosaurs walk the earth" | walk is a verb |
| "plants need water" | need is a verb (already known) |
| "students work hard" | work is a verb |
| "birds nest in trees" | nest is a verb |
| "dogs bark at night" | bark is a verb |
| "the farmers market sells apples" | market isn't a verb (it follows a plural that doesn't start the sentence) |
| "rock layers form over time" | form is a verb (already known) |
| "animal cells divide" | divide is a verb (already known) |

The split tests and all 73 lessons would show whether this rule changes anything else.

### 1.7 Tests for Part 1

- **Your lesson** goes into the test lessons with its pauses. Expected board:
  1. "Hello, today we're going to be learning about dinosaurs".
  2. "Dinosaurs walk the earth 65 million years ago", with a time tag.
  3. The asteroid sentence.
  4. The ice age sentence.

  No scene is only a time.
- **Unit tests** for `timePhrase` on every row of 1.2, and for the direction rules on every row of 1.3.
- **A store test** that plays the breaths with set pause lengths. One version has a longer pause after the time phrase,
  one has a longer pause before it, and one has the Whisper comma and full stop.
- **The 73-lesson test:** no scene is a time on its own, and the existing limits still hold (terms, complete thoughts,
  late scenes).

---

## Part 2: links between pictures

### 2.1 What the 721 "+" scenes are

I sorted them by what the teacher said between the first two pictures:

| Kind | Count | Example | What it should show |
| --- | --- | --- | --- |
| An action | 275 | "A mother butterfly **lays** tiny eggs on a leaf" | an arrow labelled with the verb |
| A list | 154 | "Living things need food **and** water" | the pictures side by side, no sign |
| "is", "means", "called" | 78 | "That sudden release of energy **is** an earthquake" | a link labelled "is" / "called" |
| A place or a path | 56 | "the apple **on** my desk", "gases **in** the atmosphere" | the pictures placed: on, in, under, from → to |
| "of", "with", "for" | 52 | "They listen to our heart **with** a stethoscope" | a tool, a part, or an exchange |
| Other | 53 | "First the egg, **then** the caterpillar, **then**…" | sequences, mostly: arrows |
| A comparison | 33 | "covered in craters, kind of **like** our moon" | "like" between them |
| A choice | 13 | "hot **or** cold" | "or" between them |
| A contrast | 5 | "spines **instead of** leaves" | the second one faded, labelled "not" |
| Maths | 2 | "four **plus** four **plus** four, or three **times** four" | the maths sign (+ − × ÷ =), never a picture of it |

So "+" is right for maths and arguably for lists (156 scenes). In the other 565, about three-quarters, the teacher said
something more specific.

### 2.2 How the link is chosen

In this order. The first that applies wins:

1. **A known action** (the current relations list: heats, becomes, causes, needs…) keeps its current drawing.
2. **Any other action** between a pictured doer and a pictured thing it's done to is drawn as a plain arrow labelled with
   the verb as said: "dinosaurs —walk→ earth", "asteroid —hit→ Earth", "butterfly —lays→ eggs".
3. **An ending** ("died", "wiped out", "extinct", "destroyed", "disappeared", "killed") marks the picture it happened to:
   the picture is greyed, with the word under it ("dinosaurs · wiped out"). It doesn't get another arrow.
4. **A linking word** between the pictures is shown as said: place (2.3.4), comparison, "is", "or", "not", "then", "with",
   "for", "of".
5. **Maths words** are signs between the numbers or things: + − × ÷ =.
6. **A plain list** shows the pictures side by side, evenly spaced, with no sign.
7. **"+" stays only** for maths ("plus") and things said to combine ("mix", "combine", "add", "together", "join"), where
   it means what it says.

The verb comes from the same parse that decides whether a sentence is a complete thought (`speech.js`). That way "the
plants that grow in the desert need water" takes "need", not "grow".

### 2.3 Each kind, with its cases

#### 2.3.1 An action (arrow with the verb)

- **The label is the verb as said**, with its particle ("wiped out", "came up with", "gives off"), at most three words.
  Helping words are dropped ("can pull" → "pull", "has lost" → "lost", "were walking" → "walking"); "not" never gets here,
  since a sentence with "not" already becomes a word card.
- **Passive:** "were wiped out by an asteroid", "was invented by Edison". The doer is the picture after "by", so the arrow
  points from the asteroid to the dinosaurs.
- **A passive with no "by"** ("the dinosaurs were wiped out") has no doer, so it's an ending mark on the dinosaurs (2.3.2).
- **"They", "it" or "this" as the doer:** live talk already looks up what "it/they" means for listed actions. The same
  lookup works for any action. If there's still no picture for the doer, there's no arrow: the done-to picture gets the
  verb as a label above it ("eat: berries, fish"), not a "+".
- **The verb has its own picture now** ("the fish swims in the ocean" shows fish + swimmer + ocean; "the cat sat on the
  mat" shows a sitting symbol). When the verb becomes the arrow's label, its picture is dropped, unless it would be the only
  picture left.
- **Two actions with the same doer:** "an asteroid hit the planet and wiped out the dinosaurs". The first is the arrow
  (asteroid —hit→ Earth). If the second is an ending, it's a mark on its picture (dinosaurs greyed, "wiped out"). If it's
  another action, it becomes a second arrow from the doer, when there's room (at most three pictures in all). Otherwise the
  second action stays in the caption only.
- **Two actions in a chain:** "the sun heats the ocean, which becomes vapor" keeps the existing "then" step.
- **Three pictures, the third a place:** "lays eggs on a leaf": butterfly —lays→ [eggs on leaf]. The place pair is drawn as
  one group (2.3.4).
- **A verb that's really a describing word:** "a melted chocolate bar", "the broken chair" isn't an action between two
  pictures, so no arrow.
- **A doer only, no thing done to:** "birds fly", "the volcano erupts". One picture with the verb as a label above or
  beside it. "Erupts" and "rises" already have their own drawings.

#### 2.3.2 Endings

- **Words:** died, dies, dead, extinct, wiped out, destroyed, killed, disappeared, vanished, gone, collapsed, sank.
- **Drawing:** the picture at about 45% strength, the word under it in small type. A soft line rather than a red X, so it
  stays calm for young classes and for history ("killed five colonists", "assassination").
- **Partial:** "nearly wiped out", "almost extinct" → greyed less, with the word as said.
- **Coming back:** "saved from extinction", "came back" → no mark.
- **Negated:** "didn't die" goes to a word card, as any "not" sentence does now.
- **Plants and things:** "the leaves die", "the empire collapsed" → the same mark.

#### 2.3.3 "is", "means", "called"

- "X is a Y" between two pictures: a short link labelled "is" ("energy —is→ earthquake").
- "is called": labelled "called".
- **A definition with only one picture** stays as it is now (a Key word card or a picture).
- **"X is cold", "the sky is blue":** the second picture is a quality, not a thing. It stays as now and gets no "is" link,
  since "air is → snowflake" reads wrong. A list of qualities that shouldn't be pictures ("hot", "cold", "stiff") is a
  separate fix, noted below.
- **Two pairs in one sentence:** "the pencil is wood, and the penny is mostly copper" → two pairs, pencil–wood and
  penny–copper, each with "is", if there's room for four pictures. If not, the first pair only.

#### 2.3.4 Place and path

| Word | Drawing |
| --- | --- |
| on, onto, on top of | the thing sits on the place (smaller, overlapping its top) |
| in, inside, within, into | the existing "inside" bubble |
| under, below, beneath | stacked, the thing below |
| above, over | stacked, the thing above |
| around | the thing circles the place (a ring), as in orbit |
| near, next to, beside | side by side, close, no sign |
| between | the thing in the middle of the other two |
| from X to Y | the existing path arrow, but **not** for years ("from 1939 to 1945" is a time span, Part 1) |
| across, through, along | an arrow passing over or through the place |

Cases:

- **"in" isn't always a place.** "In 1770" is a time, "in waves" is how, "in Italy" is a place, "in the ocean" is a place,
  "in a line" is a shape. The bubble is used only when the place is a container or somewhere: ocean, box, house, country,
  cell, body, atmosphere and similar. Otherwise the pictures sit side by side with the word "in" between them.
- **"on" isn't always on top:** "on Friday", "on the test", "on the other hand" → not a place. Only when both sides are
  pictured things.
- **Places that are settings:** "the fish swims in the ocean". If the ocean is the scene's background setting already, it's
  shown as the setting rather than as a picture with a bubble.

#### 2.3.5 Comparison, choice, contrast, sequence, tools

- **"like", "kind of like", "as … as", "similar to":** "like" between the pictures. Watch for "like" as a verb ("I like
  apples" → an action) and "like" giving examples ("living things like worms, mushrooms and bacteria" → the category first,
  then its examples in a row, with "like" between).
- **"bigger than", "smaller than", "more than":** the comparison word as said ("bigger than").
- **"or":** "or" between them. "Hot or cold": "or".
- **"not", "instead of", "unlike", "but not":** the second picture greyed with "not" ("spines, not leaves"). A plain "but"
  between two clauses ("Britain won, but the war was expensive") isn't a contrast between pictures: no mark.
- **"then", "and then", "after that", "first … then":** arrows with no label, a mini timeline ("egg → caterpillar →
  chrysalis").
- **"with" a tool:** "listen to our heart with a stethoscope" → the tool does the action: stethoscope —listen→ heart. "With"
  as "having" ("a bag with one apple") → the inside bubble.
- **"of" a part:** "a slice of pizza" is better as one picture (the slice) than two. If both are pictured, "of" between them.
- **"for" an exchange:** "three dollars for six juice boxes" → "for" between them.

#### 2.3.6 Maths

- **Number words and maths words** become signs between numbers or things: "four plus four plus four" → 4 + 4 + 4, "three
  times four" → 3 × 4, "equals", "divided by", "minus".
- **Today "plus" and "times" become pictures** (plus=i:plus, times=i:times). Those pictures go away when they're said as
  maths.
- **"times" as in "many times", "three times a day"** isn't maths: there's no number on both sides.
- **The existing fraction, array and place-value diagrams** come first, as now.

### 2.4 Changes to scenes, types, Claude's plans and saved lessons

- `Scene.relation` gets new values: `acts` (any action), `is`, `like`, `or`, `not`, `then`, `on`, `under`, `above`,
  `around`, `near`, `math`, `list`. `Scene.verb` holds the label, as now.
- `SceneItem` gets an optional `gone` word for an ending mark ("wiped out").
- `Scene.when` holds the time tag (Part 1).
- `index.d.ts` documents them.
- **Claude's plans:** the prompt lists the relations Claude may use (`prompt.js`), so the new ones are added there.
  `sceneFromAI` checks them, and anything it doesn't know falls back to `list`, not to `and`. Plans saved before the
  change say `and`, which keeps meaning a list. It used to draw as "+" and will draw with no sign, so a saved storyboard
  looks a little different, with the same pictures.
- **Teachers' own pictures and saved storyboards:** a photo scene has no relation, so nothing changes there.
- **The "same idea" check** compares pictures, not links, as now. So "dinosaurs walk the earth" after "dinosaurs + earth"
  is still the same idea. That's unchanged on purpose.

### 2.5 Drawing details

- **Labels:** at most three words, at least 11 px, the existing ink colour. A longer verb is shortened to its first word
  plus its particle ("came up with" stays; "started to spread across" → "spread").
- **Thumbnails:** labels shrink with the picture. Below about 9 px on screen, the label is left out and the arrow stays.
- **Three pictures:** an arrow from the doer to two things fans out, as "contains" and "needs" do now. Place groups count as
  one.
- **Dark and light boards:** the existing ink and label colours.
- **Drawing in as it's said:** each link appears when its word is said (the `data-at` the board already uses), and an
  ending mark when the ending word is said. So the dinosaurs grey out as "wiped out" is said.
- **Screen readers:** the scene's description reads the link ("asteroid hit Earth"), from the same fields.

### 2.6 Tests for Part 2

- **A new measure in the talk judge:** a scene whose pictures are joined by "+" or by nothing, while the teacher said an
  action or a linking word between them. Expected: from several hundred now to a few dozen.
- **A wrong-arrow check:** each lesson's `not` list can name links that would be wrong. I'd add some from reading boards
  ("the apple —sits→ desk", any arrow between two years).
- **Unit cases**, one for every row of 2.1, every bullet in 2.3, and the sentences found while writing this plan:
  - "A mother butterfly lays tiny eggs on a leaf"
  - "The dinosaurs were wiped out by an asteroid"
  - "They listen to our heart with a stethoscope"
  - "Instead of four plus four plus four I can say three times four"
  - "First the egg then the caterpillar then the chrysalis"
  - "Decomposers are living things like worms mushrooms and bacteria"
  - "The cat sat on the mat"
  - "The fish swims in the ocean"
  - "It has spines instead of leaves"
  - "World War Two lasted from 1939 to 1945"
- **Snapshots:** the saved scenes of every lesson will change a lot. I'd sort the changes by kind (2.1) and read at least
  ten of each, not accept them all at once.
- **Reading boards:** a dozen lessons in both modes, by eye. A wrong arrow is worse than a "+", so this matters more here
  than the numbers.
- **In the app:** your lesson, typed without punctuation, and a typed lesson with full stops.

---

## Part 3: "the planet" drawn as Saturn

In "an asteroid hit the planet", the planet is Earth. "Planet" would take Earth's picture when the lesson around it is about
Earth (Earth, dinosaurs, climate, "our planet", "we", an asteroid hitting it), and keep the ringed planet in a lesson about
the solar system. This uses the same context check that already picks other meanings (`senses.js`).

## Also noticed (not in this plan)

Some scenes picture describing words or verbs as things: "hot", "cold", "count", "approve", "pay", "dissolve". Part 2 drops
a verb's picture when the verb is the link. Describing words are a separate fix.

---

## Order of work

1. **Measures first:** your lesson as a test lesson, the "time on its own" check, and the "+ where something was said"
   measure. These give a baseline before anything changes.
2. **Part 1:** the verb fix (1.6), time phrases (1.2–1.4), the time tag (1.5). This is smaller, and it changes how sentences
   are split, so it goes before anything that changes drawings.
3. **Part 2, analysis:** choosing the link (2.2–2.3), with "list" as the safe fallback, before any drawing changes. The
   scene data shows the new links while they're still drawn the old way.
4. **Part 2, drawing:** the new layouts and marks (2.5), then Claude's prompt and types (2.4).
5. **Part 3.**
6. **Checking:** the full test suite, the 73 lessons in both modes with all limits, reading boards, the app, docs.

## Risks

- **A wrong arrow is worse than a "+".** The rules draw an arrow only when the doer and the done-to are both pictured in the
  same clause. Otherwise the scene falls back to a list with no sign.
- **Time phrases can still attach the wrong way** when the pauses don't say which. Either way the scene is a whole thought
  and the time is in it; it's never alone.
- **Waiting to see the pause after a lone time phrase** adds up to about a second, only for breaths that are nothing but a
  time. The late-scene limit in the test catches anything more.
- **Saved lessons look different** where "+" becomes a list with no sign. Same pictures, different joining.
- **The pause rule can't be tuned on real voices here.** The simulator's pauses are random. Real recordings would make it
  better.

---

## How it came out (built December 2026)

Measured on the 74 spoken lessons (the 73 before, and this lesson in tests/fixtures/talks/found.js), both ways of hearing:

| | Before | After |
| --- | --- | --- |
| A time on a scene of its own | 2 (browser), 4 (Whisper) | 0 |
| Pictures with no link where the teacher said one | 540 and 526, joined by "+" | 308 and 292, side by side with no sign |
| Scenes (sentences of the lessons, read on their own) that say how their pictures connect | 263, all arrows of the known actions | 540: 282 known actions, 258 new links (any action 78, a linking word 96, "is" 57, a place 23, "then" and "not" 6); and 30 single pictures labelled with what they do |
| Key terms on the board | 497 and 506 of 554 | 497 and 507 |
| Late scenes | 40 and 13 | 40 and 14 |
| Wrong pictures | 1 ("the planet" as Saturn) | 0 |

The lesson from the screenshot now reads: "Dinosaurs walk the earth 65 million years ago" (dinosaurs —walk→ Earth, with a
time tag), "asteroid —hit→ Earth, dinosaurs greyed: wiped out", "caused: ice age, animals greyed: died".

Where the build differs from the plan:

- **Precision over coverage.** An arrow needs its doer right before the verb and the thing it's done to right after, in the
  same clause; a linking word ("with", "of", "for", "or") counts only when the two pictures are at most four words apart; "is"
  only between things close together. Reading a sample of each kind turned up wrong links otherwise ("I heard dog, I heard
  playground" as dog → playground, "Greek philosophers like Socrates asked" as Greece asking). So about 300 scenes per mode
  still stand side by side where something was said between them; with no sign, not a "+".
- **One picture and what it does** ("the volcano erupts") is shown only when the verb has nothing after it, the picture is its
  subject, and the sentence isn't a question.
- **What was done, when nothing pictured did it** ("they traded gold and spices") goes over the pictures as a heading, only
  when someone other than "I", "we" or "you" did it, and over two pictures or more.
- **A picture said later** in an action's sentence goes on from what was done to ("scientists —dig up→ fossils → learn
  dinosaurs", "butterfly —lays→ eggs → on leaf") rather than being left off.
- **Maths signs** (2 sentences in the lessons) aren't done: "plus" and "times" are still pictures there.
- **The time tag** sits on the edge of the card, beside its number, so it covers no picture.
- **The test speaker** now pauses longer between sentences (0.65–1.45 s) than inside one (0.3–0.65 s), so the pause rule can
  be tested; real teachers may differ.

