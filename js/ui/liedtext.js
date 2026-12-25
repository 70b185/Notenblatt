// Liedtext eingeben: Silbe für Silbe direkt unter den Noten oder am Stück in der Seitenleiste.

import { app, edit, emit, on, setMode, step as undo } from './app.js';
import { $, h, say } from './dom.js';
import { spotOf, reveal, status } from './blatt.js';
import * as S from '../model/score.js';
import { dropVerse, MAX_VERSES, parseText, pour, putSyllable, setVerse, singable, toText, verseCount, verseText } from '../model/liedtext.js';
import { textWidth } from '../engrave/pen.js';
import { FAMILY } from '../engrave/svg.js';
import { styleOf } from '../engrave/stile.js';
import { LYRIC_SIZE, lyricStep } from '../engrave/layout.js';
import { CLEFS, instrument } from '../music/instruments.js';
import { hearEvent } from './klangwerk.js';
import { hyphenateText } from '../model/silben.js';
import { isEN, t, tn } from '../sprache.js';

let cur = null; // Silbe in Arbeit: { id, v }
let field, pen = null, moving = false, fresh = false; // fresh: Silbe gerade geöffnet und ganz markiert
export const lyricHint = () => (matchMedia('(pointer: coarse)').matches ? 'Note antippen und die Silbe schreiben. Leerzeichen geht zur nächsten Note.' : 'Note anklicken und Silbe tippen. Leertaste: nächste Note, - trennt Silben, _ hält die Silbe eine Note länger, Enter: fertig.');

const staffOf = id => S.findEvent(app.score, id)?.staff;
const syllable = (id, v) => S.findEvent(app.score, id)?.ev.ly?.[v] || null;

// ---------------------------------------------------------------- Silben unter den Noten

/** Öffnet das Eingabefeld unter einer Note. end: Schreibmarke ans Ende statt alles zu markieren */
export function openAt(id, v = app.tool.verse, { end = false, sound = true } = {}) {
  const f = S.findEvent(app.score, id);
  if (!f?.ev.p.length) return;
  const notes = singable(f.staff);
  if (!notes.includes(f.ev)) id = notes.findLast(e => e.t < f.ev.t)?.id ?? id; // herübergebunden: zur Note davor
  cur = { id, v };
  if (app.tool.verse !== v) { app.tool.verse = v; emit('tool'); }
  field.value = syllable(id, v)?.s || '';
  field.hidden = false;
  place();
  moving = true; field.focus({ preventScroll: true }); moving = false;
  if (end) field.setSelectionRange(field.value.length, field.value.length); else field.select();
  fresh = !end;
  reveal(f.ev.t);
  if (sound && app.prefs.vorspielen) hearEvent(id);
  emit('marke'); // sie verschwindet, solange das Feld offen ist
  hint();
}
export function close(focus = true) {
  if (!cur) return;
  cur = null; field.hidden = true;
  document.querySelectorAll('.silbe.weg').forEach(e => e.classList.remove('weg'));
  if (focus) $('pult').focus({ preventScroll: true });
  emit('marke');
  status(lyricHint());
}
/** Legt das Feld genau über die gedruckte Silbe. */
function place() {
  if (!cur) return;
  const s = spotOf(cur.id);
  if (!s) return close(false);
  document.querySelectorAll('.silbe.weg').forEach(e => e.classList.remove('weg'));
  document.querySelectorAll(`.silbe[data-e="${CSS.escape(cur.id)}"][data-v="${cur.v}"]`).forEach(e => e.classList.add('weg'));
  const { sys, si, it, svg } = s, pult = $('pult'), r = svg.getBoundingClientRect(), p = pult.getBoundingClientRect(), mm = r.width / 210;
  const [font, k] = styleOf(app.L.style).text.lyric, [family, weight, look] = FAMILY[font], size = Math.max(LYRIC_SIZE * k * sys.sp * mm, matchMedia('(pointer: coarse)').matches ? 16 : 11);
  const zoom = size / (LYRIC_SIZE * k), w = Math.max(size * 1.5, textWidth(field.value, 'lyric', LYRIC_SIZE) * zoom + size * 0.6), high = size * 1.3;
  const x = r.left + (sys.x + (it.x + 0.59) * sys.sp) * mm, y = r.top + (sys.staves[si] + (sys.lyricY[si] + cur.v * lyricStep(app.L.style)) * sys.sp) * mm;
  // Grundlinie im Feld: aus den Maßen der Schrift, damit die Buchstaben auf der gedruckten Zeile stehen
  const c = (pen ||= document.createElement('canvas').getContext('2d')), look2 = `${look} ${weight} ${size}px "${family}"`;
  c.font = look2;
  const m = c.measureText('x'), up = m.fontBoundingBoxAscent ?? size * 0.9, dn = m.fontBoundingBoxDescent ?? size * 0.3;
  Object.assign(field.style, { font: look2, lineHeight: 'normal', width: w + 'px', height: high + 'px', left: x - w / 2 - p.left + pult.scrollLeft + 'px', top: y - ((high - 2 - up - dn) / 2 + up) - p.top + pult.scrollTop + 'px' });
  field.setAttribute('aria-label', t('Silbe, Strophe {n}', { n: cur.v + 1 }));
}
const change = fn => { const { id, v } = cur; edit(s => { fn(S.findEvent(s, id), s); }, { merge: `silbe${id}.${v}` }); };

