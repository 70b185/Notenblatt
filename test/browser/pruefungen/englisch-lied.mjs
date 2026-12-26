// Englische Oberfläche mit Lied, Klaviatur und Akkordfenster
import { open, openSong } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950, lang: 'en-GB' });
await p.click('#datei'); await p.waitForTimeout(80); await shot('en-datei'); await p.keyboard.press('Escape'); await openSong(p, 'Silent Night'); await p.waitForTimeout(250);
await p.click('[data-tafel=text]'); await p.waitForTimeout(100); await p.click('#klaviatur'); await p.waitForTimeout(150); await p.keyboard.press('f'); await p.waitForTimeout(150); await shot('en-klavier');
console.log(await p.textContent('#status')); await p.keyboard.press('Escape'); await p.waitForTimeout(80); console.log(await p.textContent('#status'));
await p.keyboard.press('Escape'); await p.waitForTimeout(80); await p.click('[data-modus=akkorde]'); const c = await p.locator('.inhalt [data-c]').nth(1).boundingBox(); await p.mouse.click(c.x + 8, c.y + 8); await p.waitForTimeout(200); await shot('en-akkord');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
