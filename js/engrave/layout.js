// Notensatz: verteilt Takte auf Zeilen und Seiten und zeichnet alles.
//
// Waagrecht gilt: Jede Zeitposition eines Taktes ist eine Spalte. Zwischen Spalten liegt ein
// Mindestabstand (Köpfe, Vorzeichen, Punkte, Akkordsymbole dürfen sich nicht berühren) und ein
// Wunschabstand, der mit dem Notenwert wächst. Eine Zeile wird gestreckt, bis sie die Breite füllt.

import { Pen, anchor, capHeight, glyphBox, glyphWidth, textWidth, useStyle } from './pen.js';
import { chordWidth, drawChord, drawGrip, gripHeight, GRIP_W } from './symbols.js';
import { notate } from './notate.js';
import { gripsAt, measuresOf, voltaAt } from '../model/score.js';
import { styleOf } from './stile.js';
import { singable, verseCount } from '../model/liedtext.js';
import { countLabels, Q, WHOLE } from '../music/time.js';
import { keySteps, fromDia } from '../music/pitch.js';
import { CLEFS } from '../music/instruments.js';
import { parseChord } from '../music/chords.js';
import { voicings } from '../music/guitar.js';
import { t } from '../sprache.js';

export const PAGE = { w: 210, h: 297 };
const CHORD_SIZE = 2.55, COUNT_SIZE = 1.9;
export const LYRIC_SIZE = 2.2;
export const lyricStep = style => styleOf(style).lyricStep || 2.2; // Zeilenabstand der Strophen
const SLASH = { 1: 'noteheadSlashWhiteWhole', 2: 'noteheadSlashWhiteHalf' }, HEAD = { 1: 'noteheadWhole', 2: 'noteheadHalf' };
const REST = { 1: 'restWhole', 2: 'restHalf', 4: 'restQuarter', 8: 'rest8th', 16: 'rest16th', 32: 'rest32nd', 64: 'rest64th', 128: 'rest128th' };
const FLAG = { 8: 'flag8th', 16: 'flag16th', 32: 'flag32nd', 64: 'flag64th' };
const ACC = { '-2': 'accidentalDoubleFlat', '-1': 'accidentalFlat', 0: 'accidentalNatural', 1: 'accidentalSharp', 2: 'accidentalDoubleSharp' };
const DYN = { ppp: 'dynamicPPP', pp: 'dynamicPP', p: 'dynamicPiano', mp: 'dynamicMP', mf: 'dynamicMF', f: 'dynamicForte', ff: 'dynamicFF', fff: 'dynamicFFF', sfz: 'dynamicSforzato' };
const JUMP = { dc: 'D.C.', dcfine: 'D.C. al Fine', dccoda: 'D.C. al Coda', ds: 'D.S.', dsfine: 'D.S. al Fine', dscoda: 'D.S. al Coda' };
export const headGlyph = (base, slash = false) => (slash ? SLASH[base] || 'noteheadSlashHorizontalEnds' : HEAD[base] || 'noteheadBlack');

// Strichstärken des gewählten Stils, gesetzt am Anfang von layout()
let STYLE, STEM, LINE, LEDGER, THIN, THICK, BEAM, BEAM_STEP, BAR_W;
function adopt(name) {
  STYLE = useStyle(name);
  ({ stem: STEM, line: LINE, ledger: LEDGER, thin: THIN, thick: THICK, beam: BEAM, step: BEAM_STEP } = STYLE);
  BAR_W = { single: THIN, none: 0, double: THIN * 2 + 0.4, final: THIN + 0.4 + THICK, end: 0.7 + THIN + 0.4 + THICK, start: THICK + 0.4 + THIN + 0.7, endstart: 1.4 + THICK + 2 * THIN + 0.7 };
}
/** Gerade Fähnchen (Stil „Modern“) zeichnet der Editor selbst: Breite und Höhe eines Fähnchens */
const FLAG_W = 0.98, FLAG_H = 0.92;
const flagWidth = base => (STYLE.straight ? FLAG_W : glyphWidth(FLAG[base] + 'Up'));

/** Wunschabstand hinter einer Spalte der Dauer d. */
const spring = d => 3.7 * (d / Q) ** 0.62;

// ---------------------------------------------------------------- einzelnes Zeichen vermessen

function measureItem(it, topDia, one, slash) {
  if (it.kind === 'rest') {
    const g = REST[it.base], w = glyphWidth(g);
    Object.assign(it, { g, one, y: it.base === 1 && !one ? 1 : 2, left: 0, right: w + (it.dots ? 0.35 + 0.5 * it.dots : 0), w });
    return;
  }
  const head = headGlyph(it.base, one && slash), hw = glyphWidth(head), stem = it.base > 1, up = stem ? it.up : true, [ax, ay] = stem ? anchor(head, up ? 'stemUpSE' : 'stemDownNW') : [hw, 0];
  let prev = null;
  for (const h of up ? it.heads : it.heads.slice().reverse()) {
    h.y = (topDia - h.dia) / 2;
    h.off = !!prev && Math.abs(prev.dia - h.dia) <= 1 && !prev.off;
    h.x = h.off ? (up ? ax - STEM : STEM - ax - (hw - ax)) : 0;
    prev = h;
  }
  it.hw = hw; it.head = head; it.one = one;
  it.sx = up ? ax - STEM / 2 : STEM / 2;
  it.sy = -ay; // Höhe, auf der der Hals den Kopf berührt
  it.yHi = Math.min(...it.heads.map(h => h.y));
  it.yLo = Math.max(...it.heads.map(h => h.y));
  // Vorzeichen in Spalten: abwechselnd von oben und unten, nah am Kopf, ohne Berührung
  const list = it.heads.filter(h => h.acc !== undefined).sort((a, b) => b.dia - a.dia), order = [];
  while (list.length) { order.push(list.shift()); if (list.length) order.push(list.pop()); }
  const columns = [];
  for (const h of order) { let c = 0; while (columns[c]?.some(o => Math.abs(o.dia - h.dia) < 6)) c++; (columns[c] ||= []).push(h); h.col = c; }
  let x = Math.min(0, ...it.heads.map(h => h.x)) - 0.22;
  for (const col of columns) {
    const w = Math.max(...col.map(h => glyphWidth(ACC[h.acc]) + (h.caution ? 0.95 : 0)));
    for (const h of col) h.accX = x - (h.caution ? 0.47 : 0) - glyphWidth(ACC[h.acc]);
    x -= w + 0.16;
  }
  it.left = columns.length ? -x - 0.16 : Math.max(0, ...it.heads.map(h => -h.x));
  // Punkte
  const edge = Math.max(...it.heads.map(h => h.x)) + hw;
  const flagged = FLAG[it.base] && !it.beam;
  it.right = edge;
  if (it.dots) {
    const onLine = it.heads.some(h => Number.isInteger(h.y));
    it.dotX = flagged && up && onLine && it.yHi - it.yLo > -1.4 ? hw + flagWidth(it.base) + 0.12 : edge + 0.4;
    const used = new Set();
    it.dotY = it.heads.slice().reverse().map(h => { let y = Number.isInteger(h.y) ? h.y - 0.5 : h.y; if (used.has(y)) y += 1; if (used.has(y)) return null; used.add(y); return y; }).filter(y => y !== null);
    it.right = it.dotX + 0.4 + (it.dots - 1) * 0.55;
  }
  if (flagged && up) it.right = Math.max(it.right, hw + flagWidth(it.base));
}

/** Rhythmusdarstellung: ein Kopf auf der einzigen Linie, Hals nach oben, keine Vorzeichen. */
function flatten(bar, mid) {
  for (const it of bar.items) {
    if (it.kind !== 'note') continue;
    const h = it.heads[0], out = it.heads.find(x => x.tieOut), inn = it.heads.find(x => x.tieIn);
    it.heads = [{ ...h, k: 0, dia: mid, acc: undefined, caution: false, tieOut: out?.tieOut, tieIn: inn?.tieIn }];
    it.up = true;
  }
  for (const g of bar.beams) g.up = true;
}

// ---------------------------------------------------------------- Takt vorbereiten

