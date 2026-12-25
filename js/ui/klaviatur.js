// Klaviatur: Die Computertastatur wird zum Instrument. Zwei Schritte wechseln sich ab.
//
//   Suchen    Ton spielen, er steht sofort im Blatt. Pfeile schieben ihn im Raster, Enter setzt ihn.
//   Anpassen  Die gesetzte Note ist markiert. Pfeile ändern Länge und Höhe, Enter geht an ihr Ende.
//
// „Anpassen“ heißt nichts anderes als: eine Note ist markiert. Deshalb wirken alle übrigen
// Werkzeuge (Notenwert, Artikulation, Dynamik …) wie sonst auch.

import { app, edit, emit, on, openPanel, relayout, savePrefs, select, setMode } from './app.js';
import { $, clamp, closePopover, h, narrow, svgIcon, words } from './dom.js';
import * as S from '../model/score.js';
import { groupFor, measuresTo, nextStop, resize } from '../model/raster.js';
import { spotName } from '../model/check.js';
import { flow } from '../model/liedtext.js';
import { asValue, valueName } from '../music/time.js';
import { dia, midi, pitchName } from '../music/pitch.js';
import { chordName, parseChord, roleOf } from '../music/chords.js';
import { CLEFS, instrument, RHYTHM_PITCH } from '../music/instruments.js';
import { hearEvent, hearMidi, klang, pressKey, spieler } from './klangwerk.js';
import { idle, reveal, status, typeRest } from './blatt.js';
import * as geraet from './midigeraet.js';
import { cap, lang, t as tr } from '../sprache.js';

// Welche Taste (e.code, also ihre Lage) wie viele Halbtöne über dem tiefsten C klingt
const KEYS = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon', 'Quote'];
const [LOWER, HIGHER] = ['KeyZ', 'KeyX']; // Oktave
// Was auf den Tasten steht: hat der Browser es verraten, gilt das, sonst die übliche Tastatur der Sprache
const PRINT = { de: { KeyY: 'Z', KeyZ: 'Y', Semicolon: 'Ö', Quote: 'Ä' }, en: { Semicolon: ';', Quote: "'" } }, seen = {};
const caption = code => seen[code] || PRINT[lang()][code] || code.slice(3);
function learn(code, char) { // eine andere Belegung, zum Beispiel eine deutsche Tastatur bei englischer Oberfläche
  if (!/^\S$/u.test(char || '') || (!KEYS.includes(code) && code !== LOWER && code !== HIGHER) || caption(code) === char.toUpperCase()) return false;
  seen[code] = char.toUpperCase();
  if (seen.KeyY === 'Z' || seen.KeyZ === 'Y') Object.assign(seen, { ...PRINT.de, ...seen }); // Z und Y vertauscht: dann stehen dort auch Ö und Ä
  return true;
}
const BLACK = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6, 13: 8, 15: 9 }; // so viele weiße Tasten liegen links davon
const codeOf = e => e.code || [...KEYS, LOWER, HIGHER].find(c => caption(c) === e.key.toUpperCase()); // manche Bildschirmtastaturen melden keine Lage
const octaveOf = e => ({ [LOWER]: -1, [HIGHER]: 1 })[codeOf(e)] || 0;
const ICON = { left: 'M19 12H6M11.5 6l-6 6 6 6', right: 'M5 12h13M12.5 6l6 6-6 6', up: 'M12 19V6M6 11.500l6-6 6 6', down: 'M12 5v13M6 12.500l6 6 6-6' };

const touch = matchMedia('(pointer: coarse)').matches;
const kb = app.kb, held = new Map(); // gedrückte Tasten: Kennung → { m, voice }
let before = null; // Notenzeile ohne die Note, die gerade angepasst wird
let stamp = null; // Fassung des Stücks nach der letzten eigenen Änderung
let round = 0; // jede neue Note ist ein Schritt in der Rückgängig-Liste
let lifting = 0, stacked = false, parts = {};

