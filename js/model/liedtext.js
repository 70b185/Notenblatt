// Liedtext: Silben hängen an ihren Noten, je Strophe eine.
//
// ev.ly[Strophe] = { s, c }   s = Silbe, c = was danach kommt: '-' das Wort geht weiter, '' Wortende.
//                             Leeres s: Die Note hält die Silbe davor, c sagt wie: '-' oder '_'.
// staff.wait[Strophe] = Text, für den noch keine Noten da sind. Er rückt nach, sobald welche kommen.
//
// Eintippen lässt sich der Text am Stück: Leerzeichen trennt Wörter, - trennt Silben, _ hält eine Silbe
// eine Note länger, * lässt eine Note aus, ~ schreibt ein Leerzeichen innerhalb einer Silbe.

import { dia } from '../music/pitch.js';

export const MAX_VERSES = 6;

/** Noten, die eine Silbe tragen können: alle außer denen, die nur herübergebunden sind. */
export function singable(staff) {
  const out = [];
  let prev = null;
  for (const e of staff.events) {
    if (!e.p.length) { prev = null; continue; }
    const tied = prev && prev.t + prev.d === e.t && e.p.every(p => prev.p.some(q => q.tie && q.a === p.a && dia(q) === dia(p)));
    if (!tied) out.push(e);
    prev = e;
  }
  return out;
}
/** Anzahl der Strophen, die schon Text haben. */
export const verseCount = staff => Math.max(0, ...staff.events.map(e => e.ly?.length || 0), ...Object.keys(staff.wait || {}).map(v => +v + 1));
export const hasLyrics = score => score.staves.some(st => st.events.some(e => e.ly) || Object.keys(st.wait || {}).length > 0);

/** Setzt oder löscht (syl = null) die Silbe einer Note. */
export function putSyllable(ev, v, syl) {
  const ly = ev.ly ? ev.ly.slice() : [];
  while (ly.length <= v) ly.push(null);
  ly[v] = syl && (syl.s || syl.c) ? { s: syl.s, c: syl.c || '' } : null;
  while (ly.length && !ly.at(-1)) ly.pop();
  if (ly.length) ev.ly = ly; else delete ev.ly;
}

// ---------------------------------------------------------------- Text ↔ Silben

/** Zerlegt Text in Silben: { s, c } oder { skip: true } für eine Note ohne Silbe. */
export function parseText(text) {
  const out = [];
  for (const word of text.replace(/[‐‑–—]/g, '-').split(/\s+/)) {
    if (!word) continue;
    if (/^\*+$/.test(word)) { for (const _ of word) out.push({ skip: true }); continue; }
    const parts = word.split('-');
    parts.forEach((p, i) => {
      const last = i === parts.length - 1, m = /^(.*?)(_*)$/.exec(p), s = m[1].replace(/_/g, '').replace(/~/g, ' ');
      if (s) out.push({ s, c: last ? '' : '-' });
      else if (!last && !m[2]) out.push(i || out.length ? { s: '', c: '-' } : { s: '-', c: '' });
      for (const _ of m[2]) out.push({ s: '', c: '_' });
    });
  }
  return out;
}
export function toText(list) {
  let t = '';
  for (const y of list) {
    if (!y || y.skip) t += (t && !/[\s]$/.test(t) ? ' ' : '') + '*';
    else if (!y.s) t += y.c;
    else t += (t && !t.endsWith('-') ? ' ' : '') + y.s.replace(/ /g, '~') + (y.c === '-' ? '-' : '');
  }
  return t;
}
/** Der ganze Text einer Strophe, auch der noch wartende. */
export function verseText(staff, v) {
  const list = singable(staff).map(e => e.ly?.[v] || null), last = list.findLastIndex(Boolean), wait = staff.wait?.[v] || '', t = toText(list.slice(0, last + 1));
  return t + (t && wait && !t.endsWith('-') ? ' ' : '') + wait;
}
/** Verteilt den Text einer Strophe neu auf die Noten. Was übrig bleibt, wartet auf weitere Noten. */
export function setVerse(staff, v, text) {
  for (const e of staff.events) putSyllable(e, v, null);
  keepWaiting(staff, v, parseText(text));
  flow(staff);
}
function keepWaiting(staff, v, list) {
  const wait = { ...(staff.wait || {}) };
  if (list.length) wait[v] = toText(list); else delete wait[v];
  if (Object.keys(wait).length) staff.wait = wait; else delete staff.wait;
}
/** Verteilt Silben ab einer Note, was übrig bleibt, wartet. Ergebnis: Kennung der letzten belegten Note. */
export function pour(staff, v, from, list) {
  const notes = singable(staff);
  let i = Math.max(0, notes.indexOf(from)), last = from;
  list = list.slice();
  while (i < notes.length && list.length) { const y = list.shift(); putSyllable(notes[i], v, y.skip ? null : y); last = notes[i++]; }
  if (list.length) keepWaiting(staff, v, [...list, ...parseText(staff.wait?.[v] || '')]);
  return last.id;
}
/** Lässt wartenden Text auf neue Noten hinter dem bisherigen Text nachrücken. */
export function flow(staff) {
  if (!staff.wait) return;
  const notes = singable(staff);
  for (const v of Object.keys(staff.wait).map(Number)) {
    const list = parseText(staff.wait[v]);
    let i = notes.findLastIndex(e => e.ly?.[v]) + 1;
    while (i < notes.length && list.length) { const y = list.shift(); if (!y.skip) putSyllable(notes[i], v, y); i++; }
    keepWaiting(staff, v, list);
  }
}
/** Vor dem Löschen einer Note: War sie die letzte mit Text und wartet noch welcher, wartet ihre Silbe wieder mit. */
export function rescue(staff, ev) {
  if (!staff.wait || !ev.ly) return;
  for (const v of Object.keys(staff.wait).map(Number)) if (ev.ly[v] && singable(staff).findLast(e => e.ly?.[v]) === ev) keepWaiting(staff, v, [ev.ly[v], ...parseText(staff.wait[v])]);
}
/** Vor dem Löschen einer Strophe rücken die folgenden auf. */
export function dropVerse(staff, v) {
  for (const e of staff.events) if (e.ly) { const ly = e.ly.filter((_, i) => i !== v); while (ly.length && !ly.at(-1)) ly.pop(); if (ly.length) e.ly = ly; else delete e.ly; }
  if (staff.wait) { const w = {}; for (const [k, t] of Object.entries(staff.wait)) if (+k !== v) w[+k > v ? k - 1 : k] = t; if (Object.keys(w).length) staff.wait = w; else delete staff.wait; }
}