/** Breite einer Vorzeichnung */
const keyStep = f => (f > 0 ? Math.max(1.02, glyphWidth('accidentalSharp') * 0.94) : Math.max(0.92, glyphWidth('accidentalFlat') * 0.98));
const keyWidth = f => (f === 0 ? 0 : Math.abs(f) * keyStep(f));
const timeWidth = t => (t.sym === 'c' || t.sym === 'cut' ? glyphWidth('timeSigCommon') : Math.max(digits(t.num), digits(t.den)));
/** Manche Handschriften haben übergroße Taktziffern: auf gut zwei Zwischenräume bringen */
const digitScale = () => { const b = glyphBox('timeSig4'); return Math.min(1, 2.2 / (b[3] - b[1])); };
const digits = n => String(n).split('').reduce((w, d) => w + glyphWidth('timeSig' + d), 0) * digitScale();

function prepare(score, m, bars, opt) {
  const cols = new Set(), rigid = [];
  for (const b of bars) for (const it of b.items) if (!it.full) cols.add(it.t);
  const chords = opt.chords ? score.chords.filter(c => c.t >= m.t && c.t < m.t + m.len).map(c => {
    const ch = parseChord(c.c), grip = opt.grips ? c.grip || voicings(ch)[0] || null : null;
    return { c, ch, grip, w: opt.symbols || !grip ? chordWidth(ch, score.page.naming, CHORD_SIZE) : 0 };
  }) : [];
  for (const c of chords) cols.add(c.c.t);
  const counts = opt.count && !m.extra ? countLabels(m, bars.at(-1).items).map(c => { const str = c.quiet ? `(${c.label})` : c.label; return { t: c.t, str, w: textWidth(str, 'count', COUNT_SIZE) }; }) : [];
  for (const c of counts) cols.add(c.t);
  if (!cols.size) cols.add(m.t);
  const ts = [...cols].sort((a, b) => a - b), at = new Map(ts.map((t, i) => [t, i])), end = ts.length;
  let lead = 0;
  for (const b of bars) {
    const list = b.items.filter(it => !it.full);
    list.forEach((it, k) => {
      if (k === 0) { if (at.get(it.t) === 0) lead = Math.max(lead, it.left); else rigid.push([-1, at.get(it.t), it.left]); }
      const n = list[k + 1];
      let d = it.right + (n ? n.left + 0.42 : 0.55);
      if (it.heads.some(h => h.tieOut)) d = Math.max(d, it.hw + 1.5);
      rigid.push([at.get(it.t), n ? at.get(n.t) : end, d]);
    });
  }
  // Akkordsymbole stehen linksbündig zur Note, mit Griffbild mittig darüber
  for (const c of chords) { const half = c.grip ? Math.max(GRIP_W / 2 + 0.3, c.w / 2) : 0; c.l = c.grip ? half - 0.59 : 0; c.r = c.grip ? half + 0.59 + (c.grip.some(f => f > 4) ? 0.5 : 0) : c.w; }
  chords.forEach((c, k) => {
    const n = chords[k + 1], i = at.get(c.c.t);
    if (k === 0) { if (i === 0) lead = Math.max(lead, c.l - 0.9); else rigid.push([-1, i, c.l - 0.9]); }
    rigid.push([i, n ? at.get(n.c.t) : end, c.r + (n ? n.l + 0.75 : 0.2)]);
  });
  // Zählzeiten stehen mittig unter dem Kopf und brauchen Platz nebeneinander
  counts.forEach((c, k) => {
    const n = counts[k + 1], i = at.get(c.t);
    if (k === 0 && i === 0) lead = Math.max(lead, c.w / 2 - 0.59);
    rigid.push([i, n ? at.get(n.t) : end, c.w / 2 + (n ? n.w / 2 + 0.35 : 0.9)]);
  });
  // Liedtext: Silben einer Strophe dürfen einander nicht berühren, zwischen Silben passt ein Trennstrich
  bars.forEach((b, si) => opt.sung[si].forEach(verse => {
    const list = b.items.filter(it => it.first && verse.has(it.ev?.id)).map(it => ({ ...verse.get(it.ev.id), i: at.get(it.t) })).filter(y => y.s);
    list.forEach((y, k) => {
      const n = list[k + 1], gap = y.c === '-' ? 1.15 : STYLE.hand ? 0.95 : 0.62;
      if (k === 0) { if (y.i === 0) lead = Math.max(lead, y.l - 0.65); else rigid.push([-1, y.i, y.l - 0.65]); }
      rigid.push([y.i, n ? n.i : end, y.r + (n ? n.l + gap : y.c === '-' ? 0.8 : 0.3)]);
    });
  }));
  const ideal = ts.map((t, i) => spring((ts[i + 1] ?? m.t + m.len) - t));
  if (bars.every(b => b.items.every(it => it.kind === 'rest'))) { const s = ideal.reduce((a, b) => a + b, 0); if (s < 11) ideal.forEach((v, i) => (ideal[i] = (v * 11) / s)); }
  rigid.sort((a, b) => a[1] - b[1]);
  return { m, bars, ts, at, chords, counts, lead, rigid, ideal };
}
/** Spaltenpositionen bei Streckung f, gemessen ab der ersten Spalte. */
function spread(p, f) {
  const n = p.ts.length, xs = new Array(n + 1).fill(0);
  let r = 0;
  for (let j = 0; j <= n; j++) {
    let x = j ? xs[j - 1] + p.ideal[j - 1] * f : 0;
    while (r < p.rigid.length && p.rigid[r][1] === j) { const [i, , d] = p.rigid[r++]; x = Math.max(x, (i < 0 ? 0 : xs[i]) + d); }
    xs[j] = x;
  }
  return xs;
}

// ---------------------------------------------------------------- Taktstriche

function barType(ms, i, lastReal, sameLine) {
  const k = ms[i].mark, next = ms[i + 1], start = sameLine && next?.mark.start;
  if (k.end) return start ? 'endstart' : 'end';
  if (start) return 'start';
  if (k.bar) return k.bar;
  if (i === lastReal) return 'final';
  return 'single';
}
function drawBar(pen, type, x, y0, y1, dots) {
  const v = (dx, w) => pen.rect(x + dx, y0, w, y1 - y0, true);
  const pts = dx => { for (const y of dots) { pen.center('repeatDot', x + dx + 0.2, y + 1.5, 1, true); pen.center('repeatDot', x + dx + 0.2, y + 2.5, 1, true); } };
  if (type === 'single') v(0, THIN);
  if (type === 'double') { v(0, THIN); v(THIN + 0.4, THIN); }
  if (type === 'final') { v(0, THIN); v(THIN + 0.4, THICK); }
  if (type === 'end') { pts(0); v(0.7, THIN); v(0.7 + THIN + 0.4, THICK); }
  if (type === 'start') { v(0, THICK); v(THICK + 0.4, THIN); pts(THICK + 0.4 + THIN + 0.3); }
  if (type === 'endstart') { pts(0); v(0.7, THIN); v(0.7 + THIN + 0.35, THICK); v(1.05 + THIN + THICK + 0.35, THIN); pts(1.4 + THICK + 2 * THIN + 0.3); }
}

// ---------------------------------------------------------------- Hauptfunktion

/**
 * Setzt das Stück. extra: leere Takte zum Weiterschreiben (nur im Editor).
 * Ergebnis: { pages, systems, measures, bars, crowded }
 * pages: [{ groups: [{ x, y, s, items }] }] – Listen aus pen.js, x/y/s in Millimetern
 */
