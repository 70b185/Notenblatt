// Das Blatt auf dem Bildschirm: zeichnen, Zeiger verfolgen, Noten setzen, markieren, ziehen.

import { app, edit, emit, on, openPanel, select, selectChord } from './app.js';
import { $, clamp, say, words } from './dom.js';
import { itemsSVG, pageBody } from '../engrave/svg.js';
import { styleOf } from '../engrave/stile.js';
import { Pen, glyphWidth, anchor } from '../engrave/pen.js';
import { headGlyph } from '../engrave/layout.js';
import * as S from '../model/score.js';
import { meterOf, valueName, valueTicks, WHOLE } from '../music/time.js';
import { dia, fromDia, midi, mod, pitchName } from '../music/pitch.js';
import { chordName, parseChord, roleOf } from '../music/chords.js';
import { CLEFS, RHYTHM_PITCH } from '../music/instruments.js';
import { spotName } from '../model/check.js';
import { cap, t as tr, tn } from '../sprache.js';
import { stops } from '../model/raster.js';
import { hearChord, hearEvent, hearPitch, spieler } from './klangwerk.js';
import { openChord } from './akkordfenster.js';
import { applyBar, barHint } from './taktzeichen.js';
import { applySign, signHint } from './zeichen.js';
import { close as closeLyric, lyricHint, openAt } from './liedtext.js';
import { lyricStep } from '../engrave/layout.js';

const HALF = 0.59; // halbe Kopfbreite
let index = new Map(), host, pult;
const touch = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- Zeichnen

export function init() {
  host = $('seiten'); pult = $('pult');
  on('score', render); on('blatt', render); on('marke', fixed);
  on('select', paint);
  on('mode', () => { document.body.className = document.body.className.replace(/\bmodus-\w+/g, '').trim() + ' modus-' + app.mode; hover = null; layer('maus'); fixed(); if (app.L) idle(); });
  on('check', fixed);
  on('play', () => { layer('maus'); fixed(); });
  on('panel', () => { requestAnimationFrame(size); fixed(); });
  on('frame', follow);
  on('stop', () => { fixed(); layer('lauf'); host.querySelectorAll('.klingt').forEach(e => e.classList.remove('klingt')); lit.clear(); });
  on('sprache', () => { [...host.children].forEach((s, i) => s.setAttribute('aria-label', tr('Seite {n}', { n: i + 1 }))); });
  new ResizeObserver(size).observe(pult);
  pointer();
}

let viewKind = '';
const bodies = []; // zuletzt gezeichneter Inhalt je Seite
function render() {
  const L = app.L;
  while (host.children.length < L.pages.length) host.insertAdjacentHTML('beforeend', `<svg class="blatt" viewBox="0 0 210 297" data-seite="${host.children.length}" role="img" aria-label="${tr('Seite {n}', { n: host.children.length + 1 })}"><g class="inhalt"></g><g class="ueber fest"></g><g class="ueber maus"></g><g class="ueber lauf"></g></svg>`);
  while (host.children.length > L.pages.length) host.lastElementChild.remove();
  bodies.length = L.pages.length;
  L.pages.forEach((p, i) => { const body = pageBody(p, L.style); if (body !== bodies[i]) host.children[i].firstElementChild.innerHTML = bodies[i] = body; }); // nur geänderte Seiten
  index = new Map();
  L.systems.forEach((sys, s) => sys.bars.forEach(b => L.parts.forEach((bars, si) => bars[b.i].items.forEach(it => { if (it.ev) { if (!index.has(it.ev.id)) index.set(it.ev.id, []); index.get(it.ev.id).push({ s, sys, si, it, b }); } }))));
  host.querySelectorAll('.klingt').forEach(e => e.classList.remove('klingt')); lit.clear();
  const kind = L.oneLine.join();
  if (kind !== viewKind) { viewKind = kind; idle(); }
  hover = null; layer('maus'); // die Vorschau gilt erst wieder, wenn sich der Zeiger bewegt
  size();
  paint();
}

const REAL = 210 * (96 / 25.4); // Breite in Originalgröße
/** Ohne eigene Zoomstufe: ganzes Blatt, wenn genug Platz ist, sonst nur der Notenspiegel ohne Ränder. */
export function sheetWidth() {
  if (app.prefs.zoom) return REAL * app.prefs.zoom;
  const page = pult.clientWidth - 44, m = app.score.page.margin;
  return page >= 740 ? Math.min(page, 1180) : clamp(((pult.clientWidth - 20) * 210) / (212 - 2 * m), 700, 860);
}
function size() {
  if (!app.score) return;
  const w = Math.round(sheetWidth());
  for (const s of host.children) if (s.style.width !== w + 'px') { s.style.width = w + 'px'; s.style.height = Math.round((w * 297) / 210) + 'px'; }
  $('zoom').textContent = Math.round((w / REAL) * 100) + ' %';
  // passt das Blatt nicht ganz hinein, beginnt die Ansicht am Notenspiegel statt am Papierrand
  if (w > pult.clientWidth - 30 && pult.dataset.breite !== String(w)) { pult.dataset.breite = w; pult.scrollLeft = host.firstElementChild.offsetLeft + ((app.score.page.margin - 1) * w) / 210 - 6; }
}

/** Füllt eine Ebene über dem Blatt; parts: Seite → SVG-Text */
function layer(name, parts = {}) { if (name === 'maus') host.classList.toggle('mit-geist', app.mode === 'noten' && Object.keys(parts).length > 0); for (const s of host.children) { const g = s.querySelector('.ueber.' + name), t = parts[s.dataset.seite] || ''; if (g.dataset.leer !== '1' || t) { g.innerHTML = t; g.dataset.leer = t ? '0' : '1'; } } }
const inStaff = (sys, si, body) => `<g transform="translate(${sys.x} ${sys.staves[si]}) scale(${sys.sp})">${body}</g>`;

