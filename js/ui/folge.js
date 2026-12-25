// Akkordfolge: erst die Akkorde festlegen, dann bestimmen, in welchem Takt und auf welcher
// Zählzeit der nächste kommt. Alles steht sofort auf dem Blatt; die Melodie kommt darüber.

import { app, edit, emit, on, openPanel, setMode } from './app.js';
import { $, h, narrow, say } from './dom.js';
import * as S from '../model/score.js';
import { meterOf } from '../music/time.js';
import { borrowed, chordName, diatonic, parseChord, PRESETS, presetBars } from '../music/chords.js';
import { keyName } from '../music/pitch.js';
import { barName, spotName } from '../model/check.js';
import { cap, t as tr, tn } from '../sprache.js';
import { hearChord, halt, spieler, start } from './klangwerk.js';
import { reveal } from './blatt.js';

const st = { len: 'takt', four: false, at: 0, pick: null, per: 1, text: false }; // at: Stelle für den nächsten Akkord
on('load', () => { // nächster Akkord: hinter dem letzten, sonst im ersten vollen Takt
  const s = app.score, ms = S.measuresOf(s, 1), last = s.chords.at(-1);
  st.pick = null;
  st.at = last ? ms[S.measureAt(ms, last.t).i + 1].t : ms[s.pickup ? 1 : 0].t;
});
const name = code => chordName(parseChord(code), app.score.page.naming);
const beatsOf = m => { const mt = meterOf(m.time), off = m.t - m.origin; const r = mt.beats.map(b => b - off).filter(b => b >= 0 && b < m.len).map(b => m.t + b); return r.length ? r : [m.t]; };

// ---------------------------------------------------------------- Text ↔ Akkordfolge

/** Schreibt die Folge als Text: "Am | F G | C . . G7". Ein Punkt hält den Akkord eine Zählzeit weiter. */
export function folgeText(score) {
  const ms = S.measuresOf(score).slice(score.pickup ? 1 : 0), last = score.chords.at(-1);
  if (!last) return '';
  const out = [];
  for (const m of ms) {
    if (m.t > last.t) break;
    const here = score.chords.filter(c => c.t >= m.t && c.t < m.t + m.len), beats = beatsOf(m);
    if (!here.length) { out.push('%'); continue; }
    const even = here.every((c, k) => c.t === m.t + (k * m.len) / here.length);
    if (even && (here.length === 1 || beats.length % here.length === 0)) out.push(here.map(c => chordName(parseChord(c.c), score.page.naming)).join(' '));
    else out.push(beats.map(b => { const c = here.find(x => x.t === b); return c ? chordName(parseChord(c.c), score.page.naming) : '.'; }).join(' '));
  }
  return out.join(' | ');
}
/** Liest den Text. per: Takte je Akkord, falls keine Taktstriche getippt sind. Ergebnis: Liste von Takten [[Anteil im Takt oder Zählzeit, Code], …] */
export function readFolge(text, { per = 1, naming = 'int', beats = 4 } = {}) {
  let bars;
  if (text.includes('|')) { bars = text.split('|').map(b => b.trim().split(/\s+/).filter(Boolean)); while (bars.length && !bars[0].length) bars.shift(); while (bars.length && !bars.at(-1).length) bars.pop(); }
  else {
    const all = text.split(/[\s,;–—-]+(?=[A-Ha-h%.N]|$)/).map(x => x.trim()).filter(Boolean);
    bars = [];
    if (per >= 1) for (const c of all) { bars.push([c]); for (let k = 1; k < per; k++) bars.push(['%']); }
    else { const n = Math.round(1 / per); for (let i = 0; i < all.length; i += n) bars.push(all.slice(i, i + n)); }
  }
  return bars.map((toks, i) => {
    const code = t => { const c = parseChord(t, naming); if (!c.ok) throw new Error(tr('Takt {i}: {fehler}', { i: i + 1, fehler: c.error })); return c.code; };
    if (!toks.length || (toks.length === 1 && /^[%.]$/.test(toks[0]))) return [];
    if (toks.some(t => /^[.%]+$/.test(t))) {
      const flat = toks.flatMap(t => (/^\.+$/.test(t) ? t.split('') : [t]));
      if (flat.length > beats) throw new Error(tr('Takt {i} hat {n} Felder, der Takt aber nur {beats} Zählzeiten.', { i: i + 1, n: flat.length, beats }));
      return flat.map((t, k) => (/^[.%]$/.test(t) ? null : [k, code(t)])).filter(Boolean);
    }
    const n = toks.length;
    if (n > beats) { if (n === 2 * beats) return toks.map((t, k) => [k / 2, code(t)]); throw new Error(tr('Takt {i} hat {n} Akkorde, aber nur {beats} Zählzeiten.', { i: i + 1, n, beats })); }
    const base = Math.floor(beats / n), extra = beats % n;
    let b = 0;
    return toks.map((t, k) => { const r = [b, code(t)]; b += base + (k < extra ? 1 : 0); return r; });
  });
}
/** Schreibt gelesene Takte ab Takt i ins Stück. all: ersetzt die ganze Folge. */
export function applyFolge(score, bars, i, all) {
  const off = score.pickup ? 1 : 0;
  score.bars = Math.max(score.bars, i - off + bars.length);
  const ms = S.measuresOf(score), a = ms[i].t, last = ms[Math.min(ms.length, i + bars.length) - 1], b = all ? Infinity : last.t + last.len;
  score.chords = score.chords.filter(c => c.t < a || c.t >= b);
  bars.forEach((bar, k) => { const m = ms[i + k]; if (!m) return; const bt = beatsOf(m); for (const [x, code] of bar) { const lo = Math.floor(x), t = bt[lo] + (x - lo) * ((bt[lo + 1] ?? m.t + m.len) - bt[lo]); if (t !== undefined && Number.isInteger(t)) S.setChord(score, t, code); } });
}

