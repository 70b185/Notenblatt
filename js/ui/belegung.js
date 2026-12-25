// Was auf den Tasten dieses Computers steht: deutsche oder englische Tastatur.
//
// Töne hängen an der Lage einer Taste (e.code) und liegen deshalb überall gleich. Alles andere hängt an dem Zeichen,
// das die Taste schreibt. Beides geht immer, auf jeder Tastatur. Hier steht nur, welche Aufschrift der Editor nennt:
// die, für die man kein Umschalt braucht. Deutsch liegt das Kreuz auf #, englisch auf = neben dem Be auf -.

import { app, emit, on, savePrefs } from './app.js';
import { lang } from '../sprache.js';

const PRINT = {
  de: { KeyY: 'Z', KeyZ: 'Y', Semicolon: 'Ö', Quote: 'Ä', Minus: 'ß', Slash: '-' },
  en: { KeyY: 'Y', KeyZ: 'Z', Semicolon: ';', Quote: "'", Minus: '-', Slash: '/', Equal: '=' },
};
let board = 'de', sure = false, seen = {}; // seen: Tasten, die etwas anderes schreiben als auf beiden üblich

export const keyboard = () => board;
export const caption = code => seen[code] || PRINT[board][code] || code.replace(/^Key/, '');
/** Taste für Kreuz (1), Be (-1) und Auflösungszeichen (0) */
export const signKey = a => (a === 0 ? 'N' : caption('Equal') === '=' ? (a > 0 ? '=' : '-') : a > 0 ? '#' : 'B');

/** Solange nichts bekannt ist: deutsch, sobald etwas dafür spricht. */
export const guess = (languages, surface) => (surface === 'de' || [...(languages || [])].some(l => /^de\b/i.test(l)) ? 'de' : 'en');
/** Nimmt eine Tastatur an, bis ein Tastendruck etwas anderes zeigt. */
export function assume(b) { board = b === 'en' ? 'en' : 'de'; sure = false; seen = {}; }
/** Merkt sich, was eine Taste ohne Umschalt geschrieben hat. true: Die Aufschriften haben sich geändert. */
export function learn(code, char) {
  const c = char === 'ß' ? char : (char || '').toUpperCase(), yz = code === 'KeyY' || code === 'KeyZ'; // Y und Z sind der sichere Unterschied
  if (!/^\S$/u.test(c) || !(/^Key[A-Z]$/.test(code) || code in PRINT.de || code in PRINT.en)) return false;
  const was = board + JSON.stringify(seen), only = ['de', 'en'].filter(b => PRINT[b][code] === c);
  if (only.length === 1 && (yz || !sure)) { if (only[0] !== board) { board = only[0]; seen = {}; } sure ||= yz; }
  delete seen[code];
  if (caption(code) !== c) seen[code] = c;
  return was !== board + JSON.stringify(seen);
}

// ---------------------------------------------------------------- im Browser

const changed = () => { app.prefs.tastatur = board; savePrefs(); emit('tastatur'); };
/** Jeder Tastendruck verrät etwas über die Tastatur. */
export function notice(e) { if (!e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && learn(e.code, e.key)) changed(); }
/** In der Übersicht umgeschaltet */
export function choose(b) { assume(b); changed(); }

export function init() {
  const start = () => assume(app.prefs.tastatur || guess(navigator.languages || [navigator.language], lang()));
  start();
  on('sprache', () => { if (!app.prefs.tastatur) { start(); emit('tastatur'); } });
  navigator.keyboard?.getLayoutMap?.().then(map => { if ([...map].map(([code, char]) => learn(code, char)).some(Boolean)) changed(); }).catch(() => {}); // nur Chrome und Edge
}
