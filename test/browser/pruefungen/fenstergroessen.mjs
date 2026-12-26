// Schmale, breite und dunkle Fenster: nichts läuft über den Rand
import { open } from '../lib.mjs';
for (const [name, o] of [['m-720', { w: 720, h: 900 }], ['m-tab', { w: 1000, h: 640, touch: true, dark: true }], ['m-400', { w: 400, h: 800, touch: true }], ['m-dark', { w: 1512, h: 900, dark: true }]]) {
  const { b, p, errs, shot } = await open(o);
  await shot(name);
  if (name === 'm-720') { await p.click('[data-tafel=folge]'); await p.waitForTimeout(100); await shot(name + 'b'); }
  const over = await p.evaluate(() => ({ body: document.documentElement.scrollWidth - innerWidth, klein: [...document.querySelectorAll('button,select,input')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 34 && !e.matches('[type=checkbox],[type=range]')).map(e => e.id || e.textContent.slice(0, 20)).slice(0, 8) }));
  console.log(name, JSON.stringify(over), errs.join('\n') || 'keine Fehler');
  await b.close();
}
