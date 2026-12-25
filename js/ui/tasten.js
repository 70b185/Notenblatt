// Tasten: die einzige Stelle, die entscheidet, welche Taste was auslöst.
//
//   Buchstaben     spielen Töne, solange die Klaviatur an ist, sonst sind sie stumm.
//   Alles andere   tut immer dasselbe, in jedem Reiter, mit und ohne Klaviatur. Es gilt der markierten
//                  Note oder, wenn nichts markiert ist, der Marke (siehe eingabe.js). Dazu gehört die untere
//                  Reihe ab C, auf der kein Ton liegt: C Bindebogen, V Haltebogen, B Be, N Auflösung, M Klaviatur.
//
// Auf deutschen und auf englischen Tastaturen geht alles ohne Umschalt. Was eine von beiden nur mit Umschalt schreibt
// (# = ?), hat dort eine zweite Taste. Welche der Editor nennt, steht in belegung.js.
//
// Ändert sich hier etwas, gehört es auch in die Übersicht (hilfe.js) und in die Tabelle der beiden READMEs.

import { app, emit, step } from './app.js';
import { $, closePopover, isMac } from './dom.js';
import { notice } from './belegung.js';
import { bind, cancel, copy, cut, go, paste, remove, rest, selectAll, sideways, sign, slur, upDown, walk } from './eingabe.js';
import * as klaviatur from './klaviatur.js';
import { setValue, toggleDot, toggleTool } from './werkzeug.js';
import { halt, spieler, toggle as playOrStop } from './klangwerk.js';
import { pickFile, print, saveProject } from './ablage.js';
import { start as startText } from './liedtext.js';

const VALUES = [1, 2, 4, 8, 16, 32]; // Notenwerte auf den Ziffern 1 bis 6
const ALTER = { '#': 1, '=': 1, '+': 1, b: -1, '-': -1, n: 0 }; // Kreuz und Be: deutsch # und B, englisch = und -
/**
 * Strg und Pfeil springt von Note zu Note oder einen Ton der Tonart weiter. Auf dem Mac ist es die Wahltaste ⌥, denn
 * ⌘ und Pfeil blättert dort im Browser vor und zurück (unter Windows ist das Alt und Pfeil).
 */
const leaps = e => (isMac ? e.altKey && !e.metaKey && !e.ctrlKey : e.ctrlKey && !e.altKey);

function down(e) {
  if (e.defaultPrevented || e.isComposing || !e.key || !app.score) return;
  notice(e);
  const el = e.target, k = e.key.toLowerCase(), big = e.shiftKey, done = fn => { e.preventDefault(); fn(); }, once = fn => done(() => { if (!e.repeat) fn(); });
  const field = el.closest?.('input:not([type=checkbox]):not([type=range]):not([type=radio]), textarea, select'), inBox = el.closest?.('.popover, dialog');
  const side = { arrowleft: -1, arrowright: 1 }[k], high = { arrowup: 1, arrowdown: -1 }[k];

  if ((side || high) && (e.ctrlKey || e.metaKey || e.altKey)) {
    if (!leaps(e) || field || inBox || el.matches?.('[type=range]')) return; // gehört dem Browser, dem Textfeld oder dem Regler
    return done(() => { if (spieler.on) return; if (side) walk(side, big); else upDown(high, 'stufe'); });
  }
  if ((e.ctrlKey || e.metaKey) && k !== '#') { // # liegt auf manchen Tastaturen auf AltGr, Windows meldet das als Strg und Alt
    if (k === 's') return done(saveProject);
    if (k === 'p') return done(print);
    if (k === 'o') return done(pickFile);
    if (field) return;
    if (k === 'z') return done(() => step(!big));
    if (k === 'y') return done(() => step(false));
    if (inBox || spieler.on) return;
    if (k === 'a') return done(selectAll);
    if (k === 'v') return app.mode === 'text' ? startText() : done(paste); // im Reiter Text landet der Inhalt im Silbenfeld, das jetzt offen ist
    if ((k === 'c' || k === 'x') && !getSelection()?.toString()) return done(k === 'c' ? copy : cut);
    return;
  }
  if (field || inBox || (e.altKey && k !== '#') || ((side || high) && el.matches?.('[type=range]'))) return;

  // Buchstaben: Töne oder nichts
  if (app.kb.on && klaviatur.mine(e)) return done(() => klaviatur.keydown(e));
  if (k === 'm') return once(() => klaviatur.toggle());
  if (k === '?' || k === 'ß' || k === '/') return once(() => emit('hilfe')); // die Taste mit dem Fragezeichen, auch ohne Umschalt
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

export function init() {
  document.addEventListener('keydown', down);
  document.addEventListener('keyup', klaviatur.keyup);
  // Nach einem Klick in die Seitenleiste und nach Enter in einem ihrer Textfelder gehört die Tastatur wieder dem Blatt
  let last = null, panel = false; // schon beim Drücken merken: Die Seitenleiste baut sich beim Klick neu auf
  const home = () => { if ($('popover').hidden && !document.querySelector('dialog[open]')) $('pult').focus({ preventScroll: true }); };
  document.addEventListener('pointerdown', e => { last = e.target; panel = !!last.closest?.('.links button:not(.block), .hinweis button'); }, true);
  document.addEventListener('click', e => { if (e.detail && panel) home(); });
  document.addEventListener('change', e => { const x = e.target; if (last && x.matches?.('select, [type=checkbox], [type=range]') && (x.contains(last) || [...(x.labels || [])].some(l => l.contains(last)))) home(); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented && e.target.matches?.('.tafel input, .kopf input')) home(); });
}