/** Farbe für Markiertes, dazu Eingabemarke und Rotstift. */
function paint() {
  host.querySelectorAll('.an').forEach(e => e.classList.remove('an'));
  host.querySelectorAll('.inhalt .vor').forEach(e => e.classList.remove('vor'));
  if (app.sel) for (const id of app.sel.ids) host.querySelectorAll(`.inhalt [data-e="${CSS.escape(id)}"]`).forEach(g => { (app.sel.k !== null && g.classList.contains('note') ? g.querySelectorAll(`[data-h="${app.sel.k}"]`) : [g]).forEach(x => x.classList.add('an')); });
  if (app.trial) host.querySelectorAll(`.inhalt [data-e="${CSS.escape(app.trial.id)}"]`).forEach(g => g.classList.add('vor'));
  if (app.chord) host.querySelectorAll(`.inhalt [data-c="${CSS.escape(app.chord)}"]`).forEach(g => g.classList.add('an'));
  fixed();
}

/** Eingabemarke: Dreieck und Strich durch das System */
const caret = (x, si, cls = 'eingabe') => { const h = app.L.oneLine[si] ? 4.7 : 6.6; return `<path class="marke-t ${cls}" d="M${(x + HALF - 0.55).toFixed(3)}-2.1h1.1l-.47.75v${h}h-.16v-${h}z"/>`; };

/** Klaviatur: unter der Zeile ein Lineal mit den Rasterpositionen des Taktes und der Länge der Note. */
function ruler(add) {
  const { trial, sel, L } = app, f = sel?.ids.length === 1 ? S.findEvent(app.score, sel.ids[0]) : trial && S.findEvent(trial.score, trial.id);
  const si = f ? f.si : app.cursor.si, t = f ? f.ev.t : app.cursor.t, w = where(t);
  if (!w || w.sys.staves[si] === undefined) return;
  const free = (L.oneLine[si] ? 4.5 : 6) - (app.score.page.count && si === L.oneLine.length - 1 ? 0.75 : 0), y = w.sys.texts.some(t => t.si === si) ? Math.min(free, w.sys.lyricY[si] - 2) : free, beats = meterOf(w.m.time).beats.map(b => b + w.m.origin);
  let ticks = '';
  for (const p of stops(app.score.staves[si], w.m, { raster: app.prefs.raster, trip: app.tool.trip && !sel, base: app.tool.base })) { const k = beats.includes(p) ? 0.5 : 0.28; ticks += `M${(colX(w.b, w.m, p) + HALF).toFixed(3)} ${y - k}v${2 * k}`; }
  add(w.sys.page, inStaff(w.sys, si, `<path class="lineal teile" d="${ticks}"/>`));
  if (!f) { add(w.sys.page, inStaff(w.sys, si, caret(w.x, si))); return; }
  const end = t + f.ev.d;
  for (const sys of L.systems) for (const b of sys.bars) {
    const m = L.measures[b.i], a = Math.max(t, m.t), z = Math.min(end, m.t + m.len);
    if (z <= a) continue;
    const x0 = a === t ? colX(b, m, a) + HALF : b.left, x1 = z < end ? b.x2 : z === m.t + m.len ? b.x1 - 0.1 : colX(b, m, z) + HALF - 0.45;
    add(sys.page, inStaff(sys, si, `<path class="lineal dauer${sel ? '' : ' vor'}" d="M${x0.toFixed(3)} ${y}H${Math.max(x0 + 0.3, x1).toFixed(3)}"/>${z === end && sel ? `<path class="lineal ende" d="M${Math.max(x0 + 0.3, x1).toFixed(3)} ${y - 0.62}v1.24"/>` : ''}`));
  }
}

const RING = 'M-1 .1C-1.12-.85-.35-1.16.2-1.08 1-1 1.2-.3 1.04.28.86.95.1 1.16-.42 1.02-.98.86-1.16.3-1-.3-.86-.78-.4-1.1.12-1.14';
/** Wellenlinie wie mit dem Rotstift */
function wave(x0, x1, y) {
  const n = Math.max(2, Math.round((x1 - x0) / 1.4)), w = (x1 - x0) / n;
  let d = `M${x0} ${y}`;
  for (let i = 0; i < n; i++) d += `q${w / 2} ${i % 2 ? 0.75 : -0.75} ${w} 0`;
  return `<path class="rotstift" d="${d}"/>`;
}
function fixed() {
  const L = app.L, out = {};
  if (!L) return;
  const add = (page, s) => { out[page] = (out[page] || '') + s; };
  if (app.kb.on) { if (!spieler.on) ruler(add); }
  else if (app.mode === 'noten' && !spieler.on) {
    const c = where(app.cursor.t);
    if (c && c.sys.staves[app.cursor.si] !== undefined) add(c.sys.page, inStaff(c.sys, app.cursor.si, caret(c.x, app.cursor.si)));
  }
  const open = app.open && app.panel === 'pruefung';
  const seen = new Set();
  for (const f of app.found) {
    if (f.level === 'tipp' && !open) continue;
    const e = f.ev && index.get(f.ev)?.[0];
    if (e && !seen.has(f.ev)) {
      seen.add(f.ev);
      const h = e.it.heads[f.k ?? 0] || e.it.heads[0], y0 = e.it.yHi ?? 2, y1 = e.it.yLo ?? 2, cy = f.k !== undefined && h ? h.y : (y0 + y1) / 2, ry = f.k !== undefined ? 1.15 : (y1 - y0) / 2 + 1.15;
      add(e.sys.page, inStaff(e.sys, e.si, `<path class="rotstift" vector-effect="none" d="${RING}" transform="translate(${e.it.x + e.it.hw / 2} ${cy}) scale(1.75 ${ry * 1.15})"/>`));
    } else if (f.chord && !seen.has(f.chord)) {
      seen.add(f.chord);
      const c = app.score.chords.find(x => x.id === f.chord), w = c && where(c.t);
      if (w) add(w.sys.page, inStaff(w.sys, 0, wave(w.x - 0.6, w.x + 2.4, (w.sys.chordY - w.sys.staves[0]) / w.sys.sp + 1.15)));
    } else if (f.bar !== undefined && !f.ev && !f.chord && !seen.has('b' + f.bar)) {
      seen.add('b' + f.bar);
      const sys = L.systems.find(s => s.bars.some(b => b.i === f.bar)), b = sys?.bars.find(x => x.i === f.bar);
      if (b) add(sys.page, inStaff(sys, sys.staves.length - 1, wave(b.x0 + 0.4, b.x1 - 0.4, 5.3)));
    }
  }
  layer('fest', out);
}

// ---------------------------------------------------------------- Ort und Zeit

