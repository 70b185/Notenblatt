// Text einfügen ohne offenes Feld, Marke beim Tippen, Enter an der Marke
import { open, helfer } from '../lib.mjs';
const { b, c, p, errs, shot } = await open({ w: 1440, h: 860 }); const { key, log, spiel } = helfer(p); await c.grantPermissions(['clipboard-read', 'clipboard-write']);
const silben = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return app.score.staves[0].events.map(e => e.ly?.[0] ? e.ly[0].s + e.ly[0].c : '·').join(' ') + ' | Feld ' + (document.querySelector('.silbenfeld').hidden ? 'zu' : 'offen „' + document.querySelector('.silbenfeld').value + '“') + ' | Marke ' + document.querySelectorAll('.eingabe').length; });
await p.click('.hinweis button >> nth=0'); await p.waitForTimeout(100); await spiel('c d e f g a'); await p.click('[data-modus=text]'); await p.waitForTimeout(50); console.log('Reiter  ', await silben());
await p.evaluate(() => navigator.clipboard.writeText('Al-le mei-ne ')); await p.keyboard.press('Control+v'); await p.waitForTimeout(150); console.log('Strg+V  ', await silben()); await shot('w1');
await p.keyboard.press('Escape'); await p.waitForTimeout(50); console.log('Esc     ', await silben()); await key('', 'Shift+ArrowLeft', 'Shift+ArrowLeft', 'ArrowRight', 'ArrowRight', 'Enter'); console.log('Enter an der Marke (2. Note)', await silben()); await p.keyboard.press('Escape'); await key('', 'Delete'); console.log('Entf    ', await silben());
await key('', 'Control+a', 'Control+c'); await p.click('[data-modus=noten]'); await key('nach Strg+C im Reiter Text', 'Escape', 'Control+v');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
