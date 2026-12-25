// Das Stück als Daten und alle Änderungen daran.
//
// Grundidee: Gespeichert werden nur klingende Noten mit Startzeit und Dauer (dazu Pausen, die
// jemand ausdrücklich gesetzt hat). Takte, Pausen, Bindebögen über den Taktstrich, Balken und
// Vorzeichen entstehen daraus bei jeder Änderung neu. Deshalb ist jeder Takt immer genau voll.
//
// score.staves[i].events: [{ id, t, d, p: [Tonhöhen], art?, dyn?, ly? }]   p leer = gesetzte Pause, ly siehe liedtext.js
// score.staves[i].tuplets: [{ id, t, d, n, m }]                       n Noten in der Zeit von m
// score.chords: [{ id, t, c, grip? }]                                 c = Akkordtext, grip = eigener Griff
// score.marks: { Taktindex: { time, key, tempo, start, end, volta, … } }

import { Q, WHOLE, valueTicks, meterOf } from '../music/time.js';
import { dia, fromDia, fromFifth, keyAlter, midi, mod, nearestSemis, respell, SEMI, transpose } from '../music/pitch.js';
import { parseChord, transposeCode } from '../music/chords.js';
import { instrument } from '../music/instruments.js';
import { putSyllable, rescue } from './liedtext.js';

export const FORMAT = 'notenblatt';
export const VERSION = 1;
export const MAX_BARS = 400;

export const newId = score => 'e' + (score.n = (score.n || 0) + 1);

export function newStaff(score, inst = 'klavier', clef = null) {
  return { id: newId(score), inst, clef: clef || instrument(inst).clef, events: [], tuplets: [], slurs: [] };
}

export function newScore(over = {}) {
  const s = {
    format: FORMAT, version: VERSION, n: 0,
    title: '', subtitle: '', composer: '', lyricist: '', copyright: '',
    tempo: { bpm: 100, base: 4, dots: 0, text: '' },
    swing: { amount: 50, unit: 8 },
    time: { num: 4, den: 4 },
    key: { f: 0, mode: 'dur' },
    pickup: 0, bars: 4,
    staves: [], chords: [], marks: {},
    page: { staff: 7, perLine: 4, margin: 14, numbers: 'zeile', symbols: true, grips: 'ueber', fingers: false, naming: 'int', cautions: true, style: 'klassisch', view: 'noten', heads: 'koepfe', count: false },
  };
  Object.assign(s, over);
  if (!s.staves.length) s.staves = [newStaff(s)];
  return s;
}
/** Stehen Griffbilder an dieser Stelle? 'ueber' = über den Noten, 'anfang' = gesammelt am Anfang. page.grips: eine davon, 'beides' oder 'aus' */
export const gripsAt = (page, where) => page.grips === where || page.grips === 'beides';
/** Schaltet die Griffbilder an einer Stelle ein oder aus, die andere bleibt, wie sie ist. */
export function toggleGrips(score, where) {
  const pg = score.page, other = where === 'ueber' ? 'anfang' : 'ueber', on = !gripsAt(pg, where), also = gripsAt(pg, other);
  pg.grips = on && also ? 'beides' : on ? where : also ? other : 'aus';
}

// ---------------------------------------------------------------- Takte

/** Ende des Inhalts in Ticks. */
export function contentEnd(score) {
  let end = 0;
  for (const st of score.staves) for (const e of st.events) end = Math.max(end, e.t + e.d);
  for (const c of score.chords) end = Math.max(end, c.t + 1);
  return end;
}

/**
 * Leitet die Takte ab. extra: so viele leere Takte werden am Ende zum Weiterschreiben angehängt.
 * Jeder Takt: { i, t, len, full, origin, time, key, tempo, mark, num, extra }
 */