export function layout(score, { extra = 0, editor = false } = {}) {
  const pg = score.page, sp = pg.staff / 4;
  adopt(pg.style);
  const ms = measuresOf(score, extra), lastReal = ms.filter(m => !m.extra).length - 1;
  const flat = pg.view === 'rhythmus', slash = pg.heads === 'striche';
  const parts = notate(score, ms), clefs = score.staves.map(s => (flat ? { ...CLEFS.rhythmus, topDia: CLEFS[s.clef].topDia } : CLEFS[s.clef])), pitched = clefs.some(c => !c.one);
  parts.forEach((bars, si) => bars.forEach(b => { if (clefs[si].one) flatten(b, clefs[si].topDia - 4); b.items.forEach(it => measureItem(it, clefs[si].topDia, clefs[si].one, slash)); }));
  const opt = { symbols: pg.symbols, grips: gripsAt(pg, 'ueber') && score.chords.length > 0, chords: pg.symbols || gripsAt(pg, 'ueber'), count: pg.count };
  // je System und Strophe: Note → Silbe mit Ausdehnung nach links und rechts, gemessen ab der Spalte
  opt.sung = score.staves.map(st => Array.from({ length: verseCount(st) }, (_, v) => {
    const notes = singable(st), out = new Map();
    notes.forEach((e, i) => {
      const y = e.ly?.[v];
      if (!y) return;
      const w = y.s ? textWidth(y.s, 'lyric', LYRIC_SIZE) : 0, held = notes[i + 1]?.ly?.[v], bare = y.s ? textWidth(y.s.replace(/[^\p{L}\p{N}]+$/u, ''), 'lyric', LYRIC_SIZE) : 0;
      const l = held && !held.s ? 0.12 : bare / 2 - 0.59; // gehaltene Silben beginnen am Notenkopf, andere stehen mittig
      out.set(e.id, { s: y.s, c: y.c, l, r: w - l });
    });
    return out;
  }));
  const pre = ms.map((m, i) => prepare(score, m, parts.map(b => b[i]), opt));
  const many = score.staves.length > 1, keys = ['klavier', 'orgel'].includes(score.staves[0].inst) ? score.staves.findIndex(s => s.inst !== score.staves[0].inst) : 0;
  const brace = (keys < 0 ? score.staves.length : keys) > 1 ? (keys < 0 ? score.staves.length : keys) : 0; // so viele Systeme fasst die Klammer zusammen
  const indent = brace ? 1.6 : many ? 0.4 : 0;
  const avail = (PAGE.w - 2 * pg.margin) / sp - indent;

  // Kopf einer Zeile und Wechsel im Lauf
  const clefW = Math.max(...clefs.map(c => glyphWidth(c.glyph)));
  const head = (m, first) => {
    let x = 0.7 + clefW + 0.85;
    const h = { keyX: x };
    if (m.key.f && pitched) x += keyWidth(m.key.f) + 0.75;
    if (first || m.mark.time) { h.timeX = x; x += timeWidth(m.time) + 0.75; }
    if (m.mark.start) { h.startX = x; x += BAR_W.start + 0.2; }
    h.w = x + (h.timeX || h.startX ? 0.45 : 0.55);
    return h;
  };
  const change = i => { // Tonart- oder Taktwechsel mitten in der Zeile
    const m = ms[i], c = { w: 0 };
    if (i === 0) return c;
    let x = 0.8;
    if (m.mark.key && pitched) { c.keyX = x; x += (m.key.f ? keyWidth(m.key.f) : Math.abs(ms[i - 1].key.f) * Math.max(0.72, glyphWidth('accidentalNatural') + 0.06)) + 0.7; }
    if (m.mark.time) { c.timeX = x; x += timeWidth(m.time) + 0.5; }
    c.w = x > 0.8 ? x : 0;
    return c;
  };
  const changes = ms.map((_, i) => change(i));
  const PAD = 1.15;
  const lineWidth = (from, to, f) => { // Breite der Takte from…to in einer Zeile
    let x = head(ms[from], from === 0).w;
    for (let i = from; i <= to; i++) {
      const p = pre[i];
      x += (i > from ? changes[i].w + PAD : 0.2) + Math.max(0, p.lead - 0.35) + spread(p, f).at(-1);
      x += BAR_W[barType(ms, i, lastReal, i < to)];
    }
    const n = changes[to + 1];
    if (n?.w && !ms[to + 1].extra) x += n.w + 0.2;
    return x;
  };

  // Zeilen: so viele Takte, wie bequem passen, höchstens perLine
  const lines = [];
  let crowded = [];
  for (let i = 0; i < ms.length;) {
    let j = i;
    const count = () => j - i + 1 - (i === 0 && score.pickup ? 1 : 0);
    while (j + 1 < ms.length) {
      const k = ms[j].mark.brk;
      if (k === 'line' || k === 'page') break;
      if (pg.perLine && count() >= pg.perLine) break;
      if (ms[j + 1].extra && !ms[j].extra && pg.perLine === 0 && lineWidth(i, j + 1, 0.95) > avail) break;
      if (lineWidth(i, j + 1, 0.82) > avail) break;
      j++;
    }
    lines.push([i, j]);
    if (lineWidth(i, j, 0.4) > avail) crowded.push(i);
    i = j + 1;
  }

  // Streckung je Zeile
  const solve = (a, b) => {
    let lo = 0.05, hi = 12;
    if (lineWidth(a, b, hi) < avail) return hi;
    for (let k = 0; k < 34; k++) { const f = (lo + hi) / 2; if (lineWidth(a, b, f) > avail) hi = f; else lo = f; }
    return lo;
  };
  const f = lines.map(([a, b]) => solve(a, b));
  if (lines.length > 1) {
    const last = lines.length - 1, before = f[last - 1];
    if (f[last] > before * 1.9 || f[last] > 4.5) f[last] = Math.min(f[last], Math.max(1, before));
  } else if (f[0] > 5) f[0] = 2.2;

  // ---- Zeilen zeichnen
  const systems = lines.map(([a, b], li) => drawSystem({ score, ms, pre, parts, clefs, slash, sung: opt.sung, a, b, f: f[li], first: a === 0, head: head(ms[a], a === 0), changes, PAD, lastReal, opt, indent, brace, many, avail, li }));

  // ---- auf Seiten verteilen
  const pages = [], topM = pg.margin, bottomY = PAGE.h - pg.margin - 5;
  const title = drawTitle(score, pg, sp, editor);
  let page = null, y = 0;
  const newPage = () => { page = { groups: [], sys: [] }; pages.push(page); y = topM; };
  newPage();
  page.groups.push({ x: 0, y: 0, s: 1, items: title.pen.out });
  y = title.bottom;
  systems.forEach((s, i) => {
    const h = (s.bottom - s.top) * sp, gap = page.sys.length ? 2.6 * sp : pages.length === 1 ? 1.6 * sp : 0;
    if (page.sys.length && (y + gap + h > bottomY || ms[lines[i - 1][1]].mark.brk === 'page')) { newPage(); }
    const g = page.sys.length ? 2.6 * sp : pages.length === 1 ? 1.6 * sp : 0;
    s.y = y + g - s.top * sp;
    y = s.y + s.bottom * sp;
    s.page = pages.length - 1;
    page.sys.push(s);
  });
  // Luft zwischen den Zeilen verteilen, volle Seiten bis unten
  pages.forEach((p, k) => {
    const n = p.sys.length;
    if (!n) return;
    const last = p.sys[n - 1], left = bottomY - (last.y + last.bottom * sp);
    const full = k < pages.length - 1;
    const share = Math.min(left / Math.max(1, full ? n - 1 : n), full ? 14 * sp : 3.2 * sp);
    if (share > 0) p.sys.forEach((s, i) => { s.y += share * (k === 0 && !full ? Math.min(i, i) : i); });
    for (const s of p.sys) {
      s.x = pg.margin + indent * sp;
      for (const part of s.parts) p.groups.push({ x: s.x, y: s.y + part.dy * sp, s: sp, items: part.pen.out });
    }
  });
  const foot = pages.map((p, k) => {
    const pen = new Pen();
    if (pages.length > 1) pen.text(String(k + 1), PAGE.w / 2, PAGE.h - pg.margin + 3.5, { role: 'foot', size: 3.6, anchor: 'm' });
    if (k === 0 && score.copyright) pen.text(score.copyright, PAGE.w / 2, PAGE.h - pg.margin - (pages.length > 1 ? 1 : -3.5), { role: 'foot', size: 2.9, anchor: 'm' });
    return pen;
  });
  foot.forEach((pen, k) => { if (pen.out.length) pages[k].groups.push({ x: 0, y: 0, s: 1, items: pen.out }); });

  return {
    pages, sp, style: pg.style || 'klassisch', measures: ms, lastReal, parts, crowded, oneLine: clefs.map(c => !!c.one), slash,
    systems: systems.map(s => ({ page: s.page, x: s.x, y: s.y, sp, top: s.top, bottom: s.bottom, staves: s.staffDy.map(d => s.y + d * sp), chordY: s.y + s.chordY * sp, lyricY: s.lyricY, texts: s.texts, bars: s.boxes, width: s.width })),
  };
}

