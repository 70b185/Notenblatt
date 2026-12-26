// Akkorde auf dem Blatt, Griffe wechseln, Wiederholungen, Klammern, Taktwechsel, Takte einfügen
import { open } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
const st = async t => console.log(t, '| Status:', await p.textContent('#status'), '| Meldung:', await p.textContent('#meldung'));
const pos = (bar, lx, ly) => p.evaluate(async ([bar, lx, ly]) => { const { app } = await import('/js/ui/app.js'); const sys = app.L.systems.find(s => s.bars.some(b => b.i === bar)), b = sys.bars.find(b => b.i === bar); const r = document.querySelectorAll('.blatt')[sys.page].getBoundingClientRect(), k = r.width / 210; const x = lx === 'mid' ? (b.xs + b.x1) / 2 : b.xs + lx; return [r.left + (sys.x + x * sys.sp) * k, r.top + (sys.staves[0] + ly * sys.sp) * k]; }, [bar, lx, ly]);
const marks = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return JSON.stringify(app.score.marks) + ' Takte ' + app.L.measures.length; });
await p.click('[data-tafel=folge]'); await p.waitForTimeout(100);
await p.click('[data-modus=akkorde]');
{ const [x, y] = await pos(2, 6, -6); await p.mouse.move(x, y); await p.waitForTimeout(60); await st('Akkordmodus'); await p.mouse.click(x, y); await p.waitForTimeout(150); }
await p.keyboard.type('F#m7b5/C'); await p.waitForTimeout(150); await shot('ui4a');
await p.keyboard.press('Enter'); await p.waitForTimeout(80);
console.log(await p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return app.score.chords.slice(0, 5).map(c => c.t / 3360 + ':' + c.c).join(' '); }));
// vorhandenen Akkord anklicken, Griff wechseln, selbst greifen
await p.click('.griff >> nth=0', { force: true }); await p.waitForTimeout(120);
await p.click('[aria-label="Nächster Griff"]'); await p.waitForTimeout(60);
await p.click('.griffbild rect.feld >> nth=3'); await p.waitForTimeout(80); await shot('ui4b');
console.log('Griff', await p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return JSON.stringify(app.score.chords[0]); }));
await p.click('.popover >> text=Fertig');
await p.click('[data-modus=takte]'); await p.waitForTimeout(60);
for (const [tool, bar] of [['Wiederholung Anfang', 1], ['Klammer 1', 3], ['Klammer 1', 4], ['Klammer 2', 5], ['Segno', 6], ['Doppelstrich', 8]]) { await p.click(`#werkzeug [title="${tool}"]`); const [x, y] = await pos(bar, 'mid', 2); await p.mouse.move(x, y); await p.mouse.click(x, y); await p.waitForTimeout(40); }
await p.click('#werkzeug [title="Wiederholung Ende"]'); { const [x, y] = await pos(4, 'mid', 2); await p.mouse.click(x, y); await p.mouse.move(x + 4, y); await p.waitForTimeout(60); }
await st('Takte'); console.log(await marks()); await shot('ui4c');
await p.click('#werkzeug >> text=Taktart'); { const [x, y] = await pos(7, 'mid', 2); await p.mouse.click(x, y); await p.waitForTimeout(100); await p.click('.popover .chip:has-text("3/4")'); await shot('ui4d'); await p.click('.popover >> text=Übernehmen'); }
console.log(await marks());
await p.click('#werkzeug >> text=Einfügen'); { const [x, y] = await pos(2, 'mid', 2); await p.mouse.click(x, y); await p.waitForTimeout(60); } console.log(await marks());
await p.click('#werkzeug >> text=Löschen'); { const [x, y] = await pos(2, 'mid', 2); await p.mouse.click(x, y); await p.waitForTimeout(60); } console.log(await marks()); await st('');
await p.click('[data-tafel=pruefung]'); await p.waitForTimeout(300); await shot('ui4e');
console.log(errs.join('\n') || 'keine Fehler');
await b.close();
