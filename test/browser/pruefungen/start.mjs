// Start ohne und mit gemerktem Stück, dazu die Umgebung einer gehosteten Seite nachgestellt
import { createRequire } from 'node:module'; import { open, SEITE } from '../lib.mjs';
const { b, c, p, errs } = await open({ w: 1512, h: 950 });
console.log('erster Start:', await p.inputValue('#f-title'), '| Hinweis sichtbar', await p.isVisible('#hinweis')); await p.fill('#f-title', 'Mein Lied'); await p.keyboard.press('Tab'); await p.waitForTimeout(700); await p.reload(); await p.waitForTimeout(500);
console.log('zweiter Start:', await p.inputValue('#f-title'), '| Hinweis sichtbar', await p.isVisible('#hinweis'));
const q = await c.newPage(); const e2 = []; q.on('pageerror', e => e2.push(e.message)); q.on('console', m => m.type() === 'error' && e2.push(m.text()));
await q.addInitScript(() => { const kept = JSON.parse(sessionStorage.getItem('kept') || 'null'); let snap = null; window.gesichert = []; window.claude = { use: async n => (n === 'downloads' ? { save: async o => { window.gesichert.push([o.filename, typeof o.data === 'string' ? o.data.length : o.data.size]); } } : null), hot: { snapshot: f => { snap = f; }, ready: f => setTimeout(() => f(kept || {}), 120), data: undefined } }; window.neu = () => { sessionStorage.setItem('kept', JSON.stringify(snap())); try { localStorage.clear(); } catch {} }; });
await q.goto(SEITE); await q.waitForTimeout(700); await q.fill('#f-title', 'Gehostet'); await q.keyboard.press('Tab'); await q.waitForTimeout(100); await q.evaluate(() => window.neu()); await q.reload(); await q.waitForTimeout(700);
console.log('neue Fassung der Seite:', await q.inputValue('#f-title'));
await q.click('#datei'); await q.click('.menue button:has(span:text-is("Als PDF"))'); await q.waitForTimeout(900); await q.click('#drucken'); await q.waitForTimeout(900); await q.click('#datei'); await q.click('.menue button:has(span:text-is("Sichern"))'); await q.waitForTimeout(200); console.log(await q.evaluate(() => JSON.stringify(window.gesichert))); 
console.log([...errs, ...e2].join('\n') || 'keine Fehler'); await b.close();
