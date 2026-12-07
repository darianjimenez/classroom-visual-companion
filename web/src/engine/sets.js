// A helper the engine's files share: word lists turned into lookup tables, so "is this one of them?" is one step.

/** a list of words, or one string of words with spaces between, as a lookup table: toSet("bat ball").bat is 1 */
export function toSet(list){
  var o = {};
  (Array.isArray(list) ? list : String(list).split(" ")).forEach(function(w){ o[w] = 1; });
  return o;
}