/** x (in Zwischenräumen, linke Kopfkante) der Zeit t in einem Takt */
function colX(b, m, t) {
  const c = b.cols, end = m.t + m.len;
  if (t <= c[0][0]) return c[0][1];
  for (let i = 0; i < c.length; i++) { const [t0, x0] = c[i], [t1, x1] = c[i + 1] || [end, b.x1]; if (t < t1) return x0 + ((t - t0) / (t1 - t0)) * (x1 - x0); }
  return b.x1;
}
/** System, Takt und x zu einer Zeit */
function where(t) {
  const L = app.L, m = S.measureAt(L.measures, t), sys = L.systems.find(s => s.bars.some(b => b.i === m.i));
  if (!sys) return null;
  const b = sys.bars.find(x => x.i === m.i);
  return { sys, b, m, x: colX(b, m, t) };
}

/** Wo eine Note auf dem Blatt steht: { sys, si, it, svg } */
export function spotOf(id) { const x = index.get(id)?.[0]; return x && { sys: x.sys, si: x.si, it: x.it, svg: host.children[x.sys.page] }; }

/** Übersetzt einen Bildschirmpunkt in System, Takt und Notenzeile. */
function locate(e) {
  const svg = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.blatt') || e.target.closest?.('.blatt');
  if (!svg) return null;
  const r = svg.getBoundingClientRect(), page = +svg.dataset.seite, x = ((e.clientX - r.left) * 210) / r.width, y = ((e.clientY - r.top) * 297) / r.height;
  let best = null;
  for (const sys of app.L.systems) if (sys.page === page) sys.staves.forEach((top, si) => { const d = Math.max(top - y, y - top - 4 * sys.sp, 0) / sys.sp; if (!best || d < best.d) best = { d, sys, si }; });
  if (!best) return null;
  const { sys, si } = best, lx = (x - sys.x) / sys.sp, ly = (y - sys.staves[si]) / sys.sp;
  const b = sys.bars.find(k => lx < k.x2) || sys.bars.at(-1), clef = CLEFS[app.score.staves[si].clef];
  return { svg, page, d: best.d, sys, si, lx, ly, b, m: app.L.measures[b.i], clef, dia: clef.topDia - Math.round(ly * 2), head: lx < sys.bars[0].x0 - 0.5 };
}
/** Notenkopf unter dem Zeiger */
function headAt(l) {
  let best = null;
  for (const b of l.sys.bars) for (const it of app.L.parts[l.si][b.i].items) {
    if (it.kind !== 'note') continue;
    if (app.L.oneLine[l.si]) { const dx = Math.abs(l.lx - it.x - it.hw / 2); if (dx < it.hw * 0.75 && Math.abs(l.ly - 2) < 3.2 && (!best || dx < best.d)) best = { d: dx, it, k: 0, one: true }; continue; }
    for (const hd of it.heads) { const dx = Math.abs(l.lx - (it.x + hd.x + it.hw / 2)), dy = Math.abs(l.ly - hd.y); if (dx < it.hw * 0.62 && dy < 0.5 && (!best || dx + dy < best.d)) best = { d: dx + dy, it, k: hd.k }; }
  }
  return best;
}

/** Alle Stellen eines Taktes, an die der nächste Klick etwas setzen könnte. */
function spots(l) {
  const { tool, score } = app, { b, m, si } = l, items = app.L.parts[si][b.i].items, out = [], val = WHOLE / tool.base, X = t => colX(b, m, t) + HALF;
  const add = (t, group) => { if (!out.some(o => o.t === t && o.kind === 'neu')) out.push({ kind: 'neu', t, x: X(t), group }); };
  const gaps = [];
  let g = null;
  for (const it of items) {
    if (it.kind === 'note') {
      g = null;
      out.push({ kind: 'dazu', t: it.ev.t, x: it.x + it.hw / 2, ev: it.ev, it });
      if (tool.insert && it.first && !it.group) out.push({ kind: 'neu', vor: true, t: it.t, x: it.x - it.left - 0.7 });
      continue;
    }
    if (g && g.group === it.group) g.b = it.t + it.d; else gaps.push((g = { a: it.t, b: it.t + it.d, group: it.group || null, starts: [] }));
    g.starts.push(it.t);
  }
  for (const gap of gaps) {
    if (gap.group) { const r = gap.group.r, st = Math.min(r.d / r.n, (val * r.m) / r.n); for (let t = r.t; t < gap.b; t += st) if (t >= gap.a) add(t); continue; }
    if (tool.trip) {
      const R = 2 * val, end = m.t + m.len, first = m.origin + Math.ceil((gap.a - m.origin) / R) * R;
      const put = r0 => { for (let j = 0; j < 3; j++) add(r0 + (j * R) / 3, { t: r0, d: R, n: 3, m: 2 }); };
      let any = false;
      for (let r0 = first; r0 < gap.b && r0 + R <= end; r0 += R) { put(r0); any = true; }
      if (!any && gap.a + R <= end) put(gap.a);
      continue;
    }
    const st = Math.min(val, meterOf(m.time).unit);
    for (let t = m.origin + Math.ceil((gap.a - m.origin) / st) * st; t < gap.b; t += st) add(t);
    for (const t of gap.starts) add(t);
  }
  return out;
}
function nearestSpot(l) {
  let best = null;
  for (const c of spots(l)) { const dx = Math.abs(c.x - l.lx), d = c.kind === 'dazu' ? (dx < 0.95 ? dx * 0.4 : dx + 0.3) : dx; if (!best || d < best.d) best = { ...c, d }; }
  return best;
}

/** Rasterposition, die dem Zeiger am nächsten liegt (Klaviatur) */
function nearestStop(l) {
  if (l.head || l.ly < -5 || l.ly > 10) return null;
  let best = null;
  for (const t of stops(app.score.staves[l.si], l.m, { raster: app.prefs.raster, trip: app.tool.trip, base: app.tool.base })) { const d = Math.abs(colX(l.b, l.m, t) + HALF - l.lx); if (!best || d < best.d) best = { t, d }; }
  return best.t;
}