// ---------------------------------------------------------------- Setzen und Verteilen

function after(ms, t) { // Stelle, an der der nächste Akkord beginnt
  const m = S.measureAt(ms, t), bt = beatsOf(m), next = ms[m.i + 1]?.t ?? m.t + m.len;
  if (st.len === 'takt') return next;
  if (st.len === 'zwei') return ms[m.i + 2]?.t ?? next + m.full;
  const k = bt.findLastIndex(b => b <= t) + +st.len;
  return k < bt.length ? bt[k] : next;
}
function put(code) {
  if (st.pick) { const c = app.score.chords.find(x => x.id === st.pick); if (c) { edit(s => { S.setChord(s, c.t, code); }); st.pick = null; hearChord(code); emit('folge'); return; } }
  const t = st.at;
  let next;
  edit(s => {
    let ms = S.measuresOf(s, 3);
    const i = S.measureAt(ms, t).i, off = s.pickup ? 1 : 0;
    S.setChord(s, t, code);
    next = after(ms, t);
    const until = next >= ms.at(-1).t + ms.at(-1).len ? ms.length : S.measureAt(ms, next).i + (next > S.measureAt(ms, next).t ? 1 : 0);
    s.bars = Math.max(s.bars, i + 1 - off, until - off);
  });
  st.at = next;
  hearChord(code); reveal(t);
  emit('folge');
}

