// Where one idea ends and the next begins, in speech. The browser's recogniser sends what a teacher says without
// punctuation, and a phrase is whatever came between two pauses: often two or three sentences run together ("it starts as an
// egg a mother butterfly lays tiny eggs on a leaf"), each of which should be its own scene. splitSpoken finds the sentences
// (sentenceStarts) and then splits a long one further at words where a new idea usually starts ("so", "then", "because").
import EVERYDAY from "./words/everyday.json" with { type: "json" }
import RELATIONS from "./words/relations.json" with { type: "json" }
import CARDS from "./words/word-cards.json" with { type: "json" }
import SPEECH from "./words/speech.json" with { type: "json" }
import { SYM_MINOR } from "./vocabulary.js"

function toSet(list){ var o = {}; list.forEach(function(w){ o[w] = 1; }); return o; }
var SPLIT_AT = toSet(SPEECH.splitAt);
var CLAUSE_START = toSet(SPEECH.clauseStart);
// a word that can't end a sentence: "the", "of", "is", "very", "called"…
var NO_END = toSet(SPEECH.noEnd);
var SUBJECT = toSet(SPEECH.subjects);
var DET = toSet(SPEECH.determiners);
var WH = toSet(SPEECH.questionWords);
var STARTER = toSet(SPEECH.starters);
var PRAISE = toSet(SPEECH.praise);
var PRAISE_NEXT = toSet(SPEECH.praiseNext);
var SUBORDINATE = toSet(SPEECH.subordinate);
var OPENS = toSet(SPEECH.opens);
var CONTRACTED = toSet(SPEECH.contracted);
var OBJECT = toSet(SPEECH.objects);
var AUX = toSet(SPEECH.aux);
var CONJ = toSet(["and", "or", "but", "that", "which", "who"]);
var GAP = toSet(SPEECH.objectGap);
var HEAD = toSet(SPEECH.describedHeads);
var PARTICLE = toSet(SPEECH.particles);
var LEADS_IN = toSet(SPEECH.leadsIn);
var IMPERATIVE = toSet(SPEECH.instructions);
var ADVERB = toSet(SPEECH.adverbs);
var RELATIVE_THAT = toSet(SPEECH.relativeThat);
var INTRO_PREP = toSet(SPEECH.introPrepositions);
var TIME = toSet(SPEECH.timeNouns);
var PLURAL = toSet(SPEECH.irregularPlurals);
var TRANSITIVE = toSet(SPEECH.transitive);
var NOUNISH = toSet(SPEECH.nounish);
var CLASSROOM = toSet(SPEECH.classroomPlaces);
var NUMBER = toSet("one two three four five six seven eight nine ten eleven twelve twenty hundred thousand million half".split(" "));
var LEAD_IN_START = toSet(SPEECH.leadInStart);
var TWO_OBJECTS = toSet(SPEECH.twoObjects);
var DESCRIBING = toSet(SPEECH.describing);
// verbs that are things a talk is about: "the plant", "water", "a light"
var NOUN_TOO = toSet(SPEECH.nounish);
var IMP_NEXT = toSet(SPEECH.instructionNext);
var VERB = toSet([].concat(EVERYDAY.verbs, EVERYDAY.forms, CARDS.imp, CARDS.aux, SPEECH.verbs, [].concat.apply([], RELATIONS.words.map(function(r){ return r[1]; }))));

