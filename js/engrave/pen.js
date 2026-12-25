// Zeichenfläche: sammelt Linien, Zeichen, Formen und Text als Liste. Dieselbe Liste wird für den
// Bildschirm (SVG) und für die PDF-Datei benutzt. Einheit: ein Zwischenraum des Notensystems.
//
// Der Stil ist während eines Zeichenvorgangs fest eingestellt (useStyle). Im Stil „Skizze“ zieht
// hand.js alle Striche, jedes Mal ein wenig anders.

import { STYLES, styleOf } from './stile.js';
import { handArc, handDot, handGlyph, handLine, handRule } from './hand.js';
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

// feste „Zufalls“-Zahlen: gleicher Anfang, gleiche Folge
function mix(h, v) { h = Math.imul(h ^ v, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return h ^ (h >>> 13); }
const hash = key => { let h = 7; for (const c of String(key)) h = mix(h, c.charCodeAt(0)); return h; };

export class Pen {
  /** unit: Größe eines Zwischenraums in Zeicheneinheiten, wenn in Millimetern gezeichnet wird */
  constructor(unit = 1) { this.out = []; this.top = Infinity; this.bottom = -Infinity; this.unit = unit; this.key = null; this.step = 0; }
  see(a, b = a) { if (a < this.top) this.top = a; if (b > this.bottom) this.bottom = b; }
  /**
   * Bindet die Unregelmäßigkeiten der Handschrift an eine Sache (Note, Takt …), damit sie gleich
   * aussieht, wenn sie verrutscht. Ohne Bindung hängen sie vom Ort ab.
   */
  tag(key = null) { this.key = key === null ? null : hash(key); this.step = 0; }
  dice(x, y) {
    let h = this.key === null ? mix(mix(11, Math.round(x * 16)), Math.round(y * 16)) : mix(this.key, ++this.step);
    return () => { h = mix(h, 0x2545f491); return ((h >>> 0) / 4294967296) * 2 - 1; };
  }
  hand(d, w = 0, round) { this.out.push(round ? ['p', d, w, 1] : ['p', d, w]); }
  glyph(n, x, y, s = 1, quiet = false) {
    if (S.hand) this.hand(handGlyph(n, x, y, s, this.dice(x, y))); else this.out.push(['g', n, x, y, s]);
    if (!quiet) { const b = glyphBox(n); this.see(y + b[1] * s, y + b[3] * s); }
  }
  /** setzt ein Zeichen mit seiner Mitte auf (x, y) */
  center(n, x, y, s = 1, quiet = false) { const b = glyphBox(n); this.glyph(n, x - ((b[0] + b[2]) / 2) * s, y - ((b[1] + b[3]) / 2) * s, s, quiet); }
  /** loose: Wie frei die Hand den Strich zieht (nur Skizze), 0 = genau */
  line(x1, y1, x2, y2, w, quiet = false, loose = 1) {
    if (S.hand) this.hand(handLine(x1, y1, x2, y2, w, this.unit, this.dice(x1, y1), loose)); else this.out.push(['l', x1, y1, x2, y2, w]);
    if (!quiet) this.see(Math.min(y1, y2), Math.max(y1, y2));
  }
  /** Notenlinie */
  rule(x1, y, x2, w) { if (S.hand) this.hand(handRule(x1, y, x2, y, this.unit, this.dice(x1, y)), w, true); else this.out.push(['l', x1, y, x2, y, w]); }
  rect(x, y, w, h, quiet = false) {
    if (S.hand) { if (h > w) this.line(x + w / 2, y, x + w / 2, y + h, w, true, 1.4); else this.line(x, y + h / 2, x + w, y + h / 2, h, true, 0.6); } else this.out.push(['r', x, y, w, h]);
    if (!quiet) this.see(y, y + h);
  }
  dot(x, y, r) { if (S.hand) this.hand(handDot(x, y, r, this.dice(x, y))); else this.out.push(['o', x, y, r]); this.see(y - r, y + r); }
  /** d: ['M', x, y, 'C', …, 'Z']; w > 0: Strich, sonst gefüllt */
  path(d, w = 0) {
    let k = 0;
    for (const v of d) { if (typeof v === 'string') { k = 0; continue; } if (k++ % 2) this.see(v); }
    if (S.hand) { const r = this.dice(d[1], d[2]); d = d.map(v => (typeof v === 'string' ? v : v + 0.03 * r())); }
    this.out.push(['p', d, w]);
  }
  /** Balken: von (x1, y1) bis (x2, y2) an der Außenkante, h Dicke mit Vorzeichen zur Notenseite */
  beam(x1, y1, x2, y2, h) {
    if (S.hand) { this.hand(handLine(x1 - 0.08, y1 + h / 2, x2 + 0.14, y2 + h / 2, Math.abs(h), 1, this.dice(x1, y1), 0.55)); this.see(Math.min(y1, y2, y1 + h, y2 + h), Math.max(y1, y2, y1 + h, y2 + h)); return; }
    this.path(['M', x1, y1, 'L', x2, y2, 'L', x2, y2 + h, 'L', x1, y1 + h, 'Z']);
  }
  /** Bogen, in der Mitte dicker; h = Höhe mit Richtung */
  arc(x1, y1, x2, y2, h, thick) {
    if (S.hand) { this.hand(handArc(x1, y1, x2, y2, h, 0.13, this.dice(x1, y1))); this.see(Math.min(y1, y2, (y1 + y2) / 2 + h), Math.max(y1, y2, (y1 + y2) / 2 + h)); return; }
    const dx = x2 - x1, k = Math.min(0.32 * dx, 2.6), t = Math.sign(h) * thick;
    this.path(['M', x1, y1, 'C', x1 + k, y1 + h * 1.33, x2 - k, y2 + h * 1.33, x2, y2, 'C', x2 - k, y2 + h * 1.33 - t, x1 + k, y1 + h * 1.33 - t, x1, y1, 'Z']);
  }
  /** Text in einer Rolle des Stils (title, chord, tempo …); size ist die Größe im klassischen Stil. */
  text(str, x, y, { role = 'credit', size = 2, anchor: a = 's' } = {}) {
    const [font, k] = face(role), s = size * k, item = ['t', fit(shape(str, role), font), x, y, font, s, a];
    if (S.hand) item.push((role === 'chord' ? 2.6 : 1.1) * this.dice(x, y)()); // Neigung in Grad
    this.out.push(item);
    this.see(y - s * FONTS[font].cap, y + s * 0.22);
  }
  /** unsichtbare Trefferfläche für den Editor */
  hit(x, y, w, h) { this.out.push(['h', x, y, w, h]); }
  open(cls, data = {}) { this.out.push(['(', cls, data]); }
  close() { this.out.push([')']); }
}
