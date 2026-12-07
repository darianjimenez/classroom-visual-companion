// Words that mean different things: the sentence and the talk around it decide ("football", "law", "branch", verbs used as verbs).
import { normalize } from "./lookup.js"
import { PHRASE_START } from "./phrases.js"
import SENSES from "./words/senses.json" with { type: "json" }
import { toSet } from "./sets.js"

// A word whose picture depends on the rest of the lesson: "brush your teeth", "spring" the season or the coil, "3 times 4".
var TEETH = toSet(SENSES.teeth),
    PHYS = toSet(SENSES.phys),
    CHEM = toSet(SENSES.chem),
    LOUD = toSet(SENSES.loud),
    SKY = toSet(SENSES.sky),
    LIGHT_ENERGY = toSet(SENSES.lightEnergy),
    MUSIC = toSet(SENSES.music),
    // speech recognizers sometimes write the wrong homophone; where it sits in the sentence usually gives it away
    MODAL = toSet(SENSES.modal),
    WHO = toSet(SENSES.who),
    PREP = toSet(SENSES.prep), BE = toSet(SENSES.be),
    BONDS = toSet(SENSES.bonds),
    HOMO_NEXT = toSet(SENSES.homoNext),
    BRAIN = toSet(SENSES.brain),
    STORY = toSet(SENSES.story),
    NUM_WORD = toSet(SENSES.numWord);
var MONEY = toSet(SENSES.money), SOUND_LIKE = toSet(SENSES.soundLike), DIE_BEFORE = toSet(SENSES.dieBefore);
var EARTH_TALK = toSet(SENSES.earthTalk), SOLAR_TALK = toSet(SENSES.solarTalk);
var MAIL = toSet(SENSES.mailCues), FOOD_CHAIN = toSet(SENSES.foodChainCues), BODY = toSet(SENSES.bodyCues);
// the picture a meaning gets: an emoji, or one of the hand-drawn pictures
function em(e){ return { emoji: e, key: "m:" + e }; }
function ic(k){ return { icon: k, key: "i:" + k }; }
function isNum(t){ return t != null && (/^\d/.test(t) || !!NUM_WORD[normalize(t)]); }
/** a word whose picture depends on the subject being taught (cues: the words of the sentence and around it): the
 * picture it gets here, null for none, or undefined to look it up as usual */