function drag(e, c) { // Akkord auf eine andere Zählzeit ziehen
  const el = e.currentTarget, x0 = e.clientX, y0 = e.clientY;
  let to = null, on = false;
  el.setPointerCapture(e.pointerId);
  const move = v => {
    if (!on && Math.hypot(v.clientX - x0, v.clientY - y0) < 6) return;
    on = true; el.classList.add('zieht'); el.style.pointerEvents = 'none';
    const f = document.elementsFromPoint(v.clientX, v.clientY).find(n => n.dataset?.zeit);
    document.querySelectorAll('.felder .hier').forEach(n => n.classList.remove('hier'));
    to = f ? +f.dataset.zeit : null; f?.classList.add('hier');
  };
  const up = () => {
    el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    if (on && to !== null && to !== c.t) { edit(s => S.moveChord(s, c.id, to)); st.pick = null; }
    else if (!on) { st.pick = st.pick === c.id ? null : c.id; hearChord(c.c, c.grip); }
    emit('folge');
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

export function drawFolge() {
  const s = app.score, ms = S.measuresOf(s), key = s.key, end = ms.at(-1).t + ms.at(-1).len;
  if (st.pick && !s.chords.some(c => c.id === st.pick)) st.pick = null;
  if (st.at > end) st.at = end;
  const picked = s.chords.find(c => c.id === st.pick), text = folgeText(s), beats = meterOf(s.time).beats.length;
  const err = h('p', { class: 'fehl', role: 'alert', style: 'color:var(--rot);margin:6px 0 0' });
  const field = h('textarea', { id: 'g-text', rows: 2, placeholder: 'Am | F G | C | E7', spellcheck: 'false', autocapitalize: 'off', value: text, 'aria-describedby': 'g-hilfe' });
  const read = () => {
    try {
      const v = field.value.trim();
      if (!v) return edit(x => { x.chords = []; });
      const bars = readFolge(v, { per: st.per, naming: s.page.naming, beats });
      edit(x => applyFolge(x, bars, x.pickup ? 1 : 0, true));
      const m2 = S.measuresOf(app.score); st.at = m2[Math.min(m2.length - 1, bars.length - 1 + (s.pickup ? 1 : 0))].t + m2[0].full; st.pick = null;
      emit('folge'); say('Akkordfolge übernommen.');
    } catch (e) { err.textContent = e.message; }
  };
  field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); read(); } });
  const chip = (d, extra) => h('button', { type: 'button', class: 'chip', title: d.why || null, onclick: () => put(d.code) }, name(d.code), extra ? h('small', {}, extra) : null);
  const other = h('input', { id: 'g-andere', type: 'text', placeholder: 'anderer Akkord, z. B. Dm7', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', onkeydown: e => { if (e.key !== 'Enter') return; const c = parseChord(e.target.value, s.page.naming); if (!c.ok) { err2.textContent = c.error; return; } put(c.code); $('g-andere').focus(); } });
  const err2 = h('p', { class: 'fehl', role: 'alert', style: 'color:var(--rot);margin:6px 0 0' });
  const nextBar = S.measureAt(S.measuresOf(s, 1), st.at), nb = beatsOf(nextBar).findLastIndex(b => b <= st.at) + 1;

  const rows = ms.map(m => {
    const bt = beatsOf(m), here = s.chords.filter(c => c.t >= m.t && c.t < m.t + m.len), before = S.chordAt(s, m.t), pct = t => ((t - m.t) / m.len) * 100;
    // Der Akkord steht als Block auf seiner Zählzeit, ein Streifen zeigt, wie lange er klingt.
    // Unter dem Streifen bleiben die Zählzeiten anklickbar.
    const blocks = [], stop = k => here[k + 1]?.t ?? m.t + m.len;
    const tail = (x, y, c) => { if (y > x) blocks.push(h('span', { class: 'dauer', style: `left:${pct(x)}%;width:${pct(y) - pct(x)}%`, title: tr('{chord} klingt weiter', { chord: name(c.c) }) })); };
    if (before && before.t < m.t) tail(m.t, here[0]?.t ?? m.t + m.len, before);
    here.forEach((c, k) => {
      const cell = Math.min(stop(k), bt.find(b => b > c.t) ?? m.t + m.len);
      tail(cell, stop(k), c);
      blocks.push(h('button', { type: 'button', class: 'block', 'aria-pressed': String(c.id === st.pick), style: `left:${pct(c.t)}%;width:${pct(cell) - pct(c.t)}%`, title: 'Anklicken zum Ändern, ziehen zum Verschieben', 'aria-label': `${name(c.c)}, ${spotName(m, c.t)}`, onpointerdown: e => { if (e.button === 0) drag(e, c); }, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); st.pick = st.pick === c.id ? null : c.id; hearChord(c.c, c.grip); emit('folge'); } if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); edit(x => S.removeChord(x, c.id)); } } }, name(c.c)));
    });
    return h('div', { class: 'zeile' }, h('b', {}, m.num || '·'), h('div', { class: 'felder', style: `grid-template-columns:repeat(${bt.length},1fr)` }, bt.map((t, k) => h('button', { type: 'button', 'data-zeit': t, class: t === st.at && !st.pick ? 'hier' : null, 'aria-label': cap(tr('{ort}: nächsten Akkord hier setzen', { ort: tr('{bar}, Zählzeit {beat}', { bar: barName(m), beat: k + 1 }) })), onclick: () => { st.at = t; st.pick = null; emit('folge'); } }, String(k + 1))), blocks));
  });

  return [
    h('h2', {}, 'Akkorde wählen'),
    h('p', {}, picked ? tr('{chord} ist markiert: Ein Klick ersetzt ihn.', { chord: name(picked.c) }) : tr('Der nächste Akkord kommt in {ort}.', { ort: nextBar.num ? tr('{bar}, Zählzeit {beat}', { bar: barName(nextBar), beat: nb }) : barName(nextBar) })),
    h('div', { class: 'stufen' }, diatonic(key, st.four).map(d => chip(d, d.roman)), h('button', { type: 'button', class: 'chip', 'aria-pressed': String(st.four), title: 'Mit Septime', onclick: () => { st.four = !st.four; emit('folge'); } }, 'mit 7')),
    h('div', { class: 'chips', style: 'margin:8px 0' }, borrowed(key).map(d => chip(d))),
    other, err2,
    h('div', { class: 'reihe', style: 'margin-top:12px' }, h('label', { for: 'g-len' }, 'Dauer'), h('select', { id: 'g-len', onchange: e => { st.len = e.target.value; } }, [...Array.from({ length: Math.min(4, beats) }, (_, i) => [String(i + 1), tn(i + 1, '1 Zählzeit', '{n} Zählzeiten')]).slice(0, Math.max(1, beats - 1)), ['takt', '1 Takt'], ['zwei', '2 Takte']].map(([v, t]) => h('option', { value: v, selected: v === st.len }, t)))),
    h('details', { open: st.text, ontoggle: e => { st.text = e.target.open; } }, h('summary', {}, 'Folge eintippen oder Vorlage nehmen'),
    field, err,
    h('p', { id: 'g-hilfe', style: 'margin-top:6px' }, 'Der Strich | trennt Takte, ein Punkt hält den Akkord eine Zählzeit weiter, % wiederholt den Takt.'),
    h('div', { class: 'reihe' }, h('label', { for: 'g-per' }, 'Ohne Striche'), h('select', { id: 'g-per', onchange: e => { st.per = +e.target.value; } }, [[1, 'ein Akkord je Takt'], [0.5, 'zwei Akkorde je Takt'], [2, 'ein Akkord für zwei Takte']].map(([v, t]) => h('option', { value: v, selected: v === st.per }, t)))),
    h('button', { type: 'button', class: 'knopf', onclick: read }, 'Text übernehmen'),
    h('div', { class: 'reihe', style: 'margin-top:14px' }, h('label', { for: 'g-vorlage' }, 'Vorlage'), h('select', { id: 'g-vorlage', onchange: e => { const p = PRESETS[+e.target.value]; e.target.value = ''; if (p) preset(p); } }, h('option', { value: '' }, tr('einsetzen in {key}', { key: keyName(key) })), PRESETS.map((p, i) => h('option', { value: i }, p.name))))),
    h('h2', {}, 'Auf Takte verteilen'),
    h('p', {}, 'Eine Zählzeit anklicken: Dort beginnt der nächste Akkord. Gesetzte Akkorde lassen sich ziehen.'),
    h('div', { class: 'raster' }, rows),
    h('div', { class: 'knoepfe', style: 'margin-top:0' },
      picked ? h('button', { type: 'button', class: 'knopf', onclick: () => edit(x => S.removeChord(x, picked.id)) }, tr('{chord} löschen', { chord: name(picked.c) })) : null,
      h('button', { type: 'button', class: 'knopf', onclick: () => edit(x => { x.bars = S.measuresOf(x).length - (x.pickup ? 1 : 0) + 1; }) }, 'Takt dazu'),
      h('button', { type: 'button', class: 'knopf', disabled: !s.chords.length, onclick: double }, 'Folge verdoppeln'),
      h('button', { type: 'button', class: 'knopf', disabled: !s.chords.length, onclick: () => (spieler.on ? halt() : start({ what: 'akkorde', loop: true, from: 0 })) }, 'Anhören')),
    h('button', { type: 'button', class: 'knopf voll', style: 'width:100%', disabled: !s.chords.length, onclick: melody }, 'Melodie darübersetzen'),
  ];
}

