// Eingabe: die Marke auf der Notenzeile und die markierte Note. Hier steht ein einziges Mal, was Pfeile,
// Enter, Pause, Vorzeichen und Löschen bewirken. Es gilt in jedem Reiter, mit und ohne Klaviatur.
//
//   Nichts markiert   Die Tasten gelten der Marke. Pfeile versetzen sie, Enter fängt an dieser Stelle an.
//   Note markiert     Die Tasten gelten der Note. Pfeile ändern Länge und Höhe, Enter geht an ihr Ende.
//
// Worum es geht, steht immer blau auf dem Blatt. Die Klaviatur steuert nur den Ton bei: Er ist als Vorschau
// an der Marke zu sehen (app.kb.ps), bis Enter ihn setzt.

import { app, edit, emit, on, relayout, select } from './app.js';
import { clamp, say } from './dom.js';
import * as S from '../model/score.js';
import { groupFor, measuresTo, nextStop, resize } from '../model/raster.js';
import { barName, spotName } from '../model/check.js';
import { flow, putSyllable } from '../model/liedtext.js';
import { asValue, valueName } from '../music/time.js';
import { dia, fromDia, midi, pitchName } from '../music/pitch.js';
import { chordName, parseChord, roleOf } from '../music/chords.js';
import { RHYTHM_PITCH } from '../music/instruments.js';
import { hearEvent, hearMidi, spieler } from './klangwerk.js';
import { chordSpot, explain, idle, placed, rectAt, rehover, reveal, rhythmPitch, status, still } from './blatt.js';
import { openChord } from './akkordfenster.js';
import { applyBar, barTool } from './taktzeichen.js';
import { applySign, bowAt, byKey, pending, resetSign, signHint, signName, tie } from './zeichen.js';
import { start as startText } from './liedtext.js';
import { cap, t as tr, tn } from '../sprache.js';

const touch = matchMedia('(pointer: coarse)').matches;
const kb = app.kb;
let before = null; // Notenzeile ohne die Note, die gerade angepasst wird: { id, at, line }
let stamp = null; // Fassung des Stücks nach der letzten eigenen Änderung
let round = 0; // jede neue oder neu markierte Note ist ein Schritt in der Rückgängig-Liste

export const staff = () => app.score.staves[app.cursor.si];
export const rhythm = (st = staff()) => st.clef === 'rhythmus';
const flat = (si = app.cursor.si) => app.L.oneLine[si]; // Notenzeile ohne sichtbare Tonhöhen
const grid = () => ({ raster: app.prefs.raster, trip: app.tool.trip, base: app.tool.base });
const measure = t => S.measureAt(measuresTo(app.score, t), t);
const names = ps => ps.map(pitchName).join(' ');
const find = id => S.findEvent(app.score, id);
/** Note, die genau an der Marke beginnt */
export const noteHere = () => staff().events.find(e => e.p.length && e.t === app.cursor.t);
const chordHere = () => { const t = chordSpot(app.cursor.t); return app.score.chords.find(c => c.t === t); };
/** Ist nichts markiert, gelten Löschen, Haltebogen und Anhören dem eben Gesetzten, sonst der Note an der Marke, sonst dem davor. */
export const near = () => (app.last && find(app.last)?.ev) || noteHere() || staff().events.filter(e => e.t < app.cursor.t).at(-1) || null;
/** Die Note, um die es gerade geht: die letzte markierte, sonst wie near(), aber über Pausen hinweg */
function goal() {
  const e = near();
  return app.sel?.ids.at(-1) || (e?.p.length ? e : staff().events.filter(x => x.p.length && x.t < app.cursor.t).at(-1))?.id || null;
}

// ---------------------------------------------------------------- Vorschau

const spot = () => { const t = app.cursor.t; return { t, group: groupFor(staff(), measure(t), t, grid()) }; };

