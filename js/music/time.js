// Zeit: Notenwerte, Taktgliederung, Pausen, Balkengruppen.
//
// Alle Zeiten sind ganze Zahlen ("Ticks"). Eine Viertel hat 3360 Ticks; damit gehen
// Punktierungen, 64tel, Triolen, Quintolen und Septolen ohne Rundung auf.

import { decimal, isEN, lang, t } from '../sprache.js';

export const Q = 3360;
export const WHOLE = 4 * Q;
export const VALUES = [1, 2, 4, 8, 16, 32, 64];
const FINEST = WHOLE / 128;

export const valueTicks = (base, dots = 0) => (WHOLE / base) * (2 - 1 / 2 ** dots);

/** Zerlegt eine Dauer in Grundwert und Punkte, wenn ein einziges Zeichen reicht. */
export function asValue(ticks, maxDots = 2) {
  for (const base of VALUES) {
    for (let dots = 0; dots <= maxDots; dots++) if (valueTicks(base, dots) === ticks) return { base, dots };
  }
  return ticks === FINEST ? { base: 128, dots: 0 } : null;
}

const VALUE_NAMES = {
  de: { 1: 'Ganze', 2: 'Halbe', 4: 'Viertel', 8: 'Achtel', 16: 'Sechzehntel', 32: 'Zweiunddreißigstel', 64: 'Vierundsechzigstel', 128: '128stel' },
  en: { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: 'sixteenth', 32: 'thirty-second', 64: 'sixty-fourth', 128: '128th' },
};
export const valueName = ({ base, dots }) => (isEN() ? (dots === 2 ? 'double-dotted ' : dots ? 'dotted ' : '') + VALUE_NAMES.en[base] + ' note' : (dots === 2 ? 'doppelt punktierte ' : dots ? 'punktierte ' : '') + VALUE_NAMES.de[base]);

// ---------------------------------------------------------------- Taktgliederung

const bin = (a, d) => ({ a, d, rest: true, get kids() { return d > FINEST ? [bin(a, d / 2), bin(a + d / 2, d / 2)] : null; } });
const seq = (a, sizes, make) => { let t = a; return sizes.map(n => { const k = make(t, n); t += k.d; return k; }); };
/** Dreiergruppe: in zusammengesetzten Takten darf eine Pause die ersten zwei Drittel zusammenfassen. */
const three = (a, u, pair) => ({ a, d: 3 * u, rest: pair, pair, kids: [bin(a, u), bin(a + u, u), bin(a + 2 * u, u)] });

/** Übliche Gliederung ungerader Takte. */
export function defaultGroups(num, den) {
  const table = { 5: [3, 2], 7: den >= 8 ? [2, 2, 3] : [4, 3], 8: den >= 8 ? [3, 3, 2] : [4, 4], 10: [3, 3, 2, 2], 11: [3, 3, 3, 2], 13: [3, 3, 3, 2, 2], 14: [3, 3, 2, 3, 3], 16: [4, 4, 4, 4] };
  if (table[num]) return table[num];
  const out = [];
  let left = num;
  while (left > 4) { out.push(3); left -= 3; }
  if (left === 4) out.push(2, 2); else if (left) out.push(left);
  return out;
}

const cache = new Map();
/** Alles, was die Taktart über den Takt aussagt. Zeiten zählen ab Taktanfang. */
export function meterOf(time) {
  const id = `${time.num}/${time.den}/${(time.groups || []).join('+')}`;
  if (!cache.has(id)) cache.set(id, build(time));
  return cache.get(id);
}

function build({ num, den, groups }) {
  const u = WHOLE / den, len = num * u;
  const compound = num % 3 === 0 && (num > 3 || den >= 8) && !groups?.length;
  let kids, beats, coarse, fine, felt;
  if (compound) {
    const n = num / 3;
    const parts = seq(0, Array(n).fill(3), a => three(a, u, true));
    beats = parts.map(k => k.a);
    kids = n === 4 ? [{ a: 0, d: 6 * u, rest: true, kids: parts.slice(0, 2) }, { a: 6 * u, d: 6 * u, rest: true, kids: parts.slice(2) }] : n === 1 ? parts[0].kids : parts;
    coarse = fine = [...beats, len];
    felt = 3 * u;
  } else if (groups?.length || num > 4 || (num === 4 && den === 4) || (num === 4 && den === 2)) {
    const g = groups?.length ? groups : num === 4 ? [2, 2] : defaultGroups(num, den);
    const small = den >= 8;
    kids = seq(0, g, (a, n) => (n === 1 ? bin(a, u) : n === 2 ? { ...bin(a, 2 * u), kids: [bin(a, u), bin(a + u, u)] } : n === 3 ? three(a, u, small) : { a, d: n * u, rest: n === 4, kids: n === 4 ? [bin(a, 2 * u), bin(a + 2 * u, 2 * u)] : Array.from({ length: n }, (_, i) => bin(a + i * u, u)) }));
    const starts = [...kids.map(k => k.a), len];
    beats = small ? kids.map(k => k.a) : Array.from({ length: num }, (_, i) => i * u);
    fine = small ? starts : range(0, len, Math.min(u, Q));
    coarse = den === 2 ? range(0, len, u) : starts;
    felt = small ? null : u;
  } else {
    // 1–3 gleiche Schläge und 2/2
    const parts = Array.from({ length: num }, (_, i) => bin(i * u, u));
    kids = num === 1 ? bin(0, u).kids : parts;
    beats = parts.map(k => k.a);
    fine = range(0, len, Math.min(u, Q));
    coarse = den === 2 ? range(0, len, u) : [0, len];
    felt = u;
  }
  return { len, unit: u, compound, beats, felt: felt || u, coarse, fine, tree: { a: 0, d: len, rest: false, kids } };
}
function range(a, b, step) { const r = []; for (let t = a; t < b; t += step) r.push(t); r.push(b); return r; }