// ---------------------------------------------------------------- Silben trennen (Deutsch)

const VOWEL = 'aeiouyäöüáàâéèêëíìîïóòôúùûœæ';
const PAIR = /^(aa|ee|oo|ai|ay|ei|ey|au|äu|eu|ie)/;
const UNIT = /^(sch|ch|ck|ph|th|qu|rh|sh)/;
const ONSET = new Set(['schl', 'schm', 'schn', 'schr', 'schw', 'bl', 'br', 'dr', 'fl', 'fr', 'gl', 'gr', 'kl', 'kn', 'kr', 'pfl', 'pl', 'pr', 'spr', 'str', 'tr', 'zw']);
/** Trennt ein Wort in Sprechsilben. Zusammengesetzte Wörter gelingen meist, nicht immer. */
export function hyphenate(word) {
  const m = /^([^\p{L}]*)(.*?)([^\p{L}]*)$/u.exec(word), core = m[2], low = core.toLocaleLowerCase('de');
  if (core.length < 3 || /[-_*~]/.test(core)) return word;
  // in Laute zerlegen: v = Selbstlaut (auch doppelte), k = Mitlaut (auch sch, ch, ck …)
  const u = [];
  for (let i = 0; i < low.length;) {
    const rest = low.slice(i), y = low[i] === 'y' && VOWEL.includes(low[i + 1] || '');
    const n = UNIT.exec(rest)?.[0].length || (PAIR.exec(rest)?.[0].length ?? 1), v = !UNIT.test(rest) && VOWEL.includes(low[i]) && !y;
    u.push({ at: i, v, t: low.slice(i, i + n) }); i += n;
  }
  const cuts = new Set(), prefix = /^(ver|zer|ent|er|un|aus|miss|vor)(?=[aeiouäöü])/.exec(low);
  if (prefix && low.length > prefix[0].length + 2) cuts.add(prefix[0].length);
  let last = -1;
  u.forEach((x, i) => {
    if (!x.v) return;
    if (last >= 0) {
      const mid = u.slice(last + 1, i);
      let k = i; // hier beginnt die neue Silbe
      if (mid.length) {
        k = i - 1;
        if (mid.length > 2 || (mid.length === 2 && last < 0)) for (let j = Math.max(1, mid.length - 3); j < mid.length - 1; j++) if (ONSET.has(mid.slice(j).map(q => q.t).join('')) ) { k = last + 1 + j; break; }
        if (k === i - 1 && mid.length > 2 && /^s[tp]$/.test(mid.slice(-2).map(q => q.t).join('')) && /[bdgkpt]$/.test(mid.at(-3).t)) k = i - 2; // Abend-stern
      }
      const at = u[k].at;
      if (![...cuts].some(c => c > u[last].at && c <= x.at)) cuts.add(at);
    }
    last = i;
  });
  const list = [...cuts].filter(c => c > 0 && c < core.length).sort((a, b) => a - b);
  return m[1] + [0, ...list].map((c, i) => core.slice(c, list[i])).join('-') + m[3];
}
/** Trennt alle Wörter, die noch keine Trennstriche haben. */
export const hyphenateText = text => text.split(/(\s+)/).map(w => (/\s/.test(w) ? w : hyphenate(w))).join('');
