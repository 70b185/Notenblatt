// Seitenleiste: Stück-Einstellungen, Akkordfolge, Liedtext, Prüfung.

import { app, edit, emit, on, openPanel, savePrefs, select, setMode } from './app.js';
import { $, h, narrow, say, words } from './dom.js';
import * as S from '../model/score.js';
import { CLEFS, INSTRUMENTS, instrument } from '../music/instruments.js';
import { asValue, meterOf, valueName, valueTicks } from '../music/time.js';
import { keyFields, row, tempoFields, timeFields } from './felder.js';
import { drawFolge } from './folge.js';
import { reveal } from './blatt.js';
import { klang } from './klangwerk.js';
import { styleChoice } from './stilwahl.js';
import { panel as liedtext } from './liedtext.js';
import { decimal, t, tn } from '../sprache.js';

let quiet = false, along = false;
/** Änderung aus einem Textfeld: Blatt neu setzen, Seitenleiste in Ruhe lassen. */
const calm = fn => { quiet = true; try { fn(); } finally { quiet = false; } };
const typed = (fn, merge) => calm(() => edit(fn, { merge }));
const opts = (list, now) => list.map(([v, name]) => h('option', { value: v, selected: String(v) === String(now) }, name));
const sel = (id, name, list, now, fn) => h('div', { class: 'reihe' }, h('label', { for: id }, name), h('select', { id, onchange: e => fn(e.target.value) }, opts(list, now)));
const check = (id, text, now, fn) => h('label', { class: 'haken', for: id }, h('input', { id, type: 'checkbox', checked: now, onchange: e => fn(e.target.checked) }), h('span', {}, text));

