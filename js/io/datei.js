// Projektdatei: verlustfrei speichern und wieder öffnen (JSON).
//
// Beim Öffnen wird alles geprüft und auf erlaubte Werte gebracht. Eine beschädigte oder fremde
// Datei kann den Editor deshalb nicht durcheinanderbringen.

import { FORMAT, VERSION, newScore, newStaff, MAX_BARS } from '../model/score.js';
import { CLEFS, INSTRUMENTS } from '../music/instruments.js';
import { meterOf } from '../music/time.js';
import { parseChord } from '../music/chords.js';
import { STYLES } from '../engrave/stile.js';
import { MAX_VERSES } from '../model/liedtext.js';

export const EXT = '.notenblatt.json';
export const toFile = score => JSON.stringify({ ...score, format: FORMAT, version: VERSION }, null, 1);

const num = (v, lo, hi, def) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);
const int = (v, lo, hi, def) => Math.round(num(v, lo, hi, def));
const str = (v, max = 200) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, max) : '');
const one = (v, list, def) => (list.includes(v) ? v : def);
const arr = v => (Array.isArray(v) ? v : []);
const MAX_T = 1e8;

const time = v => {
  if (!v || typeof v !== 'object') return null;
  const t = { num: int(v.num, 1, 32, 4), den: one(v.den, [1, 2, 4, 8, 16, 32], 4) };
  if (['c', 'cut'].includes(v.sym)) t.sym = v.sym;
  const g = arr(v.groups).map(x => int(x, 1, 16, 1));
  if (g.length > 1 && g.reduce((a, b) => a + b, 0) === t.num) t.groups = g;
  return t;
};
const key = v => (v && typeof v === 'object' ? { f: int(v.f, -7, 7, 0), mode: one(v.mode, ['dur', 'moll'], 'dur') } : null);
const tempo = (v, def) => (v && typeof v === 'object' ? { bpm: num(v.bpm, 10, 400, 100), base: one(v.base, [1, 2, 4, 8, 16], 4), dots: int(v.dots, 0, 1, 0), text: str(v.text, 60), ...(v.show === false ? { show: false } : {}) } : def);
const grip = v => (Array.isArray(v) && v.length === 6 ? v.map(f => int(f, -1, 19, -1)) : null);

/** Liest eine Projektdatei. Wirft einen Fehler mit verständlicher Meldung, wenn es keine ist. */
export function fromFile(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('Die Datei ist beschädigt oder keine Notenblatt-Datei.'); }
  if (!raw || raw.format !== FORMAT) throw new Error('Das ist keine Notenblatt-Datei.');
  if (raw.version > VERSION) throw new Error('Die Datei stammt aus einer neueren Fassung von Notenblatt.');
  return clean(raw);
}