const staff = () => app.score.staves[app.cursor.si];
const rhythm = (st = staff()) => st.clef === 'rhythmus';
const knocks = () => rhythm() || (app.prefs.klopfen && app.score.page.view === 'rhythmus');
const grid = () => ({ raster: app.prefs.raster, trip: app.tool.trip, base: app.tool.base });
const measure = t => S.measureAt(measuresTo(app.score, t), t);
const noteHere = () => staff().events.find(e => e.p.length && e.t === app.cursor.t);
const names = ps => ps.map(pitchName).join(' ');

// ---------------------------------------------------------------- An und aus

export function toggle(want = !kb.on) {
  if (want === kb.on) return;
  if (!want && app.sel) next(); // die Eingabemarke steht danach hinter der letzten Note
  Object.assign(kb, { on: want, ps: null });
  before = null;
  releaseAll();
  $('klavier').hidden = !want;
  $('klaviatur').setAttribute('aria-pressed', String(want));
  if (want) {
    klang.wake().catch(() => {});
    closePopover();
    if (app.mode !== 'noten') setMode('noten');
    if (narrow() && app.open) openPanel(null, false);
    app.tool.rest = false; app.tool.alter = null;
    kb.oct = homeOctave();
  }
  relayout(); emit('tool'); emit('marke'); draw();
  $('pult').focus({ preventScroll: true });
  requestAnimationFrame(() => reveal(app.cursor.t));
  idle();
}
/** Oktave des tiefsten C: passend zum Schlüssel, aber so, dass die letzte Note darin liegt. */
function homeOctave() {
  let o = Math.floor((CLEFS[staff().clef].topDia - 4) / 7);
  const last = staff().events.filter(e => e.p.length && e.t < app.cursor.t).at(-1);
  if (last && !rhythm()) { const m = midi(last.p.at(-1)); while (m > 12 * (o + 1) + 17) o++; while (m < 12 * (o + 1)) o--; }
  return clamp(o, 0, 7);
}

// ---------------------------------------------------------------- Spielen

/** Taste Nummer m (wie in MIDI) geht nach unten. vel: Anschlag 0–1, wenn das Gerät ihn kennt. */
function press(id, m, stack = false, vel) {
  if (held.has(id) || m < 12 || m > 115) return;
  held.set(id, { m, voice: pressKey(knocks() ? 76 : m, knocks() ? 'wood' : instrument(staff().inst).sound, vel) });
  if (spieler.on) return draw(); // zum laufenden Stück mitspielen, ohne etwas zu setzen
  clearTimeout(lifting);
  if (stack && app.sel?.ids.length === 1 && !rhythm()) {
    const id2 = app.sel.ids[0], f = S.findEvent(app.score, id2), p = S.spellAt(app.score, f.ev.t, m);
    if (own(s => (S.addPitch(s, id2, p) ? undefined : false)) !== false) hint();
    return;
  }
  if (app.sel) next(); // ein neuer Ton heißt: weiter zur nächsten Position
  stacked = stack && !!kb.ps;
  setTones(stacked ? [...kb.ps.map(midi), m] : [...held.values()].map(k => k.m));
}
function release(id) {
  const k = held.get(id);
  if (!k) return;
  held.delete(id);
  klang.release(k.voice);
  clearTimeout(lifting);
  // Wer gebunden spielt, hält kurz zwei Tasten: Bleibt eine liegen, gilt nur sie. Beim Loslassen eines Akkords bleibt er stehen.
  if (held.size && kb.ps && !stacked) lifting = setTimeout(() => { if (held.size && kb.ps) setTones([...held.values()].map(x => x.m)); }, 160);
  draw();
}
function releaseAll() { clearTimeout(lifting); for (const k of held.values()) klang.release(k.voice); held.clear(); }

