import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STYLES } from '../js/engrave/stile.js';
import { FONTS } from '../js/engrave/fontdata.js';
import { layout } from '../js/engrave/layout.js';
import { FAMILY, pageBody } from '../js/engrave/svg.js';
import { toPDF } from '../js/io/pdf.js';
import * as S from '../js/model/score.js';
import { CAROLS, EXAMPLES } from '../js/model/beispiele.js';
import { write } from '../js/model/kurzschrift.js';
import { Q } from '../js/music/time.js';

const font = async f => { const b = readFileSync(new URL(`../assets/fonts/${f}.ttf`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

test('Jeder Stil kennt alle Notenzeichen und Textrollen', () => {
  const names = Object.keys(STYLES.klassisch.glyphs), roles = Object.keys(STYLES.klassisch.text);
  for (const [id, st] of Object.entries(STYLES)) {
    for (const n of names) { const g = st.glyphs[n]; assert.ok(g && g.w > 0 && g.b.every(Number.isFinite) && g.b[2] > g.b[0] && g.b[3] > g.b[1], `${id}: ${n}`); }
    for (const r of roles) { const [f] = st.text[r]; assert.ok(FONTS[f] && FAMILY[f], `${id}: ${r}`); }
  }
});
test('Jeder Stil ergibt in beiden Ansichten ein sauberes Blatt und eine PDF-Datei', async () => {
  for (const style of Object.keys(STYLES)) for (const view of ['noten', 'rhythmus']) for (const ex of EXAMPLES) {
    const s = ex.make(); Object.assign(s.page, { style, view, count: true });
    const L = layout(s), svg = L.pages.map(p => pageBody(p, style)).join('');
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, `${style} ${view} ${ex.id}`);
    const pdf = Buffer.from(await toPDF(L, { title: s.title }, font)).toString('latin1');
    assert.match(pdf, /^%PDF-1\.5/); assert.match(pdf, /%%EOF\n$/);
  }
});
test('Skizze: jede Note sieht anders aus, behält ihr Aussehen aber, wenn sie verrutscht', () => {
  const shape = (s, id) => { // Umriss des Notenkopfs, auf seinen Anfang bezogen
    const items = layout(s).pages[0].groups.flatMap(g => g.items), i = items.findIndex(x => x[0] === '(' && x[1] === 'note' && x[2].e === id), d = items.slice(i).find(x => x[0] === 'p')[1];
    let k = 0; return d.map(v => { if (typeof v === 'string') { k = 0; return v; } return Math.round((k++ % 2 ? v - d[2] : v - d[1]) * 1000); }).join(' ');
  };
  const s = S.newScore({ bars: 2 }); s.page.style = 'skizze'; write(s, 0, '4 C5 C5 C5 C5');
  const [a, b] = s.staves[0].events.map(e => e.id), was = shape(s, a);
  assert.notEqual(was, shape(s, b));
  write(s, 0, '16 D5 E5 F5 G5 A5 B5 C6 D6', 4 * Q); S.setChord(s, 0, 'F#m7b5');
  assert.equal(shape(s, a), was);
});
