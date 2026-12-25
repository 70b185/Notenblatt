// Start: alles verbinden, letztes Stück laden, Ansicht.

import { glyphDefs } from './engrave/svg.js';
import { STYLES } from './engrave/stile.js';
import { app, edit, emit, load, loadPrefs, on, openPanel, relayout, restore, runCheck, saveNow, savePrefs } from './ui/app.js';
import { $, clamp, closePopover, h, narrow } from './ui/dom.js';
import * as blatt from './ui/blatt.js';
import * as werkzeug from './ui/werkzeug.js';
import * as tafel from './ui/tafel.js';
import * as kopf from './ui/kopf.js';
import * as ablage from './ui/ablage.js';
import * as vorlagen from './ui/vorlagen.js';
import * as klangwerk from './ui/klangwerk.js';
import * as klaviatur from './ui/klaviatur.js';
import * as eingabe from './ui/eingabe.js';
import * as tasten from './ui/tasten.js';
import * as liedtext from './ui/liedtext.js';
import * as sprachwahl from './ui/sprachwahl.js';
import * as belegung from './ui/belegung.js';
import * as hilfe from './ui/hilfe.js';
import { EXAMPLES } from './model/beispiele.js';
import { fromFile, toFile } from './io/datei.js';

document.querySelector('#zeichen-vorrat defs').innerHTML = Object.keys(STYLES).map(s => glyphDefs(s)).join('');
loadPrefs();
sprachwahl.init(); belegung.init(); // zuerst: Die übrigen Teile beschriften sich gleich in der richtigen Sprache und für diese Tastatur
blatt.init(); eingabe.init(); werkzeug.init(); tafel.init(); kopf.init(); ablage.init(); klangwerk.init(); klaviatur.init(); liedtext.init(); tasten.init(); hilfe.init();

document.documentElement.classList.remove('wartet');

// ---- Begrüßung beim ersten Besuch
const hint = $('hinweis'), hideHint = () => { hint.hidden = true; };
function welcome() {
  hint.replaceChildren(h('span', {}, 'Zum Ausprobieren liegt „Greensleeves“ auf dem Pult.'),
    h('button', { type: 'button', class: 'link', onclick: () => { hideHint(); ablage.blank(); } }, 'Leeres Blatt beginnen'),
    h('button', { type: 'button', class: 'link', onclick: () => { hideHint(); vorlagen.take('blues'); openPanel('folge'); } }, 'Mit einer Akkordfolge beginnen'),
    h('button', { type: 'button', class: 'link', onclick: () => hilfe.open('anleitung') }, 'Kurzanleitung'),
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