export function measuresOf(score, extra = 0) {
  const end = contentEnd(score), out = [];
  let t = 0, time = score.time, key = score.key, tempo = score.tempo, num = score.pickup ? 0 : 1;
  const push = isExtra => {
    const i = out.length, mark = score.marks[i] || {};
    if (mark.time) time = mark.time;
    if (mark.key) key = mark.key;
    if (mark.tempo) tempo = { ...tempo, ...mark.tempo };
    const full = meterOf(time).len;
    const len = i === 0 && score.pickup ? Math.min(score.pickup, full) : mark.len ? Math.min(mark.len, full) : full;
    out.push({ i, t, len, full, origin: i === 0 && score.pickup ? t - (full - len) : t, time, key, tempo, mark, num, extra: isExtra });
    t += len; num++;
  };
  const bars = Math.max(1, score.bars + (score.pickup ? 1 : 0));
  while ((out.length < bars || t < end) && out.length < MAX_BARS) push(false);
  for (let k = 0; k < extra && out.length < MAX_BARS; k++) push(true);
  return out;
}
export const measureAt = (measures, t) => {
  let lo = 0, hi = measures.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (measures[m].t <= t) lo = m; else hi = m - 1; }
  return measures[lo];
};
/** Ist im letzten Takt schon etwas eingetragen? Dann zeigt der Editor einen weiteren an. */
export function needsMore(score) {
  const ms = measuresOf(score), last = ms.at(-1);
  return contentEnd(score) > last.t;
}

// ---------------------------------------------------------------- Suchen

export const findEvent = (score, id) => {
  for (let si = 0; si < score.staves.length; si++) {
    const ei = score.staves[si].events.findIndex(e => e.id === id);
    if (ei >= 0) return { si, ei, staff: score.staves[si], ev: score.staves[si].events[ei] };
  }
  return null;
};
export const tupletAt = (staff, t) => staff.tuplets.find(r => t >= r.t && t < r.t + r.d) || null;
/** Akkord, der zur Zeit t gilt. */
export function chordAt(score, t) {
  let c = null;
  for (const x of score.chords) if (x.t <= t && (!c || x.t >= c.t)) c = x;
  return c;
}

/** Vorzeichen, das an dieser Stelle ohne eigenes Zeichen gilt: Tonart plus Vorzeichen im Takt davor. */
export function alterAt(score, staff, measures, t, s, o) {
  const m = measureAt(measures, t);
  let a = keyAlter(m.key.f, s);
  for (const e of staff.events) if (e.t >= m.t && e.t < t) for (const p of e.p) if (p.s === s && p.o === o) a = p.a;
  return a;
}

// ---------------------------------------------------------------- Ordnung halten

function tidy(staff) {
  staff.events.sort((a, b) => a.t - b.t);
  staff.tuplets = staff.tuplets.filter(r => staff.events.some(e => e.p.length && e.t >= r.t && e.t < r.t + r.d)).sort((a, b) => a.t - b.t);
  const pos = new Map(staff.events.map(e => [e.id, e]));
  staff.slurs = staff.slurs.filter(s => pos.get(s.a)?.p.length && pos.get(s.b)?.p.length && pos.get(s.a).t < pos.get(s.b).t);
}

/** Macht [a, b) frei. Noten, die vorher beginnen, werden gekürzt. */
function cut(staff, a, b, keep = null) {
  for (const r of staff.tuplets.slice()) {
    if (r === keep || r.t + r.d <= a || r.t >= b) continue;
    staff.events = staff.events.filter(e => e.t < r.t || e.t >= r.t + r.d);
    staff.tuplets.splice(staff.tuplets.indexOf(r), 1);
  }
  staff.events = staff.events.filter(e => {
    if (e.t + e.d <= a || e.t >= b) return true;
    if (e.t >= a) return false;
    e.d = a - e.t;
    for (const p of e.p) delete p.tie;
    return true;
  });
}

/** Verschiebt alles ab t; gibt zurück, um wie viel verschoben wurde. */
function push(staff, t, d) {
  const next = Math.min(Infinity, ...staff.events.filter(e => e.t >= t).map(e => e.t));
  const need = d - (next - t);
  if (!(need > 0) || next === Infinity) return 0;
  for (const e of staff.events) if (e.t >= t) e.t += need;
  for (const r of staff.tuplets) if (r.t >= t) r.t += need;
  return need;
}
const byHeight = (a, b) => dia(a) - dia(b) || a.a - b.a;
const bare = p => { const q = { s: p.s, a: p.a, o: p.o }; if (p.tie) q.tie = true; return q; };