/** Zeigt Töne als Vorschau an der Eingabestelle. */
function setTones(ms) {
  const out = [];
  for (const m of [...new Set(ms)].sort((a, b) => a - b)) {
    const p = S.spellAt(app.score, app.cursor.t, m), clash = out.find(q => dia(q) === dia(p));
    if (clash) { // zwei Tasten auf derselben Zeile: die schwarze anders schreiben
      const x = p.a ? p : clash, alt = [{ ...x }];
      if (!x.a || !S.respellAs(alt, -Math.sign(x.a)) || out.some(q => q !== clash && dia(q) === dia(alt[0]))) continue;
      Object.assign(x, alt[0]);
    }
    out.push(p);
  }
  kb.ps = rhythm() ? [{ ...RHYTHM_PITCH }] : out;
  refresh(); hint();
}
const spot = () => { const t = app.cursor.t; return { t, group: groupFor(staff(), measure(t), t, grid()) }; };

/** Setzt das Blatt neu: mit der gespielten Note, solange sie noch nicht gesetzt ist. */
function refresh() {
  if (!kb.on) return;
  if (kb.ps && !app.sel && !spieler.on) {
    const { tool } = app, score = structuredClone(app.score);
    const { id } = S.place(score, app.cursor.si, spot(), { base: tool.base, dots: tool.dots }, kb.ps, { insert: tool.insert });
    score.staves.forEach(flow);
    relayout({ score, id });
  } else if (app.trial || app.L.measures.at(-1).t + app.L.measures.at(-1).len <= app.cursor.t) relayout();
  emit('marke'); draw();
}

// ---------------------------------------------------------------- Setzen, anpassen, weiter

/** Eigene Änderung: gehört zum selben Rückgängig-Schritt wie das Setzen der Note. */
function own(fn) { const r = edit(fn, { merge: 'klaviatur' + round }); stamp = app.score; return r; }

