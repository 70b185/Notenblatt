// Zustand des Editors: Stück, Auswahl, Werkzeug, Rückgängig-Liste, Einstellungen.

import { layout } from '../engrave/layout.js';
import { check } from '../model/check.js';
import { findEvent, measuresOf, needsMore, newScore } from '../model/score.js';
import { meterOf } from '../music/time.js';
import { toFile, fromFile } from '../io/datei.js';
import { flow } from '../model/liedtext.js';

const store = {
  get(k) { try { return localStorage.getItem('notenblatt.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('notenblatt.' + k, v); } catch { /* privates Fenster: dann eben ohne */ } },
};

export const app = {
  score: null,
  L: null, // Ergebnis des Notensatzes
  trial: null, // vorläufige Fassung: { score, id: noch nicht gesetzte Note, slur: begonnener Bindebogen }
  kb: { on: false, oct: 4, ps: null }, // Klaviatur: an, Oktave des tiefsten C, gespielte und noch nicht gesetzte Töne
  undo: [], redo: [], merge: null,
  mode: 'noten', // noten | akkorde | text | zeichen | takte
  tool: { base: 4, dots: 0, trip: false, alter: null, rest: false, insert: false, hints: true, sign: 'staccato', bar: 'start', times: 2, jump: 'dc', verse: 0, sung: undefined },
  sel: null, // { ids: [Ereignis…], k: Ton im Akkord oder null }
  chord: null, // markiertes Akkordsymbol
  cursor: { si: 0, t: 0 }, // Eingabemarke: Notenzeile und Zeit
  last: null, // eben gesetzte oder verlassene Note oder Pause, bis sich die Marke bewegt
  panel: 'stueck', open: true,
  found: [], // Befunde der Prüfung
  prefs: { zoom: 0, begleitung: 'schlagen', klang: 'guitar', klick: false, vorzaehler: false, schleife: false, klopfen: false, was: 'alles', vorspielen: true, raster: 8, sprache: null, tastatur: null, hilfe: 'anleitung', laut: { melodie: 1, akkorde: 0.8 } }, // sprache null: wie der Browser, tastatur null: noch unbekannt
};

const hooks = {};
export const on = (name, fn) => { (hooks[name] ||= []).push(fn); };
export const emit = (name, data) => { for (const fn of hooks[name] || []) fn(data); };

const places = new WeakMap(); // Fassung des Stücks → wo die Eingabemarke stand, als sie zuletzt zu sehen war
/** Ändert das Stück. fn bekommt eine Kopie; false = nichts ändern. merge fasst Schritte zusammen. */
export function edit(fn, { merge = null } = {}) {
  const next = structuredClone(app.score), r = fn(next);
  if (r === false) return false;
  next.staves.forEach(flow);
  places.set(app.score, app.cursor);
  if (!(merge && merge === app.merge)) { app.undo.push(app.score); if (app.undo.length > 200) app.undo.shift(); }
  app.merge = merge;
  app.redo = [];
  show(next);
  return r ?? true;
}
export function step(back) {
  const from = back ? app.undo : app.redo, to = back ? app.redo : app.undo;
  if (!from.length) return;
  const was = app.cursor, score = from.pop();
  places.set(app.score, was);
  to.push(app.score);
  app.merge = null;
  app.cursor = places.get(score) || was;
  show(score);
  emit('step', app.cursor !== was); // true: Die Marke ist mit zurückgewandert
}
/** Ersetzt das ganze Stück (Neu, Öffnen, Beispiel). */
export function load(score, { keepUndo = false } = {}) {
  if (keepUndo && app.score) { places.set(app.score, app.cursor); app.undo.push(app.score); app.redo = []; } else { app.undo = []; app.redo = []; }
  Object.assign(app, { sel: null, chord: null, last: null, merge: null, cursor: { si: 0, t: Math.max(score.pickup, ...score.staves[0].events.map(e => e.t + e.d)) } });
  show(score);
  emit('load');
}

/** Setzt das Blatt neu, ohne das Stück zu ändern. trial: vorläufige Fassung, die statt seiner zu sehen ist. */
export function relayout(trial = null) {
  const score = trial?.score || app.score;
  app.trial = trial;
  app.L = layout(score, { extra: extraBars(score), editor: true });
  emit('blatt');
}
/** Leere Takte zum Weiterschreiben: einer, sobald der letzte benutzt ist, und so viele, wie die Marke braucht. */
function extraBars(score) {
  const last = measuresOf(score).at(-1), end = last.t + last.len, len = meterOf(last.time).len;
  return Math.max(needsMore(score) ? 1 : 0, Math.floor((app.cursor.t - end) / len) + 1);
}

let checkTimer = 0, saveTimer = 0;
function show(score) {
  app.score = score;
  if (app.sel) { app.sel.ids = app.sel.ids.filter(id => findEvent(score, id)); if (!app.sel.ids.length) app.sel = null; else if (app.sel.k !== null && app.sel.k >= findEvent(score, app.sel.ids[0]).ev.p.length) app.sel.k = null; }
  if (app.chord && !score.chords.some(c => c.id === app.chord)) app.chord = null;
  if (app.last && !findEvent(score, app.last)) app.last = null;
  if (app.cursor.si >= score.staves.length) app.cursor = { si: 0, t: app.cursor.t };
  app.trial = null;
  app.L = layout(score, { extra: extraBars(score), editor: true });
  emit('score');
  clearTimeout(checkTimer);
  checkTimer = setTimeout(runCheck, 160);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 500);
}
export function runCheck() {
  clearTimeout(checkTimer);
  app.found = check(app.score, { crowded: app.L.crowded });
  emit('check');
}
export function saveNow() { clearTimeout(saveTimer); if (app.score) store.set('stueck', toFile(app.score)); }
export function restore() { const t = store.get('stueck'); if (!t) return null; try { return fromFile(t); } catch { return null; } }

export function savePrefs() { store.set('einstellungen', JSON.stringify({ ...app.prefs, tool: { insert: app.tool.insert, hints: app.tool.hints } })); }
export function loadPrefs() {
  try {
    const p = JSON.parse(store.get('einstellungen') || '{}'), d = app.prefs;
    const pick = (k, ok) => { if (ok(p[k])) d[k] = p[k]; };
    pick('zoom', v => typeof v === 'number' && v >= 0 && v <= 4);
    pick('begleitung', v => ['halten', 'schlagen', 'zupfen'].includes(v));
    pick('klang', v => ['guitar', 'piano'].includes(v));
    pick('was', v => ['alles', 'melodie', 'akkorde'].includes(v));
    pick('raster', v => [4, 8, 16, 32].includes(v));
    for (const k of ['sprache', 'tastatur']) pick(k, v => ['de', 'en'].includes(v));
    pick('hilfe', v => ['anleitung', 'tasten'].includes(v));
    for (const k of ['klick', 'vorzaehler', 'schleife', 'klopfen', 'vorspielen']) pick(k, v => typeof v === 'boolean');
    for (const k of ['melodie', 'akkorde']) if (typeof p.laut?.[k] === 'number') d.laut[k] = Math.min(1.5, Math.max(0, p.laut[k]));
    if (typeof p.tool?.insert === 'boolean') app.tool.insert = p.tool.insert;
    if (typeof p.tool?.hints === 'boolean') app.tool.hints = p.tool.hints;
  } catch { /* Voreinstellungen bleiben */ }
}

export function select(ids, k = null) { app.sel = ids && ids.length ? { ids, k } : null; app.chord = null; emit('select'); }
export function selectChord(id) { app.chord = id; app.sel = null; emit('select'); }
export function setMode(m) { app.mode = m; emit('mode'); }
export function openPanel(name, open = true) { if (name) app.panel = name; app.open = open; emit('panel'); }
export { newScore };