function preset(p) {
  const bars = presetBars(p, app.score.key).map(b => b.map((c, k) => [(k * meterOf(app.score.time).beats.length) / b.length, c]));
  const beats = meterOf(app.score.time).beats.length;
  const fit = bars.map(b => b.map(([x, c]) => [Math.floor(x), c]).filter(([x], k, a) => x < beats && (!k || a[k - 1][0] !== x)));
  let first;
  edit(s => {
    const ms = S.measuresOf(s, 1), off = s.pickup ? 1 : 0;
    first = s.chords.length ? Math.max(off, S.measureAt(ms, st.at).i) : off;
    applyFolge(s, fit, first, false);
  });
  const ms = S.measuresOf(app.score, 1);
  st.at = ms[Math.min(ms.length - 1, first + fit.length)].t; st.pick = null;
  emit('folge'); reveal(ms[first].t);
  say(tr('Eingesetzt ab {bar}.', { bar: barName(ms[first]) }));
}
function double() {
  edit(s => {
    const ms = S.measuresOf(s), off = s.pickup ? 1 : 0, last = S.measureAt(ms, s.chords.at(-1).t).i, a = ms[off].t, n = last - off + 1, len = ms[last].t + ms[last].len - a;
    const list = s.chords.filter(c => c.t >= a).map(c => ({ ...c }));
    s.bars = Math.max(s.bars, 2 * n);
    for (const c of list) S.setChord(s, c.t + len, c.c, c.grip || null);
  });
  emit('folge');
}
function melody() {
  halt();
  setMode('noten');
  app.tool.hints = true;
  const st0 = app.score.staves[0].events.filter(e => e.p.length).at(-1);
  app.cursor = { si: 0, t: st0 ? st0.t + st0.d : S.measuresOf(app.score)[app.score.pickup ? 1 : 0].t };
  if (narrow()) openPanel(null, false);
  emit('tool'); emit('select');
  $('pult').focus({ preventScroll: true }); reveal(app.cursor.t);
  say('Jetzt die Melodie: Die blauen Punkte zeigen, welche Zeilen zum Akkord gehören.', 5200);
}