/** Enter */
export function go() {
  if (spieler.on) return;
  if (app.sel) return next();
  if (kb.ps) return commit();
  const e = noteHere();
  if (e) { select([e.id]); hearEvent(e.id); return hint(); }
  parts.tasten.classList.remove('hinweisen'); void parts.tasten.offsetWidth; parts.tasten.classList.add('hinweisen');
  status(['Erst einen Ton spielen,', 'dann setzt Enter ihn an diese Stelle.']);
}
function commit() {
  const { tool, cursor } = app, at = spot(), ps = kb.ps, line = S.staffWithout(staff(), null);
  let id;
  kb.ps = null; round++;
  own(s => { id = S.place(s, cursor.si, at, { base: tool.base, dots: tool.dots }, ps, { insert: tool.insert }).id; });
  before = { id, at, line };
  app.last = id;
  select([id]);
  reveal(cursor.t); hint();
}
/** Ans Ende der Note, dort beginnt die Suche von vorn. */
function next() {
  const fs = app.sel.ids.map(id => S.findEvent(app.score, id));
  app.cursor = { si: fs[0].si, t: Math.max(...fs.map(f => f.ev.t + f.ev.d)) };
  app.last = app.sel.ids.at(-1);
  before = null;
  select(null);
  refresh(); reveal(app.cursor.t); hint();
}
function move(dir, bar) {
  const t = nextStop(app.score, app.cursor.si, app.cursor.t, dir, grid(), bar);
  if (t === app.cursor.t) return;
  jump(app.cursor.si, t);
}
/** Eingabestelle verlegen; ein gespielter Ton wandert mit. */
function jump(si, t) {
  const other = si !== app.cursor.si;
  app.cursor = { si, t };
  if (app.sel) select(null);
  if (other) { kb.ps = null; kb.oct = homeOctave(); }
  if (kb.ps) setTones(kb.ps.map(midi)); else { refresh(); const e = noteHere(); if (e && app.prefs.vorspielen) hearEvent(e.id); }
  reveal(t); hint();
}
function stretch(dir, big) {
  if (app.sel.ids.length > 1) return;
  const id = app.sel.ids[0], f = S.findEvent(app.score, id), d = resize(app.score, f.si, f.ev, dir, grid(), big);
  if (d !== f.ev.d) lengthen(d);
}
/** Neue Dauer in Ticks für die markierte Note. Überdeckte Noten kommen zurück, wenn sie wieder kürzer wird. */
function lengthen(d) {
  const id = app.sel.ids[0], f = S.findEvent(app.score, id);
  if (before?.id !== id || stamp !== app.score) before = { id, at: { t: f.ev.t }, line: S.staffWithout(f.staff, id) };
  own(s => S.relength(s, id, before.line, before.at, d, { insert: app.tool.insert }));
  const n = S.findEvent(app.score, id), g = S.tupletAt(n.staff, n.ev.t), v = asValue(g ? (n.ev.d * g.n) / g.m : n.ev.d, 1);
  if (v && v.base <= 32) Object.assign(app.tool, v); // die nächste Note beginnt mit dieser Länge
  emit('tool'); emit('marke');
  reveal(n.ev.t + n.ev.d - 1); hint();
}
/** Notenwert aus der Werkzeugleiste oder über die Zifferntasten. true = hier erledigt */
export function setLength(ticks) {
  if (!kb.on || app.sel?.ids.length !== 1) return false;
  const f = S.findEvent(app.score, app.sel.ids[0]), g = S.tupletAt(f.staff, f.ev.t);
  lengthen(g ? Math.min((ticks * g.m) / g.n, g.t + g.d - f.ev.t) : ticks);
  return true;
}
function semitone(dir, octave = false) {
  if (app.sel) {
    const { ids, k } = app.sel, si = S.findEvent(app.score, ids[0]).si, rest = s => JSON.stringify(s.staves[si].events.filter(e => !ids.includes(e.id)));
    if (rhythm(app.score.staves[si])) return;
    const was = rest(app.score), r = own(s => { let any = false; for (const id of ids) if (S.movePitch(s, id, ids.length === 1 ? k : null, dir, octave ? 'oktave' : 'halbton')) any = true; return any ? undefined : false; });
    if (r === false) return status('Weiter geht es in diese Richtung nicht.');
    if (rest(app.score) !== was) before = null; // übergebundene Nachbarn sind mitgewandert
    hearEvent(ids[0], ids.length === 1 ? k : null); return hint();
  }
  if (kb.ps && !rhythm()) {
    const ms = kb.ps.map(p => midi(p) + dir * (octave ? 12 : 1));
    if (ms.some(m => m < 12 || m > 115)) return;
    if (!spieler.on) hearMidi(ms, app.cursor.si);
    return setTones(ms);
  }
  const n = app.score.staves.length; // ohne Ton: zur Notenzeile darüber oder darunter
  if (n > 1) jump(clamp(app.cursor.si - dir, 0, n - 1), app.cursor.t);
}
function octave(dir) {
  const o = clamp(kb.oct + dir, 0, 7);
  if (o === kb.oct) return;
  kb.oct = o;
  for (const k of held.values()) k.m += 12 * dir;
  if (kb.ps && !app.sel && !spieler.on) semitone(dir, true); else { draw(); hint(); }
}
/** Schwarze Taste als Kreuz oder Be schreiben. */
function respell(sign) {
  if (kb.ps && !app.sel) { if (S.respellAs(kb.ps, sign)) { refresh(); hint(); } return true; }
  if (app.sel?.ids.length !== 1) return false;
  const id = app.sel.ids[0];
  if (own(s => (S.respellAs(S.findEvent(s, id).ev.p, sign) ? undefined : false)) === false) return false;
  hint(); return true;
}

