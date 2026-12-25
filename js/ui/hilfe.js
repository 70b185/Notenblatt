// Hilfe: Kurzanleitung mit kleinen Notenbildern und die Übersicht aller Tasten, zwei Reiter in einem Fenster.
// Wörter in [eckigen Klammern] sind im Text Knöpfe, die an die gemeinte Stelle führen (Reihenfolge wie in „nach“).

import { app, on, openPanel, savePrefs, setMode } from './app.js';
import { $, h, isMac, showDialog, wink, words } from './dom.js';
import { choose, keyboard, signKey } from './belegung.js';
import * as klaviatur from './klaviatur.js';
import { layout } from '../engrave/layout.js';
import { pageBody, itemsSVG } from '../engrave/svg.js';
import { Pen, inStyle } from '../engrave/pen.js';
import { STYLES } from '../engrave/stile.js';
import { newScore, setMark } from '../model/score.js';
import { write, writeChords } from '../model/kurzschrift.js';
import { setVerse } from '../model/liedtext.js';
import { t } from '../sprache.js';

// ---------------------------------------------------------------- Kurzanleitung

const TOPICS = [
  { name: 'Neues Blatt', text: 'Unter [Datei] leer beginnen oder eine Vorlage öffnen. Links unter [Stück] stehen Titel, Tonart, Taktart, Tempo und Stil.', nach: ['datei', 'stueck'],
    bild: () => staff({ key: { f: 2, mode: 'dur' }, time: { num: 3, den: 4 } }, '4 F#4 A4 D5') },
  { name: 'Noten klicken', text: 'Oben den Notenwert wählen und auf die Zeile klicken. Pausen und neue Takte kommen von selbst.', nach: [],
    bild: () => staff({}, '4 G4 A4 8 B4 C5 4 D5', { blau: [4], maus: 4 }) },
  { name: 'Noten spielen', text: '[Klaviatur] einschalten und einen Ton spielen. Enter setzt ihn, die Pfeile ändern Länge und Höhe, Enter geht weiter.', nach: ['klaviatur'],
    bild: keys },
  { name: 'Ändern', text: 'Eine Note anklicken: Jetzt wirken Leiste und Pfeile auf sie. Entf löscht, Strg+Z nimmt den letzten Schritt zurück.', nach: [],
    bild: () => staff({}, '4 E4 G4 C5 B4', { blau: [2], pfeile: 2 }) },
  { name: 'Akkorde', text: 'Im Reiter [Akkorde] auf eine Zählzeit klicken und zum Beispiel Am7 tippen. Links unter [Akkordfolge] geht es auch umgekehrt: erst die Folge, dann die Melodie.', nach: ['akkorde', 'folge'],
    bild: () => staff({}, '2 E4 D4', { akkorde: 'Am7 D7' }) },
  { name: 'Liedtext', text: 'Im Reiter [Text] eine Note anklicken und tippen. Die Leertaste beendet ein Wort, der Bindestrich trennt Silben.', nach: ['text'],
    bild: () => staff({ time: { num: 6, den: 8 } }, '8. G4 16 A4 8 G4 4. E4', { text: 'Stil--le Nacht' }) },
  { name: 'Bögen, Dynamik, Wiederholung', text: 'In den Reitern [Zeichen] und [Takte] ein Zeichen wählen, dann die Note oder den Takt anklicken.', nach: ['zeichen', 'takte'],
    bild: () => staff({ time: { num: 2, den: 4 } }, '8 C5 A4 F4 A4', { bogen: [0, 2], dyn: 'mf', ende: true }) },
  { name: 'Anhören und prüfen', text: 'Der runde Knopf oder die Leertaste spielt ab. Die [Prüfung] meldet, was nicht aufgeht, und bietet Korrekturen an.', nach: ['pruefung'],
    bild: () => staff({}, '4 G4 C5 B4 D5', { blau: [0, 1], play: true }) },
  { name: 'Drucken und sichern', text: '[Drucken] gibt A4 aus, unter [Datei] gibt es auch PDF, MusicXML und MIDI. Das Stück bleibt in diesem Browser, „Sichern“ legt es zusätzlich als Datei ab.', nach: ['drucken', 'datei'],
    bild: sheets },
];

