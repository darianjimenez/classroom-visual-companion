// What the engine must and must not do, one case per problem found while building it. Each line: a sentence, then text its scene
// must contain ("has") and text it must not ("not"). Scenes are described by tests/engine.js, e.g. "football=m:🏈"; the caption
// is left out of the check, since it repeats the sentence.
import { test } from "node:test"
import assert from "node:assert/strict"
import { loadEngine, describe, lessonScene, replayLive, splitSentences } from "./engine.js"

const CASES = [
  // words that mean more than one thing
  ["We're learning about American football today.", { has: "m:🏈", not: "🇺🇸" }],
  ["The goalkeeper stops the ball before it goes in the goal, and that's football.", { has: "⚽" }],
  ["We are going to visit the power plant.", { has: "i:factory", not: "sprout" }],
  ["You can train your dog to sit.", { has: "dog", not: "train=" }],
  ["The ruler of the kingdom lived in a castle.", { has: "i:crown" }],
  ["A duck uses its bill to find food.", { not: "scroll" }],
  ["Bats sleep in caves during the day.", { has: "i:bat", not: "⚾" }],
  // school words that are not their everyday meaning
  ["Multicellular organisms have specialized cells that work together as tissues and organs.", { not: "🧻" }],
  ["Valence electrons are in the outer shell of the atom.", { not: "🐚" }],
  ["Count the atoms on both sides of the arrow in the chemical equation.", { not: "bowarrow" }],
  ["The angles in a triangle always add up to one hundred eighty degrees.", { not: "thermometer" }],
  ["The roots are where the graph crosses the x-axis.", { not: "sprout" }],
  ["The legislative branch makes laws.", { not: "🪵" }],
  ["The Federal Reserve can raise interest rates to slow inflation.", { not: "mouse" }],
  ["Getting enough sleep helps your brain store memories.", { not: "🏬" }],
  ["This happens in two stages.", { not: "s:stag" }],
  // found in lessons spoken into Just talk (tests/fixtures/talks)
  ["The nuclear membrane breaks down.", { has: "i:cell", not: "☢" }],
  ["A circle is round, like a wheel on a bus.", { not: "gear" }],
  ["A car needs gas, kind of like food.", { has: "⛽", not: "vapor" }],
  ["That's how deltas form at the mouth of a river.", { not: "i:mouth" }],
  ["Your shoulder is a ball and socket joint.", { not: "plug" }],
  ["There was only one political party.", { not: "🎉" }],
  ["When a river slows down, it drops its sediment.", { not: "i:drop" }],
  ["Mitosis has four phases.", { not: "🌓" }],
  ["A young scientist named Charles Darwin sailed on a ship called the Beagle.", { has: "Charles Darwin=i:person" }],
  ["Consumers in a food chain eat other living things.", { not: "🛒" }],
  ["The Stamp Act taxed paper, and the mail carrier brings the letters to your house.", { not: "🔤" }],
  // places and names
  ["Japan, China and South Korea are in East Asia.", { has: "s:country-japan" }],
  ["Virginia and Massachusetts were two of the first colonies.", { has: "s:state-virginia" }],
  ["Rosa Parks refused to give up her seat on the bus.", { not: "park" }],
  // pictures from the open collections
  ["Pour the water slowly.", { has: "s:pour" }],
  ["Some materials are transparent, like glass.", { has: "s:transparent" }],
  ["The heart has four chambers: two atria and two ventricles.", { has: "DIAGRAM heartparts" }],
  ["The thirteen colonies were ruled by Britain.", { has: "DIAGRAM thirteencolonies" }],
  ["The Cold War was a rivalry between the United States and the Soviet Union.", { has: "DIAGRAM coldwareurope" }],
  // a symbol for an action gives way when the sentence has its main things to show
  ["Scientists dig up fossils and study them to learn how dinosaurs lived.", { has: "dinosaur", not: "s:dig" }],
  // word cards
  ["A hypothesis is an educated guess about what will happen.", { has: "[Key word] «HYPOTHESIS»" }],
  ["Today we're going to talk about theme.", { has: "[Today] «THEME»" }],
  ["First, underline what the question is asking.", { has: "[First]" }],
  ["How do you know?", { has: "[Question]" }],
  ["Great job, that's exactly right.", { has: "—" }],
  // found by a third round of new lessons
  ["Start with a clear claim, like 'Our school should have a longer recess.'", { has: "recess=", not: "recess'" }],
  ["In fall, the leaves change color and drop from the trees.", { has: "🍁", not: "fall→" }],
  ["The leaves fall from the trees.", { not: "🍁" }],
  ["A quarter is worth twenty-five cents.", { has: "i:coins", not: "slice" }],
  ["A quarter of the pizza is left.", { has: "slice" }],
  ["In spring, flowers bloom and baby birds hatch.", { has: "🐣", not: "👶" }],
  ["Factories stopped making cars and started building tanks and airplanes.", { not: "city" }],
  ["DNA is the molecule that carries the instructions for building every living thing.", { not: "city" }],
  ["End with a conclusion that sums up your point.", { not: "numbers" }],
  ["Strong words like 'must' and 'should' make your writing sound confident.", { not: "i:sound" }],
  ["The bell makes a loud sound.", { has: "i:sound" }],
  ["Now it's your turn to write a poem about the moon.", { not: "turn→" }],
  ["Ancient Greece was made up of city-states, like Athens and Sparta.", { has: "made up of→", not: "made→" }],
  ["Cells make up tissues.", { not: "make-up" }],
  ["They told myths about gods such as Zeus, who threw lightning bolts.", { not: "told→" }],
  ["Greek philosophers like Socrates asked big questions about how to live.", { not: "asked→" }],
  ["A standard die has six sides, so the chance of rolling a three is one in six.", { has: "🎲" }],
  ["Because so many men were fighting overseas, women took jobs in the factories.", { not: "fighting→" }],
  ["During World War Two, life changed for families back home in America.", { has: "world war=i:swords", not: "globe" }],
  ["If you push a shopping cart full of groceries, it is harder to speed up than an empty one.", { has: "🛒", not: "wagon" }],
  ["The third law says every action has an equal and opposite reaction.", { not: "flask" }],
  ["People planted victory gardens to grow their own vegetables.", { not: "trophy" }],
  // speech recognisers write numbers as digits
  ["The chance of getting heads is 1 out of 2, or 50%.", { has: "i:percent" }],
  ["An event that is impossible has a probability of 0.", { has: "i:numbers" }],
]