/** Pause an der Eingabestelle (Taste 0 oder Knopf in der Werkzeugleiste). */
export function rest() { if (spieler.on) return; if (app.sel) next(); kb.ps = null; typeRest(); }
/** Vorzeichen aus der Werkzeugleiste für den gespielten, noch nicht gesetzten Ton. */
export function alterTone(a) {
  if (!kb.ps || rhythm()) return status(['Erst einen Ton spielen,', 'dann ändert ein Vorzeichen ihn.']);
  const ps = kb.ps.map(p => ({ ...p, a }));
  hearMidi(ps.map(midi), app.cursor.si);
  kb.ps = ps; refresh(); hint();
}

// ---------------------------------------------------------------- Tasten

/** Bekommt jeden Tastendruck, solange die Klaviatur an ist. true = verbraucht */
export function keydown(e) {
  const k = e.key.toLowerCase(), code = codeOf(e), semi = KEYS.indexOf(code), oct = octaveOf(e), done = fn => { e.preventDefault(); if (fn) fn(); return true; };
  if (!e.shiftKey && learn(e.code, e.key)) { label(); hint(); }
  if (semi >= 0) return done(() => { if (!e.repeat) press(code, 12 * (kb.oct + 1) + semi, e.shiftKey); });
  if (oct) return done(() => { if (!e.repeat) octave(oct); });
  if (k === 'm') return done(() => toggle(false));
  if (/^[a-zäöüß]$/.test(k)) return done(); // die übrigen Buchstaben setzen hier keine Noten
  if (spieler.on) return false;
  const dir = { arrowright: 1, arrowup: 1, arrowleft: -1, arrowdown: -1 }[k];
  if (k === 'arrowleft' || k === 'arrowright') return done(() => (app.sel ? stretch(dir, e.shiftKey) : move(dir, e.shiftKey)));
  if (k === 'arrowup' || k === 'arrowdown') return done(() => semitone(dir, e.shiftKey));
  if (k === 'enter') { if (e.target.closest?.('button, a, summary')) return false; return done(() => { if (!e.repeat) go(); }); }
  if (k === 'escape') return done(() => { if (kb.ps && !app.sel) { kb.ps = null; refresh(); hint(); } else if (app.sel) next(); else toggle(false); });
  if ((k === 'backspace' || k === 'delete') && kb.ps && !app.sel) return done(() => { kb.ps = null; refresh(); hint(); });
  if (k === '0') return done(rest);
  if (k === '+' || k === '#') return respell(1) && done();
  if (k === '-') return respell(-1) && done();
  return false;
}
export function keyup(e) {
  if (e.key === 'Meta' || e.key === 'Control') return releaseAll(); // danach kommen manche Loslass-Meldungen nicht an
  release(codeOf(e));
}

/** Pfeil von einem Knopf oder Gerät: links und rechts bzw. auf und ab, wie auf der Tastatur. */
function arrow(dir, side = true) { if (!spieler.on) { if (!side) semitone(dir); else if (app.sel) stretch(dir); else move(dir); } }

/** Das angeschlossene MIDI-Keyboard tut dasselbe wie die Computertastatur. */
const device = {
  down(id, m, vel) {
    if (!kb.on) toggle(true);
    // Tasten außerhalb des Ausschnitts: Klaviatur dorthin verschieben
    let o = kb.oct;
    while (m > 12 * (o + 1) + 17) o++;
    while (m < 12 * (o + 1)) o--;
    kb.oct = clamp(o, 0, 7);
    press(id, m, false, 0.25 + 0.6 * vel);
  },
  up: release,
  enter() { if (kb.on) go(); },
  arrow(dir) { if (kb.on) arrow(dir); },
};

// ---------------------------------------------------------------- Streifen unter dem Blatt

