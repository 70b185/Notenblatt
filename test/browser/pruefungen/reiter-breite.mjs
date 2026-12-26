// Reiter der Seitenleiste passen, Prüfung springt zur Fundstelle
import { open, helfer } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1200, h: 760 });
await p.click('text=Leeres Blatt beginnen'); await p.click('[data-tafel=text]'); await p.waitForTimeout(100);
await p.click('#t-text'); await p.keyboard.type('Freu-de schö-ner Göt-ter-fun-ken', { delay: 4 }); await p.waitForTimeout(120);
console.log(await p.evaluate(() => [...document.querySelectorAll('.register button')].map(e => `${e.textContent.trim()}${e.scrollWidth > e.clientWidth ? ' ZU ENG' : ''}`).join(' | ')));
await shot('e1');
await p.click('[data-tafel=pruefung]'); await p.waitForTimeout(120); await shot('e2'); await p.click('.befunde button.text'); await p.waitForTimeout(120); console.log('springt zu', await p.evaluate(() => document.querySelector('[data-tafel][aria-selected=true]').dataset.tafel));
await p.click('[data-tafel=text]'); await p.waitForTimeout(120); 
await p.click('[data-modus=noten]'); await p.click('#pult'); await p.keyboard.press('Escape'); await helfer(p).spiel('e e f g g f e d'); await p.waitForTimeout(100); await shot('e3');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
