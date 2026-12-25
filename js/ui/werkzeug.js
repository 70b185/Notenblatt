// Werkzeugleiste: zeigt je Modus die passenden Werkzeuge.

import { app, edit, emit, on, savePrefs, setMode } from './app.js';
import { $, glyphIcon, h, penIcon, svgIcon, words } from './dom.js';
import { cap } from '../sprache.js';
import * as S from '../model/score.js';
import { valueName, valueTicks, WHOLE } from '../music/time.js';
import { midi } from '../music/pitch.js';
import { hearChord, hearEvent, hearMidi } from './klangwerk.js';
import { nudge, remove, typeRest } from './blatt.js';
import { alterTone, rest, setLength } from './klaviatur.js';
import { active, insert, removeVerse, verseButtons } from './liedtext.js';
import { applyToSelection, DYNS, resetSign, SIGNS, tie } from './zeichen.js';
import { JUMPS } from './taktzeichen.js';

const VALUES = [[1, 'metNoteWhole'], [2, 'metNoteHalfUp'], [4, 'metNoteQuarterUp'], [8, 'metNote8thUp'], [16, 'metNote16thUp'], [32, 'metNote32ndUp']];
const btn = (label, icon, fn, { on = null, off = false, word = null, key = '' } = {}) => h('button', { type: 'button', class: 'wz' + (word ? ' wort' : ''), title: words(label) + (key ? ` (${words(key)})` : ''), 'aria-label': word ? null : label, 'aria-pressed': on === null ? null : String(on), disabled: off, onclick: fn, html: icon || null }, word);
const gap = () => h('span', { class: 'strich', role: 'separator' });
const G = (n, s) => glyphIcon(n, s);
const ARROW = { up: 'M12 19V6M6 11.5l6-6 6 6', down: 'M12 5v13M6 12.5l6 6 6-6', bin: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 10.5v5.5M13.500 10.5v5.5', ear: 'M5 10v4h3l5 4V6l-5 4zM16.500 9.500a4 4 0 0 1 0 5M19 7a8 8 0 0 1 0 10' };
const line = d => svgIcon(d).replace('<svg', '<svg width="21" height="21" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"');

/** Notenwert der Auswahl oder des Werkzeugs */
function current() {
  const f = app.sel && S.findEvent(app.score, app.sel.ids[0]);
  if (!f) return { ...app.tool, ev: null };
  const g = S.tupletAt(f.staff, f.ev.t), d = g ? (f.ev.d * g.n) / g.m : f.ev.d;
  for (const [b] of [...VALUES, [64]]) for (const dots of [0, 1, 2]) if ((WHOLE / b) * (2 - 1 / 2 ** dots) === d) return { base: b, dots, ev: f.ev };
  return { base: 0, dots: 0, ev: f.ev };
}
export function setValue(base, dots) {
  if (setLength(valueTicks(base, dots))) { Object.assign(app.tool, { base, dots }); return emit('tool'); }
  if (app.sel) { edit(s => { for (const id of app.sel.ids) S.setValue(s, id, { base, dots }, { insert: app.tool.insert }); }); hearEvent(app.sel.ids[0]); }
  Object.assign(app.tool, { base, dots });
  emit('tool');
}
export function setAlter(a) {
  if (app.kb.on && !app.sel) return alterTone(a);
  if (app.sel) { edit(s => { for (const id of app.sel.ids) S.setAlter(s, id, app.sel.ids.length === 1 ? app.sel.k : null, a); }); hearEvent(app.sel.ids[0], app.sel.k); return; }
  app.tool.alter = app.tool.alter === a ? null : a;
  emit('tool');
}
export function toggleDot() { const c = current(); setValue(c.base || app.tool.base, c.dots ? 0 : 1); }
export function toggleTool(k) { app.tool[k] = !app.tool[k]; if (k === 'insert' || k === 'hints') savePrefs(); emit('tool'); }
export function listen() {
  if (app.kb.ps && !app.sel) return hearMidi(app.kb.ps.map(midi), app.cursor.si);
  if (app.sel) return hearEvent(app.sel.ids[0], app.sel.k);
  if (app.chord) { const c = app.score.chords.find(x => x.id === app.chord); return hearChord(c.c, c.grip); }
  if (app.last) hearEvent(app.last);
}

function notes() {
  const c = current(), t = app.tool, some = app.sel || app.last, tone = app.sel || (!app.kb.on && app.last), pg = app.score.page, rhythm = pg.view === 'rhythmus', setPage = o => edit(s => { Object.assign(s.page, o); });
  const alters = new Set(app.sel ? app.sel.ids.flatMap(id => { const p = S.findEvent(app.score, id).ev.p; return (app.sel.k === null ? p : [p[app.sel.k]]).map(x => x.a); }) : [t.alter]);
  return [
    ...VALUES.map(([b, g], i) => btn(cap(valueName({ base: b, dots: 0 })), G(g, b === 1 ? 7 : 6.2), () => setValue(b, app.sel ? 0 : t.dots), { on: c.base === b && !t.rest, key: String(i + 1) })),
    btn('Punktiert', penIcon(p => { p.glyph('noteheadBlack', 0, 0); p.glyph('augmentationDot', 1.6, 0, 1.25); }, [-0.2, -0.8, 2.6, 1.6], 8), toggleDot, { on: c.dots > 0, key: '.' }),
    btn('Triole: drei Noten in der Zeit von zwei', penIcon(p => { p.glyph('tuplet3', 0.1, 0.75, 1); p.line(-1.3, 0, -0.35, 0, 0.16); p.line(1.55, 0, 2.5, 0, 0.16); p.line(-1.3, 0, -1.3, 0.8, 0.16); p.line(2.5, 0, 2.5, 0.8, 0.16); }, [-1.5, -1, 4.2, 2], 7), () => toggleTool('trip'), { on: t.trip, key: 'T' }),
    gap(),
    ...(rhythm ? [
      ...[['koepfe', 'Runde Notenköpfe', 'noteheadBlack'], ['striche', 'Schrägstriche statt Notenköpfe', 'noteheadSlashHorizontalEnds']].map(([v, l, g]) => btn(l, G(g, 11), () => setPage({ heads: v }), { on: pg.heads === v })),
      btn('Zählzeiten unter die Noten schreiben', '', () => setPage({ count: !pg.count }), { on: pg.count, word: 'Zählzeiten' }),
      btn('Beim Abspielen klopfen statt Töne spielen', '', () => { app.prefs.klopfen = !app.prefs.klopfen; savePrefs(); emit('tool'); }, { on: app.prefs.klopfen, word: 'Klopfen' }),
    ] : [
      ...[[-1, 'Be', 'accidentalFlat', '-'], [0, 'Auflösungszeichen', 'accidentalNatural', 'N'], [1, 'Kreuz', 'accidentalSharp', '+']].map(([a, n, g, k]) => btn(n, G(g, 8), () => setAlter(a), { on: a === 0 && !app.sel ? t.alter === 0 : alters.has(a) && (a !== 0 || t.alter === 0), key: k })),
      btn('Doppel-Be', G('accidentalDoubleFlat', 7), () => setAlter(-2), { on: alters.has(-2) }), btn('Doppelkreuz', G('accidentalDoubleSharp', 8), () => setAlter(2), { on: alters.has(2) }),
    ]),
    gap(),
    btn(app.kb.on ? 'Pause an dieser Stelle' : 'Pause: der nächste Klick setzt eine Pause', G('restQuarter', 7), () => (app.kb.on ? rest() : toggleTool('rest')), { on: t.rest, key: '0' }),
    btn('Haltebogen zum selben Ton', penIcon(p => { p.glyph('noteheadBlack', 0, 0); p.glyph('noteheadBlack', 3, 0); p.path(['M', 0.7, 0.8, 'C', 1.6, 1.9, 2.6, 1.9, 3.500, 0.8, 'C', 2.6, 1.6, 1.6, 1.6, 0.7, 0.8, 'Z']); }, [-0.1, -0.7, 4.5, 2.5], 6.2), () => tie(app.sel?.ids || [app.last], app.sel?.k ?? null), { off: !some, key: 'L' }),
    gap(),
    btn('Einschieben: neue Noten schieben die folgenden weiter, statt sie zu ersetzen', '', () => toggleTool('insert'), { on: t.insert, word: 'Einschieben' }),
    gap(),
    ...(rhythm ? [] : [btn('Ton höher', line(ARROW.up), () => nudge(1), { off: !tone, key: 'Pfeil auf' }), btn('Ton tiefer', line(ARROW.down), () => nudge(-1), { off: !tone, key: 'Pfeil ab' })]),
    btn('Anhören', line(ARROW.ear), listen, { off: !some && !app.chord && !app.kb.ps }), btn('Löschen', line(ARROW.bin), remove, { off: !some && !app.chord, key: 'Entf' }),
  ];
}

function chords() {
  const pg = app.score.page, setPage = o => edit(s => { Object.assign(s.page, o); });
  return [
    btn('Akkordsymbole zeigen', '', () => setPage({ symbols: !pg.symbols }), { on: pg.symbols, word: 'Akkordsymbole' }), gap(),
    h('span', { class: 'leise' }, 'Griffe'),
    h('div', { class: 'wahl', role: 'radiogroup', 'aria-label': 'Gitarren-Griffbilder' }, [['ueber', 'über den Noten'], ['anfang', 'am Anfang'], ['aus', 'aus']].map(([v, l]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(pg.grips === v), onclick: () => setPage({ grips: v }) }, l))),
    btn('Fingersatz unter den Griffbildern', '', () => setPage({ fingers: !pg.fingers }), { on: pg.fingers, word: 'Fingersatz', off: pg.grips === 'aus' }), gap(),
    btn('Beim Notensetzen zeigen, welche Zeilen zum Akkord gehören', '', () => toggleTool('hints'), { on: app.tool.hints, word: 'Akkordtöne zeigen' }), gap(),
    btn('Akkord anhören', line(ARROW.ear), listen, { off: !app.chord }), btn('Akkord löschen', line(ARROW.bin), remove, { off: !app.chord, key: 'Entf' }),
  ];
}