function build() {
  const lever = (title, fn, icon) => h('button', { type: 'button', class: 'kappe', title, 'aria-label': title, onclick: fn, html: icon ? svgIcon(ICON[icon]) : null });
  const keyEls = KEYS.map((code, semi) => {
    const black = BLACK[semi], b = h('button', { type: 'button', tabindex: -1, class: black ? 'schwarz' : 'weiss', style: black ? `left:${(black / 11) * 100}%` : null }, h('i', {}), h('b', {}));
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* künstliches Ereignis */ } press('Finger' + e.pointerId, 12 * (kb.oct + 1) + semi, e.shiftKey); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => release('Finger' + e.pointerId));
    return { el: b, semi, code };
  });
  parts = {
    keys: keyEls,
    tasten: h('div', { class: 'tasten', role: 'group', 'aria-label': 'Klaviatur', title: 'Mehrere Tasten zugleich ergeben einen Akkord. Umschalt und Taste fügt einen Ton dazu.' }, keyEls.map(k => k.el)),
    okt: h('output', { class: 'okt' }),
    raster: h('div', { class: 'wahl', role: 'radiogroup', 'aria-label': 'Raster' }, [4, 8, 16, 32].map(v => h('button', { type: 'button', role: 'radio', 'data-raster': v, onclick: () => { app.prefs.raster = v; savePrefs(); refresh(); } }, '1/' + v))),
    side: h('span', { class: 'name' }), high: h('span', { class: 'name' }),
    left: lever(null, () => arrow(-1), 'left'), right: lever(null, () => arrow(1), 'right'),
    down: lever(null, () => arrow(-1, false), 'down'), up: lever(null, () => arrow(1, false), 'up'),
    lower: lever(null, () => octave(-1)), higher: lever(null, () => octave(1)),
    enter: h('button', { type: 'button', class: 'knopf voll enter', onclick: go }, h('b', {}), h('small', {})),
    midi: h('button', { type: 'button', class: 'geraet', onclick: () => { geraet.connect(); } }),
  };
  const pair = (l, name, r) => h('div', { class: 'paar' }, l, name, r);
  $('klavier').replaceChildren(parts.tasten, h('div', { class: 'hebel' },
    pair(parts.lower, h('span', { class: 'name' }, h('span', {}, 'Oktave'), ' ', parts.okt), parts.higher),
    pair(parts.left, parts.side, parts.right),
    h('div', { class: 'rasterwahl', title: 'So weit gehen die Pfeile links und rechts bei Position und Länge' }, h('span', { class: 'name' }, 'Raster'), parts.raster),
    pair(parts.down, parts.high, parts.up),
    parts.enter, parts.midi));
  label();
}
/** Schreibt auf die Tasten, was auf der Computertastatur steht. */
function label() {
  for (const { el, code } of parts.keys) el.lastChild.textContent = caption(code);
  name(parts.lower, tr('Oktave tiefer ({taste})', { taste: caption(LOWER) })); parts.lower.textContent = caption(LOWER);
  name(parts.higher, tr('Oktave höher ({taste})', { taste: caption(HIGHER) })); parts.higher.textContent = caption(HIGHER);
}
const name = (b, text) => { b.title = words(text); b.setAttribute('aria-label', words(text)); };