// ---------------------------------------------------------------- Noten setzen und ändern

/**
 * Setzt eine Note, einen Akkord oder (pitches leer) eine Pause.
 * at: { t, group? }; group = neue N-tole { t, d, n, m }, in die die Note fällt.
 * value: { base, dots } oder { ticks } für eine freie, schon umgerechnete Dauer
 */
export function place(score, si, at, value, pitches, { insert = false } = {}) {
  const staff = score.staves[si];
  let group = tupletAt(staff, at.t);
  let d = value.ticks ?? valueTicks(value.base, value.dots);
  if (!group && at.group) {
    if (insert) push(staff, at.group.t, at.group.d);
    group = { id: newId(score), t: at.group.t, d: at.group.d, n: at.group.n, m: at.group.m };
    cut(staff, group.t, group.t + group.d);
    staff.tuplets.push(group);
  }
  if (group) d = Math.min(value.ticks ?? (d * group.m) / group.n, group.t + group.d - at.t);
  else if (insert) push(staff, at.t, d);
  const old = pitches.length && staff.events.find(e => e.t === at.t && e.p.length); // die Silbe bleibt an ihrer Stelle
  cut(staff, at.t, at.t + d, group);
  const ev = { id: newId(score), t: at.t, d, p: pitches.map(bare).sort(byHeight) };
  if (old?.ly) ev.ly = old.ly;
  staff.events.push(ev);
  tidy(staff);
  return ev;
}

/** Die Notenzeile ohne eine bestimmte Note, für relength(). */
export const staffWithout = (staff, id) => structuredClone({ events: staff.events.filter(e => e.id !== id), tuplets: staff.tuplets, slurs: staff.slurs });

/**
 * Gibt einer Note eine neue Dauer. before: die Zeile, wie sie ohne diese Note aussieht. So kommen
 * überdeckte Noten zurück, wenn die Note wieder kürzer wird.
 */
export function relength(score, id, before, at, ticks, { insert = false } = {}) {
  const f = findEvent(score, id);
  if (!f) return;
  const { si, staff, ev } = f, mine = staff.slurs.filter(s => s.a === id || s.b === id);
  Object.assign(staff, structuredClone(before));
  const next = place(score, si, at, { ticks }, ev.p.map(p => ({ ...p, tie: false })), { insert });
  next.id = id;
  if (ev.art) next.art = ev.art;
  if (ev.dyn) next.dyn = ev.dyn;
  if (ev.ly) next.ly = ev.ly;
  staff.slurs = [...staff.slurs.filter(s => !mine.some(x => x.id === s.id)), ...mine];
  tidy(staff);
}

/** Fügt einem Akkord einen Ton hinzu. Auf derselben Zeile ersetzt er das Vorzeichen. */
export function addPitch(score, id, pitch) {
  const f = findEvent(score, id);
  if (!f) return null;
  const same = f.ev.p.find(p => dia(p) === dia(pitch));
  if (same) { if (same.a === pitch.a) return null; same.a = pitch.a; }
  else f.ev.p.push(bare(pitch));
  f.ev.p.sort(byHeight);
  return f.ev;
}

export function removePitch(score, id, k) {
  const f = findEvent(score, id);
  if (!f) return;
  f.ev.p.splice(k, 1);
  if (!f.ev.p.length) removeEvent(score, id);
}

/** Löscht eine Note. close: nachfolgende Noten rücken auf. */
export function removeEvent(score, id, { close = false } = {}) {
  const f = findEvent(score, id);
  if (!f) return;
  const { staff, ev } = f;
  rescue(staff, ev);
  staff.events.splice(f.ei, 1);
  if (close && !tupletAt(staff, ev.t)) {
    for (const e of staff.events) if (e.t >= ev.t) e.t -= ev.d;
    for (const r of staff.tuplets) if (r.t >= ev.t) r.t -= ev.d;
  }
  tidy(staff);
}

