// Gemeinsames für die Browser-Prüfungen: Browser starten, Zustand lesen, Tasten drücken, aufs Blatt klicken.
// Gestartet werden sie über alle.mjs. Das stellt die Seite bereit (SEITE) und gibt jeder Prüfung einen eigenen Ablageordner.

import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export { chromium };
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const SEITE = process.env.SEITE || 'http://127.0.0.1:8080/index.html';
/** Installiertes Chrome. Liegt es woanders, hilft CHROME=/pfad/zu/chrome */
export const BROWSER = process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' };
const DIR = process.env.ABLAGE || join(tmpdir(), 'notenblatt-pruefung'); mkdirSync(DIR, { recursive: true });
/** Pfad für Bilder und heruntergeladene Dateien einer Prüfung */
export const ablage = name => join(DIR, name);

export async function open({ w = 1440, h = 900, dark = false, touch = false, scale = 1, lang = 'de-AT', url = SEITE } = {}) {
  const b = await chromium.launch({ ...BROWSER, args: ['--no-sandbox', '--disable-background-networking', '--autoplay-policy=no-user-gesture-required', '--no-proxy-server'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: scale, hasTouch: touch, acceptDownloads: true, locale: lang });
  await c.addInitScript(() => Object.defineProperty(navigator, 'platform', { configurable: true, get: () => 'Linux x86_64' })); // auch am Mac mit Strg prüfen, die Mac-Tasten hat mac-tasten.mjs
  await c.addInitScript(() => { const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms > 3000 ? 0 : later(f, ms, ...a)); }); // Meldungen bleiben stehen, sonst entscheidet das Tempo des Rechners, ob sie noch zu lesen sind
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('SEITE: ' + e.message + '\n' + (e.stack || '').split('\n').slice(1, 4).join('\n')));
  p.on('console', m => { if (m.type() === 'error') errs.push('KONSOLE: ' + m.text()); });
  p.on('requestfailed', r => errs.push('ANFRAGE: ' + r.url()));
  await p.goto(url); await p.waitForTimeout(700);
  return { b, c, p, errs, shot: n => p.screenshot({ path: ablage(n + '.png') }) };
}

/** Helfer für Tastentests: Zustand lesen, Tasten drücken, an eine Stelle klicken, Noten über die Klaviatur eingeben */
export function helfer(p) {
  const state = () => p.evaluate(async () => { const { app } = await import('/js/ui/app.js'); const { pitchName } = await import('/js/music/pitch.js'); const Q = 3360, r = x => Math.round(x / Q * 1000) / 1000, ev = s => s.staves.map(st => st.events.map(e => (e.p.map(q => pitchName(q) + (q.tie ? '~' : '')).join('+') || 'r') + '@' + r(e.t) + ':' + r(e.d) + (e.art ? '!' + e.art : '')).join(' ')).join(' || ');
    const t = app.trial && app.trial.score.staves.flatMap(s => s.events).find(e => e.id === app.trial.id); return `[${ev(app.score)}] Stelle ${app.cursor.si}/${r(app.cursor.t)}${t ? ' VORSCHAU ' + t.p.map(pitchName).join('+') + '@' + r(t.t) + ':' + r(t.d) : ''}${app.sel ? ' MARKIERT' + (app.sel.ids.length > 1 ? app.sel.ids.length : '') : ''}${app.chord ? ' AKKORD' : ''} | ${document.querySelector('#status').textContent}`; });
  const log = async n => console.log(n.padEnd(22), await state());
  const key = async (n, ...ks) => { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(25); } if (n) await log(n); };
  const spot = (bar, frac, y, si = 0, sy = 0) => p.evaluate(async ([bar, frac, y, si, sy]) => { const { app } = await import('/js/ui/app.js'); const s = app.L.systems[sy], bb = s.bars[bar], r = document.querySelector('.blatt').getBoundingClientRect(), k = r.width / 210; return [r.left + (s.x + (bb.xs + (bb.x1 - bb.xs) * frac) * s.sp) * k, r.top + (s.staves[si] + y * s.sp) * k]; }, [bar, frac, y, si, sy]);
  const click = async (n, ...a) => { const xy = await spot(...a); await p.mouse.move(...xy); await p.waitForTimeout(40); await p.mouse.click(...xy); await p.waitForTimeout(40); if (n) await log(n); };
  /** Töne über die Klaviatur: 'c d e f' (c bis f'' = Tasten A bis Ä der deutschen Tastatur), danach ist sie wieder so wie vorher */
  const CODE = { c: 'KeyA', d: 'KeyS', e: 'KeyD', f: 'KeyF', g: 'KeyG', a: 'KeyH', h: 'KeyJ', b: 'KeyJ', C: 'KeyK', D: 'KeyL', E: 'Semicolon', F: 'Quote' };
  const spiel = async (text, wait = 12) => {
    const was = await p.getAttribute('#klaviatur', 'aria-pressed'); if (was !== 'true') { await p.click('#klaviatur'); await p.waitForTimeout(60); }
    for (const k of text.split(/\s+/).filter(Boolean)) { if (CODE[k]) for (const x of [CODE[k], 'Enter', 'Enter']) { await p.keyboard.press(x); await p.waitForTimeout(wait); } else { await p.keyboard.press(k); await p.waitForTimeout(wait); } }
    if (was !== 'true') { await p.click('#klaviatur'); await p.waitForTimeout(60); }
  };
  return { state, log, key, spot, click, spiel };
}

/** Öffnet ein Weihnachtslied über Datei › Vorlagen */
export async function openSong(p, title, how = 'click') {
  await p[how]('#datei'); await p.waitForTimeout(80); await p[how]('.menue button:has(small:text-matches("Lieder|songs"))'); await p.waitForTimeout(80);
  await p[how](`.lieder button:has(span:text-is("${title}"))`); await p.waitForTimeout(200);
}
