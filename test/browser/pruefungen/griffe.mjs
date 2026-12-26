// Griffe über den Noten und am Anfang, beides unabhängig
import { open, openSong, ablage } from '../lib.mjs';
const lang = process.argv[2] || 'de-AT', w = +(process.argv[3] || 1440), de = lang.startsWith('de');
const { b, p, errs } = await open({ w, h: 900, lang });
await openSong(p, de ? 'Stille Nacht' : 'Silent Night'); await p.click(`[role=tab]:text-is("${de ? 'Akkorde' : 'Chords'}")`); await p.waitForTimeout(150);
const A = p.locator('.werkzeug button', { hasText: de ? 'über den Noten' : 'above the notes' }), B = p.locator('.werkzeug button', { hasText: de ? 'am Anfang' : 'at the top' });
const st = async n => console.log(n.padEnd(16), await A.getAttribute('aria-pressed'), await B.getAttribute('aria-pressed'), await p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return `${app.score.page.grips} | Griffe über den Noten: ${document.querySelectorAll('.griff').length} | Seiten ${app.L.pages.length} | erste Zeile bei ${app.L.systems[0].y.toFixed(1)}`; }), '| Tafel', await p.evaluate(() => ['ueber', 'anfang'].map(x => document.getElementById('f-grips-' + x)?.checked).join(' ')));
await st('Anfang'); await A.click(); await p.waitForTimeout(80); await st('beides'); await p.screenshot({ path: ablage(`griffe-${lang}-${w}.png`) });
await B.click(); await p.waitForTimeout(60); await st('nur oben'); await A.click(); await p.waitForTimeout(60); await st('keine');
if (w > 1000) { await p.click('#f-grips-anfang'); await p.waitForTimeout(60); await p.click('#f-grips-ueber'); await p.waitForTimeout(60); await st('über die Tafel'); await p.locator('#f-grips-ueber').scrollIntoViewIfNeeded(); await p.screenshot({ path: ablage(`griffe-tafel-${lang}.png`), clip: { x: 0, y: 58, width: 345, height: 800 } }); }
await p.keyboard.press('Control+z'); await p.waitForTimeout(60); await st('Strg+Z');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