/** Zur nächsten (1) oder vorigen (−1) Note mit Silbe. */
function step(dir, o) {
  const list = singable(staffOf(cur.id)), i = list.findIndex(e => e.id === cur.id) + dir;
  if (list[i]) return openAt(list[i].id, cur.v, o);
  if (dir > 0) { close(); say('Hier enden die Noten. Weiterer Text in der Seitenleiste „Liedtext“ wartet, bis neue Noten dazukommen.', 5200); }
}
/** Nach jedem Tastendruck: Trenner beenden die Silbe, auch in eingefügtem Text. */
function typed() {
  let text = field.value;
  const was = fresh && syllable(cur.id, cur.v);
  fresh = false;
  if (was && /^[\s_‐‑–—-]$/.test(text)) { // Trenner auf eine fertige Silbe: Sie bleibt stehen, es geht nur weiter
    if (/\s/.test(text)) return step(1);
    if (was.s) text = was.s + text;
  }
  if (!/[\s_‐‑–—-]/.test(text)) { change(f => putSyllable(f.ev, cur.v, { s: text, c: text ? f.ev.ly?.[cur.v]?.c || '' : '' })); return place(); }
  const lone = text.trim(), list = /^[‐‑–—-]$/.test(lone) ? [{ s: '', c: '-' }] : lone ? parseText(text) : [{ skip: true }], done = /[\s_‐‑–—-]$/.test(text);
  let last;
  change(f => { last = pour(f.staff, cur.v, f.ev, list); });
  const { v } = cur;
  if (app.score.staves.some(st => st.wait?.[v]) && list.length > 1) say('Für den restlichen Text fehlen noch Noten. Er rückt nach, sobald welche dazukommen.', 5200);
  cur.id = last;
  if (done) step(1); else openAt(last, v, { end: true, sound: false });
}
function keys(e) {
  const at0 = field.selectionStart === 0 && field.selectionEnd === 0, atEnd = field.selectionStart === field.value.length && field.selectionEnd === field.value.length, go = fn => { e.preventDefault(); e.stopPropagation(); fn(); };
  if (e.isComposing) return;
  if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) return go(() => { undo(e.key.toLowerCase() === 'z' && !e.shiftKey); if (cur) openAt(cur.id, cur.v, { end: true, sound: false }); });
  if (e.key === 'Enter' || e.key === 'Escape') return go(close);
  if (e.key === 'Tab') return go(() => step(e.shiftKey ? -1 : 1));
  if (e.key === 'ArrowRight' && atEnd) return go(() => step(1));
  if (e.key === 'ArrowLeft' && at0) return go(() => step(-1, { end: true }));
  if (e.key === 'ArrowDown') return go(() => { if (cur.v + 1 < MAX_VERSES) openAt(cur.id, cur.v + 1, { sound: false }); });
  if (e.key === 'ArrowUp') return go(() => { if (cur.v) openAt(cur.id, cur.v - 1, { sound: false }); });
  if (e.key === 'Backspace' && at0) return go(() => { // zurück zur Silbe davor, der Trennstrich fällt weg
    if (!field.value) change(f => putSyllable(f.ev, cur.v, null));
    const list = singable(staffOf(cur.id)), i = list.findIndex(x => x.id === cur.id);
    if (i <= 0) return;
    cur = { id: list[i - 1].id, v: cur.v };
    change(f => { const y = f.ev.ly?.[cur.v]; if (y) putSyllable(f.ev, cur.v, y.s ? { s: y.s, c: '' } : null); });
    openAt(cur.id, cur.v, { end: true, sound: false });
  });
}
/** Für Knöpfe in der Werkzeugleiste: Trenner eintippen */
export function insert(ch) { if (!cur) return say('Zuerst eine Note anklicken.'); field.value += ch; typed(); }
export const active = () => cur;
/** Eingabetaste ohne Maus: bei der markierten Note oder der an der Marke anfangen, sonst bei der ersten ohne Silbe. */
export function start() {
  const si = textStaff(), st = app.score.staves[si], list = singable(st), here = si === app.cursor.si && st.events.find(x => x.p.length && x.t === app.cursor.t);
  const e = list.find(x => app.sel?.ids.includes(x.id)) || here || list.find(x => !x.ly?.[app.tool.verse]) || list[0];
  if (e) openAt(e.id); else say('Es gibt noch keine Noten. Den Text kannst du links unter „Liedtext“ schon schreiben.');
}
const hint = () => status(lyricHint());

