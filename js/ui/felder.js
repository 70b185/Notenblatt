// Eingabefelder, die mehrfach vorkommen: Taktart, Tonart, Tempo.

import { h, clamp } from './dom.js';
import { keyName, keySignText } from '../music/pitch.js';
import { defaultGroups, valueName } from '../music/time.js';
import { t } from '../sprache.js';

export const TEMPI = [['Largo', 48], ['Adagio', 66], ['Andante', 84], ['Moderato', 104], ['Allegretto', 114], ['Allegro', 132], ['Vivace', 160], ['Presto', 184]];
export const COMMON_TIMES = [[4, 4], [3, 4], [2, 4], [6, 8], [5, 4], [7, 8], [12, 8]];
const row = (name, ...kids) => h('div', { class: 'reihe' }, h('span', { class: 'name' }, name), ...kids);
let uid = 0;

export function keyOptions(mode, f) {
  return Array.from({ length: 15 }, (_, i) => i - 7).sort((a, b) => Math.abs(a) - Math.abs(b) || b - a).map(k => h('option', { value: k, selected: k === f }, keyName({ f: k, mode }) + (k ? ` (${keySignText(k)})` : '')));
}
export function keyFields(v, change, { ids = false } = {}) {
  const box = h('div'), id = ids ? 'f-key' : 'k' + ++uid;
  const draw = () => {
    box.replaceChildren(
      h('div', { class: 'reihe' }, h('label', { for: id }, 'Tonart'), h('select', { id, onchange: e => { v = { ...v, f: +e.target.value }; change(v); } }, keyOptions(v.mode, v.f))),
      row('Tongeschlecht', h('div', { class: 'wahl', role: 'radiogroup' }, [['dur', 'Dur'], ['moll', 'Moll']].map(([m, name]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v.mode === m), onclick: () => { v = { ...v, mode: m }; change(v); draw(); } }, name)))),
    );
  };
  draw();
  return box;
}

export function timeFields(v, change, { ids = false } = {}) {
  const box = h('div'), id = ids ? 'f-time' : 'z' + ++uid;
  const set = (n, keep) => { v = n; change(v); draw(keep); };
  const clean = t => { const o = { num: t.num, den: t.den }; if (t.sym) o.sym = t.sym; if (t.groups) o.groups = t.groups; return o; };
  const odd = t => t.num > 4 && t.num % 3 !== 0;
  const draw = keep => {
    const groups = v.groups || defaultGroups(v.num, v.den);
    box.replaceChildren(...[
      h('div', { class: 'reihe' }, h('label', { for: id }, 'Taktart'), h('div', { class: 'doppelt' },
        h('input', { id, class: 'kurz', type: 'number', min: 1, max: 32, value: v.num, 'aria-label': 'Schläge im Takt', onchange: e => { const n = clamp(Math.round(+e.target.value) || 4, 1, 32); set({ num: n, den: v.den }); } }), '/',
        h('select', { class: 'kurz', 'aria-label': 'Notenwert des Schlags', id: id + '-den', onchange: e => set({ num: v.num, den: +e.target.value }) }, [1, 2, 4, 8, 16, 32].map(d => h('option', { value: d, selected: d === v.den }, String(d)))))),
      h('div', { class: 'chips' }, COMMON_TIMES.map(([n, d]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v.num === n && v.den === d && !v.sym), onclick: () => set({ num: n, den: d }) }, `${n}/${d}`)),
        h('button', { type: 'button', class: 'chip', title: '4/4 als C geschrieben', 'aria-pressed': String(v.sym === 'c'), onclick: () => set({ num: 4, den: 4, sym: 'c' }) }, 'C'),
        h('button', { type: 'button', class: 'chip', title: 'Alla breve, 2/2', 'aria-pressed': String(v.sym === 'cut'), onclick: () => set({ num: 2, den: 2, sym: 'cut' }) }, '¢')),
      odd(v) ? h('div', { class: 'reihe', style: 'margin-top:8px' }, h('label', { for: id + '-g' }, 'Gliederung'), h('input', { id: id + '-g', type: 'text', value: groups.join('+'), title: t('Zusammen {n}', { n: v.num }), onchange: e => { const g = e.target.value.split(/[^\d]+/).map(Number).filter(Boolean); if (g.reduce((a, b) => a + b, 0) === v.num && g.length > 1) set(clean({ ...v, groups: g })); else e.target.value = groups.join('+'); } })) : null,
    ].filter(Boolean));
    if (keep) box.querySelector('#' + keep)?.focus();
  };
  draw();
  return box;
}

const UNITS = [[2, 0], [4, 1], [4, 0], [8, 1], [8, 0]];
export function tempoFields(v, change, { ids = false } = {}) {
  const id = ids ? 'f-bpm' : 't' + ++uid, list = id + '-liste';
  const num = h('input', { id, class: 'kurz', type: 'number', min: 10, max: 400, value: Math.round(v.bpm), onchange: e => { v = { ...v, bpm: clamp(Math.round(+e.target.value) || 100, 10, 400) }; e.target.value = v.bpm; slide.value = v.bpm; change(v); } });
  const slide = h('input', { id: id + '-r', type: 'range', min: 40, max: 220, value: v.bpm, 'aria-label': 'Tempo', oninput: e => { num.value = e.target.value; }, onchange: e => { v = { ...v, bpm: +e.target.value }; num.value = v.bpm; change(v); } });
  return h('div', {},
    h('div', { class: 'reihe' }, h('label', { for: id }, 'Schläge/Min.'), h('div', { class: 'doppelt', style: 'flex-wrap:nowrap' }, num, slide)),
    h('div', { class: 'reihe' }, h('label', { for: id + '-u' }, 'Ein Schlag ist'), h('select', { id: id + '-u', onchange: e => { const [base, dots] = e.target.value.split('.').map(Number); v = { ...v, base, dots }; change(v); } }, UNITS.map(([b, d]) => h('option', { value: b + '.' + d, selected: b === v.base && d === v.dots }, valueName({ base: b, dots: d }))))),
    h('div', { class: 'reihe' }, h('label', { for: id + '-t' }, 'Bezeichnung'), h('input', { id: id + '-t', type: 'text', list, placeholder: 'z. B. Andante', value: v.text || '', maxlength: 60, onchange: e => {
      v = { ...v, text: e.target.value.trim() }; const usual = TEMPI.find(x => x[0].toLowerCase() === v.text.toLowerCase()); if (usual) v.bpm = num.value = slide.value = usual[1]; change(v); } }), h('datalist', { id: list }, TEMPI.map(([n, b]) => h('option', { value: n }, t('{name}, etwa {n}', { name: n, n: b }))))));
}
export { row };
