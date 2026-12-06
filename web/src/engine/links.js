// How a scene's pictures are joined. A "+" says nothing about how things are connected, and teachers usually say exactly
// that: "dinosaurs walked the earth", "an asteroid hit the planet", "a mammoth was like an elephant", "spines instead of
// leaves". So the link comes from what was said between the pictures (docs/plan-time-and-links.md, part 2):
//   acts      an arrow labelled with the verb as said ("dinosaurs —walked→ earth"); "were wiped out by" points backwards
//   does      one picture, with what it does over it ("birds fly south")
//   is        "is", "means", "is called" between two things
//   word      a linking word as said: "like", "or", "with", "for", "of", "bigger than", "as tall as"
//   not       "instead of", "not": the second thing greyed
//   then      a sequence: "first the egg, then the caterpillar"
//   on, under, above, near, around, contains (in, inside): where one thing is
//   list      side by side with no sign (with what was done to them over it, when the doer has no picture)
//   combine   "+": things put together ("mix red and blue")
// A wrong arrow is worse than none, so an arrow needs a pictured doer and a pictured thing it's done to in the same clause;
// otherwise the pictures stand side by side. Endings ("died", "wiped out", "extinct") grey the picture they happened to.
import { actions, describing, isVerb, said, timePhrases } from "./speech.js"

// the words between two pictures that say how they're connected
var PLACE = {
  on: "on", onto: "on", upon: "on", under: "under", below: "under", beneath: "under", underneath: "under", above: "above", over: "above",
  around: "around", near: "near", beside: "near", between: "near", in: "contains", inside: "contains", into: "contains", within: "contains"
};
// "in" is a place only for somewhere things can be inside of ("in the ocean", not "in waves" or "in 1770")
var CONTAINER = toSet("ocean oceans sea seas lake lakes river rivers pond water box boxes jar bag bags cup bowl house home building room classroom school city town country forest forests desert jungle cave cell cells body stomach blood air atmosphere sky space soil ground earth nest egg shell tube pipe cage tank bottle basket pocket mouth ear eye brain heart lungs".split(" "));
var COMBINE = /\b(mix|mixes|mixed|mixing|combine|combines|combined|join|joins|joined|plus|put together)\b/;
// words that end a clause: a picture past one isn't the doer or the done-to of an action on the other side
var CLAUSE = /^(that|which|who|whom|whose|when|whenever|if|because|so|but|while|unless|until|whether|although|though|since|where|after|before|then)$/;
var PRONOUN = /^(i|we|you|they|he|she|it|someone|everyone|people)$/;
// (not "of": "the release of energy is an earthquake" is still about the energy)
var PREP = /^(in|on|at|from|with|without|into|onto|after|before|during|for|to|by|about|under|over|across|through|between|among|around|near|like|than|inside|outside|behind|beyond|along|past|toward|towards|upon)$/;
// an amount, before "of" ("lots of coal", "a cup of water", "thousands of eggs")
var AMOUNT = /^(lots|lot|most|some|all|many|much|plenty|few|couple|bunch|pile|piles|pair|half|part|dozens|hundreds|thousands|millions|billions|cup|cups|glass|bowl|bag|bottle|piece|pieces|\d[\d,.]*)$/;
// doing something so that something else does: "the rain helps the flowers grow", "heat makes the water boil"
var CAUSE = /^(help|helps|helped|make|makes|made|let|lets)$/;
var SMALL = /^(the|a|an|my|your|our|their|his|her|its|this|that|these|those|some|many|all|both|each|every|no|two|three|four|five|six|seven|eight|nine|ten|several|few|other|own|big|small|little|new|old|different|same|whole|giant|tiny|huge|young|great)$/;
// actions that are done with something: "listen to our heart with a stethoscope" (the stethoscope does the listening)
var WITH_TOOL = /^(listen|listens|listened|look|looks|looked|see|sees|saw|measure|measures|measured|cut|cuts|write|writes|wrote|draw|draws|drew|dig|digs|dug|hit|hits|catch|catches|caught|paint|paints|painted|clean|cleans|cleaned|brush|brushes|brushed|wash|washes|washed|fight|fights|fought|hunt|hunts|hunted|build|builds|built|fix|fixes|fixed|open|opens|opened|stir|stirs|stirred|check|checks|checked|weigh|weighs|weighed|hear|hears|heard|study|studies|studied|cook|cooks|cooked)$/;
function toSet(list){ var o = {}; list.forEach(function(w){ o[w] = 1; }); return o; }
function byAt(a, b){ return a.at - b.at; }