test("scenes: meanings, places, collections, word cards", () => {
  const { E } = loadEngine()
  for (const [text, want] of CASES) {
    const got = describe(lessonScene(E, text)).replace(/ ‹[^›]*›$/, "")
    if (want.has) assert.ok(got.includes(want.has), `${text}\n  wanted ${want.has}\n  got    ${got}`)
    if (want.not) assert.ok(!got.includes(want.not), `${text}\n  did not want ${want.not}\n  got          ${got}`)
  }
})

// the card a sentence gets when its picture is already on the board (the app shows the words instead of repeating it)
test("word cards for sentences whose picture is already shown", () => {
  const { E } = loadEngine()
  assert.match(describe(E.wordScene("Your rough draft is due on Friday.")), /^\[Remember\]/)
  assert.match(describe(E.wordScene("Metals tend to lose electrons and form positive ions.")), /^\[Key idea\] METALS/)
  assert.match(describe(E.wordScene("Isotopes are atoms of the same element with different numbers of neutrons.")), /^\[Key word\] «ISOTOPES»/)
})

test("live talk: a pause in the middle of an idea joins the two halves", () => {
  const { E } = loadEngine()
  assert.match(replayLive(E, ["today we are learning about american", "football and the rules of the game"])[0], /american football=m:🏈/)
  assert.match(replayLive(E, ["look at the crane", "it is lifting steel beams on the construction site"])[0], /crane=m:🏗️/)
  // a finished sentence ending in a phrase's first word ("…the cell") is not held back for the next one
  assert.equal(replayLive(E, ["the cell membrane controls what goes in and out of the cell", "inside the cell is a jelly-like fluid called cytoplasm"]).length, 2)
})