function stueck() {
  const s = app.score, pg = s.page, page = o => edit(x => { Object.assign(x.page, o); });
  const text = (id, name, key, ph = '') => h('div', { class: 'reihe' }, h('label', { for: id }, name), h('input', { id, type: 'text', value: s[key], placeholder: ph, maxlength: 200, oninput: e => { const v = e.target.value; typed(x => { x[key] = v; }, id); } }));
  const full = meterOf(s.time).len, picks = [[8, 0], [4, 0], [4, 1], [2, 0], [2, 1], [16, 0]].map(([b, d]) => [valueTicks(b, d), valueName({ base: b, dots: d })]).filter(([d]) => d < full).sort((a, b) => a[0] - b[0]);
  if (s.pickup && !picks.some(p => p[0] === s.pickup)) picks.push([s.pickup, asValue(s.pickup) ? valueName(asValue(s.pickup)) : 'eigene Länge']);
  const swing = o => edit(x => { Object.assign(x.swing, o); });
  const range = (id, name, min, max, st, now, label, fn) => { const out = h('output', { for: id }, label(now)); return h('div', { class: 'reihe' }, h('label', { for: id }, name), h('div', { class: 'doppelt', style: 'flex-wrap:nowrap' }, h('input', { id, type: 'range', min, max, step: st, value: now, oninput: e => { out.textContent = label(+e.target.value); }, onchange: e => fn(+e.target.value) }), out)); };
  return [
    h('h2', {}, 'Titel'),
    text('f-title', 'Titel', 'title', 'Name des Stücks'), text('f-subtitle', 'Untertitel', 'subtitle'), text('f-composer', 'Musik', 'composer', 'rechts oben'), text('f-lyricist', 'Text', 'lyricist', 'links oben'), text('f-copyright', 'Fußzeile', 'copyright', 'z. B. © 2026'),
    h('h2', {}, 'Stil'),
    styleChoice(pg.style, v => page({ style: v })),
    h('div', { class: 'reihe', style: 'margin-top:10px' }, h('span', { class: 'name' }, 'Ansicht'), h('div', { class: 'wahl', role: 'radiogroup', 'aria-label': 'Ansicht' }, [['noten', 'Noten'], ['rhythmus', 'Rhythmus']].map(([v, name]) => h('button', { type: 'button', role: 'radio', id: 'f-view-' + v, title: v === 'noten' ? 'Fünf Linien mit Tonhöhen' : 'Eine Linie, nur der Rhythmus', 'aria-checked': String(pg.view === v), onclick: () => page({ view: v }) }, name)))),
    pg.view === 'rhythmus' || s.staves.some(st => st.clef === 'rhythmus') ? sel('f-heads', 'Notenköpfe', [['koepfe', 'normal'], ['striche', 'Schrägstriche']], pg.heads, v => page({ heads: v })) : null,
    check('f-count', 'Zählzeiten unter den Noten', pg.count, v => page({ count: v })),
    h('h2', {}, 'Tempo'),
    tempoFields(s.tempo, v => edit(x => { x.tempo = v; }), { ids: true }),
    h('div', { class: 'reihe ganz' }, h('span', { class: 'name' }, 'Swing'), h('div', { class: 'wahl', role: 'radiogroup' }, [[50, 'gerade'], [58, 'leicht'], [66, 'Swing'], [74, 'hart']].map(([v, name]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(s.swing.amount === v), onclick: () => swing({ amount: v }) }, name)))),
    s.swing.amount > 50 ? range('f-swing', 'Stärke', 50, 75, 1, s.swing.amount, v => v + ' : ' + (100 - v), v => swing({ amount: v })) : null,
    s.swing.amount > 50 ? sel('f-swing-unit', 'Betrifft', [[8, 'Achtel'], [16, 'Sechzehntel']], s.swing.unit, v => swing({ unit: +v })) : null,
    h('h2', {}, 'Tonart'),
    keyFields(s.key, v => { const move = along && v.f !== app.score.key.f; edit(x => { if (move) { S.transposeTo(x, v.f); x.key.mode = v.mode; } else S.setKey(x, 0, v); }); }, { ids: true }),
    check('f-mit', 'Noten und Akkorde mitnehmen (transponieren)', along, v => { along = v; }),
    h('h2', {}, 'Takt'),
    timeFields(s.time, v => edit(x => S.setTime(x, 0, v)), { ids: true }),
    h('div', { style: 'height:8px' }),
    sel('f-pickup', 'Auftakt', [[0, 'keiner'], ...picks], s.pickup, v => edit(x => S.setPickup(x, +v))),
    h('h2', {}, 'Instrumente'),
    ...s.staves.map((st, i) => h('div', { class: 'system' },
      h('select', { id: 'f-inst-' + i, 'aria-label': t('Instrument, System {n}', { n: i + 1 }), onchange: e => edit(x => { const y = x.staves[i], was = instrument(y.inst).clef; y.inst = e.target.value; if (y.clef === was || y.inst === 'rhythmus' || was === 'rhythmus') y.clef = instrument(y.inst).clef; }) }, opts(INSTRUMENTS.map(n => [n.id, n.name]), st.inst)),
      h('select', { id: 'f-clef-' + i, 'aria-label': t('Schlüssel, System {n}', { n: i + 1 }), onchange: e => edit(x => { x.staves[i].clef = e.target.value; }) }, opts(Object.entries(CLEFS).filter(([k]) => (k === 'rhythmus') === (st.inst === 'rhythmus')).map(([k, c]) => [k, c.name]), st.clef)),
      s.staves.length > 1 ? h('button', { type: 'button', class: 'weg', 'aria-label': t('System {n} entfernen', { n: i + 1 }), title: 'System entfernen', onclick: () => { edit(x => { x.staves.splice(i, 1); }); say('System entfernt. Strg+Z holt es zurück.'); } }, '×') : null)),
    s.staves.length < 6 ? h('div', { class: 'knoepfe' },
      s.staves.length === 1 && ['klavier', 'orgel'].includes(s.staves[0].inst) ? h('button', { type: 'button', class: 'knopf', onclick: () => edit(x => { x.staves.push(S.newStaff(x, x.staves[0].inst, 'bass')); }) }, 'Linke Hand dazu') : null,
      h('button', { type: 'button', class: 'knopf', onclick: () => edit(x => { // zweites Klaviersystem: linke Hand; eine Rhythmuszeile bleibt unten
        const has = c => x.staves.some(s => s.inst === 'klavier' && s.clef === c), at = x.staves.at(-1).clef === 'rhythmus' ? x.staves.length - 1 : x.staves.length;
        x.staves.splice(at, 0, S.newStaff(x, 'klavier', has('violin') && !has('bass') ? 'bass' : null));
      }) }, 'System dazu'),
      s.staves.some(st => st.clef === 'rhythmus') ? null : h('button', { type: 'button', class: 'knopf', title: 'Eine Linie unter den Noten. Die Akkorde werden in diesem Rhythmus geschlagen.', onclick: () => edit(x => { x.staves.push(S.newStaff(x, 'rhythmus')); }) }, 'Rhythmuszeile dazu')) : null,
    h('h2', {}, 'Akkorde auf dem Blatt'),
    check('f-symbols', 'Akkordsymbole zeigen', pg.symbols, v => page({ symbols: v })),
    check('f-grips-ueber', 'Griffbilder über den Noten', S.gripsAt(pg, 'ueber'), () => edit(x => S.toggleGrips(x, 'ueber'))),
    check('f-grips-anfang', 'Griffbilder gesammelt am Anfang', S.gripsAt(pg, 'anfang'), () => edit(x => S.toggleGrips(x, 'anfang'))),
    pg.grips !== 'aus' ? check('f-fingers', 'Fingersatz unter den Griffen', pg.fingers, v => page({ fingers: v })) : null,
    sel('f-naming', 'Schreibweise', [['int', 'B und B♭ (international)'], ['de', 'H und B (deutsch)']], pg.naming, v => page({ naming: v })),
    h('h2', {}, 'Blatt (A4)'),
    range('f-staff', 'Notengröße', 5, 10, 0.5, pg.staff, v => decimal(v) + ' mm', v => page({ staff: v })),
    sel('f-line', 'Takte je Zeile', [[0, 'automatisch'], ...[1, 2, 3, 4, 5, 6, 8].map(n => [n, t('höchstens {n}', { n })])], pg.perLine, v => page({ perLine: +v })),
    sel('f-numbers', 'Taktzahlen', [['zeile', 'am Zeilenanfang'], ['jeder', 'in jedem Takt'], ['aus', 'keine']], pg.numbers, v => page({ numbers: v })),
    range('f-margin', 'Rand', 8, 25, 1, pg.margin, v => v + ' mm', v => page({ margin: v })),
    check('f-cautions', 'Warnvorzeichen in Klammern', pg.cautions, v => page({ cautions: v })),
  ];
}