/** Tonhöhe für eine Note, die nur als Rhythmus gesetzt wird: nächster Akkordton, sonst wie die Note davor. */
function rhythmPitch(si, t) {
  const st = app.score.staves[si];
  if (st.clef === 'rhythmus') return { ...RHYTHM_PITCH };
  const before = st.events.filter(e => e.p.length && e.t < t).at(-1), ref = before ? before.p.at(-1) : fromDia(CLEFS[st.clef].topDia - 4), ch = parseChord(S.chordAt(app.score, t)?.c || '');
  if (!ch.ok || ch.nc) return before ? { s: ref.s, a: ref.a, o: ref.o } : { ...ref, a: S.alterAt(app.score, st, app.L.measures, t, ref.s, ref.o) };
  let best = null;
  for (let d = dia(ref) - 4; d <= dia(ref) + 4; d++) { const q = fromDia(d), tone = ch.tones.find(x => x.s === q.s); if (tone && (!best || Math.abs(d - dia(ref)) < Math.abs(dia(best) - dia(ref)))) best = { ...q, a: tone.a }; }
  return best || ref;
}

/** Was der Klick an dieser Stelle setzen würde. */
function planNote(l) {
  if (l && !l.head && app.L.oneLine[l.si]) {
    if (l.ly < -4 || l.ly > 8) return null;
    const c = nearestSpot(l);
    if (!c || (c.kind === 'dazu' && !app.tool.rest)) return null;
    const p = rhythmPitch(l.si, c.t);
    return { ...c, si: l.si, sys: l.sys, b: l.b, m: l.m, clef: l.clef, p, now: p.a, rest: app.tool.rest, one: true };
  }
  if (!l || l.head || l.ly < -6.6 || l.ly > 10.6) return null;
  const c = nearestSpot(l), { tool, score } = app;
  if (!c) return null;
  const staff = score.staves[l.si], p = fromDia(l.dia);
  const now = S.alterAt(score, staff, app.L.measures, c.t, p.s, p.o);
  p.a = tool.alter ?? now;
  if (midi(p) < 12 || midi(p) > 115) return null;
  return { ...c, si: l.si, sys: l.sys, b: l.b, m: l.m, clef: l.clef, p, now, rest: tool.rest };
}

// ---------------------------------------------------------------- Vorschau (Blaustift)

let hover = null;
const REST = { 1: 'restWhole', 2: 'restHalf', 4: 'restQuarter', 8: 'rest8th', 16: 'rest16th', 32: 'rest32nd', 64: 'rest64th' };
function ghost(c) {
  const pen = new Pen(), { tool } = app, add = c.kind === 'dazu' && !c.rest, base = add ? c.it.base : tool.base, dots = add ? 0 : tool.dots, head = headGlyph(base, c.one && app.L.slash), hw = glyphWidth(head), x = c.x - Math.min(hw, 1.3) / 2, y = c.one ? 2 : (c.clef.topDia - dia(c.p)) / 2;
  const chord = parseChord(S.chordAt(app.score, c.t)?.c || ''), role = chord.ok && !chord.nc ? roleOf(chord, midi(c.p)) : null;
  let hints = '';
  if (tool.hints && chord.ok && !chord.nc && !c.rest && !c.one) for (let d = c.clef.topDia - 11; d <= c.clef.topDia + 3; d++) { const q = fromDia(d); if (chord.tones.some(t => t.s === q.s)) hints += `<circle cx="${(x - 0.75).toFixed(2)}" cy="${(c.clef.topDia - d) / 2}" r=".17"/>`; }
  if (c.rest) pen.glyph(REST[base], x, base === 1 && !c.one ? 1 : 2);
  else {
    if (y >= 5) for (let k = 5; k <= y; k++) pen.line(x - 0.36, k, x + hw + 0.36, k, 0.16);
    if (y <= -1) for (let k = -1; k >= y; k--) pen.line(x - 0.36, k, x + hw + 0.36, k, 0.16);
    pen.glyph(head, x, y);
    if (c.p.a !== c.now) { const n = { '-2': 'accidentalDoubleFlat', '-1': 'accidentalFlat', 0: 'accidentalNatural', 1: 'accidentalSharp', 2: 'accidentalDoubleSharp' }[c.p.a]; pen.glyph(n, x - glyphWidth(n) - 0.2, y); }
    for (let i = 0; i < dots; i++) pen.glyph('augmentationDot', x + hw + 0.35 + i * 0.5, Number.isInteger(y) ? y - 0.5 : y);
    if (base > 1 && !add) {
      const st = styleOf(app.L.style), up = y > 2 || c.one, d = up ? 1 : -1, [ax, ay] = anchor(head, up ? 'stemUpSE' : 'stemDownNW'), sx = x + (up ? ax - st.stem / 2 : st.stem / 2), n = Math.log2(base) - 2;
      let tip = up ? Math.min(y - 3.5, 2) : Math.max(y + 3.5, 2);
      if (n > 0 && st.straight) for (let i = 0; i < n; i++) { const fy = tip + d * i * st.step; pen.path(['M', sx, fy, 'L', sx + 1, fy + d * 0.92, 'L', sx + 1, fy + d * (0.92 + st.beam), 'L', sx, fy + d * (st.beam + 0.08), 'Z']); }
      else if (n > 0) { const f = { 8: 'flag8th', 16: 'flag16th', 32: 'flag32nd', 64: 'flag64th' }[base] + (up ? 'Up' : 'Down'); pen.glyph(f, sx - st.stem / 2, tip); tip -= anchor(f, up ? 'stemUpNW' : 'stemDownSW')[1]; }
      pen.line(sx, y - ay, sx, tip, st.stem);
    }
    if (tool.trip && !add) pen.glyph('tuplet3', x + 0.25, y > 2 ? Math.min(y - 3.5, 2) - 0.4 : -1);
  }
  const name = c.rest || c.one ? '' : pitchName(c.p), w = name.length * 1.05 + 0.7, ly = y - 1.9;
  const tag = name ? `<g transform="translate(${x + hw + 1.1} ${ly})"><rect y="-1.45" width="${w}" height="2" rx=".3" fill="var(--papier)" opacity=".92"/><text x=".35" font-family="Fira Sans NB" font-weight="600" font-size="1.75">${name}</text></g>` : '';
  layer('maus', { [c.sys.page]: inStaff(c.sys, c.si, `<g class="geist${tool.hints && chord.ok && !chord.nc && !role && !c.rest && !c.one ? ' fremd' : ''}">${hints}${itemsSVG(pen.out, styleOf(app.L.style).id)}${tag}</g>`) });
  status(describe(c, chord, role));
}
function describe(c, chord, role) {
  const { tool, score } = app, at = cap(spotName(c.m, c.t));
  if (c.kind === 'dazu' && !c.rest) return [pitchName(c.p), tr('kommt zum Akkord dazu. {ort}', { ort: at })];
  const v = valueName({ base: tool.base, dots: tool.dots }), staff = score.staves[c.si], group = c.group || S.tupletAt(staff, c.t);
  let d = valueTicks(tool.base, tool.dots); if (group) d = (d * group.m) / group.n;
  const end = c.t + d, over = staff.events.filter(e => e.p.length && e.t < end && e.t + e.d > c.t && e.t >= c.t).length, extra = [];
  if (group) extra.push(tr('Triole'));
  if (!group && end > c.m.t + c.m.len) extra.push(tr('wird über den Taktstrich gebunden'));
  if (over && !tool.insert) extra.push(tn(over, 'ersetzt eine Note', 'ersetzt {n} Noten'));
  if (over && tool.insert) extra.push(tr('schiebt die folgenden Noten weiter'));
  if (chord.ok && !chord.nc && !c.rest && !c.one) extra.push(tr(role ? '{rolle} von {chord}' : 'kein Ton von {chord}', { rolle: role, chord: chordName(chord, score.page.naming) }));
  const more = extra.join(', ');
  return [c.rest ? 'Pause' : c.one ? 'Schlag' : pitchName(c.p), `${v}. ${at}${more ? '. ' + more[0].toUpperCase() + more.slice(1) : ''}`];
}
export function status(t) {
  const o = $('status');
  if (Array.isArray(t)) { const b = document.createElement('b'); b.textContent = cap(words(t[0])); o.replaceChildren(b, ' ' + words(t[1])); } else o.textContent = cap(words(t || ''));
}
function idle() {
  const { score, sel, mode, chord } = app;
  if (app.kb.on && mode === 'noten' && !chord) return status(app.kb.text());
  if (sel) {
    const f = S.findEvent(score, sel.ids[0]), m = S.measureAt(app.L.measures, f.ev.t);
    if (sel.ids.length > 1) return status([tr('{n} Noten markiert.', { n: sel.ids.length }), 'Pfeiltasten verschieben, Entf löscht, Strg+C kopiert.']);
    return status([(sel.k === null ? f.ev.p : [f.ev.p[sel.k]]).map(pitchName).join(' ') || 'Pause', tr('markiert. {ort}. Notenwert oder Vorzeichen anklicken, um sie zu ändern.', { ort: cap(spotName(m, f.ev.t)) })]);
  }
  if (chord) return status('Akkord markiert. Entf löscht ihn.');
  status({ noten: app.L.oneLine[app.cursor.si] ? (touch ? 'Notenwert wählen und auf die Linie tippen.' : 'Notenwert wählen und auf die Linie klicken. Mit der Tastatur: Eingabetaste setzt einen Schlag, 0 eine Pause, 1 bis 6 wählt den Wert.') : touch ? 'Notenwert wählen und auf die Zeile tippen. Gedrückt halten zeigt eine Vorschau, dann verschieben.' : 'Notenwert wählen und auf die Zeile klicken. Mit der Tastatur: C D E F G A H setzt Noten, 1 bis 6 wählt den Wert.', akkorde: 'Auf eine Zählzeit klicken, um dort einen Akkord zu setzen.', text: lyricHint(), zeichen: signHint(), takte: barHint() }[mode]);
}