/** Gliederung im Inneren einer N-tole, in notierten Werten: n gleiche Einheiten. */
export function tupletTree(n, unit) {
  const kids = n === 3 ? three(0, unit, true).kids : Array.from({ length: n }, (_, i) => bin(i * unit, unit));
  return { a: 0, d: n * unit, rest: false, pair: n === 3, kids };
}

/** Füllt die Lücke [a, b) mit Pausen, die die Schläge des Taktes sichtbar lassen. */
export function fillRests(node, a, b, out = []) {
  const end = node.a + node.d;
  a = Math.max(a, node.a);
  b = Math.min(b, end);
  if (b <= a) return out;
  if (a === node.a && b === end && node.rest && asValue(node.d, 1)) { out.push([a, node.d]); return out; }
  const kids = node.kids;
  if (!kids) { out.push([a, b - a]); return out; }
  if (node.pair && a === node.a && b >= kids[2].a) { out.push([a, kids[2].a - a]); a = kids[2].a; }
  for (const k of kids) fillRests(k, a, b, out);
  return out;
}

function strongestCuts(node, a, b) {
  for (let n = node; n?.kids;) {
    const cuts = n.kids.map(k => k.a).filter(t => t > a && t < b);
    if (cuts.length) return cuts;
    n = n.kids.find(k => k.a <= a && b <= k.a + k.d);
  }
  return [];
}

/**
 * Zerlegt eine Note [a, b) in übergebundene Werte. Ein Wert, den ein einziges Zeichen
 * darstellen kann, bleibt ganz; in zusammengesetzten Takten bleiben die Dreiergruppen sichtbar.
 */
export function splitNote(meter, a, b, maxDots = 1) {
  const whole = asValue(b - a, maxDots);
  if (whole && !hidesBeat(meter, a, b)) return [[a, b - a]];
  let best = null;
  for (const c of strongestCuts(meter.tree, a, b)) {
    const r = [...splitNote(meter, a, c, maxDots), ...splitNote(meter, c, b, maxDots)];
    if (!best || r.length < best.length || (r.length === best.length && r[0][1] > best[0][1])) best = r;
  }
  return best || [[a, b - a]];
}
function hidesBeat(meter, a, b) {
  if (!meter.compound) return false;
  const inside = meter.beats.filter(t => t > a && t < b);
  if (!inside.length) return false;
  const g = 3 * meter.unit;
  return a % g !== 0 || b % g !== 0;
}

/** Name der Zeitposition im Takt: "2", "2+", "3e", "3+e" …, englisch "2", "2&", "3e", "3a" */
export function beatLabel(meter, at) {
  let i = 0;
  while (i + 1 < meter.beats.length && meter.beats[i + 1] <= at) i++;
  const rest = at - meter.beats[i];
  if (!rest) return String(i + 1);
  const span = (meter.beats[i + 1] ?? meter.len) - meter.beats[i];
  if (rest * 2 === span) return i + 1 + (isEN() ? '&' : '+');
  if (meter.compound || span === 3 * meter.unit) {
    if (rest === meter.unit) return t('{n} (2. {teil})', { n: i + 1, teil: partName(meter.unit) });
    if (rest === 2 * meter.unit) return t('{n} (3. {teil})', { n: i + 1, teil: partName(meter.unit) });
  }
  if (rest * 4 === span) return i + 1 + 'e';
  if (rest * 4 === 3 * span) return i + 1 + (isEN() ? 'a' : '+e');
  return t('{n} und {rest}', { n: i + 1, rest: decimal(Math.round((rest / span) * 100) / 100) });
}
const partName = u => VALUE_NAMES[lang()][WHOLE / u] || t('Teil');

/** Zählzeiten eines Taktes: 1 e + e, in Triolen 1 ta te; englisch 1 e & a und 1 & a. quiet: Schlag ohne neue Note. */
export function countLabels(m, items) {
  const mt = meterOf(m.time), u = mt.compound ? mt.unit : mt.felt, off = m.t - m.origin, out = new Map(), [and, late, third1, third2] = isEN() ? ['&', 'a', '&', 'a'] : ['+', 'e', 'ta', 'te'];
  for (const it of items) {
    if (it.kind !== 'note' || !it.first || it.heads.some(h => h.tieIn)) continue;
    const t = it.t - m.origin, k = Math.floor(t / u), f = (t - k * u) / u, eq = x => Math.abs(f - x) < 1e-6;
    const label = eq(0) ? String(k + 1) : eq(0.5) ? and : eq(0.25) ? 'e' : eq(0.75) ? late : eq(1 / 3) ? third1 : eq(2 / 3) ? third2 : '';
    if (label) out.set(it.t, { t: it.t, label, quiet: false });
  }
  for (let t = 0; t < mt.len; t += u) if (t >= off && t < off + m.len && !out.has(t + m.origin)) out.set(t + m.origin, { t: t + m.origin, label: String(Math.round(t / u) + 1), quiet: true });
  return [...out.values()].sort((a, b) => a.t - b.t);
}

/** Swing: verschiebt die zweite Hälfte jedes Paares. amount = Anteil der ersten Note in Prozent. */
export function swingTicks(t, amount, unit) {
  if (!amount || amount === 50) return t;
  const pair = (WHOLE / unit) * 2, base = Math.floor(t / pair) * pair, f = (t - base) / pair, s = amount / 100;
  return base + pair * (f < 0.5 ? f * 2 * s : s + (f - 0.5) * 2 * (1 - s));
}
