// Liedtext auf einem schmalen Bildschirm mit Bildschirmtastatur
import { open, openSong } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 400, h: 820, touch: true });
await openSong(p, 'Stille Nacht', 'tap'); await p.waitForTimeout(300);
await p.tap('[data-modus=text]'); await p.waitForTimeout(100); console.log(await p.textContent('#status'));
await p.locator('.silbe[data-v="0"]').nth(4).tap(); await p.waitForTimeout(200); await shot('t1');
const st = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const { singable } = await import('/js/model/liedtext.js'); const f = document.querySelector('.silbenfeld'); return singable(app.score.staves[0]).slice(0, 9).map(e => { const y = e.ly?.[0]; return y ? y.s + y.c : '·'; }).join(' ') + ` | Feld ${f.hidden ? 'zu' : JSON.stringify(f.value) + (document.activeElement === f ? ' aktiv' : ' OHNE FOKUS')} ${getComputedStyle(f).fontSize}`; });
console.log(await st());
// Android-Tastatur: Text kommt ohne keydown über insertText
await p.keyboard.insertText('Hei-'); await p.waitForTimeout(80); console.log('insertText', await st());
await p.keyboard.insertText('li'); await p.waitForTimeout(40); await p.tap('.werkzeug button:has-text("Trennen")'); await p.waitForTimeout(150); console.log('Knopf Trennen', await st());
await p.keyboard.insertText('ge'); await p.tap('.werkzeug button:has-text("Weiter")'); await p.waitForTimeout(150); console.log('Knopf Nächste', await st());
await shot('t2');
await p.tap('.werkzeug .strophen button >> nth=1'); await p.waitForTimeout(150); console.log('Strophe 2', await st()); await shot('t3');
await p.keyboard.press('Enter'); await p.waitForTimeout(150); console.log('fertig', await st());
console.log('Überlauf', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