// found replaying three-minute lessons spoken into Just talk (tests/fixtures/talks, talks.test.js)
test("live talk: sentences found in speech with no punctuation", () => {
  const { E } = loadEngine()
  const split = (t) => E.splitSpoken(t).join(" | ")
  // a new subject and its verb, a question, praise, an instruction after a thing
  assert.equal(split("it starts as an egg a mother butterfly lays tiny eggs on a leaf"), "it starts as an egg | a mother butterfly lays tiny eggs on a leaf")
  assert.equal(split("now the caterpillar is very very hungry what do you think it eats first it eats its own eggshell"),
    "now the caterpillar is very very hungry | what do you think it eats first | it eats its own eggshell")
  assert.equal(split("great the apple on my desk is red the second sense is hearing"), "great | the apple on my desk is red | the second sense is hearing")
  assert.equal(split("some things smell yucky like garbage hold your nose"), "some things smell yucky like garbage | hold your nose")
  // …but what describes the word before stays with it
  for (const t of ["here's a fun fact to start the water you drank this morning might be millions of years old", "the food we eat like corn and apples",
    "kind of like taking off a jacket that's too small", "decide which kind of rock each one is", "a life cycle is all the changes an animal goes through"]) assert.equal(split(t), t)
  // "when…" keeps its main clause; a list with no verb stays one idea
  assert.equal(split("when it gets too big for its skin the caterpillar sheds its skin"), "when it gets too big for its skin the caterpillar sheds its skin")
  assert.equal(split("first the egg then the caterpillar then the chrysalis"), "first the egg then the caterpillar then the chrysalis")
  // punctuated speech (Whisper, typed) is split only at its full stops
  assert.equal(split("A telescope collects light so we can see distant stars."), "A telescope collects light so we can see distant stars.")
  // half a sentence waits for the rest: a lead-in with no verb, or "when…" with no main clause yet
  for (const t of ["high up in the sky", "after about two weeks", "at a divergent boundary", "people stopped buying things when people stopped buying"]) assert.ok(E.dangling(t), t)
  assert.ok(!E.dangling("a fox"))
})

// a scene is read on its own, so its words are a whole thought, never a piece of a sentence
test("live talk: every piece is a complete thought", () => {
  const { E } = loadEngine()
  // what a piece needs: "" when it stands alone
  for (const [t, need] of [["the dinosaurs died out", ""], ["wiggle your fingers", ""], ["When the car stops, your body keeps moving.", ""],
    ["what makes a planet a planet", ""], ["Next, the fennec fox.", ""], ["after getting hit by an asteroid", "leads"], ["about 66 million years ago", "time"],
    ["if I put the north pole of one magnet near the south pole of another magnet", "leads"], ["because thick clouds trap the heat", "trails"],
    ["which means cloth", "trails"], ["takes about 165 years", "trails"], ["released them when they got too big.", "trails"],
    ["a giant ball of hot glowing gas", "bare"], ["routes that connected China to Europe", "bare"], ["we're learning about the", "open"],
    ["another cause is when it costs more to make things if the price of oil", "open"]]) assert.equal(E.incomplete(t), need, t)
  // the splitter never leaves one on its own
  for (const t of ["the dinosaurs went extinct after getting hit by an asteroid", "about 66 million years ago the dinosaurs died out after a giant asteroid hit the earth",
    "venus is the hottest planet even hotter than mercury because thick clouds trap the heat", "raise your hand if you ate breakfast this morning",
    "when you put them next to each other they make each other look brighter and stand out"]) assert.equal(E.splitSpoken(t).length, 1, t)
  assert.deepEqual(E.splitSpoken("and resistance is like a narrow section of pipe that makes it harder for water to get through these three are connected by Ohm's law"),
    ["and resistance is like a narrow section of pipe that makes it harder for water to get through", "these three are connected by Ohm's law"])
  assert.deepEqual(E.splitSpoken("venus is the hottest planet because thick clouds trap the heat eight planets travel around the sun"),
    ["venus is the hottest planet because thick clouds trap the heat", "eight planets travel around the sun"])
  // too long to read at once: split where both sides are whole
  assert.deepEqual(E.splitSpoken("machine guns poison gas and tanks made it more deadly than any war before in your groups rank the four main causes from most to least important"),
    ["machine guns poison gas and tanks made it more deadly than any war before in your groups", "rank the four main causes from most to least important"])
  // live talk waits for the rest of an opening clause, and for on-device voice cut off mid-sentence; a full stop ends it
  for (const t of ["after getting hit by an asteroid", "If I put the north pole of one magnet near the south pole of another magnet,", "Some white blood cells,",
    "The light gets in, but the heat can't"]) assert.ok(E.dangling(t), t)
  for (const t of ["so they're full of carbon.", "Your body makes antibodies and memory cells,", "think about that"]) assert.ok(!E.dangling(t), t)
  // a caption keeps to a whole thought: the sentence, rather than "From escaping to the West"
  assert.equal(E.analyze("in 1961 the communist side built the Berlin Wall to stop people from escaping to the West", {}, { words: [], subject: null, recent: [], next: [] }).caption,
    "In 1961 the communist side built the Berlin Wall to stop people from escaping to the West")
})

