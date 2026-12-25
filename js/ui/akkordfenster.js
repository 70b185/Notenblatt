// Akkord an einer Stelle setzen oder ändern: tippen, vorschlagen lassen, Griff wählen oder selbst greifen.

import { app, edit, selectChord } from './app.js';
import { closePopover, h, popover } from './dom.js';
import * as S from '../model/score.js';
import { beatLabel, meterOf } from '../music/time.js';
import { chordName, diatonic, parseChord, suggestChords } from '../music/chords.js';
import { fingering, voicings } from '../music/guitar.js';
import { midi, mod } from '../music/pitch.js';
import { barName } from '../model/check.js';
import { Pen } from '../engrave/pen.js';
import { drawGrip, gripGrid, GRIP_W } from '../engrave/symbols.js';
import { itemsSVG } from '../engrave/svg.js';
import { hearChord, hearGrip } from './klangwerk.js';
import { rectAt } from './blatt.js';

/** Melodietöne von t bis zum nächsten Akkord, gewichtet nach Dauer */
function melody(t) {
  const m = S.measureAt(app.L.measures, t), next = Math.min(m.t + m.len, ...app.score.chords.filter(c => c.t > t).map(c => c.t)), w = {};
  for (const e of app.score.staves[0].events) { const d = Math.min(e.t + e.d, next) - Math.max(e.t, t); if (d > 0) for (const p of e.p) { const pc = mod(midi(p), 12); w[pc] = (w[pc] || 0) + d; } }
  return w;
}

export function openChord(t, rect) {
  const naming = () => app.score.page.naming, find = () => app.score.chords.find(c => c.t === t), m = S.measureAt(app.L.measures, t), key = m.key, merge = 'akkord' + t + Math.random();
  const show = code => chordName(parseChord(code), naming());
  const input = h('input', { type: 'text', id: 'a-text', value: find() ? show(find().c) : '', placeholder: 'z. B. Am7, F, G/B', autofocus: true, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Akkord' });
  const err = h('p', { class: 'fehl', role: 'alert' }), grips = h('div');
  let timer = 0;

  const set = (code, grip = null) => { edit(s => { S.setChord(s, t, code, grip); }, { merge }); app.chord = find()?.id || null; grid(); };
  const take = (text, now) => {
    clearTimeout(timer); err.textContent = '';
    if (!text.trim()) { if (find()) edit(s => S.removeChord(s, find().id), { merge }); grid(); return false; }
    const ch = parseChord(text, naming());
    if (ch.ok) { if (find()?.c !== ch.code) set(ch.code); return true; }
    if (now) err.textContent = ch.error; else timer = setTimeout(() => { err.textContent = ch.error; }, 900);
    return false;
  };
  const chip = code => h('button', { type: 'button', class: 'chip', onclick: () => { input.value = show(code); take(input.value, true); hearChord(code); } }, show(code));

  function grid() {
    const c = find(), ch = c && parseChord(c.c), list = ch?.ok ? voicings(ch) : [];
    if (!c || !ch.ok || ch.nc || !list.length) { grips.replaceChildren(); return; }
    const own = !!c.grip && !list.some(g => g.join() === c.grip.join()), i = c.grip ? list.findIndex(g => g.join() === c.grip.join()) : 0, now = c.grip || list[0];
    const go = d => { const n = ((own ? (d > 0 ? -1 : 0) : i) + d + list.length) % list.length; set(c.c, n ? list[n] : null); hearGrip(list[n]); };
    const tap = (s, f) => { const g = now.slice(); g[s] = f === null ? (g[s] === 0 ? -1 : 0) : g[s] === f ? 0 : f; set(c.c, g); hearGrip(g); };
    const pen = new Pen(), y = 6.2;
    drawGrip(pen, now, 0, y, { fingers: true });
    const f = gripGrid(now, 0, y, true), cells = [];
    for (let s = 0; s < 6; s++) { cells.push([s, null, f.y0 - 1.15, 1.1]); for (let r = 0; r < f.rows; r++) cells.push([s, f.base + r, f.y0 + r * f.gy, f.gy]); }
    const svg = h('div', { html: `<svg class="griffbild" viewBox="${-GRIP_W / 2 - 1.2} ${f.y0 - 1.2} ${GRIP_W + 2.6} ${y - f.y0 + 1.3}" role="img" aria-label="Griffbild">${itemsSVG(pen.out)}${cells.map(([s, fr, cy, ch2], k) => `<rect class="feld" data-n="${k}" x="${f.x0 + (s - 0.5) * f.gx}" y="${cy}" width="${f.gx}" height="${ch2}"/>`).join('')}</svg>` });
    svg.addEventListener('click', e => { const k = e.target.dataset?.n; if (k !== undefined) tap(cells[k][0], cells[k][1]); });
    grips.replaceChildren(
      h('div', { class: 'griffwahl' }, h('button', { type: 'button', 'aria-label': 'Voriger Griff', onclick: () => go(-1) }, '‹'), svg, h('button', { type: 'button', 'aria-label': 'Nächster Griff', onclick: () => go(1) }, '›')),
      h('p', { class: 'klein' }, own ? (fingering(now) ? 'Eigener Griff' : 'Eigener Griff, mit vier Fingern kaum zu greifen') : `Griff ${i + 1} von ${list.length}. Ins Bild tippen, um selbst zu greifen.`),
    );
  }

  const next = () => { take(input.value, true); const n = app.L.measures[m.i + 1]; if (!n) return closePopover(); closePopover(); const r = rectAt(n.t); if (r) openChord(n.t, r); };
  input.addEventListener('input', () => take(input.value, false));
  input.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (e.shiftKey) return next(); if (!input.value.trim() || take(input.value, true)) { const c = find(); closePopover(); if (c) hearChord(c.c, c.grip); } });

  const fits = suggestChords(key, melody(t));
  popover([
    h('h3', {}, `Akkord in ${barName(m)}, Zählzeit ${beatLabel(meterOf(m.time), t - m.origin)}`),
    input, err,
    fits.length ? h('p', { class: 'klein', style: 'text-align:left;margin:10px 0 5px' }, 'Passt zur Melodie') : null,
    fits.length ? h('div', { class: 'chips' }, fits.map(f => chip(f.code))) : null,
    h('p', { class: 'klein', style: 'text-align:left;margin:10px 0 5px' }, 'Akkorde der Tonart'),
    h('div', { class: 'chips' }, diatonic(key).map(d => chip(d.code))),
    grips,
    h('div', { class: 'knoepfe', style: 'margin-bottom:0' },
      h('button', { type: 'button', class: 'knopf voll', onclick: () => { if (!input.value.trim() || take(input.value, true)) closePopover(); } }, 'Fertig'),
      h('button', { type: 'button', class: 'knopf', title: 'Umschalt+Eingabe', onclick: next }, 'Nächster Takt'),
      h('button', { type: 'button', class: 'knopf', onclick: () => { const c = find(); if (c) hearChord(c.c, c.grip); } }, 'Anhören'),
      h('button', { type: 'button', class: 'knopf', onclick: () => { const c = find(); if (c) edit(s => S.removeChord(s, c.id), { merge }); closePopover(); } }, 'Löschen')),
  ], rect, { onClose: () => { clearTimeout(timer); app.merge = null; if (find()) selectChord(find().id); } });
  grid();
  input.select();
}
