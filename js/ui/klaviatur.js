// Klaviatur: Solange sie an ist, spielen die Buchstaben Töne, dazu gibt es Tasten zum Anklicken und den
// Anschluss für ein MIDI-Keyboard. Mehr schaltet der Knopf nicht um: Was Pfeile, Enter und alle übrigen
// Tasten mit dem gespielten Ton und der gesetzten Note machen, steht in eingabe.js und gilt auch ohne sie.

import { app, emit, on, openPanel, relayout, savePrefs, setMode } from './app.js';
import { $, clamp, closePopover, h, narrow, svgIcon, wink, words } from './dom.js';
import * as S from '../model/score.js';
import { midi, pitchName } from '../music/pitch.js';
import { parseChord } from '../music/chords.js';
import { CLEFS, instrument } from '../music/instruments.js';
import { klang, pressKey, spieler } from './klangwerk.js';
import { explain, idle, reveal } from './blatt.js';
import { enterDoes, go, hint, next, own, refresh, rhythm, setTones, sideways, staff, upDown } from './eingabe.js';
import * as geraet from './midigeraet.js';
import { lang, t as tr } from '../sprache.js';

// Welche Taste (e.code, also ihre Lage) wie viele Halbtöne über dem tiefsten C klingt
const KEYS = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon', 'Quote'];
const [LOWER, HIGHER] = ['KeyZ', 'KeyX']; // Oktave
// Was auf den Tasten steht: hat der Browser es verraten, gilt das, sonst die übliche Tastatur der Sprache
const PRINT = { de: { KeyY: 'Z', KeyZ: 'Y', Semicolon: 'Ö', Quote: 'Ä' }, en: { Semicolon: ';', Quote: "'" } }, seen = {};
export const caption = code => seen[code] || PRINT[lang()][code] || code.slice(3);
function learn(code, char) { // eine andere Belegung, zum Beispiel eine deutsche Tastatur bei englischer Oberfläche
  if (!/^\S$/u.test(char || '') || (!KEYS.includes(code) && code !== LOWER && code !== HIGHER) || caption(code) === char.toUpperCase()) return false;
  seen[code] = char.toUpperCase();
  if (seen.KeyY === 'Z' || seen.KeyZ === 'Y') Object.assign(seen, { ...PRINT.de, ...seen }); // Z und Y vertauscht: dann stehen dort auch Ö und Ä
  return true;
}
const BLACK = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6, 13: 8, 15: 9 }; // so viele weiße Tasten liegen links davon
/** Aufschriften für die Übersicht: weiße und schwarze Tasten, Oktave tiefer und höher */
export const layout = () => ({ white: KEYS.filter((_, i) => !BLACK[i]).map(caption), black: KEYS.filter((_, i) => BLACK[i]).map(caption), octave: [LOWER, HIGHER].map(caption) });
const codeOf = e => e.code || [...KEYS, LOWER, HIGHER].find(c => caption(c) === e.key.toUpperCase()); // manche Bildschirmtastaturen melden keine Lage
const octaveOf = e => ({ [LOWER]: -1, [HIGHER]: 1 })[codeOf(e)] || 0;
const ICON = { left: 'M19 12H6M11.5 6l-6 6 6 6', right: 'M5 12h13M12.5 6l6 6-6 6', up: 'M12 19V6M6 11.500l6-6 6 6', down: 'M12 5v13M6 12.500l6 6 6-6' };

const touch = matchMedia('(pointer: coarse)').matches;
const kb = app.kb, held = new Map(); // gedrückte Tasten: Kennung → { m, voice }
let lifting = 0, stacked = false, line = 0, parts = {};
const knocks = () => rhythm() || (app.prefs.klopfen && app.score.page.view === 'rhythmus');

// ---------------------------------------------------------------- An und aus