/** Setzt das Blatt neu: mit dem gespielten Ton, solange er noch nicht gesetzt ist, und mit dem begonnenen Bogen bis zu ihm. */
export function refresh() {
  const last = app.L.measures.at(-1), trial = spieler.on ? null : draft();
  if (trial || app.trial || last.t + last.len <= app.cursor.t) relayout(trial);
  emit('marke');
}
/** Vorläufige Fassung des Stücks, oder null, wenn gerade nichts in der Schwebe ist */
function draft() {
  const tone = kb.ps && !app.sel, from = pending(), { tool } = app;
  if (!tone && !from) return null;
  const score = structuredClone(app.score), id = tone ? S.place(score, app.cursor.si, spot(), { base: tool.base, dots: tool.dots }, kb.ps, { insert: tool.insert }).id : null;
  const to = id || goal(), arc = from && to && S.toggleSlur(score, from, to), ends = s => [s.a, s.b].includes(from) && [s.a, s.b].includes(to);
  if (!tone && !arc) return null;
  score.staves.forEach(flow);
  return { score, id, slur: arc ? score.staves.flatMap(st => st.slurs).find(ends)?.id : null };
}
function preview(ps) {
  if (app.chord) select(null);
  app.last = null; kb.ps = ps;
  refresh(); hint();
}
/** Zeigt gespielte Töne (Nummern wie in MIDI) an der Marke. */
export function setTones(ms) {
  const out = [];
  for (const m of [...new Set(ms)].sort((a, b) => a - b)) {
    const p = S.spellAt(app.score, app.cursor.t, m), clash = out.find(q => dia(q) === dia(p));
    if (clash) { // zwei Tasten auf derselben Zeile: die schwarze anders schreiben
      const x = p.a ? p : clash, [y] = S.withAlter([{ all: [x, ...out.filter(q => q !== clash)], pick: [x] }], -Math.sign(x.a));
      if (!y || midi(y[1]) !== midi(x) || dia(y[1]) === dia(x)) continue;
      Object.assign(x, y[1]);
    }
    out.push(p);
  }
  preview(rhythm() ? [{ ...RHYTHM_PITCH }] : out);
}

// ---------------------------------------------------------------- Enter und Esc

/** Eigene Änderung an der markierten Note: gehört zum selben Rückgängig-Schritt wie das Setzen. */
export function own(fn) { const r = edit(fn, { merge: 'eingabe' + round }); stamp = app.score; return r; }

/** Enter: einen Schritt weiter. */
export function go() {
  if (spieler.on) return;
  if (app.sel) next(); else if (kb.ps) commit(); else begin();
}
/** Setzt den gespielten Ton. Die Note bleibt markiert, zum Anpassen. */
function commit() {
  const { tool, cursor } = app, at = spot(), ps = kb.ps, line = S.staffWithout(staff(), null);
  let id;
  kb.ps = null; round++;
  own(s => { id = S.place(s, cursor.si, at, { base: tool.base, dots: tool.dots }, ps, { insert: tool.insert }).id; });
  before = { id, at, line };
  select([id]);
  reveal(cursor.t); hint();
}
/** Ans Ende der markierten Noten, dort geht es weiter. */
export function next() {
  const fs = app.sel.ids.map(find), last = app.sel.ids.at(-1);
  app.cursor = { si: fs[0].si, t: Math.max(...fs.map(f => f.ev.t + f.ev.d)) };
  before = null;
  select(null); app.last = last;
  refresh(); reveal(app.cursor.t); hint();
}
/** Nichts markiert, nichts gespielt: an der Marke das tun, was ein Klick im offenen Reiter dort täte. */
function begin() {
  const { mode, cursor, score } = app, c = score.chords.find(x => x.id === app.chord), e = noteHere();
  if (c || mode === 'akkorde') { const t = c ? c.t : chordSpot(cursor.t); return openChord(t, rectAt(t)); }
  if (mode === 'text') return startText();
  if (mode === 'takte') { applyBar(measure(cursor.t).i, rectAt(cursor.t)); return hint(); }
  if (mode === 'zeichen') {
    if (!e) return hint();
    applySign(e.id); hearEvent(e.id);
    return status(signHint());
  }
  if (e) { select([e.id]); hearEvent(e.id); return hint(); }
  if (!flat()) return emit('tonfehlt'); // eine Note braucht eine Höhe: aus der Klaviatur oder durch den Klick
  kb.ps = [rhythmPitch(cursor.si, cursor.t)];
  commit(); hearEvent(app.sel.ids[0]);
}