/** Ändert den Notenwert. insert: nachfolgende Noten rücken mit, sonst werden sie überschrieben. */
export function setValue(score, id, value, { insert = false } = {}) {
  const f = findEvent(score, id);
  if (!f) return;
  const { staff, ev } = f, group = tupletAt(staff, ev.t);
  let d = valueTicks(value.base, value.dots);
  if (group) d = Math.min((d * group.m) / group.n, group.t + group.d - ev.t);
  if (d === ev.d) return;
  if (d > ev.d) {
    staff.events.splice(f.ei, 1);
    if (insert && !group) push(staff, ev.t + ev.d, d - ev.d);
    cut(staff, ev.t, ev.t + d, group);
    staff.events.push(ev);
  } else if (insert && !group) {
    const diff = ev.d - d;
    for (const e of staff.events) if (e.t > ev.t) e.t -= diff;
    for (const r of staff.tuplets) if (r.t > ev.t) r.t -= diff;
  }
  ev.d = d;
  tidy(staff);
}

/** Kette aus übergebundenen Noten gleicher Höhe, zu der dieser Ton gehört. */
function tieChain(staff, ei, pitch) {
  const hit = (e, p) => e?.p.find(x => dia(x) === dia(p) && x.a === p.a);
  const out = [pitch];
  let i = ei, p = pitch;
  while (p?.tie) { const n = staff.events[i + 1]; if (!n || n.t !== staff.events[i].t + staff.events[i].d) break; p = hit(n, p); if (p) out.push(p); i++; }
  i = ei;
  for (;;) { const b = staff.events[i - 1]; if (!b || b.t + b.d !== staff.events[i].t) break; const q = hit(b, pitch); if (!q?.tie) break; out.push(q); i--; }
  return out;
}

/**
 * Verschiebt Töne. how: 'stufe' (in der Tonart), 'halbton', 'oktave'. k = einzelner Ton oder null für alle.
 * done: schon verschobene Töne, wenn mehrere Noten nacheinander drankommen. Übergebundene rücken gemeinsam, aber nur ein Mal.
 */
export function movePitch(score, id, k, steps, how = 'stufe', done = new Set()) {
  const f = findEvent(score, id);
  if (!f) return null;
  const { staff, ev, ei } = f, ms = measuresOf(score);
  const pick = (k === null || k === undefined ? ev.p : [ev.p[k]]).filter(p => p && !done.has(p));
  const moved = [];
  for (const p of pick) {
    let q;
    if (how === 'oktave') q = { ...p, o: p.o + steps };
    else if (how === 'halbton') q = spellAt(score, ev.t, midi(p) + steps);
    else { q = fromDia(dia(p) + steps); q.a = alterAt(score, staff, ms, ev.t, q.s, q.o); }
    if (midi(q) < 12 || midi(q) > 115) return null;
    moved.push([p, q]);
  }
  const rest = ev.p.filter(p => !pick.includes(p));
  if (moved.some(([, q]) => rest.some(r => dia(r) === dia(q)))) return null;
  for (const [p, q] of moved) for (const x of tieChain(staff, ei, p)) { x.s = q.s; x.a = q.a; x.o = q.o; done.add(x); }
  for (const e of staff.events) e.p.sort(byHeight);
  return ev;
}

/**
 * Schreibt eine Taste (MIDI-Nummer) so, wie sie an der Stelle t am ehesten gemeint ist: als Ton des
 * Akkords, dann als Ton der Tonart (in Moll auch der Leitton). Leiterfremde weiße Tasten bleiben ohne
 * Vorzeichen, schwarze bekommen das übliche: in C-Dur Cis, Es, Fis, Gis, B, in a-Moll Dis statt Es.
 */