// ---------------------------------------------------------------- Titelblock

function drawTitle(score, pg, sp, editor) {
  const pen = new Pen(1.75), left = pg.margin, right = PAGE.w - pg.margin, cx = PAGE.w / 2, w = right - left;
  const title = score.title || '', { lyricist: l, composer: r } = score, atLeft = STYLE.left, x = atLeft ? left : cx, a = atLeft ? 's' : 'm';
  let y = pg.margin;
  if (title) {
    let size = 8.4;
    const room = atLeft && r ? w - textWidth(r, 'credit', 3.8) - 8 : w;
    while (size > 4 && textWidth(title, 'title', size) > room) size -= 0.3;
    y += capHeight('title', size) + 0.6;
    pen.open('titel'); pen.text(title, x, y, { role: 'title', size, anchor: a }); pen.close();
    if (STYLE.underline) { const t = textWidth(title, 'title', size); pen.tag('unterstrich'); pen.line(cx - t / 2 - 3, y + 2.8, cx + t / 2 + 2, y + 2.2, 0.24); pen.tag(); y += 3; }
  } else if (editor) { // Platzhalter im Rand, wird nicht gedruckt
    pen.open('titel neu platzhalter'); pen.text(t('Titel des Stücks'), x, Math.max(9, pg.margin - 4), { role: 'title', size: 6.4, anchor: a }); pen.close();
  }
  if (atLeft) {
    if (r) { if (!title) y += 4; pen.text(r, right, y, { role: 'credit', size: 3.8, anchor: 'e' }); }
    if (score.subtitle) { y += 6; pen.text(score.subtitle, left, y, { role: 'sub', size: 4.2 }); }
    if (l) { y += score.subtitle ? 5.2 : 6; pen.text(l, left, y, { role: 'credit', size: 3.8 }); }
  } else {
    if (score.subtitle) { y += 6.2; pen.text(score.subtitle, cx, y, { role: 'sub', size: 4.4, anchor: 'm' }); }
    if (l || r) {
      y += title || score.subtitle ? 6.6 : 4;
      if (l) pen.text(l, left, y, { role: 'credit', size: 3.8 });
      if (l && r && textWidth(l, 'credit', 3.8) + textWidth(r, 'credit', 3.8) + 4 > w) y += 5; // zu lang für eine Zeile
      if (r) pen.text(r, right, y, { role: 'credit', size: 3.8, anchor: 'e' });
    }
  }
  if (title || score.subtitle || l || r) y += atLeft ? 5 : 2.5;
  // alle Griffe gesammelt am Anfang
  if (gripsAt(pg, 'anfang') && score.chords.length) {
    const seen = new Map();
    for (const c of score.chords) { const ch = parseChord(c.c), g = c.grip || voicings(ch)[0]; if (ch.ok && !ch.nc && g && !seen.has(ch.code)) seen.set(ch.code, { ch, g }); }
    const k = sp * 0.98, cell = 7.4 * k, perRow = Math.max(1, Math.floor((PAGE.w - 2 * pg.margin) / cell));
    const list = [...seen.values()];
    for (let i = 0; i < list.length; i += perRow) {
      const row = list.slice(i, i + perRow), h = Math.max(...row.map(o => gripHeight(o.g, pg.fingers)));
      const x0 = atLeft ? left : cx - (row.length * cell) / 2;
      y += 2;
      row.forEach((o, n) => {
        const sub = new Pen(), w = chordWidth(o.ch, pg.naming, CHORD_SIZE);
        drawChord(sub, o.ch, -w / 2, 1.9, { naming: pg.naming, size: CHORD_SIZE });
        drawGrip(sub, o.g, 0, 2.3 + h, { fingers: pg.fingers });
        pen.out.push(['@', x0 + (n + 0.5) * cell, y, k, sub.out]);
      });
      y += (2.3 + h) * k;
    }
    y += 1.5;
  }
  return { pen, bottom: y };
}

// ---------------------------------------------------------------- eine Zeile zeichnen