function zone(l) { // Akkord- und Taktmodus: Fläche unter dem Zeiger
  if (!l || l.d > 13) return null;
  if (app.mode === 'takte') return { l, x0: l.b.i === l.sys.bars[0].i ? 0 : l.b.left, x1: l.b.x2, y0: -0.6, bar: l.b.i };
  const mt = meterOf(l.m.time), m = l.m, ts = new Set();
  for (const b of mt.beats) { const t = m.origin + b; if (t >= m.t && t < m.t + m.len) ts.add(t); }
  for (const bars of app.L.parts) for (const it of bars[l.b.i].items) if (it.kind === 'note' && it.first && it.t < m.t + m.len) ts.add(it.t);
  for (const c of app.score.chords) if (c.t >= m.t && c.t < m.t + m.len) ts.add(c.t);
  const list = [...ts].sort((a, b) => a - b).map(t => [t, colX(l.b, m, t)]);
  let k = 0;
  list.forEach(([, x], i) => { if (Math.abs(x + HALF - l.lx) < Math.abs(list[k][1] + HALF - l.lx)) k = i; });
  return { l, t: list[k][0], x0: list[k][1] - 0.35, x1: (list[k + 1]?.[1] ?? l.b.x1) - 0.35, y0: (l.sys.chordY - l.sys.staves[0]) / l.sys.sp - 2.2 };
}
function drawZone(z) {
  if (!z) return layer('maus');
  const { l } = z, y1 = (l.sys.staves.at(-1) - l.sys.staves[0]) / l.sys.sp + 4.6;
  layer('maus', { [l.sys.page]: inStaff(l.sys, 0, `<rect class="zone" x="${z.x0}" y="${z.y0}" width="${Math.max(1.6, z.x1 - z.x0)}" height="${y1 - z.y0}"/>`) });
}