export function spellAt(score, t, m) {
  const ch = parseChord(chordAt(score, t)?.c || ''), at = ({ s, a }) => ({ s, a, o: (m - a - SEMI[s]) / 12 - 1 });
  const same = ({ s, a }) => mod(SEMI[s] + a - m, 12) === 0;
  const tone = ch.ok && !ch.nc && ch.tones.find(x => Math.abs(x.a) < 2 && same(x));
  if (tone) return at(tone);
  const key = measureAt(measuresOf(score), t).key, moll = key.mode === 'moll', scale = [0, 1, 2, 3, 4, 5, 6].map(s => ({ s, a: keyAlter(key.f, s) }));
  if (moll) scale.push(fromFifth(key.f + 8));
  const own = scale.find(x => Math.abs(x.a) < 2 && same(x)), white = SEMI.indexOf(mod(m, 12));
  if (own) return at(own);
  if (white >= 0) return at({ s: white, a: 0 });
  const from = key.f - (moll ? 2 : 3);
  for (let i = from; ; i++) if (same(fromFifth(i))) return at(fromFifth(i));
}
/**
 * Kreuz, Be oder Auflösungszeichen für mehrere Töne. Schwarze Tasten, die gerade das Gegenzeichen tragen, werden
 * umgeschrieben und klingen weiter gleich: Gis mit Be wird As. Ist keine dabei, bekommt jeder Ton das Zeichen auf
 * seiner Zeile. So lässt sich ein Akkord umschreiben, ohne dass seine übrigen Töne wandern.
 * chords: je Note { all: alle ihre Töne, pick: die gemeinten }. Ergebnis: [[Ton, neue Schreibweise] …]
 */
export function withAlter(chords, a) {
  const turn = p => { const q = Math.abs(a) === 1 && p.a === -a ? respell(p, 12 * a) : null; return q && Math.abs(q.a) === 1 ? q : null; };
  const picked = chords.flatMap(({ all, pick }) => pick.map(p => ({ p, q: turn(p), all }))), black = picked.filter(x => x.q), out = new Map();
  if (!black.length) return picked.map(({ p }) => [p, { ...p, a }]);
  black.sort((x, y) => a * (dia(x.p) - dia(y.p))); // Be rückt nach oben, Kreuz nach unten: so wird die Nachbarzeile rechtzeitig frei
  for (const { p, q, all } of black) if (!all.some(x => x !== p && dia(out.get(x) || x) === dia(q))) out.set(p, q); // zwei auf einer Zeile gehen nicht
  return [...out];
}
/** Vorzeichen für einen Ton (k) oder alle Töne der Noten ids, übergebundene Nachbarn gehen mit. */
export function setAlter(score, ids, k, a) {
  const notes = ids.map(id => findEvent(score, id)).filter(Boolean).map(f => ({ ...f, all: f.ev.p, pick: k === null ? f.ev.p : [f.ev.p[k]] }));
  for (const [p, { s, a: alter, o }] of withAlter(notes, a)) {
    const { staff, ei } = notes.find(n => n.all.includes(p));
    for (const x of tieChain(staff, ei, p)) Object.assign(x, { s, a: alter, o });
  }
}

export const nextEvent = (staff, ei) => { const e = staff.events[ei], n = staff.events[ei + 1]; return n && n.t === e.t + e.d ? n : null; };
/** Schaltet Haltebögen zur nächsten Note um. false: Danach kommt derselbe Ton nicht. */
export function toggleTie(score, id, k) {
  const f = findEvent(score, id);
  if (!f) return false;
  const pick = k === null || k === undefined ? f.ev.p : [f.ev.p[k]];
  if (pick.every(p => p.tie)) { pick.forEach(p => delete p.tie); return true; }
  const n = nextEvent(f.staff, f.ei);
  const can = pick.filter(p => n?.p.some(q => dia(q) === dia(p) && q.a === p.a));
  can.forEach(p => { p.tie = true; });
  return can.length > 0;
}

export function toggleArt(score, id, name) {
  const f = findEvent(score, id);
  if (!f?.ev.p.length) return;
  const set = new Set(f.ev.art || []);
  if (set.has(name)) set.delete(name);
  else {
    for (const g of [['staccato', 'tenuto'], ['akzent', 'marcato']]) if (g.includes(name)) g.forEach(x => set.delete(x));
    set.add(name);
  }
  if (set.size) f.ev.art = [...set]; else delete f.ev.art;
}
export function setDyn(score, id, dyn) {
  const f = findEvent(score, id);
  if (!f) return;
  if (!dyn || f.ev.dyn === dyn) delete f.ev.dyn; else f.ev.dyn = dyn;
}
/** Bindebogen (legato) von einer Note zur anderen; besteht er schon, wird er entfernt. */
export function toggleSlur(score, a, b) {
  const x = findEvent(score, a), y = findEvent(score, b);
  if (!x || !y || x.si !== y.si || a === b) return false;
  const [p, q] = x.ev.t < y.ev.t ? [a, b] : [b, a], st = x.staff;
  const k = st.slurs.findIndex(s => s.a === p && s.b === q);
  if (k >= 0) st.slurs.splice(k, 1); else st.slurs.push({ id: newId(score), a: p, b: q });
  tidy(st);
  return true;
}

