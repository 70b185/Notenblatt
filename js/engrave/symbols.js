// Akkordsymbole und Griffbilder zeichnen.

import { capHeight, glyphWidth, textWidth } from './pen.js';
import { letterName } from '../music/pitch.js';
import { fingering } from '../music/guitar.js';

const ACC = { '♭': 'accidentalFlat', '♯': 'accidentalSharp' };

/** Zerlegt einen Akkord in Stücke: { t | g, size, dy } */
function runs(ch, naming, size) {
  const out = [];
  const add = (str, sz, dy) => {
    const cap = capHeight('chord', sz);
    for (const piece of str.split(/([♭♯])/)) {
      if (!piece) continue;
      if (ACC[piece]) out.push({ g: ACC[piece], s: cap * (piece === '♭' ? 0.43 : 0.39), dy: dy - cap * (piece === '♭' ? 0.29 : 0.49), pad: cap * 0.07 });
      else out.push({ t: piece, size: sz, dy });
    }
  };
  if (!ch.ok) { add(ch.text, size, 0); return out; }
  if (ch.nc) { add('N.C.', size * 0.85, 0); return out; }
  add(letterName(ch.root, naming), size, 0);
  const cap = capHeight('chord', size);
  for (const p of ch.parts) add(p.t, p.up ? size * 0.7 : size, p.up ? -cap * 0.4 : 0);
  if (ch.bass) add('/' + letterName(ch.bass, naming), size, 0);
  return out;
}
const runWidth = r => (r.t ? textWidth(r.t, 'chord', r.size) : glyphWidth(r.g) * r.s + 2 * r.pad);

export const chordWidth = (ch, naming, size) => runs(ch, naming, size).reduce((w, r) => w + runWidth(r), 0);

/** Zeichnet das Akkordsymbol, linke Kante bei x, Grundlinie bei y. Gibt die Breite zurück. */
export function drawChord(pen, ch, x, y, { naming = 'int', size = 2.5 } = {}) {
  let cx = x;
  for (const r of runs(ch, naming, size)) {
    if (r.t) pen.text(r.t, cx, y + r.dy, { role: 'chord', size: r.size });
    else pen.glyph(r.g, cx + r.pad, y + r.dy, r.s);
    cx += runWidth(r);
  }
  return cx - x;
}

// Maße des Griffbilds in Zwischenräumen
const GX = 0.8, GY = 0.98;
export const GRIP_W = 5 * GX;
const fretRows = frets => { const f = frets.filter(v => v > 0); if (!f.length) return { base: 1, rows: 4 }; const lo = Math.min(...f), hi = Math.max(...f); return hi <= 4 ? { base: 1, rows: 4 } : { base: lo, rows: Math.max(4, hi - lo + 1) }; };
export const gripHeight = (frets, fingers) => 1 + fretRows(frets).rows * GY + (fingers ? 0.95 : 0.12);

/** Lage des Gitters: für den Griff-Editor. */
export function gripGrid(frets, x, y, fingers = false) {
  const { base, rows } = fretRows(frets), x0 = x - GRIP_W / 2, y0 = y - (fingers ? 0.95 : 0.12) - rows * GY;
  return { base, rows, x0, y0, gx: GX, gy: GY };
}

/** Zeichnet ein Griffbild, Mitte bei x, Unterkante bei y. */
export function drawGrip(pen, frets, x, y, { fingers = false } = {}) {
  const { base, rows, x0, y0 } = gripGrid(frets, x, y, fingers), y1 = y0 + rows * GY, hand = fingering(frets);
  for (let r = 0; r <= rows; r++) pen.line(x0 - 0.04, y0 + r * GY, x0 + GRIP_W + 0.04, y0 + r * GY, 0.09);
  for (let s = 0; s < 6; s++) pen.line(x0 + s * GX, y0, x0 + s * GX, y1, 0.09);
  if (base === 1) pen.rect(x0 - 0.045, y0 - 0.28, GRIP_W + 0.09, 0.3);
  else pen.text(String(base), x0 + GRIP_W + 0.42, y0 + GY * 0.5 + 0.42, { role: 'grip', size: 1.25 });
  for (const b of hand?.barres || []) {
    const by = y0 + (b.fret - base + 0.5) * GY, a = x0 + b.from * GX, c = x0 + b.to * GX, r = 0.2;
    pen.rect(a, by - r, c - a, 2 * r);
  }
  frets.forEach((f, s) => {
    const sx = x0 + s * GX;
    if (f > 0) pen.dot(sx, y0 + (f - base + 0.5) * GY, 0.34);
    else if (f === 0) pen.path(ring(sx, y0 - 0.72, 0.24), 0.09);
    else { const k = 0.22, my = y0 - 0.72; pen.line(sx - k, my - k, sx + k, my + k, 0.1); pen.line(sx - k, my + k, sx + k, my - k, 0.1); }
    if (fingers && hand?.fingers[s]) pen.text(String(hand.fingers[s]), sx, y1 + 0.93, { role: 'grip', size: 1.05, anchor: 'm' });
  });
}
function ring(x, y, r) {
  const k = 0.5523 * r;
  return ['M', x + r, y, 'C', x + r, y + k, x + k, y + r, x, y + r, 'C', x - k, y + r, x - r, y + k, x - r, y, 'C', x - r, y - k, x - k, y - r, x, y - r, 'C', x + k, y - r, x + r, y - k, x + r, y, 'Z'];
}
