// Kopfzeile: Abspielen, Tempo, Klang, Rückgängig, Datei.

import { app, edit, emit, on, savePrefs, step } from './app.js';
import { $, clamp, glyphIcon, h, popover, svgIcon, words } from './dom.js';
import { halt, klang, spieler, start, toggle } from './klangwerk.js';
import { fileMenu, print } from './ablage.js';

const MET = { 1: 'metNoteWhole', 2: 'metNoteHalfUp', 4: 'metNoteQuarterUp', 8: 'metNote8thUp', 16: 'metNote16thUp' };
function draw() {
  const t = app.score.tempo, i = $('tempo-kopf');
  $('tempo-note').innerHTML = glyphIcon(MET[t.base], 5.4) + (t.dots ? '<b>.</b>' : '') + ' =';
  if (document.activeElement !== i) i.value = Math.round(t.bpm);
  $('undo').disabled = !app.undo.length; $('redo').disabled = !app.redo.length;
}
function playing(on) {
  const b = $('play');
  b.innerHTML = on ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="1.500"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.200v17.600L21.500 12z"/></svg>';
  b.setAttribute('aria-label', words(on ? 'Anhalten' : 'Abspielen'));
}
const what = () => document.querySelectorAll('[data-was]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.was === app.prefs.was)));

function soundMenu(anchor) {
  const p = app.prefs, again = () => { savePrefs(); what(); if (spieler.on) { halt(); start(); } };
  const seg = (label, key, list) => h('div', { class: 'reihe' }, h('span', { class: 'name' }, label), h('div', { class: 'wahl', role: 'radiogroup', 'aria-label': label }, list.map(([v, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(p[key] === v), onclick: e => { p[key] = v; e.target.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b === e.target))); again(); } }, t))));
  const vol = (label, key) => h('div', { class: 'reihe' }, h('label', { for: 'laut-' + key }, label), h('input', { id: 'laut-' + key, type: 'range', min: 0, max: 1.5, step: 0.05, value: p.laut[key], oninput: e => { p.laut[key] = +e.target.value; klang.setVolume(key, p.laut[key]); }, onchange: savePrefs }));
  const tick = (label, key) => h('label', { class: 'haken' }, h('input', { type: 'checkbox', checked: p[key], onchange: e => { p[key] = e.target.checked; if (key === 'vorspielen') savePrefs(); else again(); } }), h('span', {}, label));
  popover([h('h3', {}, 'Klang'),
    seg('Hören', 'was', [['alles', 'Alles'], ['melodie', 'Melodie'], ['akkorde', 'Akkorde']]),
    seg('Begleitung', 'klang', [['guitar', 'Gitarre'], ['piano', 'Klavier']]),
    seg('Spielart', 'begleitung', [['halten', 'Halten'], ['schlagen', 'Schlagen'], ['zupfen', 'Zupfen']]),
    vol('Melodie', 'melodie'), vol('Akkorde', 'akkorde'),
    tick('In Schleife spielen', 'schleife'), tick('Metronom', 'klick'), tick('Einen Takt vorzählen', 'vorzaehler'), tick('Töne beim Setzen anspielen', 'vorspielen')], anchor);
}

export function init() {
  playing(false); what();
  $('play').addEventListener('click', () => toggle());
  on('play', () => playing(true)); on('stop', () => playing(false)); on('sprache', () => playing(spieler.on));
  on('score', draw);
  document.querySelectorAll('[data-was]').forEach(b => b.addEventListener('click', () => { app.prefs.was = b.dataset.was; savePrefs(); what(); if (spieler.on) { halt(); start(); } }));
  $('tempo-kopf').addEventListener('change', e => { const v = clamp(Math.round(+e.target.value) || app.score.tempo.bpm, 20, 320); e.target.value = v; if (v !== app.score.tempo.bpm) edit(s => { s.tempo.bpm = v; }); });
  $('tempo-kopf').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('klang').addEventListener('click', e => soundMenu(e.currentTarget));
  $('undo').innerHTML = svgIcon('M8 5L4 9l4 4M4.500 9H14a5.500 5.500 0 0 1 0 11H9'); $('redo').innerHTML = svgIcon('M16 5l4 4-4 4M19.500 9H10a5.500 5.500 0 0 0 0 11h5');
  $('undo').addEventListener('click', () => step(true)); $('redo').addEventListener('click', () => step(false));
  $('drucken').addEventListener('click', print);
  $('datei').addEventListener('click', e => fileMenu(e.currentTarget));
}
export { emit };