// times: found as said, kept with what happened then, never a scene of their own (docs/plan-time-and-links.md, part 1)
test("times in a lesson: found, kept with what happened, shown", () => {
  const { E } = loadEngine()
  const when = (t) => E.timePhrases(t).map((x) => x.kind + ":" + x.short)
  for (const [t, want] of [["dinosaurs walked the earth 65 million years ago", ["ago:65 million years ago"]], ["In 1770, British soldiers fired", ["year:1770"]],
    ["in the early 19 hundreds the big powers", ["year:early 1900s"]], ["in the 19 thirties to eat beetles", ["year:1930s"]], ["it lasted from 1939 to 1945", ["span:1939–1945"]],
    ["on July fourth, 1776, the colonies signed", ["date:July 4, 1776"]], ["mammoths lived during the ice age", ["era:during the ice age"]],
    ["millions of years later the earth got cold", ["ago:millions of years later"]], ["in 509 B C the Romans", ["year:509 BC"]], ["no insurance back then", ["then:back then"]],
    // not a time in history: the classroom's, a habit, an amount
    ["tomorrow we will", []], ["deserts are hot during the day", []], ["for four years", []], ["about 4000 miles", []], ["in 1000 years", []]]) assert.deepEqual(when(t), want, t)
  // a time alone goes with a sentence: "how long ago" finishes the one before, a comma opens the next, a full stop closes one
  for (const [t, want] of [["dinosaurs walk the earth 65 million years ago they were wiped out", ["dinosaurs walk the earth 65 million years ago", "they were wiped out"]],
    ["65 million years ago they were wiped out", ["65 million years ago they were wiped out"]], ["it began in Britain around 1760 factories were built everywhere", ["it began in Britain around 1760", "factories were built everywhere"]],
    ["Dinosaurs walked the earth. 65 million years ago.", ["Dinosaurs walked the earth. 65 million years ago."]]]) assert.deepEqual(E.splitSpoken(t), want, t)
  assert.equal(E.incomplete("65 million years ago"), "time")
  // "walk" is a verb after the plural a sentence starts with
  assert.equal(E.incomplete("dinosaurs walk the earth"), "")
  // never a card of its own; the scene keeps its time for the tag, in bold in the caption
  assert.equal(E.wordScene("65 million years ago", { live: true }).show, false)
  const sc = E.analyze("Dinosaurs walked the earth 65 million years ago", {}, { words: [], subject: null, recent: [], next: [] })
  assert.equal(sc.when, "65 million years ago")
  assert.deepEqual(sc.bold, ["65", "million", "years", "ago"])
  // "the planet" in a lesson about Earth is Earth; in one about the solar system, a planet
  assert.match(describe(E.analyze("an asteroid hit the planet and wiped out the dinosaurs", {}, { words: [], subject: null, recent: [], next: [] })), /planet=i:globe/)
  assert.match(describe(E.analyze("the planet is covered in craters", {}, { words: ["mercury", "orbit"], subject: null, recent: [], next: [] })), /planet=i:planet/)
})