// ---------------------------------------------------------------- Strophen

/** Notenzeile, um die es geht: die der aktiven Silbe, sonst die erste mit Text, sonst die der Eingabemarke. */
export function textStaff() {
  const { staves } = app.score, ok = i => staves[i] && !CLEFS[staves[i].clef].one;
  const i = cur ? S.findEvent(app.score, cur.id)?.si : app.tool.sung;
  if (ok(i)) return i;
  const first = staves.findIndex((st, k) => ok(k) && verseCount(st));
  return first >= 0 ? first : ok(app.cursor.si) ? app.cursor.si : Math.max(0, staves.findIndex((_, k) => ok(k)));
}
export function verseButtons() {
  const st = app.score.staves[textStaff()], n = Math.max(1, verseCount(st), app.tool.verse + 1), pick = v => () => { app.tool.verse = v; if (cur) openAt(cur.id, v, { sound: false }); emit('tool'); emit('panel'); };
  return h('div', { class: 'wahl strophen', role: 'radiogroup', 'aria-label': 'Strophe' }, Array.from({ length: n }, (_, v) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(app.tool.verse === v), title: t('Strophe {n}', { n: v + 1 }), onclick: pick(v) }, String(v + 1))), n < MAX_VERSES ? h('button', { type: 'button', title: 'Weitere Strophe', 'aria-label': 'Weitere Strophe', onclick: pick(n) }, '+') : null);
}
export function removeVerse() {
  const v = app.tool.verse, si = textStaff();
  close(false);
  if (edit(s => { if (verseCount(s.staves[si]) <= v) return false; dropVerse(s.staves[si], v); return undefined; }) === false) return say('Diese Strophe ist schon leer.');
  app.tool.verse = Math.max(0, Math.min(v, verseCount(app.score.staves[si]) - 1));
  emit('tool'); emit('panel');
  say(t('Strophe {n} gelöscht. Strg+Z holt sie zurück.', { n: v + 1 }));
}

// ---------------------------------------------------------------- Seitenleiste „Liedtext“