function draw() {
  if (!kb.on || !parts.keys) return;
  const f = app.sel && S.findEvent(app.score, app.sel.ids[0]), st = f ? f.staff : staff(), beat = rhythm(st), base = 12 * (kb.oct + 1);
  const shown = new Set((f ? f.ev.p : kb.ps || []).map(midi)), down = new Set([...held.values()].map(k => k.m));
  const ch = parseChord(S.chordAt(app.score, f ? f.ev.t : app.cursor.t)?.c || ''), hints = app.tool.hints && ch.ok && !ch.nc && !beat;
  for (const { el, semi } of parts.keys) {
    const m = base + semi, p = S.spellAt(app.score, f ? f.ev.t : app.cursor.t, m);
    el.classList.toggle('gedrueckt', down.has(m));
    el.classList.toggle('ton', !beat && shown.has(m));
    el.classList.toggle('passt', hints && ch.pcs.has(m % 12));
    el.disabled = m > 115;
    el.firstChild.textContent = beat || el.classList.contains('schwarz') ? '' : pitchName(p);
    el.setAttribute('aria-label', tr('{ton}, Taste {taste}', { ton: beat ? tr('Schlag') : pitchName(p), taste: el.lastChild.textContent }));
  }
  parts.okt.textContent = pitchName({ s: 0, a: 0, o: kb.oct });
  const { state } = geraet.midi, on = state === 'geraet';
  parts.midi.textContent = on ? tr('{name}: Pedal ist Enter, Pitch-Rad ist Pfeil links/rechts', geraet.midi) : words(state === 'an' ? 'MIDI-Keyboard anstecken, es wird erkannt' : 'MIDI-Keyboard verbinden');
  parts.midi.classList.toggle('da', on); parts.midi.disabled = state !== 'aus';
  parts.enter.lastChild.textContent = words(on ? 'Enter, Pedal' : 'Enter');
  for (const b of parts.raster.children) b.setAttribute('aria-checked', String(+b.dataset.raster === app.prefs.raster));
  parts.raster.classList.toggle('matt', app.tool.trip && !f);
  const staves = !f && !kb.ps && app.score.staves.length > 1;
  parts.side.textContent = words(f ? 'Länge' : 'Position');
  parts.high.textContent = words(staves ? 'Zeile' : 'Halbton');
  name(parts.left, f ? 'kürzer (Pfeil links)' : 'Position zurück (Pfeil links)'); name(parts.right, f ? 'länger (Pfeil rechts)' : 'Position vor (Pfeil rechts)');
  name(parts.down, staves ? 'Zeile darunter (Pfeil ab)' : 'Halbton tiefer (Pfeil ab)'); name(parts.up, staves ? 'Zeile darüber (Pfeil auf)' : 'Halbton höher (Pfeil auf)');
  parts.down.disabled = parts.up.disabled = !staves && (beat || (!f && !kb.ps));
  parts.left.disabled = parts.right.disabled = !!f && app.sel.ids.length > 1;
  parts.enter.firstChild.textContent = words(f ? 'Weiter' : kb.ps || !noteHere() ? 'Setzen' : 'Anpassen');
  parts.enter.disabled = spieler.on || (!f && !kb.ps && !noteHere());
}

/** Erklärt in der Fußzeile, was die Tasten gerade tun. */
function text() {
  if (spieler.on) return ['Mitspielen:', 'Solange das Stück läuft, klingen die Tasten nur und setzen nichts.'];
  const at = t => cap(spotName(measure(t), t));
  if (app.sel) {
    if (app.sel.ids.length > 1) return [tr('{n} Noten markiert.', { n: app.sel.ids.length }), 'Pfeil auf und ab verschieben sie, Enter geht weiter.'];
    const { staff: st, ev } = S.findEvent(app.score, app.sel.ids[0]), g = S.tupletAt(st, ev.t), v = asValue(g ? (ev.d * g.n) / g.m : ev.d), k = app.sel.k;
    return [rhythm(st) ? 'Schlag' : names(k === null ? ev.p : [ev.p[k]]), `${v ? valueName(v) : tr('übergebundene Länge')}. ${tr(rhythm(st) ? 'Pfeil links/rechts ändert die Länge. Enter geht weiter.' : 'Pfeil links/rechts ändert die Länge, auf/ab den Ton. Enter geht weiter.')}`];
  }
  if (kb.ps) {
    const ch = parseChord(S.chordAt(app.score, app.cursor.t)?.c || ''), role = kb.ps.length === 1 && !rhythm() && ch.ok && !ch.nc && roleOf(ch, midi(kb.ps[0]));
    return [rhythm() ? 'Schlag' : names(kb.ps), `${valueName(app.tool)}. ${at(app.cursor.t)}${role ? ', ' + tr('{rolle} von {chord}', { rolle: role, chord: chordName(ch, app.score.page.naming) }) : ''}. ${tr('Pfeil links/rechts verschiebt, Enter setzt.')}`];
  }
  const e = noteHere();
  if (e) return [`${at(e.t)}:`, tr('Hier steht schon {ton}. Enter öffnet zum Anpassen, ein neuer Ton ersetzt.', { ton: rhythm() ? tr('ein Schlag') : names(e.p) })];
  const row = black => KEYS.filter((_, semi) => !BLACK[semi] !== black).map(caption);
  return [`${at(app.cursor.t)}.`, touch ? 'Taste antippen, mehrere zugleich ergeben einen Akkord.' : tr('Ton spielen: {von} bis {bis}, schwarze Tasten {schwarze}. Pfeil links/rechts wechselt die Position.', { von: row(false)[0], bis: row(false).at(-1), schwarze: row(true).join(' ') })];
}
function hint() { if (kb.on) status(text()); }

