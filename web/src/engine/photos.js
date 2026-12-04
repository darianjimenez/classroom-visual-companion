// The teacher's own pictures: which words name one, and one as a scene (the picture, with the sentence as its caption).
// Where each picture goes is worked out before class (app/visuals/storyboard.ts); render.js draws the scene.
import { emptyScene } from "./analyze.js"
import { cap, normalize, trimPunct } from "./lookup.js"
import CARDS from "./words/word-cards.json" with { type: "json" }

// words that carry no idea of their own ("the", "is", "they"), as word cards count them
var SMALL = {};
CARDS.stop.forEach(function(w){ SMALL[normalize(w)] = 1; });

/** a word without its plural ending, so "volcanoes" in the sentence matches a picture called "volcano" */
function stem(w){
  return w.length > 4 && /(ches|shes|xes|zes|sses)$/.test(w) ? w.slice(0, -2)
    : w.length > 6 && /oes$/.test(w) ? w.slice(0, -2)
    : w.length > 3 && /ies$/.test(w) ? w.slice(0, -3) + "y"
    : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w;
}
/** the words of a text that could name a picture, in order: lower case, singular, without small words */
function photoWords(text){
  return String(text).split(/[^A-Za-z'’]+/).map(function(w){ return stem(normalize(w.replace(/’/g, "'"))); })
    .filter(function(w){ return w.length > 1 && !SMALL[w]; });
}
/** the ways a word from photoWords can be spelled: "leaves" became "leave", which may also be "leaf" */
function photoKeys(w){ return /[^aeiou]ve$/.test(w) || /eave$/.test(w) ? [w, w.slice(0, -2) + "f"] : [w]; }

/** photo: { id, name, href } */
function photoScene(text, photo){
  var raw = String(text).split(/\s+/).filter(Boolean);
  var named = {};
  photoWords(photo.name).forEach(function(w){ photoKeys(w).forEach(function(k){ named[k] = 1; }); });
  var sc = emptyScene();
  sc.show = true;
  sc.photo = { id: String(photo.id), name: String(photo.name), href: String(photo.href || "") };
  sc.setting = "photo";
  // the words that named the picture are marked on the spoken-word line
  sc.hlAts = [];
  raw.forEach(function(w, i){ var pw = photoWords(w)[0]; if (pw && photoKeys(pw).some(function(k){ return named[k]; })) sc.hlAts.push(i); });
  sc.caption = raw.length <= 16 ? cap(trimPunct(raw.join(" "))) : cap(String(photo.name).split(",")[0].trim());
  return sc;
}
export { photoKeys, photoScene, photoWords };