function show(e) {
  const l = locate(e), chordEl = e.target.closest?.('[data-c]');
  const blatt = e.target.closest?.('.blatt');
  blatt?.classList.remove('frei');
  hover = null;
  if (!l || spieler.on) { layer('maus'); return idle(); }
  if (chordEl && app.mode !== 'takte') { layer('maus'); const c = app.score.chords.find(x => x.id === chordEl.dataset.c); return status([chordName(parseChord(c?.c || ''), app.score.page.naming), 'anklicken zum Anhören und Ändern.']); }
  if (app.mode === 'noten') {
    const on = headAt(l);
    if (on && on.it.ev.id !== app.trial?.id && !app.tool.rest) { layer('maus'); const p = on.it.ev.p[on.k]; return status(on.one ? ['Schlag', 'anklicken zum Anhören und Markieren.'] : [pitchName(p), 'anklicken zum Anhören und Markieren, ziehen zum Verschieben.']); }
    if (app.kb.on) { // hier verlegt ein Klick nur die Eingabestelle, den Ton gibt die Klaviatur
      const t = nearestStop(l);
      if (t === null) { layer('maus'); return idle(); }
      layer('maus', { [l.sys.page]: inStaff(l.sys, l.si, caret(colX(l.b, l.m, t), l.si, 'ziel')) });
      return status([spotName(l.m, t), 'anklicken, um hier weiterzuspielen.']);
    }
    hover = planNote(l);
    if (!hover) { layer('maus'); return idle(); }
    blatt?.classList.add('frei');
    return ghost(hover);
  }
  if (app.mode === 'text') {
    const n = noteNear(l, 14), y = n && l.sys.lyricY[l.si] + app.tool.verse * lyricStep(app.L.style);
    layer('maus', n ? { [l.sys.page]: inStaff(l.sys, l.si, `<rect class="zone" x="${n.it.x - 0.7}" y="${y - 1.75}" width="${n.it.hw + 1.4}" height="2.3"/>`) } : {});
    return status(lyricHint());
  }
  if (app.mode === 'zeichen') { const n = noteNear(l); layer('maus', n ? { [l.sys.page]: inStaff(l.sys, l.si, `<rect class="zone" x="${n.it.x - 0.5}" y="${Math.min(-0.5, n.it.yHi - 1)}" width="${n.it.hw + 1}" height="${Math.max(4.5, n.it.yLo + 1) - Math.min(-0.5, n.it.yHi - 1)}"/>`) } : {}); return status(signHint()); }
  const z = zone(l);
  drawZone(z);
  if (!z) return idle();
  hover = z;
  status(app.mode === 'takte' ? barHint(l.m) : [spotName(l.m, z.t), 'anklicken, um hier einen Akkord zu setzen.']);
}
function noteNear(l, far = 7) {
  if (!l || l.d > far) return null;
  let best = null;
  for (const it of app.L.parts[l.si][l.b.i].items) if (it.kind === 'note') { const d = Math.abs(it.x + it.hw / 2 - l.lx); if (d < 1.6 && (!best || d < best.d)) best = { d, it }; }
  return best;
}

// ---------------------------------------------------------------- Zeiger

function pointer() {
  let down = null, hold = 0, moved = false;
  const clear = () => { layer('maus'); host.querySelectorAll('.frei').forEach(x => x.classList.remove('frei')); hover = null; idle(); };
  host.addEventListener('pointermove', e => {
    if (down?.drag) return drag(e);
    if (e.pointerType === 'touch') { if (down?.held) show(e); return; }
    show(e);
  });
  host.addEventListener('pointerleave', e => { if (!down?.drag) clear(e); });
  host.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    const l = locate(e);
    moved = false;
    down = { x: e.clientX, y: e.clientY, l, type: e.pointerType, held: false };
    if (!l) return;
    const at = app.mode === 'noten' && !app.tool.rest && !e.target.closest('[data-c]') && headAt(l), on = at && at.it.ev.id !== app.trial?.id ? at : null;
    if (on && !on.one && e.pointerType !== 'touch') { down.drag = { id: on.it.ev.id, k: on.k, dia: on.it.heads.find(x => x.k === on.k).dia, clef: l.clef, sys: l.sys, si: l.si, rect: l.svg.getBoundingClientRect() }; host.setPointerCapture(e.pointerId); }
    if (e.pointerType === 'touch') { clearTimeout(hold); hold = setTimeout(() => { if (down) { down.held = true; show(e); navigator.vibrate?.(8); } }, 230); }
  });
  // Nach kurzem Halten folgt die Vorschau dem Finger, das Blatt scrollt dann nicht mit
  host.addEventListener('touchmove', e => { if (down?.held && e.cancelable) e.preventDefault(); else clearTimeout(hold); }, { passive: false });
  host.addEventListener('pointercancel', () => { clearTimeout(hold); down = null; clear(); });
  host.addEventListener('pointerup', e => {
    clearTimeout(hold);
    const d = down; down = null;
    app.merge = null;
    if (!d) return;
    if (d.drag && moved) { select([d.drag.id], pitchIndex(d.drag)); return; }
    if (!d.held && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    if (e.pointerType === 'touch') show(e);
    click(e);
    if (e.pointerType === 'touch') layer('maus');
  });
  host.addEventListener('contextmenu', e => { if (down?.held || e.pointerType === 'touch') e.preventDefault(); });
  const pitchIndex = g => { const f = S.findEvent(app.score, g.id), k = f ? f.ev.p.findIndex(p => dia(p) === g.dia) : -1; return k >= 0 && f.ev.p.length > 1 ? k : null; };

  function drag(e) {
    const g = down.drag, y = ((e.clientY - g.rect.top) * 297) / g.rect.height, target = g.clef.topDia - Math.round(((y - g.sys.staves[g.si]) / g.sys.sp) * 2);
    if (!moved && Math.abs(e.clientY - down.y) < 4) return;
    if (target === g.dia) return;
    const f = S.findEvent(app.score, g.id), k = f?.ev.p.findIndex(p => dia(p) === g.dia);
    if (!f || k < 0) return;
    const ok = edit(s => (S.movePitch(s, g.id, k, target - g.dia) ? undefined : false), { merge: 'ziehen' + g.id });
    if (ok === false) return;
    moved = true;
    g.dia = target;
    const p = S.findEvent(app.score, g.id).ev.p.find(x => dia(x) === target);
    app.sel = { ids: [g.id], k: null };
    paint();
    if (p) { hearPitch(p, g.si); status([pitchName(p), 'loslassen zum Übernehmen.']); }
  }

  pult.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); emit('zoom', Math.exp(-e.deltaY * 0.0022)); }, { passive: false });
}