function drawSystem(c) {
  const { score, ms, pre, parts, clefs, slash, sung, a, b, head, changes, PAD, lastReal, opt, indent, brace, many } = c;
  const pg = score.page, n = score.staves.length;
  const pens = clefs.map(() => new Pen()), over = new Pen(), sys = new Pen();
  const boxes = [], colX = new Map();
  let x = head.w;

  // waagrechte Positionen
  for (let i = a; i <= b; i++) {
    const p = pre[i], xs = spread(p, c.f), first = i === a;
    const x0 = first ? head.w - (head.startX ? 0.45 : 0.55) : x;
    const startX = (first ? x + 0.2 : x + changes[i].w + PAD) + Math.max(0, p.lead - 0.35);
    const type = barType(ms, i, lastReal, i < b);
    const cols = p.ts.map((t, k) => [t, startX + xs[k]]);
    const x1 = startX + xs.at(-1);
    colX.set(i, new Map(cols));
    boxes.push({ i, x0, xs: startX, x1, cols, type, left: first ? 0 : x, x2: x1 + BAR_W[type] });
    x = x1 + BAR_W[type];
  }
  const width = x;

  // Notenlinien
  let tail = 0;
  const nextM = ms[b + 1], showTail = nextM && !nextM.extra && changes[b + 1].w > 0;
  if (showTail) tail = changes[b + 1].w + 0.2;
  const extraFrom = boxes.find(k => ms[k.i].extra);
  pens.forEach((pen, si) => {
    const end = extraFrom ? (extraFrom.i === a ? 0 : extraFrom.left) : width + tail, clef = clefs[si], rows = clef.one ? [2] : [0, 1, 2, 3, 4], lw = clef.one ? LINE * 1.3 : LINE;
    for (const l of rows) { pen.tag(`linie${a}.${si}.${l}`); if (end > 0) pen.rule(0, l, end, lw); }
    if (extraFrom) { pen.open('neu'); for (const l of rows) pen.rule(end, l, width, lw); pen.close(); }
    pen.tag(`kopf${a}.${si}`);
    if (clef.one) pen.see(0.9, 3.1); else pen.see(-0.1, 4.1);
    if (extraFrom?.i === a) pen.open('neu');
    pen.glyph(clef.glyph, 0.7, clef.y);
    if (!clef.one) keySig(pen, clef, ms[a].key.f, head.keyX);
    if (head.timeX !== undefined) timeSig(pen, ms[a].time, head.timeX);
    if (extraFrom?.i === a) pen.close();
    for (const k of boxes) {
      if (k.i === a) continue;
      const ch = changes[k.i];
      if (ch.keyX !== undefined && !clef.one) keySig(pen, clef, ms[k.i].key.f, k.left + ch.keyX, ms[k.i - 1].key.f);
      if (ch.timeX !== undefined) timeSig(pen, ms[k.i].time, k.left + ch.timeX);
    }
    if (showTail) {
      const ch = changes[b + 1];
      if (ch.keyX !== undefined && !clef.one) keySig(pen, clef, nextM.key.f, width + ch.keyX, ms[b].key.f);
      if (ch.timeX !== undefined) timeSig(pen, nextM.time, width + ch.timeX);
    }
  });

  // Noten, Pausen
  parts.forEach((bars, si) => {
    const pen = pens[si], here = new Map();
    for (const k of boxes) for (const it of bars[k.i].items) { it.x = it.full ? (k.xs - 0.3 + k.x1) / 2 - glyphWidth('restWhole') / 2 : colX.get(k.i).get(it.t); it.box = k; here.set(it, k); }
    for (const k of boxes) {
      const bar = bars[k.i], ghost = ms[k.i].extra;
      if (ghost) pen.open('neu');
      for (const g of bar.beams) beamShape(g);
      for (const it of bar.items) drawItem(pen, it);
      for (const g of bar.beams) drawBeam(pen, g);
      for (const g of bar.groups) drawTuplet(pen, g);
      if (ghost) pen.close();
    }
    drawTies(pen, boxes, bars, here, head.w, width);
    drawSlurs(pen, score.staves[si], bars, here, head.w, width);
  });

  // Dynamik auf einer Höhe je System
  parts.forEach((bars, si) => {
    const pen = pens[si], list = [];
    for (const k of boxes) for (const it of bars[k.i].items) if (it.first && it.ev?.dyn && it.kind === 'note') list.push(it);
    if (!list.length) return;
    const y = Math.max(6.6, pen.bottom + 1.9);
    for (const it of list) { const g = DYN[it.ev.dyn], bx = glyphBox(g); pen.open('zeichen', { e: it.ev.id }); pen.glyph(g, it.x + it.hw / 2 - (bx[0] + bx[2]) / 2, y); pen.close(); }
  });

  // Zählzeiten unter dem letzten System
  if (pg.count) {
    const pen = pens[n - 1], y = Math.max(clefs[n - 1].one ? 5.4 : 6.4, pen.bottom + 2);
    for (const k of boxes) for (const c of pre[k.i].counts) pen.text(c.str, colX.get(k.i).get(c.t) + 0.59, y, { role: 'count', size: COUNT_SIZE, anchor: 'm' });
  }

  // Liedtext unter allem, was zum System gehört
  const texts = [], lyricY = pens.map((pen, i) => Math.max(clefs[i].one ? 5.2 : 6.9, pen.bottom + capHeight('lyric', LYRIC_SIZE) + 0.4));
  sung.forEach((verses, si) => verses.forEach((verse, v) => drawVerse(pens[si], { verse, v, many: verses.length > 1, y: lyricY[si] + v * lyricStep(pg.style), items: parts[si], boxes, left: head.w - 0.9, right: width, si, texts })));

  // senkrechte Lage der Systeme untereinander
  const dy = [0];
  for (let i = 1; i < n; i++) dy.push(dy[i - 1] + Math.max(clefs[i].one || clefs[i - 1].one ? 7.5 : brace ? 9.5 : 10.5, pens[i - 1].bottom - pens[i].top + 1.6));
  const y0 = clefs[0].one ? 1 : 0, y1 = dy[n - 1] + (clefs[n - 1].one ? 3 : 4);

  // Taktstriche: über alle Zeilen, nur nicht durch Liedtext
  const spans = [[0]];
  for (let i = 1; i < n; i++) if (sung[i - 1].length) spans.push([i]); else spans.at(-1).push(i);
  const strokes = (type, x) => { for (const g of spans) { const a = g[0], z = g.at(-1); drawBar(sys, type, x, dy[a] + (clefs[a].one ? 1 : 0) - LINE / 2, dy[z] + (clefs[z].one ? 3 : 4) + LINE / 2, g.map(i => dy[i])); } };
  for (const k of boxes) {
    if (ms[k.i].extra) sys.open('neu');
    const single = !many && k.type !== 'none';
    sys.tag('strich' + k.i); sys.open('strich', { m: k.i });
    if (single || many) strokes(k.type, k.x1);
    sys.close();
    if (ms[k.i].extra) sys.close();
  }
  if (head.startX !== undefined) strokes('start', head.startX);
  if (many) {
    sys.rect(-THIN, y0 - LINE / 2, THIN, y1 - y0 + LINE, true);
    if (brace) { const last = clefs[brace - 1].one ? 3 : 4, h = dy[brace - 1] + last - y0 + LINE, bx = glyphBox('brace'), k = h / (bx[3] - bx[1]); sys.glyph('brace', -0.35 - bx[2] * k, y0 - LINE / 2 + h - bx[3] * k, k, true); }
  }

  // ---- Zeilen über dem System: Akkorde, Klammern, Sprungzeichen
  let top = Math.min(clefs[0].one ? 0.6 : -0.4, pens[0].top);
  const chordList = boxes.flatMap(k => pre[k.i].chords.map(o => ({ ...o, x: colX.get(k.i).get(o.c.t) })));
  let chordY = Math.min(clefs[0].one ? -1.2 : -2.2, top - 1);
  if (chordList.length) {
    let base = Math.min(clefs[0].one ? -0.7 : -1.7, top - 0.75);
    const grips = chordList.filter(o => o.grip);
    if (grips.length) {
      const h = Math.max(...grips.map(o => gripHeight(o.grip, pg.fingers)));
      for (const o of grips) { over.tag('griff' + o.c.id); over.open('griff', { c: o.c.id }); over.hit(o.x + 0.59 - GRIP_W / 2 - 0.4, base - h, GRIP_W + 0.8, h + 0.3); drawGrip(over, o.grip, o.x + 0.59, base, { fingers: pg.fingers }); over.close(); }
      base -= h + 0.55;
    }
    if (opt.symbols || !grips.length) for (const o of chordList) {
      over.tag('akkord' + o.c.id); over.open('akkord' + (o.ch.ok ? '' : ' falsch'), { c: o.c.id });
      over.hit((o.grip ? o.x + 0.59 - o.w / 2 : o.x) - 0.35, base - 2.4, o.w + 0.7, 2.9);
      drawChord(over, o.ch, o.grip ? o.x + 0.59 - o.w / 2 : o.x, base, { naming: pg.naming, size: CHORD_SIZE });
      over.close();
    }
    chordY = base - 0.7;
    top = Math.min(top, over.top);
  }
  // Klammern 1., 2.
  const voltas = [];
  for (const k of boxes) { const v = voltaAt(ms, k.i); if (v && !voltas.some(o => o.from === v.from)) voltas.push(v); }
  if (voltas.length) {
    const vy = top - 2.6;
    for (const v of voltas) {
      const first = boxes.find(k => k.i === Math.max(v.from, a)), last = boxes.find(k => k.i === Math.min(v.to, b));
      const vx = v.from >= a ? (first.i === a ? first.x0 : first.left + 0.1) : 0.4, ex = last.x2 - 0.15;
      if (v.from >= a) { over.line(vx, vy, vx, vy + 2, THIN); over.text(v.nums.join('., ') + '.', vx + 0.55, vy + 1.75, { role: 'volta', size: 1.85 }); }
      over.line(vx - THIN / 2, vy, ex, vy, THIN);
      if (v.to <= b && ms[v.to].mark.end) over.line(ex, vy, ex, vy + 2, THIN);
    }
    top = Math.min(top, over.top);
  }
  // Tempo, Segno, Coda, D.C.
  const row = [];
  for (const k of boxes) {
    const m = ms[k.i], mk = m.mark;
    if (k.i === 0 || mk.tempo) row.push(['tempo', k, k.i === 0 ? m.tempo : { ...m.tempo, text: mk.tempo.text ?? '' }]);
    if (mk.segno) row.push(['segno', k]);
    if (mk.coda) row.push(['coda', k]);
    if (mk.tocoda) row.push(['tocoda', k]);
    if (mk.fine) row.push(['fine', k]);
    if (mk.jump) row.push(['jump', k, mk.jump]);
  }
  if (row.length) {
    const y = top - 0.9;
    let leftEdge = -Infinity, rightLimit = new Map();
    for (const [kind, k, arg] of row) {
      const lx = Math.max(k.i === a ? (kind === 'tempo' ? 0 : k.x0) : k.left + 0.2, leftEdge), rx = (rightLimit.get(k.i) ?? k.x2);
      over.tag(kind + k.i); over.open('form', { m: k.i, k: kind });
      if (kind === 'tempo') leftEdge = lx + drawTempo(over, arg, k.i === 0 ? score.swing : null, lx, y, pg) + 1.2;
      const sign = (g, gx, hgt) => { const bx = glyphBox(g), q = hgt / (bx[3] - bx[1]); over.glyph(g, gx - bx[0] * q, y + 0.35 - bx[3] * q, q); return (bx[2] - bx[0]) * q; };
      const word = str => { over.text(str, rx, y, { role: 'words', size: 2.1, anchor: 'e' }); rightLimit.set(k.i, rx - textWidth(str, 'words', 2.1) - 0.9); leftEdge = Math.max(leftEdge, rx + 1.2); };
      if (kind === 'segno') leftEdge = lx + sign('segno', lx, 2.9) + 0.8;
      if (kind === 'coda') leftEdge = lx + sign('coda', lx, 3) + 0.8;
      if (kind === 'tocoda') { const bx = glyphBox('coda'), cw = ((bx[2] - bx[0]) * 2.5) / (bx[3] - bx[1]), word = t('zur Coda'), w = textWidth(word, 'words', 2.1); sign('coda', rx - cw, 2.5); over.text(word, rx - cw - 0.6 - w, y, { role: 'words', size: 2.1 }); rightLimit.set(k.i, rx - cw - w - 1.5); leftEdge = Math.max(leftEdge, rx + 1.2); }
      if (kind === 'fine') word('Fine');
      if (kind === 'jump') word(JUMP[arg]);
      over.close();
    }
    top = Math.min(top, over.top);
  }
  // Taktzahlen
  if (pg.numbers !== 'aus') for (const k of boxes) {
    const m = ms[k.i];
    if (m.extra || !m.num || (pg.numbers === 'zeile' ? k.i !== a || m.num === 1 : m.num === 1 && k.i === a)) continue;
    over.text(String(m.num), k.i === a ? 0 : k.left + 0.15, clefs[0].one ? 0.35 : k.i === a ? -1.95 : -0.75, { role: 'barnum', size: 1.75 });
  }
  top = Math.min(top, over.top);
  const bottom = Math.max(...pens.map((p, i) => p.bottom + dy[i]));
  return {
    top, bottom, staffDy: dy, chordY, lyricY, texts, width, boxes: boxes.map(k => ({ ...k, extra: ms[k.i].extra })), y: 0, x: 0,
    parts: [...pens.map((pen, i) => ({ pen, dy: dy[i] })), { pen: sys, dy: 0 }, { pen: over, dy: 0 }],
  };
}

