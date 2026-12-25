// Tasten: die einzige Stelle, die entscheidet, welche Taste was auslöst.
//
//   Buchstaben     spielen Töne, solange die Klaviatur an ist, sonst sind sie stumm.
//   Alles andere   tut immer dasselbe, in jedem Reiter, mit und ohne Klaviatur. Es gilt der markierten
//                  Note oder, wenn nichts markiert ist, der Marke (siehe eingabe.js). Dazu gehört die untere
//                  Reihe ab C, auf der kein Ton liegt: C Bindebogen, V Haltebogen, B Be, N Auflösung, M Klaviatur.
//
// Auf einer deutschen Tastatur geht alles ohne Umschalt. Was dort nur mit Umschalt zu haben ist (_ = ?), bekommt keine
// Aufgabe oder geht auch ohne.
//
// Ändert sich hier etwas, gehört es auch in die Übersicht unten und in die Tabelle der beiden READMEs.

import { app, on, step } from './app.js';
import { $, closePopover, h, isMac, showDialog } from './dom.js';
import { bind, cancel, copy, cut, go, paste, remove, rest, selectAll, sideways, sign, slur, upDown, walk } from './eingabe.js';
import * as klaviatur from './klaviatur.js';
import { setValue, toggleDot, toggleTool } from './werkzeug.js';
import { halt, spieler, toggle as playOrStop } from './klangwerk.js';
import { pickFile, print, saveProject } from './ablage.js';
import { start as startText } from './liedtext.js';

const VALUES = [1, 2, 4, 8, 16, 32]; // Notenwerte auf den Ziffern 1 bis 6
const ALTER = { '#': 1, '+': 1, '=': 1, b: -1, '-': -1, n: 0 }; // = ist auf englischen Tastaturen das + ohne Umschalt

function down(e) {
  if (e.defaultPrevented || e.isComposing || !e.key || !app.score) return;
  const el = e.target, k = e.key.toLowerCase(), big = e.shiftKey, done = fn => { e.preventDefault(); fn(); }, once = fn => done(() => { if (!e.repeat) fn(); });
  const field = el.closest?.('input:not([type=checkbox]):not([type=range]):not([type=radio]), textarea, select'), inBox = el.closest?.('.popover, dialog');
  const side = { arrowleft: -1, arrowright: 1 }[k], high = { arrowup: 1, arrowdown: -1 }[k];

  if (e.ctrlKey || e.metaKey) {
    if (k === 's') return done(saveProject);
    if (k === 'p') return done(print);
    if (k === 'o') return done(pickFile);
    if (field) return;
    if (k === 'z') return done(() => step(!big));
    if (k === 'y') return done(() => step(false));
    if (side || high) e.preventDefault(); // ⌘ und Pfeil links hieße sonst: eine Seite zurück
    if (inBox || spieler.on) return;
    if (side) return walk(side, big);
    if (high) return upDown(high, 'stufe');
    if (k === 'a') return done(selectAll);
    if (k === 'v') return app.mode === 'text' ? startText() : done(paste); // im Reiter Text landet der Inhalt im Silbenfeld, das jetzt offen ist
    if ((k === 'c' || k === 'x') && !getSelection()?.toString()) return done(k === 'c' ? copy : cut);
    return;
  }
  if (field || inBox || e.altKey || ((side || high) && el.matches?.('[type=range]'))) return;

  // Buchstaben: Töne oder nichts
  klaviatur.notice(e);
  if (app.kb.on && klaviatur.mine(e)) return done(() => klaviatur.keydown(e));
  if (k === 'm') return once(() => klaviatur.toggle());
  if (k === '?' || k === 'ß' || k === '/') return once(overview); // die Taste mit dem Fragezeichen, auch ohne Umschalt
  if (klaviatur.mine(e) || (/^\p{L}$/u.test(k) && !'cvbn'.includes(k))) return app.kb.on ? undefined : once(klaviatur.mute);

  // Alles andere: mit und ohne Klaviatur dasselbe
  if (k === ' ') return el.closest('button, input, [role=button]') ? undefined : done(() => playOrStop());
  if (k === 'escape') return done(!$('popover').hidden ? closePopover : spieler.on ? halt : cancel);
  if (spieler.on) return;
  if (side) return done(() => sideways(side, big));
  if (high) return done(() => upDown(high, big ? 'oktave' : 'halbton'));
  if (k === 'enter') return el.closest('button, a, summary, input') ? undefined : once(go);
  if (k === 'delete' || k === 'backspace') return done(remove);
  if (/^[1-6]$/.test(k)) return done(() => setValue(VALUES[k - 1], app.sel ? 0 : app.tool.dots));
  if (k === '0') return once(rest);
  if (k === '.' || e.code === 'NumpadDecimal') return once(toggleDot);
  if (k === ',') return once(() => toggleTool('trip'));
  if (k in ALTER) return once(() => sign(ALTER[k]));
  if (k === 'c') return once(slur);
  if (k === 'v') return once(bind);
}

