// Zeichenfläche: sammelt Linien, Zeichen, Formen und Text als Liste. Dieselbe Liste wird für den
// Bildschirm (SVG) und für die PDF-Datei benutzt. Einheit: ein Zwischenraum des Notensystems.
//
// Der Stil ist während eines Zeichenvorgangs fest eingestellt (useStyle). Im Stil „Skizze“
// bekommen Striche und Zeichen kleine, immer gleiche Unregelmäßigkeiten.

import { STYLES, styleOf } from './stile.js';
import { FONTS } from './fontdata.js';

let S = STYLES.klassisch;
/** Stellt den Stil für alles Folgende ein und gibt ihn zurück. */
export const useStyle = name => (S = styleOf(name));
/** Führt fn in einem anderen Stil aus. */
export function inStyle(name, fn) { const old = S; S = styleOf(name); try { return fn(S); } finally { S = old; } }

export const glyphWidth = n => S.glyphs[n].w / 250;
/** Rahmen eines Zeichens, y nach unten: [x0, oben, x1, unten] */
export const glyphBox = n => { const b = S.glyphs[n].b; return [b[0] / 250, -b[3] / 250, b[2] / 250, -b[1] / 250]; };
export const anchor = (n, k) => { const a = S.glyphs[n].a?.[k]; return a ? [a[0] / 250, a[1] / 250] : [0, 0]; };

// Zeichen, die einer Handschrift fehlen, durch nahe Verwandte ersetzen
const SWAP = { '„': '"', '“': '"', '”': '"', '«': '"', '»': '"', '–': '-', '—': '-', '’': "'", '‘': "'", '‚': "'", '…': '...', '·': '-', '•': '-' };
function fit(str, font) {
  const w = FONTS[font].w;
  let out = '';
  for (const c of str) out += w[c] !== undefined ? c : SWAP[c] ?? (w[c.normalize('NFD')[0]] !== undefined ? c.normalize('NFD')[0] : c);
  return out;
}
const face = role => S.text[role] || S.text.credit;
const shape = (str, role) => (S.caps && role === 'title' ? str.toLocaleUpperCase('de') : str);
export function textWidth(str, role, size) {
  const [font, k] = face(role), w = FONTS[font].w;
  let sum = 0;
  for (const c of fit(shape(str, role), font)) sum += w[c] ?? 560;
  return (sum * size * k) / 1000;
}
/** Höhe der Großbuchstaben */
export const capHeight = (role, size) => FONTS[face(role)[0]].cap * size * face(role)[1];

// feste „Zufalls“-Zahl zwischen −1 und 1, abhängig vom Ort
function jit(a, b, c) {
  let h = Math.imul(Math.round(a * 16) + 7919, 73856093) ^ Math.imul(Math.round(b * 16) + 104729, 19349663) ^ Math.imul(c + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}

export class Pen {
  /** unit: Größe eines Zwischenraums in Zeicheneinheiten, wenn in Millimetern gezeichnet wird */
  constructor(unit = 1) { this.out = []; this.top = Infinity; this.bottom = -Infinity; this.unit = unit; }
  see(a, b = a) { if (a < this.top) this.top = a; if (b > this.bottom) this.bottom = b; }
  glyph(n, x, y, s = 1, quiet = false) {
    const w = S.wobble;
    this.out.push(w ? ['g', n, x, y, s * (1 + 0.025 * w * jit(x, y, 1)), 2.6 * w * jit(x, y, 2)] : ['g', n, x, y, s]);
    if (!quiet) { const b = glyphBox(n); this.see(y + b[1] * s, y + b[3] * s); }
  }
  /** setzt ein Zeichen mit seiner Mitte auf (x, y) */
  center(n, x, y, s = 1, quiet = false) { const b = glyphBox(n); this.glyph(n, x - ((b[0] + b[2]) / 2) * s, y - ((b[1] + b[3]) / 2) * s, s, quiet); }
  line(x1, y1, x2, y2, w, quiet = false) {
    if (S.wobble) this.out.push(['p', this.stroke(x1, y1, x2, y2), w * (1 + 0.1 * jit(x1, y1, 5)), 1]);
    else this.out.push(['l', x1, y1, x2, y2, w]);
    if (!quiet) this.see(Math.min(y1, y2), Math.max(y1, y2));
  }
  /** Strich von Hand: leicht gebogen, an den Enden nicht ganz genau */
  stroke(x1, y1, x2, y2) {
    const u = this.unit, len = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / (len || 1), dy = (y2 - y1) / (len || 1), n = Math.max(1, Math.round(len / (12 * u)));
    const amp = Math.min(0.06 * u, len * 0.014), over = Math.min(0.16 * u, len * 0.02), pts = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * len + (i === 0 ? over * jit(x1, y1, 7) : i === n ? over * jit(x2, y2, 8) : 0), o = amp * jit(x1 + i * 3.7, y1, 9 + i);
      pts.push([x1 + dx * t - dy * o, y1 + dy * t + dx * o]);
    }
    const d = ['M', pts[0][0], pts[0][1]];
    for (let i = 1; i <= n; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], o = amp * 1.1 * jit(ax, ay, 31 + i), q = amp * 1.1 * jit(bx, by, 57 + i);
      d.push('C', ax + (bx - ax) / 3 - dy * o, ay + (by - ay) / 3 + dx * o, ax + ((bx - ax) * 2) / 3 - dy * q, ay + ((by - ay) * 2) / 3 + dx * q, bx, by);
    }
    return d;
  }
  rect(x, y, w, h, quiet = false) {
    if (S.wobble && Math.max(w, h) > 1.2 * this.unit) {
      if (h > w) this.out.push(['p', this.stroke(x + w / 2, y, x + w / 2, y + h), w, 1]); else this.out.push(['p', this.stroke(x, y + h / 2, x + w, y + h / 2), h, 1]);
    } else this.out.push(['r', x, y, w, h]);
    if (!quiet) this.see(y, y + h);
  }
  dot(x, y, r) { this.out.push(['o', x, y, r]); this.see(y - r, y + r); }
  /** d: ['M', x, y, 'C', …, 'Z']; w > 0: Strich, sonst gefüllt */
  path(d, w = 0) {
    let k = 0, i = 0;
    for (const v of d) { if (typeof v === 'string') { k = 0; continue; } if (k++ % 2) this.see(v); }
    if (S.wobble) d = d.map(v => (typeof v === 'string' ? v : v + 0.035 * jit(v, d.length, ++i)));
    this.out.push(['p', d, w]);
  }
  /** Text in einer Rolle des Stils (title, chord, tempo …); size ist die Größe im klassischen Stil. */
  text(str, x, y, { role = 'credit', size = 2, anchor: a = 's' } = {}) {
    const [font, k] = face(role), s = size * k;
    this.out.push(['t', fit(shape(str, role), font), x, y, font, s, a]);
    this.see(y - s * FONTS[font].cap, y + s * 0.22);
  }
  /** unsichtbare Trefferfläche für den Editor */
  hit(x, y, w, h) { this.out.push(['h', x, y, w, h]); }
  open(cls, data = {}) { this.out.push(['(', cls, data]); }
  close() { this.out.push([')']); }
}
