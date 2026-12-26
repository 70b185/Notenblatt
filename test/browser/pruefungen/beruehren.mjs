// Tippen, Halten, Verschieben und Wischen mit dem Finger
import { open } from '../lib.mjs';
const { b, c, p, errs, shot } = await open({ w: 1000, h: 640, touch: true });
const cdp = await c.newCDPSession(p);
const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
const text = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return app.L.parts[0].map(b => b.items.map(i => (i.kind === 'rest' ? 'r' : i.heads.map(h => 'CDEFGAB'[h.s] + h.o).join('+') + ':') + (i.full ? 'T' : i.base + '.'.repeat(i.dots))).join(' ')).join(' | '); });
await p.tap('text=Leeres Blatt beginnen'); await p.waitForTimeout(200);
const at = (bar, frac, ly) => p.evaluate(async ([bar, frac, ly]) => { const { app } = await import('/js/ui/app.js'); const sys = app.L.systems[0], b = sys.bars[bar], r = document.querySelector('.blatt').getBoundingClientRect(), k = r.width / 210; return [r.left + (sys.x + (b.xs + (b.x1 - b.xs) * frac + 0.59) * sys.sp) * k, r.top + (sys.staves[0] + ly * sys.sp) * k]; }, [bar, frac, ly]);
let [x, y] = await at(0, 0, 3);
await T('touchStart', [[x, y]]); await p.waitForTimeout(40); await T('touchEnd', []); await p.waitForTimeout(120);
console.log('Tippen:', await text());
[x, y] = await at(1, 0, 1);
await T('touchStart', [[x, y]]); await p.waitForTimeout(320); await shot('t1'); console.log('Halten:', await p.textContent('#status'));
const [x2, y2] = await at(1, 0.5, 2); await T('touchMove', [[x2, y2]]); await p.waitForTimeout(60); console.log('Verschoben:', await p.textContent('#status')); await T('touchEnd', []); await p.waitForTimeout(120);
console.log('Loslassen:', await text());
// Wischen darf nichts setzen
const top0 = await p.evaluate(() => document.querySelector('#pult').scrollTop);
await T('touchStart', [[500, 500]]); for (let i = 1; i < 8; i++) { await T('touchMove', [[500, 500 - i * 22]]); await p.waitForTimeout(12); } await T('touchEnd', []); await p.waitForTimeout(200);
console.log('Wischen:', await text(), 'gescrollt:', await p.evaluate(() => document.querySelector('#pult').scrollTop) - top0 > 100);
await shot('t2');
console.log(errs.join('\n') || 'keine Fehler');
await b.close();
for (const [name, o] of [['m-720', { w: 720, h: 900 }], ['m-400', { w: 400, h: 800, touch: true }]]) { const z = await open(o); await z.shot(name); console.log(name, z.errs.join() || 'ok'); await z.b.close(); }