function click(e) {
  pult.focus({ preventScroll: true });
  if (spieler.on) return;
  const chordEl = e.target.closest?.('[data-c]');
  if (e.target.closest?.('.titel')) { openPanel('stueck'); $('f-title')?.focus(); return; }
  const l = locate(e);
  if (chordEl && app.mode !== 'takte') {
    const c = app.score.chords.find(x => x.id === chordEl.dataset.c);
    selectChord(c.id); hearChord(c.c, c.grip); openChord(c.t, chordEl.getBoundingClientRect());
    return;
  }
  if (!l) return select(null);
  if (app.mode === 'noten') {
    const on = headAt(l);
    if (on && on.it.ev.id === app.trial?.id) return;
    if (on && !app.tool.rest) {
      const id = on.it.ev.id;
      if (e.shiftKey && app.sel) return selectRange(app.sel.ids[0], id);
      select([id], on.it.ev.p.length > 1 && !on.one ? on.k : null);
      app.cursor = { si: l.si, t: on.it.ev.t };
      fixed(); idle();
      hearEvent(id, on.it.ev.p.length > 1 && !on.one ? on.k : null);
      return;
    }
    if (app.kb.on) { const t = nearestStop(l); layer('maus'); if (t !== null) app.kb.jump(l.si, t); return; }
    const c = planNote(l);
    if (!c) return select(null);
    put(c);
    return;
  }
  if (app.mode === 'text') { const y = e.target.closest?.('.silbe'), n = noteNear(l, 14); if (y) openAt(y.dataset.e, +y.dataset.v); else if (n) openAt(n.it.ev.id); else closeLyric(); return; }
  if (app.mode === 'zeichen') { const n = noteNear(l); if (n) { const id = n.it.ev.id; applySign(id); hearEvent(id); status(signHint()); } return; }
  const z = zone(l);
  if (!z) return;
  if (app.mode === 'takte') return applyBar(l.b.i, rectOf(l.sys, z.x0, z.x1));
  openChord(z.t, rectOf(l.sys, z.x0, z.x1));
}
function rectOf(sys, x0, x1) {
  const r = host.children[sys.page].getBoundingClientRect(), k = r.width / 210, left = r.left + (sys.x + x0 * sys.sp) * k, top = r.top + sys.staves[0] * k - 10;
  return { left, top, width: (x1 - x0) * sys.sp * k, bottom: r.top + (sys.staves.at(-1) + 4.6 * sys.sp) * k };
}
/** Bildschirmrechteck zu einer Zeit, für Aufklappfenster */
export function rectAt(t) { const w = where(t); return w && rectOf(w.sys, w.x - 0.4, w.x + 2); }

/** Setzt, was planNote vorgeschlagen hat. */
function put(c) {
  const { tool } = app;
  let id = null;
  const r = edit(s => {
    if (c.kind === 'dazu' && !c.rest) { const ev = S.addPitch(s, c.ev.id, c.p); if (!ev) return false; id = ev.id; return undefined; }
    id = S.place(s, c.si, { t: c.t, group: c.group }, { base: tool.base, dots: tool.dots }, c.rest ? [] : [c.p], { insert: tool.insert }).id;
  });
  if (r === false) { hearEvent(c.ev.id); say(tr('{note} steht hier schon.', { note: pitchName(c.p) })); return; }
  placed(id, c.si, c.rest, c.kind === 'dazu' && !c.rest);
}
/** Nach dem Setzen: Marke weiterrücken (bei Akkordtönen bleibt sie, wo sie war), vorspielen. */
function placed(id, si, rest, stay = false) {
  const f = S.findEvent(app.score, id);
  if (!f) return;
  app.sel = null; app.chord = null;
  if (!stay || si !== app.cursor.si) app.cursor = { si, t: f.ev.t + f.ev.d };
  app.last = rest ? null : id;
  if (app.tool.rest || app.tool.alter !== null) { app.tool.rest = false; app.tool.alter = null; }
  emit('select'); emit('tool');
  if (!rest && app.prefs.vorspielen) hearEvent(id);
  reveal(app.cursor.t);
  const m = S.measureAt(app.L.measures, f.ev.t);
  const one = app.L.oneLine[si];
  status([rest ? 'Pause' : one ? 'Schlag' : f.ev.p.map(pitchName).join(' '), tr('gesetzt in {ort}.', { ort: spotName(m, f.ev.t) }) + (rest || one ? '' : ' ' + tr('Pfeil auf und ab ändern die Höhe.'))]);
}

// ---------------------------------------------------------------- Tastatur-Aktionen

