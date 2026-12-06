// The picture engine's public interface, as the app, the tests and the picture build use it. README.md says how it works.
// the diagrams register themselves when loaded
import "./diagrams/drawn.js"
import "./diagrams/images.js"
import { analyze, sceneFromAI, splitSpoken } from "./analyze.js"
import { IMAGE_DIAGRAMS } from "./diagrams/images.js"
import { DIAGRAMS, DIAGRAM_ORDER, diagramScene } from "./diagrams/registry.js"
import { I, art } from "./drawings.js"
import { allItems, conceptFor, extraConcept, looseWord, normalize } from "./lookup.js"
import { setOpenMoji } from "./openmoji.js"
import { PHRASES, addSymbolPhrases } from "./phrases.js"
import { photoKeys, photoScene, photoWords } from "./photos.js"
import { buildPlanPrompt } from "./prompt.js"
import { RELATION } from "./relations.js"
import { itemSVG, renderScene } from "./render.js"
import { dangling as stopsMidIdea } from "./senses.js"
import { closing, continues, incomplete, leadsIn, onlyTime, opening, talkSubject, timePhrases } from "./speech.js"
import { boldWord, captionKeys } from "./keywords.js"
import { EMOJI_LIB, SYM, SYM_WORDS, VOCAB, WORD_TO_ICON, applySymbols, setAssetBase } from "./vocabulary.js"
import { lessonContext, sceneWords, wordScene } from "./word-cards.js"

/** a phrase of live talk that stops mid-idea ("we're learning about American", "high up in the sky", "when the clouds get
 * full"): it waits for the next phrase and is drawn with it */