/** Esc: verwirft den gespielten Ton, sonst den begonnenen Bogen, die Markierung oder vorgemerkte Vorzeichen, Pause und Triole. */
export function cancel() {
  if (kb.ps && !app.sel) { kb.ps = null; refresh(); return hint(); }
  if (pending()) { const keep = byKey(); resetSign(true); if (!keep) select(null); refresh(); return hint(); }
  if (app.chord) { select(null); return hint(); }
  if (app.sel) return next();
  Object.assign(app.tool, { rest: false, alter: null, trip: false });
  emit('tool');
}

/** Ändert die markierten Noten. Wandern dabei übergebundene Nachbarn mit, gilt die gemerkte Zeile nicht mehr. */
function adjust(fn) {
  const { ids } = app.sel, { si } = find(ids[0]), others = s => JSON.stringify(s.staves[si].events.filter(e => !ids.includes(e.id))), was = others(app.score), r = own(fn);
  if (r !== false && others(app.score) !== was) before = null;
  return r;
}

// ---------------------------------------------------------------- Pfeile

/** Links und rechts: versetzt die Marke; eine markierte Note wird kürzer oder länger. big: um einen Takt, einen Schlag */
export function sideways(dir, big = false) {
  if (spieler.on) return;
  if (!app.sel) return move(dir, big);
  if (app.sel.ids.length > 1) return explain([tr('{n} Noten markiert.', { n: app.sel.ids.length }), 'Die Länge ändern die Pfeile bei einer einzelnen Note, 1 bis 6 setzt den Wert für alle.']);
  const f = find(app.sel.ids[0]), d = resize(app.score, f.si, f.ev, dir, grid(), big);
  if (d !== f.ev.d) lengthen(d);
}
function move(dir, bar) {
  const { si } = app.cursor, from = app.score.chords.find(c => c.id === app.chord)?.t ?? app.cursor.t; // von einem markierten Akkord aus
  const t = nextStop(app.score, si, from, dir, grid(), bar);
  if (t !== app.cursor.t || app.chord) jump(si, t);
}
/** Marke verlegen; ein gespielter Ton wandert mit. */
export function jump(si, t) {
  const other = si !== app.cursor.si;
  still();
  app.cursor = { si, t }; app.last = null;
  if (app.sel || app.chord) select(null);
  if (other) kb.ps = null;
  if (kb.ps) setTones(kb.ps.map(midi)); else { refresh(); const e = noteHere(); if (e && app.prefs.vorspielen) hearEvent(e.id); }
  reveal(t); hint();
}
/** Neue Dauer in Ticks für die markierte Note. Überdeckte Noten kommen zurück, wenn sie wieder kürzer wird. */
function lengthen(d) {
  const id = app.sel.ids[0], f = find(id);
  if (before?.id !== id || stamp !== app.score) before = { id, at: { t: f.ev.t }, line: S.staffWithout(f.staff, id) };
  own(s => S.relength(s, id, before.line, before.at, d, { insert: app.tool.insert }));
  const n = find(id), g = S.tupletAt(n.staff, n.ev.t), v = asValue(g ? (n.ev.d * g.n) / g.m : n.ev.d, 1);
  if (v && v.base <= 32) Object.assign(app.tool, v); // die nächste Note beginnt mit dieser Länge
  emit('tool');
  reveal(n.ev.t + n.ev.d - 1); hint();
}
/** Notenwert aus der Werkzeugleiste oder über die Ziffern für eine einzelne markierte Note. true = hier erledigt */
export function setLength(ticks) {
  if (app.sel?.ids.length !== 1) return false;
  const f = find(app.sel.ids[0]), g = S.tupletAt(f.staff, f.ev.t);
  lengthen(g ? Math.min((ticks * g.m) / g.n, g.t + g.d - f.ev.t) : ticks);
  return true;
}

