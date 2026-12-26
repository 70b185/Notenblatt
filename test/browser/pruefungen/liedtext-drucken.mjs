// Liedtext drucken, Eingabefeld bleibt beim Verkleinern unter seiner Note
import { open, openSong, ablage } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1280, h: 860, dark: true });
await openSong(p, 'Stille Nacht'); await p.waitForTimeout(200); await p.click('#f-stil-skizze'); await p.waitForTimeout(200);
await p.click('[data-modus=text]'); await p.click('.silbe[data-v="0"] >> nth=3'); await p.waitForTimeout(200); await shot('d1');
await p.evaluate(async () => { window.print = () => { window.gedruckt = document.querySelector('#druckbogen').childElementCount; }; }); await p.click('#drucken'); await p.waitForTimeout(400); console.log('Druckseiten', await p.evaluate(() => window.gedruckt));
await p.pdf({ path: ablage('druck.pdf'), preferCSSPageSize: true, printBackground: false });
// Fenster schmaler ziehen: das Feld bleibt unter seiner Note
const off = () => p.evaluate(() => { const f = document.querySelector('.silbenfeld'); if (f.hidden) return 'zu'; const a = f.getBoundingClientRect(), s = document.querySelector('.silbe.weg text')?.getBoundingClientRect(); return s ? [Math.round(a.left + a.width / 2 - s.left - s.width / 2), Math.round(a.top - s.top)] : 'keine Silbe'; });
await p.click('.silbe[data-v="1"] >> nth=6'); await p.waitForTimeout(150); console.log('Feld zur Silbe', await off());
await p.setViewportSize({ width: 1000, height: 800 }); await p.waitForTimeout(300); console.log('schmaler', await off());
await p.click('#groesser').catch(() => {}); await p.waitForTimeout(300); console.log('größer', await off());
await p.click('[data-tafel=text]').catch(() => {}); await p.waitForTimeout(300); console.log('Tafel auf', await off()); await shot('d2');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
