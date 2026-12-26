// Alte und neue Dateien gemischt: Der Editor holt einmal alles frisch und startet, ohne Schleife
import { chromium, ROOT, SEITE, BROWSER } from '../lib.mjs';
import { readFileSync } from 'node:fs';
const b = await chromium.launch({ ...BROWSER, args: ['--no-sandbox', '--no-proxy-server'] });
const good = readFileSync(ROOT + 'js/ui/vorlagen.js', 'utf8'), old = good.replace('export function carols', 'function carols');
for (const [name, stale] of [['einmal veraltet', n => n === 1], ['immer kaputt', () => true], ['alles frisch', () => false]]) {
  const c = await b.newContext({ locale: 'de-AT' }), p = await c.newPage(); let n = 0, pages = 0; const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('framenavigated', () => pages++);
  await p.route('**/js/ui/vorlagen.js', r => { n++; r.fulfill({ contentType: 'text/javascript', body: stale(n) ? old : good }); });
  await p.goto(SEITE); await p.waitForTimeout(2500);
  console.log(name.padEnd(16), 'gestartet:', await p.evaluate(() => !document.documentElement.classList.contains('wartet')), '| Seitenaufrufe', pages, '| Datei geholt', n, '| Merker', await p.evaluate(() => sessionStorage.getItem('notenblatt.frisch')), '|', errs[0]?.slice(0, 90) || 'keine Fehler');
  await c.close();
}
await b.close();
