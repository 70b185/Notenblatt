// Start: alles verbinden, letztes Stück laden, Tastatur.

import { glyphDefs } from './engrave/svg.js';
import { STYLES } from './engrave/stile.js';
import { app, edit, emit, load, loadPrefs, on, openPanel, relayout, restore, runCheck, saveNow, savePrefs, select, step } from './ui/app.js';
import { $, clamp, closePopover, h, narrow } from './ui/dom.js';
import * as blatt from './ui/blatt.js';
import * as werkzeug from './ui/werkzeug.js';
import * as tafel from './ui/tafel.js';
import * as kopf from './ui/kopf.js';
import * as ablage from './ui/ablage.js';
import * as klangwerk from './ui/klangwerk.js';
import * as klaviatur from './ui/klaviatur.js';
import * as liedtext from './ui/liedtext.js';
import * as sprachwahl from './ui/sprachwahl.js';
import { isEN } from './sprache.js';
import { applyToSelection, tie } from './ui/zeichen.js';
import { EXAMPLES } from './model/beispiele.js';
import { fromFile, toFile } from './io/datei.js';

document.querySelector('#zeichen-vorrat defs').innerHTML = Object.keys(STYLES).map(s => glyphDefs(s)).join('');
loadPrefs();
sprachwahl.init(); // zuerst: Die übrigen Teile beschriften sich gleich in der richtigen Sprache
blatt.init(); werkzeug.init(); tafel.init(); kopf.init(); ablage.init(); klangwerk.init(); klaviatur.init(); liedtext.init();

document.documentElement.classList.remove('wartet');

// ---- Begrüßung beim ersten Besuch
const hint = $('hinweis'), hideHint = () => { hint.hidden = true; };
function welcome() {
  hint.replaceChildren(h('span', {}, 'Zum Ausprobieren liegt „Greensleeves“ auf dem Pult.'),
    h('button', { type: 'button', class: 'link', onclick: () => { hideHint(); ablage.blank(); } }, 'Leeres Blatt beginnen'),
    h('button', { type: 'button', class: 'link', onclick: () => { hideHint(); ablage.example('blues'); openPanel('folge'); } }, 'Mit einer Akkordfolge beginnen'),
    h('button', { type: 'button', class: 'link', onclick: hideHint }, 'Ausblenden'));
  hint.hidden = false;
}
on('load', hideHint);

on('sprache', () => { // die übrigen Teile haben sich schon neu beschriftet
  closePopover(); $('meldung').hidden = true;
  if (!hint.hidden) welcome();
  relayout(); runCheck();
  emit('tool'); emit('panel'); blatt.idle();
});

on('score', () => $('ansicht').setAttribute('aria-pressed', String(app.score.page.view === 'rhythmus')));

function start(kept) {
  let old = null;
  try { old = kept?.stueck ? fromFile(kept.stueck) : null; } catch { /* dann eben aus dem Browserspeicher */ }
  old ||= restore();
  app.open = !narrow();
  load(old || EXAMPLES[0].make());
  emit('mode'); emit('panel');
  runCheck();
  if (!old) welcome();
  document.fonts?.ready.then(() => blatt.idle());
}
// Als claude.ai-Seite: Kommt eine neue Fassung, während jemand schreibt, geht das Stück nicht verloren
const hot = globalThis.claude?.hot;
hot?.snapshot?.(() => (app.score ? { stueck: toFile(app.score) } : {}));
if (hot?.ready) hot.ready(start); else start(hot?.data);

// ---- Ansicht
const zoom = f => { app.prefs.zoom = clamp((blatt.sheetWidth() / (210 * 96 / 25.4)) * f, 0.4, 3.5); savePrefs(); emit('panel'); };
on('zoom', zoom);
$('kleiner').addEventListener('click', () => zoom(1 / 1.15)); $('groesser').addEventListener('click', () => zoom(1.15));
$('zoom').addEventListener('click', () => { app.prefs.zoom = 0; savePrefs(); emit('panel'); });
$('ansicht').addEventListener('click', () => edit(s => { s.page.view = s.page.view === 'rhythmus' ? 'noten' : 'rhythmus'; }));
addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
// Knöpfe nehmen dem Blatt beim Klicken nicht den Tastaturfokus weg
for (const s of ['.werkzeug', '.modi', '.kopf', '.fuss']) document.querySelector(s).addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });

