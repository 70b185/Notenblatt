// Mac: ⌥ und Pfeil springt, ⌘ und Pfeil bleibt dem Browser. Windows: Strg und Pfeil springt, Alt und Pfeil bleibt.
import { open, helfer } from '../lib.mjs';
let bad = 0; const soll = (n, is, want) => { const ok = want instanceof RegExp ? want.test(String(is)) : String(is) === String(want); if (!ok) bad++; console.log((ok ? 'ok     ' : 'FALSCH ') + n + (ok ? '' : `\n        soll ${want}\n        ist  ${is}`)); };
for (const mac of [true, false]) {
  const { b, p, errs, shot } = await open({ w: 1440, h: 900 }); const { state, spiel } = helfer(p);
  await p.addInitScript(mac => { if (mac) Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' }); }, mac); await p.reload(); await p.waitForTimeout(700);
  await p.evaluate(async () => { const { load } = await import('/js/ui/app.js'); load((await import('/js/model/score.js')).newScore()); document.getElementById('hinweis').hidden = true; });
  await spiel('c d e f');
  const press = (key, mods) => p.evaluate(([key, mods]) => { const e = new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true, ...mods }); document.getElementById('pult').dispatchEvent(e); return e.defaultPrevented; }, [key, mods]);
  const [jump, browser] = mac ? [{ altKey: true }, { metaKey: true }] : [{ ctrlKey: true }, { altKey: true }], who = mac ? 'Mac: ' : 'PC:  ';
  soll(who + 'eine Note zurück', await press('ArrowLeft', jump), true); soll(who + 'f markiert', await state(), /Stelle 0\/3 MARKIERT \|/);
  soll(who + 'noch eine', await press('ArrowLeft', jump) + (await state()).match(/Stelle \S+/)[0], 'trueStelle 0/2'); soll(who + 'vor', await press('ArrowRight', jump) + (await state()).match(/Stelle \S+/)[0], 'trueStelle 0/3');
  soll(who + 'mit Umschalt mehrere', await press('ArrowLeft', { ...jump, shiftKey: true }) + ((await state()).match(/MARKIERT\d*/) || [''])[0], 'trueMARKIERT2');
  await p.keyboard.press('Escape'); await press('ArrowLeft', jump); const was = await state(); soll(who + 'Tonart hinauf', '' + await press('ArrowUp', jump) + /g′@3:1/.test(await state()), 'truetrue');
  const now = await state(); for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) soll(who + 'dem Browser überlassen: ' + k, await press(k, browser), false); soll(who + 'nichts geändert', await state(), now);
  await p.click('#hilfe'); await p.click('.hilfe-reiter button:nth-child(2)'); soll(who + 'Übersicht', await p.evaluate(() => [...document.querySelectorAll('.uebersicht dt')][1].textContent + ' ' + [...document.querySelectorAll('.uebersicht tr')].find(t => /Ton der Tonart/.test(t.textContent)).cells[0].textContent), mac ? '⌥←→ ⌥↑↓' : 'Strg←→ Strg↑↓'); if (mac) await shot('mac-hilfe');
  if (errs.length) { bad++; console.log(errs.join('\n')); } await b.close();
}
console.log(bad ? bad + ' FALSCH' : 'alles richtig');
