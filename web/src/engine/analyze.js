// Reading a sentence into a scene: splitting live talk into ideas, finding things and actions, captions, and Claude's plans.
import { DIAGRAMS, diagramScene } from "./diagrams/registry.js"
import { I } from "./drawings.js"
import { allItems, autoSetting, cap, conceptFor, trimPunct, extraConcept, forms, labelOf, normalize, uniq } from "./lookup.js"
import { isName, spokenNames } from "./names.js"
import { phraseAt } from "./phrases.js"
import { CHAINABLE, RELATION, RELATIONS, REVERSE_NEXT } from "./relations.js"
import { COMPUTER_CUES, CUE, FRACTION_TALK, MATH_ONLY, contextual, hasCue, hasMathCue, senseOf, usedAsVerb } from "./senses.js"
import { SETTINGS, SYM_MINOR, WEAK } from "./vocabulary.js"
import { nameRuns, sceneWhen, timeBold } from "./keywords.js"
import { chooseLink, markEndings } from "./links.js"
import { clauseStarts, incomplete, isVerb, splitSpoken } from "./speech.js"
import { keyPoint, tidySentence } from "./word-cards.js"
import SPEECH from "./words/speech.json" with { type: "json" }
import { toSet } from "./sets.js"

// The caption is what was said: the sentence itself up to 16 words (as in the tuned lessons), without "okay so" or "please".
// A longer one keeps the clauses that hold its pictures ("…the laws that affected them" with a picture of laws keeps its
// words, since "Laws" alone says little), never words put together that weren't said.
function ruleCaption(sc, raw){
  var t = tidySentence(raw), tn = t ? t.split(" ").length : 0;
  if (t && tn <= 16) return t;
  // a little longer, and the part that fits would leave some of the scene out: the whole sentence still reads well
  var c = shortCaption(sc, raw);
  // (up to 30 words rather than cut it short, or to a piece that isn't a whole thought: "From escaping to the West")
  var part = /…$/.test(c) || !!incomplete(c.split(" "));
  return t && (tn <= 20 && (c.split(" ").length <= 3 || !coversAll(sc, raw, c)) || tn <= 30 && part) ? t : c;
}
function coversAll(sc, raw, c){
  var words = " " + c.toLowerCase() + " ";
  return allItems(sc).every(function(x){ return words.indexOf(" " + String(raw[x.at] || "").toLowerCase().replace(/[.,;:!?]+$/, "") + " ") >= 0; });
}
/** the caption under a scene, always the words that were said: the whole sentence when it's short (11 words or fewer),
 * otherwise the part of it, at most 16 words and a whole thought, that holds the most of what the scene shows */
