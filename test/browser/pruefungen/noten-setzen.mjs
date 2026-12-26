// Noten mit der Maus setzen, Akkordtöne dazu, Werte wechseln, die Takte füllen sich mit Pausen
import { open, helfer } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 900 });
await shot('ui2a');
// leeres Blatt und Noten setzen
await p.click('text=Leeres Blatt beginnen'); await p.waitForTimeout(200);
const sheet = await p.$('.blatt');
const box = await sheet.boundingBox();
const info = await p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const s = app.L.systems[0]; return { x: s.x, y: s.staves[0], sp: s.sp, bars: s.bars.map(b => [b.i, b.xs, b.x1, b.cols]) }; });
const k = box.width / 210, X = lx => box.x + (info.x + lx * info.sp) * k, Y = ly => box.y + (info.y + ly * info.sp) * k;
console.log(JSON.stringify(info));
const bar0 = info.bars[0];
await p.mouse.move(X(bar0[1] + 0.6), Y(3)); await p.waitForTimeout(80); await shot('ui2b');
console.log('Status:', await p.textContent('#status'));
await p.mouse.click(X(bar0[1] + 0.6), Y(3)); await p.waitForTimeout(150);
const text = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return app.L.parts[0].map(b => b.items.map(i => (i.kind === 'rest' ? 'r' : i.heads.map(h => 'CDEFGAB'[h.s] + h.o).join('+') + ':') + (i.full ? 'T' : i.base + '.'.repeat(i.dots))).join(' ')).join(' | '); });
console.log(await text());
const slot = async (bar, t, ly) => { const pos = await p.evaluate(async ([bar, t]) => { const { app } = await import('/js/ui/app.js'); const sys = app.L.systems.find(s => s.bars.some(b => b.i === bar)), b = sys.bars.find(b => b.i === bar), m = app.L.measures[bar], c = b.cols, end = m.t + m.len, T = m.t + t * 3360; let x = b.x1; if (T <= c[0][0]) x = c[0][1]; else for (let i = 0; i < c.length; i++) { const [t0, x0] = c[i], [t1, x1] = c[i + 1] || [end, b.x1]; if (T < t1) { x = x0 + (T - t0) / (t1 - t0) * (x1 - x0); break; } } return { x: sys.x + (x + 0.59) * sys.sp, y: sys.staves[0], sp: sys.sp }; }, [bar, t]); const bx = await sheet.boundingBox(); return [bx.x + pos.x * bx.width / 210, bx.y + (pos.y + ly * pos.sp) * bx.width / 210]; };
for (const [bar, t, ly] of [[0, 1, 2.5], [0, 2, 2], [0, 3, 1.5]]) { const [x, y] = await slot(bar, t, ly); await p.mouse.click(x, y); await p.waitForTimeout(60); }
console.log(await text());
// Akkordton dazu
{ const [x, y] = await slot(0, 0, 2); await p.mouse.move(x, y); console.log('Status:', await p.textContent('#status')); await p.mouse.click(x, y); }
console.log(await text());
// Achtel per Taste, im nächsten Takt; Tastatur-Eingabe
await p.keyboard.press('4');
const { spiel } = helfer(p); await spiel('c d e f g a h C');
console.log(await text());
await spiel('2 g 3 . g');
console.log(await text(), '| Status:', await p.textContent('#status'));
await shot('ui2c');
console.log(errs.join('\n') || 'keine Fehler');
await b.close();
