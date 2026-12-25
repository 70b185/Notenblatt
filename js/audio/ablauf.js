// Vom Stück zum Ablauf: Welche Töne erklingen wann? Beachtet Wiederholungen und Sprünge,
// Haltebögen, Swing, Artikulation, Dynamik und die Begleitung aus den Akkordsymbolen.
// Wird für die Wiedergabe und für MIDI-Dateien benutzt.

import { measuresOf, playOrder, tupletAt } from '../model/score.js';
import { meterOf, Q, swingTicks, valueTicks } from '../music/time.js';
import { dia, midi } from '../music/pitch.js';
import { parseChord, pianoVoicing } from '../music/chords.js';
import { midiOf, voicings } from '../music/guitar.js';
import { instrument } from '../music/instruments.js';

const LOUD = { ppp: 0.2, pp: 0.3, p: 0.42, mp: 0.54, mf: 0.66, f: 0.8, ff: 0.92, fff: 1 };

/**
 * opts: { melodie, akkorde, begleitung: 'halten'|'schlagen'|'zupfen', klang: 'guitar'|'piano',
 *         klick, vorzaehler, klopfen (Melodie als Rhythmus), from (Takt), to (Takt, einschließlich) }
 * Steht im Stück eine Rhythmuszeile, schlägt die Begleitung deren Rhythmus.
 * Ergebnis: { notes, bars, total }; Zeiten in Sekunden (at, dur) und Ticks (tick, len).
 */
export function ablauf(score, opts = {}) {
  const o = { melodie: true, akkorde: true, begleitung: 'schlagen', klang: 'guitar', klick: false, vorzaehler: false, klopfen: false, ...opts };
  const ms = measuresOf(score);
  let order = playOrder(ms);
  if (o.from !== undefined) { const k = order.indexOf(o.from); order = k >= 0 ? order.slice(k) : [o.from]; }
  if (o.to !== undefined) order = order.slice(0, Math.max(1, order.lastIndexOf(o.to) + 1));
  const notes = [], bars = [], strum = score.staves.findIndex(st => st.clef === 'rhythmus' && st.events.some(e => e.p.length)), useStrum = o.akkorde && strum >= 0 && score.chords.length > 0;
  let sec = 0, tick = 0, voicing = null, prev = null;
  const loud = score.staves.map(() => LOUD.mf);
  const slurred = score.staves.map(st => { const set = new Set(); for (const s of st.slurs) { const i = st.events.findIndex(e => e.id === s.a), j = st.events.findIndex(e => e.id === s.b); for (let k = i; k < j; k++) set.add(st.events[k].id); } return set; });

  if (o.vorzaehler && order.length) {
    const m = ms[order[0]], mt = meterOf(m.time), spt = 60 / m.tempo.bpm / valueTicks(m.tempo.base, m.tempo.dots);
    mt.beats.forEach((b, k) => notes.push({ at: b * spt, dur: 0.05, midi: k ? 76 : 88, vel: 0.7, sound: 'click', part: 'klick' }));
    sec = mt.len * spt;
    if (m.len < m.full) sec += (m.origin - m.t + m.full - m.len) * spt; // Auftakt fällt in den nächsten Takt
  }
  const start = sec;

  for (const i of order) {
    const m = ms[i], mt = meterOf(m.time), spt = 60 / m.tempo.bpm / valueTicks(m.tempo.base, m.tempo.dots);
    const off = m.t - m.origin, swing = score.swing, sw = swing.amount > 50 && !(mt.compound && swing.unit === 8);
    const bend = (t, plain) => (sw && !plain ? swingTicks(t + off, swing.amount, swing.unit) - off : t); // Ticks ab Taktanfang
    // Fermaten dehnen die Zeit nach der gehaltenen Note
    const holds = [];
    score.staves.forEach(st => st.events.forEach(e => { if (e.art?.includes('fermate') && e.t >= m.t && e.t < m.t + m.len) holds.push([Math.min(m.len, e.t - m.t + e.d), Math.min(e.d, 2 * Q) * spt * 0.9]); }));
    const at = (t, plain) => sec + bend(t, plain) * spt + holds.reduce((s, [h, x]) => s + (t >= h ? x : 0), 0);

    score.staves.forEach((st, si) => {
      const inst = instrument(st.inst);
      st.events.forEach((e, ei) => {
        if (e.t < m.t || e.t >= m.t + m.len) return;
        if (e.dyn && LOUD[e.dyn]) loud[si] = LOUD[e.dyn];
        if (!e.p.length || (si === strum && useStrum) || !o.melodie) return;
        const local = e.t - m.t, plain = !!tupletAt(st, e.t), art = e.art || [];
        let vel = loud[si] * (e.dyn === 'sfz' ? 1.35 : 1) * (art.includes('akzent') ? 1.2 : 1) * (art.includes('marcato') ? 1.28 : 1) * (mt.beats[0] === local + off ? 1.06 : 1);
        const knock = o.klopfen || st.clef === 'rhythmus';
        for (const p of knock ? e.p.slice(0, 1) : e.p) {
          if (isHeld(st, ei, p) && !(local === 0 && prev !== i - 1)) continue;
          const len = soundLen(st, ei, p), inBar = Math.min(len, m.len - local);
          let end = at(local + inBar, plain) + (len - inBar) * spt;
          let dur = end - at(local, plain);
          dur *= art.includes('staccato') ? 0.5 : art.includes('marcato') ? 0.8 : art.includes('tenuto') || slurred[si].has(e.id) ? 1 : inst.sound === 'piano' || inst.sound === 'guitar' ? 0.96 : 0.9;
          notes.push({ at: at(local, plain), dur, tick: tick + bend(local, plain), len: Math.max(1, len * (art.includes('staccato') ? 0.5 : 0.95)), midi: knock ? 76 : midi(p), vel: Math.min(1, vel), sound: knock ? 'wood' : inst.sound, gm: inst.gm, part: si, ev: e.id });
        }
      });
    });

    if (o.akkorde) voicing = comp(score, m, mt, o, { at, bend, tick, spt, prev }, notes, voicing, useStrum ? score.staves[strum] : null);
    if (o.klick) for (const b of mt.beats) if (b >= off && b - off < m.len) notes.push({ at: at(b - off, true), dur: 0.05, midi: b === 0 ? 88 : 76, vel: b === 0 ? 0.6 : 0.4, sound: 'click', part: 'klick' });

    const end = at(m.len, true);
    bars.push({ i, at: sec, end, tick, t: m.t, len: m.len, time: at, spt, tempo: m.tempo, sig: m.time, key: m.key });
    sec = end; tick += m.len; prev = i;
  }
  notes.sort((a, b) => a.at - b.at);
  return { notes, bars, total: sec, start, ticks: tick };
}

