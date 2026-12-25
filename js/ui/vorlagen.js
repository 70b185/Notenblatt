// Vorlagen öffnen: die Beispielstücke aus dem Datei-Menü und das Fenster mit den Weihnachtsliedern.

import { app, load } from './app.js';
import { $, h, say, showDialog } from './dom.js';
import { CAROLS, templates } from '../model/beispiele.js';
import { lang, t } from '../sprache.js';

/** Legt ein neues Stück aufs Pult, im Stil des bisherigen. Strg+Z holt das vorige zurück. */
export function lay(score, text) {
  score.page.style = app.score.page.style;
  load(score, { keepUndo: true });
  $('pult').focus({ preventScroll: true }); // damit die Leertaste gleich spielt
  say(text);
}
export function take(id) {
  const s = templates().find(x => x.id === id).make();
  lay(s, t('„{name}“ geöffnet. Strg+Z holt das vorige Stück zurück.', { name: s.title }));
}

const GROUPS = [['de', 'Auf Deutsch'], ['int', 'International']];
/** Alle Weihnachtslieder zum Aussuchen, je Gruppe nach dem Alphabet */
export function carols() {
  const entry = x => h('li', {}, h('button', { type: 'button', onclick: () => { $('dialog').close(); take(x.id); } }, h('span', {}, x.title()), h('small', {}, x.from())));
  showDialog('Weihnachtslieder', [
    h('p', {}, 'Mit Strophen und Akkorden. Melodien und Texte sind gemeinfrei.', ' ', h('a', { href: 'https://github.com/70b185/Notenblatt/blob/main/lizenzen/lieder.md', target: '_blank', rel: 'noopener' }, 'Woher sie stammen')),
    h('div', { class: 'lieder' }, GROUPS.map(([group, name]) => h('section', {}, h('h3', {}, name),
      h('ul', {}, CAROLS.filter(x => x.group() === group).sort((a, b) => a.title().localeCompare(b.title(), lang())).map(entry)))))]);
}
