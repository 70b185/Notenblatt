// Griffbilder für die Gitarre (Standardstimmung E A D G H E).
//
// Ein Griff ist eine Liste von sechs Bünden, tiefe Saite zuerst: −1 = nicht spielen, 0 = leer.

import { mod } from './pitch.js';

export const TUNING = [40, 45, 50, 55, 59, 64];
const x = -1;

// Griffe, die jeder kennt. Sie stehen in der Auswahl vorn.
const KNOWN = {
  C: [x, 3, 2, 0, 1, 0], C7: [x, 3, 2, 3, 1, 0], Cmaj7: [x, 3, 2, 0, 0, 0], Cadd9: [x, 3, 2, 0, 3, 0], 'C/G': [3, 3, 2, 0, 1, 0], 'C/E': [0, 3, 2, 0, 1, 0], C6: [x, 3, 2, 2, 1, 0], C9: [x, 3, 2, 3, 3, 3],
  D: [x, x, 0, 2, 3, 2], Dm: [x, x, 0, 2, 3, 1], D7: [x, x, 0, 2, 1, 2], Dm7: [x, x, 0, 2, 1, 1], Dmaj7: [x, x, 0, 2, 2, 2], Dsus4: [x, x, 0, 2, 3, 3], Dsus2: [x, x, 0, 2, 3, 0], D6: [x, x, 0, 2, 0, 2], 'D/F#': [2, x, 0, 2, 3, 2],
  E: [0, 2, 2, 1, 0, 0], Em: [0, 2, 2, 0, 0, 0], E7: [0, 2, 0, 1, 0, 0], Em7: [0, 2, 2, 0, 3, 0], Emaj7: [0, 2, 1, 1, 0, 0], Esus4: [0, 2, 2, 2, 0, 0], 'E7#9': [0, 7, 6, 7, 8, 0], E7sus4: [0, 2, 0, 2, 0, 0],
  F: [1, 3, 3, 2, 1, 1], Fmaj7: [x, x, 3, 2, 1, 0], Fm: [1, 3, 3, 1, 1, 1], F7: [1, 3, 1, 2, 1, 1],
  G: [3, 2, 0, 0, 0, 3], G7: [3, 2, 0, 0, 0, 1], Gmaj7: [3, 2, 0, 0, 0, 2], G6: [3, 2, 0, 0, 0, 0], Gsus4: [3, x, 0, 0, 1, 3], 'G/B': [x, 2, 0, 0, 0, 3],
  A: [x, 0, 2, 2, 2, 0], Am: [x, 0, 2, 2, 1, 0], A7: [x, 0, 2, 0, 2, 0], Am7: [x, 0, 2, 0, 1, 0], Amaj7: [x, 0, 2, 1, 2, 0], Asus4: [x, 0, 2, 2, 3, 0], Asus2: [x, 0, 2, 2, 0, 0], A7sus4: [x, 0, 2, 0, 3, 0], 'Am/G': [3, 0, 2, 2, 1, 0], Am6: [x, 0, 2, 2, 1, 2],
  B7: [x, 2, 1, 2, 0, 2], Bm: [x, 2, 4, 4, 3, 2], B: [x, 2, 4, 4, 4, 2], Bm7: [x, 2, 4, 2, 3, 2], Bm7b5: [x, 2, 3, 2, 3, x], Bb: [x, 1, 3, 3, 3, 1], Bdim: [x, 2, 3, 4, 3, x],
  'F#m': [2, 4, 4, 2, 2, 2], 'F#': [2, 4, 4, 3, 2, 2], 'F#m7b5': [2, x, 2, 2, 1, x], 'G#dim7': [x, x, 0, 1, 0, 1], Ddim7: [x, x, 0, 1, 0, 1],
};
// Verschiebbare Griffe, Bünde relativ zum Grundton (o = Saite nicht spielen, −1 = ein Bund tiefer).
// Erste Zahl: Saite des Grundtons.
const o = null;
const SHAPES = {
  '': [[0, [0, 2, 2, 1, 0, 0]], [1, [o, 0, 2, 2, 2, 0]], [2, [o, o, 0, 2, 3, 2]]],
  m: [[0, [0, 2, 2, 0, 0, 0]], [1, [o, 0, 2, 2, 1, 0]], [2, [o, o, 0, 2, 3, 1]]],
  7: [[0, [0, 2, 0, 1, 0, 0]], [1, [o, 0, 2, 0, 2, 0]], [2, [o, o, 0, 2, 1, 2]]],
  m7: [[0, [0, 2, 0, 0, 0, 0]], [1, [o, 0, 2, 0, 1, 0]], [2, [o, o, 0, 2, 1, 1]]],
  maj7: [[0, [0, o, 1, 1, 0, o]], [1, [o, 0, 2, 1, 2, 0]], [2, [o, o, 0, 2, 2, 2]]],
  mmaj7: [[0, [0, 2, 1, 0, 0, 0]], [1, [o, 0, 2, 1, 1, 0]]],
  sus4: [[0, [0, 2, 2, 2, 0, 0]], [1, [o, 0, 2, 2, 3, 0]], [2, [o, o, 0, 2, 3, 3]]],
  sus2: [[1, [o, 0, 2, 2, 0, 0]], [2, [o, o, 0, 2, 3, 0]]],
  '7sus4': [[0, [0, 2, 0, 2, 0, 0]], [1, [o, 0, 2, 0, 3, 0]]],
  dim: [[1, [o, 0, 1, 2, 1, o]], [0, [0, 1, 2, 0, o, o]]],
  dim7: [[1, [o, 0, 1, -1, 1, o]], [2, [o, o, 0, 1, 0, 1]], [0, [0, o, -1, 0, -1, o]]],
  m7b5: [[1, [o, 0, 1, 0, 1, o]], [0, [0, o, 0, 0, -1, o]], [2, [o, o, 0, 1, 1, 1]]],
  aug: [[1, [o, 0, -1, -2, -2, o]], [0, [0, o, 2, 1, 1, o]], [2, [o, o, 0, 3, 3, 2]]],
  6: [[1, [o, 0, 2, 2, 2, 2]], [0, [0, o, -1, 1, 0, o]]],
  m6: [[1, [o, 0, o, -1, 1, 0]], [0, [0, o, -1, 0, 0, o]]],
  69: [[1, [o, 0, -1, -1, 0, 0]]],
  9: [[1, [o, 0, -1, 0, 0, 0]], [0, [0, 2, 0, 1, 0, 2]]],
  m9: [[1, [o, 0, -2, 0, 0, o]], [0, [0, 2, 0, 0, 0, 2]]],
  maj9: [[1, [o, 0, -1, 1, 0, o]]],
  13: [[0, [0, o, 0, 1, 2, o]], [1, [o, 0, -1, 0, 0, 2]]],
  '7#9': [[1, [o, 0, -1, 0, 1, o]]],
  '7b9': [[1, [o, 0, -1, 0, -1, o]], [0, [0, 2, 0, 1, 0, 1]]],
  '7#5': [[0, [0, o, 0, 1, 1, o]], [1, [o, 0, -1, 0, o, 1]]],
  '7b5': [[1, [o, 0, 1, 0, 2, o]], [0, [0, o, 0, 1, -1, o]]],
  '7alt': [[1, [o, 0, -1, 0, 1, 1]]],
  5: [[0, [0, 2, 2, o, o, o]], [1, [o, 0, 2, 2, o, o]]],
};
function shapesFor(ch) {
  if (ch.bass) return [];
  return (SHAPES[ch.quality] || []).map(([str, rel]) => {
    const r = mod(ch.rootPc - TUNING[str], 12);
    const low = Math.min(...rel.filter(v => v !== o)) + r < 0 ? 12 : 0;
    const f = rel.map(v => (v === o ? x : r + low + v));
    return { f, pos: Math.min(...f.filter(v => v >= 0)) + str * 0.4 };
  }).filter(v => Math.max(...v.f) <= 14 && fingering(v.f)).sort((a, b) => a.pos - b.pos).map(v => v.f);
}
const FINGERS = { '0,2,2,0,0,0': [0, 2, 3, 0, 0, 0], '0,2,2,0,3,0': [0, 1, 2, 0, 4, 0], '3,2,0,0,0,3': [2, 1, 0, 0, 0, 3] };