function pruefung() {
  const list = app.found;
  if (!list.length) return [h('h2', {}, 'Alles stimmig'), h('p', {}, 'Jeder Takt ist voll, alle Zeichen haben ihr Gegenstück, nichts liegt außerhalb des Tonumfangs.'), h('p', {}, 'Die Prüfung läuft bei jeder Eingabe mit.')];
  const jump = f => {
    if (f.ev && S.findEvent(app.score, f.ev)) { const e = S.findEvent(app.score, f.ev); if (app.mode !== 'noten') setMode('noten'); select([f.ev], f.k !== undefined && e.ev.p.length > 1 ? f.k : null); reveal(e.ev.t, true); }
    else if (f.bar !== undefined && app.L.measures[f.bar]) reveal(app.L.measures[f.bar].t, true);
    if (f.panel) return openPanel(f.panel);
    if (f.go) { openPanel('stueck'); requestAnimationFrame(() => { const e = $('f-' + f.go); e?.scrollIntoView({ block: 'center' }); e?.focus(); }); } else if (narrow()) openPanel(null, false);
  };
  return [h('h2', {}, tn(list.length, 'Eine Anmerkung', '{n} Anmerkungen')),
    h('ul', { class: 'befunde' }, list.map(f => h('li', { class: f.level }, h('button', { type: 'button', class: 'text', onclick: () => jump(f) }, h('span', {}, f.text)), f.fix ? h('button', { type: 'button', class: 'chip', onclick: () => { edit(s => { f.fix.run(s); }); } }, f.fix.label) : null)))];
}

function draw() {
  const box = $('tafel');
  document.body.classList.toggle('zu', !app.open);
  document.querySelectorAll('[data-tafel]').forEach(b => b.setAttribute('aria-selected', String(app.open && b.dataset.tafel === app.panel)));
  box.hidden = !app.open;
  if (!app.open) return;
  const a = document.activeElement, inside = box.contains(a), id = a?.id, y = box.dataset.panel === app.panel ? box.scrollTop : 0, at = inside && a.selectionStart !== undefined && /^text/.test(a.type) ? [a.selectionStart, a.selectionEnd] : null;
  box.replaceChildren(...{ stueck, folge: drawFolge, text: () => liedtext(calm), pruefung }[app.panel]().filter(Boolean));
  box.dataset.panel = app.panel;
  box.scrollTop = y;
  if (inside && id) { const e = $(id); e?.focus({ preventScroll: true }); if (at && e?.setSelectionRange) try { e.setSelectionRange(...at); } catch { /* Zahlfeld */ } }
}

export function init() {
  document.querySelectorAll('[data-tafel]').forEach(b => b.addEventListener('click', () => openPanel(b.dataset.tafel, !(app.open && app.panel === b.dataset.tafel))));
  on('panel', draw);
  on('score', () => { if (!quiet && app.panel !== 'pruefung') draw(); });
  on('folge', () => { if (app.panel === 'folge') draw(); });
  on('check', () => {
    const real = app.found.filter(f => f.level !== 'tipp').length, n = app.found.length, z = $('zahl'), p = $('pruef');
    z.textContent = n || ''; z.className = real ? '' : 'nur-tipp';
    p.className = 'pruef ' + (app.found.some(f => f.level === 'fehler') ? 'fehler' : real ? 'hinweis' : n ? '' : 'gut');
    p.textContent = n ? tn(n, '1 Anmerkung', '{n} Anmerkungen') : words('Alles stimmig');
    if (app.panel === 'pruefung') draw();
  });
  $('pruef').addEventListener('click', () => openPanel('pruefung', !(app.open && app.panel === 'pruefung')));
}
export { emit, klang, row, savePrefs };