// how pictures are joined: as was said between them, never "+" for a link that was said (links.js)
test("links between pictures: what was said, or side by side", () => {
  const { E } = loadEngine()
  const live = (t) => describe(E.analyze(t, {}, { words: [], subject: null, recent: [], next: [] })).replace(/ ‹[^›]*›$/, "")
  for (const [t, want] of [
    ["Dinosaurs walked the earth", "dinosaurs=i:dinosaur walked→ earth=i:globe"],
    ["They were wiped out when an asteroid hit the planet and wiped out a lot of the dinosaurs", "asteroid=i:comet hit→ planet=i:globe + dinosaurs=i:dinosaur (wiped out)"],
    ["The dinosaurs were wiped out by an asteroid", "asteroid=i:comet wiped out→ dinosaurs=i:dinosaur (wiped out)"],
    ["This caused an ice age and many other animals also died during this time", "[caused] ice age=m:🧊 · animals=m:🐾 (died)"],
    ["They listen to our heart with a stethoscope", "stethoscope=i:stethoscope listen→ heart=i:heart"],
    ["First the egg then the caterpillar then the chrysalis", "egg=i:egg → caterpillar=i:caterpillar → chrysalis=i:cocoon"],
    ["It has spines instead of leaves", "spines=i:bone —not— leaves=i:leaf"],
    ["A mammoth was like an elephant with long shaggy fur", "mammoth=m:🦣 —like— elephant=i:elephant"],
    ["That sudden release of energy is an earthquake", "energy=i:bolt —is— earthquake=i:earthquake"],
    ["Living things need food and water", "[need] food=i:apple · water=i:drop"],
    ["Polar bears live on the sea ice in the Arctic", "polar bears=m:🐻‍❄️ live on→ sea ice=m:"],
    ["The fish swims in the ocean", "ocean=i:wave swims in→ fish=i:fish"],
    ["The volcano erupts", "volcano=i:volcano (erupts)"],
    ["South America and Africa fit together like puzzle pieces", "africa=m:🌍 —like— puzzle=i:puzzle"],
    // an amount of something is what was done to ("lots of", "most of"); "helps the flowers grow" helps the flowers; "that"
    // after "was" starts a clause with its own doer; "it" is the thing just pictured before it; "for" and "to" + a verb
    // belong in the arrow; "called…" says more about the thing rather than starting a clause of its own
    ["Britain had lots of coal and iron", "britain=m:🇬🇧 had→ coal=i:rock"],
    ["The rain helps the flowers grow", "rain=i:rain helps→ flowers=i:flower"],
    ["The idea was that alliances would keep the peace", "alliances=i:handshake keep→ peace=i:dove"],
    ["When you take an antibiotic, it kills most of the bacteria", "antibiotic=i:pill kills→ bacteria=i:virus"],
    ["European countries were competing for colonies", "countries=i:globe competing for→ colonies=i:map"],
    ["Russia came to defend Serbia", "russia=m:🇷🇺 came to defend→ serbia=m:🇷🇸"],
    ["The Egyptians also had their own writing system called hieroglyphics", "egyptians=m:🇪🇬 had→ writing=i:quill"],
  ]) assert.ok(live(t).startsWith(want), t + "\n  wanted " + want + "\n  got    " + live(t))
  // no arrow where one would be wrong: an object of another verb, a place, a comma, a clause of its own; "it" for the thing an
  // earlier verb was done to, or for a place; a verb done to "it"; the "you" in "you'll"
  for (const t of ["I heard dog, I heard playground", "The ice cube will melt in the sun", "Some people believed their country was better",
    "The Supreme Court ruled that bus segregation was illegal", "You earn ten percent on eleven hundred, so you get one hundred ten dollars",
    "Britain won, but the war was really expensive", "Sodium has lost an electron, so it has a positive charge", "In Alaska, it can get down to negative 40 degrees",
    "When you eat popcorn, you can see it, smell it, hear it crunch, taste it, and touch it", "At the mystery box, you'll put your hand inside"]) assert.ok(!/→/.test(live(t).replace(/^.*?\]/, "")), t + ": " + live(t))
  // "+" only where things are put together
  assert.ok(!/ \+ /.test(live("Living things need food and water")))
})

