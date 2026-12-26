// Markieren, Ziehen, Prüfung, Sichern, Öffnen, PDF, MusicXML, MIDI, Drucken
import { open, ablage, ROOT } from '../lib.mjs';
import { statSync } from 'node:fs';
const { b, c, p, errs, shot } = await open({ w: 1512, h: 950 });
const st = async t => console.log(t, '| Status:', await p.textContent('#status'), '| Meldung:', await p.textContent('#meldung'));
const at = (i, k = 0) => p.evaluate(async ([i, k]) => { const { app } = await import('/js/ui/app.js'); const L = app.L, ev = app.score.staves[0].events[i]; for (const sys of L.systems) for (const bb of sys.bars) for (const it of L.parts[0][bb.i].items) if (it.ev?.id === ev.id) { const r = document.querySelectorAll('.blatt')[sys.page].getBoundingClientRect(), q = r.width / 210, h = it.heads[k]; return [r.left + (sys.x + (it.x + h.x + it.hw / 2) * sys.sp) * q, r.top + (sys.staves[0] + h.y * sys.sp) * q]; } }, [i, k]);
const ev = i => p.evaluate(async i => { const { app } = await import('/js/ui/app.js'); const e = app.score.staves[0].events[i]; return JSON.stringify({ d: e.d / 3360, p: e.p.map(x => 'CDEFGAB'[x.s] + x.a + x.o).join('+'), art: e.art, dyn: e.dyn }); }, i);
// Note anklicken, ziehen
let [x, y] = await at(3);
await p.mouse.move(x, y); await p.waitForTimeout(40); await st('über Kopf');
await p.mouse.click(x, y); await p.waitForTimeout(60); await st('markiert'); console.log(await ev(3));
await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 14, { steps: 5 }); await st('ziehen'); await p.mouse.up(); await p.waitForTimeout(60); console.log('gezogen', await ev(3));
await p.keyboard.press('ArrowUp'); console.log('Pfeil', await ev(3));
await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); console.log('rückgängig', await ev(3));
await p.keyboard.press('Control+Shift+z'); console.log('wiederholt', await ev(3));
await p.keyboard.press('Control+z');
// Wert der markierten Note ändern
[x, y] = await at(1); await p.mouse.click(x, y); await p.click('#werkzeug [title^="Achtel"]'); console.log('Wert', await ev(1)); await p.keyboard.press('Control+z');
// Vorzeichen
await p.click('#werkzeug [title^="Kreuz"]'); console.log('Kreuz', await ev(1)); await p.keyboard.press('Control+z');
await p.keyboard.press('Escape');
// Zeichen
await p.click('[data-modus=zeichen]');
for (const [t, i] of [['Staccato', 1], ['Akzent', 2], ['mf', 1], ['Fermate', 7]]) { await p.click(`#werkzeug [title="${t}"]`); [x, y] = await at(i); await p.mouse.click(x, y); await p.waitForTimeout(40); }
await p.click('#werkzeug [title^="Bindebogen"]'); [x, y] = await at(3); await p.mouse.click(x, y); await st('Bogen 1'); [x, y] = await at(5); await p.mouse.click(x, y); await p.waitForTimeout(60);
console.log(await ev(1), await ev(2), await ev(7)); await shot('ui5a');
// Umschalt-Auswahl, Kopieren, Einfügen
await p.click('[data-modus=noten]');
[x, y] = await at(1); await p.mouse.click(x, y); [x, y] = await at(5); await p.keyboard.down('Shift'); await p.mouse.click(x, y); await p.keyboard.up('Shift'); await st('Bereich'); await p.keyboard.press('Control+c'); await st('kopiert');
await p.keyboard.press('Escape');
// Wiedergabe
await p.click('#play'); await p.waitForTimeout(1500); await shot('ui5b');
console.log('spielt:', await p.getAttribute('#play', 'aria-label'), await p.evaluate(async () => { const { klang } = await import('/js/ui/klangwerk.js'); return `${klang.ctx.state}, ${klang.samples.size} Klaviertöne, klingt: ${klang.live.size > 0}`; }));
await p.keyboard.press('Space'); await p.waitForTimeout(80); console.log('angehalten:', await p.getAttribute('#play', 'aria-label'));
// Klangfenster
await p.click('#klang'); await p.waitForTimeout(80); await shot('ui5c'); await p.keyboard.press('Escape');
// Dateien
for (const [label, ext] of [['Sichern', 'json'], ['Als PDF', 'pdf'], ['Als MusicXML', 'musicxml'], ['Als MIDI', 'mid']]) { await p.click('#datei'); if (ext === 'json') await shot('ui5d'); const [d] = await Promise.all([p.waitForEvent('download'), p.click(`.menue button:has(span:text-is("${label}"))`)]); const f = ablage('dl.') + ext; await d.saveAs(f); console.log(d.suggestedFilename(), statSync(f).size); }
// Öffnen
await p.click('#datei'); await p.click('.menue button:has(span:text-is("Neues Blatt"))'); await p.setInputFiles('#datei-wahl', ablage('dl.json')); await p.waitForTimeout(200); await st('geöffnet'); console.log(await ev(1));
await p.setInputFiles('#datei-wahl', ablage('dl.musicxml')); await p.waitForTimeout(200); await st('MusicXML');
await p.setInputFiles('#datei-wahl', ROOT + 'README.md'); await p.waitForTimeout(200); await st('falsche Datei');
// Neu laden: Stück bleibt
await p.waitForTimeout(700); await p.reload(); await p.waitForTimeout(600); console.log('nach Neuladen:', await p.inputValue('#f-title'), await ev(1));
// Druckansicht
await p.evaluate(() => { window.print = () => {}; }); await p.click('#drucken'); await p.emulateMedia({ media: 'print' }); await p.pdf({ path: ablage('druck.pdf'), preferCSSPageSize: true, printBackground: true });
console.log(errs.join('\n') || 'keine Fehler');
await b.close();