// ---------------------------------------------------------------- Kopieren und Einfügen

export function copyRange(score, si, a, b) {
  const st = score.staves[si];
  const events = st.events.filter(e => e.t >= a && e.t + e.d <= b);
  const ids = new Set(events.map(e => e.id));
  return structuredClone({ d: b - a, events: events.map(e => ({ ...e, t: e.t - a })), tuplets: st.tuplets.filter(r => r.t >= a && r.t + r.d <= b).map(r => ({ ...r, t: r.t - a })), slurs: st.slurs.filter(s => ids.has(s.a) && ids.has(s.b)) });
}
export function pasteRange(score, si, t, clip) {
  const st = score.staves[si], map = new Map();
  cut(st, t, t + clip.d);
  for (const e of clip.events) { const c = structuredClone(e); map.set(e.id, (c.id = newId(score))); c.t += t; for (const v of Object.keys(st.wait || {})) putSyllable(c, +v, null); st.events.push(c); } // wartender Text geht vor
  for (const r of clip.tuplets) st.tuplets.push({ ...r, id: newId(score), t: r.t + t });
  for (const s of clip.slurs) st.slurs.push({ id: newId(score), a: map.get(s.a), b: map.get(s.b) });
  tidy(st);
  return [...map.values()];
}

// ---------------------------------------------------------------- Akkordsymbole

export function setChord(score, t, code, grip = null) {
  const old = score.chords.find(c => c.t === t);
  const c = old || { id: newId(score), t };
  c.c = code;
  if (grip) c.grip = grip; else delete c.grip;
  if (!old) score.chords.push(c);
  score.chords.sort((a, b) => a.t - b.t);
  return c;
}
export function removeChord(score, id) { score.chords = score.chords.filter(c => c.id !== id); }
export function moveChord(score, id, t) {
  const c = score.chords.find(x => x.id === id);
  if (!c) return;
  score.chords = score.chords.filter(x => x === c || x.t !== t);
  c.t = Math.max(0, t);
  score.chords.sort((a, b) => a.t - b.t);
}

// ---------------------------------------------------------------- Takte: Zeichen, Einfügen, Löschen

export function setMark(score, i, patch) {
  const m = { ...(score.marks[i] || {}), ...patch };
  for (const k of Object.keys(m)) if (m[k] === null || m[k] === undefined || m[k] === false) delete m[k];
  if (Object.keys(m).length) score.marks[i] = m; else delete score.marks[i];
  const count = i + 1 - (score.pickup ? 1 : 0);
  if (Object.keys(m).length && count > score.bars && i >= measuresOf(score).length) score.bars = count;
}

const hasNotes = score => score.staves.some(s => s.events.some(e => e.p.length));

/**
 * Rechnet Akkorde in neue Takte um. Solange keine Melodie da ist, behalten sie ihren Takt und
 * ihre Zählzeit; sobald Noten stehen, bleiben sie bei ihren Noten.
 */
function keepChordsInBars(score, change) {
  const before = measuresOf(score);
  const spots = score.chords.map(c => { const m = measureAt(before, c.t); const mt = meterOf(m.time); const u = mt.felt; return { c, i: m.i, beat: (c.t - m.origin) / u, first: c.t === m.t }; });
  const only = !hasNotes(score);
  change();
  if (!only) return;
  const need = Math.max(-1, ...spots.map(s => s.i)) + 1;
  const after = measuresOf({ ...score, chords: [], bars: Math.max(score.bars, need) });
  for (const s of spots) {
    const m = after[Math.min(s.i, after.length - 1)], mt = meterOf(m.time);
    const t = s.first ? m.t : m.origin + Math.floor(s.beat) * mt.felt;
    s.c.t = Math.max(m.t, Math.min(t, m.t + m.len - mt.felt));
  }
  const seen = new Set();
  score.chords = score.chords.filter(c => !seen.has(c.t) && seen.add(c.t)).sort((a, b) => a.t - b.t);
}

