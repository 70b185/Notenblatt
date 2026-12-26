// Alle Fenster und Menüs durchgehen: Es bleibt kein Text in der falschen Sprache übrig
import { open, ablage } from '../lib.mjs';
const EN = (await import('../../../js/sprache/en.js')).default;
const { b, p, errs, shot } = await open({ w: 1512, h: 950, lang: process.argv[2] || 'en-US' });
const seen = new Map();
const crawl = async where => { for (const s of await p.evaluate(() => { const out = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement; if (e.closest('script, style, .sprache')) continue; const s = w.currentNode.data.trim(); if (s) out.add(s); } for (const e of document.body.querySelectorAll('[title], [aria-label], [placeholder]')) if (!e.closest('.sprache')) for (const a of ['title', 'aria-label', 'placeholder']) if (e.getAttribute(a)) out.add(e.getAttribute(a)); return [...out]; })) if (!seen.has(s)) seen.set(s, where); };
const click = async (sel, n = 0) => { const l = p.locator(sel); if (await l.count() > n && await l.nth(n).isEnabled()) { await l.nth(n).click({ timeout: 2500 }).catch(e => console.log('Klick', sel, n, e.message.split('\n')[0])); await p.waitForTimeout(60); } };
console.log('html lang', await p.evaluate(() => document.documentElement.lang), '| Klasse', await p.evaluate(() => document.documentElement.className));
await crawl('Start'); await shot('en1');
for (const t of ['stueck', 'folge', 'text', 'pruefung']) { if (!(await p.evaluate(t => document.querySelector(`[data-tafel=${t}]`).getAttribute('aria-selected') === 'true', t))) await click(`[data-tafel=${t}]`); await crawl('Tafel ' + t); await shot('en-' + t); }
for (const m of ['noten', 'akkorde', 'text', 'zeichen', 'takte']) { await click(`[data-modus=${m}]`); await crawl('Modus ' + m); const n = await p.locator('#werkzeug button').count(); if (m !== 'text') for (let i = 0; i < n; i++) { if (['zeichen', 'takte'].includes(m)) { await click('#werkzeug button', i); await crawl(`Modus ${m} ${i}`); } } await p.mouse.move(800, 420); await p.waitForTimeout(60); await crawl('Zeiger ' + m); }
await click('#datei'); await crawl('Datei'); await shot('en-datei'); await p.keyboard.press('Escape'); await click('#klang'); await crawl('Klang'); await shot('en-klang'); await p.keyboard.press('Escape');
await click('[data-modus=noten]'); await click('#klaviatur'); await crawl('Klaviatur'); for (const k of ['f', 'Enter', 'ArrowRight', 'Enter', 'ArrowLeft', 'Shift+ArrowLeft', 'Escape']) { await p.keyboard.press(k); await p.waitForTimeout(50); await crawl('Klaviatur ' + k); } await shot('en-klavier');
await click('#ansicht'); await crawl('Rhythmus'); await click('#ansicht'); if (await p.locator('#klavier').isVisible()) await click('#klaviatur');
await p.evaluate(() => navigator.clipboard); 
// Fenster: Akkord setzen und ändern, Taktart, Tonart, Tempo ändern
await click('[data-modus=akkorde]'); for (const [x, y] of [[900, 520], [700, 520]]) { await p.mouse.click(x, y); await p.waitForTimeout(150); await crawl('Akkordfenster'); await p.keyboard.type('Q'); await p.waitForTimeout(1000); await crawl('Akkordfenster falsch'); await p.keyboard.press('Escape'); await p.waitForTimeout(80); await p.keyboard.press('Control+z'); }
await click('[data-modus=takte]'); for (const w of ['Taktart|Time signature', 'Tonart|Key', 'Tempo']) { await p.locator('#werkzeug button').filter({ hasText: new RegExp('^(' + w + ')$') }).first().click(); await p.waitForTimeout(60); await p.mouse.click(900, 520); await p.waitForTimeout(150); await crawl('Wechsel ' + w); await p.keyboard.press('Escape'); await p.waitForTimeout(60); }
const broken = [...seen].filter(([s]) => /\b(null|undefined|NaN)\b|\{\w+\}|\[object/.test(s)); console.log('kaputte Texte', broken);
const de = (process.argv[2] || 'en').startsWith('de');
const odd = de ? [] : [...seen].filter(([s]) => /[äöüßÄÖÜ„]/.test(s) || (Object.hasOwn(EN, s) && EN[s] !== s) || /\b(der|die|das|und|nicht|auf|mit|ein|eine|für|von|zu|Takt|Zählzeit|Note[n]?wert|anklicken|Pfeil|setzt|Akkord|Strophe|Viertel|Dur|Moll)\b/.test(s));
console.log(seen.size, 'Texte gesehen, verdächtig', odd.length); for (const [s, w] of odd) console.log(w, '|', s);
console.log(errs.join('\n') || 'keine Fehler');
(await import('node:fs')).writeFileSync(ablage('en-texte.txt'), [...seen].map(([s, w]) => w + '\t' + s).join('\n')); await b.close();
