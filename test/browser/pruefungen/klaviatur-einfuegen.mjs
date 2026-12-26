// Einfügen, Triolen, zwei Systeme, Rhythmus, Mausklick, Wiedergabe, Takte hinter dem Ende, Rückgängig
import { open } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
const state = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const { pitchName } = await import('/js/music/pitch.js'); const Q = 3360, r = x => Math.round(x / Q * 1000) / 1000, ev = s => s.staves.map(st => st.events.map(e => (e.p.map(pitchName).join('+') || 'r') + '@' + r(e.t) + ':' + r(e.d)).join(' ')).join(' || ');
  const t = app.trial && app.trial.score.staves.flatMap(s => s.events).find(e => e.id === app.trial.id); return `[${ev(app.score)}] Stelle ${app.cursor.si}/${r(app.cursor.t)}${t ? ' VORSCHAU ' + t.p.map(pitchName).join('+') + '@' + r(t.t) + ':' + r(t.d) : ''}${app.sel ? ' MARKIERT' : ''} Takte ${app.L.measures.length}`; });
const log = async n => console.log(n.padEnd(22), await state());
const go = async (n, ...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(25); } await log(n); };
await p.click('text=Leeres Blatt beginnen'); await p.waitForTimeout(100); await p.keyboard.press('m'); await p.waitForTimeout(150);
await go('vier Viertel', 'a', 'Enter', 's', 'Enter', 'd', 'Enter', 'f', 'Enter', 'Enter');
await go('zurück auf 2', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft');
await go('Enter öffnet', 'Enter'); await go('länger überdeckt', 'ArrowRight', 'ArrowRight', 'ArrowRight'); await go('kürzer bringt zurück', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft');
await p.click('#werkzeug >> text=Einschieben'); await go('mit Einschieben', 'ArrowRight', 'ArrowRight'); await go('wieder kurz', 'ArrowLeft', 'ArrowLeft'); await p.click('#werkzeug >> text=Einschieben');
await go('Staccato folgt', 'Escape'); 
await go('ans Ende', 'Shift+ArrowRight'); 
await p.click('[title^="Triole"]'); await p.keyboard.press('4'); await go('Triole', 'g', 'Enter', 'h', 'Enter', 'j', 'Enter', 'ArrowLeft'); await shot('k5'); await go('Triole weiter', 'ArrowRight', 'Enter');
await p.click('[title^="Triole"]'); await go('drei Takte weiter', 'Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight'); await go('dort setzen', 'k', 'Enter', 'Enter');
await go('Strg+Z', 'Control+z'); await go('Strg+Umschalt+Z', 'Control+Shift+z');
await go('Pause 0', '0'); await go('Entf', 'Backspace');
// Akkord mit Umschalt, umschreiben
await go('Umschalt fügt dazu', 'a', 'Shift+d', 'Shift+g', 'Enter'); await go('auch nach dem Setzen', 'Shift+u'); await go('als Kreuz', '#'); await go('als Be', '-');
// Punkt, Ziffern, Artikulation im Anpassen
await go('Punkt und Ziffer', '3', '.'); await p.click('[data-modus=zeichen]'); await p.click('#werkzeug [title^="Staccato"]'); await p.waitForTimeout(50);
console.log('Artikulation:', await p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return JSON.stringify(app.score.staves[0].events.at(-1).art) + ' ' + (app.sel ? 'noch markiert' : ''); }));
await go('Enter weiter', 'Enter');
// Mausklick verlegt die Stelle
const xy = await p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const s = app.L.systems[0], bb = s.bars[1], r = document.querySelector('.blatt').getBoundingClientRect(), k = r.width / 210; return [r.left + (s.x + (bb.xs + (bb.x1 - bb.xs) * .6) * s.sp) * k, r.top + (s.staves[0] + 1 * s.sp) * k]; });
await p.mouse.move(...xy); await p.waitForTimeout(60); console.log('Zeiger:', await p.textContent('#status')); await p.mouse.click(...xy); await p.waitForTimeout(60); await log('Klick'); await go('spielen', 'l'); await p.mouse.click(xy[0] - 60, xy[1]); await p.waitForTimeout(60); await log('Klick mit Vorschau');
await p.keyboard.press('Escape');
// Wiedergabe: Tasten klingen nur
await p.keyboard.press('Space'); await p.waitForTimeout(500); await go('mitspielen', 'a', 's'); console.log(await p.textContent('#status')); await p.keyboard.press('Space'); await p.waitForTimeout(100);
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