export function selectRange(a, b) {
  const x = S.findEvent(app.score, a), y = S.findEvent(app.score, b);
  if (!x || !y || x.si !== y.si) return select([b]);
  const [i, j] = [Math.min(x.ei, y.ei), Math.max(x.ei, y.ei)];
  select(x.staff.events.slice(i, j + 1).filter(e => e.p.length).map(e => e.id)); idle();
}
/** Setzt den Stammton step an die Eingabemarke, in der nächsten Lage zur vorigen Note. */
export function typeNote(step, { stack = false, alter = null } = {}) {
  const { cursor, tool, score } = app, st = score.staves[cursor.si], clef = CLEFS[st.clef];
  const near = (ref, s) => { const d = ref + mod(s - ref, 7); return d - ref > 3 ? d - 7 : d; };
  if (stack && app.last) {
    const f = S.findEvent(score, app.last), top = dia(f.ev.p.at(-1));
    const p = fromDia(top + (mod(step - top, 7) || 7));
    p.a = alter ?? tool.alter ?? S.alterAt(score, f.staff, app.L.measures, f.ev.t, p.s, p.o);
    if (edit(s => (S.addPitch(s, app.last, p) ? undefined : false)) !== false) placed(app.last, f.si, false, true);
    return;
  }
  const before = st.events.filter(e => e.p.length && e.t < cursor.t).at(-1) || st.events.find(e => e.p.length);
  const p = fromDia(near(before ? dia(before.p.at(-1)) : clef.topDia - 5, step));
  p.a = alter ?? tool.alter ?? S.alterAt(score, st, app.L.measures, cursor.t, p.s, p.o);
  write([p]);
}
export function typeRest() { write([]); }
/** Setzt eine Note, deren Höhe sich von selbst ergibt (Rhythmusansicht). */
export function typeBeat() { write([rhythmPitch(app.cursor.si, app.cursor.t)]); }
function write(ps) {
  const { cursor, tool } = app;
  let id;
  edit(s => {
    const v = WHOLE / tool.base, group = tool.trip && !S.tupletAt(s.staves[cursor.si], cursor.t) ? { t: cursor.t, d: 2 * v, n: 3, m: 2 } : null;
    id = S.place(s, cursor.si, { t: cursor.t, group }, { base: tool.base, dots: tool.dots }, ps, { insert: tool.insert }).id;
  });
  placed(id, cursor.si, !ps.length);
}
export function nudge(steps, how = 'stufe') {
  if (app.score.page.view === 'rhythmus') return say('In der Rhythmusansicht sind die Tonhöhen ausgeblendet. In der Notenansicht lassen sie sich ändern.');
  const ids = app.sel?.ids || (app.last ? [app.last] : []), k = app.sel?.k ?? null;
  if (!ids.length) return;
  const r = edit(s => { let any = false; for (const id of ids) if (S.movePitch(s, id, ids.length === 1 ? k : null, steps, how)) any = true; return any ? undefined : false; }, { merge: 'hoehe' + ids.join() });
  if (r === false) return say('Weiter geht es in diese Richtung nicht.');
  hearEvent(ids[0], ids.length === 1 ? k : null); idle();
}
export function remove() {
  if (app.chord) { const id = app.chord; edit(s => S.removeChord(s, id)); return idle(); }
  if (app.sel) {
    const { ids, k } = app.sel, first = S.findEvent(app.score, ids[0]);
    edit(s => { if (ids.length === 1 && k !== null) S.removePitch(s, ids[0], k); else for (const id of ids.slice().reverse()) S.removeEvent(s, id, { close: app.tool.insert }); });
    app.cursor = { si: first.si, t: first.ev.t };
    if (!(ids.length === 1 && k !== null)) app.sel = null;
    emit('select'); return idle();
  }
  const st = app.score.staves[app.cursor.si], e = st.events.filter(x => x.t < app.cursor.t).at(-1);
  if (!e) return;
  edit(s => S.removeEvent(s, e.id, { close: app.tool.insert }));
  app.cursor = { si: app.cursor.si, t: e.t }; app.last = null;
  emit('select'); idle();
}
export function walk(dir, extend = false) {
  const si = app.sel ? S.findEvent(app.score, app.sel.ids[0]).si : app.cursor.si, evs = app.score.staves[si].events.filter(e => e.p.length);
  if (!evs.length) return;
  const cur = app.sel ? evs.findIndex(e => e.id === app.sel.ids.at(dir > 0 ? -1 : 0)) : -1;
  const i = app.sel ? cur + dir : dir > 0 ? evs.findIndex(e => e.t >= app.cursor.t) : evs.findLastIndex(e => e.t < app.cursor.t);
  const e = evs[i];
  if (!e) { if (dir > 0 && app.sel) { const x = evs.at(-1); app.cursor = { si, t: x.t + x.d }; app.last = x.id; select(null); idle(); } return; }
  app.cursor = { si, t: e.t };
  if (extend && app.sel) select(dir > 0 ? [...app.sel.ids, e.id] : [e.id, ...app.sel.ids]); else select([e.id]);
  hearEvent(e.id); reveal(e.t); idle();
}
let clip = null;
export function copy() {
  if (!app.sel) return say('Zum Kopieren erst Noten markieren: erste anklicken, letzte mit Umschalt anklicken.');
  const fs = app.sel.ids.map(id => S.findEvent(app.score, id)), a = Math.min(...fs.map(f => f.ev.t)), b = Math.max(...fs.map(f => f.ev.t + f.ev.d));
  clip = S.copyRange(app.score, fs[0].si, a, b);
  say(tn(fs.length, 'Eine Note kopiert. Einfügen mit Strg+V an der Eingabemarke.', '{n} Noten kopiert. Einfügen mit Strg+V an der Eingabemarke.'));
}
export function paste() {
  if (!clip) return say('Es ist noch nichts kopiert.');
  const { si, t } = app.cursor;
  let ids;
  edit(s => { ids = S.pasteRange(s, si, t, clip); });
  app.cursor = { si, t: t + clip.d };
  app.last = ids.at(-1) || null; app.sel = null;
  emit('select'); reveal(app.cursor.t); idle();
}

// ---------------------------------------------------------------- Mitlaufen und Zeigen

/** Rollt so weit, dass die Zeile mit der Zeit t zu sehen ist. */
export function reveal(t, force = false) {
  const w = where(t);
  if (!w) return;
  const svg = host.children[w.sys.page];
  if (!svg) return;
  const r = svg.getBoundingClientRect(), p = pult.getBoundingClientRect(), k = r.height / 297, top = r.top + (w.sys.y + w.sys.top * w.sys.sp) * k, bottom = r.top + (w.sys.y + w.sys.bottom * w.sys.sp) * k;
  const x = r.left + (w.sys.x + w.x * w.sys.sp) * k, calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const dy = force || bottom > p.bottom - 12 || top < p.top + 4 ? top - p.top - Math.max(16, (p.height - (bottom - top)) / 3) : 0;
  const dx = x < p.left + 30 ? x - p.left - 90 : x > p.right - 40 ? x - p.right + 160 : 0;
  if (dy || dx) pult.scrollBy({ top: dy, left: dx, behavior: calm });
}
const lit = new Map();
let shown = -1;
function follow({ t, plan }) {
  const b = plan.bars.find(x => t >= x.at && t < x.end);
  if (!b) { layer('lauf'); shown = -1; return; }
  const tick = b.t + ((t - b.at) / (b.end - b.at)) * b.len, w = where(Math.min(tick, b.t + b.len - 1));
  if (!w) return;
  const y1 = (w.sys.staves.at(-1) - w.sys.staves[0]) / w.sys.sp + 5;
  layer('lauf', { [w.sys.page]: inStaff(w.sys, 0, `<rect class="marke-t" x="${(w.x + HALF - 0.09).toFixed(3)}" y="-1" width=".18" height="${y1 + 1}"/>`) });
  const s = app.L.systems.indexOf(w.sys);
  if (s !== shown) { shown = s; reveal(tick); }
  for (const n of plan.notes) {
    if (n.at > t) break;
    if (!n.ev && !n.chord) continue;
    const id = n.ev ? `[data-e="${CSS.escape(n.ev)}"]` : `[data-c="${CSS.escape(n.chord)}"]`;
    if (t < n.at + Math.max(n.dur, 0.12)) { if (!lit.has(id)) host.querySelectorAll('.inhalt ' + id).forEach(e => e.classList.add('klingt')); lit.set(id, n.at + Math.max(n.dur, 0.12)); }
  }
  for (const [id, end] of lit) if (t > end || t < end - 60) { host.querySelectorAll('.inhalt ' + id).forEach(e => e.classList.remove('klingt')); lit.delete(id); }
}
export { idle };