/** a word as said: lower case, apostrophes kept ("it's" is "it is", not "its") */
function said(w){ return String(w || "").toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9']/g, ""); }
/** a verb, in any of its forms: "lays", "believed", "running", "it's", "don't" */
function isVerb(w){
  if (!w) return false;
  if (VERB[w] || /'(s|re|ll|ve|d|m)$|n't$/.test(w) && !/^(let's|lets)$/.test(w)) return true;
  var c = [w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ed$/, ""), w.replace(/d$/, ""), w.replace(/ing$/, ""), w.replace(/ing$/, "e"),
    w.replace(/ies$/, "y"), w.replace(/ied$/, "y"), w.replace(/([^aeiou])\1(ed|ing)$/, "$1")];
  for (var i = 0; i < c.length; i++) if (c[i] !== w && c[i].length > 1 && VERB[c[i]]) return true;
  return false;
}
// a word right after one of these is a thing or a description, not a verb: "the plant", "new plants", "is smell", "with water"
var NOT_VERB_AFTER = toSet(["the", "a", "an", "new", "big", "small", "old", "other", "own", "same", "few", "more", "is", "are", "was",
  "were", "be", "of", "with", "into", "in", "on", "for", "from", "by", "about", "at", "my", "your", "our", "their", "his", "her", "its",
  "this", "these", "those", "some", "any", "every", "each", "no"].concat(SPEECH.describing));
/** is word k a verb where it stands? "plants" after "new" is a thing; "-ing" with no "is" before it isn't a sentence's verb */
function verbHere(ws, k){
  var w = ws[k], p = ws[k - 1] || "";
  // a word the lists don't know is still a verb right after its subject or a helping verb: "we recycle", "they paddled",
  // "can unzip"
  if (!isVerb(w)) return /^(i|we|they|he|she|it|can|could|will|would|should|must|might|may|to|don't|doesn't|didn't|won't|can't)$/.test(p) &&
    /^[a-z]+$/.test(w) && w.length > 2 && !NO_END[w] && !DET[w] && !ADVERB[w] && !DESCRIBING[w] && !LEADS_IN[w] && !OBJECT[w] && !SUBJECT[w] &&
    !/ly$/.test(w) && !PRAISE[w] && !STARTER[w];
  // "pays you interest", "gives us checkups": after "give you", "tell them"…, a thing
  if (OBJECT[p] && p !== "it" && TWO_OBJECTS[ws[k - 2] || ""] && !/(ed|ing)$/.test(w)) return false;
  // a word that is more often a thing ("hand", "ring", "plant") is a verb only after its subject or a helping verb
  if (NOUNISH[w.replace(/(es|s)$/, "")] || NOUNISH[w]) {
    if (!(SUBJECT[p] || AUX[p] || ADVERB[p] || CONTRACTED[p] || p === "to" || p === "let's" || p === "please" || /n't$/.test(p))) return false;
  }
  if (NOT_VERB_AFTER[p] && !(/ing$/.test(w) && !DET[p]) && !(/^(is|are|was|were|be)$/.test(p) && /ed$/.test(w))) return false;
  return true;
}
function finiteHere(ws, k){
  if (!verbHere(ws, k)) return false;
  // "like a circle", "like half a pizza": a comparison, unless someone likes something
  if (ws[k] === "like" && !SUBJECT[ws[k - 1]] && !/^(would|don't|do|really)$/.test(ws[k - 1] || "")) return false;
  // "the money going out", "the copy using…": a describing word, not what the sentence does
  if (ws[k - 1] === "to") return false;
  return !/ing$/.test(ws[k]) || AUX[ws[k - 1]] || /'(s|re|m)$/.test(ws[k - 1] || "");
}
/** the first verb among words a..b ("the plant cells" has none), stopping at "and" or a new subject (in "a sonnet and it
 * basically tells…" the verb isn't the sonnet's); -1 if none */
function verbAt(ws, a, b){
  for (var k = a; k < Math.min(b, ws.length); k++){
    if (SUBJECT[ws[k]] || k > a && CONJ[ws[k]]) return -1;
    if (finiteHere(ws, k)) return k;
  }
  return -1;
}
function verbIn(ws, a, b){ return verbAt(ws, a, b) >= 0; }
/** any verb of a sentence's own among words a..b */
function hasVerb(ws, a, b){ for (var k = a; k < Math.min(b, ws.length); k++) if (finiteHere(ws, k)) return true; return false; }
/** a verb with its object to come: not one that has just been done to something ("the problem gets solved | we call it…") */
function takesObject(ws, k){
  return verbHere(ws, k) && !(/(ed|en)$/.test(ws[k]) && /^(is|are|was|were|be|been|being|get|gets|got|getting)$/.test(ws[k - 1] || ""));
}
/** a clause's verb, skipping a helping verb: "can use" → "use" */
function mainVerb(ws, v){
  if (v >= 0 && CONTRACTED[ws[v]] && /(ing|ed|en)$/.test(ws[v + 1] || "")) v++;
  // "can use", "doesn't eat": the verb after the helping one ("is hearing" may be a thing: "the second sense is hearing")
  while (v >= 0 && v + 1 < ws.length && (AUX[ws[v]] && !/^(is|are|was|were)$/.test(ws[v]) || ADVERB[ws[v + 1]] || /n't$/.test(ws[v])) && isVerb(ws[v + 1])) v++;
  return v;
}
/** praise or a thank-you, with what goes with it: "great job", "good morning everyone", "thank you Sofia", "yes Maya".
 * Returns how many words it takes from k, or 0 */
function praiseAt(raw, ws, k){
  var w = ws[k], n;
  if (w === "thank" && ws[k + 1] === "you") n = 2;
  else if (!PRAISE[w]) return 0;
  else {
    n = 1;
    while (n < 3 && PRAISE_NEXT[ws[k + n]]) n++;
    // "good" and "great" on their own describe something ("a good idea"); with "job" or "thinking", or before a new
    // sentence ("great | the apple on my desk is red"), they're praise
    var nx = ws[k + 1] || "";
    if (n === 1 && (w === "good" || w === "great" || w === "nice") && !(DET[nx] || SUBJECT[nx] || STARTER[nx] || CONTRACTED[nx] || !nx)) return 0;
  }
  if (/^[A-Z][a-z]/.test(raw[k + n] || "") && !SUBJECT[ws[k + n]] && !STARTER[ws[k + n]]) n++;
  return n;
}
/** the word after a verb shows its object is missing ("the food we eat | like corn", "the place you see | every day"): the
 * words before were a thing and this clause describes it */
function objectGap(ws, v, strict){
  if (v < 0) return false;
  v = mainVerb(ws, v);
  var x = ws[v + 1];
  if (!x) return true;
  if (/^(this|last|next)$/.test(x) && TIME[ws[v + 2] || ""]) return true;
  return strict ? !!AUX[x] || /^(every|like|to)$/.test(x) : !!GAP[x];
}
function keyStem(w){ return w.replace(/'s$/, "").replace(/(es|s)$/, ""); }
function base(w){
  if (TRANSITIVE[w]) return w;
  var c = [w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ed$/, ""), w.replace(/d$/, ""), w.replace(/ing$/, ""), w.replace(/ing$/, "e"), w.replace(/ies$/, "y")];
  for (var i = 0; i < c.length; i++) if (TRANSITIVE[c[i]]) return c[i];
  return { ate: "eat", drank: "drink", saw: "see", seen: "see", took: "take", made: "make", had: "have", got: "get", found: "find",
    bought: "buy", wore: "wear", did: "do", knew: "know", gave: "give", built: "build", wrote: "write", said: "say", heard: "hear",
    felt: "feel", kept: "keep", brought: "bring", chose: "choose" }[w] || w;
}
/** a thing with "the", "a", "whatever" just before it: "the water", "the only planet", "whatever container" */
function nounWithDet(ws, i, start){
  for (var k = i - 2; k >= Math.max(start, i - 4); k--){
    if (DET[ws[k]] && ws[k] !== "one" || ws[k] === "whatever") return true;
    if (verbHere(ws, k) || AUX[ws[k]] || CONJ[ws[k]] || SUBJECT[ws[k]] || /^(in|on|at|to|for|with|from|by|into|about)$/.test(ws[k])) return false;
  }
  return false;
}

/** Where new sentences start in a stretch of speech with no punctuation: the word numbers. A sentence starts where the words
 * before could end one (not "the", "of", "is"…) and the words after begin one: a subject and its verb ("it does", "a mother
 * butterfly lays"), a question ("what do you think", "have you ever seen"), an instruction after a thing ("…like garbage |
 * hold your nose"), or words that only start sentences ("okay", "next", "remember"). Praise becomes its own piece, so it can
 * be left off the board. What looks like a new sentence but describes the word before it stays: "the water | you drank this
 * morning", "how steep | it is", "taking off | a jacket", "a jacket | that's too small". A sentence that opens with "when" or
 * "if" keeps its main clause ("when it gets too big for its skin the caterpillar sheds its skin"). why: a list to fill with
 * the rule behind each start, for tests. */
function sentenceStarts(raw, why, mains){
  var ws = raw.map(said), n = ws.length, out = [], start = 0, sub = SUBORDINATE[ws[0]] ? 0 : -1;
  // typed or punctuated speech (Whisper): the full stops say where sentences end, so only they split it
  var punctuated = raw.some(function(t){ return /[.!?]$/.test(t); });
  for (var i = 1; i < n; i++){
    var w = ws[i], prev = ws[i - 1], prev2 = ws[i - 2] || "", left = i - start, right = n - i, next = ws[i + 1] || "";
    // a full stop, unless it's "Dr." or "D.C."
    if (/[.!?;]$/.test(raw[i - 1]) && !/^([A-Z]\.|(dr|mr|mrs|ms|st|jr|sr|vs)\.)$/i.test(raw[i - 1]) && left >= 2){ cut(i, "stop"); continue; }
    if (punctuated) continue;
    // "…like a circle | so let's review": the "so" or "and" goes with the sentence it opens
    if ((prev === "so" || prev === "and" || prev === "but") && left >= 4 && (STARTER[w] && w !== "so" || CONTRACTED[w] || SUBJECT[w] && isVerb(next)) && hasVerb(ws, start, i - 1) && !(sub >= 0)){ cut(i - 1, "so"); continue; }
    // after praise ("great job | turn to your neighbor")
    if (left <= 4 && praiseAt(raw, ws, start) === left && right >= 2){ cut(i, "after praise"); continue; }
    // "…the full balance every month | the card company charges interest": after "if" or "when" part way through, the next
    // start is that clause's main clause
    if (SUBORDINATE[prev] && i - 1 > start) sub = i - 1;
    if (NO_END[prev] || left < 2) continue;
    var pr = praiseAt(raw, ws, i), kind = "", prevVerb = takesObject(ws, i - 1);
    if (pr && (right > pr || right <= 3) && !(prevVerb && !/^(yes|yeah|okay|ok|alright|thank|wow)$/.test(w))) kind = "praise";
    // "okay", "next", "remember"… but "first the egg then the caterpillar" is a list, with no verb either side
    else if (STARTER[w] && right >= 3 && !SUBJECT[prev] && !OBJECT[prev] && !(/^(first|second|third)$/.test(w) && prevVerb) &&
      // "one fourth", "the third", "right now"
      !(/(th|st|nd|rd)$/.test(w) && (NUMBER[prev] || /^\d/.test(prev))) && !(w === "now" && /^(right|just|for|until|from)$/.test(prev)) &&
      // "sleep helps your brain remember…"
      !(w === "remember" && ws.slice(Math.max(start, i - 3), i).some(function(x){ return /^(help|helps|helped|helping|make|makes|let|lets)$/.test(x); })) &&
      (w !== "today" || SUBJECT[next] || /'/.test(next)) && !(sub >= 0 && LEADS_IN[w]) && (hasVerb(ws, start, i) || hasVerb(ws, i + 1, i + 7))) kind = "starter";
    // "…in your science journal | don't forget to draw arrows"
    else if (/^(don't|never|always|please)$/.test(w) && isVerb(next) && right >= 3 && !SUBJECT[prev] && !AUX[prev] && !/[^s]s$/.test(prev) && !PLURAL[prev]) kind = "instruction";
    else if (OPENS[w] && right >= 4 && !prevVerb && verbIn(ws, i + 2, i + 8)) kind = "opens";
    else if (AUX[w] && SUBJECT[next] && right >= 3 && !prevVerb) kind = "question";
    else if (SUBJECT[w] && right >= 3 && (isVerb(next) || ADVERB[next] && isVerb(ws[i + 2])) && !OBJECT[next] && (!prevVerb || /ing$/.test(prev) && /^(i|we|they|he|she)$/.test(w)) &&
      !(w === "i" && /^[A-Z]/.test(raw[i + 1] || "")) && !(OBJECT[prev] && isVerb(prev2))) kind = "subject";
    else if (CONTRACTED[w] && right >= 3 && !prevVerb && !(OBJECT[prev] && isVerb(prev2)) &&
      !(w === "that's" && (RELATIVE_THAT[next] || /ing$/.test(next)))) kind = "subject";
    else if (DET[w] && right >= 3 && !prevVerb && !(TIME[next] && /^(every|each|this|last|next|a|many|one)$/.test(w)) && !(OBJECT[prev] && isVerb(prev2)) &&
      (verbIn(ws, i + 2, ws[i + 2] === "of" || ws[i + 3] === "of" ? i + 8 : i + 6) || /^(this|these|those)$/.test(w) && AUX[next])) kind = "det";
    // "…the people | instead of one king Rome had two leaders"
    else if (w === "instead" && next === "of" && right >= 5 && !prevVerb && verbIn(ws, i + 3, i + 9)) kind = "opens";
    // "what do you think", "what makes…", "how many"; but "where rocks move", "what time it is" describe
    else if (WH[w] && right >= 3 && !prevVerb && !(OBJECT[prev] && isVerb(prev2)) &&
      (AUX[next] || /'s$/.test(next) || w === "what" && isVerb(next) && /(s|ed)$/.test(next) && !SUBJECT[next] || w === "how" && (next === "many" || next === "much"))) kind = "question";
    // "…between the 11 and the 12 | that means it's half past 11"
    else if ((w === "that" || w === "this") && /^(means|meant|doesn't|isn't|wasn't|won't|can't|didn't)$/.test(next) && right >= 3 && !prevVerb && (/^\d/.test(prev) || !nounWithDet(ws, i, start))) kind = "subject";
    // an instruction: a verb in its plain form can't belong to a single thing before it ("garbage hold"), so it starts anew
    else if (IMPERATIVE[w] && right >= 3 && IMP_NEXT[next] && !prevVerb && !SUBJECT[prev] && !/[^s]s$/.test(prev) && !PLURAL[prev] &&
      (!DET[prev2] || /^(think|look|imagine|remember|listen|notice)$/.test(w))) kind = "instruction";
    // a name and its verb: "Mercury is the smallest planet", "Neptune takes…"
    else if (/^[A-Z]/.test(raw[i]) && !/^[A-Z]/.test(raw[i - 1]) && !/^I('|$)/.test(raw[i]) && right >= 3 && finiteHere(ws, i + 1) && !CONTRACTED[next] && !prevVerb) kind = "name";
    // the thing just named, said again with its verb: "…to the ribosome | the ribosome links", "it's a magnet | magnets can
    // pull", "the answer is proteins | proteins do almost everything"
    if (!kind && !NO_END[prev] && right >= 3){
      var d = DET[w] ? 1 : 0, x = ws[i + d];
      if (x && keyStem(x) === keyStem(prev) && x.length > 2 && (isVerb(ws[i + d + 1]) || ADVERB[ws[i + d + 1]] || /^(that|who|which)$/.test(ws[i + d + 1] || ""))) kind = "again";
      // two things in a row, the second with its helping verb: "those are all nouns | animals are nouns too"
      else if (/[^s]s$/.test(prev) && /[^s]s$/.test(w) && AUX[next] && !DET[prev2]) kind = "subject";
      // "…hunt at night | animals that are active at night are called nocturnal"
      else if (/[^s]s$/.test(w) && /^(that|who)$/.test(next) && isVerb(ws[i + 2] || "") && !DESCRIBING[prev] && !DET[prev] && !prevVerb && !NUMBER[prev] && !/^\d/.test(prev) && !/ed$/.test(prev)) kind = "subject";
      // the main clause after "when…": "when there's no food | camels can go for days"
      else if (sub >= 0 && /[^s]s$/.test(w) && (AUX[next] || finiteHere(ws, i + 1)) && !DESCRIBING[prev] && !DET[prev] && !prevVerb) kind = "subject";
    }
    if (!kind) continue;
    var strong = kind === "praise" || kind === "starter";
    // the side before must be a sentence of its own: a verb in it (not counting "okay", "remember", or "using…" leading in),
    // three words or more
    var from = start;
    while (from < i && (STARTER[ws[from]] || PRAISE[ws[from]])) from++;
    if (from < i && /ing$/.test(ws[from])) from++;
    // …or, with no verb, at least four words before a sentence that is clearly one: "not hands like ours but pointers | the
    // short hand is called the hour hand"
    var lead = start;
    while (lead < i && (STARTER[ws[lead]] || /^(and|so|but)$/.test(ws[lead]))) lead++;
    var clear = kind === "det" && left >= 4 && verbIn(ws, i + 2, i + 4) && !DET[ws[start]] && !LEAD_IN_START[ws[lead]];
    if (!strong && kind !== "again" && (left < 3 || !hasVerb(ws, from, i)) && !(kind === "subject" && left === 2 && DET[ws[start]]) && !clear) continue;
    if (strong && left < 3 && !praiseAt(raw, ws, start) && !hasVerb(ws, from, i)) continue;
    if (kind === "subject" || kind === "det" || kind === "name"){
      var v = kind === "det" ? verbAt(ws, i + 2, i + 6) : CONTRACTED[w] ? i : ADVERB[next] ? i + 2 : i + 1;
      if (v < 0) v = i + 1;
      // describing the word before: "the water | you drank this morning", "something | you do over and over", "so small |
      // you can't see them", "how steep | it is", "taking off | a jacket", "then suddenly | the rocks slip"
      if (HEAD[prev] || !(CONTRACTED[w] && v === i && !isVerb(next)) && (objectGap(ws, v) && nounWithDet(ws, i, start) || objectGap(ws, v, true) && TRANSITIVE[base(ws[mainVerb(ws, v)])])) continue;
      if (prev === "sure" && (prev2 === "make" || prev2 === "be")) continue;
      if (ws.slice(Math.max(start, i - 4), i - 1).some(function(x){ return WH[x] || x === "which" || x === "whatever" || x === "so" || x === "such" || x === "more" || x === "less"; })) continue;
      if (ws.slice(Math.max(start, i - 4), i).some(function(x){ return INTRO_PREP[x]; })) continue;
      if (PARTICLE[prev] && verbHere(ws, i - 2)) continue;
      if ((/ly$/.test(prev) || LEADS_IN[prev]) && (CONJ[prev2] || LEADS_IN[prev2] || /ly$/.test(prev2))) continue;
    }
    // "when it gets too big for its skin | the caterpillar sheds its skin": the first sentence start after "when…" is its
    // main clause, so it stays
    if (sub >= 0 && !strong){ sub = -1; if (mains) mains.push(i); continue; }
    // "…don't do those things | in your sorting packet cut out the pictures": a place in the classroom leads into the
    // instruction after it
    if (kind === "instruction" || kind === "subject" && /^(you|you'll|you're)$/.test(w)){
      var pp = -1;
      for (var q = i - 1; q >= Math.max(start + 3, i - 5); q--){
        if (/^(in|on|for|at|with|during)$/.test(ws[q])){ pp = q; break; }
        if (verbHere(ws, q) || CONJ[ws[q]]) break;
      }
      if (pp > 0 && CLASSROOM[ws[i - 1]] && hasVerb(ws, start, pp)){ cut(pp, kind); continue; }
    }
    // "…wrote in hieroglyphics | tomorrow you're going to write", "… | for example the classroom…": these open the next one
    if (prev2 === "for" && (prev === "example" || prev === "now" || prev === "instance") && left >= 5) cut(i - 2, kind);
    else if (LEADS_IN[prev] && !(/^(first|second|third)$/.test(prev) && verbHere(ws, i - 2)) && left >= 4 && !NO_END[prev2]) cut(i - 1, kind);
    else cut(i, kind);
  }
  function cut(k, r){ out.push(k); start = k; sub = SUBORDINATE[ws[k]] ? k : -1; if (why) why.push(r); }
  return out;
}

// A long sentence is split again where a new idea usually starts: "so", "then", "because", or "and" before a new clause.
function splitLong(words){
  if (words.length <= 12) return [words];
  var parts = [], cur = [], from = 0;
  for (var k = 0; k < words.length; k++){
    var w = said(words[k]).replace(/'s$/, "").replace(/'/g, ""), nx = said(words[k + 1] || "").replace(/'s$/, "").replace(/'/g, "");
    var lw = words.map(said);
    // …but not after a lead-in with no verb of its own ("remember at the beginning of the pandemic | when stores ran out…")
    var lead = from;
    while (lead < k && (STARTER[lw[lead]] || PRAISE[lw[lead]])) lead++;
    // …and a short "when…" at the end stays with its sentence ("students got better grades when school started later")
    var brk = (cur.length >= 5 && SPLIT_AT[w] && (!SUBORDINATE[w] || verbIn(lw, k + 1, k + 6) && words.length - k > 6) && hasVerb(lw, lead, k)) ||
      (w === "and" && ((cur.length >= 5 && SPLIT_AT[nx]) || (cur.length >= 6 && CLAUSE_START[nx]) || cur.length >= 14)) ||
      // too long to read in one go: before "the", "a", "and", "to" if one is near, otherwise here; never right after "of"
      (cur.length >= 22 && !NO_END[lw[k - 1]] && (/^(the|a|an|and|to|which|that|who|with)$/.test(w) || cur.length >= 26)) || cur.length >= 32;
    if (brk){ parts.push(cur); cur = []; from = k; }
    cur.push(words[k]);
  }
  if (cur.length) parts.push(cur);
  // fold a short tail back into the phrase before it
  if (parts.length > 1 && parts[parts.length - 1].length < 4) parts[parts.length - 2] = parts[parts.length - 2].concat(parts.pop());
  return parts;
}

/** Where clauses start in a sentence (word numbers, with 0): its sentences, a main clause after "when…", and the words where
 * a long one is split ("so", "because", "and the…"). For captions, which keep to whole clauses. */
function clauseStarts(raw){
  var mains = [], out = { 0: 1 };
  sentenceStarts(raw, null, mains).concat(mains).forEach(function(k){ out[k] = 1; });
  var lw = raw.map(said);
  for (var k = 1; k < lw.length; k++){
    var w = lw[k].replace(/'s$/, "");
    if (/[,;:]$/.test(raw[k - 1]) || SPLIT_AT[w] && (!SUBORDINATE[w] || verbIn(lw, k + 1, k + 6)) || w === "and" && CLAUSE_START[(lw[k + 1] || "").replace(/'s$/, "")]) out[k] = 1;
    // a comparison reads well on its own: "… | kind of like a security guard at the factory gate"
    if (w === "like" && k > 2 && !SUBJECT[lw[k - 1]] && !AUX[lw[k - 1]]) out[lw[k - 1] === "of" && lw[k - 2] === "kind" || lw[k - 1] === "of" && lw[k - 2] === "sort" ? k - 2 : k] = 1;
  }
  return Object.keys(out).map(Number).sort(function(a, b){ return a - b; });
}

/** A stretch of speech as separate ideas: its sentences, and a long sentence's clauses. */
function splitSpoken(text){
  var words = String(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  var starts = sentenceStarts(words).concat(words.length), out = [], from = 0;
  starts.forEach(function(s){
    splitLong(words.slice(from, s)).forEach(function(p){ if (p.length) out.push(p.join(" ")); });
    from = s;
  });
  return out;
}
/** What "it" or "they" in the next sentence can mean, after this scene said as text: its first thing. Not an action ("It hangs
 * upside down from a branch" shows hanging, but "then it makes a shell" is still the caterpillar) and not a description
 * ("dry", "cold"). undefined: the talk's subject stays as it was ("it" was the subject again, or nothing here can be);
 * null: forget it (the sentence was about something with no picture). */
function talkSubject(sc, text){
  if (!sc || !sc.show) return undefined;
  // "It hangs upside down from a branch": "it" was still the caterpillar, so it still is
  var ws = String(text || "").split(/\s+/).map(said).filter(function(w){ return w && !STARTER[w] && !PRAISE[w] && !/^(and|but|then|um|uh)$/.test(w); });
  if (/^(it|they|he|she|it's|they're|he's|she's)$/.test(ws[0] || "")) return undefined;
  // "That's where the mass comes from…", "that's why…": still about what came before
  if (/^(that's|that|this|here's|there's)$/.test(ws[0] || "") && /^(where|why|how|because|what|when|called|is|means)$/.test(ws[1] || "")) return undefined;
  // "The plates float on top of the mantle" as words: "they" next means the plates, which have no picture, so not the mantle
  // the same for a diagram ("Microwaves, like your microwave oven" on the spectrum: "they" next are the microwaves)
  if (sc.words || sc.diagram || sc.photo) return DET[ws[0]] || ws[0] && !SUBJECT[ws[0]] && !CONTRACTED[ws[0]] && !WH[ws[0]] && !AUX[ws[0]] ? null : undefined;
  var list = sc.subjects || [];
  // "Merchants traveled in large groups called caravans for safety": the sentence was about merchants, who have no picture;
  // "they" next is them, not safety
  if (ws[0] && !DET[ws[0]] && !SUBJECT[ws[0]] && list.length && list[0].at > 2 && !list.some(function(x){ return x.at <= 1; })) return null;
  for (var k = 0; k < list.length; k++){
    var x = list[k], name = String(x.label).split(/\s*&\s*/)[0].split(/\s+/), w = said(name[name.length - 1]).replace(/'/g, "");
    if (x.sym && SYM_MINOR[x.sym]) continue;
    // "speeds" in "it speeds up" is what the cart does, not a thing ("plants", "rocks" are things)
    if (DESCRIBING[w] || /ing$/.test(w) || isVerb(w) && !NOUN_TOO[w] && !NOUN_TOO[w.replace(/(es|s)$/, "")] && (!/s$/.test(w) || isVerb(w.replace(/s$/, "")))) continue;
    return x;
  }
  return undefined;
}
/** Does a phrase stop before its idea? A lead-in with no verb of its own ("high up in the sky", "after about two weeks", "at
 * a divergent boundary") or a "when…" clause with no main clause yet ("when the clouds get really full and heavy"): live talk
 * joins it to the next phrase instead of drawing it alone. */
function leadsIn(text){
  var raw = String(text).split(/\s+/).filter(Boolean), ws = raw.map(said), n = ws.length;
  if (!n || /[.!?]$/.test(raw[n - 1])) return false;
  var k = 0;
  while (k < n && (STARTER[ws[k]] || PRAISE[ws[k]] || /^(and|but|um|uh|so)$/.test(ws[k]))) k++;
  if (k >= n) return false;
  if (n - k <= 6 && LEAD_IN_START[ws[k]] && !hasVerb(ws, k + 1, n)) return true;
  // a thing on its own, waiting for what it does: "the warm surface" … "then gives off heat"
  if (n - k >= 3 && n - k <= 4 && DET[ws[k]] && !hasVerb(ws, k, n) && !/[?]$/.test(raw[n - 1])) return true;
  if (/^(when|if|once|whenever)$/.test(ws[k]) || /^(after|before)$/.test(ws[k]) && SUBJECT[ws[k + 1]]){
    // punctuated: "When the car suddenly stops, your body keeps moving forward" has its main clause after the comma
    for (var c = k + 2; c < n - 2; c++) if (/,$/.test(raw[c])) return false;
    var mains = [];
    return sentenceStarts(raw.slice(k), null, mains).length === 0 && mains.length === 0 && n - k <= 14;
  }
  return false;
}
/** A short piece that only finishes the phrase before it: "… where we live" + "work and play", "rain snow" + "sleet or hail" */
function continues(text){
  var ws = String(text).split(/\s+/).map(said).filter(Boolean);
  // "…natural selection" + "which is the main way living things evolve", "two senators" + "no matter how big it is"
  if (ws[0] === "which" && /^(is|are|was|were|means|mean|meant|makes|helps|has)$/.test(ws[1] || "") || ws[0] === "no" && ws[1] === "matter") return true;
  // "the ruler" + "of egypt was called the pharaoh": no sentence starts with "of"
  if (ws[0] === "of" || ws[0] === "than") return true;
  if (!ws.length || ws.length > 4) return false;
  if (ws.some(function(w){ return SUBJECT[w] || AUX[w] || CONTRACTED[w]; })) return false;
  return /^(and|or|nor)$/.test(ws[0]) || ws.length >= 3 && /^(and|or)$/.test(ws[ws.length - 2]);
}
export { clauseStarts, continues, isVerb, leadsIn, praiseAt, said, sentenceStarts, splitSpoken, talkSubject };
