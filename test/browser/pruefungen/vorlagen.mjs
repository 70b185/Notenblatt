// Fenster mit den Weihnachtsliedern: öffnen, Lied nehmen, zurückholen
import { open, ablage } from '../lib.mjs';
const lang = process.argv[2] || 'de-AT', w = +(process.argv[3] || 1280), H = +(process.argv[4] || 800), tag = `${lang}-${w}` + (process.argv[5] || '');
const { b, p, errs } = await open({ w, h: H, scale: 1, lang, dark: process.argv[5] === 'dunkel' });
await p.click('#datei'); await p.waitForTimeout(150); await p.screenshot({ path: ablage(`vorl-menue-${tag}.png`) });
await p.click('.menue button:has-text("…"):not(:has-text("Öffnen")):not(:has-text("Open"))'); await p.waitForTimeout(250);
await p.screenshot({ path: ablage(`vorl-liste-${tag}.png`) });
console.log(tag, await p.evaluate(() => { const d = document.getElementById('dialog'); return JSON.stringify({ hoch: d.scrollHeight, sichtbar: d.clientHeight, breit: [d.scrollWidth, d.clientWidth], lieder: d.querySelectorAll('.lieder li').length }); }));
await p.click('.lieder button:has-text("' + (lang.startsWith('de') ? 'Stille Nacht' : 'Silent Night') + '")'); await p.waitForTimeout(300);
await p.screenshot({ path: ablage(`vorl-lied-${tag}.png`) });
console.log('Fokus:', await p.evaluate(() => document.activeElement.id), '| Meldung:', await p.textContent('#meldung'), '| Titel:', await p.evaluate(async () => (await import('/js/ui/app.js')).app.score.title));
await p.keyboard.press('Control+z'); await p.waitForTimeout(100);
console.log('zurück:', await p.evaluate(async () => (await import('/js/ui/app.js')).app.score.title));
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
