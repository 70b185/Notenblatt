// Vorlagen nur mit der Tastatur: Menü, Fenster, Lied, spielen
import { open } from '../lib.mjs';
const { b, p, errs } = await open({});
await p.focus('#datei'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
for (let i = 0; i < 7; i++) await p.keyboard.press('Tab');
console.log('im Menü auf:', await p.evaluate(() => document.activeElement.textContent));
await p.keyboard.press('Enter'); await p.waitForTimeout(150);
console.log('Fenster offen:', await p.evaluate(() => document.getElementById('dialog').open), '| Fokus:', await p.evaluate(() => document.activeElement.textContent));
await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
console.log('auf:', await p.evaluate(() => document.activeElement.textContent)); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
console.log('Stück:', await p.inputValue('#f-title'), '| Fokus:', await p.evaluate(() => document.activeElement.id));
await p.keyboard.press(' '); await p.waitForTimeout(700); console.log('spielt:', await p.evaluate(async () => (await import('/js/ui/klangwerk.js')).spieler.on)); await p.keyboard.press(' '); await p.waitForTimeout(100);
await p.keyboard.press('Control+z'); await p.waitForTimeout(100); console.log('zurück:', await p.inputValue('#f-title')); await p.keyboard.press('Control+Shift+z'); await p.waitForTimeout(100); console.log('wieder vor:', await p.inputValue('#f-title'));
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