test("live talk: what a sentence shows", () => {
  const { E } = loadEngine()
  const live = (t, ctx = {}) => describe(E.analyze(t, {}, { words: [], subject: null, recent: [], next: [], ...ctx }))
  // a caption is what was said, never put together from the pictures' names
  assert.match(live("next is Saturn with its beautiful rings the rings are made of chunks of ice and rock"), /‹[^&›]*›$/)
  // "it" after "It hangs upside down from a branch" is still the caterpillar, not the hanging or the branch
  const cat = E.analyze("The caterpillar eats leaves.", {}).subjects[0]
  const hangs = E.analyze("it hangs upside down from a branch", {}, { words: [], subject: cat, recent: [], next: [] })
  assert.equal(E.talkSubject(hangs, "it hangs upside down from a branch"), undefined)
  // a definition whose term has no picture is a word card; a list of terms with no verb too
  assert.equal(live("a life cycle is all the changes an animal goes through as it grows up"), "—")
  assert.match(describe(E.wordScene("militarism alliances imperialism and nationalism", { live: true })), /MILITARISM ALLIANCES IMPERIALISM and NATIONALISM/)
  // a name of more than one word is bold as a whole
  assert.match(describe(E.wordScene("in 1932 Americans elected Franklin Roosevelt as president", { live: true })), /FRANKLIN ROOSEVELT/)
  // "the whole cycle starts again" brings back the cycle's diagram
  const diagram = E.diagramScene("Today we are going to learn about the life cycle of a butterfly.")
  assert.match(live("and the whole cycle starts again", { diagram }), /^DIAGRAM butterflylife/)
  // a caption shows the lesson's word the pictures don't, in bold: "That's a PHYSICAL CHANGE when ice melts into water"
  const talk = ["There are two kinds of changes, physical changes and chemical changes.", "A physical change is a change in size or shape.",
    "Cutting paper is a physical change.", "Melting ice is a physical change too.", "Burning wood makes ash.", "Rust is a new substance.",
    "You can't unbake a cake.", "Look for bubbles and a new smell."]
  const ice = E.analyze("that's a physical change when ice melts into water", {}, { words: [], subject: null, recent: [], next: [] })
  assert.deepEqual(E.captionKeys(ice, E.lessonContext(talk)), ["physical", "change"])
  // "Uranus spins on its side" isn't a cycle of what came before
  assert.doesNotMatch(live("then comes Uranus which spins on its side", { recent: [E.analyze("the asteroid belt", {})] }), /comet/)
})

test("live talk: small talk gets no card", () => {
  const { E } = loadEngine()
  for (const s of ["okay so", "good morning everyone", "can everyone see the board", "give me one second"]) {
    assert.equal(E.wordScene(s, { live: true }).show, false, s)
  }
})

test("a key idea is a whole thought: half a sentence gets no card of its own", () => {
  const { E } = loadEngine()
  for (const s of ["to be stored in supermarkets", "To be stored in supermarkets.", "in order to be stored in supermarkets", "which are stored in supermarkets", "because thick clouds trap the heat"]) {
    assert.equal(E.wordScene(s, { live: true }).show, false, s)
    assert.equal(E.wordScene(s).show, false, s)
  }
  // whole thoughts keep theirs, and so does a list of terms
  for (const s of ["The opposite of that is a dictatorship.", "To stay safe, always wear goggles.", "Do not jump in after them.", "militarism alliances imperialism and nationalism"])
    assert.ok(E.wordScene(s, { live: true }).words, s)
})

test("a sentence that says not to do something gets words, not a picture of doing it", () => {
  const { E } = loadEngine()
  for (const s of ["Do not jump in after them.", "It was not a real railroad.", "Never run on the wet pool deck.", "Don’t touch the stove."]) {
    assert.equal(E.analyze(s, {}).show, false, s)
    assert.ok(E.wordScene(s).words, s + " has a word card")
  }
  // a plain claim, or a "not" in a side clause, keeps its picture
  for (const s of ["Wash your hands for twenty seconds so germs don't spread.", "It became a war fought not just with soldiers, but with new ideas."])
    assert.equal(E.analyze(s, {}).show, true, s)
})