/** Auf und ab: ändert die Höhe der markierten Noten oder des gespielten Tons; sonst zur Notenzeile darüber oder darunter. */
export function upDown(dir, how = 'halbton') {
  if (spieler.on) return;
  if (!app.sel && !kb.ps) {
    const n = app.score.staves.length, si = clamp(app.cursor.si - dir, 0, n - 1);
    if (si !== app.cursor.si) return jump(si, app.cursor.t);
    return n > 1 ? undefined : explain(['Keine Note markiert.', 'Auf und ab ändern den Ton einer Note: anklicken oder die Marke darauf setzen und Enter drücken.']);
  }
  const si = app.sel ? find(app.sel.ids[0]).si : app.cursor.si;
  if (flat(si)) return explain(rhythm(app.score.staves[si]) ? 'Auf einer Rhythmuszeile haben Noten keine Tonhöhe.' : 'In der Rhythmusansicht sind die Tonhöhen ausgeblendet. In der Notenansicht lassen sie sich ändern.');
  if (app.sel) {
    const { ids } = app.sel, k = ids.length === 1 ? app.sel.k : null, done = new Set();
    if (adjust(s => { let any = false; for (const id of ids) if (S.movePitch(s, id, k, dir, how, done)) any = true; return any ? undefined : false; }) === false) return explain('Weiter geht es in diese Richtung nicht.');
    hearEvent(ids[0], k); return hint();
  }
  const scale = p => { const q = fromDia(dia(p) + dir); q.a = S.alterAt(app.score, staff(), measuresTo(app.score, app.cursor.t), app.cursor.t, q.s, q.o); return q; };
  const ps = how === 'stufe' ? kb.ps.map(scale) : kb.ps, ms = ps.map(p => midi(p) + { stufe: 0, halbton: dir, oktave: 12 * dir }[how]);
  if (ms.some(m => m < 12 || m > 115)) return explain('Weiter geht es in diese Richtung nicht.');
  hearMidi(ms, si);
  if (how === 'stufe') preview(ps); else setTones(ms);
}

// ---------------------------------------------------------------- Markieren, kopieren, löschen

