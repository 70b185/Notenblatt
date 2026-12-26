// Klaviatur mit mehreren Systemen, Rhythmuszeile und Bassschlüssel
import { open } from '../lib.mjs';
const state = p => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const { pitchName } = await import('/js/music/pitch.js'); const Q = 3360, r = x => Math.round(x / Q * 1000) / 1000, ev = s => s.staves.map(st => st.events.map(e => (e.p.map(pitchName).join('+') || 'r') + '@' + r(e.t) + ':' + r(e.d)).join(' ')).join(' || ');
  const t = app.trial && app.trial.score.staves.flatMap(s => s.events).find(e => e.id === app.trial.id); return `[${ev(app.score)}] Stelle ${app.cursor.si}/${r(app.cursor.t)} Okt ${app.kb.oct}${t ? ' VORSCHAU ' + t.p.map(pitchName).join('+') + '@' + r(t.t) + ':' + r(t.d) : ''}${app.sel ? ' MARKIERT' : ''} | ${document.querySelector('#status').textContent}`; });
{ // Klavier mit zwei Systemen und Rhythmuszeile
  const { b, p, errs, shot } = await open({ w: 1512, h: 950 }); const log = async n => console.log(n.padEnd(20), await state(p)); const go = async (n, ...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(25); } await log(n); };
  await p.click('text=Leeres Blatt beginnen'); await p.waitForTimeout(100);
  const add = async t => { await p.evaluate(t => { [...document.querySelectorAll('.tafel button')].find(b => b.textContent.includes(t))?.click(); }, t); await p.waitForTimeout(100); };
  await add('System dazu'); await add('Rhythmuszeile dazu'); console.log(await p.evaluate(async () => (await import('/js/ui/app.js')).app.score.staves.map(s => s.inst + '/' + s.clef).join(', ')));
  await p.click('#klaviatur'); await p.waitForTimeout(100); await go('oben', 'a', 'Enter', 'Enter'); await go('eine Zeile tiefer', 'ArrowDown'); await shot('k6'); await go('unten', 'a', 'Enter', 'Enter'); await go('noch tiefer', 'ArrowDown'); await go('Schlag', 'g', 'Enter', 'ArrowRight', 'ArrowUp', 'Enter', 'h', 'Enter'); await shot('k7'); await go('wieder hoch', 'Enter', 'ArrowUp', 'ArrowUp', 'ArrowUp');
  await p.click('#ansicht'); await p.waitForTimeout(100); await go('Rhythmusansicht', 'd', 'Enter', 'ArrowUp'); await shot('k8');
  console.log(errs.join('\n') || 'keine Fehler'); await b.close(); }
{ // Finger auf dem Tablet
  const { b, p, errs, shot } = await open({ w: 1000, h: 640, touch: true }); const log = async n => console.log(n.padEnd(20), await state(p));
  await p.tap('text=Leeres Blatt beginnen'); await p.waitForTimeout(100); await p.tap('#klaviatur'); await p.waitForTimeout(150); await log('an');
  await p.tap('.tasten button:has(b:text-is("G"))'); await p.waitForTimeout(80); await log('Taste G getippt'); await p.tap('.hebel [aria-label^="Position vor"]'); await log('vor'); await p.tap('.enter'); await log('Setzen'); await p.tap('.hebel [aria-label^="länger"]'); await log('länger'); await p.tap('.hebel [aria-label^="Halbton höher"]'); await log('höher'); await p.tap('.enter'); await log('Weiter'); await shot('k9');
  // zwei Finger = Akkord
  const cdp = await p.context().newCDPSession(p); const at = async l => { const r = await p.locator(`.tasten button:has(b:text-is("${l}"))`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height - 14 }; }; const A = await at('A'), D = await at('D');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...A, id: 1 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...A, id: 1 }, { ...D, id: 2 }] }); await p.waitForTimeout(80); await log('zwei Finger'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(250); await log('losgelassen');
  console.log(errs.join('\n') || 'keine Fehler'); await b.close(); }
for (const [n, o] of [['k-720', { w: 720, h: 900 }], ['k-400', { w: 400, h: 800, touch: true }], ['k-dark', { w: 1280, h: 800, dark: true }]]) {
  const { b, p, errs, shot } = await open(o); await p.click('#klaviatur'); await p.waitForTimeout(150); await p.keyboard.press('h'); await p.waitForTimeout(150); await shot(n);
  console.log(n, 'Überlauf', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth + ' ' + [...document.querySelectorAll('.klavier *, .fuss *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).join(',')), errs.join('\n') || 'ok'); await b.close();
}