/** Eine Strophe in einer Zeile: Silben, Trennstriche und Haltelinien, auch über den Zeilenwechsel hinweg. */
function drawVerse(pen, { verse, v, many, y, items, boxes, left, right, si, texts }) {
  const all = items.flatMap((bar, i) => bar.items.filter(it => it.kind === 'note' && it.first && verse.has(it.ev.id)).map(it => ({ it, i, ...verse.get(it.ev.id) })));
  const from = boxes[0].i, to = boxes.at(-1).i, here = o => o && o.i >= from && o.i <= to;
  const dash = (x0, x1) => { // Trennstriche gleichmäßig verteilt
    const gap = x1 - x0, n = Math.max(1, Math.round(gap / 7.5)), len = Math.min(0.72, gap * 0.62);
    if (gap > 0.28) for (let k = 0; k < n; k++) { const x = x0 + (gap * (k + 0.5)) / n; pen.line(x - len / 2, y - 0.56, x + len / 2, y - 0.56, 0.13, true); }
  };
  const hold = (x0, x1) => { if (x1 - x0 > 0.6) pen.line(x0, y - 0.06, x1, y - 0.06, 0.12, true); };
  const x0 = o => o.it.x - o.l, x1 = o => o.it.x + o.r, firstEver = all.find(o => o.s);
  all.forEach((o, k) => {
    if (o.s && here(o)) {
      pen.tag(`silbe${o.it.ev.id}.${v}`);
      pen.open('silbe', { e: o.it.ev.id, v });
      pen.hit(x0(o) - 0.3, y - 1.75, o.l + o.r + 0.6, 2.3);
      pen.text(o.s, x0(o), y, { role: 'lyric', size: LYRIC_SIZE });
      pen.close();
      texts.push({ e: o.it.ev.id, v, si, x0: x0(o), x1: x1(o), y });
      if (many && o === firstEver) pen.text(v + 1 + '.', x0(o) - 0.5, y, { role: 'lyric', size: LYRIC_SIZE, anchor: 'e' });
    }
    if (!o.s) return;
    const n = all.findIndex((q, j) => j > k && q.s), next = n < 0 ? null : all[n], tail = all.slice(k + 1, n < 0 ? undefined : n).filter(q => !q.s).at(-1);
    pen.tag(`strich${o.it.ev.id}.${v}`);
    if (o.c === '-') {
      const goal = next || tail;
      if (here(o)) dash(x1(o), here(next) ? x0(next) : next || !tail ? Math.min(right - 0.2, x1(o) + (goal ? Infinity : 1.4)) : here(tail) ? tail.it.x + tail.it.hw : right - 0.2);
      else if (o.i < from && here(next) && next !== all.find(q => q.i >= from)) dash(left, x0(next)); // Wort läuft aus der Zeile davor weiter
    } else if (tail) {
      if (o.i > to || tail.i < from) return;
      hold(here(o) ? x1(o) + 0.25 : left, here(tail) ? tail.it.x + tail.it.hw : right - 0.3);
    }
  });
}

const MET = { 1: 'metNoteWhole', 2: 'metNoteHalfUp', 4: 'metNoteQuarterUp', 8: 'metNote8thUp', 16: 'metNote16thUp' };
function drawTempo(pen, t, swing, x, y, pg) {
  let cx = x;
  const say = (str, role = 'tempoNum', size = 2.3) => { pen.text(str, cx, y, { role, size }); cx += textWidth(str, role, size); };
  const note = (g, height) => { const b = glyphBox(g), k = height / (b[3] - b[1]); pen.glyph(g, cx - b[0] * k, y + 0.15 - b[3] * k, k); cx += (b[2] - b[0]) * k; };
  if (t.text) { say(t.text, 'tempo'); cx += 0.9; }
  if (t.show !== false) {
    if (t.text) say('(');
    note(MET[t.base], t.base === 1 ? 0.75 : 2.35);
    if (t.dots) { cx += 0.4; pen.center('augmentationDot', cx, y - 0.25, 0.8); cx += 0.2; }
    cx += 0.55;
    say('= ' + Math.round(t.bpm) + (t.text ? ')' : ''));
  }
  if (swing && swing.amount > 50) { // zwei gleiche Noten = lange und kurze unter einer Drei
    cx += 1.5;
    const s = 0.6, hd = glyphWidth('noteheadBlack') * s, beam = (x0, n, flag) => {
      for (const dx of [0, 1.35]) { pen.glyph('noteheadBlack', x0 + dx, y - 0.32, s); pen.line(x0 + dx + hd - 0.05, y - 0.4, x0 + dx + hd - 0.05, y - 2.15, 0.09); }
      for (let i = 0; i < n; i++) pen.path(['M', x0 + hd - 0.095, y - 2.2 + i * 0.45, 'L', x0 + 1.35 + hd, y - 2.2 + i * 0.45, 'L', x0 + 1.35 + hd, y - 1.9 + i * 0.45, 'L', x0 + hd - 0.095, y - 1.9 + i * 0.45, 'Z']);
      return flag;
    };
    const small = swing.unit === 16;
    beam(cx, small ? 2 : 1); cx += 2.75;
    pen.text('=', cx, y, { role: 'tempoNum', size: 2.1 }); cx += textWidth('=', 'tempoNum', 2.1) + 0.6;
    const x0 = cx;
    note(small ? 'metNote8thUp' : 'metNoteQuarterUp', 1.95); cx = Math.max(cx + 0.45, x0 + 1.5);
    note(small ? 'metNote16thUp' : 'metNote8thUp', 1.95);
    const top = y - 2.45, mid = (x0 + cx) / 2;
    for (const [p, q] of [[x0, mid - 0.45], [mid + 0.45, cx]]) pen.line(p, top, q, top, 0.09);
    pen.line(x0, top, x0, top + 0.35, 0.09); pen.line(cx, top, cx, top + 0.35, 0.09);
    pen.center('tuplet3', mid, top, 0.5);
  }
  return cx - x;
}