export const midiOf = frets => frets.map((f, i) => (f < 0 ? null : TUNING[i] + f)).filter(n => n !== null);

/**
 * Fingersatz und Barrés; null, wenn vier Finger nicht reichen.
 * fingers: je Saite 0 (frei) oder 1–4; barres: [{ fret, from, to }].
 */
export function fingering(frets) {
  const fretted = frets.map((f, i) => ({ f, i })).filter(n => n.f > 0);
  if (!fretted.length) return { fingers: frets.map(() => 0), barres: [] };
  const known = FINGERS[frets.join()];
  if (known) return { fingers: known, barres: [] };
  const lo = Math.min(...fretted.map(n => n.f)), atLo = fretted.filter(n => n.f === lo);
  const from = atLo[0].i, to = atLo.at(-1).i;
  const clear = frets.slice(from, to + 1).every(f => f < 0 || f >= lo) && frets.slice(to + 1).every(f => f !== 0);
  const higher = fretted.length - atLo.length;
  const neighbours = atLo.length >= 2 && to - from === atLo.length - 1;
  const useBarre = atLo.length >= 2 && clear && (fretted.length > 4 || (higher > 0 && (fretted.length >= 4 || neighbours)));
  const barres = useBarre ? [{ fret: lo, from, to }] : [];
  // jede Gruppe greift ein Finger
  let groups = (useBarre ? fretted.filter(n => n.f > lo) : fretted).sort((a, b) => a.f - b.f || a.i - b.i).map(n => [n]);
  const free = useBarre ? 3 : 4;
  if (groups.length > free) { // Nachbarsaiten im selben Bund mit einem flach gelegten Finger
    let run = null;
    for (const [n] of groups) {
      const r = [n];
      for (const [k] of groups) if (k.f === n.f && k.i === r.at(-1).i + 1) r.push(k);
      if (r.length > 1 && frets.slice(r.at(-1).i + 1).every(f => f < 0) && (!run || r.length > run.length)) run = r;
    }
    if (!run) return null;
    groups = [...groups.filter(([n]) => !run.includes(n)), run].sort((a, b) => a[0].f - b[0].f || a[0].i - b[0].i);
    if (groups.length > free) return null;
    barres.push({ fret: run[0].f, from: run[0].i, to: run.at(-1).i });
  }
  const fingers = frets.map(() => 0);
  if (useBarre) for (const n of atLo) fingers[n.i] = 1;
  let last = useBarre ? 1 : 0;
  groups.forEach((g, k) => {
    const want = useBarre ? 1 + g[0].f - lo : last + 1;
    last = Math.min(Math.max(last + 1, want), 4 - (groups.length - 1 - k));
    for (const n of g) fingers[n.i] = last;
  });
  return { fingers, barres };
}

