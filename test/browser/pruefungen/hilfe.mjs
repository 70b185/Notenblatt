// Kurzanleitung und Tasten: Größe des Fensters am Rechner und am Handy
import { open, ablage } from '../lib.mjs';
for (const [n, o] of [['de', { w: 1440, h: 900, lang: 'de-AT' }], ['en', { w: 1366, h: 700, lang: 'en-US', dark: true }], ['handy', { w: 390, h: 800, lang: 'de-AT', touch: true, scale: 2 }]]) {
  const { b, p, errs } = await open(o);
  if (n === 'handy') { await p.click('#datei'); await p.waitForTimeout(60); await p.click('.menue >> text=Kurzanleitung'); } else await p.click('#hilfe');
  await p.waitForTimeout(250); await p.screenshot({ path: ablage(`hilfe-${n}-1.png`) });
  await p.click('.hilfe-reiter button:nth-child(2)'); if (n !== 'en') await p.click('.tastatur button'); await p.waitForTimeout(150); await p.screenshot({ path: ablage(`hilfe-${n}-2.png`) });
  console.log(n, await p.evaluate(() => { const d = document.getElementById('dialog'); return `${d.scrollHeight}/${d.clientHeight} breit ${d.scrollWidth}/${d.clientWidth}`; }), errs.join(' ') || 'ok'); await b.close();
}