function signs() {
  const t = app.tool, ev = app.sel && S.findEvent(app.score, app.sel.ids[0])?.ev;
  const pick = s => () => { resetSign(); if (!applyToSelection(s)) { t.sign = s; emit('tool'); } };
  const isOn = s => (ev ? ev.art?.includes(s) || ev.dyn === s : t.sign === s);
  const arc = (p, both) => { p.glyph('noteheadBlack', 0, 0); p.glyph(both ? 'noteheadBlack' : 'noteheadBlack', 3, both ? 0 : -1); };
  return [
    ...SIGNS.map(([id, name, g]) => btn(name, G(g, id === 'staccato' ? 16 : 9), pick(id), { on: !!isOn(id) })), gap(),
    btn('Bindebogen (legato): erste und letzte Note anklicken', penIcon(p => { arc(p, false); p.path(['M', 0.5, -0.9, 'C', 1.2, -2.6, 2.4, -3, 3.4, -2, 'C', 2.4, -2.7, 1.3, -2.3, 0.5, -0.9, 'Z']); }, [-0.1, -2.9, 4.5, 3.6], 6), pick('bogen'), { on: !ev && t.sign === 'bogen' }),
    btn('Haltebogen zum selben Ton', penIcon(p => { arc(p, true); p.path(['M', 0.7, 0.8, 'C', 1.6, 1.9, 2.6, 1.9, 3.500, 0.8, 'C', 2.6, 1.6, 1.6, 1.6, 0.7, 0.8, 'Z']); }, [-0.1, -0.7, 4.5, 2.5], 6.2), pick('halte'), { on: !ev && t.sign === 'halte', key: 'L' }), gap(),
    ...DYNS.map(([id, g]) => btn(id, G(g, 7.5), pick(id), { on: !!isOn(id) })),
  ];
}

