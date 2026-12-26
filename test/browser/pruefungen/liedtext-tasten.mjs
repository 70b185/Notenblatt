// Tasten beim Texten: Leertaste, Striche, Rücktaste, Rückgängig, Esc
import { open, openSong } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
const state = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const { singable } = await import('/js/model/liedtext.js'); const st = app.score.staves[0], f = document.querySelector('.silbenfeld'); return singable(st).slice(0, 12).map(e => { const y = e.ly?.[0]; return y ? y.s + y.c : '·'; }).join(' ') + ` | Feld ${f.hidden ? 'zu' : JSON.stringify(f.value) + (document.activeElement === f ? ' aktiv' : ' OHNE FOKUS')} an ${singable(st).findIndex(e => document.querySelector('.silbe.weg')?.dataset.e === e.id)} | Fokus ${document.activeElement.id || document.activeElement.className}`; });
const key = async (n, ...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(25); } console.log(n.padEnd(26), await state()); };
await openSong(p, 'Stille Nacht'); await p.waitForTimeout(200); await p.click('[data-modus=text]'); await p.waitForTimeout(50);
await key('Enter öffnet', 'Enter'); await key('Leertaste geht weiter', ' '); await key('noch zweimal', ' ', ' '); await key('Strich geht weiter', '-'); await key('zurück mit Umschalt+Tab', 'Shift+Tab'); 
await key('Strg+Z', 'Control+z'); await key('Strg+Y', 'Control+y'); await key('Strg+Z', 'Control+z');
await key('Unterstrich hält', '_'); await key('Strg+Z', 'Control+z'); await key('Rücktaste löscht Silbe', 'Backspace'); await key('Rücktaste geht zurück', 'Backspace'); await key('Strg+Z', 'Control+z'); await key('Strg+Z', 'Control+z'); await key('Esc', 'Escape'); await key('Buchstaben tun nichts', 'c', 'd', 's'); await key('Enter wieder', 'Enter');
await key('Esc', 'Escape'); 
for (const [st, n] of [['klassisch', 1], ['skizze', 2], ['jazz', 3]]) { await p.click('#f-stil-' + st); await p.waitForTimeout(100); if (n === 1) { await p.click('text=Zählzeiten unter den Noten'); await p.click('[data-modus=zeichen]'); await p.waitForTimeout(100); } await p.waitForTimeout(150); await shot('z' + n); }
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