/** Markiert die vorige oder nächste Note. extend: nimmt sie zu den markierten dazu */
export function walk(dir, extend = false) {
  if (spieler.on) return;
  const si = app.sel ? find(app.sel.ids[0]).si : app.cursor.si, evs = app.score.staves[si].events.filter(e => e.p.length), t = app.cursor.t;
  const i = app.sel ? evs.findIndex(e => e.id === app.sel.ids.at(dir > 0 ? -1 : 0)) + dir : dir > 0 ? evs.findIndex(e => e.t >= t) : evs.findLastIndex(e => e.t < t), e = evs[i];
  if (!e) return dir > 0 && app.sel && !extend ? next() : undefined;
  still(); kb.ps = null; app.last = null;
  app.cursor = { si, t: e.t };
  if (extend && app.sel) select(dir > 0 ? [...app.sel.ids, e.id] : [e.id, ...app.sel.ids]); else select([e.id]);
  hearEvent(e.id); reveal(e.t); hint();
}
export function selectAll() {
  const ids = staff().events.filter(e => e.p.length).map(e => e.id);
  if (ids.length) { select(ids); hint(); }
}
let clip = null;
export function copy() {
  if (!app.sel) return say('Zum Kopieren erst Noten markieren: erste anklicken, letzte mit Umschalt anklicken.');
  const fs = app.sel.ids.map(find), a = Math.min(...fs.map(f => f.ev.t)), b = Math.max(...fs.map(f => f.ev.t + f.ev.d));
  clip = { ...S.copyRange(app.score, fs[0].si, a, b), from: app.sel.ids.join() };
  say(tn(fs.length, 'Eine Note kopiert. Einfügen mit Strg+V an der Eingabemarke.', '{n} Noten kopiert. Einfügen mit Strg+V an der Eingabemarke.'));
}
export function cut() { copy(); if (app.sel) remove(); }
export function paste() {
  if (!clip) return say('Es ist noch nichts kopiert.');
  // Eine markierte Note zeigt, wo es losgeht. Ist noch die kopierte Stelle selbst markiert, kommt die Kopie dahinter
  if (app.sel?.ids.join() === clip.from) next(); else if (app.sel) { const f = find(app.sel.ids[0]); app.cursor = { si: f.si, t: f.ev.t }; }
  const { si, t } = app.cursor;
  kb.ps = null;
  edit(s => { S.pasteRange(s, si, t, clip); });
  app.cursor = { si, t: t + clip.d }; app.last = null;
  select(null);
  refresh(); reveal(app.cursor.t); hint();
}
/** Löscht, was blau ist: gespielter Ton, markierte Noten oder Akkord. Ist es nur die Marke, dann das, was Enter dort setzt. */
export function remove() {
  if (spieler.on) return;
  if (kb.ps && !app.sel) { kb.ps = null; refresh(); return hint(); }
  if (app.chord) { const id = app.chord; edit(s => S.removeChord(s, id)); return hint(); }
  const { sel, tool, mode } = app;
  if (!sel && mode !== 'noten') return clear();
  const f = sel ? find(sel.ids[0]) : { si: app.cursor.si, ev: near() };
  if (!f.ev) return explain(NOTHING);
  if (sel && sel.ids.length === 1 && sel.k !== null) { edit(s => S.removePitch(s, sel.ids[0], sel.k)); return hint(); } // nur ein Ton aus dem Akkord
  const ids = sel ? sel.ids.slice().reverse() : [f.ev.id];
  edit(s => { for (const id of ids) S.removeEvent(s, id, { close: tool.insert }); });
  app.cursor = { si: f.si, t: f.ev.t }; app.last = null;
  select(null); refresh(); hint();
}

const NOTHING = 'Hier gibt es nichts zu löschen.';
/** Entf an der Marke in den übrigen Reitern: Akkord, Silbe oder Zeichen, nicht die Note selbst */
function clear() {
  const { mode, tool } = app, e = noteHere(), c = mode === 'akkorde' && chordHere(), v = tool.verse;
  if (c) edit(s => S.removeChord(s, c.id));
  else if (mode === 'text' && e?.ly?.[v]) edit(s => { putSyllable(S.findEvent(s, e.id).ev, v, null); });
  else if (mode === 'zeichen' && (e?.art?.length || e?.dyn)) edit(s => { const { ev } = S.findEvent(s, e.id); delete ev.art; delete ev.dyn; });
  else return explain(NOTHING);
  hint();
}

// ---------------------------------------------------------------- Pause, Vorzeichen, Haltebogen