function lyrics() {
  return [
    h('span', { class: 'leise' }, 'Strophe'), verseButtons(), gap(),
    btn('Silbe trennen und zur nächsten Note (Bindestrich)', '', () => insert('-'), { word: 'Trennen -' }),
    btn('Silbe eine Note länger halten (Unterstrich)', '', () => insert('_'), { word: 'Halten _' }),
    btn('Wort fertig, zur nächsten Note (Leertaste)', '', () => insert(' '), { word: 'Weiter' }), gap(),
    btn('Diese Strophe löschen', line(ARROW.bin), removeVerse),
  ];
}

const bar = d => { // Taktstrich-Symbole
  const v = (p, x, w) => p.rect(x, -2, w, 4), dots = (p, x) => { p.glyph('repeatDot', x, -0.5); p.glyph('repeatDot', x, 0.5); };
  return penIcon(p => { if (d === 'start') { v(p, 0, 0.5); v(p, 0.9, 0.16); dots(p, 1.45); } if (d === 'end') { dots(p, 0); v(p, 0.75, 0.16); v(p, 1.3, 0.5); } if (d === 'double') { v(p, 0.5, 0.16); v(p, 1.1, 0.16); } }, [-0.1, -2.1, 2.1, 4.2], 6);
};
const volta = n => penIcon(p => { p.line(0, 0, 4, 0, 0.17); p.line(0.08, 0, 0.08, 2.3, 0.17); p.text(n + '.', 0.8, 2, { font: 'serif', size: 2.4 }); }, [-0.1, -0.2, 4.2, 2.8], 7);

