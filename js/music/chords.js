// Akkordsymbole: lesen, benennen, Töne berechnen, Stufenakkorde.
//
// Gespeichert wird ein Akkord als kurzer Text in internationaler Schreibweise,
// zum Beispiel "F#m7b5/E". Angezeigt wird er je nach Einstellung mit B/B♭ oder H/B.

import { SEMI, mod, fromFifth, fifthIndex, letterName, tonicOf, transpose } from './pitch.js';
import { lang, t } from '../sprache.js';

const pcOf = n => mod(SEMI[n.s] + n.a, 12);

/** Liest einen Tonnamen am Anfang von str: C, F#, Bb, Fis, Es, H … */
function readNote(str, naming) {
  const m = /^([A-Ha-h])/.exec(str);
  if (!m) return null;
  const L = m[1].toUpperCase();
  let rest = str.slice(1), a = 0, r;
  if ((r = /^(bb|♭♭|𝄫)(?!\d)/.exec(rest))) a = -2;
  else if ((r = /^(##|♯♯|𝄪)/.exec(rest))) a = 2;
  else if ((r = /^(#|♯|is)/.exec(rest))) a = 1;
  else if ((r = /^(b|♭|es)/.exec(rest))) a = -1;
  else if ((L === 'A' || L === 'E') && (r = /^s(?!us)/.exec(rest))) a = -1;
  if (naming === 'de' && L === 'B' && a === 0) a = -1;
  return { s: L === 'H' ? 6 : 'CDEFGAB'.indexOf(L), a, lower: m[1] !== L, rest: r ? rest.slice(r[0].length) : rest };
}

const cache = new Map();
/**
 * Versteht ein Akkordsymbol. Ergebnis: { ok: true, … } oder { ok: false, error }.
 * tones: [{ deg, semi, s, a, pc }] vom Grundton aus; parts: Bausteine für die Anzeige.
 */
export function parseChord(text, naming = 'int') {
  const id = lang() + naming + '|' + text; // auch die Fehlermeldung hängt an der Sprache
  if (!cache.has(id)) { if (cache.size > 2000) cache.clear(); cache.set(id, read(String(text).trim(), naming)); }
  return cache.get(id);
}

function read(text, naming) {
  const fail = error => ({ ok: false, text, error });
  if (!text) return fail(t('Kein Akkord eingegeben.'));
  if (/^(n\.?\s?c\.?|kein(\s?akkord)?|tacet)$/i.test(text)) return { ok: true, nc: true, code: 'N.C.', tones: [], parts: [] };
  const root = readNote(text, naming);
  if (!root) return fail(t('„{text}“ beginnt nicht mit einem Grundton (C, D, E, F, G, A, {letzter}).', { text, letzter: naming === 'de' ? t('H oder B') : 'B' }));
  let q = root.rest.replace(/[\s(),[\]]/g, ''), bass = null;
  const slash = /\/([A-Ha-h](?:is|es|#|b|♯|♭|s)?)$/.exec(q);
  if (slash) {
    bass = readNote(slash[1], naming);
    q = q.slice(0, slash.index);
  }
  const c = { third: 4, fifth: 7, sixth: false, seventh: null, sus: [], nine: [], eleven: [], thirteen: [], omit: [], adds: [] };
  let maj = false, dim = false, half = false, ext = 0, delta = false, power = false, alt = false, m;
  const eat = re => { const r = re.exec(q); if (r) q = q.slice(r[0].length); return r; };

  if (eat(/^(dur|major)/i)) { /* Dur ist der Normalfall */ }
  else if (eat(/^(ø|Ø|𝆩|h(?=7|$))/)) { c.third = 3; c.fifth = 6; half = true; }
  else if (eat(/^(dim|°|º|o(?![a-z]))/i)) { c.third = 3; c.fifth = 6; dim = true; }
  else if (eat(/^(aug|\+(?=7|$|sus|add|\/))/i)) c.fifth = 8;
  else if (eat(/^(maj|Maj|MAJ|M|ma(?=\d)|j(?=\d))/)) maj = true;
  else if (eat(/^[Δ△]/)) maj = delta = true;
  else if (eat(/^(moll|min|mi|m|-(?!5))/)) c.third = 3;
  else if (root.lower && naming === 'de') c.third = 3; // a = a-Moll
  if (c.third === 3 && !dim && !half && eat(/^\/?(maj|Maj|M|ma(?=\d)|j(?=\d))/)) maj = true;
  else if (c.third === 3 && !dim && !half && eat(/^[Δ△]/)) maj = delta = true;

  if ((m = eat(/^(6\/9|69|13|11|9|7|6|5|4|2)/))) {
    const n = m[1];
    if (n === '5') { power = true; }
    else if (n === '6') c.sixth = true;
    else if (n === '69' || n === '6/9') { c.sixth = true; c.nine.push(0); }
    else if (n === '4') c.sus.push(4);
    else if (n === '2') c.sus.push(2);
    else ext = +n;
  }
  if (half || delta) ext = ext || 7;

  while (q) {
    if ((m = eat(/^sus(4\/?2|2\/?4|2|4)?/i))) { if (!m[1]) c.sus.push(4); else for (const x of m[1].replace('/', '')) c.sus.push(+x); }
    else if ((m = eat(/^add([b#♭♯]?)(9|11|13|2|4|6)/i))) c.adds.push([+m[2], sign(m[1])]);
    else if (eat(/^alt/i)) { alt = true; ext = ext || 7; }
    else if ((m = eat(/^(?:no|omit|ohne)([35])/i))) c.omit.push(+m[1]);
    else if ((m = eat(/^([b♭\-#♯+])(5|6|9|11|13)/))) {
      const a = sign(m[1]), n = +m[2];
      if (n === 5) c.fifth = 7 + a;
      else if (n === 9) c.nine.push(a);
      else if (n === 11) { if (a < 0) return fail(t('♭11 ist dieselbe Taste wie die große Terz. Meintest du ♯11?')); c.eleven.push(a); }
      else { if (a > 0) return fail(t('♯13 ist dieselbe Taste wie die Septime. Meintest du ♭13?')); c.thirteen.push(a); }
    }
    else if (eat(/^\/?(maj|M|j)7/)) { maj = true; ext = ext || 7; }
    else if ((m = eat(/^\/?(13|11|9|7|6)/))) { const n = +m[1]; if (n === 6) c.sixth = true; else if (n === 7) ext = ext || 7; else if (ext) { (n === 9 ? c.nine : n === 11 ? c.eleven : c.thirteen).push(0); } else c.adds.push([n, 0]); }
    else return fail(t('„{teil}“ in „{text}“ kenne ich nicht. Beispiele: Am, G7, Cmaj7, Dsus4, F♯m7♭5, C/E.', { teil: q, text }));
  }
  if (power && (c.third === 3 || ext || c.sus.length)) return fail(t('„{text}“ widerspricht sich: Ein Powerchord (5) hat weder Terz noch Septime.', { text }));
  if (c.sus.length && c.third === 3) return fail(t('„{text}“ widerspricht sich: sus ersetzt die Terz, m verlangt eine kleine Terz.', { text }));

  if (ext) c.seventh = maj ? 11 : dim ? 9 : 10;
  if (ext >= 9 && !c.nine.length) c.nine.push(0);
  if (ext === 11) c.eleven.push(0);
  if (ext === 13 && !c.thirteen.length) c.thirteen.push(0);
  if (alt) { c.nine = [-1, 1]; c.thirteen = [-1]; c.fifth = null; }
  if (power) c.third = null;
  if (c.sus.length || c.omit.includes(3)) c.third = null;
  if (c.omit.includes(5)) c.fifth = null;

  // Töne
  const raw = [[1, 0]];
  if (c.sus.includes(2)) raw.push([2, 2]);
  if (c.third) raw.push([3, c.third]);
  if (c.sus.includes(4)) raw.push([4, 5]);
  if (c.fifth) raw.push([5, c.fifth]);
  if (c.sixth) raw.push([6, 9]);
  if (c.seventh) raw.push([7, c.seventh]);
  for (const a of c.nine) raw.push([9, 14 + a]);
  for (const a of c.eleven) raw.push([11, 17 + a]);
  for (const a of c.thirteen) raw.push([13, 21 + a]);
  for (const [n, a] of c.adds) raw.push([n, { 2: 2, 4: 5, 6: 9, 9: 14, 11: 17, 13: 21 }[n] + a]);
  const rootPc = pcOf(root), seen = new Set(), tones = [];
  for (const [deg, semi] of raw) {
    const pc = mod(rootPc + semi, 12);
    if (seen.has(pc)) continue;
    seen.add(pc);
    const s = (root.s + deg - 1) % 7;
    let a = mod(pc - SEMI[s], 12);
    if (a > 6) a -= 12;
    tones.push({ deg, semi, s, a, pc });
  }

  // Name in Bausteinen
  const parts = [];
  const up = t => parts.push({ t, up: true });
  const alts = [];
  const isHalf = c.third === 3 && c.fifth === 6 && c.seventh === 10;
  let num = '';
  if (c.sixth && c.nine.includes(0) && !ext) num = '6/9';
  else if (c.sixth) num = '6';
  if (ext) num = (maj ? 'maj' : '') + ext + (c.sixth ? '/6' : '');
  if (power) num = '5';
  let head = '';
  if (dim || (c.third === 3 && c.fifth === 6 && !c.seventh && !isHalf)) head = 'dim';
  else if (c.third === 3) head = 'm';
  else if (c.fifth === 8 && !ext && !c.sixth) head = 'aug';
  if (c.fifth === 6 && head !== 'dim') alts.push('b5');
  if (c.fifth === 8 && head !== 'aug') alts.push('#5');
  for (const a of c.nine) if (a && !alt) alts.push((a < 0 ? 'b' : '#') + '9');
  if (ext === 7 && c.nine.includes(0)) alts.push('9');
  for (const a of c.eleven) if (a) alts.push('#11'); else if (ext && ext < 11) alts.push('11');
  for (const a of c.thirteen) if (a && !alt) alts.push('b13'); else if (ext && ext < 13 && !alt) alts.push('13');
  const sus = c.sus.length ? 'sus' + [...new Set(c.sus)].sort().reverse().join('') : '';
  const adds = c.adds.map(([n, a]) => 'add' + (a < 0 ? 'b' : a > 0 ? '#' : '') + n).join('');
  const omit = c.omit.map(n => 'no' + n).join('');
  const altText = alt ? 'alt' : alts.join('');
  if (head === 'm') parts.push({ t: 'm', up: false });
  if (head === 'dim') up('°');
  if (head === 'aug') up('+');
  const paren = altText && (alts.length > 1 || !num || (head === 'm' && maj));
  const tail = (head === 'm' && maj && !paren ? '(' + num + ')' : pretty(num)) + sus + adds + (paren && !alt ? '(' + pretty(altText) + ')' : pretty(altText)) + omit;
  if (tail) up(tail);
  const ascii = n => 'CDEFGAB'[n.s] + (n.a < 0 ? 'b'.repeat(-n.a) : '#'.repeat(n.a));
  const quality = head + num + sus + adds + altText + omit;
  const code = ascii(root) + (/^b\d/.test(quality) || /^#\d/.test(quality) ? '(' + quality + ')' : quality) + (bass ? '/' + ascii(bass) : '');
  return {
    ok: true, text, code, root: { s: root.s, a: root.a }, bass: bass && { s: bass.s, a: bass.a }, tones, parts, quality,
    bassPc: pcOf(bass || root), rootPc, pcs: new Set(tones.map(t => t.pc)),
    shape: { ...c, ext, maj, dim, half: isHalf, power, alt, head },
  };
}
const sign = x => ('#♯+'.includes(x) && x ? 1 : x ? -1 : 0);
const pretty = s => s.replace(/#(?=\d)/g, '♯').replace(/b(?=\d)/g, '♭');

/** Name zum Anzeigen, z. B. "F♯m7♭5/E". */
export function chordName(ch, naming = 'int') {
  if (!ch.ok) return ch.text;
  if (ch.nc) return 'N.C.';
  return letterName(ch.root, naming) + ch.parts.map(p => p.t).join('') + (ch.bass ? '/' + letterName(ch.bass, naming) : '');
}

const DEGREE = { 1: 'Grundton', 2: 'Sekunde', 3: 'Terz', 4: 'Quarte', 5: 'Quinte', 6: 'Sexte', 7: 'Septime', 9: 'None', 11: 'Undezime', 13: 'Tredezime' };
/** Rolle einer Tonhöhe im Akkord ("Terz") oder null. */
export function roleOf(ch, midiNote) {
  if (!ch?.ok || ch.nc) return null;
  const tone = ch.tones.find(x => x.pc === mod(midiNote, 12));
  if (tone) return t(DEGREE[tone.deg]);
  return ch.bass && ch.bassPc === mod(midiNote, 12) ? t('Basston') : null;
}

/** Verschiebt einen gespeicherten Akkord um df Quinten. */
export function transposeCode(code, df) {
  const ch = parseChord(code);
  if (!ch.ok || ch.nc) return code;
  const move = n => {
    const p = transpose({ ...n, o: 4 }, df, 0);
    let f = fifthIndex(p);
    if (f > 9) f -= 12;
    if (f < -7) f += 12;
    const r = fromFifth(f);
    return 'CDEFGAB'[r.s] + (r.a < 0 ? 'b'.repeat(-r.a) : '#'.repeat(r.a));
  };
  const old = /^[A-G][#b]*/.exec(ch.code)[0];
  const body = ch.bass ? ch.code.slice(old.length, ch.code.lastIndexOf('/')) : ch.code.slice(old.length);
  return move(ch.root) + body + (ch.bass ? '/' + move(ch.bass) : '');
}

// ---------------------------------------------------------------- Stufenakkorde und Vorlagen

const MAJ = { off: [0, 2, 4, -1, 1, 3, 5], three: ['', 'm', 'm', '', '', 'm', 'dim'], four: ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'], roman: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'] };
const MIN = { off: [0, 2, -3, -1, 1, -4, -2], three: ['m', 'dim', '', 'm', '', '', ''], four: ['m7', 'm7b5', 'maj7', 'm7', '7', 'maj7', '7'], roman: ['i', 'ii°', 'III', 'iv', 'V', 'VI', 'VII'] };
const table = key => (key.mode === 'moll' ? MIN : MAJ);
const rootAt = (key, off) => { // Grundton off Quinten über der Tonika
  let f = fifthIndex(tonicOf(key)) + off;
  if (f > Math.max(10, key.f + 5)) f -= 12;
  if (f < Math.min(-8, key.f - 1)) f += 12;
  const r = fromFifth(f);
  return 'CDEFGAB'[r.s] + (r.a < 0 ? 'b'.repeat(-r.a) : '#'.repeat(r.a));
};
/** Die sieben Stufenakkorde der Tonart (in Moll mit Dur-Dominante). */
export function diatonic(key, sevenths = false) {
  const t = table(key);
  return t.off.map((o, i) => ({ roman: t.roman[i], code: rootAt(key, o) + (sevenths ? t.four : t.three)[i] }));
}
/** Häufige leiterfremde Akkorde, mit ihrer Aufgabe. */
export function borrowed(key) {
  const mk = (off, q, why) => ({ code: rootAt(key, off) + q, why });
  return key.mode === 'moll'
    ? [mk(1, '7', 'Dominante'), mk(1, 'm', 'Moll-v'), mk(-1, '', 'dorische IV'), mk(0, '7', 'führt zu iv'), mk(-5, '', 'Neapolitaner'), mk(5, 'dim7', 'Leitton-Akkord')]
    : [mk(1, '7', 'Dominante'), mk(2, '7', 'führt zu V'), mk(3, '7', 'führt zu ii'), mk(4, '7', 'führt zu vi'), mk(0, '7', 'führt zu IV'), mk(-1, 'm', 'Moll-iv'), mk(-2, '', '♭VII'), mk(-4, '', '♭VI')];
}

/** Vorlagen: jede Zahl eine Stufe, jede innere Liste ein Takt. q ersetzt die Akkordart. */
export const PRESETS = [
  { name: 'Pop: I – V – vi – IV', mode: 'dur', bars: [[1], [5], [6], [4]] },
  { name: 'Pop: vi – IV – I – V', mode: 'dur', bars: [[6], [4], [1], [5]] },
  { name: 'Fünfziger: I – vi – IV – V', mode: 'dur', bars: [[1], [6], [4], [5]] },
  { name: 'Kadenz: I – IV – V – I', mode: 'dur', bars: [[1], [4], [5], [1]] },
  { name: 'Jazz: ii7 – V7 – Imaj7', mode: 'dur', bars: [['2:m7'], ['5:7'], ['1:maj7'], ['1:maj7']] },
  { name: 'Kanon-Folge', mode: 'dur', bars: [[1, 5], [6, 3], [4, 1], [4, 5]] },
  { name: '12-Takt-Blues', mode: 'dur', bars: [['1:7'], ['1:7'], ['1:7'], ['1:7'], ['4:7'], ['4:7'], ['1:7'], ['1:7'], ['5:7'], ['4:7'], ['1:7'], ['5:7']] },
  { name: 'Moll-Kadenz: i – iv – V – i', mode: 'moll', bars: [[1], [4], [5], [1]] },
  { name: 'Moll-Pop: i – VI – III – VII', mode: 'moll', bars: [[1], [6], [3], [7]] },
  { name: 'Andalusisch: i – VII – VI – V', mode: 'moll', bars: [[1], [7], [6], [5]] },
  { name: 'Quintfall in Moll', mode: 'moll', bars: [[1, 4], [7, 3], [6, 2], [5, 1]] },
];
/** Löst eine Vorlage in Akkorde auf: [[code, code], …] je Takt. */
export function presetBars(preset, key) {
  const k = { ...key, mode: preset.mode }, t = table(k);
  return preset.bars.map(bar => bar.map(x => {
    const [d, q] = String(x).split(':');
    return rootAt(k, t.off[d - 1]) + (q ?? t.three[d - 1]);
  }));
}

// ---------------------------------------------------------------- Töne für das Klavier

/** Begleitgriff: Bass und drei bis vier Töne nahe am vorigen Griff. */
export function pianoVoicing(ch, prev = null) {
  if (!ch?.ok || ch.nc) return [];
  let bass = 36 + mod(ch.bassPc - 0, 12);
  if (bass < 40) bass += 12;
  let tones = ch.tones.slice();
  if (tones.length > 4) tones = tones.filter(t => t.deg !== 1 && !(t.deg === 5 && t.semi === 7));
  const pcs = tones.map(t => t.pc).slice(0, 5);
  const center = prev ? prev.reduce((a, b) => a + b, 0) / prev.length : 62;
  let best = null;
  for (let start = 52; start <= 64; start++) {
    const v = pcs.map(pc => start + mod(pc - start, 12)).sort((a, b) => a - b);
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    let cost = Math.abs(mean - center) + (prev ? v.reduce((s, n) => s + Math.min(...prev.map(p => Math.abs(p - n))), 0) : 0);
    for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] === 1) cost += 1.5;
    if (!best || cost < best.cost) best = { cost, v };
  }
  return [bass, ...best.v.filter(n => n !== bass)];
}

/** Welche Stufenakkorde passen zu diesen Melodietönen? weights: Tonklasse → Gewicht. */
export function suggestChords(key, weights) {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  if (!total) return [];
  return [...diatonic(key), ...borrowed(key).slice(0, 1)]
    .map(({ code }) => {
      const ch = parseChord(code);
      let hit = 0;
      for (const [pc, w] of Object.entries(weights)) if (ch.pcs.has(+pc)) hit += w * (+pc === ch.rootPc ? 1.08 : 1);
      return { code, fit: hit / total };
    })
    .sort((a, b) => b.fit - a.fit).filter(x => x.fit >= 0.5).slice(0, 4);
}