/** Hilfetext, [fett] in eckigen Klammern */
const bold = text => t(text).split(/\[([^\]]+)\]/).map((part, i) => (i % 2 ? h('b', {}, part) : part));
let raw = null; // Text, wie er gerade getippt wird, samt Leerzeichen am Ende
export function panel(quietly) {
  const si = textStaff(), st = app.score.staves[si], v = app.tool.verse, now = verseText(st, v);
  if (!raw || raw.si !== si || raw.v !== v || toText(parseText(raw.text)) !== now) raw = { si, v, text: now };
  const info = h('p', { id: 't-info', 'aria-live': 'polite' }), others = app.score.staves.map((s, i) => [i, s]).filter(([, s]) => !CLEFS[s.clef].one);
  const count = () => {
    const x = app.score.staves[si], wait = parseText(x.wait?.[v] || '').filter(y => y.s).length, notes = singable(x), last = notes.findLastIndex(e => e.ly?.[v]), free = notes.length - 1 - last;
    info.textContent = wait ? tn(wait, 'Eine Silbe wartet noch auf eine Note und rückt nach, sobald du eine setzt.', '{n} Silben warten noch auf Noten und rücken nach, sobald du welche setzt.') : last < 0 ? (notes.length ? tn(notes.length, 'Eine Note wartet auf Text.', '{n} Noten warten auf Text.') : t('Es gibt noch keine Noten. Du kannst den Text trotzdem schon schreiben, er verteilt sich später von selbst.')) : free ? tn(free, 'Eine Note hat am Ende noch keine Silbe.', '{n} Noten haben am Ende noch keine Silbe.') : t('Text und Noten gehen genau auf.');
  };
  const box = h('textarea', { id: 't-text', rows: 9, spellcheck: false, autocapitalize: 'off', placeholder: 'Stil--le Nacht, hei-li-ge Nacht!', 'aria-describedby': 't-hilfe', oninput: e => { raw = { si, v, text: e.target.value }; quietly(() => edit(s => { setVerse(s.staves[si], v, e.target.value); }, { merge: `liedtext${si}.${v}` })); count(); } });
  box.value = raw.text;
  count();
  return [
    h('h2', {}, 'Liedtext'),
    others.length > 1 ? h('div', { class: 'reihe' }, h('label', { for: 't-zeile' }, 'Notenzeile'), h('select', { id: 't-zeile', onchange: e => { app.tool.sung = +e.target.value; emit('tool'); emit('panel'); } }, others.map(([i, s]) => h('option', { value: i, selected: i === si }, `${i + 1}. ${t(instrument(s.inst).name)}`)))) : null,
    h('div', { class: 'reihe' }, h('span', { class: 'name' }, 'Strophe'), verseButtons()),
    box, info,
    h('div', { class: 'knoepfe', style: 'margin-top:4px' },
      h('button', { type: 'button', class: 'knopf', title: 'Trennt deutsche und englische Wörter in Silben', onclick: () => { const text = hyphenateText(box.value, isEN()); raw = { si, v, text }; edit(s => { setVerse(s.staves[si], v, text); }); say('Silben getrennt. Bitte kurz prüfen, zusammengesetzte Wörter gelingen nicht immer.', 5200); } }, 'Silben trennen'),
      h('button', { type: 'button', class: 'knopf', disabled: verseCount(st) <= v, onclick: removeVerse }, 'Strophe löschen')),
    h('p', { id: 't-hilfe' }, 'Schreib den Text am Stück. Jede Silbe bekommt eine Note: Leerzeichen trennt Wörter, - trennt Silben.'),
    h('p', {}, bold('[- -] und [_] halten eine Silbe eine Note länger: [Glo--ri-a] im Wort, [Nacht_] am Ende. [*] lässt eine Note ohne Text.')),
    h('button', { type: 'button', class: 'knopf voll', style: 'width:100%', disabled: !singable(st).length, onclick: () => { setMode('text'); start(); } }, 'Lieber direkt unter die Noten tippen'),
  ];
}

export function init() {
  field = h('input', { type: 'text', class: 'silbenfeld', maxlength: 400, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, hidden: true });
  $('pult').append(field);
  field.addEventListener('input', typed);
  field.addEventListener('keydown', keys);
  field.addEventListener('blur', () => { if (!moving) setTimeout(() => { if (cur && document.activeElement !== field) close(false); }, 120); });
  on('score', () => { if (cur && !syllable(cur.id, cur.v) && !S.findEvent(app.score, cur.id)) close(false); else place(); });
  on('blatt', place);
  on('mode', () => { if (app.mode !== 'text') close(false); });
  on('load', () => { close(false); raw = null; app.tool.verse = 0; app.tool.sung = undefined; });
  const watch = new ResizeObserver(place); // Fenster, Seitenleiste oder Zoom ändern die Größe des Blatts
  watch.observe($('pult')); watch.observe($('seiten'));
}
