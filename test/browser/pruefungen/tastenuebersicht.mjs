// Tastenübersicht in fünf Fenstern: passt in die Breite
import { open, ablage } from '../lib.mjs';
for (const [n, o, mac] of [['de', { w: 1512, h: 860, lang: 'de-AT' }, false], ['mac', { w: 1512, h: 860, lang: 'de-AT' }, true], ['en', { w: 1440, h: 860, lang: 'en-US', dark: true }, false], ['schmal', { w: 700, h: 900, lang: 'de-AT' }, false], ['handy', { w: 390, h: 800, lang: 'de-AT', touch: true, scale: 2 }, false]]) {
  const { b, c, p, errs } = await open(o);
  if (mac) { await p.addInitScript(() => { Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' }); const map = new Map(Object.entries({ KeyY: 'z', KeyZ: 'y', Semicolon: 'ö', Quote: 'ä' })); if (navigator.keyboard) Object.defineProperty(navigator.keyboard, 'getLayoutMap', { value: async () => map }); }); await p.reload(); await p.waitForTimeout(700); }
  if (n === 'handy') { await p.click('#datei'); await p.waitForTimeout(60); await p.click('.menue >> text=Tasten'); } else await p.click('#hilfe');
  await p.waitForTimeout(150); await p.screenshot({ path: ablage(`ueb-${n}.png`) });
  console.log(n, await p.evaluate(() => { const d = document.getElementById('dialog'); return `${d.scrollHeight}/${d.clientHeight} breit ${d.scrollWidth}/${d.clientWidth}`; }), errs.join(' ') || 'ok'); await b.close();
}