function shortCaption(sc, raw){
  var n = raw.length;
  if (n <= 11) return cap(trimPunct(raw.join(" ")));
  var ats = allItems(sc).map(function(x){ return x.at; });
  if (sc.relation && sc.relation !== "and") ats.push(sc.verbAt);
  if (sc.then) ats.push(sc.then.verbAt);
  ats = ats.filter(function(a){ return a != null && a >= 0; });
  // the run of whole clauses, at most 16 words, that holds the most of the scene (the earliest if two hold as many)
  var cs = clauseStarts(raw).concat(n), best = null;
  for (var a = 0; a < cs.length - 1; a++) for (var b = a + 1; b < cs.length; b++){
    var lo = cs[a], hi = cs[b];
    if (hi - lo > 16) break;
    // a caption is a whole thought: not "Now when you mix two primary colors together" without what you get
    if (incomplete(raw.slice(lo, hi))) continue;
    var got = ats.filter(function(x){ return x >= lo && x < hi; }).length;
    if (got && (!best || got > best.got || got === best.got && hi - lo < best.hi - best.lo && best.lo === lo)) best = { lo: lo, hi: hi, got: got };
  }
  if (best) return cap(trimLink(raw.slice(best.lo, best.hi)));
  // one clause longer than that: 16 words of it, from as early as still holds the scene's last thing
  var firstAt = ats.length ? Math.min.apply(null, ats) : 0, lastAt = ats.length ? Math.max.apply(null, ats) : 0, st = -1;
  cs.forEach(function(k){ if (st < 0 && k <= firstAt && lastAt - k < 16) st = k; });
  // otherwise from the start of the clause the first thing is in, if it's near; or from the first thing, with the small
  // words that lead into it ("for homework", "the trade chart")
  if (st < 0) cs.forEach(function(k){ if (st < 0 && k <= firstAt && firstAt - k <= 10) st = k; });
  if (st < 0){ st = firstAt; while (st > 0 && firstAt - st < 3 && /^(the|a|an|for|of|in|on|at|to|with|from|by|your|my|our|their|his|her|its|this|these|those)$/i.test(raw[st - 1])) st--; }
  var end = Math.min(n, st + 16);
  return cap(trimLink(raw.slice(st, end))) + (end < n ? "…" : "");
}
// "and the water…", "so they…": a caption doesn't start with the word that joined it to what came before
function trimLink(ws){
  var k = 0, e = ws.length;
  while (k < e - 2 && /^(and|but|so|then|which|that|or)$/i.test(trimPunct(ws[k]))) k++;
  while (e > k + 2 && /^(and|but|so|or|because)$/i.test(trimPunct(ws[e - 1]))) e--;
  return trimPunct(ws.slice(k, e).join(" "));
}
var PRONOUN = toSet(SPEECH.pronouns);
// "Do not jump in", "It was not a railroad", "Never run": a picture of the action would say the opposite, so a negated sentence
// gets no picture and its key words go up on a word card instead. "Not only … but also" and "not just" are plain claims, and a
// "not" in a side clause ("wash your hands so germs don't spread", "… while anaerobic respiration does not") leaves the main
// idea standing, so those keep their pictures.
var NOT_WORD = /^(not|never|cannot)$|n[\u2019']t$/i;
var SIDE_CLAUSE = { so: 1, while: 1, whereas: 1, although: 1, though: 1, because: 1, than: 1, unless: 1 };
function negated(text){
  var ws = String(text).toLowerCase().split(/\s+/).map(function(w){ return w.replace(/^[^a-z]+|[^a-z\u2019']+$/g, ""); });
  for (var i = 0; i < ws.length; i++){
    if (SIDE_CLAUSE[ws[i]]) return false;
    if (NOT_WORD.test(ws[i])) return !(ws[i] === "not" && (ws[i + 1] === "only" || ws[i + 1] === "just"));
  }
  return false;
}
// "stone blocks", "building blocks with ramps", "the blocks were heavy": a thing, not the action of blocking
var BLOCK_NOUN_NEXT = { with: 1, and: 1, or: 1, to: 1, for: 1, of: 1, in: 1, on: 1, from: 1, into: 1, at: 1, by: 1, that: 1, which: 1 };
var BLOCK_NOUN_BEFORE = toSet(["the", "these", "those", "some", "many", "my", "your", "his", "her", "our", "their", "its", "two", "three",
  "stone", "wooden", "toy", "building", "big", "huge", "heavy", "giant", "concrete", "ice", "limestone", "granite"]);
function blocksIsNoun(norm, i){
  if (norm[i] !== "blocks") return false;
  return i === norm.length - 1 || !!BLOCK_NOUN_NEXT[norm[i + 1]] || !!BLOCK_NOUN_BEFORE[norm[i - 1] || ""];
}
// Speech recognisers write numbers as digits: "50%" is "fifty percent"
function normTok(t){ return /\d%/.test(t) ? "percent" : /^0[.,;:!?]*$/.test(t) ? "zero" : normalize(t); }
// "In fall, the leaves change color", "this fall": the season, not falling
var SEASON_BEFORE = { in: 1, this: 1, last: 1, next: 1, every: 1, during: 1, early: 1, late: 1 };
function isSeasonFall(raw, norm, i){
  var pv = norm[i - 1] || "";
  if (SEASON_BEFORE[pv] || (pv === "the" && SEASON_BEFORE[norm[i - 2] || ""])) return true;
  return /,$/.test(raw[i]) && (i === 0 || SEASON_BEFORE[pv]);
}
// Words that tell rather than act ("the law says", "they told myths", "asked big questions"): no link between the pictures
var SPEECH_VERB = toSet(["says", "said", "say", "tells", "told", "tell", "explains", "explained", "describes", "described", "speaks", "spoke", "shouts"]);
var ASK_ABOUT = toSet(["question", "questions", "about", "if", "how", "what", "why", "who", "whether", "where", "when"]);
// "it's your turn", "take turns": a turn in a game, not turning into something
var TURN_BEFORE = toSet(["your", "my", "his", "her", "our", "their", "whose", "its", "take", "takes", "took", "taking", "next"]);
var HELPER = toSet(["helps", "help", "helped", "lets", "let", "allows", "allow", "allowed"]);
// a second thing after one of these is an aside: "helps citizens learn the facts before they vote", "sailed across the
// ocean to find…", "a lever lifts it using less force"
var ASIDE = toSet(["for", "during", "before", "after", "so", "because", "when", "while", "until", "using", "without"]);
var DET = toSet(["the", "a", "an", "every", "each", "your", "my", "our", "their", "his", "her", "its", "this", "that", "these", "those", "all", "some"]);
function trimAside(list, norm){
  if (list.length < 2) return list;
  for (var q = list[0].at + 1; q < list[1].at; q++) if (ASIDE[norm[q]] || (norm[q] === "to" && !DET[norm[q + 1]])) return list.slice(0, 1);
  return list;
}
// an opening phrase that only sets the scene: "Using the sun's energy,", "Over many eruptions,", "Deep underground,"; where
// it ends. ("In a parallel circuit," and "Inside each cell," are not: there the opening is what the sentence is about.)
var FRONT = toSet(["using", "with", "without", "by", "over", "under", "deep", "through", "throughout", "across", "around", "long"]);
// …except a time that is part of the picture: "In fall, the leaves change color", "At night, owls hunt" (and "During the war,",
// "After the flood," don't count as openings at all)
var WHEN = toSet(["fall", "autumn", "winter", "summer", "spring", "night", "morning", "evening", "dark", "rain", "storm"]);
function frontPhraseEnd(raw, norm){
  if (!FRONT[norm[0]]) return -1;
  for (var k = 0; k < Math.min(raw.length - 1, 7); k++){
    if (WHEN[norm[k]]) return -1;
    if (/,$/.test(raw[k])) return k;
  }
  return -1;
}
// the things of the last few scenes that came up most, in the order they first came up, to complete a cycle
function roundTheCycle(subs, recent){
  var count = {}, first = {}, item = {}, k = 0;
  recent.forEach(function(sc){ allItems(sc).forEach(function(x){ if (!(x.key in first)) first[x.key] = k++; count[x.key] = (count[x.key] || 0) + 1; item[x.key] = x; }); });
  var have = {}; subs.forEach(function(x){ have[x.key] = 1; });
  var more = Object.keys(count).filter(function(key){ return !have[key] && count[key] >= 2; }).sort(function(a, b){ return count[b] - count[a] || first[a] - first[b]; });
  var out = subs.slice(), at = subs.length ? subs[subs.length - 1].at : 0;
  while (out.length < 3 && more.length){ var x = item[more.shift()]; out.push({ icon: x.icon, emoji: x.emoji, sym: x.sym, key: x.key, label: x.label, at: at }); }
  if (out.length < 3) return subs;
  return out.sort(function(a, b){ return (a.key in first ? first[a.key] : 99) - (b.key in first ? first[b.key] : 99); });
}
function notALink(w, i, norm){
  var pv = norm[i - 1] || "", nx = norm[i + 1] || "";
  if (SPEECH_VERB[w]) return true;
  // "something really cool", "stays cool in a burrow": how it is, not something cooling something
  if (w === "cool" && /^(really|so|very|pretty|super|is|are|was|that's|it's|stay|stays|keep|keeps|kind|how|or|and|warm)$/.test(pv)) return true;
  if (/^ask(s|ed|ing)?$/.test(w) && (ASK_ABOUT[nx] || ASK_ABOUT[norm[i + 2] || ""])) return true;
  if (/^turns?$/.test(w) && TURN_BEFORE[pv]) return true;
  // "factories stopped making cars": they stopped doing something, nothing was stopped
  if (/^stop(s|ped|ping)?$/.test(w) && /ing$/.test(nx)) return true;
  return false;
}
// "A life cycle is all the changes…", "Scarcity means…", "…is called magma": a definition. "Some materials are transparent,
// like glass" describes them, so its picture stays.
function definesTerm(kp, norm){
  var a = kp.main[0].at, b = kp.main[kp.main.length - 1].at + 1;
  if (a > 0 && norm[a - 1] === "called") return true;
  if (/^(means|mean|refers|stands)$/.test(norm[b] || "")) return true;
  return /^(is|are)$/.test(norm[b] || "") && /^(a|an|the|all|one|what|when|where|how|any|anything|something|someone|every|each|made|called|basically)$/.test(norm[b + 1] || "");
}
function emptyScene(){ return { show: false, relation: null, verb: "", verbAt: 0, subjects: [], objects: [], then: null, setting: "plain", caption: "" }; }

// Rule-based reading of one sentence: find the things, then the action between them. In order:
//   1. a topic with a diagram of its own shows that diagram; a negated sentence gets no picture
//   2. each word is an action ("heats", "turns into"), a thing with a picture, or neither (a name, a verb, a word heard unsure)
//   3. what only sets the scene is left out, and minor pictures give way when there are more things than fit
//   4. "into", "from … to" and "helps you …" decide what the action goes from and to
//   5. the scene: a cycle, up to two linked steps, or the things side by side; then its backdrop and caption
// extra: the teacher's own word pictures. context (live talk): the words said around it, the last subject, recent scenes,
// and words the recogniser wasn't sure of.
function analyze(text, extra, context){
  var raw = String(text).split(/\s+/).filter(Boolean);
  var norm = raw.map(normTok), n = raw.length, i;
  // 1.
  var dsc = diagramScene(text);
  if (dsc) return dsc;
  if (negated(text)) return emptyScene();
  var cues = norm.concat(context && context.words || [], context && context.next || []), names = spokenNames(raw, norm);
  // words the speech recogniser wasn't sure of ("Peace visit flowers"): no picture is better than a wrong one
  var doubt = toSet(context && context.doubt || []);
  // 2. concepts: the things with pictures; rels: the actions between them
  var concepts = [], rels = [];
  for (i = 0; i < n; i++){
    var w = norm[i];
    if (w === "into" || doubt[w]) continue;
    // "fossils made of stone", "a comet is made from ice": what it is made of, not a second change
    if (/^(make|makes|made)$/.test(w) && (norm[i + 1] === "of" || norm[i + 1] === "from")){
      rels.push({ i: i, type: "contains", upText: " " + norm[i + 1] });
      i += 1;
      continue;
    }
    // before the phrases, which would read "make up" as cosmetics
    // "was made up of city-states" (the whole holds its parts); "cells make up tissues" (the other way round)
    if (/^(make|makes|made|making)$/.test(w) && norm[i + 1] === "up" && !/^(on|wear|wears|wearing|wore|her|his|some|of|the)$/.test(norm[i - 1] || "")){
      var of = norm[i + 2] === "of";
      rels.push({ i: i, type: "contains", swap: !of, objStart: i + (of ? 3 : 2), upText: of ? " up of" : " up" });
      i += of ? 2 : 1;
      continue;
    }
    // a phrase that means one thing ("american football", "cell phone") is one picture, or none
    var ph = phraseAt(norm, i);
    if (ph){
      if (ph.c && !norm.slice(i, i + ph.len).some(function(x){ return doubt[x]; })) concepts.push({ i: i, icon: ph.c.icon, emoji: ph.c.emoji, sym: ph.c.sym, key: ph.c.key, label: raw.slice(i, i + ph.len).map(labelOf).join(" "), weak: false });
      i += ph.len - 1;
      continue;
    }
    if (w === "fall" && isSeasonFall(raw, norm, i)){ concepts.push({ i: i, emoji: "🍁", key: "m:🍁", label: "fall", weak: false }); continue; }
    if (RELATION[w] && notALink(w, i, norm)) continue;
    if (RELATION[w] && !blocksIsNoun(norm, i)){ rels.push({ i: i, type: RELATION[w] }); continue; }
    if (names[i] || isName(raw, norm, i)) continue;
    var own = extraConcept(w, extra) !== undefined;
    // a word used as a verb ("you can switch the numbers") gets no picture, even one of the teacher's word pictures
    if (usedAsVerb(w, i, norm)) continue;
    // "blocks" is listed as an action ("the goalie blocks the ball"), so the thing is looked up as "block"
    var c = conceptFor(w === "blocks" ? "block" : w, extra), cx = own ? undefined : contextual(w, i, raw, cues);
    if (cx === undefined && !own) cx = senseOf(w, i, norm, cues);
    if (cx !== undefined) c = cx;
    if (c && (c.emoji === "🐭" || c.icon === "mouse") && hasCue(cues, COMPUTER_CUES)) c = { emoji: "🖱️", key: "m:🖱️" };
    if (c && MATH_ONLY[c.icon] && (!hasMathCue(cues) || (hasCue(cues, CUE.sport) && !hasCue(norm, FRACTION_TALK)))) c = null;
    if (c) concepts.push({ i: i, icon: c.icon, emoji: c.emoji, sym: c.sym, key: c.key, label: labelOf(raw[i]), weak: !!WEAK[w] && extraConcept(w, extra) === undefined,
      minor: !!c.sym && !!SYM_MINOR[c.sym], extraSym: !!c.sym });
  }
  // a thing with its name after it ("a young scientist named Charles Darwin", "a ship called the Beagle"): the picture is
  // labelled with the name, which says more than "scientist"
  var named = {};
  concepts.forEach(function(c){
    if (!/^(named|called)$/.test(norm[c.i + 1] || "")) return;
    var k = c.i + 2;
    if (norm[k] === "the" && /^[A-Z]/.test(raw[k + 1] || "")) k++;
    var run = [];
    while (k < n && run.length < 4 && /^[A-Z][a-z]/.test(String(raw[k]).replace(/^[^A-Za-z]+/, ""))){ run.push(trimPunct(raw[k])); named[k] = 1; k++; }
    if (run.length) c.label = run.join(" ");
  });
  // 3. "In a democracy, citizens choose…", "Using the sun's energy, the leaf…", "Inside the chrysalis, the caterpillar…": an
  // opening phrase sets the scene; the sentence is about what follows it
  var front = frontPhraseEnd(raw, norm);
  if (front >= 0 && concepts.some(function(c){ return c.i > front; })){
    concepts = concepts.filter(function(c){ return c.i > front; });
    rels = rels.filter(function(r){ return r.i > front; });
  }
  // An action or a state ("pour", "dig", "hungry") is pictured only when the sentence has little else to show
  var mainN = concepts.filter(function(c){ return !c.minor && !c.weak; }).length;
  if (mainN >= 2) concepts = concepts.filter(function(c){ return !c.minor; });
  // only an action to show, in a sentence that defines or names something ("A hypothesis is an educated guess"): the word card
  // with the key word says more than a picture of guessing
  if (concepts.length && concepts.every(function(c){ return c.minor; })){ var kp0 = keyPoint(text); if (kp0 && kp0.main) return emptyScene(); }
  // a list of terms, most with no picture ("militarism, alliances, imperialism and nationalism"): the card shows them all
  var listWords = norm.filter(function(w){ return w && !/^(and|or|the|a|an)$/.test(w); });
  if (listWords.length >= 3 && listWords.length <= 6 && norm.length <= listWords.length + 3 && !norm.some(function(w){ return isVerb(w); }) && concepts.length * 2 < listWords.length) return emptyScene();
  // live: a sentence about a name with no picture of its own ("Americans elected Franklin Roosevelt as president", "the crash
  // set off the Great Depression") is about that name: its card shows the name in bold, with the pictures beside it
  if (context && concepts.length <= 2){
    var runs = nameRuns(raw);
    if (Object.keys(runs).some(function(k){ return !named[k] && !concepts.some(function(c){ return c.i === +k; }); }) && !concepts.some(function(c){ return runs[c.i] != null; })) return emptyScene();
  }
  // a definition whose term has no picture of its own ("A life cycle is all the changes an animal goes through"): its word
  // card says more than a picture of something in the meaning
  if (concepts.length){
    var kp1 = keyPoint(text);
    if (kp1 && kp1.kind === "means" && kp1.main && kp1.main.length && definesTerm(kp1, norm) && !concepts.some(function(c){ return kp1.main.some(function(tk){ return tk.at === c.i; }); })) return emptyScene();
  }
  // more than three things: the symbols added for words the drawings and emoji don't cover give way first
  var keys = {};
  concepts.forEach(function(c){ keys[c.key] = 1; });
  if (Object.keys(keys).length > 3){
    var nonSym = concepts.filter(function(c){ return !c.extraSym; });
    var nk = {}; nonSym.forEach(function(c){ nk[c.key] = 1; });
    var room = 3 - Object.keys(nk).length;
    if (Object.keys(nk).length >= 2) concepts = concepts.filter(function(c){
      if (!c.extraSym || nk[c.key]) return true;
      if (room > 0){ room--; nk[c.key] = 1; return true; }
      return false;
    });
  }
  // 4. "turns into", "goes into": what follows "into" is what the action makes or reaches
  for (i = 0; i < n; i++){
    if (norm[i] !== "into") continue;
    var pb = null;
    rels.forEach(function(r){ if (r.type === "becomes" && r.i < i && i - r.i <= 5) pb = r; });
    if (pb){ pb.objStart = i + 1; pb.into = true; }
    else if (!rels.some(function(r){ return r.i < i && i - r.i <= 3; })) rels.push({ i: i, type: "leads", bare: true });
  }
  rels.sort(function(a, b){ return a.i - b.i; });
  // "families moved from farms to crowded cities", "light travels from the sun to Earth": an arrow from one to the other
  for (i = 0; i < n; i++){
    if (norm[i] !== "from") continue;
    for (var to = i + 2; to <= Math.min(n - 2, i + 6); to++){
      if (norm[to] !== "to") continue;
      var src = concepts.some(function(c){ return c.i > i && c.i < to; }), dst = concepts.some(function(c){ return c.i > to && c.i <= to + 4; });
      if (src && dst && !rels.some(function(r){ return r.i > i && r.i < to; })){
        var mover = i > 0 && RELATION[norm[i - 1]] ? norm[i - 1] : i > 0 && /ed$|s$/.test(norm[i - 1]) && !concepts.some(function(c){ return c.i === i - 1; }) ? norm[i - 1] : "";
        rels = rels.filter(function(r){ return r.i !== i - 1; });
        rels.push({ i: to, type: "leads", subjFrom: i, text: mover ? mover + " to" : "to" });
        rels.sort(function(a, b){ return a.i - b.i; });
      }
      break;
    }
  }
  // "a lever helps you lift…", "lets you see…": the action is the lifting, done by what came first. ("Uses X to…" keeps
  // its X: "muscles use oxygen to make energy")
  for (var h = 0; h < rels.length - 1; h++){
    var hw = norm[rels[h].i], gap = rels[h + 1].i - rels[h].i;
    if (HELPER[hw] && gap <= 3){ rels[h + 1].subjEnd = rels[h].i; rels[h + 1].subjFrom = -1; rels.splice(h, 1); h--; }
  }

  // 5.
  // live: "…and the whole cycle starts again" brings back the cycle's diagram, if the talk showed one
  var dg = context && context.diagram;
  if (rels.some(function(r){ return r.type === "cycle" && /^(cycle|cycles|repeat|repeats|repeated)$/.test(norm[r.i]); }) && dg && dg.diagram && DIAGRAMS[dg.diagram] && /cycle/i.test(DIAGRAMS[dg.diagram].title) && concepts.length < 3){
    var again = diagramScene(text, dg.diagram);
    if (again){ again.caption = ruleCaption(again, raw); return again; }
  }
  var scene = emptyScene();
  // nothing but generic words ("let's read the story"): a word card, which shows their pictures with the words
  if (!concepts.some(function(c){ return !c.weak; })) return scene;
  scene.show = true;
  function verbText(r){ return r.text ? r.text : r.bare ? "into" : labelOf(raw[r.i]).toLowerCase() + (r.into ? " into" : "") + (r.upText || ""); }
  var all = uniq(concepts);

  if (rels.length && rels[0].type === "cycle"){
    scene.relation = "cycle";
    scene.verb = labelOf(raw[rels[0].i]).toLowerCase();
    scene.verbAt = rels[0].i;
    scene.subjects = all.slice(0, 3);
    // live: "…and the cycle repeats" goes round what the talk has been about (egg, caterpillar, butterfly); "Uranus spins on
    // its side" doesn't
    if (scene.subjects.length < 3 && context && context.recent && /^(cycle|cycles|repeat|repeats|repeated)$/.test(norm[rels[0].i])) scene.subjects = roundTheCycle(scene.subjects, context.recent);
  } else {
    var steps = [], loose = null, prevI = -1;
    for (var j = 0; j < rels.length && steps.length < 2; j++){
      var r = rels[j], nextI = j + 1 < rels.length ? rels[j + 1].i : n;
      var objStart = r.objStart || r.i + 1;
      var subjWin = concepts.filter(function(c){ return c.i > (r.subjFrom != null ? r.subjFrom : prevI) && c.i < (r.subjEnd != null ? r.subjEnd : r.i); });
      var objWin = concepts.filter(function(c){ return c.i >= objStart && c.i < nextI; });
      var subs, objs;
      if (norm[r.i] === "inside" || norm[r.i] === "within"){
        var after = uniq(concepts.filter(function(c){ return c.i > r.i; }));
        subs = after.slice(0, 1); objs = after.slice(1, 3);
      } else if (steps.length){
        if (!CHAINABLE[r.type]) break;
        subs = steps[steps.length - 1].objects;
        objs = uniq(objWin).slice(0, 2);
      } else {
        subs = uniq(subjWin).slice(-2);
        // "the leaf turns water and carbon dioxide into sugar", "the turbine turns wind into electricity": what is turned is
        // between the action and "into", next to what does the turning
        if (r.into && r.type === "becomes"){
          var mid = uniq(concepts.filter(function(c){ return c.i > r.i && c.i < objStart - 1; }));
          if (mid.length) subs = subs.slice(-1).concat(mid).slice(0, 3);
        }
        objs = uniq(objWin).filter(function(o){ return !subs.some(function(x){ return x.key === o.key; }); }).slice(0, 2);
        // live talk: "...and then it makes a chrysalis" - "it" is the last thing talked about
        if (!subs.length && context && context.subject){
          for (var p = prevI + 1; p < r.i; p++) if (PRONOUN[norm[p]]){
            var cs = context.subject;
            subs = [{ icon: cs.icon, emoji: cs.emoji, sym: cs.sym, key: cs.key, label: cs.label, at: p }];
            break;
          }
        }
        if (REVERSE_NEXT[norm[r.i + 1]] || r.swap){ var t = subs; subs = objs; objs = t; }
      }
      objs = trimAside(objs.filter(function(o){ return !subs.some(function(s){ return s.key === o.key; }); }), norm);
      prevI = r.i;
      if (subs.length && objs.length) steps.push({ type: r.type, verb: verbText(r), verbAt: r.i, subjects: subs, objects: objs });
      else if (!steps.length && !loose) loose = r;
    }
    if (steps.length){
      var s0 = steps[0];
      scene.relation = s0.type; scene.verb = s0.verb; scene.verbAt = s0.verbAt;
      scene.subjects = s0.subjects; scene.objects = s0.objects;
      if (steps[1]){
        var used = {};
        s0.subjects.concat(s0.objects).forEach(function(x){ used[x.key] = 1; });
        var tObjs = steps[1].objects.filter(function(o){ return !used[o.key]; });
        if (tObjs.length) scene.then = { relation: steps[1].type, verb: steps[1].verb, verbAt: steps[1].verbAt, objects: tObjs };
      }
    } else if (loose && all.length >= 2 && all.some(function(c){ return c.at < loose.i; })){
      // nothing pictured before the action ("they told myths about … lightning"): a link from a later picture would read wrong
      var before = all.filter(function(c){ return c.at < loose.i; }), afterC = all.filter(function(c){ return c.at > loose.i; });
      var S = before.length ? before.slice(-2) : [all[0]];
      var O = (afterC.length ? afterC.slice(0, 2) : [all[all.length - 1]]).filter(function(o){ return !S.some(function(x){ return x.key === o.key; }); });
      if (O.length){
        if (REVERSE_NEXT[norm[loose.i + 1]]){ var tt = S; S = O; O = tt; }
        scene.relation = loose.type; scene.verb = verbText(loose); scene.verbAt = loose.i;
        scene.subjects = S; scene.objects = O;
      } else linkThem();
    } else linkThem();
  }
  // no known action links them: what was said between them does (links.js), or they stand side by side
  function linkThem(){
    var ln = chooseLink(all, raw, context);
    if (ln){ scene.relation = ln.relation; scene.verb = ln.verb; scene.verbAt = ln.verbAt; scene.subjects = ln.subjects; scene.objects = ln.objects; if (ln.then) scene.then = ln.then; return; }
    scene.subjects = all.slice(0, 3);
    scene.relation = all.length > 1 ? "list" : null;
    scene.verbAt = scene.subjects[0].at;
  }
  if (scene.relation !== "cycle") markEndings(allItems(scene), raw);
  scene.setting = autoSetting(allItems(scene));
  scene.caption = ruleCaption(scene, raw);
  whenOf(scene, raw);
  return scene;
}
// when it happened, for the time tag, and in bold in the caption ("Dinosaurs walked the earth **65 million years ago**")
function whenOf(scene, raw){
  var w = sceneWhen(raw);
  if (w) scene.when = w;
  var b = timeBold(scene.caption);
  if (b.length) scene.bold = b;
}

// Turn one item of Claude's plan into a scene, timed against the sentence's words.
function sceneFromAI(o, text, extra){
  if (!o || typeof o !== "object") return null;
  if (o.show === false) return emptyScene();
  if (typeof o.diagram === "string" && DIAGRAMS[o.diagram]){
    var ds = diagramScene(text, o.diagram);
    if (typeof o.caption === "string" && o.caption.trim()) ds.caption = o.caption.trim().slice(0, 80);
    return ds;
  }
  var raw = String(text).split(/\s+/).filter(Boolean), norm = raw.map(normalize), n = raw.length;
  var labels = (o.labels && typeof o.labels === "object") ? o.labels : {};
  var used = {};
  function findAt(item){
    var i;
    for (i = 0; i < n; i++){ var c = conceptFor(norm[i], extra); if (c && c.key === item.key) return i; }
    var labN = normalize((item.label.split(/\s+/)[0]) || "");
    if (labN.length >= 3){
      for (i = 0; i < n; i++){
        if (norm[i] === labN || forms(norm[i]).indexOf(labN) >= 0 || (labN.length >= 5 && norm[i].slice(0, 5) === labN.slice(0, 5))) return i;
      }
    }
    return n - 1;
  }
  function mk(k){
    if (typeof k !== "string") return null;
    var key = k.trim().toLowerCase(), item = null;
    if (I[key]) item = { icon: key, key: "i:" + key };
    else { var c = conceptFor(normalize(key), extra); if (c) item = { icon: c.icon, emoji: c.emoji, sym: c.sym, key: c.key }; }
    if (!item || used[item.key]) return null;
    used[item.key] = true;
    var lab = labels[k] != null ? labels[k] : labels[key];
    item.label = (typeof lab === "string" && lab.trim()) ? lab.trim().slice(0, 24) : key;
    item.at = findAt(item);
    return item;
  }
  function list(a, max){ return (Array.isArray(a) ? a : []).map(mk).filter(Boolean).slice(0, max); }
  function findVerb(verb, fallback){
    var vn = normalize(String(verb || "").split(/\s+/)[0] || "");
    if (vn.length >= 3) for (var i = 0; i < n; i++) if (norm[i] === vn || (vn.length >= 4 && norm[i].slice(0, 4) === vn.slice(0, 4))) return i;
    return fallback;
  }
  var rel = RELATIONS.indexOf(o.relation) >= 0 ? o.relation : null;
  var hasObj = Array.isArray(o.objects) && o.objects.length > 0;
  var subjects = list(o.subjects, (rel === "cycle" || rel === "and" || !hasObj) ? 3 : 2);
  var objects = rel === "cycle" ? [] : list(o.objects, 2);
  if (!subjects.length && objects.length){ subjects = objects; objects = []; }
  if (!subjects.length) return emptyScene();
  // (with no objects, the pictures stand side by side, joined as the plan said: "list", "then", "is", "word", "not", "combine")
  if (!objects.length && rel !== "cycle" && !/^(then|is|word|not|combine|does|list)$/.test(rel || "")) rel = subjects.length > 1 ? "list" : null;
  var minObj = objects.length ? Math.min.apply(null, objects.map(function(x){ return x.at; })) : n - 1;
  var maxSub = Math.max.apply(null, subjects.map(function(x){ return x.at; }));
  var scene = {
    show: true, relation: rel,
    verb: typeof o.verb === "string" ? o.verb.trim().slice(0, 22) : "",
    verbAt: 0, subjects: subjects, objects: objects, then: null, setting: "plain", caption: ""
  };
  scene.verbAt = findVerb(scene.verb, objects.length ? Math.max(0, Math.min(minObj, maxSub + 1)) : maxSub);
  if (o.then && typeof o.then === "object" && objects.length && CHAINABLE[rel]){
    var tObjs = list(o.then.objects, 2);
    if (tObjs.length){
      var tr = CHAINABLE[o.then.relation] ? o.then.relation : "leads";
      var tVerb = typeof o.then.verb === "string" ? o.then.verb.trim().slice(0, 22) : "";
      var minT = Math.min.apply(null, tObjs.map(function(x){ return x.at; }));
      scene.then = { relation: tr, verb: tVerb, verbAt: findVerb(tVerb, Math.max(0, minT - 1)), objects: tObjs };
    }
  }
  scene.setting = SETTINGS.indexOf(o.setting) >= 0 ? o.setting : autoSetting(allItems(scene));
  scene.caption = (typeof o.caption === "string" && o.caption.trim()) ? o.caption.trim().slice(0, 80) : ruleCaption(scene, raw);
  if (rel !== "cycle") markEndings(allItems(scene), raw);
  // (a short caption may leave the time out; the tag keeps it)
  whenOf(scene, raw);
  return scene;
}
export { analyze, emptyScene, sceneFromAI, splitSpoken };
