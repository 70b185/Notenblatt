// gesetzte Pausen bleiben sichtbar, Eingabemarke steht richtig; Rhythmusansicht
import { open, helfer } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
await p.click('text=Leeres Blatt beginnen'); await p.waitForTimeout(100);
await helfer(p).spiel('4 c d 0 e 3 f g');
const probe = () => p.evaluate(() => ({ pausen: [...document.querySelectorAll('.blatt .inhalt .pause use')].map(u => u.getAttribute('href')).join(' '), marke: [...document.querySelectorAll('.eingabe')].map(e => e.closest('.ueber')?.getAttribute('class') || 'FALSCH').join(), status: document.querySelector('#status').textContent }));
console.log(await probe());
await p.click('#ansicht'); await p.waitForTimeout(150); console.log(await probe());
await p.click('#werkzeug >> text=Zählzeiten'); await p.waitForTimeout(150); await shot('t1');
await p.click('[title^="Schrägstriche"]'); await p.waitForTimeout(150); await shot('t2');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
