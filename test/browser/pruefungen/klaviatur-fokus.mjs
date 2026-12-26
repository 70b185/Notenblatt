// Klaviatur, während andere Knöpfe und Felder benutzt werden
import { open } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
const state = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const { pitchName } = await import('/js/music/pitch.js'); const Q = 3360, r = x => Math.round(x / Q * 1000) / 1000, ev = s => s.staves.map(st => st.events.map(e => (e.p.map(pitchName).join('+') || 'r') + '@' + r(e.t) + ':' + r(e.d)).join(' ')).join(' || ');
  const t = app.trial && app.trial.score.staves.flatMap(s => s.events).find(e => e.id === app.trial.id); return `[${ev(app.score)}] Stelle ${app.cursor.si}/${r(app.cursor.t)}${t ? ' VORSCHAU ' + t.p.map(pitchName).join('+') + '@' + r(t.t) + ':' + r(t.d) : ''}${app.sel ? ' MARKIERT' : ''} Fokus ${document.activeElement.id || document.activeElement.tagName}`; });
const log = async n => console.log(n.padEnd(24), await state()); const go = async (n, ...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(25); } await log(n); };
await p.click('text=Leeres Blatt beginnen'); await p.click('#klaviatur'); await p.waitForTimeout(100);
await go('a', 'a'); await p.click('#werkzeug [title^="Kreuz"]'); await log('Kreuz auf Vorschau'); await p.click('#werkzeug [title^="Pause"]'); await log('Pausenknopf');
// Seitenleiste mit der Maus, dann weiterspielen
await go('s', 's'); await p.click('#f-stil-jazz'); await p.waitForTimeout(80); await log('Stil gewechselt'); await go('Enter setzt trotzdem', 'Enter');
await p.click('[data-tafel=folge]'); await p.waitForTimeout(80); await p.click('.stufen .chip >> nth=0'); await p.waitForTimeout(80); await go('nach Akkord-Chip', 'Enter', 'd', 'Enter'); console.log(await p.evaluate(async () => (await import('/js/ui/app.js')).app.score.chords.map(c => c.c).join(' ')));
await p.click('[data-tafel=stueck]'); await p.fill('#f-title', 'Asdf'); await p.keyboard.press('Enter'); await p.waitForTimeout(80); await log('Titel, Enter'); await go('Taste danach', 'g'); console.log('Titel:', await p.inputValue('#f-title'));
await p.keyboard.press('Escape'); await p.keyboard.press('Control+a'); await go('alles markiert, rauf', 'ArrowUp'); await go('weiter', 'Enter');
await p.click('#ansicht'); await p.click('#werkzeug >> text=Klopfen'); await go('Klopfen', 'a', 'Enter'); await shot('k6');
await go('M aus', 'm'); await go('normale Eingabe', 'Enter');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