/** Choose how the pictures of a sentence are joined, when no known action already links them. items: the pictures, in the
 * order said; raw: the sentence's words; context: live talk's (for "it"/"they"). Returns { relation, verb, verbAt, subjects,
 * objects }. */
function chooseLink(items, raw, context){
  var ws = raw.map(function(w){ return said(w).replace(/'s$/, ""); });
  // the words of a picture's name of two words or more ("polar bears", "ice cube") are a thing, not an action
  var nouns = {};
  items.forEach(function(x){
    var name = String(x.label || "").toLowerCase().split(/[\s&]+/).filter(Boolean);
    if (name.length < 2) return;
    for (var k = Math.max(0, x.at - name.length + 1); k < Math.min(raw.length, x.at + name.length); k++) if (name.indexOf(ws[k]) >= 0) nouns[k] = 1;
  });
  // ("let's" isn't an action; "means", "stands for" say what something is)
  var acts = actions(raw, nouns).filter(function(a){ return !a.relative && !/^(let's|lets|please)$/.test(said(raw[a.at])) && !(ws[a.main] === "used" && ws[a.main + 1] === "to"); });
  acts.forEach(function(a){ if (/^(means|mean|meant)$/.test(ws[a.main])) a.be = true; });
  var comma = function(k){ return /[,;:.!?]["')\]]*$/.test(raw[k] || ""); };
  // the thing that does an action: right before it, as its subject (not "in motion", not "at dinner", not after a comma,
  // not the thing a verb before it was done to, and not when "you" or "they" does it: "how much energy you get")
  var subjectOf = function(x, a){
    if (a.at - x.at > 6 || /^(i|you|we|they|he|she|it)'/.test(ws[a.at])) return false;
    for (var k = x.at; k < a.at; k++) if (comma(k) || k > x.at && (CLAUSE.test(ws[k]) || PRONOUN.test(ws[k]) || ws[k] === "and" && PRONOUN.test(ws[k + 1] || ""))) return false;
    // right before it: nothing between but its own name and small words ("Greek philosophers like Socrates asked" isn't Greece
    // asking)
    var own = String(x.label || "").toLowerCase().split(/[\s&]+/);
    for (var q2 = x.at + 1; q2 < a.at; q2++) if (!SMALL.test(ws[q2]) && own.indexOf(ws[q2]) < 0 && !/ly$/.test(ws[q2]) && !/^(also|really|just|still|all|both|even|often|usually|never|always|then|can|could|will|would|should|must|might|may|did|does|do|has|have|had|is|are|was|were)$/.test(ws[q2])) return false;
    // (back past its own name, "ice cubes", and the small words before it)
    var name = String(x.label || "").toLowerCase().split(/[\s&]+/), b = x.at - 1;
    while (b >= 0 && (SMALL.test(ws[b]) || name.indexOf(ws[b]) >= 0)){
      // ("the idea was that alliances would keep the peace": after "was that", "said that", a clause of its own starts)
      if (ws[b] === "that" && b > x.at - 3 && acts.some(function(o){ return o !== a && b - 1 >= o.at && b - 1 <= o.end; })) return true;
      b--;
    }
    return !(b >= 0 && (PREP.test(ws[b]) || acts.some(function(o){ return o !== a && b >= o.at && b <= o.end; })));
  };
  // the words that join an action to a thing right after it, when they belong in the arrow's label: "stands for one amino acid",
  // "competing for colonies", "look at the moon", "came to defend Serbia" (not a place or a time: "melt in the sun", "lived
  // during the ice age")
  var joined = function(x, a){
    var n1 = ws[a.end + 1] || "", own = String(x.label || "").toLowerCase().split(/[\s&]+/), from = a.end + 2, say = n1;
    if (a.passive || comma(a.end)) return "";
    if (n1 === "to" && isVerb(ws[a.end + 2] || "") && !SMALL.test(ws[a.end + 2]) && !PLACE[ws[a.end + 2]]){ from = a.end + 3; say = "to " + ws[a.end + 2]; }
    else if (!(n1 === "for" || n1 === "at" && /^(look|looks|looked|looking|stare|stares|stared|point|points|pointed)$/.test(ws[a.main]))) return "";
    if (x.at < from || x.at - from > 2) return "";
    for (var k = from; k < x.at; k++) if (!SMALL.test(ws[k]) && own.indexOf(ws[k]) < 0 || comma(k)) return "";
    return say;
  };
  // the thing an action is done to: after it, in the same clause, and not the start of a clause of its own ("believed their
  // country was better", "ruled that bus segregation…", "tell you to finish your medicine")
  var objectOf = function(x, a){
    if (x.at - a.end > 6 || describing(raw[x.at])) return false;
    // (a word done to "it" is an action, not a thing: "hear it crunch, taste it")
    if (/^(it|them|him|her|us|me)$/.test(ws[x.at + 1] || "") && isVerb(ws[x.at])) return false;
    if (joined(x, a)) return !nextClause(x, a);
    // (where or when it happened isn't what was done to: "melt in the sun", "lived during the ice age"; but an amount of it
    // is: "had lots of coal", "kills most of the germs", "lay thousands of eggs")
    for (var k0 = a.end + 1; k0 < x.at; k0++) if (/^(in|at|on|near|under|beside|during|within|inside|by|for|of|without|like|as)$/.test(ws[k0]) && !(ws[k0] === "of" && AMOUNT.test(ws[k0 - 1]))) return false;
    // (nor past another verb on the way: "punished Boston by closing the harbor")
    for (var k = a.end; k < x.at; k++) if (k > a.end && (CLAUSE.test(ws[k]) || ws[k] === "to" && k + 1 < x.at && isVerb(ws[k + 1]) && !SMALL.test(ws[k + 1]) || /ing$/.test(ws[k]) && isVerb(ws[k])) || comma(k)) return false;
    return !nextClause(x, a);
  };
  // the start of a clause of its own right after a thing, "believed prices would go up" (but "helps the flowers grow" helps the
  // flowers, "has a magnet inside" has the magnet, "a writing system called hieroglyphics" and "one angle that's 90 degrees" say
  // more about it, and "lay eggs, but only a few grow up" is a clause after another)
  var nextClause = function(x, a){
    return acts.some(function(o){ return o !== a && o.at > x.at && o.at - x.at <= 2 && !/^(and|or)$/.test(ws[o.at - 1]) && !PLACE[o.label] &&
      !(CAUSE.test(ws[a.main]) && !/(s|ed|ing)$/.test(ws[o.main]) && o.main === o.at) &&
      !(o.main === o.at && /^(called|named)$/.test(ws[o.main])) && !/^(that|which|who)('s)?$/.test(ws[o.at]) &&
      !ws.slice(x.at + 1, o.at).some(function(w){ return CLAUSE.test(w); }); });
  };
  items = items.slice().sort(byAt);
  // a verb that got a picture of its own ("the fish swims in the ocean", "the cat sat on the mat"): the verb is the link
  var verbAts = {};
  acts.forEach(function(a){ for (var k = a.at; k <= a.end; k++) verbAts[k] = 1; });
  var kept = items.filter(function(x){ return !verbAts[x.at]; });
  if (kept.length) items = kept;
  items = items.slice(0, 3);
  var A = items[0], B = items[1];
  if (!A) return null;
  var times = timePhrases(raw);
  // a picture "it" or "they" can't stand for: one after "in", "on", "with"… (past its own name and small words), where or with
  // what, not who; or what something else was doing to ("sodium has lost an electron, so it…" is the sodium), unless "you" or "we" did it ("when you take an
  // antibiotic, it kills…") or it's a name ("a mistake called a mutation, it can…")
  var notIt = function(x){
    var name = String(x.label || "").toLowerCase().split(/[\s&]+/), b = x.at - 1;
    while (b >= 0 && (SMALL.test(ws[b]) || name.indexOf(ws[b]) >= 0)) b--;
    if (b < 0) return false;
    var v = acts.filter(function(o){ return b >= o.at && b <= o.end; })[0];
    return PREP.test(ws[b]) || !!v && !/^(called|named)$/.test(ws[v.main]) && !/^(i|you|we|they)$/.test(ws[v.at - 1] || "");
  };
  var inTime = function(x){ return times.some(function(t){ return x.at >= t.a && x.at < t.b && t.kind === "year"; }); };

  // 1. an action between pictured things: "dinosaurs walked the earth", "an asteroid hit the planet", "were wiped out by an
  // asteroid", "listen to our heart with a stethoscope"
  var undone = null;
  for (var j = 0; j < acts.length; j++){
    var a = acts[j];
    if (a.be) continue;
    var from = j > 0 ? acts[j - 1].end : -1, to = j + 1 < acts.length ? acts[j + 1].at : raw.length;
    var doers = items.filter(function(x){ return x.at > from && x.at < a.at && subjectOf(x, a); });
    var dones = items.filter(function(x){ return x.at > a.end && x.at < to && !inTime(x) && objectOf(x, a); });
    // "…was invented by Edison": the doer comes after "by"
    var by = -1;
    for (var b = a.end + 1; b < to; b++) if (ws[b] === "by"){ by = b; break; }
    if (a.passive){
      var agent = by > 0 ? items.filter(function(x){ return x.at > by && x.at - by <= 4 && x.at < to; }) : [];
      if (!agent.length) continue;
      dones = doers.slice(-2); doers = agent.slice(0, 1);
      if (!dones.length) continue;
    }
    // "they listen to our heart with a stethoscope": what it's done with does it
    if (!doers.length && dones.length > 1 && WITH_TOOL.test(ws[a.main])){
      var w = -1;
      for (var q = a.end + 1; q < to; q++) if (ws[q] === "with"){ w = q; break; }
      var tool = w > 0 ? dones.filter(function(x){ return x.at > w; })[0] : null;
      if (tool){ doers = [tool]; dones = dones.filter(function(x){ return x !== tool; }); }
    }
    // "it", "they": the last thing pictured before it in the sentence that it can stand for ("when you take an antibiotic, it
    // kills…"), or else the talk's subject, as for the known actions
    if (!doers.length){
      for (var p = from + 1; p < a.at; p++) if (/^(it|they|he|she)$/.test(ws[p])){
        // (not where or when, "in Alaska it can get down to…", "in water they conduct…", nor a describing word, "when it gets too hot")
        var here = items.filter(function(x){ return x.at < p && !inTime(x) && !notIt(x) && !describing(raw[x.at]) && !/^(fall|autumn|winter|spring|summer|night|morning|evening|day|today)$/.test(ws[x.at]) && !dones.some(function(o){ return o.key === x.key; }); }).pop();
        var cs = here || context && context.subject;
        if (cs) doers = [here || { icon: cs.icon, emoji: cs.emoji, sym: cs.sym, key: cs.key, label: cs.label, at: p }];
        // (the talk's subject, from sentences before, only for what is plainly done to something: not "it began in Britain")
        if (cs && !here) dones = dones.filter(function(d){ return !joined(d, a); });
        break;
      }
    }
    doers = doers.filter(function(d){ return !dones.some(function(o){ return o.key === d.key; }); });
    // "polar bears live on the sea ice", "the fish swims in the ocean", "the cat sat on the mat": an action and where
    if (doers.length && !a.passive){
      var spot = items.filter(function(x){ return x.at > a.end + 1 && x.at - a.end <= 4 && !inTime(x); })[0], pl0 = spot ? placeAfter(ws, a.end, spot) : "";
      if (pl0 && !dones.some(function(o){ return o.at < spot.at; })) return placeLink(pl0, doers[doers.length - 1], spot, a.label + " " + ws[a.end + 1], a.at);
    }
    // "…fit together like puzzle pieces": what comes after "like" is a comparison, not something done to
    // ("starts life as a tiny egg" isn't a comparison; "as tall as" is)
    var likeAt = -1;
    for (var lk = a.end + 1; lk < to; lk++) if (/^(like|than)$/.test(ws[lk]) || ws[lk] === "as" && ws[lk + 2] === "as"){ likeAt = lk; break; }
    if (likeAt > 0){
      var plain = dones.filter(function(x){ return x.at < likeAt; });
      var compared = items.filter(function(x){ return x.at > likeAt && x.at - likeAt <= 4; })[0];
      if (!plain.length && doers.length && compared){
        var cmp0 = comparison(ws.slice(a.end + 1, compared.at));
        return { relation: "word", verb: cmp0 ? cmp0.say : ws[likeAt], verbAt: likeAt, subjects: [doers[doers.length - 1], compared], objects: [] };
      }
      // "dinosaurs laid eggs like birds do": the eggs were laid, the birds are a comparison
      dones = plain;
    }
    // "…hit the planet and wiped out the dinosaurs": what the next action ended goes with it, greyed (markEndings)
    var nx = acts[j + 1];
    if (nx && !a.passive && /^(wiped out|destroyed|killed|wrecked|ruined)$/.test(nx.label) && doers.length + dones.length < 3){
      var ended = items.filter(function(x){ return x.at > nx.end && !doers.concat(dones).some(function(y){ return y.key === x.key; }); })[0];
      if (ended) dones = dones.concat(ended);
    }
    if (doers.length && dones.length){
      // "the cat sat on the mat", "the fish swims in the ocean": an action and where, with nothing done to anything
      var place = a.passive ? "" : placeAfter(ws, a.end, dones[0]);
      if (place && dones.length === 1) return placeLink(place, doers[doers.length - 1], dones[0], a.label + " " + ws[a.end + 1], a.at);
      // a season or a time of day it happens in stays with the doer ("in fall, the leaves change color")
      var season = items.filter(function(x){ return x.at < a.at && /^(fall|autumn|winter|spring|summer|night|morning|evening)$/.test(ws[x.at]) && !doers.some(function(d){ return d.key === x.key; }); })[0];
      if (season && doers.length < 2) doers = [season].concat(doers);
      // (with what joins them: "stands for", "came to defend", "rises up to form")
      var via = joined(dones[0], a), said0 = (a.label + " " + via).trim().split(/\s+/);
      var link = { relation: "acts", verb: via && said0.length <= 4 ? said0.join(" ") : shortVerb(a.label), verbAt: a.at, subjects: doers.slice(-2), objects: dones.slice(0, 2) };
      // a picture said later, in what comes of it, goes on from what was done to ("scientists dig up fossils … to learn how
      // dinosaurs lived": fossils → dinosaurs), so it isn't left off
      var used = link.subjects.concat(link.objects), later = items.filter(function(x){ return x.at > dones[dones.length - 1].at && !used.some(function(y){ return y.key === x.key; }) && !x.gone; })[0];
      var gap = later ? ws.slice(dones[dones.length - 1].at + 1, later.at) : [];
      // (but "colonies that supplied raw materials like cotton" says what they did: "supplied")
      var rel0 = gap.findIndex(function(w, g){ return /^(that|which|who)$/.test(w) && isVerb(gap[g + 1] || "") && !/^(is|are|was|were|can|could|will|would)$/.test(gap[g + 1]); });
      if (later && used.length < 3 && (rel0 >= 0 || !gap.some(function(w){ return CLAUSE.test(w); })) && gap.join(" ").indexOf("by the time") < 0){
        var why = "";
        for (var t0 = dones[dones.length - 1].at + 1; t0 < later.at; t0++){
          if (/^(that|which|who)$/.test(ws[t0]) && t0 === dones[dones.length - 1].at + 1 + rel0){ why = ws[t0 + 1]; break; }
          if (ws[t0] === "to" && isVerb(ws[t0 + 1] || "")){ why = ws[t0 + 1]; break; }
          // "lays eggs on a leaf": where they went
          if (PLACE[ws[t0]] && later.at - t0 <= 3){ why = ws[t0]; break; }
        }
        link.then = { relation: "leads", verb: why, verbAt: why ? raw.indexOf(raw[t0 + 1], t0) : later.at, objects: [later] };
      }
      return link;
    }
    // nothing pictured does it ("they eat berries and fish", "this caused an ice age"): the things, with what was done to
    // them over them
    // (only when someone said did it, "they", "this", "traders": not an instruction, "look at the crane", nor "we're learning
    // about…", and only over two things or more)
    var stop = raw.length;
    // ("porcelain, which is fine pottery" says what the porcelain is: the same clause)
    for (var c = a.end + 1; c < raw.length; c++) if (CLAUSE.test(ws[c]) && !(/^(which|who|that)$/.test(ws[c]) && /^(is|are|was|were|means)$/.test(ws[c + 1] || ""))){ stop = c; break; }
    var after = items.filter(function(x){ return x.at > a.end && x.at < stop; });
    if (!undone && !doers.length && dones.length && !joined(dones[0], a) && j === 0 && !items.some(function(x){ return x.at < a.at; }) && after.length > 1 &&
      a.at > 0 && !/^(i|we|you|let's|lets|please|and|so|then|now|okay)$/.test(said(raw[a.at - 1])) && !/^(we're|i'm|you're|we'll|i'll|you'll)$/.test(said(raw[a.at]))){
      undone = { relation: "list", verb: shortVerb(a.label), verbAt: a.at, subjects: after.slice(0, 3), objects: [] };
    }
  }
  if (!B){
    if (undone) return undone;
    // one picture and what it does, with nothing done to anything: "birds fly south", "the volcano erupts", "a butterfly comes
    // out". Only as its subject, right before the verb; not in a question; not "a lightning bolt" (one thing can't "bolt")
    var question = /\?["')\]]*$/.test(raw[raw.length - 1]) || /^(what|why|how|where|who|which|does|do|did|is|are|can|will)$/.test(ws[0]);
    var own = acts.filter(function(x){ return !x.be && !x.passive && x.at > A.at && x.at - A.at <= 3 && subjectOf(A, x) &&
      !/^(has|have|had|do|does|did|get|gets|got|make|makes|made|call|calls|called|say|says|said|think|thinks|know|knows|want|wants|like|likes|need|needs|keep|keeps|see|sees)$/.test(ws[x.main]); })[0];
    if (own && !question && !verbAts[A.at] && !items.some(function(x){ return x.at > own.end; })){
      var nextWord = ws[own.end + 1] || "", singular = !/s$/.test(ws[A.at]), base = !/(s|ed)$/.test(ws[own.main]) && own.main === own.at;
      var open = !nextWord || /^(too|again|away|back|out|up|down|off|fast|slowly|quickly|together|everywhere|south|north|into|onto|in|on|at|over|under|through|around|across|from|to|for|with|during|when|because|so|and)$/.test(nextWord) || comma(own.end);
      if (open && !(singular && base)) return { relation: "does", verb: shortVerb(own.label), verbAt: own.at, subjects: [A], objects: [] };
    }
    return null;
  }

  // 2. what something is: "that sudden release of energy is an earthquake", "is called", "means"
  var mid = ws.slice(A.at + 1, B.at), at0 = A.at + 1;
  var be = acts.filter(function(x){ return (x.be || /^(means|mean|meant)$/.test(x.label)) && x.at > A.at && x.at < B.at; })[0];
  // a comparison: nothing between the first picture and "like" but "is"/"are" (and a comma right before it: "some are fat,
  // like a carrot"), and the second picture right after it ("a storm that is bigger than Earth", not "California has more
  // than fifty representatives, and Wyoming…")
  var cmpB = comparison(mid);
  if (cmpB){
    var lead = mid.slice(0, cmpB.at), tail = mid.slice(cmpB.at + cmpB.say.split(" ").length);
    var clean = !lead.some(function(w, k){ return comma(A.at + k) && k < lead.length - 1 || CLAUSE.test(w) && !/^(that|which)$/.test(w) || /^(what|how|why|where|who)$/.test(w) ||
      acts.some(function(o){ return o.at === at0 + k && !o.be; }); }) && tail.length <= 3 && !tail.some(function(w, k){ return comma(at0 + cmpB.at + cmpB.say.split(" ").length + k - 1); }) && !comma(B.at - 1);
    if (clean && lead.length <= 5) return { relation: "word", verb: cmpB.say, verbAt: at0 + cmpB.at, subjects: items.slice(0, 2), objects: [] };
  }
  // "is" only between things close together: "your desk is matter", "the energy is an earthquake" (not "the eggs are so small,
  // about the size of a pencil", "the current is how much water flows")
  var tight = mid.length <= 4 && !mid.some(function(w, k){ return comma(A.at + k) || CLAUSE.test(w) || /^(what|how|why|where|who|to|too|so|very|not)$/.test(w) || acts.some(function(o){ return o.at === at0 + k && !o.be; }); });
  // (not "under the ground are the roots", nor "the moon is between the Earth and the sun", which says where)
  var aInPhrase = (function(){ var b2 = A.at - 1; while (b2 >= 0 && SMALL.test(ws[b2])) b2--; return b2 >= 0 && PREP.test(ws[b2]); })();
  var says = be && tight && !aInPhrase && !mid.some(function(w){ return PLACE[w]; });
  // "ancient Greece wasn't one big country": what it isn't
  if (says && (/n't$/.test(ws[be.at]) || ws[be.at + 1] === "not")) return { relation: "not", verb: "not", verbAt: be.at, subjects: items.slice(0, 2), objects: [] };
  if (says && !describing(raw[B.at])){
    var called = mid.indexOf("called") >= 0;
    return { relation: "is", verb: called ? "called" : /^mean/.test(be.label) ? "means" : /^(are|were)$/.test(ws[be.at]) ? "are" : "is", verbAt: be.at, subjects: items.slice(0, 2), objects: [] };
  }
  // 3. the words between the first two pictures, when they're close and in one clause (not "Scientists, I have something
  // really cool in my hand"): a linking word far from both pictures links something else
  var near = mid.length <= 4 && !mid.some(function(w, k){ return comma(A.at + k) || CLAUSE.test(w) && !(k === 0 && w === "then") || acts.some(function(o){ return o.at === at0 + k && !o.be; }); }) && !comma(B.at - 1);
  var has = function(w){ return mid.indexOf(w) >= 0; }, pos = function(w){ return at0 + mid.indexOf(w); };
  if (has("then") || mid.join(" ").indexOf("after that") >= 0) return { relation: "then", verb: "", verbAt: pos(has("then") ? "then" : "after"), subjects: items, objects: [] };
  // "instead of leaves", "not leaves", "rather than": the second one is not what it is
  if ((has("instead") || has("not") || mid.join(" ").indexOf("rather than") >= 0 || has("unlike")) && mid.length <= 5){
    var nw = has("instead") ? "instead" : has("not") ? "not" : has("unlike") ? "unlike" : "rather";
    return { relation: "not", verb: "not", verbAt: pos(nw), subjects: items.slice(0, 2), objects: [] };
  }
  if (has("or") && near) return { relation: "word", verb: "or", verbAt: pos("or"), subjects: items.slice(0, 3), objects: [] };
  if (!near) return undone || { relation: COMBINE.test(ws.join(" ")) ? "combine" : "list", verb: "", verbAt: A.at, subjects: items, objects: [] };
  // where one thing is: "the apple on my desk", "eggs in a nest"
  for (var k = mid.length - 1; k >= 0; k--){
    var pl = PLACE[mid[k]] || (mid[k] === "top" && mid[k - 1] === "on" ? "on" : mid[k] === "next" && mid[k + 1] === "to" ? "near" : "");
    if (!pl || inTime(B)) continue;
    if (pl === "contains" && !CONTAINER[said(raw[B.at]).replace(/s$/, "")] && !CONTAINER[said(raw[B.at])]) return { relation: "word", verb: mid[k], verbAt: at0 + k, subjects: items.slice(0, 2), objects: [] };
    return placeLink(pl, A, B, mid[k] === "next" ? "next to" : mid[k], at0 + k);
  }
  // "a heart with a stethoscope", "a slice of pizza", "three dollars for six juice boxes"
  for (var m = mid.length - 1; m >= 0; m--) if (/^(with|of|for|from|without)$/.test(mid[m]) && mid.length <= 3) return { relation: "word", verb: mid[m], verbAt: at0 + m, subjects: items.slice(0, 2), objects: [] };
  // what was done to them, when nothing pictured did it ("they eat berries and fish")
  if (undone) return undone;
  // a list; "+" only where things are put together
  return { relation: COMBINE.test(ws.join(" ")) ? "combine" : "list", verb: "", verbAt: A.at, subjects: items, objects: [] };
}
// "on the mat", "in the ocean" right after an action: where it happened
function placeAfter(ws, end, place){
  var w = ws[end + 1], pl = PLACE[w];
  if (!pl || place.at > end + 4) return "";
  if (pl === "contains" && !CONTAINER[ws[place.at]] && !CONTAINER[ws[place.at].replace(/s$/, "")]) return "";
  return pl;
}
function placeLink(pl, thing, place, word, at){
  // "inside": the place holds the thing (the existing drawing of a container and what's in it)
  if (pl === "contains") return { relation: "contains", verb: word, verbAt: at, subjects: [place], objects: [thing] };
  return { relation: pl, verb: word, verbAt: at, subjects: [thing], objects: [place] };
}
/** a comparison between two things, as said: "like", "kind of like", "as tall as", "bigger than" */
function comparison(mid){
  for (var i = 0; i < mid.length; i++){
    if (mid[i] === "like" && !/^(i|we|you|they|would|don't|do|really)$/.test(mid[i - 1] || "")) return { say: mid[i - 2] === "kind" && mid[i - 1] === "of" ? "kind of like" : "like", at: i };
    if (mid[i] === "than" && i > 0) return { say: mid[i - 1] + " than", at: i - 1 };
    if (mid[i] === "as" && mid[i + 2] === "as") return { say: "as " + mid[i + 1] + " as", at: i };
    if (mid[i] === "same" && mid[i + 1] === "as" || mid[i] === "similar" && mid[i + 1] === "to") return { say: mid[i] + " " + mid[i + 1], at: i };
  }
  return null;
}
// an arrow's label: the verb and its particle, at most three words ("wiped out", "came up with")
function shortVerb(label){ return String(label).split(/\s+/).slice(0, 3).join(" "); }

// ---------- endings ----------
// "died", "wiped out", "became extinct": the picture it happened to is greyed, with the word under it
var DONE_TO = { wiped: "out", destroyed: "", killed: "", wrecked: "", ruined: "" };
var SELF = { died: 1, die: 1, dies: 1, disappeared: 1, disappear: 1, disappears: 1, vanished: 1, collapsed: 1, sank: 1, extinct: 1, dead: 1 };
/** Mark the pictures something ended for (item.gone = the words, as said). items: every picture in the scene. */
function markEndings(items, raw){
  var ws = raw.map(function(w){ return said(w); }), n = ws.length;
  items = items.slice().sort(byAt);
  for (var e = 0; e < n; e++){
    var w = ws[e], done = w in DONE_TO && (DONE_TO[w] === "" || ws[e + 1] === DONE_TO[w]), self = !!SELF[w] && !(w === "dead" && /^(the|a)$/.test(ws[e - 1] || ""));
    if (!done && !self) continue;
    // "didn't die", "not extinct": not an ending
    if (ws.slice(Math.max(0, e - 3), e).some(function(x){ return /^(not|never|no)$/.test(x) || /n't$/.test(x); })) continue;
    var words = raw.slice(e, done && DONE_TO[w] ? e + 2 : self && ws[e + 1] === "out" ? e + 2 : e + 1).join(" ").toLowerCase().replace(/[^a-z ]/g, "");
    if (/^(nearly|almost|mostly)$/.test(ws[e - 1] || "")) words = ws[e - 1] + " " + words;
    var passive = done && /^(were|was|are|is|been|be|got|get)$/.test(ws[e - 1] || "");
    // what it happened to: what was wiped out, or what died
    var hit;
    if (done && !passive){
      var after = items.filter(function(x){ return x.at > e && x.at - e <= 8; });
      hit = after[0] || null;
    } else {
      var before = items.filter(function(x){ return x.at < e && e - x.at <= 8 && !ws.slice(x.at + 1, e).some(function(y){ return /^(and|but|so|because|when|while|which|that)$/.test(y); }); });
      hit = before[before.length - 1] || null;
    }
    if (hit && !hit.gone) hit.gone = words;
  }
}
export { chooseLink, markEndings };