// ---- Tastatur
const STEP = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, h: 6, b: 6 }; // deutsch: H ist der Stammton, B der Halbton darunter; englisch: B, kein H
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.isComposing || !app.score) return;
  const el = e.target, field = el.closest?.('input:not([type=checkbox]):not([type=range]):not([type=radio]), textarea, select'), inBox = el.closest?.('.popover, dialog'), k = e.key.toLowerCase();
  const done = fn => { e.preventDefault(); fn(); };
  if (e.ctrlKey || e.metaKey) {
    if (k === 's') return done(ablage.saveProject);
    if (k === 'p') return done(ablage.print);
    if (k === 'o') return done(ablage.pickFile);
    if (field) return;
    if (k === 'z') return done(() => step(!e.shiftKey));
    if (k === 'y') return done(() => step(false));
    if (inBox || app.mode !== 'noten') return;
    if (k === 'c' && !getSelection()?.toString()) return done(blatt.copy);
    if (k === 'v') return done(blatt.paste);
    if (k === 'a') return done(() => { select(app.score.staves[app.cursor.si].events.filter(x => x.p.length).map(x => x.id)); blatt.idle(); });
    if (k === 'arrowup' || k === 'arrowdown') return done(() => blatt.nudge(k === 'arrowup' ? 1 : -1, 'oktave'));
    return;
  }
  if (field || inBox || e.altKey) return;
  if (k.startsWith('arrow') && el.matches?.('[type=range]')) return;
  if (app.kb.on && klaviatur.keydown(e)) return;
  if (k === 'm') return done(() => klaviatur.toggle());
  if (k === ' ') { if (el.closest('button, input, [role=button]')) return; return done(() => klangwerk.toggle()); }
  if (k === 'escape') { closePopover(); if (klangwerk.spieler.on) return klangwerk.halt(); app.tool.rest = false; app.tool.alter = null; app.tool.trip = false; select(null); emit('tool'); return blatt.idle(); }
  if (k === 'delete' || k === 'backspace') return done(blatt.remove);
  if (app.mode === 'text' && k === 'enter' && !el.closest('button, a, summary')) return done(liedtext.start);
  if (app.mode !== 'noten' || klangwerk.spieler.on) return;
  if (k === 'arrowup' || k === 'arrowdown') return done(() => blatt.nudge(k === 'arrowup' ? 1 : -1, e.shiftKey ? 'halbton' : 'stufe'));
  if (k === 'arrowleft' || k === 'arrowright') return done(() => blatt.walk(k === 'arrowright' ? 1 : -1, e.shiftKey));
  if (k === 'enter' && !el.closest('button, a, summary')) return done(blatt.typeBeat);
  if (k in STEP && !(isEN() && k === 'h')) return done(() => blatt.typeNote(STEP[k], { stack: e.shiftKey, alter: isEN() ? null : k === 'b' ? -1 : k === 'h' ? 0 : null }));
  if (/^[1-6]$/.test(k)) return done(() => werkzeug.setValue([1, 2, 4, 8, 16, 32][k - 1], app.sel ? 0 : app.tool.dots));
  if (k === '0') return done(blatt.typeRest);
  if (k === '.' || k === ',') return done(werkzeug.toggleDot);
  if (k === 't') return done(() => werkzeug.toggleTool('trip'));
  if (k === '+' || k === '#') return done(() => werkzeug.setAlter(1));
  if (k === '-') return done(() => werkzeug.setAlter(-1));
  if (k === 'n') return done(() => werkzeug.setAlter(0));
  if (k === 'l' && (app.sel || app.last)) return done(() => tie(app.sel?.ids || [app.last], app.sel?.k ?? null));
  if (k === 's' && app.sel?.ids.length > 1) return done(() => applyToSelection('bogen'));
});
document.addEventListener('keyup', klaviatur.keyup);
