// Word cards: the key point in words when a sentence has nothing to picture, with a label for what kind of thing was said.
import { emptyScene } from "./analyze.js"
import { DIAGRAMS } from "./diagrams/registry.js"
import { allItems, cap, conceptFor, normalize, trimPunct } from "./lookup.js"
import { keyMarks, makeContext } from "./keywords.js"
import { clauseStarts, incomplete, onlyAmount, praiseAt, said as said1 } from "./speech.js"
import { INK, circ, esc, f, pth, rct, sub } from "./primitives.js"
import { el, iconArt } from "./render.js"
import { contextual, senseOf } from "./senses.js"
import { toSet } from "./sets.js"
import CARDS from "./words/word-cards.json" with { type: "json" }

// ---------- word cards ----------
// A sentence with nothing to picture ("A hypothesis is an educated guess…", "Always check your answer") still gets a card in
// the storyboard: its key point in a few words, the key words in bold, and a small label for what kind of thing was said
// (a question, something to do, something to remember, a key word, the topic). So the lesson has no gaps.
function cw(t){ return String(t).toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z0-9'-]/g, "").replace(/^['-]+|['-]+$/g, ""); }
// words that carry no idea of their own: shown lighter, and a card needs at least one word that isn't one of these
var WC_STOP = toSet(CARDS.stop);
// praise and classroom management: a sentence made only of these needs no card ("Great job, that's exactly right")
var WC_LIGHT = toSet(CARDS.light);
// said at the start of a sentence just to keep talking; dropped from the card
var WC_LEAD = toSet(CARDS.lead);
var CARD_SIGNPOST = new RegExp("^(" + CARDS.signposts.join("|") + ")$");
// dropped at the start only when a comma follows ("Everyone, look up here"), since "Everyone makes mistakes" means it
var WC_LEAD_COMMA = toSet(CARDS.leadComma);
var WC_STEP = CARDS.step;
var WC_TAIL = toSet(CARDS.tail);
var WC_TAIL_COMMA = toSet(CARDS.tailComma);
var WC_TOPIC_VERB = toSet(CARDS.topicVerb);
var WC_IMP = toSet(CARDS.imp);
// "Research shows…", "Practice makes…": a word that could be an instruction, followed by a verb, starts a statement instead
var WC_STATE_NEXT = toSet(CARDS.stateNext);
var WC_NOT_IMP_NEXT = toSet(CARDS.notImpNext);
var WC_WH = toSet(CARDS.wh);
var WC_AUX = toSet(CARDS.aux);
var WC_AUX_SUBJ = toSet(CARDS.auxSubj);
var WC_NOT_TERM = toSet(CARDS.notTerm);
var WC_DET = toSet(CARDS.det);
var WC_HEDGE = toSet(CARDS.hedge);
var WC_ADJ_ONLY = toSet(CARDS.adjOnly);
var WC_KINDS = {
  question: { label: "Question", color: "#2F6E9E" },
  todo: { label: "To do", color: "#2F7553" },
  remember: { label: "Remember", color: "#94650B" },
  important: { label: "Important", color: "#94650B" },
  means: { label: "Key word", color: "#B0472D" },
  example: { label: "Example", color: "#B0472D" },
  topic: { label: "Topic", color: "#5B4F9A" },
  idea: { label: "Key idea", color: "#6B6156" }
};

// Read one sentence for its key point. Returns null when there is nothing worth a card.
function keyPoint(text, opt){
  opt = opt || {};
  var raw = String(text).split(/\s+/).filter(Boolean);
  var w = raw.map(cw), n = raw.length, s = 0, e = n, tag = "", kind = "idea", term = null, s0 = -1;
  if (!n) return null;
  var endQ = /\?["')\]]*$/.test(raw[n - 1]);
  var comma = function(i){ return /[,;:]["')\]]*$/.test(raw[i] || ""); };
  var at = function(i, list){ for (var k = 0; k < list.length; k++) if (w[i + k] !== list[k]) return false; return true; };
  // 1. the openings people use to keep talking, and the step words that say where this sits in a sequence
  for (var guard = 0; guard < 12 && s < e; guard++){
    var x = w[s];
    if (!x){ s++; continue; }
    if (WC_LEAD[x] && !(x === "well" && /'/.test(raw[s]))){ s++; continue; }
    if (WC_LEAD_COMMA[x] && (comma(s) || WC_LEAD[w[s + 1]] || w[s + 1] === "today" || w[s + 1] === "we're" || w[s + 1] === "let's")){ s++; continue; }
    if (at(s, ["all", "right"]) || at(s, ["quick", "review"]) || at(s, ["quick", "check"]) || ((at(s, ["you", "know"]) || at(s, ["i", "mean"]) || at(s, ["you", "guys"])) && comma(s + 1))){ s += 2; continue; }
    if (s0 < 0 && (WC_STEP[x] || x === "today" || x === "after" || x === "to")) s0 = s;
    if (!tag && WC_STEP[x] && !(x === "second" && !comma(s)) && !(x === "next" && (w[s + 1] === "week" || w[s + 1] === "time" || w[s + 1] === "year"))){ tag = WC_STEP[x]; s++; continue; }
    if (!tag && (at(s, ["after", "that"]) || at(s, ["to", "start"]) || at(s, ["to", "begin"]))){ tag = w[s] === "after" ? "Next" : "First"; s += 2; continue; }
    if (x === "today" && !WC_AUX[w[s + 1]]){ tag = tag || "Today"; s++; continue; }
    break;
  }
  var lead = s0 >= 0 ? s0 : s;
  // 2. the endings that only keep the class with you
  while (e - 1 > s && (WC_TAIL[w[e - 1]] || ((WC_TAIL_COMMA[w[e - 1]] || w[e - 1] === "right") && comma(e - 2)) || (w[e - 1] === "now" && e - s > 4))) e--;
  if (e - 2 > s && ((at(e - 2, ["you", "know"]) && comma(e - 3)) || at(e - 2, ["for", "me"]) || at(e - 2, ["real", "quick"]))) e -= 2;
  // "…way more than what you bought so": a joining word left at the end
  while (e - 1 > s && /^(so|and|but|or|then|because)$/.test(w[e - 1])) e--;
  if (e - s < 1) return null;
  // a time or an amount alone says nothing on its own: "65 million years ago", "about 4,000 miles"
  if (onlyAmount(raw.slice(s, e))) return null;
  // 3. what kind of thing was said
  var x0 = w[s], x1 = w[s + 1] || "";
  if (endQ || (WC_WH[x0] && !(x0 === "how" && x1 === "to")) || (WC_AUX[x0] && WC_AUX_SUBJ[x1])) kind = "question";
  if (kind === "idea"){
    var rem = at(s, ["remember", "that"]) ? 2 : at(s, ["don't", "forget", "that"]) ? 3 : at(s, ["keep", "in", "mind", "that"]) ? 4 :
      at(s, ["don't", "forget", "to"]) ? 3 : at(s, ["remember", "to"]) ? 2 : at(s, ["don't", "forget"]) ? 2 : at(s, ["keep", "in", "mind"]) ? 3 :
      x0 === "remember" && x1 ? 1 : 0;
    if (rem){ kind = "remember"; s += rem; }
  }
  if (kind === "idea"){
    // "Today we're going to talk about theme", "Let's look at this word problem", "Our topic is erosion"
    var t = s;
    if (w[t] === "let's" || w[t] === "lets") t++;
    else {
      if (/^(we're|we|i'm|i|we'll|i'll)$/.test(w[t] || "")) t++;
      if (w[t] === "are" || w[t] === "am" || w[t] === "will") t++;
      if (w[t] === "going" && w[t + 1] === "to") t += 2; else if (w[t] === "gonna") t++;
    }
    if (t > s && (w[t] === "go" || w[t] === "going") && w[t + 1] === "over"){ term = nounPhrase(t + 2, e); if (term) kind = "topic"; }
    else if (t > s && WC_TOPIC_VERB[w[t]]){
      var p = t + 1;
      if (w[p] === "you" || w[p] === "us") p++;
      if (/^(about|at|on|with)$/.test(w[p] || "")) p++;
      else if (w[t] !== "learn" && w[t] !== "learning" && w[t] !== "study" && w[t] !== "studying" && w[t] !== "review" && w[t] !== "reviewing" && w[t] !== "practice" && w[t] !== "practicing" && w[t] !== "cover" && w[t] !== "covering" && w[t] !== "explore" && w[t] !== "exploring" && w[t] !== "discuss" && w[t] !== "discussing" && w[t] !== "read" && w[t] !== "reading") p = -1;
      if (p > 0) term = nounPhrase(p, e);
      if (term) kind = "topic";
    }
    var o = s;
    if (!term && /^(our|today's|this)$/.test(w[o] || "") && /^(topic|lesson|unit|focus)$/.test(w[o + 1] || "")){
      o += 2;
      while (/^(for|this|the|today|week|unit|month)$/.test(w[o] || "")) o++;
      if (w[o] === "is" && (w[o + 1] === "about" || w[o + 1] === "on")) o++;
      if (w[o] === "is" || w[o] === "about" || w[o] === "on"){ term = nounPhrase(o + 1, e); if (term) kind = "topic"; }
    }
  }
  if (kind === "idea" || kind === "remember"){
    // "You need to …", "I want you to …", "Make sure you …", "You only change one variable", "Underline what the question asks"
    var strong = [["i", "want", "you", "to"], ["i", "need", "you", "to"], ["i'd", "like", "you", "to"], ["you", "need", "to"],
      ["you", "have", "to"], ["you've", "got", "to"], ["you", "should"], ["you", "must"], ["you're", "going", "to"], ["you", "are", "going", "to"],
      ["make", "sure", "that", "you"], ["make", "sure", "you"], ["make", "sure", "to"], ["be", "sure", "to"], ["go", "ahead", "and"], ["please"],
      ["we", "need", "to"], ["we", "have", "to"]];
    var weak = [["try", "to"], ["let's"], ["lets"], ["you", "can"], ["you", "will"], ["you'll"]];
    // match a frame, letting "also", "all", "really"… sit inside it; returns how many words it took
    var frame = function(list){
      var i = s, k = 0;
      while (k < list.length && i < e){
        if (w[i] === list[k]){ i++; k++; continue; }
        if (k > 0 && /^(also|all|really|just|now|then|first|still|definitely|each|both)$/.test(w[i])){ i++; continue; }
        return 0;
      }
      return k === list.length ? i - s : 0;
    };
    var hit = 0;
    for (var q = 0; q < strong.length && !hit; q++){ var fl = frame(strong[q]); if (fl && w[s + fl] && !WC_STOP[w[s + fl]] || fl && WC_IMP[w[s + fl]]) hit = fl; }
    for (var q2 = 0; q2 < weak.length && !hit; q2++){ var fw = frame(weak[q2]); if (fw && WC_IMP[w[s + fw]]) hit = fw; }
    if (!hit && w[s] === "you" && WC_IMP[w[s + 1]] && !WC_NOT_IMP_NEXT[w[s + 2]] && !WC_STATE_NEXT[w[s + 2]]) hit = 1;
    if (!hit && w[s] === "you" && /^(only|just|always|never|also|then|first|now)$/.test(w[s + 1] || "") && WC_IMP[w[s + 2]]) hit = 1;
    if (hit){ s += hit; if (kind === "idea") kind = "todo"; }
    else if (kind === "idea" && WC_IMP[w[s]] && !WC_NOT_IMP_NEXT[w[s + 1]] && !WC_STATE_NEXT[w[s + 1]] && w[s] !== "only" && w[s] !== "just" && w[s] !== "always" && w[s] !== "never") kind = "todo";
    else if (kind === "idea" && /^(always|never)$/.test(w[s]) && WC_IMP[w[s + 1]]) kind = "todo";
  }
  var mean = null;
  if (kind === "idea"){
    for (var cc = s; cc < e - 1 && !term; cc++){
      // "That's an example of dramatic irony": "one example of personification" in a list of things to find is not one
      var ex = w[cc] === "of" && /^(example|examples)$/.test(w[cc - 1] || "") && /^(is|are|was|that's|it's|this's|that|this|it)$/.test(w[cc - 3] || w[cc - 2] || "");
      if (!(w[cc] === "called" || (w[cc] === "as" && w[cc - 1] === "known") || ex)) continue;
      var ta = cc + 1;
      while (ta < e && WC_DET[w[ta]]) ta++;
      if (e - ta < 1 || e - ta > 4 || !termOk(ta, e)) continue;
      // "robots called rovers to explore Mars": the name is "rovers", and the sentence goes on, so it isn't naming a term
      var goesOn = false;
      for (var tq0 = ta + 1; tq0 < e; tq0++) if (/^(to|that|which|who|because|for|in|on|at|from|with|and|but|so|when|if)$/.test(w[tq0])) goesOn = true;
      if (goesOn) continue;
      var mb = cc - (w[cc] === "as" || ex ? 1 : 0);
      while (mb > s && /^(is|are|was|were|also|which|that|this|it|it's|that's|a|an|the|sometimes|often|usually|now|known|called|example|examples|one|just)$/.test(w[mb - 1])) mb--;
      term = { a: ta, b: e };
      if (mb - s >= 2 && hasContent(s, mb)) mean = { a: s, b: mb };
      kind = ex ? "example" : "means";
    }
  }
  if (kind === "idea"){
    // "A hypothesis is an educated guess…", "Democracy means people choose their leaders", "This idea is really important"
    for (var c = s + 1; c <= Math.min(s + 5, e - 2); c++){
      var cv = w[c];
      if (!(cv === "is" || cv === "are" || cv === "means" || cv === "mean" || (cv === "refers" && w[c + 1] === "to") || (cv === "stands" && w[c + 1] === "for"))) continue;
      var x2 = w[c + 1] === "called" ? "called" : "";
      var ts = s;
      while (ts < c && WC_DET[w[ts]]) ts++;
      if (at(ts, ["idea", "of"]) || at(ts, ["concept", "of"]) || at(ts, ["word"]) && c - ts > 1) ts += w[ts] === "word" ? 1 : 2;
      if (ts >= c || WC_NOT_TERM[w[ts]] || !termOk(ts, c)) break;
      var named = true;
      for (var tq = ts + 1; tq < c; tq++) if (WC_NOT_TERM[w[tq]] || WC_DET[w[tq]]) named = false;
      if (!named) break;
      var ys = c + 1 + (cv === "refers" || cv === "stands" ? 1 : 0) + (x2 ? 1 : 0);
      while (ys < e && (WC_HEDGE[w[ys]] || w[ys] === "of")) ys++;
      if (/^(really|very|so|super|extremely|pretty)$/.test(w[ys] || "") && /^(important|key|essential|crucial)$/.test(w[ys + 1] || "")) ys++;
      if (/^(important|key|essential|crucial)$/.test(w[ys] || "")){ kind = "important"; term = { a: ts, b: c }; break; }
      var defines = cv !== "is" && cv !== "are";
      if (defines && w[ys] === "that") ys++;
      // "X is …" defines X only when a thing follows, not "is full of tension", "is that…", "is going to…"
      if (!defines && (/^(that|because|why|not|going|able|also|still|now|here|there|in|on|at|from|by|with|for)$/.test(w[ys] || "") || /ing$/.test(w[ys] || "") || adjOnly(ys))) break;
      if (x2){ term = { a: ys, b: e }; mean = { a: ts, b: c }; }
      else { term = { a: ts, b: c }; mean = { a: ys, b: e }; }
      while (mean.a < mean.b && WC_DET[w[mean.a]] && mean.b - mean.a > 2) mean.a++;
      if (term.b - term.a > 4 || mean.b - mean.a < 2 || !hasContent(mean.a, mean.b) || !termOk(term.a, term.b)) { term = null; mean = null; break; }
      kind = "means";
      break;
    }
  }
  if (kind === "idea" && /\b(important|on the test|on the quiz|on the exam|pay attention|don't forget|due (on|by|tomorrow|next|this|monday|tuesday|wednesday|thursday|friday))\b/i.test(raw.slice(s, e).join(" "))) kind = "remember";

  function hasContent(a, b){ for (var k = a; k < b; k++) if (w[k] && !WC_STOP[w[k]]) return true; return false; }
  // "is full of tension", "is different from", "is hot": a description, not a definition ("are different versions of…" is one)
  function adjOnly(i){
    if (/^(very|so|too|not|usually|more|less)$/.test(w[i] || "")) return true;
    return !!WC_ADJ_ONLY[w[i]] && (i + 1 >= e || /^(of|to|from|than|and|or|for|in|on|at|with|by|as|because|when|if|but|enough|tomorrow|today)$/.test(w[i + 1]));
  }
  // a word big enough to stand alone on a card: not "b", not "this"
  function termOk(a, b){ for (var k = a; k < b; k++) if (w[k] && !WC_STOP[w[k]] && !WC_LIGHT[w[k]] && w[k].length >= 3) return true; return false; }
  function nounPhrase(a, b){
    while (a < b && (WC_DET[w[a]] || /^(few|several|all|both|more|another)$/.test(w[a]))) a++;
    // "a few literary devices before we read act two" → "literary devices"
    for (var cut2 = a + 1; cut2 < b; cut2++) if (/^(before|after|when|while|because|so|since|until|if|and|then)$/.test(w[cut2])){ b = cut2; break; }
    while (b > a && /^(today|together|now|tomorrow|first|again|next)$/.test(w[b - 1] || "")) b--;
    if (b > a + 1 && /^(this|next)$/.test(w[b - 2]) && /^(week|morning|afternoon|year|unit|time)$/.test(w[b - 1])) b -= 2;
    if (b <= a || b - a > 6 || !hasContent(a, b)) return null;
    return { a: a, b: b };
  }

  // 4. the words to show: long sentences keep their first clause or two
  var MAX = 22;
  var body = term ? mean : { a: s, b: e };
  var cut = false;
  if (body && body.b - body.a > MAX){
    // where a whole thought ends: never mid-clause ("…in about a…"); up to 30 words rather than that
    var best = -1, rw = raw.slice(body.a, body.b);
    clauseStarts(rw).forEach(function(k2){ if (k2 >= 5 && k2 <= MAX && !incomplete(rw.slice(0, k2))) best = body.a + k2; });
    if (best < 0) for (var k2 = body.a + 4; k2 < body.a + MAX; k2++){
      if ((comma(k2) || /^(because|which|but|so|while|although|when|if)$/.test(w[k2 + 1] || "")) && !incomplete(raw.slice(body.a, k2 + 1))) best = k2 + 1;
    }
    if (best > 0 || body.b - body.a > 30){ body = { a: body.a, b: best > 0 ? best : body.a + MAX }; cut = true; }
  }
  function toks(r){
    var out = [];
    for (var k3 = r.a; k3 < r.b; k3++){
      var tx = raw[k3].replace(/^["'([“‘]+/, "");
      if (k3 === r.b - 1) tx = tx.replace(/[.!?;:,"')\]”’]+$/, "");
      if (!tx) continue;
      out.push({ t: tx, k: !!w[k3] && !WC_STOP[w[k3]] && !WC_LIGHT[w[k3]], at: k3 });
    }
    if (out.length) out[0].t = out[0].t.charAt(0).toUpperCase() + out[0].t.slice(1);
    return out;
  }
  var main = term ? toks(term) : null, words = body ? toks(body) : [];
  if (main) main.forEach(function(tk){ tk.k = true; });
  if (words.length && cut) words[words.length - 1].t += "…";
  if (words.length && kind === "question" && !cut) words[words.length - 1].t += "?";
  if (words.length && !main) words[0].t = words[0].t.charAt(0).toUpperCase() + words[0].t.slice(1);
  if (main && main.length && kind !== "topic") main[0].t = main[0].t.charAt(0).toUpperCase() + main[0].t.slice(1);
  // under a big word, the meaning reads on from it in lower case, unless it starts with a name ("Juliet", "DNA")
  if (main && words.length && !(words[0].at > 0 && /^[A-Z]/.test(raw[words[0].at])) && !/^[A-Z0-9]{2,}/.test(words[0].t) && !/^I\b/.test(words[0].t)) words[0].t = words[0].t.charAt(0).toLowerCase() + words[0].t.slice(1);

  // 5. is there anything here? Praise and "okay, let's go" need no card; live talk asks for a little more.
  var all = (main || []).concat(words), keyN = all.filter(function(tk){ return tk.k; }).length;
  var light = all.every(function(tk){ var z = cw(tk.t); return WC_STOP[z] || WC_LIGHT[z] || !z; });
  // …but a thinking prompt made of small words still counts in a lesson: "How do you know?", "Think about what you already know"
  var prompt = !opt.live && all.length >= 4 && (kind === "todo" || (kind === "question" && WC_WH[w[s]])) && !all.some(function(tk){ return WC_LIGHT[cw(tk.t)]; });
  if (light && !prompt) return null;
  // signposts and praise that only keep the class with you: "here's the key idea", "quick check", "let's review", "I heard
  // lots of great answers"
  var said = raw.slice(lead, e).join(" ").toLowerCase().replace(/[^a-z' ]/g, "").trim();
  if (CARD_SIGNPOST.test(said)) return null;
  // praise, with the name of who earned it: "Wow, Mia!", "Good catch, Leo", "Great question, Marcus"
  var pr = raw.slice(lead, e), prw = pr.map(said1);
  if (pr.length && praiseAt(pr, prw, 0) === pr.length) return null;
  if (opt.live && !main && keyN < (kind === "idea" || (kind === "question" && !WC_WH[w[s]]) ? 2 : 1)) return null;
  // a card in the sentence's own words says a whole thought, never a piece of one: "to be stored in supermarkets", "which are
  // stored in supermarkets", "after the rain stops" go with the sentence they belong to, or get no card (a card built around
  // a term, "Key word: photosynthesis", is whole already)
  var need = main ? "" : incomplete(raw.slice(0, e));
  // (a list of terms, with no verb, is one: "militarism, alliances, imperialism and nationalism")
  var list = need === "bare" && /\b(and|or)\b|,/.test(raw.slice(s, e).join(" ")) &&
    !w.slice(s, e).some(function(z){ return WC_DET[z] || /^(of|in|on|at|to|for|with|from|by|into|about|as)$/.test(z); });
  if (need && !list) return null;
  if (!keyN) all.forEach(function(tk){ tk.k = true; });
  return { kind: kind, tag: tag, main: main, words: words, first: all.length ? Math.min.apply(null, all.map(function(tk){ return tk.at; })) : 0, raw: raw, lead: lead, e: e, allKey: !keyN };
}
// The same sentence as plain text, with the openings and endings that only keep people listening taken off.
function plainKeyPoint(kp){ return (kp.main || []).concat(kp.words).map(function(tk){ return tk.t; }).join(" "); }
function tidySentence(raw){
  var kp = keyPoint(raw.join(" "));
  if (!kp) return raw.length ? cap(trimPunct(raw.join(" "))) : "";
  var t = trimPunct(raw.slice(kp.lead, kp.e).join(" "));
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}

/** opt.live: a phrase said in Just talk (asks for a little more before it makes a card). opt.lesson: what the lesson around
 * the sentence says about its words (lessonContext), so the right ones are bold. opt.card: the teacher's own words for the
 * card, { text, bold: [words to show in bold] }, written before class; the card keeps its label ("Remember", "Key word"). */
function wordScene(text, opt){
  opt = opt || {};
  if (opt.card) return ownCard(text, opt.card);
  var kp = keyPoint(text, opt);
  if (!kp) return emptyScene();
  var sc = emptyScene(), say = plainKeyPoint(kp);
  sc.show = true;
  sc.words = kp;
  keyMarks(kp, opt.lesson || null);
  kp.pics = cardPictures(kp);
  sc.verbAt = kp.first;
  sc.setting = "words";
  var K = WC_KINDS[kp.kind];
  sc.words.label = kp.kind === "topic" && kp.tag === "Today" ? "Today" : kp.tag && (kp.kind === "idea" || kp.kind === "todo") ? kp.tag : K.label;
  sc.words.say = (sc.words.label ? sc.words.label + ": " : "") + say;
  sc.words.sig = "w:" + say.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  // a big word or two on the card leaves room under it for the whole sentence
  var full = tidySentence(kp.raw);
  sc.caption = kp.main && !kp.words.length && full.split(" ").length <= 16 && full.toLowerCase() !== say.toLowerCase() ? full : "";
  return sc;
}

// A card with the teacher's own words: it appears as the sentence starts, and a word of it the sentence says (with its
// picture, if it's bold) is marked when it's said. The teacher's bold words get the pictures.
function ownCard(text, card){
  var words = String(card.text || "").split(/\s+/).filter(Boolean);
  if (!words.length) return emptyScene();
  var kp = keyPoint(text) || { kind: "idea", tag: "", raw: String(text).split(/\s+/), first: 0, lead: 0, e: 0 };
  var bold = {};
  (card.bold || []).forEach(function(w){ bold[normalize(w)] = 1; });
  kp.main = null;
  kp.own = true;
  kp.cardRaw = words;
  var said = kp.raw.map(normalize), used = {};
  kp.words = words.map(function(t, i){
    var x = cw(t), nx = normalize(t), j = nx ? said.findIndex(function(w, k){ return w === nx && !used[k]; }) : -1;
    if (j >= 0) used[j] = 1;
    return { t: t, k: !!x && !WC_STOP[x], b: !!nx && !!bold[nx], at: j >= 0 ? Math.max(j, kp.first) : kp.first, ci: i };
  });
  kp.pics = cardPictures(kp);
  var sc = emptyScene(), say = words.join(" ");
  sc.show = true;
  sc.words = kp;
  sc.verbAt = kp.first;
  sc.setting = "words";
  var K = WC_KINDS[kp.kind];
  kp.label = kp.kind === "topic" && kp.tag === "Today" ? "Today" : kp.tag && (kp.kind === "idea" || kp.kind === "todo") ? kp.tag : K.label;
  kp.say = (kp.label ? kp.label + ": " : "") + say;
  kp.sig = "w:" + say.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  return sc;
}

// The words a scene puts in front of the class: its picture labels, a diagram's title and parts, a word card's key words.
// Lower case and singular, so "electron" and "electrons" count as the same word.
function wcStem(x){ return x.length > 4 && /(ss|us|is)$/.test(x) ? x : x.length > 4 && /(ches|shes|xes|ses|zes)$/.test(x) ? x.slice(0, -2) : x.length > 3 && /ies$/.test(x) ? x.slice(0, -3) + "y" : x.length > 3 && /s$/.test(x) ? x.slice(0, -1) : x; }
function sceneWords(sc){
  var out = [];
  function add(t){ String(t).split(/[\s&,]+/).forEach(function(x){ x = cw(x); if (x && !WC_STOP[x] && x.length > 1) out.push(wcStem(x)); }); }
  if (!sc || !sc.show) return out;
  if (sc.photo) add(sc.photo.name);
  else if (sc.words) (sc.words.main || []).concat(sc.words.words).forEach(function(tk){ if (tk.k) add(tk.t); });
  else if (sc.diagram && DIAGRAMS[sc.diagram]){
    var d = DIAGRAMS[sc.diagram];
    add(d.title);
    Object.keys(d.parts).forEach(function(k){ d.parts[k].say.forEach(function(ph){ add(ph.join(" ")); }); });
  } else allItems(sc).forEach(function(x){ add(x.label); });
  return out;
}

function wcLine(tokens){
  var out = "", cur = null, buf = [];
  function flush(){ if (buf.length) out += (out ? " " : "") + '<tspan font-weight="' + (cur ? 700 : 500) + '" fill="' + (cur ? INK : "#776C5F") + '">' + esc(buf.join(" ")) + '</tspan>'; buf = []; }
  tokens.forEach(function(tk){ var b = !!tk.b; if (b !== cur) flush(); cur = b; buf.push(tk.t); });
  flush();
  return out;
}
function wcWidth(tokens, size){ return tokens.reduce(function(sum, tk){ return sum + tk.t.length * size * (tk.b ? 0.62 : 0.56) + size * 0.28; }, -size * 0.28); }
function wcWrap(tokens, size, maxW){
  var lines = [], cur = [];
  tokens.forEach(function(tk){
    if (cur.length && wcWidth(cur.concat(tk), size) > maxW){ lines.push(cur); cur = []; }
    cur.push(tk);
  });
  if (cur.length) lines.push(cur);
  return lines;
}
function wcText(lines, size, y0, lh){
  return lines.map(function(ln, i){
    return el(ln[0].at, '<text x="160" y="' + f(y0 + i * lh) + '" text-anchor="middle" font-size="' + size + '" font-family="Figtree, Arial, sans-serif">' + wcLine(ln) + '</text>');
  }).join("");
}
/** the small round sign at the top left of a word card, for its kind (a question mark, a tick for something to do…) */
function wcGlyph(kind, color){
  var g = circ(32, 30, 11, color, 0), wht = "#FFFDF6";
  switch (kind){
    case "question": return g + '<text x="32" y="35.5" text-anchor="middle" font-size="15" font-weight="800" font-family="Figtree, Arial, sans-serif" fill="' + wht + '">?</text>';
    case "todo": return g + pth("M26.5 30.5 L30.5 34.5 L37.5 26.5", "none", { stroke: wht, w: 2.6 });
    case "remember": case "important":
      var st = [];
      for (var i = 0; i < 10; i++){ var r = i % 2 ? 2.9 : 6.6, a = -Math.PI / 2 + i * Math.PI / 5; st.push(f(32 + r * Math.cos(a)) + " " + f(30.5 + r * Math.sin(a))); }
      return g + '<path d="M' + st.join(" L") + ' Z" fill="' + wht + '"/>';
    case "means": return g + '<text x="32" y="34.5" text-anchor="middle" font-size="11.5" font-weight="800" font-family="Figtree, Arial, sans-serif" fill="' + wht + '">Aa</text>';
    case "topic": return g + pth("M27 24.5 H37 V36 L32 32.5 L27 36 Z", wht, { w: 0 });
    default: return g + '<path d="M32 23.2 A5.3 5.3 0 0 1 35 32.9 V34.2 H29 V32.9 A5.3 5.3 0 0 1 32 23.2 Z" fill="' + wht + '"/>' + rct(29.6, 35.3, 4.8, 1.8, wht, 0.9, 0);
  }
}
// Pictures for the key words of a card (the bold ones), so a card of words still shows something: up to three, each a
// different picture. Loose matches count here ("every day" -> calendar): the words beside them say what is meant. Only the
// key words get one, so "pay attention" shows no coins and "the whole play" no pizza.
function cardPictures(kp){
  // a card of the teacher's own words is read in those words (ci), not the sentence's
  var raw = kp.cardRaw || kp.raw, pics = [], seen = {}, norm = raw.map(normalize);
  (kp.main || []).concat(kp.words).forEach(function(tk){
    if (!tk.b || pics.length >= 3) return;
    var w = normalize(tk.t), c = conceptFor(w, null, true, true), i = tk.ci != null ? tk.ci : tk.at;
    // a word with more than one meaning is read the way scenes read it: "the capital" of a country isn't capital letters
    var cx = contextual(w, i, raw, norm);
    if (cx === undefined) cx = senseOf(w, i, norm, norm);
    if (cx !== undefined) c = cx;
    if (!c || seen[c.key]) return;
    seen[c.key] = 1;
    pics.push({ icon: c.icon, emoji: c.emoji, sym: c.sym, key: c.key, label: tk.t, at: tk.at });
  });
  return pics;
}
/** a word card as SVG: its kind's sign and label, pictures of its key words, then its words with the key ones bold. Each
 * part comes in as its word is said */
function drawWords(sc){
  var kp = sc.words, K = WC_KINDS[kp.kind], out = "", maxW = 272;
  out += el(kp.first, wcGlyph(kp.kind, K.color) +
    '<text x="50" y="34.5" font-size="12.5" font-weight="700" letter-spacing="1" font-family="Figtree, Arial, sans-serif" fill="' + K.color + '">' + esc(kp.label.toUpperCase()) + '</text>');
  var top = 52, bottom = 188;
  // the key words' pictures in a row under the label, each appearing as its word is said; the words go below them
  var pics = kp.pics || [];
  if (pics.length){
    var ps = 72, gap = 16, x0 = 160 - (pics.length * ps + (pics.length - 1) * gap) / 2 + ps / 2;
    pics.forEach(function(p, k){ out += el(p.at, sub(iconArt(p), x0 + k * (ps + gap), 46 + ps / 2, ps / 100)); });
    top = 46 + ps + 6;
  }
  if (kp.main && kp.main.length){
    // one big word or phrase, with what it means under it
    var ss = 18, sLines = kp.words.length ? wcWrap(kp.words, ss, maxW) : [];
    while (sLines.length > (pics.length ? 2 : 3) && ss > 14){ ss -= 1; sLines = wcWrap(kp.words, ss, maxW); }
    var sh = sLines.length ? 14 + sLines.length * ss * 1.3 : 0;
    var ms = 44;
    var fits = function(sz){
      var ls = wcWrap(kp.main, sz, maxW);
      return ls.length <= (sz > 30 ? 1 : 2) && ls.every(function(l){ return wcWidth(l, sz) <= maxW; }) && ls.length * sz * 1.1 + sh <= bottom - top + 6;
    };
    while (ms > 18 && !fits(ms)) ms -= 2;
    var mLines = wcWrap(kp.main, ms, maxW), mh = mLines.length * ms * 1.1;
    var y = top + (bottom - top - mh - sh) / 2 + ms * 0.8;
    out += wcText(mLines, ms, y, ms * 1.1);
    if (sLines.length) out += wcText(sLines, ss, y + (mLines.length - 1) * ms * 1.1 + 14 + ss * 1.25, ss * 1.3);
    return out;
  }
  var n = kp.words.length, size = n <= 3 ? 36 : n <= 6 ? 30 : n <= 10 ? 25 : n <= 13 ? 22 : 20, lines = wcWrap(kp.words, size, maxW);
  while (size > 15 && lines.length * size * 1.28 > bottom - top){ size -= 1; lines = wcWrap(kp.words, size, maxW); }
  var lh = size * 1.28, y0 = top + (bottom - top - lines.length * lh) / 2 + size * 0.95;
  return out + wcText(lines, size, y0, lh);
}
/** What a whole lesson (or the talk so far) says about its words, for wordScene's opt.lesson: the terms its cards define or
 * name as the topic, the words of its title, and how often each word comes up. */
var KP_CACHE = new Map();
function lessonContext(sentences, title){
  var terms = [];
  sentences.forEach(function(s){
    var kp = KP_CACHE.get(s);
    if (kp === undefined){ kp = keyPoint(s); if (KP_CACHE.size > 2000) KP_CACHE.clear(); KP_CACHE.set(s, kp); }
    if (kp && kp.main && /^(means|example|topic|important)$/.test(kp.kind)) terms.push(kp.main.map(function(tk){ return tk.t; }).join(" "));
  });
  return makeContext(sentences, terms, title);
}
export { drawWords, keyPoint, lessonContext, sceneWords, tidySentence, wordScene };
