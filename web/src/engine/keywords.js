// A word card's key words: the one to three words shown in bold, which also get the card's pictures. Most words of a
// sentence carry some meaning, but few are what it's about: "Over time, more and more people agreed that they should govern
// themselves" is about governing themselves, not about time or people. The lesson around the sentence helps decide: a word it
// defines, puts in its title or keeps coming back to is likely key; an everyday word ("believe", "time", "pay") rarely is.
import { conceptFor, looseWord, normalize } from "./lookup.js"
import EVERYDAY from "./words/everyday.json" with { type: "json" }

var COMMON = {};
EVERYDAY.verbs.concat(EVERYDAY.forms, EVERYDAY.nouns, EVERYDAY.describing, EVERYDAY.linking).forEach(function(w){ COMMON[w] = 1; });
// after these a word is a doing word ("to learn", "can see"); after these, a thing ("the reaction", "their rights")
var BEFORE_VERB = { to: 1, can: 1, could: 1, will: 1, would: 1, should: 1, must: 1, may: 1, might: 1, did: 1, does: 1, do: 1, dont: 1, doesnt: 1, didnt: 1, wont: 1, cant: 1, lets: 1 };
var BEFORE_THING = { the: 1, a: 1, an: 1, this: 1, that: 1, these: 1, those: 1, its: 1, their: 1, his: 1, her: 1, our: 1, your: 1, my: 1, each: 1, every: 1, of: 1 };
// endings of words for ideas and processes: "photosynthesis", "democracy", "evaporation", "biology"
var TERM_ENDING = /(tion|sion|sis|ism|ology|ity|ment|ance|ence|ics|graphy|cracy|ship|hood|ure|cyte|plasm|meter|ide|ase|ate)$/;

/** the same word, singular, so "volcanoes" in one sentence counts with "volcano" in another */
function stem(w){
  return w.length > 4 && /(ches|shes|xes|zes|sses)$/.test(w) ? w.slice(0, -2) : w.length > 3 && /ies$/.test(w) ? w.slice(0, -3) + "y"
    : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w;
}
/** an everyday word, in any of its forms ("believed", "agrees", "making") */
function everyday(w){
  if (COMMON[w]) return true;
  var c = [w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ed$/, ""), w.replace(/d$/, ""), w.replace(/ing$/, ""), w.replace(/ing$/, "e"),
    w.replace(/ies$/, "y"), w.replace(/ied$/, "y"), w.replace(/([^aeiou])\1(ed|ing)$/, "$1")];
  for (var i = 0; i < c.length; i++) if (c[i] !== w && COMMON[c[i]]) return true;
  return false;
}

/** What a lesson's sentences say about its words, for keyMarks: the terms it defines or names as its topic, the words of its
 * title, and how many sentences use each word. terms: from cards' big words (word-cards.js lessonContext). */
function makeContext(sentences, terms, title){
  var counts = {}, tset = {}, titleSet = {};
  sentences.forEach(function(s){
    var seen = {};
    String(s).split(/\s+/).forEach(function(r){ var w = stem(normalize(r)); if (w.length > 2 && !seen[w]){ seen[w] = 1; counts[w] = (counts[w] || 0) + 1; } });
  });
  terms.forEach(function(t){ String(t).split(/\s+/).forEach(function(r){ var w = stem(normalize(r)); if (w.length > 2 && !COMMON[w]) tset[w] = 1; }); });
  String(title || "").split(/\s+/).forEach(function(r){ var w = stem(normalize(r)); if (w.length > 2 && !COMMON[w]) titleSet[w] = 1; });
  return { counts: counts, terms: tset, title: titleSet, n: sentences.length };
}

/** how likely a word of the card is to be what it's about. kp: the card (its words, the sentence, what kind it is) */
function score(tk, kp, lesson){
  var raw = kp.raw;
  var w = normalize(tk.t), st = stem(w), s = 0;
  if (!w) return -9;
  var prev = tk.at > 0 ? normalize(raw[tk.at - 1] || "") : "";
  if (lesson){
    if (lesson.terms[st]) s += 5;
    if (lesson.title[st]) s += 3;
    // said in other sentences too: up to 3 points, but a word in nearly every sentence is just the lesson's way of talking
    var c = lesson.counts[st] || 0;
    if (c >= 2 && c <= Math.max(3, lesson.n * 0.6)) s += Math.min(3, (c - 1) * 1.5);
  }
  if (everyday(w)) s -= 4;
  if (w.length >= 6 && TERM_ENDING.test(w)) s += 2;
  if (w.length >= 8) s += 1;
  // a name mid-sentence ("Babylon", "Washington") or an abbreviation ("DNA", "MLA")
  var orig = String(raw[tk.at] || "").replace(/^[^A-Za-z0-9]+/, "");
  if (tk.at > 0 && /^[A-Z]/.test(orig)) s += 1;
  if (/^[A-Z]{2,}/.test(orig)) s += 1;
  // a thing with a picture of its own is concrete; a loose match ("home", "day") isn't
  if (!looseWord(w) && conceptFor(w, null)) s += 1.5;
  if (BEFORE_THING[prev]) s += 1;
  // what a statement is about usually comes first: "Metals tend to lose electrons…" (not an instruction's "Raise your hand")
  if (tk.at === 0 && !everyday(w) && kp.kind !== "todo" && kp.kind !== "question") s += 1;
  if (BEFORE_VERB[prev] || (/(ed|ing)$/.test(w) && !(lesson && lesson.terms[st]))) s -= 1.5;
  if (/^\d/.test(w)) s += 0.5;
  return s;
}

/** Marks a card's key words (tk.b), in place: its big word, if it has one, and then up to two words of the rest (three on a
 * long card), each everywhere it appears ("NEGATIVE times NEGATIVE"). The best word always counts; others only if they look
 * key in their own right. A word next to one of them that also scores well joins it, so a phrase ("positive ions") stays
 * whole. */
function keyMarks(kp, lesson){
  (kp.main || []).forEach(function(tk){ tk.b = true; });
  var words = kp.words, cand = words.filter(function(tk){ return tk.k; });
  // a card with no word of its own ("How do you know?") keeps them all, as before
  if (kp.allKey || cand.length <= 1){ words.forEach(function(tk){ tk.b = !!tk.k; }); return; }
  var budget = kp.main ? 2 : words.length >= 9 ? 3 : 2;
  var scored = cand.map(function(tk){ return { tk: tk, s: score(tk, kp, lesson), st: stem(normalize(tk.t)) }; });
  var best = {};
  scored.forEach(function(x){ if (!(x.st in best) || x.s > best[x.st].s) best[x.st] = x; });
  var ranked = Object.keys(best).map(function(st){ return best[st]; }).sort(function(a, b){ return b.s - a.s || a.tk.at - b.tk.at; });
  var picked = 0, chosen = {};
  ranked.forEach(function(x, i){
    if (picked >= budget || (i > 0 && x.s < 1)) return;
    chosen[x.st] = 1; picked++;
  });
  scored.forEach(function(x){ if (chosen[x.st]) x.tk.b = true; });
  // keep a phrase whole: the word right after a marked one joins it, if it isn't an everyday word ("positive ions",
  // "MLA format")
  for (var i = 1; i < scored.length && picked < budget + 1; i++){
    var x = scored[i], before = scored[i - 1];
    if (x.tk.b || !before.tk.b || before.tk.at !== x.tk.at - 1 || x.s < 0 || everyday(normalize(x.tk.t))) continue;
    x.tk.b = true; picked++;
  }
}
export { everyday, keyMarks, makeContext, stem as keyStem };