/** Pause an der Marke, sie rückt dahinter. */
export function rest() {
  if (spieler.on) return;
  if (app.sel) next();
  const { tool, cursor } = app, at = spot();
  let id;
  kb.ps = null;
  edit(s => { id = S.place(s, cursor.si, at, { base: tool.base, dots: tool.dots }, [], { insert: tool.insert }).id; });
  placed(id, cursor.si, true);
}
/** Vorzeichen für die markierten Noten oder den gespielten Ton. Ohne beides merkt es sich die Klickeingabe für die nächste Note. */
export function sign(a) {
  if (spieler.on) return;
  if (app.sel) {
    const { ids } = app.sel, k = ids.length === 1 ? app.sel.k : null;
    adjust(s => { S.setAlter(s, ids, k, a); });
    hearEvent(ids[0], k); return hint();
  }
  if (kb.ps && !rhythm()) {
    const now = new Map(S.withAlter([{ all: kb.ps, pick: kb.ps }], a)), ps = kb.ps.map(p => now.get(p) || p);
    hearMidi(ps.map(midi), app.cursor.si);
    return preview(ps);
  }
  if (kb.on) return explain(['Erst einen Ton spielen,', 'dann ändert ein Vorzeichen ihn.']);
  app.tool.alter = app.tool.alter === a ? null : a;
  emit('tool');
}
/** Haltebogen zur nächsten gleichen Note. Ein gespielter Ton wird dafür gesetzt. */
export function bind() {
  if (spieler.on) return;
  if (kb.ps && !app.sel) commit();
  const id = goal();
  if (app.sel) tie(app.sel.ids, app.sel.k); else if (id) tie([id]); else explain([tr('Haltebogen') + ':', 'Hier beginnt keine Note.']);
}
/**
 * Bindebogen. Sind mehrere Noten markiert, geht er über alle, noch einmal nimmt ihn weg. Sonst beginnt er an der Note, um die
 * es gerade geht, wächst beim Weiterschreiben als Vorschau mit und endet dort, wo die Taste noch einmal kommt.
 */
export function slur() {
  if (spieler.on) return;
  if (kb.ps && !app.sel) commit();
  const id = goal(), f = id && find(id), from = pending(), ids = app.sel?.ids || [];
  if (!f) return explain([tr('Bindebogen') + ':', 'Hier beginnt keine Note.']);
  if (from && find(from).si !== f.si) resetSign(true); // auf einer anderen Notenzeile beginnt ein neuer
  if (!pending() && ids.length > 1) { edit(s => { S.toggleSlur(s, ids[0], id); }); return hint(); }
  const done = bowAt(id, true);
  refresh();
  if (done) hint(); else explain([flat(f.si) ? 'Bindebogen ab hier:' : tr('Bindebogen ab {ton}:', { ton: names(f.ev.p) }), 'weiterschreiben, an der letzten Note wieder C. Esc bricht ab.']);
}

// ---------------------------------------------------------------- Fußzeile

