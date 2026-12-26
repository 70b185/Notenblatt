// Maus und Tasten im Wechsel, Fokus, zwei Systeme, Rhythmus, Wiedergabe, Einfügen – mit Sollwerten
import { open, helfer } from '../lib.mjs';
const { b, p, errs, shot } = await open({ w: 1440, h: 900 }); const { state, key, spot, click, spiel } = helfer(p);
let bad = 0; const soll = async (n, want) => { const s = await state(), ok = want instanceof RegExp ? want.test(s) : s.includes(want); if (!ok) bad++; console.log((ok ? 'ok   ' : 'FALSCH ') + n + (ok ? '' : `\n        soll ${want}\n        ist  ${s}`)); };
const neu = async () => { await p.evaluate(async () => { const { load, app, setMode } = await import('/js/ui/app.js'); const S = await import('/js/model/score.js'); (await import('/js/ui/klaviatur.js')).toggle(false); load(S.newScore()); setMode('noten'); Object.assign(app.tool, { base: 4, dots: 0, trip: false, alter: null, rest: false, insert: false }); (await import('/js/ui/app.js')).emit('tool'); document.getElementById('hinweis').hidden = true; }); await p.waitForTimeout(60); };
const geist = () => p.evaluate(() => { const g = document.querySelector('.maus'); return { da: [...document.querySelectorAll('.maus')].some(x => x.innerHTML.length > 20), marke: getComputedStyle(document.querySelector('.fest .eingabe') || document.body).display, html: [...document.querySelectorAll('.maus')].map(x => x.innerHTML).join('').length }; });

await neu(); await spiel('c d e f'); await soll('Noten über die Klaviatur', '[c′@0:1 d′@1:1 e′@2:1 f′@3:1]');
await click('', 0, 0.27, 2); await soll('Klick ersetzt d', /h′/); // auf die Stelle von d′
await key('', 'Backspace'); await soll('Entf löscht die eben gesetzte, nicht die nächste', /\[(c′@0:1 )?.*e′@2:1 f′@3:1\]/); console.log('      ', (await state()).slice(0, 90));
await key('', 'Control+z'); await soll('Strg+Z holt sie zurück', /h′/);

await neu(); const xy = await spot(1, 0.5, 1); await p.mouse.move(...xy); await p.waitForTimeout(60); const g1 = await geist(); await p.keyboard.press('4'); await p.waitForTimeout(60); const g2 = await geist();
console.log(g1.da && g2.da && g1.html !== g2.html ? 'ok   Vorschau zeigt nach „4“ gleich die Achtel' : 'FALSCH Vorschau ' + JSON.stringify([g1, g2])); if (!(g1.da && g2.da)) bad++;
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(60); const g3 = await geist(); console.log(!g3.da && g3.marke !== 'none' ? 'ok   Pfeil: Vorschau weg, Marke zu sehen' : 'FALSCH ' + JSON.stringify(g3)); if (g3.da) bad++;

// Fokus nach Klick in die Seitenleiste (Klaviatur aus)
await neu(); await spiel('c'); await p.click('#f-stil-jazz'); await p.waitForTimeout(80); await key('', 'ArrowLeft', 'ArrowLeft', 'Enter'); await soll('nach Klick auf einen Stil gehören die Tasten dem Blatt', /Stelle 0\/0 MARKIERT/);
await p.fill('#f-title', 'Probe'); await p.keyboard.press('Enter'); await key('', 'ArrowUp'); await soll('Titel, Enter, Pfeil auf', '[cis′@0:1]'); console.log('       Titel:', await p.inputValue('#f-title'));
await p.focus('#f-title'); await p.keyboard.type(' 123,#='); await soll('Tippen im Feld ändert keine Note', '[cis′@0:1]'); console.log('       Titel:', await p.inputValue('#f-title')); await p.keyboard.press('Enter');

// zwei Systeme
await neu(); await p.evaluate(async () => { const { edit } = await import('/js/ui/app.js'); }); await p.click('text=Linke Hand dazu'); await p.waitForTimeout(80);
if ((await state()).includes('||')) { await key('', 'ArrowDown'); await soll('ab: zweites System', 'Stelle 1/0'); await key('', 'ArrowDown'); await soll('unten Schluss', 'Stelle 1/0'); await spiel('c'); await soll('Note im zweiten System', /\|\| \S+@0:1\]/); await key('', 'ArrowUp'); await soll('auf: erstes System', 'Stelle 0/1'); }

// Rhythmusansicht
await neu(); await p.click('#ansicht'); await p.waitForTimeout(80); await key('', 'Enter'); await soll('Enter setzt einen Schlag', /@0:1\] Stelle 0\/0 MARKIERT/); await key('', 'ArrowRight', 'Enter'); await soll('länger, weiter', /@0:1.5\] Stelle 0\/1.5 \|/); await key('', '0'); await soll('Pause', /r@1.5:/); await key('', 'Control+ArrowLeft', 'ArrowUp'); await soll('Höhe ist ausgeblendet', 'In der Rhythmusansicht sind die Tonhöhen ausgeblendet'); await shot('u4'); await p.click('#ansicht');