function keySig(pen, clef, f, x, cancel = null) {
  const put = (steps, glyph, high) => {
    const w = glyph === 'accidentalFlat' ? keyStep(-1) : glyph === 'accidentalSharp' ? keyStep(1) : Math.max(0.72, glyphWidth(glyph) + 0.06);
    steps.forEach((s, i) => { pen.glyph(glyph, x + i * w, (clef.topDia - high[i]) / 2); });
  };
  // höchste passende Lage nach den üblichen Mustern
  const pos = sharp => {
    const base = sharp ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31]; // Violinschlüssel
    const shift = clef.topDia - 38;
    if (shift % 7 === 0) return base.map(d => d + shift);
    // andere Schlüssel: gleiche Stammtöne, Muster in die Linien geschoben
    const steps = sharp ? keySteps(7) : keySteps(-7), out = [];
    const tenorSharp = clef.topDia === 30 && sharp;
    steps.forEach((s, i) => {
      let d = clef.topDia + (sharp ? 1 : 0);
      while (fromDia(d).s !== s) d--;
      if (i === 0) { if (tenorSharp) d -= 7; else if (!sharp) while (clef.topDia - d < 3) d -= 7; out.push(d); return; }
      const prev = out[i - 1], wantUp = tenorSharp ? i % 2 === 1 : sharp ? base[i] > base[i - 1] : i % 2 === 1;
      let e = prev + (wantUp ? 1 : -1);
      while (fromDia(e).s !== s) e += wantUp ? 1 : -1;
      out.push(e);
    });
    return out;
  };
  if (f === 0) { if (cancel) put(keySteps(cancel), 'accidentalNatural', pos(cancel > 0)); return; }
  put(keySteps(f), f > 0 ? 'accidentalSharp' : 'accidentalFlat', pos(f > 0));
}
function timeSig(pen, t, x) {
  if (t.sym === 'c' || t.sym === 'cut') { pen.glyph(t.sym === 'c' ? 'timeSigCommon' : 'timeSigCutCommon', x, 2); return; }
  const w = timeWidth(t), k = digitScale();
  for (const [n, y] of [[t.num, 1], [t.den, 3]]) { let cx = x + (w - digits(n)) / 2; for (const d of String(n)) { pen.glyph('timeSig' + d, cx, y, k); cx += glyphWidth('timeSig' + d) * k; } }
}

// ---------------------------------------------------------------- Noten

function drawItem(pen, it) {
  pen.tag((it.ev?.id || 'pause') + ':' + (it.ev ? it.t - it.ev.t : it.t));
  if (it.kind === 'rest') {
    pen.open('pause' + (it.ev ? ' fest' : ''), it.ev ? { e: it.ev.id } : {});
    pen.glyph(it.g, it.x, it.y);
    for (let d = 0; d < it.dots; d++) pen.center('augmentationDot', it.x + it.w + 0.5 + d * 0.5, 1.5);
    pen.close();
    return;
  }
  const { x } = it, up = it.up, stem = it.base > 1;
  pen.open('note', { e: it.ev.id });
  // Hilfslinien
  const ledger = (from, to, step) => { for (let y = from; step > 0 ? y <= to : y >= to; y += step) { const at = it.heads.filter(h => (step > 0 ? h.y >= y : h.y <= y)); const x0 = Math.min(...at.map(h => h.x)), x1 = Math.max(...at.map(h => h.x)); pen.line(x + x0 - 0.36, y, x + x1 + it.hw + 0.36, y, LEDGER); } };
  if (it.yLo >= 5) ledger(5, Math.floor(it.yLo), 1);
  if (it.yHi <= -1) ledger(-1, Math.ceil(it.yHi), -1);
  for (const h of it.heads) {
    pen.open('notenkopf', { h: h.k });
    pen.glyph(it.head, x + h.x, h.y);
    if (h.acc !== undefined) {
      const w = glyphWidth(ACC[h.acc]);
      pen.glyph(ACC[h.acc], x + h.accX, h.y);
      if (h.caution) { pen.glyph('accidentalParensLeft', x + h.accX - 0.44, h.y); pen.glyph('accidentalParensRight', x + h.accX + w + 0.04, h.y); }
    }
    pen.close();
  }
  if (it.dots) for (const y of it.dotY) for (let d = 0; d < it.dots; d++) pen.center('augmentationDot', x + it.dotX + 0.2 + d * 0.55, y);
  const from = (up ? it.yLo : it.yHi) + it.sy;
  if (stem && !it.beam) {
    const flags = FLAG[it.base] ? Math.log2(it.base) - 2 : 0;
    let tip = up ? it.yHi - 3.5 : it.yLo + 3.5;
    tip = up ? Math.min(tip, 2) : Math.max(tip, 2);
    if (it.one && up) tip = Math.min(tip, -1.3);
    if (flags && STYLE.straight) {
      const d = up ? 1 : -1, fx = x + it.sx + (up ? STEM / 2 : -STEM / 2);
      tip -= d * Math.max(0, flags - 2) * BEAM_STEP;
      for (let i = 0; i < flags; i++) { const fy = tip + d * i * BEAM_STEP; pen.path(['M', fx - 0.02, fy, 'L', fx + FLAG_W, fy + d * FLAG_H, 'L', fx + FLAG_W, fy + d * (FLAG_H + BEAM), 'L', fx - 0.02, fy + d * (BEAM + 0.08), 'Z']); }
    } else if (flags) {
      const flag = FLAG[it.base] + (up ? 'Up' : 'Down');
      pen.glyph(flag, x + it.sx - STEM / 2, tip);
      tip -= anchor(flag, up ? 'stemUpNW' : 'stemDownSW')[1];
    }
    it.tip = tip;
    pen.line(x + it.sx, from, x + it.sx, tip, STEM);
  } else if (stem) pen.line(x + it.sx, from, x + it.sx, it.tip + (up ? 0.1 : -0.1), STEM);
  pen.close();
  if (it.first && it.ev.art) articulations(pen, it);
}

const ARTIC = { staccato: 'articStaccato', tenuto: 'articTenuto', akzent: 'articAccent', marcato: 'articMarcato' };
function articulations(pen, it) {
  const below = it.base > 1 && it.up, cx = it.x + it.hw / 2;
  const mid = g => { const b = glyphBox(g); return cx - (b[0] + b[2]) / 2; };
  let near = below ? it.yLo : it.yHi, far = below ? 1 : -1;
  pen.open('zeichen', { e: it.ev.id });
  for (const n of ['staccato', 'tenuto', 'akzent']) {
    if (!it.ev.art.includes(n)) continue;
    const g = ARTIC[n] + (below ? 'Below' : 'Above');
    if (n === 'akzent') { near = below ? Math.max(near + 0.75, 4.75) : Math.min(near - 0.75, -0.75); pen.glyph(g, mid(g), near); near += far * 1; continue; }
    let y = near + far * (Number.isInteger(near) ? 1.5 : 1);
    if (y > 0 && y < 4 && Number.isInteger(y)) y += far * 0.5;
    if (n === 'staccato') pen.center(g, cx, y); else pen.glyph(g, mid(g), y);
    near = y;
  }
  let top = Math.min(-0.65, it.yHi - 0.9, it.base > 1 && it.up ? it.tip - 0.55 : 9, below ? 9 : near - 0.7);
  if (it.ev.art.includes('marcato')) { pen.glyph('articMarcatoAbove', mid('articMarcatoAbove'), top); top -= 1.3; }
  if (it.ev.art.includes('fermate')) pen.glyph('fermataAbove', mid('fermataAbove'), top);
  pen.close();
}

