#!/usr/bin/env node
// Packt den ganzen Editor in eine einzige HTML-Datei, die ohne Webseite und ohne Internet läuft.
//
// Aufruf:  node tools/einzeldatei.mjs [ziel.html]      (braucht Node; holt esbuild über npx)
//
// Programm und Aussehen stehen danach direkt in der Datei, Schriften und Klavieraufnahmen als Text (Base64).
// Was der Editor sonst mit fetch() nachlädt, nimmt er dann aus der Datei selbst. Die Lizenztexte sind mit drin.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), target = process.argv[2] || 'notenblatt.html';
const text = f => readFileSync(join(ROOT, f), 'utf8'), b64 = f => readFileSync(join(ROOT, f)).toString('base64');
const files = (dir, end) => readdirSync(join(ROOT, dir)).filter(f => f.endsWith(end)).sort().map(f => `${dir}/${f}`);
/** Ersetzt genau eine Stelle. Fehlt sie, hat sich index.html geändert, und das Werkzeug muss nachziehen. */
function put(html, what, by) {
  const n = html.split(what).length - 1;
  if (n !== 1) throw new Error(`Stelle ${n}-mal gefunden statt einmal: ${what.slice(0, 60)}`);
  return html.replace(what, () => by);
}
/** Beides würde einen script-Block durcheinanderbringen. So geschrieben bedeutet es in Texten und Mustern dasselbe. */
const inScript = s => s.replace(/<(\/script|!--)/gi, '\\x3C$1');

const code = execFileSync('npx', ['--yes', 'esbuild@0.28.2', 'js/main.js', '--bundle', '--format=esm', '--target=es2022', '--charset=utf8'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
const css = text('css/app.css').replace(/url\(\.\.\/(assets\/[^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(f)})`);
const store = Object.fromEntries([...files('assets/piano', '.mp3'), ...files('assets/fonts', '.ttf')].map(f => [f, b64(f)]));
const licences = ['LICENSE', 'lizenzen/README.md', ...files('lizenzen', '.txt'), 'lizenzen/lieder.md'].map(f => `===== ${f} =====\n\n${text(f).trim()}\n`).join('\n\n');

let html = text('index.html');
html = put(html, '<link rel="icon" href="assets/icon.svg">', `<link rel="icon" href="data:image/svg+xml;base64,${b64('assets/icon.svg')}">`);
html = put(html, '<link rel="stylesheet" href="css/app.css">', `<style>\n${css}</style>`);
html = put(html, '<link rel="stylesheet" href="css/druck.css" media="print">', `<style media="print">\n${text('css/druck.css')}</style>`);
html = put(html, html.match(/<script>\n\/\/ Kurz nach einer neuen Fassung[\s\S]*?<\/script>\n/)?.[0] || '<script> der Webseite', ''); // nur für die Webseite nötig
html = put(html, '<script type="module" src="js/main.js"></script>', `<script type="text/plain" id="lizenzen">\n${inScript(licences)}</script>
<script type="application/json" id="vorrat">${JSON.stringify(store)}</script>
<script>
// Klavieraufnahmen und Schriften liegen in dieser Datei, geladen wird nichts.
{
  const store = JSON.parse(document.getElementById('vorrat').textContent), load = window.fetch;
  window.fetch = (what, how) => (typeof what === 'string' && Object.hasOwn(store, what) ? Promise.resolve(new Response(Uint8Array.from(atob(store[what]), c => c.charCodeAt(0)))) : load.call(window, what, how));
}
</script>
<script type="module">
${inScript(code)}</script>`);

const left = html.match(/(?:src|href)="(?!https?:|data:|#)[^"]*"|url\((?!data:)[^)]*\)/g);
if (left) throw new Error('Noch nicht in der Datei: ' + left.join(', '));
writeFileSync(target, html);
console.log(`${target}: ${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB`);