function contextual(w, i, raw, cues){
  var pv = normalize(raw[i - 1] || ""), nx = normalize(raw[i + 1] || "");
  switch (w){
    case "brush": case "brushing": return hasCue(cues, TEETH) ? em("🪥") : undefined;
    case "spring": case "springs": return hasCue(cues, PHYS) ? undefined : em("🌸");
    case "solution": case "solutions": return hasCue(cues, CHEM) ? undefined : null;
    case "volume": return hasCue(cues, LOUD) ? em("🔊") : ic("beaker");
    case "space": return hasCue(cues, SKY) ? ic("rocket") : null;
    // "light travels from the sun", "a telescope collects light": the light itself, which a light bulb would misname
    case "light": return hasCue(cues, LIGHT_ENERGY) ? null : undefined;
    // "write that in your notes": what you write, not music
    case "note": case "notes": return /^(your|my|our|their|his|her|take|taking)$/.test(pv) ? null : hasCue(cues, MUSIC) ? undefined : null;
    // "that trips everyone up": tripping, not a journey
    case "trip": case "trips": return /^(everyone|everybody|you|me|us|them|people|up|over|him|her)$/.test(nx) ? null : undefined;
    case "plot": return hasCue(cues, STORY) ? undefined : null;
    case "capital": return raw[i + 1] && (/^[a-z]$/i.test(raw[i + 1]) || /^letters?$/i.test(raw[i + 1])) ? em("🔠") : null;
    case "times": return isNum(raw[i - 1]) && isNum(raw[i + 1]) ? ic("times") : null;
    case "feet": case "foot": case "inch": case "inches": case "yard": case "yards": return isNum(raw[i - 1]) || /^(square|cubic)$/.test(pv) ? ic("ruler") : undefined;
    case "pound": case "pounds": return isNum(raw[i - 1]) ? ic("scale") : null;
    case "bee": case "bees": return MODAL[pv] || HOMO_NEXT[nx] ? null : undefined;                  // "to bee positive"
    case "sea": return MODAL[pv] || WHO[pv] || HOMO_NEXT[nx] ? null : undefined;                    // "i'll sea you"
    case "wood": return WHO[pv] || WHO[nx] || nx === "like" || nx === "be" ? null : undefined;         // "wood you like", "we wood say"
    case "hour": return PREP[pv] ? null : undefined;                                                   // "outside of hour window"
    case "mail": return BE[pv] ? null : undefined;                                                     // "if you were mail"
    case "knight": return pv === "good" ? null : undefined;                                            // "good knight"
    case "pear": case "pears": return nx === "of" || hasCue(cues, BONDS) ? null : undefined;           // "a pear of shoes", "a lone pear"
    case "weather": return HOMO_NEXT[nx] || nx === "your" || nx === "or" ? null : undefined;          // "weather you like it"
    case "peace": return nx === "of" ? null : undefined;                                               // "a peace of paper"
    case "nose": return WHO[pv] || HOMO_NEXT[nx] ? null : undefined;                                  // "jill nose that"
    case "charge": case "charges": case "charged": return normalize(raw[i - 1] || "") === "in" ? null : ic("bolt");
    // a quarter in a money lesson is a coin, not a quarter of a pizza
    case "quarter": case "quarters": return hasCue(cues, MONEY) ? ic("coins") : undefined;
    // "make your writing sound confident", "that sounds like fun": seeming, not a noise
    case "sound": case "sounds": return SOUND_LIKE[nx] ? null : undefined;
    // "a standard die has six sides", "roll the die"
    case "die": return DIE_BEFORE[pv] || /^(has|is|lands|landed|shows|showed|rolls)$/.test(nx) ? em("🎲") : undefined;
    case "hemisphere": case "hemispheres": return hasCue(cues, BRAIN) ? ic("brain") : ic("globe");
    // found replaying three-minute lessons spoken into Just talk (tests/fixtures/talks):
    // "the mail carrier brings the letters to your house", "the letters people wrote to Eleanor Roosevelt"
    case "letter": case "letters": return hasCue(raw.map(normalize), MAIL) ? ic("envelope") : undefined;
    // "stop, drop and roll", "rivers drop it at the bottom of lakes": dropping, not a drop of water
    case "drop": return /^(it|them|and|the|a|off|down|out|everything)$/.test(nx) || /^(stop|to|will|can|they|we|you|i)$/.test(pv) ? null : undefined;
    // consumers in a food chain eat; they don't shop
    case "consumer": case "consumers": return hasCue(cues, FOOD_CHAIN) ? null : undefined;
    // "the arrow shows where the energy goes": a drawn arrow, not a bow and arrow
    case "arrow": case "arrows": return /^(bow|bows|archer|archery|target)$/.test(pv) || hasCue(raw.map(normalize), toSet("bow archer archery shoot shoots target")) ? undefined : em("➡️");
    // "go back to your table", "each table has a bag", "your table group": the furniture, not a data table
    case "table": case "tables": return /^(your|our|my|their|each|every)$/.test(pv) || nx === "group" || nx === "groups" ? ic("table") : undefined;
    // learning stations at centre time aren't train stations
    case "station": case "stations": return hasCue(raw.map(normalize), toSet("train trains railway subway bus police fire")) ? undefined : null;
    // "the layers press down": pressing, not a printing press
    case "press": case "presses": case "pressed": return /^(down|on|together|the|it|them|against|into|hard)$/.test(nx) ? null : undefined;
    // a cactus's spines, not spinning; otherwise a backbone
    case "spine": case "spines": return hasCue(cues, toSet("cactus cacti porcupine hedgehog plant plants")) ? ic("cactus") : ic("bone");
    case "element": case "elements": return hasCue(cues, STORY) ? null : undefined;
    // "a strong brick house", "the cell wall is stiff and strong": a muscle only for a body
    case "strong": case "stronger": return hasCue(raw.map(normalize), BODY) ? undefined : null;
    // "a mother butterfly lays eggs": the butterfly's mother, not a woman
    case "mother": case "father": case "mom": case "dad": return nx && !/^(of|and|is|was|said|says|told|tells|has|had|will|would|can|who|to|in|at|on)$/.test(nx) && !/s$/.test(pv) ? null : undefined;
    // the New Deal's programs, not computer programs
    case "program": case "programs": return hasCue(cues, toSet("code coding computer computers python app apps loop loops programmer programmers software")) ? undefined : null;
    case "motion": case "motions": return pv === "hand" ? null : undefined;
    // "switch the numbers around": swapping, not a light switch
    case "switch": return /^(the|it|them|places|sides|to|around|seats)$/.test(nx) ? null : undefined;
    case "code": return hasCue(cues, toSet("computer computers coding coder program programs python app loop loops")) ? undefined : null;
    case "crater": case "craters": return null;
    // gas for a car, or in prices, is fuel; in science it's the state of matter
    case "gas": return hasCue(raw.map(normalize), toSet("car cars truck trucks drive driving gasoline fuel tank pump rent prices needs")) ? em("⛽") : undefined;
    // the moon's phases are its shapes; "four phases" of mitosis aren't
    case "phase": case "phases": return hasCue(cues, toSet("moon moons crescent waxing waning lunar")) ? undefined : null;
    // "it drops its sediment", "wind drops sand": dropping, not drops of water
    case "drops": return nx && !/^(of|on|are|were|fall|fell|form|formed|and|in)$/.test(nx) && pv !== "water" && pv !== "rain" ? null : undefined;
    // "the mouth of a river"
    case "mouth": return nx === "of" && /^(river|rivers|the|a)$/.test(normalize(raw[i + 2] || "")) && hasCue(raw.map(normalize), toSet("river rivers delta deltas")) ? ic("river") : undefined;
    // "the whole side", "the whole thing": all of it, not a whole in fractions
    case "whole": return nx && !/^(is|and|or|into|in|divided|cut|pizza|number|numbers)$/.test(nx) ? null : undefined;
    // the programming language
    case "python": return hasCue(cues, toSet("code coding computer computers program programs loop loops print variable")) ? ic("computer") : undefined;
    // the planet, in a talk about space
    case "mercury": return hasCue(cues, SKY) ? ic("planet") : undefined;
    // "no matter what", "why it matters": not matter in physics
    case "matter": return /^(no|doesn't|doesnt|what|that|really)$/.test(pv) ? null : undefined;
    case "matters": return null;
    // producers in an economy make and sell things; in a food chain they're plants
    case "producer": case "producers": return hasCue(cues, toSet("price prices sell sells sold buy buys money market markets supply demand consumers profit goods")) && !hasCue(cues, toSet("chain chains herbivore herbivores carnivore decomposers")) ? ic("factory") : undefined;
    // "for safety", "stay safe": a fire extinguisher only when it's about fire
    case "safety": return hasCue(cues, toSet("fire fires firefighter firefighters smoke flame flames")) ? undefined : null;
    // a bag of marbles in a probability lesson; marble the stone in a rock lesson
    case "marbles": return hasCue(cues, toSet("rock rocks stone statue statues limestone metamorphic")) ? undefined : null;
    // "the speaker might say": a person talking, not a loudspeaker
    case "speaker": case "speakers": return hasCue(raw.map(normalize), toSet("music song songs volume loud sound sounds audio bluetooth phone radio")) ? undefined : ic("speech");
    // "the colors across from each other on the wheel": the colour wheel
    case "wheel": return hasCue(cues, toSet("color colors colour colours primary secondary complementary paint")) ? ic("palette")
      : hasCue(raw.map(normalize), toSet("pulley pulleys machine machines axle gear gears lever")) ? ic("gear") : undefined;
    // "the area might get red": a place on the body, not area in maths
    case "area": case "areas": return hasMathCue(raw.map(normalize)) || hasCue(cues, toSet("perimeter square squares length width rectangle shape shapes units")) ? undefined : null;
    // "twelve bronze tablets": written laws, not a tablet computer
    case "tablet": case "tablets": return hasCue(raw.map(normalize), toSet("bronze stone clay laws law carved written")) ? ic("scroll") : undefined;
  }
  return undefined;
}

// Words with more than one meaning: the rest of the talk decides (the sentence, what came before and, live, what comes next).
var CUE = {};
Object.keys(SENSES.cues).forEach(function(k){ CUE[k] = toSet(SENSES.cues[k]); });
var BIO = toSet(SENSES.bio);
var COMPUTER_CUES = toSet(SENSES.computerCues);

/** a word with two meanings ("bat", "bank", "cell"): the picture for the one the talk points to, null when it can't
 * tell, or undefined when the word isn't one of these */
function senseOf(w, i, norm, cues){
  var pv = norm[i - 1] || "", nx = norm[i + 1] || "";
  function L(set){ return hasCue(norm, set); }
  function W(set){ return hasCue(cues, set); }
  // which of two meanings the talk points to: this sentence first, then what was said around it (1, 2, or 0 for no telling)
  function pick(a, b){
    var la = L(a), lb = L(b);
    if (la !== lb) return la ? 1 : 2;
    var wa = W(a), wb = W(b);
    if (wa !== wb) return wa ? 1 : 2;
    return 0;
  }
  switch (w){
    // classes here are mostly in the US, where "football" is American football; soccer needs a sign ("goalkeeper", "kick it into the goal")
    case "football": case "footballs":
      var fb = pick(CUE.usFootball, CUE.soccer);
      return fb === 2 || (fb === 0 && L(CUE.kick) && L(CUE.goal)) ? em("⚽") : em("🏈");
    case "sport": case "sports": return em("🏅");
    case "bat": case "bats": return pick(CUE.batAnimal, CUE.ballgame) === 2 ? em("⚾") : ic("bat");
    // "an asteroid hit the planet" in a lesson about dinosaurs is Earth; in one about the solar system, any planet
    // ("our planet" is Earth unless the talk is about the solar system)
    case "planet": var pl = /^(our|this|the|whole)$/.test(pv) ? pick(EARTH_TALK, SOLAR_TALK) : -1; return pl === 1 || pv === "our" && pl === 0 ? ic("globe") : undefined;
    case "bark": case "barks": return pick(CUE.dog, CUE.tree) === 1 ? null : undefined;
    case "bill": case "bills": var bl = pick(CUE.duckBird, CUE.law); return bl === 1 ? null : bl === 2 ? ic("scroll") : undefined;
    case "ruler": case "rulers": return pick(CUE.royal, CUE.measure) === 1 ? ic("crown") : undefined;
    case "crane": case "cranes": var cr = pick(CUE.building, CUE.birdish); return cr === 1 ? em("🏗️") : cr === 2 ? ic("bird") : null;
    case "pupil": case "pupils": return W(CUE.eye) ? ic("eye") : null;
    case "cell": case "cells": return W(CUE.jail) ? null : pick(CUE.phone, BIO) === 1 ? ic("phone") : undefined;
    case "virus": case "viruses": return pick(COMPUTER_CUES, BIO) === 1 ? null : undefined;
    case "plant": case "plants": return pv === "power" || pv === "nuclear" || pv === "coal" || pv === "manufacturing" ? ic("factory") : undefined;
    case "seal": case "seals": return W(CUE.sea) ? undefined : null;
    case "trunk": case "trunks": var tr = pick(CUE.elephant, CUE.tree); return tr === 1 ? ic("elephant") : tr === 2 ? undefined : null;
    case "organ": case "organs": return pick(CUE.music, CUE.bodyOrgan) === 1 ? em("🎹") : undefined;
    case "scale": case "scales": return L(CUE.fish) || (W(CUE.fish) && !L(CUE.measure)) ? ic("fish") : W(CUE.map) ? ic("ruler") : W(CUE.music) ? ic("note") : undefined;
    case "table": case "tables": return W(CUE.data) ? ic("chart") : undefined;
    case "current": case "currents": var cu = pick(CUE.electric, CUE.water); return cu === 1 ? undefined : cu === 2 ? ic("wave") : null;
    case "key": case "keys": return W(CUE.map) ? ic("map") : W(CUE.music) ? em("🎹") : undefined;
    case "wave": case "waves": case "waved": case "waving": return nx === "hello" || nx === "goodbye" || nx === "hi" || nx === "bye" ? em("👋") : undefined;
    case "matter": return pv === "the" || pv === "no" || pv === "doesnt" || pv === "dont" ? null : undefined;
    // "a game has two halves": in a sport it's the match, not a board game
    case "game": case "games": return W(CUE.sport) ? null : undefined;
    // hot weather or a hot place is temperature; hot magma, a hot stove or fire is the flame
    case "hot": case "hotter": case "hottest": return W(CUE.fire) ? undefined : ic("thermometer");
    case "string": case "strings": return W(CUE.music) ? ic("violin") : undefined;
    case "bass": return W(CUE.music) ? ic("guitar") : undefined;
    // biology: tissue is cells, not paper; the nucleus of a cell is not an atom; respiration in a cell is not breathing
    case "tissue": case "tissues": return W(CUE.cellBio) || W(CUE.bodyOrgan) ? null : undefined;
    case "nucleus": case "nuclei": return pick(CUE.atomic, CUE.cellBio) === 2 ? ic("cell") : undefined;
    case "respiration": return L(CUE.cellBio) ? null : undefined;
    case "code": case "codes": return pick(CUE.computer, CUE.genetics) === 2 ? null : undefined;
    case "protein": case "proteins": return L(CUE.genetics) || L(CUE.cellBio) || W(CUE.genetics) ? null : undefined;
    // chemistry and physics: an electron shell, the arrow in an equation, a law of nature, an equal and opposite reaction
    case "shell": case "shells": return W(CUE.atomic) ? null : undefined;
    case "arrow": case "arrows": return W(CUE.chemEq) || W(CUE.mathGraph) ? null : undefined;
    case "conservation": return nx === "of" ? null : undefined;
    case "law": case "laws": return L(CUE.physics) || L(CUE.electric) || /^(newton|ohm|boyle|charles|hooke|kepler|mendel)$/.test(pv) || (nx === "of" && /^(conservation|inertia|gravity|motion|gravitation|thermodynamics|physics|nature|reflection|averages)$/.test(norm[i + 2] || "")) ? null : undefined;
    // "every action has an equal and opposite reaction" is physics, even though "reaction" is a chemistry word too
    case "reaction": case "reactions":
      var chemOther = norm.some(function(x){ return CUE.chemEq[x] && !/^reactions?$/.test(x); });
      return (L(CUE.physics) || nx === "force" || pv === "opposite") && !chemOther ? null : undefined;
    // maths: angles are measured in degrees, and a parabola's roots are numbers
    case "degree": case "degrees": return pick(CUE.geometry, CUE.temp) === 1 ? null : undefined;
    case "root": case "roots": return W(CUE.mathGraph) || pv === "square" || pv === "cube" ? null : undefined;
    // civics and history: a branch of government, power that people hold, the Cold War
    case "branch": case "branches": return pick(CUE.gov, CUE.treeOnly) === 1 ? ic("columns") : undefined;
    case "power": case "powers": case "powerful": return L(CUE.electric) || W(CUE.electric) ? undefined : W(CUE.gov) || W(CUE.royal) || W(CUE.mathGraph) ? null : undefined;
    case "cold": return W(CUE.war) ? null : undefined;
    case "position": case "positions": return W(CUE.argue) ? null : undefined;
    case "program": case "programs": case "programming": return W(CUE.computer) || W(COMPUTER_CUES) ? undefined : null;
    case "block": case "blocks": return W(CUE.computer) ? null : undefined;
  }
  return undefined;
}
// Words that are nouns with a picture but also everyday verbs: right after "to", "can", "you", "we"... they're the verb ("train your dog",
// "likes to bark", "let's face it"), and the noun's picture would only confuse.
var NOUN_VERB = toSet(SENSES.nounVerb);
var VERB_BEFORE = toSet(SENSES.verbBefore);
// Does a phrase stop mid-idea? Then live talk joins it to the next one instead of drawing it alone
// ("we're learning about American" … "football", "the power" … "plant", "put it in the" … "fridge").
var DANGLE = toSet(SENSES.dangle);
function dangling(text){
  var ws = String(text).split(/\s+/).filter(Boolean).map(normalize).filter(Boolean);
  // two words wait for more ("the power" … "plant"), unless they're a whole answer: "a fox", "the sun"
  if (ws.length <= 2) return !(ws.length === 2 && /^(a|an|the)$/.test(ws[0]) && !PHRASE_START[ws[1]] && !DANGLE[ws[1]]);
  var last = ws[ws.length - 1], prev = ws[ws.length - 2];
  // "here it is", "that's what it is" are whole; "for every action there is" goes on
  if (/^(is|are|was|were)$/.test(last) && /^(it|they|we|you|he|she|that|this|what|where|who|how|which)$/.test(prev)) return false;
  return !!DANGLE[last] || (!!PHRASE_START[last] && !VERB_BEFORE[last] && ws.length <= 7);
}
var NEEDS_DET = toSet(SENSES.needsDet);
var NOUN_DET = toSet(SENSES.nounDet);
var NOUN_ADJ = toSet(SENSES.nounAdj);
// after "the rings", "the trains": still the things themselves
var NOUN_AFTER = toSet(["are", "were", "is", "was", "have", "had", "can", "will", "and", "or", "of", "in", "on"]);
function usedAsVerb(w, i, norm){
  if (NEEDS_DET[w] && !NOUN_DET[norm[i - 1]] && !(NOUN_ADJ[norm[i - 1]] && NOUN_DET[norm[i - 2]])) return true;
  if (!NOUN_VERB[w]) return false;
  var pv = norm[i - 1] || "";
  if (VERB_BEFORE[pv]) return true;
  // "a vaccine trains the immune system", "a scale measures weight": right after the thing that does it, it's what it does
  return /s$/.test(w) && i >= 2 && !!NOUN_DET[norm[i - 2]] && !NOUN_DET[pv] && !NOUN_ADJ[pv] && !NOUN_AFTER[norm[i + 1] || "and"];
}

// Fraction pictures (pizza, halves...) only make sense in a maths sentence; "the whole cycle" must not show a pizza.
var MATH_ONLY = toSet(SENSES.mathOnly);
var MATH_CUES = toSet(SENSES.mathCues);
function hasMathCue(norm){ for (var k = 0; k < norm.length; k++) if (MATH_CUES[norm[k]] || MATH_CUES[norm[k].replace(/s$/, "")]) return true; return false; }
var FRACTION_TALK = toSet(SENSES.fractionTalk);
function hasCue(norm, cues){ for (var k = 0; k < norm.length; k++) if (cues[norm[k]]) return true; return false; }
export { COMPUTER_CUES, CUE, FRACTION_TALK, MATH_ONLY, contextual, dangling, hasCue, hasMathCue, senseOf, usedAsVerb };