function isHeld(st, ei, p) {
  const b = st.events[ei - 1], e = st.events[ei];
  return !!b && b.t + b.d === e.t && b.p.some(q => q.tie && dia(q) === dia(p) && q.a === p.a);
}
function soundLen(st, ei, p) {
  let d = st.events[ei].d;
  for (let i = ei, q = p; q?.tie; i++) {
    const a = st.events[i], b = st.events[i + 1];
    if (!b || a.t + a.d !== b.t) break;
    q = b.p.find(x => dia(x) === dia(p) && x.a === p.a);
    if (q) d += b.d;
  }
  return d;
}

/** Begleitung eines Taktes aus den Akkordsymbolen. */
function comp(score, m, mt, o, clock, notes, prev, pattern) {
  const end = m.t + m.len, off = m.t - m.origin;
  let cur = null;
  for (const c of score.chords) if (c.t <= m.t) cur = c;
  const inside = score.chords.filter(c => c.t > m.t && c.t < end);
  const spans = [...(cur ? [{ c: cur, a: m.t }] : []), ...inside.map(c => ({ c, a: c.t }))];
  spans.forEach((s, k) => { s.b = spans[k + 1]?.a ?? end; });
  for (const s of spans) {
    const ch = parseChord(s.c.c);
    if (!ch.ok || ch.nc) { prev = null; continue; }
    const grip = s.c.grip || voicings(ch)[0], guitar = o.klang === 'guitar' && grip;
    const tones = guitar ? midiOf(grip) : pianoVoicing(ch, prev);
    if (!guitar) prev = tones.slice(1);
    const a = s.a - m.t, b = s.b - m.t;
    const hit = (t, until, list, vel, up = false) => {
      const seq = up ? list.slice().reverse() : list, gap = guitar ? (o.begleitung === 'halten' ? 0.028 : 0.011) : 0;
      seq.forEach((n, i) => { const x = clock.at(t) + i * gap; notes.push({ at: x, dur: Math.max(0.1, clock.at(until) - x), tick: clock.tick + clock.bend(t) + Math.round((i * gap) / clock.spt), len: Math.max(1, until - t), midi: n, vel: vel * (guitar && i === 0 ? 1 : 0.92), sound: o.klang, gm: guitar ? 24 : 0, part: 'akkorde', chord: s.c.id }); });
    };
    if (pattern) { // Rhythmus aus der eigenen Zeile: auf den Schlag abwärts, dazwischen aufwärts
      pattern.events.forEach((e, ei) => {
        const t = e.t - m.t;
        if (!e.p.length || t < a || t >= b || isHeld(pattern, ei, e.p[0])) return;
        const on = mt.beats.some(x => x - off === t), art = e.art || [], first = notes.length;
        hit(t, Math.min(t + soundLen(pattern, ei, e.p[0]) * (art.includes('staccato') ? 0.4 : 1), m.len), on ? tones : tones.slice(1), (on ? 0.46 : 0.38) * (art.includes('akzent') || art.includes('marcato') ? 1.35 : 1), !on);
        for (const x of notes.slice(first)) x.ev = e.id;
      });
      continue;
    }
    if (o.begleitung === 'halten') { hit(a, b, tones, 0.5); continue; }
    const beats = mt.beats.map(t => t - off).filter(t => t >= a && t < b);
    if (!beats.includes(a)) beats.unshift(a);
    if (o.begleitung === 'schlagen') {
      beats.forEach((t, k) => {
        const next = beats[k + 1] ?? b, first = t + off === 0;
        if (k === 0) hit(t, next, tones, first ? 0.52 : 0.46);
        else hit(t, next, tones.slice(guitar ? Math.min(2, tones.length - 3) : 1), 0.36);
      });
      continue;
    }
    // zupfen: Bass, dann die Töne auf und ab in Achteln
    const step = Math.min(Q / 2, mt.unit), upper = tones.slice(1), wave = [...upper, ...upper.slice(1, -1).reverse()];
    let k = 0;
    for (let t = a; t < b; t += step, k++) hit(t, guitar ? b : Math.min(b, t + 2 * step), [k % (wave.length + 1) === 0 ? tones[0] : wave[(k % (wave.length + 1)) - 1]], k ? 0.4 : 0.5);
  }
  return prev;
}