function bars() {
  const t = app.tool, pick = id => () => { t.bar = id; emit('tool'); };
  const b = (id, name, icon, word) => btn(name, icon, pick(id), { on: t.bar === id, word });
  return [
    b('start', 'Wiederholung Anfang', bar('start')), b('end', 'Wiederholung Ende', bar('end')),
    h('select', { class: 'kurz', id: 'wz-mal', 'aria-label': 'Wie oft insgesamt gespielt wird', title: 'Wie oft insgesamt gespielt wird', onchange: e => { t.times = +e.target.value; t.bar = 'end'; emit('tool'); } }, [2, 3, 4, 5].map(n => h('option', { value: n, selected: t.times === n }, n + '×'))),
    b('v1', 'Klammer 1', volta(1)), b('v2', 'Klammer 2', volta(2)), b('v3', 'Klammer 3', volta(3)), b('double', 'Doppelstrich', bar('double')), gap(),
    b('segno', 'Segno', G('segno', 7.5)), b('coda', 'Coda (Ziel)', G('coda', 6)), b('tocoda', 'Absprung zur Coda', '', 'zur Coda'), b('fine', 'Fine', '', 'Fine'),
    h('select', { id: 'wz-sprung', class: t.bar === 'jump' ? 'an' : null, 'aria-label': 'Sprung zurück', style: 'width:112px', onchange: e => { if (e.target.value) { t.jump = e.target.value; t.bar = 'jump'; } else t.bar = 'start'; emit('tool'); } }, h('option', { value: '', selected: t.bar !== 'jump' }, 'Sprung …'), JUMPS.map(([v, l]) => h('option', { value: v, selected: t.bar === 'jump' && t.jump === v }, l))), gap(),
    b('time', 'Taktart ab hier ändern', '', 'Taktart'), b('key', 'Tonart ab hier ändern', '', 'Tonart'), b('tempo', 'Tempo ab hier ändern', '', 'Tempo'), gap(),
    b('insert', 'Leeren Takt davor einfügen', '', 'Einfügen'), b('duplicate', 'Takt verdoppeln', '', 'Verdoppeln'), b('delete', 'Takt löschen', '', 'Löschen'), b('brk', 'Neue Zeile nach diesem Takt', '', 'Umbruch'),
  ];
}

function draw() {
  const box = $('werkzeug'), id = document.activeElement?.id, x = box.scrollLeft, act = box.contains(document.activeElement) ? [...box.querySelectorAll('button,select')].indexOf(document.activeElement) : -1;
  box.replaceChildren(...{ noten: notes, akkorde: chords, text: lyrics, zeichen: signs, takte: bars }[app.mode]().filter(Boolean));
  box.scrollLeft = x;
  if (act >= 0) (id ? $(id) : box.querySelectorAll('button,select')[act])?.focus({ preventScroll: true });
  document.querySelectorAll('[data-modus]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.modus === app.mode)));
}
export function init() {
  document.querySelectorAll('[data-modus]').forEach(b => b.addEventListener('click', () => { resetSign(); setMode(b.dataset.modus); }));
  for (const e of ['mode', 'tool', 'select', 'score']) on(e, draw);
}
export { active, typeRest };