/** Taktart ab Takt i. */
export function setTime(score, i, time) {
  keepChordsInBars(score, () => {
    if (i === 0) { score.time = time; if (score.marks[0]?.time) setMark(score, 0, { time: null }); }
    else setMark(score, i, { time });
    if (score.pickup) score.pickup = Math.min(score.pickup, meterOf(score.time).len - WHOLE / 32);
  });
}
export function setKey(score, i, key) {
  if (i === 0) { score.key = key; if (score.marks[0]?.key) setMark(score, 0, { key: null }); } else setMark(score, i, { key });
}

/** Verschiebt alles ab Zeit t. Eine Note, die über t hinausreicht, wird dort geteilt. */
function shift(score, t, d) {
  for (const st of score.staves) {
    for (const e of st.events.slice()) {
      if (e.t < t && e.t + e.d > t && d > 0) {
        st.events.push({ ...structuredClone(e), id: newId(score), t: t, d: e.t + e.d - t });
        e.d = t - e.t;
      }
    }
    for (const e of st.events) if (e.t >= t) e.t += d;
    for (const r of st.tuplets) if (r.t >= t) r.t += d;
    st.events.sort((a, b) => a.t - b.t);
  }
  for (const c of score.chords) if (c.t >= t) c.t += d;
}
function reindexMarks(score, from, by) {
  const out = {};
  for (const [k, v] of Object.entries(score.marks)) {
    const i = +k;
    if (by < 0 && i >= from && i < from - by) continue;
    out[i >= from ? i + by : i] = v;
  }
  score.marks = out;
}

export function insertBars(score, i, count = 1) {
  const ms = measuresOf(score), m = ms[Math.min(i, ms.length - 1)];
  const t = i < ms.length ? m.t : m.t + m.len, len = meterOf((ms[i - 1] || m).time).len;
  shift(score, t, len * count);
  reindexMarks(score, i, count);
  score.bars = Math.max(score.bars, ms.length - (score.pickup ? 1 : 0)) + count;
}
export function deleteBars(score, i, count = 1) {
  const ms = measuresOf(score);
  if (i >= ms.length) return;
  count = Math.min(count, ms.length - i);
  const a = ms[i].t, last = ms[i + count - 1], b = last.t + last.len;
  for (const st of score.staves) cut(st, a, b);
  score.chords = score.chords.filter(c => c.t < a || c.t >= b);
  // Taktart und Tonart, die hier begannen, gelten weiter
  const carry = {};
  for (let k = i; k < i + count; k++) for (const f of ['time', 'key', 'tempo']) if (score.marks[k]?.[f]) carry[f] = score.marks[k][f];
  if (i === 0 && score.pickup) { score.pickup = 0; count--; reindexMarks(score, 0, -1); shift(score, a, -ms[0].len); if (count > 0) deleteBars(score, 0, count); }
  else {
    shift(score, b, a - b);
    reindexMarks(score, i, -count);
    if (Object.keys(carry).length) score.marks[i] = { ...carry, ...(score.marks[i] || {}) };
    score.bars = Math.max(1, Math.max(score.bars, ms.length - (score.pickup ? 1 : 0)) - count);
  }
  for (const st of score.staves) tidy(st);
}
/** Wiederholt die Takte i … i+count−1 direkt dahinter (mit Akkorden). */
export function duplicateBars(score, i, count = 1) {
  const ms = measuresOf(score), a = ms[i].t, last = ms[i + count - 1], b = last.t + last.len;
  const clips = score.staves.map((_, si) => copyRange(score, si, a, b));
  const chords = score.chords.filter(c => c.t >= a && c.t < b).map(c => ({ ...c }));
  insertBars(score, i + count, count);
  clips.forEach((c, si) => pasteRange(score, si, b, c));
  for (const c of chords) setChord(score, c.t - a + b, c.c, c.grip || null);
  score.bars = Math.max(score.bars, ms.length - (score.pickup ? 1 : 0) + count);
}