const HOLD = { '-2': 'Doppel-Be', '-1': 'Be', 0: 'Auflösungszeichen', 1: 'Kreuz', 2: 'Doppelkreuz' };
/** Was der nächste Klick setzt, zum Beispiel „Nächste Note: Achtel, Triole.“ */
export function upcoming() {
  const { tool } = app, extra = [tool.trip && tr('Triole'), tool.alter !== null && tr(HOLD[tool.alter])].filter(Boolean);
  return tr(tool.rest ? 'Nächste Pause: {wert}.' : 'Nächste Note: {wert}.', { wert: [valueName(tool), ...extra].join(', ') });
}
/** Erklärt, was die Tasten gerade tun. */
export function text() {
  const { sel, cursor, mode, score } = app, at = t => cap(spotName(measure(t), t)), harmony = t => parseChord(S.chordAt(score, t)?.c || '');
  if (spieler.on) return kb.on ? ['Mitspielen:', 'Solange das Stück läuft, klingen die Tasten nur und setzen nichts.'] : ['Das Stück läuft.', 'Anhalten mit der Leertaste oder dem Knopf oben.'];
  if (app.chord) return [chordName(parseChord(score.chords.find(c => c.id === app.chord).c), score.page.naming), 'markiert. Enter öffnet ihn, Entf löscht ihn.'];
  if (sel?.ids.length > 1) return [tr('{n} Noten markiert.', { n: sel.ids.length }), 'Pfeil auf/ab verschiebt sie, Entf löscht, Strg+C kopiert, Enter geht weiter.'];
  if (sel) {
    const { si, staff: st, ev } = find(sel.ids[0]), g = S.tupletAt(st, ev.t), v = asValue(g ? (ev.d * g.n) / g.m : ev.d), what = flat(si) ? 'Schlag' : names(sel.k === null ? ev.p : [ev.p[sel.k]]);
    if (touch && !kb.on) return [what, tr('markiert. {ort}. Notenwert oder Vorzeichen antippen, um sie zu ändern.', { ort: at(ev.t) })];
    return [what, `${v ? valueName(v) : tr('übergebundene Länge')}${kb.on ? '' : ', ' + spotName(measure(ev.t), ev.t)}. ${tr(flat(si) ? 'Pfeil links/rechts ändert die Länge. Enter geht weiter.' : 'Pfeil links/rechts ändert die Länge, auf/ab den Ton. Enter geht weiter.')}`];
  }
  if (kb.ps) {
    const ch = harmony(cursor.t), role = kb.ps.length === 1 && !flat() && ch.ok && !ch.nc && roleOf(ch, midi(kb.ps[0]));
    return [flat() ? 'Schlag' : names(kb.ps), `${valueName(app.tool)}. ${at(cursor.t)}${role ? ', ' + tr('{rolle} von {chord}', { rolle: role, chord: chordName(ch, score.page.naming) }) : ''}. ${tr('Pfeil links/rechts verschiebt, Enter setzt.')}`];
  }
  const e = noteHere(), c = mode === 'akkorde' && chordHere(), here = `${at(cursor.t)}.`;
  if (mode === 'akkorde') return [here, c ? tr('Hier steht {ton}. Enter öffnet zum Anpassen.', { ton: chordName(parseChord(c.c), score.page.naming) }) : 'Enter setzt hier einen Akkord.'];
  if (mode === 'text') return [here, 'Enter beginnt mit dem Liedtext.'];
  if (mode === 'takte') return [cap(barName(measure(cursor.t))), tr('mit Enter: {zeichen}.', { zeichen: barTool() })];
  if (mode === 'zeichen') return e ? [at(cursor.t), tr('mit Enter: {zeichen}.', { zeichen: signName() })] : [here, 'Hier beginnt keine Note.'];
  if (e) return [here, tr(kb.on ? 'Hier steht schon {ton}. Enter öffnet zum Anpassen, ein neuer Ton ersetzt.' : 'Hier steht {ton}. Enter öffnet zum Anpassen.', { ton: flat() ? tr('ein Schlag') : names(e.p) })];
  if (kb.on) return [here, kb.invite()];
  return [here, flat() ? 'Enter setzt einen Schlag, 0 eine Pause.' : 'Zum Setzen auf die Zeile klicken oder mit M die Klaviatur einschalten.'];
}
export function hint() { if (touch && !kb.on) idle(); else status(text()); }

/** Was Enter gerade täte, für den Knopf in der Klaviatur. null: nichts */
export function enterDoes() {
  if (spieler.on) return null;
  if (app.sel) return 'Weiter';
  if (kb.ps) return 'Setzen';
  if (app.chord || app.mode === 'akkorde') return 'Akkord';
  if (app.mode === 'text') return 'Text';
  if (app.mode === 'takte' || (app.mode === 'zeichen' && noteHere())) return 'Setzen';
  return app.mode === 'zeichen' ? null : noteHere() ? 'Anpassen' : flat() ? 'Setzen' : null;
}

export function init() {
  on('score', refresh);
  on('tool', () => { refresh(); if (!rehover()) idle(); });
  on('select', () => {
    if (!app.sel && !app.chord) return;
    kb.ps = null; app.last = null;
    refresh();
    if (app.chord) return hint();
    if (before?.id !== app.sel.ids[0]) { before = null; round++; }
  });
  on('step', moved => { kb.ps = null; before = null; app.last = null; refresh(); if (moved) reveal(app.cursor.t); idle(); });
  on('load', () => { kb.ps = null; before = null; resetSign(true); refresh(); idle(); });
  on('play', () => { kb.ps = null; if (app.trial) relayout(); idle(); });
  on('stop', () => { refresh(); idle(); });
}