const cache = new Map();
/** Spielbare Griffe zu einem gelesenen Akkord, der gebräuchlichste zuerst. */
export function voicings(ch, max = 8) {
  if (!ch?.ok || ch.nc) return [];
  if (cache.has(ch.code)) return cache.get(ch.code);
  const all = search(ch).sort((a, b) => a.cost - b.cost);
  const out = [], seen = new Set();
  const add = f => { const id = f.join(); if (!seen.has(id)) { seen.add(id); out.push(f); } };
  if (KNOWN[ch.code]) add(KNOWN[ch.code]);
  shapesFor(ch).forEach(add);
  const limit = (all[0]?.cost ?? 0) + 14;
  for (const v of all) { if (out.length >= max || (v.cost > limit && out.length)) break; add(v.f); }
  cache.set(ch.code, out);
  return out;
}

function search(ch) {
  const tones = new Map(ch.tones.map(t => [t.pc, t]));
  const power = ch.shape.power;
  const big = ch.tones.length > 4;
  const needed = ch.shape.alt ? ch.tones.filter(t => t.deg === 3 || t.deg === 7 || t.semi === 15).map(t => t.pc) : ch.tones.filter(t => !(t.deg === 5 && t.semi === 7 && ch.tones.length > 3) && !(t.deg === 1 && ch.tones.length > 5) && !(big && t.deg === 9 && t.semi === 14 && ch.shape.ext > 9) && !(t.deg === 11 && ch.shape.ext === 13)).map(t => t.pc);
  const out = new Map();
  for (let base = 1; base <= 11; base++) {
    const opts = TUNING.map(open => {
      const o = [x];
      const ok = f => tones.has(mod(open + f, 12)) || (ch.bass && mod(open + f, 12) === ch.bassPc);
      if (ok(0)) o.push(0);
      for (let f = base; f <= base + 3; f++) if (ok(f)) o.push(f);
      return o;
    });
    const cur = [];
    const go = i => {
      if (i === 6) {
        const id = cur.join();
        if (!out.has(id)) { const cost = rate(cur, ch, tones, needed, power); if (cost !== null) out.set(id, { f: cur.slice(), cost }); else out.set(id, null); }
        return;
      }
      for (const f of opts[i]) {
        const started = cur.some(v => v >= 0);
        if (f >= 0 && !started && mod(TUNING[i] + f, 12) !== ch.bassPc) continue; // Basston unten
        if (f < 0 && !started && i >= 3) continue;
        cur.push(f); go(i + 1); cur.pop();
      }
    };
    go(0);
  }
  return [...out.values()].filter(Boolean);
}

