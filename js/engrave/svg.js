// Zeichenliste → SVG.

import { GLYPHS } from './glyphs.js';
import { FONTS } from './fontdata.js';
import { PAGE } from './layout.js';

const n = v => String(Math.round(v * 1000) / 1000);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FAMILY = { serif: ['Old Standard NB', 400, 'normal'], serifItalic: ['Old Standard NB', 400, 'italic'], serifBold: ['Old Standard NB', 700, 'normal'], sans: ['Fira Sans NB', 400, 'normal'], sansMedium: ['Fira Sans NB', 500, 'normal'], sansSemi: ['Fira Sans NB', 600, 'normal'] };
const ANCHOR = { s: 'start', m: 'middle', e: 'end' };

/** Alle Notenzeichen als wiederverwendbare Umrisse. */
export const glyphDefs = (names = Object.keys(GLYPHS)) => names.map(k => `<path id="z-${k}" d="${GLYPHS[k].d}" transform="scale(.004 -.004)"/>`).join('');

export function itemsSVG(items) {
  const out = [];
  for (const it of items) {
    switch (it[0]) {
      case 'g': out.push(it[4] === 1 ? `<use href="#z-${it[1]}" x="${n(it[2])}" y="${n(it[3])}"/>` : `<use href="#z-${it[1]}" transform="translate(${n(it[2])} ${n(it[3])}) scale(${n(it[4])})"/>`); break;
      case 'b': out.push(`<use href="#z-brace" transform="translate(${n(it[1])} ${n(it[2])}) scale(${n(it[3])})"/>`); break;
      case 'l': out.push(`<path d="M${n(it[1])} ${n(it[2])}L${n(it[3])} ${n(it[4])}" stroke="currentColor" stroke-width="${n(it[5])}"/>`); break;
      case 'r': out.push(`<rect x="${n(it[1])}" y="${n(it[2])}" width="${n(it[3])}" height="${n(it[4])}"/>`); break;
      case 'h': out.push(`<rect class="hit" x="${n(it[1])}" y="${n(it[2])}" width="${n(it[3])}" height="${n(it[4])}" fill="none"/>`); break;
      case 'o': out.push(`<circle cx="${n(it[1])}" cy="${n(it[2])}" r="${n(it[3])}"/>`); break;
      case 'p': { let d = ''; for (const v of it[1]) d += typeof v === 'string' ? v : n(v) + ' '; out.push(it[2] ? `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${n(it[2])}"/>` : `<path d="${d}"/>`); break; }
      case 't': { const [f, w, st] = FAMILY[it[4]]; out.push(`<text x="${n(it[2])}" y="${n(it[3])}" font-family="${f}" font-weight="${w}"${st === 'italic' ? ' font-style="italic"' : ''} font-size="${n(it[5])}" text-anchor="${ANCHOR[it[6]]}">${esc(it[1])}</text>`); break; }
      case '(': { let a = ''; for (const [k, v] of Object.entries(it[2])) a += ` data-${k}="${esc(v)}"`; out.push(`<g class="${it[1]}"${a}>`); break; }
      case ')': out.push('</g>'); break;
      case '@': out.push(`<g transform="translate(${n(it[1])} ${n(it[2])}) scale(${n(it[3])})">${itemsSVG(it[4])}</g>`); break;
    }
  }
  return out.join('');
}

/** Inhalt einer Seite (ohne das <svg>-Element). */
export const pageBody = page => page.groups.map(g => `<g transform="translate(${n(g.x)} ${n(g.y)}) scale(${n(g.s)})">${itemsSVG(g.items)}</g>`).join('');

/** Eigenständige SVG-Datei einer Seite. fonts: { Dateiname: Data-URL } zum Einbetten. */
export function standaloneSVG(page, fonts = {}) {
  const used = new Set(), families = new Set();
  const scan = items => { for (const it of items) { if (it[0] === 'g') used.add(it[1]); if (it[0] === 'b') used.add('brace'); if (it[0] === 't') families.add(it[4]); if (it[0] === '@') scan(it[4]); } };
  page.groups.forEach(g => scan(g.items));
  const css = [...families].filter(k => fonts[FONTS[k].file]).map(k => { const [f, w, st] = FAMILY[k]; return `@font-face{font-family:"${f}";font-weight:${w};font-style:${st};src:url(${fonts[FONTS[k].file]})}`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE.w}mm" height="${PAGE.h}mm" viewBox="0 0 ${PAGE.w} ${PAGE.h}" fill="currentColor" color="#000"><defs><style>${css}</style>${glyphDefs([...used])}</defs><rect width="${PAGE.w}" height="${PAGE.h}" fill="#fff"/>${pageBody(page)}</svg>`;
}
