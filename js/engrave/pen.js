// Zeichenfläche: sammelt Linien, Zeichen, Formen und Text als Liste. Dieselbe Liste wird für den
// Bildschirm (SVG) und für die PDF-Datei benutzt. Einheit: ein Zwischenraum des Notensystems.

import { GLYPHS } from './glyphs.js';
import { FONTS } from './fontdata.js';

export const glyphWidth = n => GLYPHS[n].w / 250;
/** Rahmen eines Zeichens, y nach unten: [x0, oben, x1, unten] */
export const glyphBox = n => { const b = GLYPHS[n].b; return [b[0] / 250, -b[3] / 250, b[2] / 250, -b[1] / 250]; };
export const anchor = (n, k) => { const a = GLYPHS[n].a?.[k]; return a ? [a[0] / 250, a[1] / 250] : [0, 0]; };

export function textWidth(str, font, size) {
  const w = FONTS[font].w;
  let sum = 0;
  for (const c of str) sum += w[c] ?? 560;
  return (sum * size) / 1000;
}

export class Pen {
  constructor() { this.out = []; this.top = Infinity; this.bottom = -Infinity; }
  see(a, b = a) { if (a < this.top) this.top = a; if (b > this.bottom) this.bottom = b; }
  glyph(n, x, y, s = 1, quiet = false) {
    this.out.push(['g', n, x, y, s]);
    if (!quiet) { const b = glyphBox(n); this.see(y + b[1] * s, y + b[3] * s); }
  }
  line(x1, y1, x2, y2, w, quiet = false) { this.out.push(['l', x1, y1, x2, y2, w]); if (!quiet) this.see(Math.min(y1, y2), Math.max(y1, y2)); }
  rect(x, y, w, h, quiet = false) { this.out.push(['r', x, y, w, h]); if (!quiet) this.see(y, y + h); }
  dot(x, y, r) { this.out.push(['o', x, y, r]); this.see(y - r, y + r); }
  /** d: ['M', x, y, 'C', …, 'Z']; w > 0: Strich, sonst gefüllt */
  path(d, w = 0) {
    this.out.push(['p', d, w]);
    let k = 0;
    for (const v of d) { if (typeof v === 'string') { k = 0; continue; } if (k++ % 2) this.see(v); }
  }
  text(str, x, y, { font = 'serif', size = 2, anchor: a = 's' } = {}) {
    this.out.push(['t', str, x, y, font, size, a]);
    this.see(y - size * FONTS[font].cap, y + size * 0.22);
  }
  /** unsichtbare Trefferfläche für den Editor */
  hit(x, y, w, h) { this.out.push(['h', x, y, w, h]); }
  open(cls, data = {}) { this.out.push(['(', cls, data]); }
  close() { this.out.push([')']); }
}
