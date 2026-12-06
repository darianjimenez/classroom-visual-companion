// A word card's key words: the one to three words shown in bold, which also get the card's pictures. Most words of a
// sentence carry some meaning, but few are what it's about: "Over time, more and more people agreed that they should govern
// themselves" is about governing themselves, not about time or people. The lesson around the sentence helps decide: a word it
// defines, puts in its title or keeps coming back to is likely key; an everyday word ("believe", "time", "pay") rarely is.
import { allItems, conceptFor, looseWord, normalize } from "./lookup.js"
import { isVerb, timePhrases } from "./speech.js"
import EVERYDAY from "./words/everyday.json" with { type: "json" }
import CARDS from "./words/word-cards.json" with { type: "json" }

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
  var counts = {}, pairs = {}, tset = {}, titleSet = {};
  sentences.forEach(function(s){
    var seen = {}, prev = "";
    String(s).split(/\s+/).forEach(function(r){
      var w = stem(normalize(r));
      if (w.length > 2 && !seen[w]){ seen[w] = 1; counts[w] = (counts[w] || 0) + 1; }
      // two words said together again and again are one term: "physical change", "heart rate"
      if (prev && w && !seen[prev + " " + w]){ seen[prev + " " + w] = 1; pairs[prev + " " + w] = (pairs[prev + " " + w] || 0) + 1; }
      prev = w;
    });
  });
  terms.forEach(function(t){ String(t).split(/\s+/).forEach(function(r){ var w = stem(normalize(r)); if (w.length > 2 && !COMMON[w]) tset[w] = 1; }); });
  String(title || "").split(/\s+/).forEach(function(r){ var w = stem(normalize(r)); if (w.length > 2 && !COMMON[w]) titleSet[w] = 1; });
  return { counts: counts, pairs: pairs, terms: tset, title: titleSet, n: sentences.length };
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

/** three to six things named one after the other, with no verb: "Militarism, alliances, imperialism and nationalism" */
function isList(words){
  var k = words.filter(function(tk){ return tk.k; });
  return k.length >= 3 && k.length <= 6 && words.length <= k.length + 3 && !words.some(function(tk){ return isVerb(normalize(tk.t)); }) &&
    words.every(function(tk){ return tk.k || /^(and|or|the|a|an)$/i.test(normalize(tk.t)); });
}

/** A list of three things or more inside a sentence, with "and" or "or" before the last ("the secondary colors are orange
 * green and purple", "historians use an acronym: militarism alliances imperialism and nationalism"): the word numbers of
 * its things. key(i): is word i a thing that could be on the list (not a small word, not a verb). */
function listItems(ws, key){
  var out = [];
  for (var j = 2; j < ws.length - 1; j++){
    if (!/^(and|or)$/.test(ws[j]) || !key(j + 1)) continue;
    var a = j;
    while (a > 0 && key(a - 1)) a--;
    if (j - a < 2) continue;
    for (var k = a; k < j; k++) out.push(k);
    out.push(j + 1);
  }
  return out;
}

/** Names of more than one word in a sentence, by word number: capitalised words side by side, with "of", "on", "the" or
 * "and" between them ("Declaration of Independence"). The first word of a sentence counts only if the next is a name too.
 * Returns { word number: run number }. */
