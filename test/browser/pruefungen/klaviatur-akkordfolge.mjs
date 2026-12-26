// Klaviatur über einer Akkordfolge, auch mehrere Töne zugleich
import { open } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
await p.click('text=Mit einer Akkordfolge beginnen'); await p.waitForTimeout(150);
await p.click('#klaviatur'); await p.waitForTimeout(200);
const go = async ks => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(25); } };
await shot('k0');
await go(['s', 'Enter', 'g', 'Enter', 'j', 'Enter', 'ArrowRight', 'Enter', 'ArrowRight', 'k', 'Enter', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']); await shot('k1');
await p.keyboard.down('s'); await p.keyboard.down('g'); await p.keyboard.down('j'); await p.waitForTimeout(80); await shot('k2'); for (const k of 'sgj') await p.keyboard.up(k);
await p.waitForTimeout(250); await go(['Enter', 'Enter', 'Shift+ArrowRight']); await shot('k3');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