// Einfügen
await neu(); await spiel('c d'); await key('', 'Control+a', 'Control+c', 'Control+v'); await soll('kopieren und gleich einfügen: dahinter', '[c′@0:1 d′@1:1 c′@2:1 d′@3:1] Stelle 0/4'); await key('', 'Control+v'); await soll('noch einmal', 'd′@5:1] Stelle 0/6');
await click('', 0, 0.01, 5); await soll('erste Note markiert', 'Stelle 0/0 MARKIERT'); await key('', 'ArrowUp', 'ArrowUp', 'Control+v'); await soll('auf eine markierte Note: ersetzt sie', '[c′@0:1 d′@1:1 c′@2:1');
await neu(); await spiel('c d e'); await key('', 'Control+ArrowLeft', 'Control+x'); await soll('ausschneiden', '[c′@0:1 d′@1:1] Stelle 0/2'); await key('', 'Shift+ArrowLeft', 'Control+v'); await soll('vorn einfügen', '[e′@0:1 d′@1:1] Stelle 0/1');
await p.click('[data-modus=text]'); await key('', 'Control+a'); await soll('Strg+A im Reiter Text', '2 Noten markiert'); console.log('       Seite markiert:', JSON.stringify(await p.evaluate(() => getSelection().toString().slice(0, 20))));
// Einschieben
await neu(); await spiel('c d e'); await p.click('#werkzeug >> text=Einschieben'); await key('', 'Shift+ArrowLeft', 'Shift+ArrowLeft', '0'); await soll('Pause eingeschoben', '[r@0:1 c′@1:1 d′@2:1 e′@3:1]'); await key('', 'Backspace'); await soll('und wieder weg', '[c′@0:1 d′@1:1 e′@2:1]'); await p.click('#werkzeug >> text=Einschieben');
// Haltebogen
await neu(); await spiel('c c'); await key('', 'Control+ArrowLeft', 'Control+ArrowLeft', 'v'); await soll('Haltebogen', '[c′~@0:1 c′@1:1]'); await key('', 'ArrowUp'); await soll('beide wandern mit', '[cis′~@0:1 cis′@1:1]'); await key('', 'b'); await soll('beide umgeschrieben', '[des′~@0:1 des′@1:1]'); await key('', 'Control+Shift+ArrowRight', 'ArrowUp'); await soll('beide markiert: nur ein Halbton', '[d′~@0:1 d′@1:1]');
// Wiedergabe
await key('', 'Escape'); await p.keyboard.press('Space'); await p.waitForTimeout(250); await soll('läuft', 'Das Stück läuft.'); await key('', 'Delete', 'ArrowLeft', '0', 'Enter'); await soll('währenddessen ändert nichts etwas', '[d′~@0:1 d′@1:1]'); await key('', 'Escape'); await p.waitForTimeout(80); await soll('Esc hält an', 'Nächste Note');
// Klaviatur an und aus
await key('', 'Control+ArrowLeft'); await key('', 'm'); await soll('M lässt die Markierung', /Stelle 0\/1 MARKIERT/); await key('', 'KeyS'); await soll('neuer Ton geht weiter', 'Stelle 0/2 VORSCHAU d′@2:1'); await key('', 'm'); await soll('M verwirft nur die Vorschau', /Stelle 0\/2 \|/);
await key('', 'KeyS'); await soll('Buchstabe stumm', 'Buchstaben spielen Töne, sobald'); console.log('       Knopf leuchtet:', await p.evaluate(() => document.getElementById('klaviatur').classList.contains('hinweisen')));
// Übersicht
await key('', '?'); await p.waitForTimeout(120); console.log('       Fenster:', await p.textContent('#dialog h2')); await key('', 'ArrowLeft', 'Backspace', '0'); await key('', 'Escape'); await soll('Tasten im Fenster ändern nichts', '[d′~@0:1 d′@1:1] Stelle 0/2'); await p.click('#hilfe'); await p.waitForTimeout(100); await shot('u5'); const fit = await p.evaluate(() => { const d = document.getElementById('dialog'); return [d.scrollHeight, d.clientHeight, d.scrollTop]; }); console.log('       Höhe', fit.join('/')); await p.click('#dialog .knopf'); await p.click('#datei'); await p.click('.menue >> text=Tasten'); await p.waitForTimeout(80); console.log('       aus dem Menü:', await p.evaluate(() => document.getElementById('dialog').open)); await p.keyboard.press('Escape');
console.log(bad ? `${bad} FALSCH` : 'alles richtig', '|', errs.join('\n') || 'keine Fehler'); await b.close();