const W = 74, H = 20.5; // Ausschnitt in mm
const svg = (body, box = [0, 0, W, H]) => `<svg viewBox="${box.map(v => Math.round(v * 100) / 100).join(' ')}" aria-hidden="true">${body}</svg>`;
const drawn = (draw, style) => { const pen = new Pen(); inStyle(style, () => draw(pen)); return itemsSVG(pen.out, STYLES[style].id); };

/** Eine Zeile mit einem Takt, vom Notensatz des Editors gezeichnet */
function staff(over, notes, { blau = [], maus = null, pfeile = null, akkorde = '', text = '', bogen = null, dyn = null, ende = false, play = false } = {}) {
  const style = app.score.page.style, room = play ? 13 : 0, w = akkorde ? W * 1.45 : W, h2 = (H * w) / W, s = newScore({ bars: 1, tempo: { bpm: 90, base: 4, dots: 0, text: '', show: false }, ...over });
  Object.assign(s.page, { style, margin: (210 - w + room) / 2 + 2, grips: akkorde ? 'ueber' : 'aus', staff: 7, numbers: 'aus' }); // mit Griffbildern etwas kleiner gezeigt
  write(s, 0, notes);
  const ev = s.staves[0].events;
  if (akkorde) writeChords(s, akkorde);
  if (text) setVerse(s.staves[0], 0, t(text));
  if (bogen) s.staves[0].slurs.push({ a: ev[bogen[0]].id, b: ev[bogen[1]].id });
  if (dyn) ev[0].dyn = dyn;
  if (ende) setMark(s, 0, { end: 2 });
  const L = layout(s), y = L.systems[0], top = y.y + y.top * y.sp, tall = (y.bottom - y.top) * y.sp, x0 = s.page.margin - 2 - room, y0 = top + tall / 2 - h2 / 2;
  let body = pageBody(L.pages[0], style);
  for (const i of blau) body = body.replaceAll(`data-e="${ev[i].id}"`, `data-e="${ev[i].id}" style="color:var(--blau)"`);
  const at = i => { const it = L.parts[0][0].items.filter(x => x.kind === 'note')[i]; return [y.x + (it.x + it.hw / 2) * y.sp, y.staves[0] + it.yHi * y.sp]; };
  if (maus !== null) { const [x, my] = at(maus); body += `<path transform="translate(${x + 0.5} ${my + 0.6}) scale(.27)" d="M0 0v14.500l3.300-3.200 2.300 5.400 2.900-1.200-2.300-5.300h4.600z" fill="#000" stroke="#fff" stroke-width="1.300"/>`; }
  if (pfeile !== null) { const [x, my] = at(pfeile); body += `<path transform="translate(${x} ${my})" d="M-1.200-2.700 0-4l1.200 1.300M-1.200 2.700 0 4l1.200-1.300M-3.200-1.200-4.500 0l1.300 1.200M3.200-1.200 4.500 0 3.200 1.200" fill="none" stroke="var(--blau)" stroke-width=".55" stroke-linecap="round" stroke-linejoin="round"/>`; }
  if (play) body += `<g transform="translate(${x0 + 8} ${y0 + H / 2})"><circle r="5.200" fill="#000"/><path d="M-1.500-2.500v5l4.200-2.500z" fill="var(--gelb)"/></g>`;
  return svg(body, [x0, y0, w, h2]);
}
/** Die Tasten, wie sie auf dieser Tastatur heißen */
function keys() {
  const { white, black } = klaviatur.layout(), w = W / 11, after = [1, 2, 4, 5, 6, 8, 9], label = (x, y, s, c) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Fira Sans NB" font-weight="500" font-size="3.300" fill="${c}">${s}</text>`;
  return svg(white.map((s, i) => `<rect x="${i * w}" y="-1" width="${w}" height="${H + 2}" fill="${i === 4 ? 'var(--gelb)' : 'none'}" stroke="#000" stroke-width=".300"/>` + label((i + 0.5) * w, H - 2.6, s, '#000')).join('')
    + black.map((s, i) => `<rect x="${after[i] * w - 1.95}" y="-1" width="3.900" height="13" rx=".500" fill="#000"/>` + label(after[i] * w, 9.6, s, '#fff')).join(''));
}
/** Drei Blätter: gedruckt, als PDF, als Datei */
function sheets() {
  const style = app.score.page.style, lines = drawn(p => { for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) p.line(1.6, 4.2 + i * 4 + k * 0.5, 11.4, 4.2 + i * 4 + k * 0.5, 0.12); p.rect(4, 1.700, 5, 0.6); }, style);
  return svg([[16, 'A4'], [37, 'PDF'], [58, 'MIDI']].map(([x, s], i) => `<g transform="translate(${x - 6.5} 2)"><path d="M0 0h13v19H0z" fill="var(--papier)" stroke="#000" stroke-width=".300"/>${lines}<rect x="1.500" y="8.600" width="10" height="5" fill="${i ? 'var(--papier)' : 'var(--gelb)'}" stroke="#000" stroke-width=".300"/><text x="6.500" y="12.200" text-anchor="middle" font-family="Fira Sans NB" font-weight="600" font-size="3.100" fill="#000">${s}</text></g>`).join(''));
}