export function clean(raw) {
  const s = newScore({ staves: [null] });
  for (const k of ['title', 'subtitle', 'composer', 'lyricist', 'copyright']) s[k] = str(raw[k]);
  s.tempo = tempo(raw.tempo, s.tempo);
  s.swing = { amount: int(raw.swing?.amount, 50, 75, 50), unit: one(raw.swing?.unit, [8, 16], 8) };
  s.time = time(raw.time) || s.time;
  s.key = key(raw.key) || s.key;
  s.pickup = int(raw.pickup, 0, meterOf(s.time).len - 1, 0);
  s.bars = int(raw.bars, 1, MAX_BARS, 4);
  const p = raw.page || {};
  s.page = {
    ...s.page, staff: num(p.staff, 4, 12, 7), perLine: int(p.perLine, 0, 12, 4), margin: num(p.margin, 6, 30, 14), numbers: one(p.numbers, ['zeile', 'jeder', 'aus'], 'zeile'),
    symbols: p.symbols !== false, grips: one(p.grips, ['ueber', 'anfang', 'beides', 'aus'], 'ueber'), fingers: p.fingers === true, naming: one(p.naming, ['int', 'de'], 'int'), cautions: p.cautions !== false,
    style: one(p.style, Object.keys(STYLES), 'klassisch'), view: one(p.view, ['noten', 'rhythmus'], 'noten'), heads: one(p.heads, ['koepfe', 'striche'], 'koepfe'), count: p.count === true,
  };
  const ids = new Set();
  let n = 0;
  const id = v => { const x = typeof v === 'string' && /^\w{1,24}$/.test(v) && !ids.has(v) ? v : 'x' + ++n; ids.add(x); return x; };
  s.staves = arr(raw.staves).slice(0, 8).map(st => {
    const inst = INSTRUMENTS.some(i => i.id === st?.inst) ? st.inst : 'klavier';
    if (inst === 'rhythmus' || st?.clef === 'rhythmus') st = { ...st, clef: 'rhythmus' };
    const out = { id: id(st?.id), inst: st?.clef === 'rhythmus' ? 'rhythmus' : inst, clef: CLEFS[st?.clef] ? st.clef : INSTRUMENTS.find(i => i.id === inst).clef, events: [], tuplets: [], slurs: [] };
    let end = 0;
    for (const e of arr(st?.events).filter(e => e && Number.isInteger(e.t) && Number.isInteger(e.d) && e.t >= 0 && e.d > 0 && e.t + e.d < MAX_T).sort((a, b) => a.t - b.t)) {
      if (e.t < end) continue; // Überlappung
      const seen = new Set();
      const p2 = arr(e.p).filter(q => q && Number.isInteger(q.s) && q.s >= 0 && q.s < 7 && Number.isInteger(q.o) && q.o >= -1 && q.o <= 9 && !seen.has(q.o * 7 + q.s) && seen.add(q.o * 7 + q.s))
        .slice(0, 12).map(q => ({ s: q.s, a: int(q.a, -2, 2, 0), o: q.o, ...(q.tie ? { tie: true } : {}) })).sort((a, b) => a.o * 7 + a.s - b.o * 7 - b.s);
      const ev = { id: id(e.id), t: e.t, d: e.d, p: p2 };
      const art = arr(e.art).filter(a => ['staccato', 'tenuto', 'akzent', 'marcato', 'fermate'].includes(a));
      if (art.length) ev.art = [...new Set(art)];
      if (['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sfz'].includes(e.dyn)) ev.dyn = e.dyn;
      const ly = arr(e.ly).slice(0, MAX_VERSES).map(y => { const t = str(y?.s, 80), c = one(y?.c, ['-', '_'], ''); return t || c ? { s: t, c: t && c === '_' ? '' : c } : null; });
      while (ly.length && !ly.at(-1)) ly.pop();
      if (ly.length && p2.length) ev.ly = ly;
      out.events.push(ev);
      end = e.t + e.d;
    }
    let last = 0;
    for (const r of arr(st?.tuplets).filter(r => r && Number.isInteger(r.t) && Number.isInteger(r.d) && r.d > 0 && r.t >= 0).sort((a, b) => a.t - b.t)) {
      const nn = int(r.n, 2, 9, 3), m = int(r.m, 1, 8, 2);
      if (r.t < last || r.d % m || !Number.isInteger((r.d * 1) / nn)) continue;
      out.tuplets.push({ id: id(r.id), t: r.t, d: r.d, n: nn, m }); last = r.t + r.d;
    }
    const wait = Object.fromEntries(Object.entries(st?.wait && typeof st.wait === 'object' ? st.wait : {}).filter(([v, t]) => /^\d$/.test(v) && +v < MAX_VERSES && str(t, 20000).trim()).map(([v, t]) => [v, str(t, 20000)]));
    if (Object.keys(wait).length) out.wait = wait;
    const known = new Set(out.events.map(e => e.id));
    for (const x of arr(st?.slurs)) if (x && known.has(x.a) && known.has(x.b) && x.a !== x.b) out.slurs.push({ id: id(x.id), a: x.a, b: x.b });
    return out;
  });
  if (!s.staves.length) s.staves = [newStaff(s)];
  const at = new Set();
  s.chords = arr(raw.chords).filter(c => c && Number.isInteger(c.t) && c.t >= 0 && c.t < MAX_T && typeof c.c === 'string' && !at.has(c.t) && at.add(c.t)).slice(0, 2000).map(c => {
    const g = grip(c.grip), ch = parseChord(str(c.c, 24));
    return { id: id(c.id), t: c.t, c: ch.ok ? ch.code : str(c.c, 24), ...(g ? { grip: g } : {}) };
  }).sort((a, b) => a.t - b.t);
  s.marks = {};
  for (const [k, v] of Object.entries(raw.marks && typeof raw.marks === 'object' ? raw.marks : {})) {
    if (!/^\d{1,3}$/.test(k) || !v || typeof v !== 'object') continue;
    const m = {};
    if (time(v.time)) m.time = time(v.time);
    if (key(v.key)) m.key = key(v.key);
    if (v.tempo) m.tempo = tempo(v.tempo);
    for (const f of ['start', 'segno', 'coda', 'tocoda', 'fine']) if (v[f] === true) m[f] = true;
    if (v.end) m.end = int(v.end, 2, 9, 2);
    const volta = arr(v.volta).filter(x => Number.isInteger(x) && x > 0 && x < 10);
    if (volta.length) m.volta = [...new Set(volta)].sort();
    if (['dc', 'dcfine', 'dccoda', 'ds', 'dsfine', 'dscoda'].includes(v.jump)) m.jump = v.jump;
    if (['double', 'final'].includes(v.bar)) m.bar = v.bar;
    if (['line', 'page'].includes(v.brk)) m.brk = v.brk;
    if (Number.isInteger(v.len) && v.len > 0) m.len = v.len;
    if (Object.keys(m).length) s.marks[k] = m;
  }
  s.n = Math.max(n, 0, ...[...ids].map(x => +(/^e(\d{1,9})$/.exec(x)?.[1] || 0)), int(raw.n, 0, 1e9, 0));
  return s;
}

/** Dateiname aus dem Titel. */
export const fileName = (score, ext) => (score.title.trim().replace(/[^\p{L}\p{N} ._-]+/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Notenblatt') + ext;
