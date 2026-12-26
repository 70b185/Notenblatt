// Die Einzeldatei per file://, ohne Netz: alles muss aus der Datei selbst kommen
import { chromium, ablage, BROWSER, ROOT } from '../lib.mjs';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
execFileSync('node', [ROOT + 'tools/einzeldatei.mjs', ablage('Notenblatt.html')], { stdio: 'ignore' });
const url = pathToFileURL(ablage('Notenblatt.html')).href;
const b = await chromium.launch({ ...BROWSER, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--no-proxy-server'] });
const c = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-AT', acceptDownloads: true }); await c.setOffline(true);
const p = await c.newPage(), errs = [], reqs = [];
p.on('pageerror', e => errs.push('SEITE: ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('KONSOLE: ' + m.text())); p.on('request', r => { if (!/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
await p.addInitScript(() => { window.mess = { decoded: 0, real: 0, other: 0 }; const d = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (...a) { return d.apply(this, a).then(x => (mess.decoded++, x)); };
  const s = AudioScheduledSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { this.buffer?.duration > 1 ? mess.real++ : mess.other++; return s.apply(this, a); }; });
await p.goto(url); await p.waitForTimeout(900);
const title = () => p.evaluate(() => document.querySelector('.blatt').textContent.slice(0, 40));
console.log('gestartet:', await p.evaluate(() => !document.documentElement.classList.contains('wartet')), '|', await title(), '| sicherer Kontext', await p.evaluate(() => isSecureContext), '| MIDI', await p.evaluate(() => typeof navigator.requestMIDIAccess));
await p.screenshot({ path: ablage('einzeln-1.png') });
await p.evaluate(() => document.fonts.ready); console.log('Schriften geladen:', await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '') + ' ' + f.weight + (f.style === 'italic' ? 'i' : '')).join(', ')), '| Fehler:', await p.evaluate(() => [...document.fonts].filter(f => f.status === 'error').length));
await p.click('#play'); await p.waitForTimeout(4000); console.log('Klang:', JSON.stringify(await p.evaluate(() => mess))); await p.click('#play');
await p.click('#datei'); await p.click('.menue button:has(small:text-matches("Lieder"))'); await p.waitForTimeout(100); await p.click('.lieder button:has(span:text-is("O du fröhliche"))'); await p.waitForTimeout(250); console.log('Lied:', await title());
for (const st of ['Klassisch', 'Modern', 'Jazz', 'Skizze']) { await p.click(`.tafel button:has-text("${st}")`); await p.waitForTimeout(200); await p.click('#datei'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('.menue button:has-text("Als PDF")')]); const f = ablage(`test-${st}.pdf`); await d.saveAs(f); console.log('PDF', st, d.suggestedFilename(), (await readFile(f)).length, 'Bytes'); }
await p.screenshot({ path: ablage('einzeln-2.png') });
await p.click('#datei'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('.menue button:has-text("Sichern")')]); await d.saveAs(ablage('test-stueck')); console.log('Sichern:', d.suggestedFilename());
for (const [n, l] of [['MusicXML', 'Als MusicXML'], ['MIDI', 'Als MIDI']]) { await p.click('#datei'); const [x] = await Promise.all([p.waitForEvent('download'), p.click(`.menue button:has-text("${l}")`)]); console.log(n + ':', x.suggestedFilename()); }
await p.click('#datei'); await p.click('.menue button:has-text("Greensleeves")'); await p.waitForTimeout(150); await p.setInputFiles('#datei-wahl', { name: d.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(ablage('test-stueck')) }); await p.waitForTimeout(250); console.log('wieder geöffnet:', await title());
{ await p.click('#datei'); const [x] = await Promise.all([p.waitForEvent('download'), p.click('.menue button:has-text("Als MusicXML")')]); await x.saveAs(ablage('test.musicxml')); await p.click('#datei'); await p.click('.menue button:has-text("Greensleeves")'); await p.waitForTimeout(150); await p.setInputFiles('#datei-wahl', ablage('test.musicxml')); await p.waitForTimeout(300); console.log('MusicXML zurück:', await title()); }
await p.waitForTimeout(800); await p.reload(); await p.waitForTimeout(900); console.log('nach Neuladen noch da:', await title());
await p.click('[data-sprache=en]'); await p.waitForTimeout(250); console.log('Englisch:', await p.textContent('#datei'), '|', await title()); await p.keyboard.press('?'); await p.waitForTimeout(200); console.log('Hilfe offen:', await p.evaluate(() => document.getElementById('dialog').open)); await p.keyboard.press('Escape');
await p.evaluate(() => { window.print = () => {}; dispatchEvent(new Event('beforeprint')); }); await p.emulateMedia({ media: 'print' }); await p.pdf({ path: ablage('test-druck.pdf'), preferCSSPageSize: true, printBackground: true });
console.log('Anfragen außer der Datei selbst:', [...new Set(reqs)].filter(u => u !== url).join(' ') || 'keine'); console.log(errs.join('\n') || 'keine Fehler');
// Speicher gesperrt (z. B. Vorschau in einer anderen App)
const c2 = await b.newContext({ viewport: { width: 390, height: 800 }, locale: 'en-US', hasTouch: true }), q = await c2.newPage(), e2 = []; q.on('pageerror', e => e2.push(e.message));
await q.addInitScript(() => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('gesperrt', 'SecurityError'); } }); });
await q.goto(url); await q.waitForTimeout(1200); console.log('Handy, ohne Speicher, englisch:', await q.evaluate(() => !document.documentElement.classList.contains('wartet')), await q.textContent('#datei'), '|', e2.join('; ') || 'keine Fehler'); await q.screenshot({ path: ablage('einzeln-3.png') });
await b.close();
