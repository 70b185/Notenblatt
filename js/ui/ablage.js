// Neu, Öffnen, Sichern, PDF, Drucken, Austauschformate.

import { app, edit, emit, load, newScore, on } from './app.js';
import { $, h, popover, closePopover, say, showDialog } from './dom.js';
import { layout } from '../engrave/layout.js';
import { pageBody } from '../engrave/svg.js';
import { EXT, fileName, fromFile, toFile } from '../io/datei.js';
import { fromMusicXML, toMusicXML, unpackMXL } from '../io/musicxml.js';
import { toMidi } from '../io/midi.js';
import { toPDF } from '../io/pdf.js';
import { CAROLS, EXAMPLES } from '../model/beispiele.js';
import { carols, lay, take } from './vorlagen.js';
import { t } from '../sprache.js';

// Als claude.ai-Artefakt läuft die Seite in einem Rahmen: Dateien gehen dort nur über dessen Speicherfunktion.
const hosted = !!globalThis.claude?.use;
let saver = null;
if (hosted) globalThis.claude.use('downloads').then(d => { saver = d; }).catch(() => {});

async function save(name, data, type) {
  if (!hosted) {
    const url = URL.createObjectURL(new Blob([data], { type })), a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 20000);
    say(t('Gesichert als „{name}“.', { name }));
    return true;
  }
  if (!saver) { say('In dieser Ansicht lässt sich nichts speichern.'); return false; }
  try { await saver.save({ filename: name, data: typeof data === 'string' ? data : new Blob([data], { type }) }); say(t('Gesichert als „{name}“.', { name })); return true; }
  catch (e) { say({ declined: 'Nicht gesichert.', rate_limited: 'Bitte kurz warten und noch einmal versuchen.', rejected_extension: 'Dieses Format lässt sich in dieser Ansicht nicht speichern.', extension_not_enabled: 'Dieses Format lässt sich in dieser Ansicht nicht speichern.' }[e?.code] || 'Das Speichern hat hier nicht geklappt.'); return false; }
}

export const saveProject = () => save(fileName(app.score, EXT), toFile(app.score), 'application/json');
const saveXML = () => save(fileName(app.score, '.musicxml'), toMusicXML(app.score), 'application/vnd.recordare.musicxml+xml');
const saveMidi = () => save(fileName(app.score, '.mid'), toMidi(app.score, { begleitung: app.prefs.begleitung, klang: app.prefs.klang }), 'audio/midi');
const fonts = new Map();
const font = async f => { if (!fonts.has(f)) { const r = await fetch(`assets/fonts/${f}.ttf`); if (!r.ok) throw new Error('Schrift fehlt'); fonts.set(f, await r.arrayBuffer()); } return fonts.get(f).slice(0); };
export async function savePDF() {
  try { return await save(fileName(app.score, '.pdf'), await toPDF(layout(app.score), { title: app.score.title, author: app.score.composer }, font), 'application/pdf'); }
  catch { say('Das PDF ließ sich nicht erzeugen. Ist die Seite vollständig geladen?'); return false; }
}

function fillPrint() { const L = layout(app.score); $('druckbogen').innerHTML = L.pages.map(p => `<svg viewBox="0 0 210 297">${pageBody(p, L.style)}</svg>`).join(''); }
export async function print() {
  if (hosted) { if (await savePDF()) say('Direkt drucken geht in dieser Ansicht nicht. Das PDF hat genau A4: öffnen und drucken.', 7000); return; }
  fillPrint();
  window.print();
}

export async function openFile(file) {
  try {
    const buf = await file.arrayBuffer(), head = new Uint8Array(buf.slice(0, 2));
    let score, notes = [];
    if (head[0] === 0x50 && head[1] === 0x4b) ({ score, notes } = fromMusicXML(await unpackMXL(buf)));
    else {
      const b = new Uint8Array(buf), enc = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8', text = new TextDecoder(enc).decode(buf);
      if (/^\s*</.test(text)) ({ score, notes } = fromMusicXML(text)); else score = fromFile(text);
    }
    load(score, { keepUndo: true });
    $('pult').focus({ preventScroll: true });
    say(notes.length ? t('Geöffnet.') + ' ' + notes.join(' ') : t('„{name}“ geöffnet.', { name: score.title || file.name }), notes.length ? 9000 : 3800);
  } catch (e) { say(e?.message || 'Die Datei ließ sich nicht öffnen.', 6000); }
}
export const pickFile = () => { const i = $('datei-wahl'); i.value = ''; i.click(); };
export const blank = () => lay(newScore(), 'Neues Blatt. Strg+Z holt das vorige Stück zurück.');

/** Worum es geht und von wem übernommene Teile stammen (die Klavieraufnahmen verlangen die Nennung). */
function about() {
  const link = (text, href) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
  showDialog('Über Notenblatt', [
    h('p', {}, 'Ein Noteneditor im Browser. Deine Stücke bleiben auf deinem Gerät, nichts wird übertragen.'),
    h('p', {}, 'Der Code ist frei unter der MIT-Lizenz.', ' ', link('Quelltext und Lizenzen auf GitHub', 'https://github.com/70b185/Notenblatt')),
    h('p', {}, 'Klavierklang: Salamander Grand Piano von Alexander Holm, gekürzt. Lizenz:', ' ', link('CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/')),
    h('p', {}, 'Notenzeichen und Schriften: Bravura, Sebastian, MuseJazz, Old Standard, Fira Sans und Reenie Beanie, alle unter der SIL Open Font License.')]);
}

export function fileMenu(anchor) {
  const item = (label, fn, hint = '', off = false) => h('button', { type: 'button', role: 'menuitem', disabled: off, onclick: () => { closePopover(); fn(); } }, h('span', {}, label), hint ? h('small', {}, hint) : null);
  popover(h('div', { role: 'menu' },
    item('Neues Blatt', blank), item('Öffnen…', pickFile, 'Strg+O'), item('Sichern', saveProject, 'Strg+S'), h('hr'),
    item('Drucken (A4)', print, 'Strg+P'), item('Als PDF', savePDF, 'A4'), h('hr'),
    item('Als MusicXML', saveXML, hosted ? 'nur auf eigener Webseite' : 'MuseScore u. a.', hosted), item('Als MIDI', saveMidi, hosted ? 'nur auf eigener Webseite' : '.mid', hosted), h('hr'),
    h('p', {}, 'Vorlagen'), item('Weihnachtslieder…', carols, t('{n} Lieder', { n: CAROLS.length })), EXAMPLES.map(e => item(e.name, () => take(e.id))), h('hr'), item('Kurzanleitung', () => emit('hilfe', 'anleitung'), '?'), item('Tasten', () => emit('hilfe', 'tasten')), item('Über Notenblatt', about)), anchor, { cls: 'menue' });
}

export function init() {
  $('datei-wahl').addEventListener('change', e => { const f = e.target.files[0]; if (f) openFile(f); });
  addEventListener('beforeprint', () => { if (!$('druckbogen').childElementCount) fillPrint(); });
  addEventListener('afterprint', () => $('druckbogen').replaceChildren());
  addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  addEventListener('drop', e => { const f = e.dataTransfer?.files?.[0]; if (f) { e.preventDefault(); openFile(f); } });
}
export { edit, on };
