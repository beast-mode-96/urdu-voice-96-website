// Urdu Voice 96 public API: public qaida board data + input validation.
// The private voice core, formula and pronunciation engine are NOT here;
// generated audio must carry an AI label and is never claimed ear-verified.
export const QAIDA40 = [
  ["ا","Alif"],["ب","Be"],["پ","Pe"],["ت","Te"],["ٹ","Ṭe"],["ث","Se"],["ج","Jeem"],["چ","Che"],
  ["ح","Ḥe"],["خ","Khe"],["د","Dal"],["ڈ","Ḍal"],["ذ","Zal"],["ر","Re"],["ڑ","Ṛe"],["ز","Ze"],
  ["ژ","Zhe"],["س","Seen"],["ش","Sheen"],["ص","Swad"],["ض","Zwad"],["ط","Toe"],["ظ","Zoe"],["ع","Ain"],
  ["غ","Ghain"],["ف","Fe"],["ق","Qaf"],["ک","Kaf"],["گ","Gaf"],["ل","Lam"],["م","Meem"],["ن","Noon"],
  ["ں","Noon Ghunna"],["و","Wao"],["ہ","Gol He"],["ھ","Do-chashmi He"],["ء","Hamza"],["ی","Chhoṭi Ye"],["ے","Baṛi Ye"],
  ["آ","Alif Madd"]
].map(([letter,name],index)=>({index,letter,name}));
export function lookupLetter(letter) {
  return QAIDA40.find((x) => x.letter === letter) ?? null;
}
export function validateWordInput(word) {
  const s = String(word ?? "").trim();
  if (!s) return { ok: false, reason: "empty" };
  if ([...s].length > 40) return { ok: false, reason: "too_long" };
  if (/[\u0900-\u097F]/.test(s)) return { ok: false, reason: "devanagari_not_urdu" };
  if (!/^[\u0600-\u06FF\u0750-\u077F\s]*[^\u0600-\u06FF\u0750-\u077F\s]+[\u0600-\u06FF\u0750-\u077F\s]*$/.test(s)) return { ok: false, reason: "urdu_script_only" };
  return { ok: true, word: s };
}
export function nextLetter(completedIndexes = []) {
  const done = new Set(completedIndexes);
  return QAIDA40.find((x) => !done.has(x.index)) ?? null;
}
export function aiLabel() { return "AI-generated voice"; }
