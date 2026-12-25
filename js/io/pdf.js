// PDF-Datei aus der Zeichenliste des Notensatzes: A4, alles als Vektoren, Schriften eingebettet.

import { styleOf } from '../engrave/stile.js';
import { FONTS } from '../engrave/fontdata.js';
import { PAGE } from '../engrave/layout.js';
import { lang } from '../sprache.js';

const MM = 72 / 25.4;
const n = v => { const s = v.toFixed(4).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
const m = v => { const s = v.toFixed(6).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
const hex = (v, w = 4) => v.toString(16).padStart(w, '0').toUpperCase();

/** Liest aus einer TrueType-Datei, was für die Einbettung nötig ist. */
function readFont(buf) {
  const d = new DataView(buf), tables = {};
  for (let i = 0, c = d.getUint16(4); i < c; i++) { const o = 12 + i * 16; tables[String.fromCharCode(...new Uint8Array(buf, o, 4))] = [d.getUint32(o + 8), d.getUint32(o + 12)]; }
  const at = t => tables[t][0], upm = d.getUint16(at('head') + 18), k = 1000 / upm;
  const count = d.getUint16(at('hhea') + 34), adv = g => d.getUint16(at('hmtx') + 4 * Math.min(g, count - 1)) * k;
  const cmap = new Map(), base = at('cmap');
  for (let i = 0, c = d.getUint16(base + 2); i < c; i++) {
    const o = base + d.getUint32(base + 8 + i * 8);
    if (d.getUint16(o) !== 4) continue;
    const seg = d.getUint16(o + 6) / 2;
    for (let s = 0; s < seg; s++) {
      const end = d.getUint16(o + 14 + 2 * s), start = d.getUint16(o + 16 + 2 * seg + 2 * s), delta = d.getInt16(o + 16 + 4 * seg + 2 * s), ro = o + 16 + 6 * seg + 2 * s, off = d.getUint16(ro);
      for (let c2 = start; c2 <= end && c2 < 0xffff; c2++) { const g = off ? d.getUint16(ro + off + 2 * (c2 - start)) : (c2 + delta) & 0xffff; if (g) cmap.set(c2, off ? (g + delta) & 0xffff : g); }
    }
    break;
  }
  const h = at('head');
  return { cmap, adv, bbox: [36, 38, 40, 42].map(x => Math.round(d.getInt16(h + x) * k)), asc: Math.round(d.getInt16(at('hhea') + 4) * k), desc: Math.round(d.getInt16(at('hhea') + 6) * k), italic: d.getInt32(at('post') + 4) / 65536 };
}

async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

const outlineOps = d => d.replace(/([MLCZ])([^MLCZ]*)/g, (_, c, a) => (c === 'Z' ? 'h ' : a.trim() + ' ' + { M: 'm', L: 'l', C: 'c' }[c] + ' '));

/**
 * layout: Ergebnis von layout(); loadFont(name) liefert die TrueType-Datei als ArrayBuffer.
 * Ergebnis: Uint8Array
 */
export async function toPDF(layout, { title = '', author = '' } = {}, loadFont) {
  const GLYPHS = styleOf(layout.style).glyphs, enc = new TextEncoder(), objs = [null];
  const add = body => objs.push(body) - 1;
  const stream = async (dict, bytes) => { const z = await deflate(bytes); return { dict: `<<${dict}${z ? '/Filter/FlateDecode' : ''}/Length ${(z || bytes).length}>>`, bytes: z || bytes }; };

  // benutzte Zeichen und Schriften
  const glyphs = new Set(), fonts = new Map();
  const scan = items => { for (const it of items) { if (it[0] === 'g') glyphs.add(it[1]); if (it[0] === 't') { if (!fonts.has(it[4])) fonts.set(it[4], new Set()); for (const c of it[1]) fonts.get(it[4]).add(c.codePointAt(0)); } if (it[0] === '@') scan(it[4]); } };
  layout.pages.forEach(p => p.groups.forEach(g => scan(g.items)));

  const xref = new Map();
  for (const g of glyphs) xref.set(g, add(await stream(`/Type/XObject/Subtype/Form/BBox[${GLYPHS[g].b.map((v, i) => v + (i < 2 ? -4 : 4)).join(' ')}]`, enc.encode(outlineOps(GLYPHS[g].d) + 'f'))));
  const fref = new Map(), info = new Map();
  let fi = 0;
  for (const [key, chars] of fonts) {
    const file = await loadFont(FONTS[key].file), f = readFont(file), name = 'NBABCD+' + FONTS[key].file;
    const fileObj = add(await stream(`/Length1 ${file.byteLength}`, new Uint8Array(file)));
    const desc = add(`<</Type/FontDescriptor/FontName/${name}/Flags 4/FontBBox[${f.bbox.join(' ')}]/ItalicAngle ${n(f.italic)}/Ascent ${f.asc}/Descent ${f.desc}/CapHeight ${Math.round(FONTS[key].cap * 1000)}/StemV 80/FontFile2 ${fileObj} 0 R>>`);
    const used = [...chars].filter(c => f.cmap.has(c)).map(c => [f.cmap.get(c), c]).sort((a, b) => a[0] - b[0]);
    const cid = add(`<</Type/Font/Subtype/CIDFontType2/BaseFont/${name}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${desc} 0 R/DW 500/W[${used.map(([g]) => `${g}[${Math.round(f.adv(g))}]`).join('')}]/CIDToGIDMap/Identity>>`);
    const uni = add(await stream('', enc.encode(`/CIDInit/ProcSet findresource begin 12 dict begin begincmap/CIDSystemInfo<</Registry(Adobe)/Ordering(UCS)/Supplement 0>>def/CMapName/Adobe-Identity-UCS def/CMapType 2 def 1 begincodespacerange<0000><FFFF>endcodespacerange ${used.length} beginbfchar ${used.map(([g, c]) => `<${hex(g)}><${hex(c)}>`).join('')}endbfchar endcmap CMapName currentdict/CMap defineresource pop end end`)));
    info.set(key, { f, id: 'F' + ++fi });
    fref.set(key, add(`<</Type/Font/Subtype/Type0/BaseFont/${name}/Encoding/Identity-H/DescendantFonts[${cid} 0 R]/ToUnicode ${uni} 0 R>>`));
  }

  const draw = items => {
    const o = [];
    for (const it of items) switch (it[0]) {
      case 'g': { const k = it[4] * 0.004; o.push(`q ${m(k)} 0 0 ${m(-k)} ${n(it[2])} ${n(it[3])} cm/${it[1]} Do Q`); break; }
      case 'l': o.push(`${n(it[5])} w ${n(it[1])} ${n(it[2])} m ${n(it[3])} ${n(it[4])} l S`); break;
      case 'r': o.push(`${n(it[1])} ${n(it[2])} ${n(it[3])} ${n(it[4])} re f`); break;
      case 'o': { const [, x, y, r] = it, k = r * 0.5523; o.push(`${n(x + r)} ${n(y)} m ${n(x + r)} ${n(y + k)} ${n(x + k)} ${n(y + r)} ${n(x)} ${n(y + r)} c ${n(x - k)} ${n(y + r)} ${n(x - r)} ${n(y + k)} ${n(x - r)} ${n(y)} c ${n(x - r)} ${n(y - k)} ${n(x - k)} ${n(y - r)} ${n(x)} ${n(y - r)} c ${n(x + k)} ${n(y - r)} ${n(x + r)} ${n(y - k)} ${n(x + r)} ${n(y)} c f`); break; }
      case 'p': {
        let s = '', op = '', args = [];
        const flush = () => { if (op) s += (op === 'Z' ? 'h ' : args.map(n).join(' ') + ' ' + { M: 'm', L: 'l', C: 'c' }[op] + ' '); args = []; };
        for (const v of it[1]) if (typeof v === 'string') { flush(); op = v; } else args.push(v);
        flush();
        o.push(it[2] ? (it[3] ? `q 1 J ${n(it[2])} w ${s}S Q` : `${n(it[2])} w ${s}S`) : s + 'f');
        break;
      }
      case 't': {
        const [, t, x, y, font, size, a, turn = 0] = it, F = info.get(font), w = [...t].reduce((sum, c) => sum + (FONTS[font].w[c] ?? 560), 0) * size / 1000, back = a === 'm' ? w / 2 : a === 'e' ? w : 0, cos = Math.cos((turn * Math.PI) / 180), sin = Math.sin((turn * Math.PI) / 180);
        o.push(`BT/${F.id} ${n(size)} Tf ${m(cos)} ${m(sin)} ${m(sin)} ${m(-cos)} ${n(x - back * cos)} ${n(y - back * sin)} Tm<${[...t].map(c => hex(F.f.cmap.get(c.codePointAt(0)) ?? 0)).join('')}>Tj ET`);
        break;
      }
      case '@': o.push(`q ${n(it[3])} 0 0 ${n(it[3])} ${n(it[1])} ${n(it[2])} cm ${draw(it[4])} Q`); break;
    }
    return o.join('\n');
  };

  const pagesId = add(null), res = add(`<</XObject<<${[...xref].map(([g, id]) => `/${g} ${id} 0 R`).join('')}>>/Font<<${[...fref].map(([k, id]) => `/${info.get(k).id} ${id} 0 R`).join('')}>>>>`), kids = [];
  const W = PAGE.w * MM, H = PAGE.h * MM;
  for (const p of layout.pages) {
    const body = `q ${n(MM)} 0 0 ${n(-MM)} 0 ${n(H)} cm\n` + p.groups.map(g => `q ${n(g.s)} 0 0 ${n(g.s)} ${n(g.x)} ${n(g.y)} cm\n${draw(g.items)}\nQ`).join('\n') + '\nQ';
    const c = add(await stream('', enc.encode(body)));
    kids.push(add(`<</Type/Page/Parent ${pagesId} 0 R/MediaBox[0 0 ${n(W)} ${n(H)}]/Resources ${res} 0 R/Contents ${c} 0 R>>`));
  }
  objs[pagesId] = `<</Type/Pages/Count ${kids.length}/Kids[${kids.map(k => k + ' 0 R').join(' ')}]>>`;
  const root = add(`<</Type/Catalog/Pages ${pagesId} 0 R/Lang(${lang()})>>`);
  const utf16 = s => '<FEFF' + [...s].map(c => { const cp = c.codePointAt(0); return cp > 0xffff ? hex(0xd800 + ((cp - 0x10000) >> 10)) + hex(0xdc00 + ((cp - 0x10000) & 1023)) : hex(cp); }).join('') + '>';
  const meta = add(`<</Title ${utf16(title || 'Notenblatt')}${author ? '/Author ' + utf16(author) : ''}/Creator(Notenblatt)>>`);

  const chunks = [], offs = [];
  let len = 0;
  const put = b => { const x = typeof b === 'string' ? enc.encode(b) : b; chunks.push(x); len += x.length; };
  put('%PDF-1.5\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  for (let i = 1; i < objs.length; i++) {
    offs[i] = len;
    const o = objs[i];
    if (typeof o === 'string') put(`${i} 0 obj\n${o}\nendobj\n`);
    else { put(`${i} 0 obj\n${o.dict}\nstream\n`); put(o.bytes); put('\nendstream\nendobj\n'); }
  }
  const x = len;
  put(`xref\n0 ${objs.length}\n0000000000 65535 f \n${offs.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${objs.length}/Root ${root} 0 R/Info ${meta} 0 R>>\nstartxref\n${x}\n%%EOF\n`);
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