function rate(f, ch, tones, needed, power) {
  const played = f.map((v, i) => ({ v, i, pc: mod(TUNING[i] + v, 12) })).filter(n => n.v >= 0);
  if (played.length < (power ? 3 : 4)) return null;
  const pcs = new Set(played.map(n => n.pc));
  if (needed.some(pc => !pcs.has(pc))) return null;
  const first = played[0].i, last = played.at(-1).i;
  const holes = last - first + 1 - played.length;
  if (holes > 1) return null;
  const fretted = played.filter(n => n.v > 0).map(n => n.v);
  const lo = fretted.length ? Math.min(...fretted) : 0, hi = fretted.length ? Math.max(...fretted) : 0;
  if (hi - lo > 3) return null;
  // ein Ton des Basses, der nicht zum Akkord gehört, nur ganz unten
  if (ch.bass && !tones.has(ch.bassPc) && played.slice(1).some(n => n.pc === ch.bassPc)) return null;
  const hand = fingering(f);
  if (!hand) return null;
  const open = played.length - fretted.length;
  let cost = lo * 1.3 + (hi - lo) * 0.8 + holes * 5 + (5 - last) * 2.2 + Math.max(0, 6 - played.length - first) * 1.5;
  cost += new Set(hand.fingers.filter(Boolean)).size * 0.9 + hand.barres.length * 1.6;
  if (open && hi > 4) cost += (hi - 4) * 2 + open;
  if (ch.tones.some(t => t.deg === 5 && !pcs.has(t.pc))) cost += 2.5;
  if (!pcs.has(ch.rootPc)) cost += 6;
  cost += Math.max(0, played.filter(n => tones.get(n.pc)?.deg === 3).length - 1) * 0.8;
  cost += first * 0.6;
  if (power && played.length > 4) cost += 6;
  return cost;
}

/** Vergleicht einen selbst gesetzten Griff mit dem Akkord. */
export function compareGrip(frets, ch) {
  if (!ch?.ok || ch.nc) return { extra: [], missing: [] };
  const pcs = new Set(midiOf(frets).map(n => mod(n, 12)));
  const extra = [...pcs].filter(pc => !ch.pcs.has(pc) && pc !== ch.bassPc);
  const missing = ch.tones.filter(t => !pcs.has(t.pc) && !(t.deg === 5 && t.semi === 7) && !(ch.tones.length > 4 && [1, 9, 11, 13].includes(t.deg)));
  return { extra, missing };
}

/** Lässt sich diese Tonmenge auf sechs Saiten in einer Lage greifen? */
export function playable(midis) {
  const notes = [...new Set(midis)].sort((a, b) => a - b);
  if (notes.length > 6) return false;
  const go = (k, used, frets) => {
    if (k === notes.length) return true;
    for (let i = 0; i < 6; i++) {
      if (used & (1 << i)) continue;
      const f = notes[k] - TUNING[i];
      if (f < 0 || f > 19) continue;
      const g = f ? [...frets, f] : frets;
      if (g.length && Math.max(...g) - Math.min(...g) > 4) continue;
      if (go(k + 1, used | (1 << i), g)) return true;
    }
    return false;
  };
  return go(0, 0, []);
}