function dangling(text){
  var t = String(text).trim();
  // a full stop where it stopped: the sentence is over ("so they're full of carbon." isn't waiting for "carbon dioxide")
  if (/[.!?]["')\]]*$/.test(t)) return false;
  // on-device voice punctuates: no mark at all where it stopped means it was cut off mid-word-stream ("The light gets in, but
  // the heat can't" … "get back out")
  var comma = /[,;:]$/.test(t);
  if (!comma && /[.!?,;:]/.test(t)) return true;
  // ("think about that", "me too": whole)
  if (stopsMidIdea(text) && !/\b(about|at|of|like|with|do|try|see|know|remember) that$|\b(me|you|it|us|them|him|her) too$|^(what|how|who|where|why|when)\b.{0,30}\b(do|does|did)$/i.test(t)) return true;
  // "people stopped buying things | when people stopped buying": its last idea waits for the rest, as does an opening clause
  // or a time with no main clause yet ("if I put the north pole of one magnet near the south pole of another magnet"), or,
  // before a comma, a thing waiting for what it does ("Some white blood cells," … "called phagocytes, swallow germs")
  var parts = splitSpoken(text), last = parts.length ? parts[parts.length - 1] : text, need = incomplete(last), end = closing(text);
  return leadsIn(last) && !!need || leadsIn(end) && !!incomplete(end) || need === "leads" || need === "open" || comma && need === "bare";
}

// ---------- what a scene shows, and when ----------
/** the word that brings the scene in: nothing shows before it's said */
function firstAt(sc){
  if (sc.photo) return 0;
  if (sc.diagram) return sc.diagramAt || 0;
  if (sc.words) return sc.words.first;
  var ats = allItems(sc).map(function(x){ return x.at; });
  if (sc.relation && sc.relation !== "and") ats.push(sc.verbAt);
  return ats.length ? Math.min.apply(null, ats) : 0;
}
/** which words of the sentence the scene pictures, for the spoken-word line to mark */
function highlightAts(sc){
  var h = {};
  if (!sc.show) return h;
  if (sc.diagram || sc.photo){ (sc.hlAts || []).forEach(function(i){ h[i] = true; }); return h; }
  if (sc.words){ (sc.words.main || []).concat(sc.words.words).forEach(function(tk){ if (tk.b) h[tk.at] = true; }); return h; }
  allItems(sc).forEach(function(x){ h[x.at] = true; });
  if (sc.relation && sc.relation !== "and") h[sc.verbAt] = true;
  if (sc.then) h[sc.then.verbAt] = true;
  return h;
}
/** what the scene shows, as keys: two scenes with the same keys look the same */
function sceneKeys(sc){ return sc.photo ? ["p:" + sc.photo.id] : sc.words ? [sc.words.sig] : sc.diagram ? ["d:" + sc.diagram + ":" + (sc.highlight || []).join(",")] : allItems(sc).map(function(x){ return x.key; }); }
/** the hand drawings in the scene, by name */
function sceneIcons(sc){ return allItems(sc).filter(function(x){ return x.icon; }).map(function(x){ return x.icon; }); }

// ---------- words ----------
/** what picture a word shows (the teacher's own first), or null */
function lookup(w, extra){ return conceptFor(normalize(w), extra); }
/** a word that could mean different things, so it gets no picture unless the teacher gave it one */
function isUnsure(w, extra){ w = normalize(w); return !!w && !RELATION[w] && looseWord(w) && extraConcept(w, extra) === undefined; }

// ---------- galleries, for the Pictures panel and the word dialog ----------
function iconSVG(key){ return I[key] ? '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + art(key) + '</svg>' : ""; }
function iconGallery(){
  return Object.keys(I).map(function(k){ return { key: k, name: VOCAB[k] ? VOCAB[k][0] : k, words: VOCAB[k] || [k], svg: iconSVG(k) }; });
}
function diagramGallery(){
  return DIAGRAM_ORDER.map(function(k){
    var d = DIAGRAMS[k], sc = diagramScene(d.title, k);
    sc.caption = d.title; sc.highlight = [];
    return { key: k, title: d.title, say: d.sayText, svg: renderScene(sc) };
  });
}
function uniqueEmoji(){ var u = {}; Object.keys(EMOJI_LIB).forEach(function(k){ u[EMOJI_LIB[k]] = 1; }); return u; }

// The same groups as SceneEngineApi in index.d.ts, which says what each takes and gives.
export const SceneEngine = {
  // reading sentences
  analyze: analyze, sceneFromAI: sceneFromAI, wordScene: wordScene, lessonContext: lessonContext, diagramScene: diagramScene, photoScene: photoScene,
  renderScene: renderScene, itemSVG: itemSVG,
  splitSpoken: splitSpoken, dangling: dangling, continues: continues, incomplete: incomplete, opening: opening, onlyTime: onlyTime, timePhrases: timePhrases, talkSubject: talkSubject, captionKeys: captionKeys, boldWord: boldWord, normalize: normalize, lookup: lookup, isUnsure: isUnsure,
  photoWords: photoWords, photoKeys: photoKeys,
  // what a scene shows and when
  firstAt: firstAt, highlightAts: highlightAts, sceneKeys: sceneKeys, sceneWords: sceneWords, sceneIcons: sceneIcons,
  buildPlanPrompt: buildPlanPrompt,
  // galleries and counts for the Pictures panel
  iconSVG: iconSVG, iconGallery: iconGallery, diagramGallery: diagramGallery,
  iconCount: Object.keys(I).length, diagramCount: DIAGRAM_ORDER.length,
  // these grow when the symbol table arrives, so they are worked out when asked
  get wordCount(){ return Object.keys(WORD_TO_ICON).length + Object.keys(EMOJI_LIB).length + Object.keys(SYM_WORDS).length; },
  get symbolCount(){ var u = {}; Object.keys(SYM.words).concat(Object.keys(SYM.phrases)).forEach(function(k){ u[SYM.words[k] || SYM.phrases[k]] = 1; }); return Object.keys(u).length; },
  get emojiCount(){ return Object.keys(uniqueEmoji()).length; },
  // pictures that arrive after the first screen: the OpenMoji artwork, and the symbol table (public/symbols/index.json)
  setOpenMoji: setOpenMoji,
  setSymbols: function(table){ applySymbols(table); addSymbolPhrases(table.phrases || {}); },
  setAssetBase: setAssetBase,
  // for the asset tests: every symbol file, diagram file and emoji the engine can ask for
  symbolTable: function(){ return { words: SYM.words, phrases: SYM.phrases }; },
  imageDiagrams: function(){ return IMAGE_DIAGRAMS.map(function(d){ return { key: d[0], title: d[1], file: d[0] + "." + (d[3] || "svg") }; }); },
  emojiList: function(){
    var u = uniqueEmoji();
    Object.keys(PHRASES).forEach(function(k){ PHRASES[k].forEach(function(p){ if (p.pic && p.pic.slice(0, 2) === "m:") u[p.pic.slice(2)] = 1; }); });
    return Object.keys(u);
  }
};
