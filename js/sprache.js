// Sprache der Oberfläche: Deutsch oder Englisch.
//
// Im Code stehen die deutschen Texte, sie sind zugleich die Schlüssel im Wörterbuch (sprache/en.js).
// Feste Texte übersetzen h(), say() und status() von selbst. Kommen Werte in den Satz, steht dort:
//   t('Takt {n} gelöscht.', { n })      tn(n, 'Eine Note markiert', '{n} Noten markiert')

import EN from './sprache/en.js';

let now = 'de';
export const lang = () => now;
export const isEN = () => now === 'en';
export const setLang = l => { now = l === 'en' ? 'en' : 'de'; };
/** Welche der beiden Sprachen passt zu den Wünschen des Browsers? Im Zweifel Englisch. */
export const preferred = wanted => ([...(wanted || [])].find(l => /^(de|en)\b/i.test(l)) || 'en').slice(0, 2).toLowerCase();

export function t(text, vars) {
  const s = now === 'en' && Object.hasOwn(EN, text) ? EN[text] : text;
  return vars ? s.replace(/\{(\w+)\}/g, (all, k) => vars[k] ?? all) : s;
}
/** Einzahl oder Mehrzahl; {n} ist die Anzahl. */
export const tn = (n, one, many, vars) => t(n === 1 ? one : many, { n, ...vars });
/** Satzanfang: „bar 3“ und „quarter note“ sind im Englischen klein. Deutsche Tonnamen (c′) bleiben, wie sie sind. */
export const cap = s => (now === 'en' && s ? s[0].toUpperCase() + s.slice(1) : s);
/** Kommazahl in der Schreibweise der Sprache */
export const decimal = v => (now === 'en' ? String(v) : String(v).replace('.', ','));
