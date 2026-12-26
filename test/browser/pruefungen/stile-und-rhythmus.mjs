// Alle Stile, Rhythmusansicht mit Zählzeiten, Schläge setzen
import { open } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
await shot('s0');
for (const st of ['modern', 'jazz', 'skizze']) { await p.click('#f-stil-' + st); await p.waitForTimeout(250); await shot('s-' + st); }
await p.click('#f-stil-klassisch'); await p.click('#ansicht'); await p.waitForTimeout(200);
await p.click('#werkzeug >> text=Zählzeiten'); await p.waitForTimeout(150); await shot('s-rhy');
await p.click('text=Leeres Blatt beginnen'); await p.waitForTimeout(100); await p.click('#ansicht'); await p.waitForTimeout(100);
await p.keyboard.press('4'); for (const k of ['Enter', 'Enter', 'Enter', 'Enter', '0', 'Enter', 'Enter', '3', 'Enter', 'Enter', 'Enter', 'Enter']) { await p.keyboard.press(k); await p.waitForTimeout(20); }
const text = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return app.L.parts[0].map(b => b.items.map(i => (i.kind === 'rest' ? 'r' : '') + (i.full ? 'T' : i.base + '.'.repeat(i.dots))).join(' ')).join(' | ') + ' // ' + app.score.staves[0].events.map(e => e.p.map(x => 'CDEFGAB'[x.s] + x.o).join('+') || 'r').join(' '); });
console.log(await text());
const [x, y] = await p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const s = app.L.systems[0], bb = s.bars[1], r = document.querySelector('.blatt').getBoundingClientRect(), k = r.width / 210; return [r.left + (s.x + (bb.xs + (bb.x1 - bb.xs) / 2 + .59) * s.sp) * k, r.top + (s.staves[0] + 2 * s.sp) * k]; });
await p.mouse.move(x, y); await p.waitForTimeout(60); console.log(await p.textContent('#status')); await shot('s-rhy2'); await p.mouse.click(x, y); await p.waitForTimeout(80); console.log(await text());
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