/** Schaltet die Töne auf den Buchstaben zu oder ab. Marke und Markierung bleiben, wie sie sind. */
export function toggle(want = !kb.on) {
  if (want === kb.on) return;
  Object.assign(kb, { on: want, ps: null });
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
  if (app.trial) relayout();
  emit('tool'); emit('marke');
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
    const id2 = app.sel.ids[0], p = S.spellAt(app.score, S.findEvent(app.score, id2).ev.t, m);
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

function octave(dir) {
  const o = clamp(kb.oct + dir, 0, 7);
  if (o === kb.oct) return;
  kb.oct = o;
  for (const k of held.values()) k.m += 12 * dir;
  if (kb.ps && !app.sel && !spieler.on) upDown(dir, 'oktave'); else { draw(); hint(); }
}

// ---------------------------------------------------------------- Tasten

/** Merkt sich, was auf der gedrückten Taste steht. */
export function notice(e) { if (!e.shiftKey && learn(e.code, e.key)) { label(); if (kb.on) hint(); } }
/** Gehört die Taste zur Klaviatur? */
export const mine = e => KEYS.includes(codeOf(e)) || !!octaveOf(e);
/** Spielt den Ton der Taste oder wechselt die Oktave. true = war eine Taste der Klaviatur */
export function keydown(e) {
  if (!mine(e)) return false;
  const code = codeOf(e), semi = KEYS.indexOf(code);
  if (!e.repeat) { if (semi >= 0) press(code, 12 * (kb.oct + 1) + semi, e.shiftKey); else octave(octaveOf(e)); }
  return true;
}
export function keyup(e) {
  if (e.key === 'Meta' || e.key === 'Control') return releaseAll(); // danach kommen manche Loslass-Meldungen nicht an
  release(codeOf(e));
}

/** Ohne Klaviatur sind die Buchstaben stumm. Sagt, warum, und zeigt auf den Knopf. */
export function mute() {
  if (app.mode === 'text') return explain(['Zum Schreiben', 'eine Note anklicken oder Enter drücken.']);
  wink($('klaviatur'));
  explain(['Buchstaben spielen Töne, sobald die Klaviatur an ist.', 'M schaltet sie ein.']);
}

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
  arrow(dir) { if (kb.on) sideways(dir); },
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
    left: lever(null, () => sideways(-1), 'left'), right: lever(null, () => sideways(1), 'right'),
    down: lever(null, () => upDown(-1), 'down'), up: lever(null, () => upDown(1), 'up'),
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
  const does = enterDoes();
  parts.enter.firstChild.textContent = words(does || 'Setzen');
  parts.enter.disabled = !does;
}

/** Fußzeile, wenn die Klaviatur auf einen Ton wartet */
function invite() {
  const { white, black } = layout();
  return touch ? 'Taste antippen, mehrere zugleich ergeben einen Akkord.' : tr('Ton spielen: {von} bis {bis}, schwarze Tasten {schwarze}. Pfeil links/rechts wechselt die Position.', { von: white[0], bis: white.at(-1), schwarze: black.join(' ') });
}

export function init() {
  build();
  kb.invite = invite;
  on('sprache', () => { releaseAll(); build(); draw(); });
  navigator.keyboard?.getLayoutMap?.().then(map => { if ([...KEYS, LOWER, HIGHER].map(c => learn(c, map.get(c))).some(Boolean)) label(); }).catch(() => {}); // nur Chrome und Edge
  $('klaviatur').addEventListener('click', () => toggle());
  $('klavier').addEventListener('mousedown', e => e.preventDefault()); // Tastaturfokus bleibt auf dem Blatt
  on('marke', () => { if (app.cursor.si !== line) { line = app.cursor.si; if (!kb.ps) kb.oct = homeOctave(); } draw(); }); // andere Notenzeile: Oktave passend zum Schlüssel
  for (const e of ['mode', 'select', 'play', 'stop']) on(e, draw);
  on('load', () => { kb.oct = homeOctave(); draw(); });
  on('tonfehlt', () => {
    wink(kb.on ? parts.tasten : $('klaviatur'));
    explain(kb.on ? ['Erst einen Ton spielen,', 'dann setzt Enter ihn an diese Stelle.'] : ['Hier fehlt ein Ton:', 'auf die Zeile klicken oder mit M die Klaviatur einschalten und spielen.']);
  });
  geraet.onChange(draw);
  geraet.init(device);
  addEventListener('blur', releaseAll);
  new ResizeObserver(() => document.body.style.setProperty('--klavier', $('klavier').offsetHeight + 'px')).observe($('klavier')); // Meldungen erscheinen darüber
}