// ---------------------------------------------------------------- Übersicht

/** Alle Tasten auf einen Blick (Taste ?) */
export function overview() {
  const shift = isMac ? '⇧' : 'Umschalt', ctrl = isMac ? '⌘' : 'Strg', { white, black, octave } = klaviatur.layout();
  const caps = keys => keys.map(k => (k === '–' ? '– ' : h('kbd', {}, k)));
  // Tasten, ohne Markierung, mit Markierung
  const rows = [
    [['←', '→'], 'eine Rasterstelle zurück, weiter', 'kürzer, länger'],
    [[shift, '←', '→'], 'einen Takt zurück, weiter', 'um einen Schlag kürzer, länger'],
    [['↑', '↓'], 'Notenzeile darüber, darunter', 'Halbton höher, tiefer'],
    [[shift, '↑', '↓'], '', 'Oktave höher, tiefer'],
    [[ctrl, '↑', '↓'], '', 'Ton der Tonart höher, tiefer'],
    [['Enter'], 'Ton setzen oder Note hier öffnen', 'weiter, ans Ende der Note'],
    [['Entf'], 'Note hier oder davor löschen', 'löschen'],
    [['0'], 'Pause setzen', 'Pause dahinter setzen'],
  ];
  // immer gleich
  const more = [
    [['1', '–', '6'], 'Notenwert'], [[ctrl, '←', '→'], 'Note davor, danach markieren'],
    [['.', ','], 'punktiert, Triole'], [[ctrl, 'A'], 'alle markieren'],
    [['#', 'B', 'N'], 'Kreuz, Be, Auflösungszeichen'], [[ctrl, 'C', 'X', 'V'], 'kopieren, ausschneiden, einfügen'],
    [['C'], 'Bindebogen beginnen, beenden'], [[ctrl, 'Z'], 'rückgängig'],
    [['V'], 'Haltebogen zur nächsten Note'], [[ctrl, 'S', 'O', 'P'], 'sichern, öffnen, drucken'],
    [['M'], 'Klaviatur an, aus'], [['Leertaste'], 'abspielen, anhalten'],
    [['Esc'], 'abbrechen, abwählen'], [['?'], 'diese Übersicht'],
  ];
  const head = (...cells) => h('tr', {}, cells.map(([text, colspan]) => h('th', { colspan }, text)));
  const letters = [[white, 'weiße Tasten'], [black, 'schwarze Tasten'], [octave, 'Oktave tiefer, höher'], [[shift, white[0]], 'Ton zum Akkord dazu']];
  showDialog('Tasten', h('div', { class: 'uebersicht' },
    h('p', {}, 'Buchstaben spielen Töne, solange die Klaviatur an ist. Alles andere geht immer gleich, auch C, V, B, N und M, denn darauf liegt kein Ton. Es wirkt auf das, was auf dem Blatt blau ist: die Eingabemarke oder die markierte Note.'),
    h('table', {},
      h('tbody', {}, head(['Buchstaben', 3]), letters.map(([keys, does]) => h('tr', {}, h('td', { colspan: 2 }, caps(keys)), h('td', {}, does)))),
      h('tbody', {}, head(['Alles andere'], ['nichts markiert'], ['Note markiert']), rows.map(([keys, free, marked]) => h('tr', {}, h('td', {}, caps(keys)), h('td', {}, free), h('td', {}, marked))))),
    h('dl', {}, more.map(([keys, does]) => h('div', {}, h('dt', {}, caps(keys)), h('dd', {}, does)))),
    h('p', {}, 'In den Reitern Akkorde, Text, Zeichen und Takte setzt Enter an der Marke, was dort sonst ein Klick setzt. Entf löscht es.')));
}

export function init() {
  document.addEventListener('keydown', down);
  document.addEventListener('keyup', klaviatur.keyup);
  $('hilfe').addEventListener('click', overview);
  on('tasten', overview); // aus dem Menü „Datei“
  // Nach einem Klick in die Seitenleiste und nach Enter in einem ihrer Textfelder gehört die Tastatur wieder dem Blatt
  let last = null, panel = false; // schon beim Drücken merken: Die Seitenleiste baut sich beim Klick neu auf
  const home = () => { if ($('popover').hidden && !document.querySelector('dialog[open]')) $('pult').focus({ preventScroll: true }); };
  document.addEventListener('pointerdown', e => { last = e.target; panel = !!last.closest?.('.links button:not(.block), .hinweis button'); }, true);
  document.addEventListener('click', e => { if (e.detail && panel) home(); });
  document.addEventListener('change', e => { const x = e.target; if (last && x.matches?.('select, [type=checkbox], [type=range]') && (x.contains(last) || [...(x.labels || [])].some(l => l.contains(last)))) home(); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented && e.target.matches?.('.tafel input, .kopf input')) home(); });
}
