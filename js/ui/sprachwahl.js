// Umschalter Deutsch/Englisch und die festen Beschriftungen aus index.html.

import { app, emit, load, savePrefs } from './app.js';
import { $, words } from './dom.js';
import { lang, preferred, setLang } from '../sprache.js';
import { templates } from '../model/beispiele.js';
import { fromFile, toFile } from '../io/datei.js';

const fixed = []; // [setzen(Text), deutscher Text]
function collect() {
  const mine = e => !e.closest('.sprache, script');
  for (const a of ['title', 'aria-label']) for (const e of document.body.querySelectorAll(`[${a}]`)) if (mine(e)) fixed.push([s => e.setAttribute(a, s), e.getAttribute(a)]);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, text = n.data.trim();
    if (/\p{L}/u.test(text) && mine(n.parentElement)) { const [a, b] = n.data.split(text); fixed.push([s => { n.data = a + s + b; }, text]); }
  }
}
function write() {
  document.documentElement.lang = lang();
  for (const [set, text] of fixed) set(words(text));
  for (const b of document.querySelectorAll('[data-sprache]')) b.setAttribute('aria-checked', String(b.dataset.sprache === lang()));
}

const content = s => { const { page, n, ...rest } = JSON.parse(toFile(fromFile(toFile(s)))); return JSON.stringify(rest); }; // ohne Aussehen und Zähler
/** Schaltet um. Liegt eine unveränderte Vorlage auf dem Pult, kommt sie in der neuen Sprache wieder. */
function choose(l) {
  if (l === lang()) return;
  const now = content(app.score), template = templates().find(x => x.title() === app.score.title && content(x.make()) === now);
  setLang(l);
  app.prefs.sprache = l;
  savePrefs();
  write();
  if (template) {
    const s = template.make(), greeting = $('hinweis').hidden;
    s.page = structuredClone(app.score.page);
    load(s, { keepUndo: app.undo.length > 0 });
    $('hinweis').hidden = greeting; // Öffnen blendet ihn aus, hier soll er bleiben
  }
  emit('sprache');
}

export function init() {
  setLang(app.prefs.sprache || preferred(navigator.languages || [navigator.language]));
  collect(); write();
  for (const b of document.querySelectorAll('[data-sprache]')) b.addEventListener('click', () => choose(b.dataset.sprache));
}
