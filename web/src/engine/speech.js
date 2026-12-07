// Where one idea ends and the next begins, in speech. The browser's recogniser sends what a teacher says without
// punctuation, and a phrase is whatever came between two pauses: often two or three sentences run together ("it starts as an
// egg a mother butterfly lays tiny eggs on a leaf"), each of which should be its own scene. splitSpoken finds the sentences
// (sentenceStarts) and then splits a long one further at words where a new idea usually starts ("so", "then", "because").
import EVERYDAY from "./words/everyday.json" with { type: "json" }
import RELATIONS from "./words/relations.json" with { type: "json" }
import CARDS from "./words/word-cards.json" with { type: "json" }
import SPEECH from "./words/speech.json" with { type: "json" }
import { SYM_MINOR } from "./vocabulary.js"
import { toSet } from "./sets.js"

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
  // (…or after the plural a sentence starts with: "plants capture energy")
  if (!isVerb(w)) return (/^(i|we|they|he|she|it|can|could|will|would|should|must|might|may|to|don't|doesn't|didn't|won't|can't)$/.test(p) ||
      /[^s]s$/.test(p) && (k === 1 || ws[k - 2] === p) && (DET[ws[k + 1]] || OBJECT[ws[k + 1]])) &&
    /^[a-z]+$/.test(w) && w.length > 2 && !NO_END[w] && !DET[w] && !ADVERB[w] && !DESCRIBING[w] && !LEADS_IN[w] && !OBJECT[w] && !SUBJECT[w] &&
    !/ly$/.test(w) && !PRAISE[w] && !STARTER[w];
  // "pays you interest", "gives us checkups": after "give you", "tell them"…, a thing
  if (OBJECT[p] && p !== "it" && TWO_OBJECTS[ws[k - 2] || ""] && !/(ed|ing)$/.test(w)) return false;
  // a word that is more often a thing ("hand", "ring", "plant") is a verb only after its subject or a helping verb
  if (NOUNISH[w.replace(/(es|s)$/, "")] || NOUNISH[w]) {
    // (…or after things named with "the" or a describing word: "thick clouds trap the heat")
    var things = /[^s]s$/.test(p) && !/s$/.test(w) && (DET[ws[k - 2]] || DESCRIBING[ws[k - 2]]) && (DET[ws[k + 1]] || OBJECT[ws[k + 1]]);
    // (…or after the plural a sentence starts with: "dinosaurs walk the earth", "students work hard", "birds nest in trees")
    // (or the same word said twice, the second starting the sentence: "…about dinosaurs dinosaurs walk the earth")
    var opener = /[^s]s$/.test(p) && !/s$/.test(w) && (k === 1 || k === 2 && /^(the|these|those|some|many|most|all)$/.test(ws[0]) || ws[k - 2] === p) &&
      (!ws[k + 1] || DET[ws[k + 1]] || OBJECT[ws[k + 1]] || ADVERB[ws[k + 1]] || /ly$/.test(ws[k + 1]) ||
        /^(on|in|at|to|from|with|across|around|through|over|under|into|for|along|near|up|down|out|away|hard|fast|south|north)$/.test(ws[k + 1]));
    if (!(SUBJECT[p] || AUX[p] || ADVERB[p] || CONTRACTED[p] || p === "to" || p === "let's" || p === "please" || /n't$/.test(p) || things || opener)) return false;
  }
  // "orange is between red and yellow", "red and yellow make orange": after a colour or another describing word, "is" and
  // "make" are still what the sentence does
  if (DESCRIBING[p] && (/^(is|are|was|were|has|have|had|isn't|aren't|can|will|make|makes|made|mean|means)$/.test(w))) return true;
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
  // "they make each other look brighter": "each other" is what they make
  if (x === "each" && ws[v + 2] === "other" || x === "one" && ws[v + 2] === "another") return false;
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
    // ("M A I N." spells a word out, and ends a sentence)
    if (/[.!?;]$/.test(raw[i - 1]) && !(/^([A-Z]\.|(dr|mr|mrs|ms|st|jr|sr|vs)\.)$/i.test(raw[i - 1]) && !/^[A-Z]$/.test(raw[i - 2] || "")) && left >= 2){ cut(i, "stop"); continue; }
    if (punctuated) continue;
    // "…like a circle | so let's review": the "so" or "and" goes with the sentence it opens
    if ((prev === "so" || prev === "and" || prev === "but") && left >= 4 && (STARTER[w] && w !== "so" || CONTRACTED[w] || SUBJECT[w] && isVerb(next)) && hasVerb(ws, start, i - 1) && !(sub >= 0)){ cut(i - 1, "so"); continue; }
    // after praise ("great job | turn to your neighbor")
    if (left <= 4 && praiseAt(raw, ws, start) === left && right >= 2){ cut(i, "after praise"); continue; }
    // "…the full balance every month | the card company charges interest": after "if" or "when" part way through, the next
    // start is that clause's main clause
    // ("…a tiny bit of blue because blue is really strong | rinse your brush": "because" part way through finishes its
    // sentence, it doesn't open one)
    if (SUBORDINATE[prev] && i - 1 > start && !TRAILS[prev]) sub = i - 1;
    // ("get through", "turn off", "log on": after its verb, a word like "through" ends one)
    // ("who's hungry me too | we can also…": "too" ends one after a pronoun)
    if (NO_END[prev] && !(prev === "too" && (OBJECT[prev2] || SUBJECT[prev2])) && !(ENDS_VERB[prev] && verbHere(ws, i - 2) && (/^(these|those|this|that)$/.test(w) || CONTRACTED[w] || SUBJECT[w])) && !(prev === "other" && prev2 === "each") || left < 2) continue;
    // ("…slide past | each other" is one)
    if (w === "each" && next === "other") continue;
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
      // after a time, things and what they do: "it began in Britain around 1760 | factories were built everywhere"
      else if ((/^\d{3,4}s?$/.test(prev) || /^(ago|later|earlier)$/.test(prev)) && /[^s]s$/.test(w) && (AUX[next] || finiteHere(ws, i + 1)) && !prevVerb) kind = "subject";
      // a number of things and what they do: "…trap the heat | eight planets travel around the sun"
      else if (NUMBER[w] && w !== "one" && /[^s]s$/.test(next) && finiteHere(ws, i + 2) && !prevVerb && !DET[prev] && !NUMBER[prev] && !/^\d/.test(prev)) kind = "subject";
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
      // (but "…for water to get through | these three are connected by Ohm's law": a new subject with its verb)
      if (PARTICLE[prev] && verbHere(ws, i - 2) && !(ENDS_VERB[prev] && /^(these|those|this|that)$/.test(w) && /^(are|is|were|was)$/.test(ws[i + 2] || "")) && !CONTRACTED[w]) continue;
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

// ---------- actions ----------
var BE = toSet(["is", "are", "was", "were", "be", "been", "being", "am", "'s", "it's", "that's", "there's", "here's", "they're", "we're", "you're", "he's", "she's", "isn't", "aren't", "wasn't", "weren't"]);
var HELPER = toSet(["is", "are", "was", "were", "be", "been", "being", "am", "has", "have", "had", "having", "do", "does", "did", "can", "could", "will", "would", "should", "may", "might", "must", "shall", "get", "gets", "got", "getting", "also", "really", "just", "still", "already", "even", "then", "never", "always", "often", "usually", "slowly", "quickly", "finally", "eventually", "actually"]);
var PARTICIPLE = toSet("built made seen done given taken written eaten known found held kept left lost won sold told thrown worn broken chosen frozen stolen born brought bought caught taught thought sent spent hit cut put set shut spread split hurt shot fought led fed met paid said sung drunk swum begun run grown flown drawn shown blown hidden ridden risen driven forgotten".split(" "));
/** The actions said in a stretch of speech, in order (nouns: word numbers that are part of a thing's name, never actions): { at (its first word), main (the verb itself, after "were", "can"…),
 * end (its last word: "wiped out" ends on "out"), label (as an arrow shows it: "walk", "wiped out", "lays"), passive ("were
 * wiped out by…": the doer comes after "by"), be ("is", "are": says what something is, rather than what it does), relative
 * (describes the thing before it: "the plants that grow…") } */
function actions(raw, nouns){
  var ws = raw.map(said), n = ws.length, out = [];
  nouns = nouns || {};
  for (var i = 0; i < n; i++){
    // (a word inside a picture's name is part of it: "polar bears live", not "bears")
    if (nouns[i]) continue;
    // ("this caused…", "these look…": a verb right after "this")
    var own = finiteHere(ws, i) || BE[ws[i]] && i > 0 || i === 1 && /^(this|that|these|those)$/.test(ws[0]) && isVerb(ws[i]) && !/ing$/.test(ws[i]);
    // not "as long as", and not the thing right after an action ("need water")
    if (!own || ws[i - 1] === "as" || ws[i + 1] === "as" && /^(long|tall|big|small|fast|old|heavy|wide|deep|high|short)$/.test(ws[i]) ||
      out.length && out[out.length - 1].end === i - 1 && !BE[ws[i]] && !/^(and|or)$/.test(ws[i - 1])) continue;
    var m = i, be = false, passive = false;
    // past the helping words to the verb itself: "were wiped out", "can pull", "has lost", "also died" (but "has spines" is
    // having something)
    while (m + 1 < n && HELPER[ws[m]] && !DET[ws[m + 1]]){
      var h = ws[m], nx = ws[m + 1], part = PARTICIPLE[nx] || /(ed|en)$/.test(nx) && isVerb(nx);
      var ok = /^(has|have|had|having|get|gets|got|getting)$/.test(h) ? part || HELPER[nx] :
        // ("are living things": a describing word, not what they're doing)
        BE[h] ? part || /ing$/.test(nx) && isVerb(nx) && !DESCRIBING[nx] && !/^(living|interesting|amazing|exciting|boring|missing|growing|moving|flowing|running)$/.test(nx) || HELPER[nx] : isVerb(nx) || PARTICIPLE[nx] || HELPER[nx];
      if (!ok) break;
      m++;
    }
    // (it has to end on a verb: "are all around us" is being somewhere)
    if (m > i && !isVerb(ws[m]) && !PARTICIPLE[ws[m]]) m = i;
    var helpers = ws.slice(i, m);
    if (m === i && BE[ws[i]] || HELPER[ws[m]] && !isVerb(ws[m + 1] || "")) be = BE[ws[m]] || /'s$|'re$/.test(ws[m]);
    else if (helpers.some(function(h){ return BE[h] || /^(get|gets|got|getting|been|being)$/.test(h); }) && (/(ed|en)$/.test(ws[m]) || PARTICIPLE[ws[m]])) passive = true;
    var e = m;
    if (ENDS_VERB[ws[m + 1]]) e = m + 1;
    // "came up with", "ran out of"
    if (e > m && /^(with|of)$/.test(ws[e + 1] || "") && /^(up|out)$/.test(ws[e])) e++;
    var label = raw.slice(m, e + 1).join(" ").toLowerCase().replace(/[^a-z' -]/g, "").trim();
    var relative = i >= 2 && /^(that|which|who)$/.test(ws[i - 1]) && !DET[ws[i - 2]] && !SUBJECT[ws[i - 2]] && !AUX[ws[i - 2]] && !verbHere(ws, i - 2);
    out.push({ at: i, main: m, end: e, label: label, passive: passive, be: !!be, relative: relative });
    i = e;
  }
  return out;
}
/** a describing word ("cold", "huge", "blue"): a picture of it next to a thing is a quality, not something else */
function describing(w){ return !!DESCRIBING[said(w)]; }

// ---------- when ----------
// "65 million years ago", "in 1770", "on July fourth, 1776", "from 1939 to 1945", "during the ice age": when something
// happened. Not the classroom's time ("tomorrow", "this week"), a habit ("at night", "every year", "during the day") or an
// amount of time ("for four years").
var ERA = toSet(SPEECH.eras), MONTH = toSet(SPEECH.months);
var UNIT = toSet("second seconds minute minutes hour hours day days week weeks month months year years decade decades century centuries".split(" "));
var BIG = toSet("hundred hundreds thousand thousands million millions billion billions".split(" "));
var SMALL_NUM = toSet("a an one two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty seventy eighty ninety few several many some couple".split(" "));
var DECADE = toSet("tens twenties thirties forties fifties sixties seventies eighties nineties hundreds".split(" "));
function yearish(w){ return /^\d{3,4}s?$/.test(w) && +w.replace(/s$/, "") >= 100 && +w.replace(/s$/, "") <= 2100; }
/** The time phrases in a stretch of speech: [{ a, b (word numbers, b after the last), kind, short }]. kind: "ago" (65 million
 * years ago, a few days later), "year" (in 1770, the 1930s), "date", "span" (from 1939 to 1945), "era" (during the ice
 * age, after the war) or "then" (back then, at that time; shown in the caption only). short: how a time tag says it. */
function timePhrases(raw){
  raw = Array.isArray(raw) ? raw : String(raw).split(/\s+/).filter(Boolean);
  var ws = raw.map(function(w){ return said(w).replace(/'s$/, ""); }), n = ws.length, out = [];
  var plain = function(a, b){ return raw.slice(a, b).join(" ").replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "").replace(/[,;:]/g, ""); };
  for (var i = 0; i < n; i++){
    var w = ws[i], m = null;
    // ago / later: "(about) 65 million years ago", "millions of years later", "a long time ago", "long ago"
    var s0 = i, k = i;
    if (/^(about|around|nearly|almost|over|roughly|some)$/.test(w) || w === "more" && ws[i + 1] === "than") k += w === "more" ? 2 : 1;
    var q = k;
    while (q < n && (/^\d[\d,]*$/.test(ws[q]) || SMALL_NUM[ws[q]] || BIG[ws[q]] || ws[q] === "of" && BIG[ws[q - 1]])) q++;
    if (q > k && UNIT[ws[q]] && /^(ago|later|earlier|before|after)$/.test(ws[q + 1] || "") && !(ws[q + 1] === "after" && DET[ws[q + 2]] || ws[q + 1] === "before" && DET[ws[q + 2]])){
      m = { a: s0, b: q + 2, kind: "ago" };
    } else if (w === "a" && ws[i + 1] === "long" && ws[i + 2] === "time" && ws[i + 3] === "ago") m = { a: i, b: i + 4, kind: "ago" };
    else if (w === "long" && ws[i + 1] === "ago" && ws[i - 1] !== "how") m = { a: i, b: i + 2, kind: "ago" };
    else if (w === "back" && ws[i + 1] === "then" || w === "at" && ws[i + 1] === "that" && ws[i + 2] === "time" || w === "in" && ws[i + 1] === "those" && ws[i + 2] === "days")
      m = { a: i, b: i + (w === "back" ? 2 : 3), kind: "then" };
    // a span: "from 1939 to 1945", "between 1861 and 1865"
    else if ((w === "from" || w === "between") && yearish(ws[i + 1]) && /^(to|and|until|till)$/.test(ws[i + 2] || "") && yearish(ws[i + 3])) m = { a: i, b: i + 4, kind: "span", short: ws[i + 1] + "–" + ws[i + 3] };
    // a date: "(on) July fourth (,) 1776", "June 28th 1914"
    else if (MONTH[w] && w !== "may" || w === "may" && /^\d/.test(ws[i + 1] || "")){
      var e = i + 1;
      while (e < n && e - i <= 3 && (/^\d{1,2}(st|nd|rd|th)?$/.test(ws[e]) || /^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|twentieth|thirtieth)$/.test(ws[e]) || /^(twenty|thirty)$/.test(ws[e]))) e++;
      var yr = yearish(ws[e]) ? e : -1;
      if (e > i + 1 || yr > 0) m = { a: ws[i - 1] === "on" || ws[i - 1] === "in" ? i - 1 : i, b: yr > 0 ? yr + 1 : e, kind: "date" };
    }
    // a year or a decade: "in 1770", "around 1760", "in the 1930s", "in the early 19 hundreds", "in 509 BC"
    if (!m && /^(in|around|by|since|until|till|before|after|about|circa)$/.test(w)){
      var y = i + 1;
      if (ws[y] === "the") y++;
      if (/^(early|late|mid|middle)$/.test(ws[y] || "")) y++;
      if (yearish(ws[y]) || /^\d{2}$/.test(ws[y] || "") && DECADE[ws[y + 1] || ""]){
        var yb = y + 1;
        if (DECADE[ws[yb] || ""]) yb++;
        if (/^(bc|ad|bce|ce)$/.test(ws[yb] || "")) yb++;
        else if (/^(b|a)$/.test(ws[yb] || "") && /^(c|d)$/.test(ws[yb + 1] || "")) yb += 2;
        // not an amount: "in 1000 years", "about 4000 miles"
        if (!UNIT[ws[yb] || ""] && !/^(miles|dollars|people|feet|meters|kilometers|pounds|cents|percent|degrees|times)$/.test(ws[yb] || "")) m = { a: i, b: yb, kind: "year" };
      }
    }
    // a period or an event: "during the ice age", "after the war", "in the middle ages", "before the industrial revolution"
    if (!m && /^(during|after|before|since|until|in|throughout)$/.test(w) && ws[i + 1] === "the"){
      for (var z = i + 2; z < Math.min(n, i + 6); z++){
        if (ERA[ws[z]] && !(ws[z] === "end" || ws[z] === "beginning") || (ws[z] === "end" || ws[z] === "beginning") && ws[z + 1] === "of"){
          var zb = z + 1;
          if ((ws[z] === "end" || ws[z] === "beginning") && ws[z + 1] === "of"){ zb = z + 2; while (zb < n && zb < z + 6 && !/^(the|a|,)$/.test(ws[zb]) && !finiteHere(ws, zb)) zb++; if (ws[zb] === "the") { zb++; while (zb < n && zb < z + 7 && !finiteHere(ws, zb) && !/[,.]$/.test(raw[zb - 1])) zb++; } }
          // "during the day", "in the morning": a habit, not a time in history
          if (!/^(day|night|morning|afternoon|evening|week|summer|winter|spring|fall)$/.test(ws[i + 2])) m = { a: i, b: zb, kind: "era" };
          break;
        }
        if (finiteHere(ws, z) || /[,.;]$/.test(raw[z])) break;
      }
    }
    if (!m) continue;
    if (!m.short){
      var txt = plain(m.a, m.b);
      if (m.kind === "year") txt = txt.replace(/^(in|by|since|until|till|before|after|circa) (the )?/i, "").replace(/^(around|about) the /i, "$1 ").replace(/(\d{2}) (tens|twenties|thirties|forties|fifties|sixties|seventies|eighties|nineties)$/i, function(_, c, d){ return c + { tens: "10s", twenties: "20s", thirties: "30s", forties: "40s", fifties: "50s", sixties: "60s", seventies: "70s", eighties: "80s", nineties: "90s" }[d.toLowerCase()]; }).replace(/(\d{2}) hundreds$/i, "$100s").replace(/\b(b) (c)$/i, "BC").replace(/\b(a) (d)$/i, "AD");
      // "July fourth 1776" → "July 4, 1776"
      if (m.kind === "date") txt = txt.replace(/^(on|in) /i, "").replace(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|twentieth|thirtieth)\b/gi, function(o){
        return String(["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth"].indexOf(o.toLowerCase()) + 1 || (o.toLowerCase() === "twentieth" ? 20 : 30));
      }).replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, "$1").replace(/\b(\d{1,2}) (\d{3,4})$/, "$1, $2");
      m.short = txt;
    }
    out.push(m);
    i = m.b - 1;
  }
  return out;
}
/** is the piece nothing but a time phrase (and words like "okay", "so", "and")? its time phrase, or null */
function onlyTime(raw){
  raw = Array.isArray(raw) ? raw : String(raw).split(/\s+/).filter(Boolean);
  var ws = raw.map(said), k = 0, e = ws.length;
  while (k < e && /^(and|so|but|okay|ok|um|uh|that|this|it|was|well|yes|right|then|now)$/.test(ws[k])) k++;
  while (e > k && /^(too|okay|right|now|so|um|uh)$/.test(ws[e - 1])) e--;
  if (k >= e) return null;
  var t = timePhrases(raw.slice(k, e));
  return t.length === 1 && t[0].a === 0 && t[0].b === e - k ? t[0] : null;
}
/** a time or an amount, and nothing else: "about 4,000 miles", "three dollars", "65 million years" */
function onlyAmount(raw){
  raw = Array.isArray(raw) ? raw : String(raw).split(/\s+/).filter(Boolean);
  if (onlyTime(raw)) return true;
  var ws = raw.map(said).filter(Boolean), k = 0;
  if (/^(about|around|nearly|almost|over|roughly|only|just)$/.test(ws[k] || "")) k++;
  var q = k;
  while (q < ws.length && (/^\d[\d,.]*%?$/.test(ws[q]) || SMALL_NUM[ws[q]] || BIG[ws[q]] || ws[q] === "of" && BIG[ws[q - 1]])) q++;
  return q > k && q >= ws.length - 2 && (q === ws.length || /^(miles|dollars|cents|feet|foot|meters|kilometers|pounds|percent|degrees|inches|grams|kilograms|liters|people|times|seconds|minutes|hours|days|weeks|months|years|decades|centuries|a|per|each)$/.test(ws[q]) && (q + 1 === ws.length || /^(year|day|hour|second|minute|week|month|each|ago|later|old)$/.test(ws[q + 1])));
}

// ---------- a complete thought ----------
// A scene is read on its own, so its words must stand alone: a sentence, or a clause with its own subject and verb ("the
// dinosaurs died out"), an instruction or a question. Never a piece of one: "after getting hit by an asteroid", "because
// thick clouds trap the heat", "a giant ball of hot glowing gas", "takes about 165 years".
var SUB_CLAUSE = toSet(SPEECH.subClause);
var TRAILS = toSet(SPEECH.trailingClause);
var INVERTS = toSet(SPEECH.invertedVerbs);
var EVENT = toSet(SPEECH.eventNouns);
// the word that finishes a verb and can end a sentence: "get through", "stand out", "turn it off"
var ENDS_VERB = toSet(["through", "out", "up", "down", "off", "away", "back"]);
var FILLER = toSet(["and", "but", "so", "or", "plus", "also", "um", "uh", "well", "yes", "yeah", "oh", "hmm", "right", "alright", "anyway"]);
/** the words a thought starts with, past "okay so", "first", praise: their number */
function thoughtStart(raw, ws){
  var k = 0;
  for (var guard = 0; guard < 8 && k < ws.length; guard++){
    var pr = praiseAt(raw, ws, k);
    if (pr && k + pr < ws.length){ k += pr; continue; }
    if (FILLER[ws[k]] || STARTER[ws[k]] && ws[k] !== "remember" && ws[k] !== "let's" && !(ws[k] === "today" && (SUBJECT[ws[k + 1]] || AUX[ws[k + 1]] || CONTRACTED[ws[k + 1]]))){ k++; continue; }
    break;
  }
  return k;
}
// "is the", "made of", "and then the": stops before its idea. These end one, though: "get through", "think about that", "me
// too", "in between", "what can we do", "what time it is", "how bright the bulbs are"
function endsOpen(ws){
  var n = ws.length, last = ws[n - 1], before = ws[n - 2];
  if (n < 2 || !NO_END[last]) return false;
  if (ENDS_VERB[last] && verbHere(ws, n - 2)) return false;
  if (WH[ws[0]] && /^(do|does|did|is|are|was|were|be)$/.test(last) && n <= 6) return false;
  if (last === "between" && before === "in" || last === "too" && !DESCRIBING[before]) return false;
  if (last === "that" && /^(about|at|of|like|with|for|on|in|to|from|do|did|does|try|see|say|said|know|remember|hear|heard)$/.test(before)) return false;
  return !(/^(is|are|was|were)$/.test(last) && (SUBJECT[before] || WH[before] || /^(that|this)$/.test(before) ||
    ws.slice(Math.max(0, n - 6), n - 1).some(function(x){ return WH[x]; })));
}
/** Does a piece of speech stand alone as a complete thought? "" if it does, or what it needs:
 *   "open": the rest comes after it ("we're learning about the", "the warm surface")
 *   "leads": an opening clause or phrase waiting for its main clause ("if you mix red and blue", "after getting hit by an
 *     asteroid", "about 66 million years ago")
 *   "trails": it finishes what came before ("because thick clouds trap the heat", "which means cloth", "unless a force acts
 *     on it", "takes about 165 years")
 *   "bare": a thing or a list, with no verb ("a giant ball of hot glowing gas", "sleet or hail"), which may go with either */
function incomplete(text){
  var raw = Array.isArray(text) ? text : String(text).split(/\s+/).filter(Boolean), all = raw.map(said);
  var k = thoughtStart(raw, all);
  // praise on its own ("good morning everyone"): whole, and the board leaves it out
  if (k < all.length && praiseAt(raw, all, k) === all.length - k) return "";
  // "65 million years ago", "in 1770": when, without what happened
  if (onlyTime(raw)) return "time";
  raw = raw.slice(k);
  var ws = all.slice(k), n = ws.length;
  if (!n) return "";
  var last = ws[n - 1], end = /[.!?]["')\]]*$/.test(raw[n - 1]);
  if (!end && endsOpen(ws)) return "open";
  // a question: "what makes a planet", "does anyone know", "is one half bigger" (with punctuation, only with its question
  // mark: "The claim is your position, | what you're arguing for." describes it)
  var marked = /[.!?,;:]/.test(raw.join(" "));
  if (/\?["')\]]*$/.test(raw[n - 1]) || !marked && WH[ws[0]] && (AUX[ws[1]] || /'s$/.test(ws[1] || "") || finiteHere(ws, 1) || ws[1] === "many" || ws[1] === "much") ||
    AUX[ws[0]] && ws[0] !== "need" && (SUBJECT[ws[1]] || DET[ws[1]] || /^[A-Z]/.test(raw[1] || "") || /^(there|anyone|anybody|everyone|that|this)$/.test(ws[1] || ""))) return "";
  // its verbs, but not one that only describes a thing ("routes that connected China to Europe" has none of its own)
  var verbs = [], borrowed = false;
  for (var i = 0; i < n; i++){
    if (i === 0 && WH[ws[i]]) continue;
    // "these look like little striped clams": a verb right after "this", "these"…
    var own = finiteHere(ws, i) || i === 1 && /^(this|that|these|those)$/.test(ws[0]) && isVerb(ws[i]) && !/ing$/.test(ws[i]);
    // ("the opposite of that is a dictatorship": after "of", "like"…, "that" is the thing itself)
    if (own && i >= 2 && /^(that|which|who)$/.test(ws[i - 1]) && !DET[ws[i - 2]] && !SUBJECT[ws[i - 2]] && !AUX[ws[i - 2]] && !isVerb(ws[i - 2]) &&
      !(ws[i - 1] === "that" && /^(of|about|like|than|after|before|with|from|without)$/.test(ws[i - 2]))) {
      // the clause describes the thing before it; its verb counts only when the sentence's own verb is still to come
      continue;
    }
    // "…look brighter | and stand out", "the voltage | and current with the multimeter and compare how bright the bulbs are":
    // a verb right after "and", before any of the piece's own, is still the last one's, and so is what goes with it, until a
    // new subject
    if (own && !verbs.length && (i === 0 ? /^(and|or|but)$/.test(all[k - 1] || "") : /^(and|or|but)$/.test(ws[i - 1]))){ borrowed = true; continue; }
    if (own && borrowed && !verbs.length && !SUBJECT[ws[i - 1]] && !CONTRACTED[ws[i]] && !SUBJECT[ws[i]]) continue;
    if (own) verbs.push(i);
  }
  // after a comma, the main clause: "When the car stops, your body keeps moving"
  var mainAfterComma = function(from){
    for (var c = from; c < n - 1; c++) if (/[,;:]$/.test(raw[c]) && verbs.some(function(v){ return v > c; })) return true;
    return false;
  };
  var w0 = ws[0], w1 = ws[1] || "";
  if (marked && WH[w0] && w0 !== "how" && (verbs.length < 2 || n <= 6)) return "trails";
  // an opening clause with no main clause: "if you have a battery", "after getting hit by an asteroid", "because thick clouds
  // trap the heat". "After a few days the egg hatches", "after the asteroid belt come the giant planets" open with a time or
  // a place instead, and are whole.
  var clause = SUB_CLAUSE[w0] || /^(after|before|since|until|till)$/.test(w0) && (SUBJECT[w1] || /ing$/.test(w1) && isVerb(w1) ||
    DET[w1] && !TIME[ws[2] || ""] && !TIME[ws[3] || ""] && !EVENT[ws[2] || ""] && !EVENT[ws[3] || ""] && !ws.slice(2, 5).some(function(x, j){ return INVERTS[x] && DET[ws[j + 3] || ""]; }) && verbs.length === 1);
  if (w0 === "so" && w1 === "that") clause = true;
  if (clause){
    // two subjects with their verbs: "when Germany marched through Belgium to attack France Britain declared war" (but "when
    // you know how many times you want to repeat" is still one clause)
    var heads = verbs.filter(function(v){
      var p = ws[v - 1] || "";
      if (ws.slice(Math.max(0, v - 4), v - 1).some(function(x){ return WH[x]; })) return false;
      // ("…and factories that carbon goes into the air": "that carbon" is a subject too)
      return SUBJECT[p] || p === "there" || CONTRACTED[ws[v]] || /^[A-Z]/.test(raw[v - 1] || "") && v > 1 || v > 2 && DET[ws[v - 2]] && !DET[p] && !NO_END[ws[v - 3]] ||
        // "the areas of the two small squares add up"
        /[^s]s$/.test(p) && ws.slice(Math.max(1, v - 4), v - 1).some(function(x){ return DET[x]; }) && !/^(of|in|on|at|for|with|from|by)$/.test(ws[v - 2]);
    });
    // ("because…", "unless…" finish the sentence before them, unless a comma shows the main clause after: "Because it
    // rained, we stayed in")
    if (TRAILS[w0]) return mainAfterComma(1) ? "" : "trails";
    if (heads.length >= 2 || mainAfterComma(1)) return "";
    var mains = [];
    if (sentenceStarts(raw, null, mains).length || mains.length) return "";
    return "leads";
  }
  // "which means cloth", "who lived in Egypt", "that native fish depend on"
  if ((w0 === "which" || w0 === "who" || w0 === "whose") && (finiteHere(ws, 1) || AUX[w1] || ADVERB[w1])) return "trails";
  if (w0 === "that" && !AUX[w1] && !finiteHere(ws, 1) && verbs.length === 1 && /^(on|in|of|to|with|for|at|about|from|into)$/.test(last)) return "trails";
  // "to catch as much sunlight as possible": what for, but not what happens ("to find c, we take the square root" is whole)
  // (a verb describing a thing in it doesn't count: "to choose colors that look good together")
  // ("so to build 347" leads into "I need three flats"; "and to choose colors…" finishes the sentence before)
  // ("to be stored in supermarkets", "to have eaten": the word after "be" or "have" is the infinitive's own; "in order to…",
  // "so as to…" are the same)
  var ti = (w0 === "in" && w1 === "order" || w0 === "so" && w1 === "as") && ws[2] === "to" ? 2 : 0, tv = ws[ti + 1] || "";
  var tPart = /^(be|have|get|been)$/.test(tv) ? ti + 3 : ti + 2;
  // ("to be safe, wear goggles": an instruction after the comma is the main clause)
  var doAfter = raw.some(function(x, c){
    var v1 = ws[c + 1] || "", v2 = ws[c + 2] || "";
    return c < n - 1 && /[,;:]$/.test(x) && (IMPERATIVE[v1] || /^(let's|lets|please|don't|never|always)$/.test(v1) ||
      isVerb(v1) && !/(s|ed|ing)$/.test(v1) && (IMP_NEXT[v2] || OBJECT[v2] || DET[v2] || !!v2 && !isVerb(v2) && !AUX[v2]));
  });
  if (ws[ti] === "to" && (isVerb(tv) || /^(be|have|get)$/.test(tv)) && doAfter) return "";
  if (ws[ti] === "to" && (isVerb(tv) || /^(be|have|get)$/.test(tv)) && !verbs.some(function(v){ return v >= tPart && !/^(that|which|who)$/.test(ws[v - 1]) && !/^(that|which|who)$/.test(ws[v - 2] || ""); })) return /^(and|or|but)$/.test(all[k - 1] || "") ? "trails" : all[k - 1] === "so" && !end ? "leads" : "bare";
  // "takes about 165 years", "is the biggest planet", "gives off heat": what something does, without the something
  // (a verb in a clause of its own doesn't count: "released them when they got too big")
  var side = n;
  for (var q = 1; q < n; q++) if (SUB_CLAUSE[ws[q]] || /^(that|which|who|when|where)$/.test(ws[q])){ side = q; break; }
  // ("do not jump in after them": an instruction)
  if (verbs[0] === 0 && !IMPERATIVE[w0] && !(w0 === "do" && /^(not|never)$/.test(w1)) && (AUX[w0] && w0 !== "need" || /^[a-z]+(s|ed)$/.test(w0) && !/ss$/.test(w0) && !NOUNISH[w0] && !NOUNISH[w0.replace(/(es|s)$/, "")] &&
    !finiteHere(ws, 1) && !/^(and|or)$/.test(w1) && !verbs.some(function(v){ return v > 1 && v < side && !/^(and|or|that|who|which)$/.test(ws[v - 1]); }))) return "trails";
  // "…when it costs more to make things | if the price of oil": it ends on a clause still waiting for its verb
  for (var j = n - 2; j > 0 && n - j <= 8; j--){
    // ("…kinds of loops for loops and while loops": "while" names a thing there)
    if (!SUB_CLAUSE[ws[j]] || !(DET[ws[j + 1]] || SUBJECT[ws[j + 1]] || /^[A-Z]/.test(raw[j + 1] || ""))) continue;
    if (!verbs.some(function(v){ return v > j; }) && !/[,.;:!?]$/.test(raw[j - 1] || "")) return "open";
    break;
  }
  if (verbs.length) return "";
  // "and stand out": more of what the last one did
  if (borrowed && !IMPERATIVE[w0]) return "trails";
  // no verb: an instruction ("wiggle your fingers", "eyes up here", "goggles on") or "let's…" is whole
  if (/^(let's|lets|please|don't|never|always)$/.test(w0) || IMPERATIVE[w0] || isVerb(w0) && !/(s|ed|ing)$/.test(w0) && (IMP_NEXT[w1] || OBJECT[w1])) return "";
  if (n === 1) return "";
  // "Next, the fennec fox", "First, militarism": a heading for what comes
  if (k > 0 && /^(first|second|third|fourth|fifth|next|finally|lastly)$/.test(all[k - 1]) && n <= 5) return "";
  // "…to stop people | from escaping to the west": what the verb before it needs
  if (w0 === "from" && /ing$/.test(w1)) return "trails";
  // "…since 1958, | at a station on top of a volcano in Hawaii.": with its full stop, it closes the sentence before
  if (end && (LEAD_IN_START[w0] || /^(about|around)$/.test(w0))) return "trails";
  // "about 66 million years ago", "in 1775", "instead of one king": a time or a place that leads into what happens
  if ((LEAD_IN_START[w0] || INTRO_PREP[w0] || /^(about|around|nearly|almost)$/.test(w0)) && !(w0 === "like" || w0 === "of")) return "leads";
  if (/^(ago|later|earlier|before)$/.test(last) && ws.some(function(x){ return TIME[x]; })) return "leads";
  return "bare";
}
/** what the first piece of a stretch of speech needs, before it is mended: "trails" and "bare" pieces go with what was said
 * before them */
function opening(text){
  var words = String(text).split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  var s = sentenceStarts(words)[0] || words.length;
  return incomplete(splitLong(words.slice(0, s))[0]);
}
/** its last piece, before it is mended: "people stopped buying things | when people stopped buying" may go on */
function closing(text){
  var words = String(text).split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  var starts = sentenceStarts(words), from = starts.length ? starts[starts.length - 1] : 0, parts = splitLong(words.slice(from));
  return parts[parts.length - 1].join(" ");
}

/** Pieces of one stretch of speech that aren't whole thoughts go with the piece they belong to: "the dinosaurs died out" +
 * "after getting hit by an asteroid", "about 66 million years ago" + "the dinosaurs died out". */
function mend(parts){
  var stop = function(x){ return /[.!?]["')\]]*$/.test(x[x.length - 1]); };
  var p = parts.map(function(x){ return x.slice(); });
  for (var guard = 0; guard < 40 && p.length > 1; guard++){
    var joined = false;
    for (var i = 0; i < p.length && !joined; i++){
      var need = incomplete(p[i]);
      if (!need) continue;
      var prev = i > 0 ? p[i - 1] : null, next = i < p.length - 1 ? p[i + 1] : null;
      // a time goes with what happened then (never on its own, even across a full stop): a comma after it opens the next
      // sentence, a full stop closes the one before; first in what was said, it opens the next; otherwise one that says
      // how long ago ("65 million years ago") finishes the sentence before, and one that says when ("in 1770", "during the
      // ice age") opens the next, unless that sentence already has a time of its own
      if (need === "time"){
        var tp = onlyTime(p[i]), lastTok = p[i][p[i].length - 1], hasTime = function(x){ return !!x && timePhrases(x).length > 0; };
        var ahead = /,$/.test(lastTok) ? !!next : stop(p[i]) ? !prev : !prev ? !!next : !next ? false :
          hasTime(prev) ? true : hasTime(next) ? false : !(tp.kind === "ago" || tp.kind === "then");
        if (!ahead && !prev && !next) continue;
        var t2 = ahead ? (next ? 1 : -1) : (prev ? -1 : 1), a2 = t2 < 0 ? i - 1 : i;
        p.splice(a2, 2, p[a2].concat(p[a2 + 1]));
        joined = true;
        continue;
      }
      // a full stop said where it ends: whole as said ("Great.", "Mercury, Venus, Earth.")
      if (need !== "open" && stop(p[i]) && (i === 0 || stop(p[i - 1]))) continue;
      // the next piece starts a sentence of its own ("okay", "now", praise, a question): not a main clause for this one
      var nw = next ? next.map(said) : [], nk = 0;
      while (nk < nw.length && /^(so|then|now|and|but|um|uh)$/.test(nw[nk])) nk++;
      var nextMain = next && thoughtStart(next, nw) === nk && !incomplete(next) && !WH[nw[nk]] && !(AUX[nw[nk]] && SUBJECT[nw[nk + 1]]);
      var to = need === "open" ? (next ? 1 : 0) : need === "trails" ? (prev ? -1 : 0) :
        need === "leads" ? (nextMain ? 1 : prev ? -1 : 0) :
        // a thing with no verb: first in what was said, it leads into the next ("about 66 million years ago | the dinosaurs
        // died out"); after something, it finishes it ("the sun is a star | a giant ball of hot glowing gas")
        (i === 0 && nextMain ? 1 : prev ? -1 : next ? 1 : 0);
      // a full stop closes a sentence: nothing joins across it ("…looking for invaders. | Some white blood cells," waits for
      // the rest of its own sentence)
      if (to < 0 && stop(prev)) to = next && !stop(p[i]) && need !== "trails" ? 1 : 0;
      else if (to > 0 && stop(p[i])) to = prev && !stop(prev) ? -1 : 0;
      if (!to) continue;
      var a = to < 0 ? i - 1 : i;
      p.splice(a, 2, p[a].concat(p[a + 1]));
      joined = true;
    }
    if (!joined) break;
  }
  // too long to read at once (a run-on the words couldn't split, or pieces joined): split again where both sides are whole
  var out = [];
  p.forEach(function(x){ halve(x).forEach(function(y){ out.push(y); }); });
  return out;
}
var LONG = 22;
/** a run of words too long to read as one scene (more than LONG), cut where both sides are whole thoughts, and again if
 * a side is still too long */
function halve(words){
  if (words.length <= LONG) return [words];
  var ws = words.map(said), best = -1;
  var whole = function(k){ return k >= 4 && words.length - k >= 4 && !incomplete(words.slice(0, k)) && !incomplete(words.slice(k)); };
  var nearer = function(k){ return best < 0 || Math.abs(k - words.length / 2) < Math.abs(best - words.length / 2); };
  // where a clause starts, the cut nearest the middle; failing that, anywhere a new one could start ("…declared war on
  // Germany in about a week | all the major powers were at war")
  clauseStarts(words).forEach(function(k){ if (whole(k) && nearer(k)) best = k; });
  if (best < 0) for (var k = 4; k < words.length - 3; k++){
    var w = ws[k];
    if (NO_END[ws[k - 1]] || w === "each" && ws[k + 1] === "other" || !(DET[w] || SUBJECT[w] || CONTRACTED[w] || STARTER[w] || IMPERATIVE[w] || /^[A-Z]/.test(words[k]))) continue;
    if (whole(k) && nearer(k)) best = k;
  }
  return best < 0 ? [words] : halve(words.slice(0, best)).concat(halve(words.slice(best)));
}

/** A stretch of speech as separate ideas: its sentences, and a long sentence's clauses, each a whole thought. */
function splitSpoken(text){
  var words = String(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  var starts = sentenceStarts(words).concat(words.length), out = [], from = 0;
  starts.forEach(function(s){
    splitLong(words.slice(from, s)).forEach(function(p){ if (p.length) out.push(p); });
    from = s;
  });
  return mend(out).map(function(p){ return p.join(" "); });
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
  // "… | because thick clouds trap the heat", "… | unless a force acts on it", "… | such as corn and wheat"
  if (ws.length >= 2 && (TRAILS[ws[0]] && ws[0] !== "since" || ws[0] === "such" && ws[1] === "as" || /^(including|especially|except)$/.test(ws[0]))) return true;
  if (!ws.length || ws.length > 4) return false;
  if (ws.some(function(w){ return SUBJECT[w] || AUX[w] || CONTRACTED[w]; })) return false;
  return /^(and|or|nor)$/.test(ws[0]) || ws.length >= 3 && /^(and|or)$/.test(ws[ws.length - 2]);
}
export { actions, clauseStarts, closing, continues, describing, incomplete, isVerb, leadsIn, onlyAmount, onlyTime, opening, praiseAt, said, splitSpoken, talkSubject, timePhrases };
