// Der Enter-Knopf sagt in jedem Reiter, was er tut
import { open, helfer } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1440, h: 860 }); const { key, log, spiel, click } = helfer(p);
await p.click('.hinweis button >> nth=0'); await p.waitForTimeout(100); await spiel('4 c d e f 3 g a'); await key('', 'm');
const enter = () => p.evaluate(() => { const e = document.querySelector('.enter'); return e.textContent + (e.disabled ? ' (aus)' : ''); });
for (const m of ['noten', 'akkorde', 'text', 'zeichen', 'takte']) { await p.click(`[data-modus=${m}]`); await p.waitForTimeout(50); console.log(m, '| leer:', await enter()); await key('', 'Shift+ArrowLeft'); console.log('   auf Note:', await enter(), '|', await p.textContent('#status')); if (m === 'zeichen') await shot('v1'); await key('', 'KeyG'); console.log('   Ton:', await enter()); if (m === 'takte') await shot('v2'); await key('', 'Escape', 'Shift+ArrowRight'); }
await p.click('[data-modus=noten]'); await key('Ton', 'KeyG'); await key('gesetzt', 'Enter'); await shot('v3'); console.log(errs.join('\n') || 'keine Fehler'); await b.close();
