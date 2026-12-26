#!/usr/bin/env node
// Alle Browser-Prüfungen: startet einen kleinen Server, lässt je zwei zugleich laufen und vergleicht, was sie ausgeben, mit soll/.
//
//   npm run test:browser                    alle
//   npm run test:browser -- bindebogen      nur Prüfungen, deren Name so beginnt
//   npm run test:browser -- --neu griffe    Ausgabe als neues Soll übernehmen (vorher ansehen!)
//
// Bilder und Dateien der letzten Läufe liegen im Ordner, den die letzte Zeile nennt.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('./', import.meta.url)), ROOT = join(HERE, '../..');
const args = process.argv.slice(2), renew = args.includes('--neu'), only = args.filter(a => a !== '--neu');
/** Prüfungen, die mehrmals mit anderen Angaben laufen */
const RUNS = {
  'englisch-vollstaendig': [['de'], ['en']], 'gleiche-tasten': [['40', '40', '5']], griffe: [['de-AT', '1440'], ['en-US', '1440'], ['de-AT', '400']],
  vorlagen: [['de-AT', '1280', '800'], ['en-US', '1280', '800'], ['de-AT', '390', '780']],
};
const runs = readdirSync(join(HERE, 'pruefungen')).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4)).sort()
  .flatMap(name => (RUNS[name] || [[]]).map(a => ({ name, a, id: [name, ...a].join('_') }))).filter(r => !only.length || only.some(o => r.name.startsWith(o)));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };
const server = createServer((q, r) => {
  const f = join(ROOT, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  try { const d = readFileSync(f); r.writeHead(200, { 'content-type': (TYPES[extname(f)] || 'application/octet-stream') + '; charset=utf-8' }); r.end(d); } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const SEITE = `http://127.0.0.1:${server.address().port}/index.html`, box = mkdtempSync(join(tmpdir(), 'notenblatt-pruefung-'));

const run = ({ name, a, id }) => new Promise(done => {
  const ABLAGE = join(box, id); mkdirSync(ABLAGE);
  const k = spawn(process.execPath, [join(HERE, 'pruefungen', name + '.mjs'), ...a], { env: { LC_ALL: 'C.UTF-8', ...process.env, SEITE, ABLAGE } }); let out = '', err = '';
  k.stdout.on('data', d => { out += d; }); k.stderr.on('data', d => { err += d; });
  const late = setTimeout(() => { err += '\nnach vier Minuten abgebrochen'; k.kill('SIGKILL'); }, 240000);
  k.on('close', code => { clearTimeout(late); done({ out: out.replaceAll(SEITE, 'SEITE').replace(/[ \t]+$/gm, '').trim() + '\n', err, code }); });
});
/** Was an einem Lauf nicht stimmt, sonst null */
function verdict({ id }, { out, err, code }) {
  if (code !== 0) return `abgebrochen (${code}): ${err.trim().split('\n').slice(0, 6).join('\n    ')}`;
  const bad = out.split('\n').find(l => /^(SEITE|KONSOLE|ANFRAGE): |^FALSCH /.test(l)); if (bad) return bad;
  const f = join(HERE, 'soll', id + '.txt'); if (renew) { mkdirSync(join(HERE, 'soll'), { recursive: true }); writeFileSync(f, out); return null; }
  if (!existsSync(f)) return 'noch kein Soll, mit --neu anlegen';
  const want = readFileSync(f, 'utf8').split('\n'), is = out.split('\n'), i = want.findIndex((l, i) => l !== is[i]), at = i < 0 && is.length > want.length ? want.length : i;
  return at < 0 ? null : `Zeile ${at + 1}\n    soll ${want[at] ?? '(Ende)'}\n    ist  ${is[at] ?? '(Ende)'}`;
}
let failed = 0; const queue = [...runs];
const work = async () => { for (let r; (r = queue.shift());) { const t = Date.now(), v = verdict(r, await run(r)); if (v) failed++; console.log(`${v ? 'FEHLER' : 'ok    '} ${r.id} (${Math.round((Date.now() - t) / 1000)} s)${v ? '\n    ' + v : ''}`); } };
await Promise.all([work(), work()]);
server.close(); console.log(`\n${runs.length - failed} von ${runs.length} Prüfungen in Ordnung${renew ? ', Soll neu geschrieben' : ''}. Bilder: ${box}`);
process.exit(failed || !runs.length ? 1 : 0);
