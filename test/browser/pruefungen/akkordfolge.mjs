// Akkordfolge: Stufen anklicken, eintippen, auf Takte verteilen, Fehlertexte
import { open } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
const say = async () => console.log('Status:', await p.textContent('#status'), '| Meldung:', await p.textContent('#meldung'));
const chords = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return app.score.chords.map(c => c.t / 3360 + ':' + c.c).join(' ') + ' | Takte ' + app.L.measures.length + ' bars ' + app.score.bars; });
await p.click('text=Leeres Blatt beginnen');
await p.click('[data-tafel=folge]'); await p.waitForTimeout(150);
for (const c of ['C', 'Am', 'F', 'G']) { await p.click(`.stufen .chip:has-text("${c}") >> nth=0`); await p.waitForTimeout(40); }
console.log(await chords());
await shot('ui3a');
await p.selectOption('#g-len', '2');
await p.click('.stufen .chip:has-text("Am")'); await p.click('.stufen .chip:has-text("Dm")'); await p.click('.stufen .chip:has-text("mit 7")'); await p.click('.stufen .chip:has-text("G7")');
console.log(await chords());
// ziehen: G7 (Takt 6) auf Zählzeit 4
const g7 = await p.$('.block:has-text("G7")'); const bb = await g7.boundingBox();
const cell = await (await p.$$('.zeile'))[5].$$('[data-zeit]'); const cb = await cell[3].boundingBox();
await p.mouse.move(bb.x + 12, bb.y + 20); await p.mouse.down(); await p.mouse.move(cb.x + 20, cb.y + 20, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(100);
console.log(await chords());
await p.click('summary:has-text("Folge eintippen")'); await p.waitForTimeout(60);
await p.fill('#g-text', 'Dm7 | G7 | Cmaj7 . . Am7 | F G E7 | Am'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
console.log(await chords()); await say();
await p.fill('#g-text', 'Dm7 | Gxx'); await p.click('text=Text übernehmen'); console.log('Fehler:', await p.textContent('.tafel .fehl >> nth=1'));
await p.fill('#g-text', 'Am F C G'); await p.selectOption('#g-per', '0.5'); await p.fill('#g-text', 'Am F C G'); await p.click('text=Text übernehmen'); await p.waitForTimeout(80);
console.log(await chords());
await p.click('text=Folge verdoppeln'); await p.waitForTimeout(80); console.log(await chords());
await p.selectOption('#g-vorlage', { label: '12-Takt-Blues' }); await p.waitForTimeout(80); console.log(await chords()); await say();
await p.evaluate(() => { document.querySelector('.tafel').scrollTop = 0; });
await shot('ui3b');
await p.click('text=Melodie darübersetzen'); await p.waitForTimeout(200); await say();
await p.mouse.move(700, 330); await p.waitForTimeout(100); await shot('ui3c');
console.log(errs.join('\n') || 'keine Fehler');
await b.close();