test("blocks: a thing after a word like stone, an action before what it stops", () => {
  const { E } = loadEngine()
  assert.notEqual(E.analyze("Workers moved huge stone blocks with ramps and sleds.", {}).relation, "versus")
  assert.equal(E.analyze("The goalie blocks the ball.", {}).relation, "versus")
  // "the blocks were heavy": the word before says it's the blocks themselves
  const heavy = E.analyze("So the blocks were like really, really heavy.", {})
  assert.notEqual(heavy.relation, "versus")
  assert.equal(heavy.show, true)
})

test("a title's full stop doesn't end the sentence", () => {
  assert.deepEqual(splitSentences("Martin Luther King Jr. led peaceful marches. Dr. Lee agreed."),
    ["Martin Luther King Jr. led peaceful marches.", "Dr. Lee agreed."])
})

// a card bolds what it's about, not every word that means something; its pictures are for those words only
test("word cards: the key words in bold, and pictures only for them", () => {
  const { E } = loadEngine()
  const bold = (sc) => (sc.words.main || []).concat(sc.words.words).filter((t) => t.b).map((t) => t.t.replace(/[^\w'-]/g, ""))
  const pics = (sc) => (sc.words.pics || []).map((p) => p.icon || p.emoji || p.sym)
  assert.deepEqual(bold(E.wordScene("Over time, more and more people agreed that they should govern themselves.")), ["govern"])
  assert.deepEqual(bold(E.wordScene("Metals tend to lose electrons and form positive ions.")), ["Metals", "electrons", "positive", "ions"], "a phrase stays whole")
  assert.deepEqual(bold(E.wordScene("Negative times negative is always positive.")), ["Negative", "negative", "positive"], "a word everywhere it appears")
  assert.deepEqual(bold(E.wordScene("How do you know?")), ["How", "do", "you", "know"], "a card of small words keeps them all")
  // idioms and other meanings: no coins for "pay attention", no pizza for "the whole play", no letters for a country's capital
  assert.deepEqual(pics(E.wordScene("This is really important so pay attention.")), [])
  assert.deepEqual(pics(E.wordScene("So the whole play is full of tension.")), [])
  assert.ok(!pics(E.wordScene("The March on Washington brought more than two hundred thousand people to the capital.")).includes("🔠"))
})

test("word cards: the lesson around a sentence says which words are key", () => {
  const { E } = loadEngine()
  const lesson = ["Today we're learning about photosynthesis.", "Photosynthesis is how plants make their own food.",
    "It happens in the chloroplasts.", "Inside the chloroplasts, chlorophyll catches the light."]
  const s = "That is why the chloroplasts matter so much to the whole process."
  const bold = (sc) => sc.words.words.filter((t) => t.b).map((t) => t.t)
  assert.ok(bold(E.wordScene(s, { lesson: E.lessonContext(lesson, "Photosynthesis") })).includes("chloroplasts"), "a word the lesson keeps coming back to")
})

test("word cards: the teacher's own words, with their own bold words", () => {
  const { E } = loadEngine()
  const sc = E.wordScene("Over time, more and more people agreed that they should govern themselves.", { card: { text: "People chose to govern themselves", bold: ["govern", "themselves"] } })
  assert.equal(sc.words.label, "Key idea", "the card keeps its label")
  assert.deepEqual(sc.words.words.map((t) => (t.b ? t.t.toUpperCase() : t.t)).join(" "), "People chose to GOVERN THEMSELVES")
  assert.equal(E.wordScene("A volcano erupts.", { card: { text: "Volcanoes erupt", bold: ["volcanoes"] } }).words.pics.length, 1, "bold words get their pictures")
  assert.equal(E.wordScene("A volcano erupts.", { card: { text: "  ", bold: [] } }).show, false)
})