const levels = base => Math.log2(base) - 2;
/** Legt Neigung und Höhe eines Balkens fest und merkt sich die Halsenden. */
function beamShape(g) {
  const its = g.items, up = g.up, near = it => (up ? it.yHi : it.yLo), first = its[0], last = its.at(-1);
  const X = it => it.x + it.sx, x0 = X(first), w = X(last) - x0, max = Math.max(...its.map(it => levels(it.base)));
  const d = near(last) - near(first), edge = up ? Math.min(near(first), near(last)) : Math.max(near(first), near(last));
  const inner = its.slice(1, -1).map(near);
  let rise = 0;
  if (!inner.some(y => (up ? y < edge : y > edge))) rise = Math.sign(d) * Math.min(Math.abs(d) * 0.5, 0.35 + w * 0.09, 1.4);
  if (inner.some(y => y === edge) && its.length > 3) rise *= 0.5;
  const slope = w ? rise / w : 0, dir = up ? -1 : 1, want = 3.4 + 0.75 * Math.max(0, max - 2) + (max === 2 ? 0.1 : 0);
  const need = it => near(it) + dir * (2.75 + 0.75 * (levels(it.base) - 1)) - slope * (X(it) - x0);
  const ideal = ((near(first) + dir * want) + (near(last) + dir * want - rise)) / 2;
  let y = up ? Math.min(ideal, ...its.map(need)) : Math.max(ideal, ...its.map(need));
  for (const it of its) { const reach = 2 - slope * (X(it) - x0); y = up ? Math.min(y, reach) : Math.max(y, reach); }
  // Außenkante so legen, dass der Balken auf, unter oder mittig zu einer Linie liegt
  const k = up ? y : -y, frac = k - Math.floor(k);
  const snap = Math.floor(k) + (frac >= 0.75 ? 0.75 : frac >= 0.5 ? 0.5 : 0);
  y = up ? snap : -snap;
  Object.assign(g, { x0, w, slope, y, max, dir });
  for (const it of its) it.tip = y + slope * (X(it) - x0);
}
function drawBeam(pen, g) {
  pen.tag('balken' + g.items[0].ev.id);
  const X = it => it.x + it.sx, half = STEM / 2, inward = -g.dir;
  const bar = (xa, xb, k) => {
    const at = x => g.y + g.slope * (x - g.x0) + inward * k * BEAM_STEP;
    pen.beam(xa, at(xa), xb, at(xb), inward * BEAM);
  };
  pen.open('balken');
  for (let k = 0; k < g.max; k++) {
    let run = [];
    const flush = () => {
      if (!run.length) return;
      if (run.length > 1) bar(X(run[0]) - half, X(run.at(-1)) + half, k);
      else {
        const it = run[0], i = g.items.indexOf(it), grid = 2 * (WHOLE / it.base) * (it.group ? it.group.m / it.group.n : 1), rel = it.t - (it.group ? it.group.r.t : it.beatBase ?? 0);
        const right = i === 0 || (i < g.items.length - 1 && Math.abs(rel / grid - Math.round(rel / grid)) < 1e-6);
        bar(right ? X(it) - half : X(it) - 1.15, right ? X(it) + 1.15 : X(it) + half, k);
      }
      run = [];
    };
    for (const it of g.items) { if (levels(it.base) > k) run.push(it); else flush(); }
    flush();
  }
  pen.close();
}

function drawTuplet(pen, g) {
  pen.tag('tole' + g.r.id);
  const notes = g.items.filter(it => it.kind === 'note');
  if (!notes.length) return;
  const beam = notes[0].beam, one = g.whole && beam && beam.items.length === g.items.length && g.items.every(it => it.beam === beam);
  const up = one ? beam.up : notes.filter(it => it.up).length * 2 >= notes.length;
  const num = String(g.n), nw = num.split('').reduce((w, d) => w + glyphWidth('tuplet' + d), 0);
  const put = (cx, cy) => { let x = cx - nw / 2; for (const d of num) { pen.glyph('tuplet' + d, x, cy); x += glyphWidth('tuplet' + d); } };
  if (one) {
    const mx = (notes[0].x + notes.at(-1).x) / 2 + notes[0].sx, y = beam.y + beam.slope * (mx - beam.x0);
    put(mx, up ? y - 0.45 : y + 1.95);
    return;
  }
  const reach = it => (it.kind === 'rest' ? (up ? 0.6 : 3.4) : up ? (it.base > 1 && it.up ? it.tip : it.yHi - 0.6) : it.base > 1 && !it.up ? it.tip : it.yLo + 0.6);
  const y = up ? Math.min(-0.8, ...g.items.map(reach)) - 0.75 : Math.max(4.8, ...g.items.map(reach)) + 0.75;
  const xa = g.items[0].x - 0.15, last = g.items.at(-1), xb = last.x + (last.hw ?? last.w) + 0.15, cx = (xa + xb) / 2, hook = up ? 0.75 : -0.75;
  pen.line(xa, y + hook, xa, y, THIN); pen.line(xa - THIN / 2, y, cx - nw / 2 - 0.3, y, THIN);
  pen.line(cx + nw / 2 + 0.3, y, xb + THIN / 2, y, THIN); pen.line(xb, y + hook, xb, y, THIN);
  put(cx, y + 0.72);
}

function drawTies(pen, boxes, bars, here, startX, endX) {
  for (const k of boxes) for (const it of bars[k.i].items) {
    if (it.kind !== 'note') continue;
    const n = it.heads.length;
    pen.tag('halte' + it.ev.id + (it.t - it.ev.t));
    it.heads.forEach((h, i) => {
      const down = n === 1 ? (it.base > 1 ? it.up : true) : i < n / 2 && !(n % 2 && i === (n - 1) / 2 && !it.up);
      const dir = down ? 1 : -1, y = h.y + dir * 0.6;
      const draw = (x1, x2) => pen.arc(x1, y, x2, y, dir * Math.min(0.95, 0.35 + (x2 - x1) * 0.055), 0.2);
      if (h.tieOut) {
        const to = h.tieOut;
        pen.open('bogen', { e: it.ev.id });
        if (to === 'offen') draw(it.x + h.x + it.hw * 0.75, it.x + h.x + it.hw + 1.7);
        else if (here.has(to)) { const th = to.heads.find(x => x.dia === h.dia); draw(it.x + h.x + it.hw * 0.78, to.x + th.x + to.hw * 0.22); }
        else draw(it.x + h.x + it.hw * 0.78, Math.max(endX - 0.2, it.x + it.hw + 1.2));
        pen.close();
      }
      if (h.tieIn && !here.has(h.tieIn)) draw(Math.min(startX - 0.9, it.x - 1.6), it.x + h.x + it.hw * 0.22);
    });
  }
}
function drawSlurs(pen, staff, bars, here, startX, endX) {
  if (!staff.slurs.length) return;
  const flat = bars.flatMap(b => b.items.filter(it => it.kind === 'note'));
  for (const s of staff.slurs) {
    const i = flat.findIndex(it => it.ev.id === s.a), j = flat.findLastIndex(it => it.ev.id === s.b);
    if (i < 0 || j < 0) continue;
    const span = flat.slice(i, j + 1), mine = span.filter(it => here.has(it));
    if (!mine.length) continue;
    const above = span.some(it => it.base > 1 && !it.up) || span.every(it => it.base === 1);
    const dir = above ? -1 : 1, edge = it => (above ? (it.base > 1 && it.up ? it.tip : it.yHi) : it.base > 1 && !it.up ? it.tip : it.yLo);
    const a = mine[0], b = mine.at(-1), open1 = a !== span[0], open2 = b !== span.at(-1);
    const art = it => (it.ev.art?.some(n => n === 'staccato' || n === 'tenuto') ? 0.9 : 0);
    const x1 = open1 ? startX - 0.8 : a.x + a.hw / 2, x2 = open2 ? endX - 0.2 : b.x + b.hw / 2;
    const y1 = edge(a) + dir * (0.75 + art(a)), y2 = edge(b) + dir * (0.75 + art(b));
    let h = Math.min(2.6, 0.7 + (x2 - x1) * 0.06);
    for (const it of mine.slice(1, -1)) { const p = (it.x + it.hw / 2 - x1) / (x2 - x1), line = y1 + (y2 - y1) * p, q = 4 * p * (1 - p); if (q > 0.15) h = Math.max(h, ((edge(it) - line) * dir + 0.9) / Math.max(q, 0.35)); }
    pen.tag('bogen' + s.id); pen.open('legato', { s: s.id });
    pen.arc(x1, y1, x2, y2, dir * Math.min(h, 7), 0.24);
    pen.close();
  }
}