export function init() {
  build();
  Object.assign(kb, { text, jump });
  on('sprache', () => { releaseAll(); build(); draw(); });
  navigator.keyboard?.getLayoutMap?.().then(map => { if ([...KEYS, LOWER, HIGHER].map(c => learn(c, map.get(c))).some(Boolean)) label(); }).catch(() => {}); // nur Chrome und Edge
  $('klaviatur').addEventListener('click', () => toggle());
  $('klavier').addEventListener('mousedown', e => e.preventDefault()); // Tastaturfokus bleibt auf dem Blatt
  on('score', refresh);
  on('tool', () => { refresh(); });
  on('mode', draw);
  on('select', () => {
    if (!kb.on) return;
    if (app.sel) { kb.ps = null; if (before?.id !== app.sel.ids[0]) { before = null; round++; } if (app.trial) relayout(); }
    draw();
  });
  on('step', ({ from, to }) => { // nach Rückgängig steht die Eingabe dort, wo sich etwas geändert hat
    if (!kb.on) return;
    kb.ps = null; before = null;
    const a = from.staves[app.cursor.si]?.events || [], b = to.staves[app.cursor.si]?.events || [];
    let i = 0;
    while (i < a.length && i < b.length && JSON.stringify(a[i]) === JSON.stringify(b[i])) i++;
    const t = Math.min(a[i]?.t ?? Infinity, b[i]?.t ?? Infinity);
    if (!app.sel && t < Infinity) app.cursor = { si: app.cursor.si, t };
    refresh(); reveal(app.cursor.t); hint();
  });
  on('load', () => { if (!kb.on) return; kb.ps = null; before = null; kb.oct = homeOctave(); refresh(); hint(); });
  on('play', () => { if (!kb.on) return; kb.ps = null; if (app.trial) relayout(); draw(); hint(); });
  on('stop', () => { draw(); hint(); });
  geraet.onChange(draw);
  geraet.init(device);
  addEventListener('blur', releaseAll);
  new ResizeObserver(() => document.body.style.setProperty('--klavier', $('klavier').offsetHeight + 'px')).observe($('klavier')); // Meldungen erscheinen darüber
  // Nach einem Klick in die Seitenleiste gehört die Tastatur wieder der Klaviatur
  let down = null, panel = false; // schon beim Drücken merken: Die Seitenleiste baut sich beim Klick neu auf
  const home = () => { if (kb.on && $('popover').hidden && !document.querySelector('dialog[open]')) $('pult').focus({ preventScroll: true }); };
  document.addEventListener('pointerdown', e => { down = e.target; panel = !!down.closest?.('.links button:not(.block), .hinweis button'); }, true);
  document.addEventListener('click', e => { if (e.detail && panel) home(); });
  document.addEventListener('change', e => { const x = e.target; if (down && x.matches?.('select, [type=checkbox], [type=range]') && (x.contains(down) || [...(x.labels || [])].some(l => l.contains(down)))) home(); });
  document.addEventListener('keydown', e => { if (kb.on && e.key === 'Enter' && e.target.matches?.('.tafel input, .kopf input')) home(); });
}
