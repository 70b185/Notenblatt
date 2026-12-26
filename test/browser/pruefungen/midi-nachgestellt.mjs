// nachgestelltes MIDI-Keyboard: Erlaubnis, Anstecken, Spielen, Pedal, Rad, Abstecken
import { open } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1512, h: 950 });
await p.addInitScript(() => { try { localStorage.clear(); } catch {}
  const input = { id: '1', name: 'KeyStep 37', state: 'connected', onmidimessage: null };
  const access = { inputs: new Map(), onstatechange: null };
  navigator.requestMIDIAccess = async () => { if (window.nein) throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); return access; };
  window.stecke = an => { if (an) access.inputs.set('1', input); else access.inputs.clear(); access.onstatechange?.({}); };
  window.sende = (...data) => input.onmidimessage?.({ data: new Uint8Array(data) });
});
await p.reload(); await p.waitForTimeout(600);
const state = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const { pitchName } = await import('/js/music/pitch.js'); const Q = 3360, r = x => Math.round(x / Q * 1000) / 1000, ev = s => s.staves.map(st => st.events.map(e => (e.p.map(pitchName).join('+') || 'r') + '@' + r(e.t) + ':' + r(e.d)).join(' ')).join(' || ');
  const t = app.trial && app.trial.score.staves.flatMap(s => s.events).find(e => e.id === app.trial.id); return `[${ev(app.score)}] Stelle ${r(app.cursor.t)} Okt ${app.kb.oct} an ${app.kb.on}${t ? ' VORSCHAU ' + t.p.map(pitchName).join('+') + '@' + r(t.t) + ':' + r(t.d) : ''}${app.sel ? ' MARKIERT' : ''} | ${document.querySelector('.geraet').textContent} | ${document.querySelector('#meldung').hidden ? '' : document.querySelector('#meldung').textContent}`; });
const log = async n => console.log(n.padEnd(20), await state()); const send = async (n, ...msgs) => { for (const m of msgs) { await p.evaluate(m => window.sende(...m), m); await p.waitForTimeout(30); } await log(n); };
await p.click('text=Leeres Blatt beginnen'); await p.click('#klaviatur'); await p.waitForTimeout(100); await log('Start'); await shot('md0');
await p.evaluate(() => { window.nein = true; }); await p.click('.geraet'); await p.waitForTimeout(80); await log('abgelehnt'); await p.evaluate(() => { window.nein = false; });
await p.click('.geraet'); await p.waitForTimeout(80); await log('erlaubt, kein Gerät'); await p.evaluate(() => window.stecke(true)); await p.waitForTimeout(60); await log('angesteckt');
await send('Taktsignal vom Gerät', [0xf8], [0xfe]); await send('Taste 72', [0x90, 72, 90]); await send('los', [0x80, 72, 0]); await send('Pedal', [0xb0, 64, 127], [0xb0, 64, 0]);
await send('Rad rechts', [0xe0, 0, 127], [0xe0, 0, 64]); await send('Rad rechts', [0xe0, 0, 120], [0xe0, 0, 64]); await send('Rad links', [0xe0, 0, 5], [0xe0, 0, 64]); await send('Pedal', [0xb0, 64, 127], [0xb0, 64, 0]);
await send('Akkord', [0x90, 60, 80], [0x90, 64, 80], [0x90, 67, 80]); await send('Akkord los', [0x90, 60, 0], [0x90, 64, 0], [0x90, 67, 0]); await p.waitForTimeout(220); await send('Rad: Position', [0xe0, 0, 127], [0xe0, 0, 64]); await send('Pedal', [0xb0, 64, 127], [0xb0, 64, 0]); await shot('md1');
await send('tiefe Taste', [0x91, 40, 100]); await send('MPE-Ziehen', [0xe1, 0, 127], [0xe1, 0, 64]); await send('los', [0x81, 40, 0]);
await p.keyboard.press('Escape'); await p.keyboard.press('m'); await log('Klaviatur aus'); await send('Taste schaltet ein', [0x90, 74, 60], [0x80, 74, 0]); await p.evaluate(() => window.stecke(false)); await p.waitForTimeout(60); await log('abgesteckt');
console.log(errs.join('\n') || 'keine Fehler'); await b.close();