/** Auftakt setzen, ändern oder entfernen. Die übrigen Takte behalten ihre Noten. */
export function setPickup(score, ticks) {
  const old = score.pickup, full = meterOf(score.time).len;
  ticks = Math.max(0, Math.min(ticks, full - 1));
  if (ticks === old) return;
  const inPickup = old && (score.staves.some(s => s.events.some(e => e.t < old && e.p.length)) || score.chords.some(c => c.t < old));
  if (!old) { shift(score, 0, ticks); reindexMarks(score, 0, 1); }
  else if (!ticks) {
    if (inPickup) { shift(score, 0, full - old); score.bars += 1; }
    else { for (const st of score.staves) cut(st, 0, old); shift(score, old, -old); reindexMarks(score, 0, -1); }
  } else {
    if (ticks < old) { for (const st of score.staves) cut(st, 0, old - ticks); score.chords = score.chords.filter(c => c.t >= old - ticks); }
    shift(score, 0, ticks - old);
  }
  score.pickup = ticks;
  for (const st of score.staves) tidy(st);
}

// ---------------------------------------------------------------- Transponieren

/** Versetzt das ganze Stück so, dass es in der Tonart mit f Vorzeichen steht. dir: −1 ab, 1 auf, 0 nächster Weg. */
export function transposeTo(score, f, dir = 0) {
  const df = f - score.key.f;
  let semis = nearestSemis(df);
  if (dir > 0 && semis < 0) semis += 12;
  if (dir < 0 && semis > 0) semis -= 12;
  for (const st of score.staves) for (const e of st.events) e.p = e.p.map(p => transpose(p, df, semis)).sort(byHeight);
  for (const c of score.chords) { c.c = transposeCode(c.c, df); delete c.grip; }
  const move = k => { let n = k.f + df; if (n > 7) n -= 12; if (n < -7) n += 12; return { ...k, f: n }; };
  score.key = move(score.key);
  for (const m of Object.values(score.marks)) if (m.key) m.key = move(m.key);
}

// ---------------------------------------------------------------- Form: Reihenfolge beim Spielen

/** Klammer (1., 2. …), zu der Takt i gehört: { from, to, nums } */
export function voltaAt(measures, i) {
  const v = measures[i]?.mark.volta;
  if (!v) return null;
  const same = k => measures[k]?.mark.volta?.join() === v.join();
  let from = i, to = i;
  while (from > 0 && same(from - 1) && !measures[from - 1].mark.end) from--;
  while (same(to + 1) && !measures[to].mark.end) to++;
  return { from, to, nums: v };
}
function lastEnding(measures, i) {
  let a = i, b = i;
  while (measures[a - 1]?.mark.volta) a--;
  while (measures[b + 1]?.mark.volta) b++;
  let max = 0;
  for (let k = a; k <= b; k++) max = Math.max(max, ...measures[k].mark.volta);
  return max;
}

/** Taktfolge, wie sie erklingt: Wiederholungen, Klammern, D.C./D.S., Fine, Coda. */
export function playOrder(measures) {
  const n = measures.length, order = [];
  const segno = measures.findIndex(m => m.mark.segno), coda = measures.findIndex(m => m.mark.coda);
  let i = 0, start = 0, pass = 1, jump = null, guard = 0;
  while (i < n && guard++ < 20000 && order.length < 5000) {
    const k = measures[i].mark;
    if (k.start && i !== start) { start = i; pass = 1; }
    if (!k.volta && i > start && measures[i - 1]?.mark.volta) { start = i; pass = 1; } // hinter den Klammern
    if (k.volta && !k.volta.includes(jump ? lastEnding(measures, i) : pass)) { i++; continue; }
    order.push(i);
    if (jump) {
      if (jump.endsWith('fine') && k.fine) break;
      if (jump.endsWith('coda') && k.tocoda && coda >= 0) { i = coda; start = coda; pass = 1; jump = 'nach'; continue; }
    }
    if (k.end && !(jump && jump !== 'nach')) {
      if (pass < k.end) { pass++; i = start; continue; }
      if (!measures[i + 1]?.mark.volta) { start = i + 1; pass = 1; }
    }
    if (k.jump && !jump) { jump = k.jump; i = k.jump.startsWith('ds') ? Math.max(0, segno) : 0; start = i; pass = 1; continue; }
    i++;
  }
  return order;
}
export { Q };
