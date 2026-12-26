// Deutsche und englische Tastatur: Erkennung, Aufschriften, Vorzeichen, Hilfe
import { open, helfer } from '../lib.mjs';
let bad = 0; const soll = (n, is, want) => { const ok = want instanceof RegExp ? want.test(String(is)) : String(is) === String(want); if (!ok) bad++; console.log((ok ? 'ok     ' : 'FALSCH ') + n + (ok ? '' : `\n        soll ${want}\n        ist  ${is}`)); };
const DE = { KeyY: 'z', KeyZ: 'y', Semicolon: 'ö', Quote: 'ä', Minus: 'ß', Equal: '´', Slash: '-', Backslash: '#', BracketLeft: 'ü', KeyA: 'a' };
const all = [];
async function start(lang, map) {
  const o = await open({ w: 1440, h: 900, lang }); all.push(o); const { p } = o;
  await p.addInitScript(map => { Object.defineProperty(navigator, 'keyboard', { configurable: true, get: () => (map ? { getLayoutMap: async () => new Map(Object.entries(map)) } : undefined) }); }, map); await p.reload(); await p.waitForTimeout(700);
  const typed = (key, code) => p.evaluate(([key, code]) => { const e = { key, code, bubbles: true, cancelable: true }; (document.querySelector('dialog[open]') || document.getElementById('pult')).dispatchEvent(new KeyboardEvent('keydown', e)); document.getElementById('pult').dispatchEvent(new KeyboardEvent('keyup', e)); }, [key, code]);
  const tips = () => p.evaluate(() => [...document.querySelectorAll('#werkzeug .wz')].map(b => b.title).filter(t => /^(Be|Auflösungszeichen|Kreuz|Flat|Natural|Sharp) \(/.test(t)).join(' | '));
  const caps = () => p.evaluate(() => [...document.querySelectorAll('#klavier .tasten b')].map(b => b.textContent).join(''));
  const alter = () => p.evaluate(async () => (await import('/js/ui/app.js')).app.tool.alter);
  return { ...o, ...helfer(p), typed, tips, caps, alter };
}
// Englischer Rechner
let r = await start('en-US', null);
soll('en: Knöpfe', await r.tips(), 'Flat (-) | Natural (N) | Sharp (=)'); soll('en: Klaviatur', await r.caps(), "AWSEDFTGYHUJKOLP;'");
await r.typed('=', 'Equal'); soll('en: = ist Kreuz', await r.alter(), 1); await r.typed('-', 'Minus'); soll('en: - ist Be', await r.alter(), -1); await r.typed('b', 'KeyB'); soll('en: B nimmt es zurück', await r.alter(), null); await r.typed('n', 'KeyN'); soll('en: N ist Auflösung', await r.alter(), 0); await r.typed('n', 'KeyN');
await r.typed('/', 'Slash'); await r.p.waitForTimeout(120); soll('en: / öffnet die Hilfe', await r.p.textContent('#dialog-titel'), 'Help'); await r.p.click('.hilfe-reiter button:nth-child(2)'); soll('en: Übersicht', await r.p.evaluate(() => [...document.querySelectorAll('.uebersicht dt')][4].textContent), '=-N');
await r.p.click('.tastatur button:nth-child(1)'); await r.p.waitForTimeout(60); soll('en: Übersicht umgeschaltet', await r.p.evaluate(() => [...document.querySelectorAll('.uebersicht dt')][4].textContent + ' ' + [...document.querySelectorAll('.uebersicht td')][0].textContent), '#BN ASDFGHJKLÖÄ'); await r.p.keyboard.press('Escape'); soll('en: Knöpfe auch', await r.tips(), 'Flat (B) | Natural (N) | Sharp (#)');
await r.typed('-', 'Minus'); soll('en: Tastendruck stellt es richtig', await r.tips(), 'Flat (-) | Natural (N) | Sharp (=)'); await r.typed('-', 'Minus');
// Deutsche Tastatur an englischem Rechner ohne Auskunft (Firefox, Safari)
await r.typed('y', 'KeyZ'); soll('y auf der Taste Z: deutsch', await r.caps(), 'AWSEDFTGZHUJKOLPÖÄ'); await r.p.waitForTimeout(50); await r.p.reload(); await r.p.waitForTimeout(600); soll('nach dem Neuladen gemerkt', await r.tips(), 'Flat (B) | Natural (N) | Sharp (#)');
// Deutscher Rechner, Chrome
r = await start('de-AT', DE);
soll('de: Knöpfe', await r.tips(), 'Be (B) | Auflösungszeichen (N) | Kreuz (#)'); soll('de: Klaviatur', await r.caps(), 'AWSEDFTGZHUJKOLPÖÄ');
await r.typed('#', 'Backslash'); soll('de: # ist Kreuz', await r.alter(), 1); await r.typed('b', 'KeyB'); soll('de: B ist Be', await r.alter(), -1); await r.typed('-', 'Slash'); soll('de: - auch', await r.alter(), null);
await r.typed('ß', 'Minus'); await r.p.waitForTimeout(120); soll('de: ß öffnet die Hilfe', await r.p.textContent('#dialog-titel'), 'Hilfe');
// Jedes unterstrichene Wort der Anleitung führt hin
const n = await r.p.locator('.themen .link').count(); await r.p.keyboard.press('Escape');
for (let i = 0; i < n; i++) {
  await r.p.evaluate(async () => { const { setMode, openPanel } = await import('/js/ui/app.js'); (await import('/js/ui/klaviatur.js')).toggle(false); setMode('noten'); openPanel('stueck'); (await import('/js/ui/dom.js')).closePopover(); document.querySelectorAll('.hinweisen').forEach(e => e.classList.remove('hinweisen')); });
  await r.p.click('#hilfe'); await r.p.waitForTimeout(60); const w = await r.p.locator('.themen .link').nth(i).textContent(); await r.p.locator('.themen .link').nth(i).click(); await r.p.waitForTimeout(80);
  console.log('      ', w.padEnd(12), '→', await r.p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); return `Reiter ${app.mode}, links ${app.panel}, Klaviatur ${app.kb.on}, leuchtet: ${[...document.querySelectorAll('.hinweisen')].map(e => e.id || e.textContent.trim()).join()}, Fenster ${document.getElementById('dialog').open}`; }));
}
await r.p.click('#hilfe'); await r.p.waitForTimeout(60); await r.p.mouse.click(20, 500); await r.p.waitForTimeout(60); soll('Klick daneben schließt', await r.p.evaluate(() => document.getElementById('dialog').open), false);
await r.p.click('#hilfe'); await r.p.focus('.hilfe-reiter [aria-selected=true]'); await r.p.keyboard.press('ArrowRight'); await r.p.waitForTimeout(80); soll('Pfeil wechselt den Reiter', await r.p.evaluate(() => document.activeElement.textContent + ' ' + !!document.querySelector('.uebersicht')), 'Tasten true'); await r.p.keyboard.press('Escape');
console.log(bad ? bad + ' FALSCH' : 'alles richtig', '|', all.flatMap(o => o.errs).join('\n') || 'keine Fehler'); for (const o of all) await o.b.close();