/** Schließt die Hilfe und zeigt auf die Stelle, von der die Rede war. */
function lead(to) {
  $('dialog').close();
  const tab = document.querySelector(`[data-tafel=${to}]`), mode = document.querySelector(`[data-modus=${to}]`);
  if (mode) { setMode(to); return wink(mode, true); } // „Text“ heißt auch eine Tafel, gemeint ist der Reiter über dem Blatt
  if (tab) { openPanel(to); return wink(tab, true); }
  if (to === 'klaviatur') { klaviatur.toggle(true); return wink($('klavier'), true); }
  wink(to === 'drucken' && $('drucken').offsetParent ? $('drucken') : $('datei'), true);
}
function guide() {
  return h('div', { class: 'anleitung' }, h('div', { class: 'themen' }, TOPICS.map(({ name, text, nach, bild }) => h('section', {}, h('div', { class: 'bild', html: bild() }), h('h3', {}, name),
    h('p', {}, words(text).split(/\[(.+?)\]/).map((part, i) => (i % 2 ? h('button', { type: 'button', class: 'link', onclick: () => lead(nach[(i - 1) / 2]) }, part) : part)))))));
}

// ---------------------------------------------------------------- Tasten

/** Alle Tasten auf einen Blick, mit den Aufschriften der angeschlossenen Tastatur */
function overview() {
  const shift = isMac ? '⇧' : 'Umschalt', ctrl = isMac ? '⌘' : 'Strg', leap = isMac ? '⌥' : 'Strg', { white, black, octave } = klaviatur.layout();
  const caps = keys => keys.map(k => (k === '–' ? '– ' : h('kbd', {}, k)));
  // Tasten, ohne Markierung, mit Markierung
  const rows = [
    [['←', '→'], 'eine Rasterstelle zurück, weiter', 'kürzer, länger'],
    [[shift, '←', '→'], 'einen Takt zurück, weiter', 'um einen Schlag kürzer, länger'],
    [['↑', '↓'], 'Notenzeile darüber, darunter', 'Halbton höher, tiefer'],
    [[shift, '↑', '↓'], '', 'Oktave höher, tiefer'],
    [[leap, '↑', '↓'], '', 'Ton der Tonart höher, tiefer'],
    [['Enter'], 'Ton setzen oder Note hier öffnen', 'weiter, ans Ende der Note'],
    [['Entf'], 'Note hier oder davor löschen', 'löschen'],
    [['0'], 'Pause setzen', 'Pause dahinter setzen'],
  ];
  // immer gleich
  const more = [
    [['1', '–', '6'], 'Notenwert'], [[leap, '←', '→'], 'Note davor, danach markieren'],
    [['.', ','], 'punktiert, Triole'], [[ctrl, 'A'], 'alle markieren'],
    [[1, -1, 0].map(signKey), 'Kreuz, Be, Auflösungszeichen'], [[ctrl, 'C', 'X', 'V'], 'kopieren, ausschneiden, einfügen'],
    [['C'], 'Bindebogen beginnen, beenden'], [[ctrl, 'Z'], 'rückgängig'],
    [['V'], 'Haltebogen zur nächsten Note'], [[ctrl, 'S', 'O', 'P'], 'sichern, öffnen, drucken'],
    [['M'], 'Klaviatur an, aus'], [['Leertaste'], 'abspielen, anhalten'],
    [['Esc'], 'abbrechen, abwählen'], [['?'], 'diese Hilfe'],
  ];
  const head = (...cells) => h('tr', {}, cells.map(([text, colspan]) => h('th', { colspan }, text)));
  const letters = [[white, 'weiße Tasten'], [black, 'schwarze Tasten'], [octave, 'Oktave tiefer, höher'], [[shift, white[0]], 'Ton zum Akkord dazu']];
  const boards = h('span', { class: 'wahl', role: 'radiogroup', 'aria-label': 'Tastatur' }, [['de', 'deutsch'], ['en', 'englisch']].map(([b, name]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(b === keyboard()), onclick: () => choose(b) }, name)));
  return h('div', { class: 'uebersicht' },
    h('p', {}, 'Buchstaben spielen Töne, solange die Klaviatur an ist. Alles andere geht immer gleich, auch die untere Reihe ab C, denn darauf liegt kein Ton. Es wirkt auf das, was auf dem Blatt blau ist: die Eingabemarke oder die markierte Note.'),
    h('table', {},
      h('tbody', {}, h('tr', {}, h('th', { colspan: 2 }, 'Buchstaben'), h('th', { class: 'tastatur' }, h('span', {}, 'Tastatur'), boards)), letters.map(([keys, does]) => h('tr', {}, h('td', { colspan: 2 }, caps(keys)), h('td', {}, does)))),
      h('tbody', {}, head(['Alles andere'], ['nichts markiert'], ['Note markiert']), rows.map(([keys, free, marked]) => h('tr', {}, h('td', {}, caps(keys)), h('td', {}, free), h('td', {}, marked))))),
    h('dl', {}, more.map(([keys, does]) => h('div', {}, h('dt', {}, caps(keys)), h('dd', {}, does)))),
    h('p', {}, 'In den Reitern Akkorde, Text, Zeichen und Takte setzt Enter an der Marke, was dort sonst ein Klick setzt. Entf löscht es.'));
}

// ---------------------------------------------------------------- Fenster

const TABS = [['anleitung', 'Kurzanleitung', guide], ['tasten', 'Tasten', overview]];
const isOpen = () => $('dialog').open && !!$('dialog').querySelector('.hilfe-reiter');
/** Öffnet die Hilfe oder wechselt den Reiter; ohne Angabe kommt der zuletzt gelesene. */
export function open(tab = app.prefs.hilfe) {
  const [, , build] = TABS.find(x => x[0] === tab);
  if (app.prefs.hilfe !== tab) { app.prefs.hilfe = tab; savePrefs(); }
  const go = (e, i) => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step && TABS[i + step]) { e.preventDefault(); open(TABS[i + step][0]); $('dialog').querySelector('[aria-selected=true]').focus(); } };
  showDialog('Hilfe', build(), h('div', { class: 'wahl hilfe-reiter', role: 'tablist', 'aria-label': 'Hilfe' }, TABS.map(([id, name], i) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === tab), tabindex: id === tab ? 0 : -1, onclick: () => open(id), onkeydown: e => go(e, i) }, name))));
}
export function init() {
  $('hilfe').addEventListener('click', () => open());
  on('hilfe', open);
  on('tastatur', () => { if (isOpen()) open(); });
}