function nameRuns(raw){
  var out = {}, run = 0;
  function cap(k){ var t = String(raw[k] || "").replace(/^[^A-Za-z]+/, ""); return /^[A-Z][a-z]/.test(t) && !/^I('|$)/.test(t); }
  // a capital that only starts the sentence: "The March on Washington", "In Babylon"
  function opener(k){ return k === 0 && /^(the|a|an|in|on|at|this|that|these|those|it|we|they|he|she|his|her|our|my|your|their|its|there|then|when|after|before|if|so|but|and|or|for|from|with|of|during|by)$/i.test(String(raw[k]).replace(/[^A-Za-z]/g, "")); }
  for (var k = 0; k < raw.length; k++){
    if (!cap(k) || opener(k)) continue;
    var j = k, caps = [k];
    while (j + 1 < raw.length){
      if (cap(j + 1)){ j++; caps.push(j); continue; }
      if (/^(of|on|the|and)$/i.test(raw[j + 1]) && cap(j + 2)){ j += 2; caps.push(j - 1, j); continue; }
      break;
    }
    if (caps.filter(cap).length >= 2){ run++; for (var q = k; q <= j; q++) out[q] = run; }
    k = j;
  }
  return out;
}

/** Marks a card's key words (tk.b), in place: its big word, if it has one, and then up to two words of the rest (three on a
 * long card), each everywhere it appears ("NEGATIVE times NEGATIVE"). The best word always counts; others only if they look
 * key in their own right. A word next to one of them that also scores well joins it, so a phrase ("positive ions") stays
 * whole. */
function keyMarks(kp, lesson){
  (kp.main || []).forEach(function(tk){ tk.b = true; });
  var words = kp.words, cand = words.filter(function(tk){ return tk.k; });
  // a card with no word of its own ("How do you know?") keeps them all, as before; so does a list of terms with no verb
  // ("Militarism, alliances, imperialism and nationalism")
  if (kp.allKey || cand.length <= 1 || isList(words)){ words.forEach(function(tk){ tk.b = !!tk.k; }); return; }
  var budget = kp.main ? 2 : words.length >= 9 ? 3 : 2;
  // a name of more than one word ("Rosa Parks", "the Great Depression", "March on Washington") is one key word: likely key,
  // and bold as a whole
  var unit = nameRuns(kp.raw);
  var scored = cand.map(function(tk){ return { tk: tk, s: score(tk, kp, lesson) + (unit[tk.at] != null ? 2 : 0), st: unit[tk.at] != null ? "name" + unit[tk.at] : stem(normalize(tk.t)) }; });
  var best = {};
  scored.forEach(function(x){ if (!(x.st in best) || x.s > best[x.st].s) best[x.st] = x; });
  var ranked = Object.keys(best).map(function(st){ return best[st]; }).sort(function(a, b){ return b.s - a.s || a.tk.at - b.tk.at; });
  var picked = 0, chosen = {};
  ranked.forEach(function(x, i){
    if (picked >= budget || (i > 0 && x.s < 1)) return;
    chosen[x.st] = 1; picked++;
  });
  scored.forEach(function(x){ if (chosen[x.st]) x.tk.b = true; });
  // so is when it happened ("In the EARLY 1900S, the big powers…")
  timePhrases(kp.raw).forEach(function(t){ words.forEach(function(tk){ if (tk.at >= t.a && tk.at < t.b && tk.k && TAGGED[t.kind]) tk.b = true; }); });
  // a list in the sentence is all key ("the secondary colors are ORANGE GREEN and PURPLE")
  var lw = words.map(function(tk){ return normalize(tk.t); });
  listItems(lw, function(i){ return words[i].k && !isVerb(lw[i]); }).forEach(function(i){ words[i].b = true; });
  words.forEach(function(tk){ if (unit[tk.at] != null && chosen["name" + unit[tk.at]]) tk.b = true; });
  // a word the lesson keeps saying just before a marked one joins it ("a NEW SUBSTANCE", "the HEART RATE")
  for (var j = 1; j < scored.length; j++){
    var y = scored[j - 1], z = scored[j];
    if (z.tk.b && !y.tk.b && y.tk.at === z.tk.at - 1 && together(lesson, y.tk.t, z.tk.t)) y.tk.b = true;
  }
  // keep a phrase whole: the word right after a marked one joins it, if it isn't an everyday word ("positive ions",
  // "MLA format")
  for (var i = 1; i < scored.length && picked < budget + 1; i++){
    var x = scored[i], before = scored[i - 1];
    if (x.tk.b || !before.tk.b || before.tk.at !== x.tk.at - 1) continue;
    if ((x.s < 0 || everyday(normalize(x.tk.t))) && !together(lesson, before.tk.t, x.tk.t)) continue;
    x.tk.b = true; picked++;
  }
}
var STOP = {};
CARDS.stop.concat(CARDS.light).forEach(function(w){ STOP[w] = 1; });
/** A picture's caption, with the lesson's key word in it that the pictures don't show: "That's a PHYSICAL CHANGE when ice
 * melts into water" shows ice and water, and the term the lesson is about is in the words. Only a word the lesson defines,
 * keeps coming back to, or that looks like a term counts, with the word after it if it belongs to it. Returns the words to
 * show in bold, lower case (normalize). */
function captionKeys(sc, lesson){
  if (!sc || !sc.show || sc.words || sc.diagram || !sc.caption || !lesson) return [];
  var raw = String(sc.caption).replace(/…$/, "").split(/\s+/), shown = {};
  allItems(sc).forEach(function(x){ String(x.label).split(/[\s&]+/).forEach(function(w){ if (w) shown[stem(normalize(w))] = 1; }); });
  var kp = { raw: raw, kind: "idea" }, best = null;
  var toks = raw.map(function(t, i){
    var w = normalize(t);
    var ok = w.length > 2 && !STOP[w] && !everyday(w) && !shown[stem(w)];
    // the picture bonus is for things shown; here only what the lesson says about the word counts
    var s = ok ? score({ t: t, at: i }, kp, lesson) - (!looseWord(w) && conceptFor(w, null) ? 1.5 : 0) : -9;
    return { w: w, s: s, at: i };
  });
  toks.forEach(function(x){ if (x.s >= 4.5 && (!best || x.s > best.s)) best = x; });
  // a list in the caption that the pictures don't show: all its things ("historians use an acronym M A I N: MILITARISM
  // alliances IMPERIALISM and NATIONALISM")
  var ws = toks.map(function(x){ return x.w; });
  var listed = listItems(ws, function(i){ return ws[i].length > 2 && !STOP[ws[i]] && !isVerb(ws[i]); }).filter(function(i){ return !shown[stem(ws[i])]; }).map(function(i){ return ws[i]; });
  if (!best) return listed.length >= 2 ? listed : [];
  var out = [best.w], nx = toks[best.at + 1], pv = toks[best.at - 1];
  if (nx && !STOP[nx.w] && (nx.s >= 0 && !everyday(nx.w) || together(lesson, best.w, nx.w))) out.push(nx.w);
  // …or the word before it, when the lesson keeps saying them together ("a NEW SUBSTANCE")
  if (pv && !STOP[pv.w] && together(lesson, pv.w, best.w)) out.unshift(pv.w);
  if (listed.length >= 2) listed.forEach(function(w){ if (out.indexOf(w) < 0) out.push(w); });
  return out;
}
// the times that say when something happened ("65 million years ago", "1770", "during the ice age"), which a time tag shows
var TAGGED = { ago: 1, year: 1, date: 1, span: 1, era: 1 };
/** the time a scene's sentence says things happened, as its tag shows it ("65 million years ago", "1770"), or "" */
function sceneWhen(raw){
  var t = timePhrases(raw).filter(function(x){ return TAGGED[x.kind]; })[0];
  return t ? t.short : "";
}
/** the words of the times in a caption, to show in bold ("**65 million years ago**", "in **1770**"): lower case, digits kept
 * (boldWord) */
function timeBold(text){
  var raw = String(text || "").split(/\s+/).filter(Boolean), out = [];
  timePhrases(raw).forEach(function(t){
    if (!TAGGED[t.kind]) return;
    raw.slice(t.a, t.b).forEach(function(w){ var x = boldWord(w); if (x && !/^(in|on|the|during|around|about|by|after|before|of|a|an|since|until|from|to|and|between|throughout)$/.test(x) && out.indexOf(x) < 0) out.push(x); });
  });
  return out;
}
/** a word as a caption's bold list holds it: normalize, or for a number, its digits ("1770", "1930s") */
function boldWord(w){ return /\d/.test(w) ? String(w).toLowerCase().replace(/[^a-z0-9]/g, "") : normalize(w); }
/** said side by side more than twice in the lesson: one term ("physical change") */
function together(lesson, a, b){ return !!lesson && !!lesson.pairs && (lesson.pairs[stem(normalize(a)) + " " + stem(normalize(b))] || 0) >= 3; }
export { boldWord, captionKeys, everyday, keyMarks, makeContext, nameRuns, sceneWhen, stem as keyStem, timeBold };
