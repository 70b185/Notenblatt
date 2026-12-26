// Liedtext in Skizze und Klassisch, zusammen mit der Klaviatur
import { open, openSong } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
await openSong(p, 'Stille Nacht'); await p.waitForTimeout(200);
console.log('Werkzeugzeile einzeilig:', await p.evaluate(() => document.querySelector('.leiste').offsetHeight)); await p.click('#f-stil-skizze'); await p.waitForTimeout(300);
await p.click('[data-modus=text]'); await p.waitForTimeout(80); console.log(await p.textContent('#status'));
await p.click('.silbe[data-v="0"] >> nth=9'); await p.waitForTimeout(150); await shot('l6');
await p.click('#f-stil-klassisch'); await p.waitForTimeout(200); await p.click('.silbe[data-v="1"] >> nth=8'); await p.waitForTimeout(150); await p.keyboard.type('Hirt'); await p.waitForTimeout(80); await shot('l7'); await p.keyboard.press('Escape'); await p.keyboard.press('Control+z');
await p.click('[data-modus=noten]'); await p.click('#klaviatur'); await p.waitForTimeout(200); await p.keyboard.press('Shift+ArrowLeft'); await p.keyboard.press('Shift+ArrowLeft'); await p.keyboard.press('d'); await p.waitForTimeout(150); await shot('l8');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
