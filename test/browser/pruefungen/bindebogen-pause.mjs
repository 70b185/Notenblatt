// Bogen beginnen, dann die Note zur Pause machen: kein Anfang mehr, kein Fehler
import { open, helfer } from '../lib.mjs';
const { b, p, errs } = await open({}); const { log, key, spiel } = helfer(p);
await p.click('#datei'); await p.click('.menue button >> nth=0'); await p.waitForTimeout(150);
await spiel('c d e'); await key('', 'Control+ArrowLeft'); await key('Bogen beginnt', 'c');
const start = () => p.evaluate(() => document.querySelectorAll('.lineal.beginn').length);
console.log('Anfang zu sehen:', await start());
await p.evaluate(async () => { const { app, edit } = await import('/js/ui/app.js'); const { pending } = await import('/js/ui/zeichen.js'); const id = pending(); edit(s => { const e = s.staves[0].events.find(x => x.id === id); e.p = []; }); });
await p.waitForTimeout(80); console.log('nach Pause:', await start()); await log('Stand');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
