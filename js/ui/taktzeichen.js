// Alles, was am Takt hängt: Wiederholungen, Klammern, Sprungzeichen, Umbrüche,
// Wechsel von Taktart, Tonart und Tempo, Takte einfügen und löschen.

import { app, edit } from './app.js';
import * as S from '../model/score.js';
import { barName } from '../model/check.js';
import { closePopover, h, popover, say } from './dom.js';
import { keyFields, tempoFields, timeFields } from './felder.js';
import { t } from '../sprache.js';

export const JUMPS = [['dc', 'D.C.'], ['dcfine', 'D.C. al Fine'], ['dccoda', 'D.C. al Coda'], ['ds', 'D.S.'], ['dsfine', 'D.S. al Fine'], ['dscoda', 'D.S. al Coda']];
const NAMES = {
  start: 'Wiederholung Anfang', end: 'Wiederholung Ende', v1: 'Klammer 1', v2: 'Klammer 2', v3: 'Klammer 3', double: 'Doppelstrich', segno: 'Segno', coda: 'Coda', tocoda: 'Absprung „zur Coda“', fine: 'Fine', jump: 'Sprung', brk: 'Zeilenumbruch danach',
  time: 'Taktart ab hier', key: 'Tonart ab hier', tempo: 'Tempo ab hier', insert: 'Leeren Takt davor einfügen', delete: 'Takt löschen', duplicate: 'Takt verdoppeln',
};
export const barTool = () => (app.tool.bar === 'jump' ? JUMPS.find(j => j[0] === app.tool.jump)[1] : t(NAMES[app.tool.bar]));
export function barHint(m) {
  const name = barTool();
  return m ? [m.extra ? 'Neuer Takt' : barName(m), t('anklicken: {zeichen}.', { zeichen: name })] : t('{zeichen}: Takt anklicken.', { zeichen: name });
}

export function applyBar(i, rect, tool = app.tool.bar) {
  const ms = app.L.measures, m = ms[i], k = m.mark, real = ms.filter(x => !x.extra).length;
  if (['time', 'key', 'tempo'].includes(tool)) return openChange(i, tool, rect);
  if (tool === 'delete') {
    if (m.extra) return say('Dieser Takt ist nur ein Vorschlag zum Weiterschreiben, er wird nicht mitgedruckt.');
    if (real <= 1) return say('Ein Takt muss bleiben.');
    edit(s => S.deleteBars(s, i)); return say(t('{bar} gelöscht. Strg+Z holt ihn zurück.', { bar: barName(m) }));
  }
  if (tool === 'insert') return void edit(s => S.insertBars(s, i));
  if (tool === 'duplicate') { if (m.extra) return; return void edit(s => S.duplicateBars(s, i)); }
  edit(s => {
    if (tool === 'start') S.setMark(s, i, { start: !k.start });
    else if (tool === 'end') S.setMark(s, i, { end: k.end === app.tool.times ? null : app.tool.times });
    else if (tool[0] === 'v') { const n = +tool[1]; S.setMark(s, i, { volta: k.volta?.join() === String(n) ? null : [n] }); }
    else if (tool === 'double') S.setMark(s, i, { bar: k.bar === 'double' ? null : 'double' });
    else if (tool === 'jump') S.setMark(s, i, { jump: k.jump === app.tool.jump ? null : app.tool.jump });
    else if (tool === 'brk') S.setMark(s, i, { brk: k.brk ? null : 'line' });
    else S.setMark(s, i, { [tool]: !k[tool] });
  });
}

function openChange(i, what, rect) {
  const m = app.L.measures[i], had = m.mark[what], title = t({ time: 'Taktart ab {bar}', key: 'Tonart ab {bar}', tempo: 'Tempo ab {bar}' }[what], { bar: barName(m) });
  let value = structuredClone(m[what]);
  const make = { time: timeFields, key: keyFields, tempo: tempoFields }[what];
  const fields = make(value, v => { value = v; });
  const save = () => { closePopover(); edit(s => { if (what === 'time') S.setTime(s, i, value); else if (what === 'key') S.setKey(s, i, value); else if (i === 0) s.tempo = value; else S.setMark(s, i, { tempo: value }); }); };
  popover([h('h3', {}, title), fields, h('div', { class: 'knoepfe' }, h('button', { type: 'button', class: 'knopf voll', onclick: save }, 'Übernehmen'), had && i > 0 ? h('button', { type: 'button', class: 'knopf', onclick: () => { closePopover(); edit(s => S.setMark(s, i, { [what]: null })); } }, 'Wechsel entfernen') : null)], rect);
}
