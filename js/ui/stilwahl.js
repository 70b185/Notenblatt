// Auswahl des Erscheinungsbilds mit kleinen, echten Notenproben.

import { STYLES } from '../engrave/stile.js';
import { layout } from '../engrave/layout.js';
import { pageBody } from '../engrave/svg.js';
import { newScore } from '../model/score.js';
import { write, writeChords } from '../model/kurzschrift.js';
import { h } from './dom.js';

const samples = {};
function sample(id) {
  if (samples[id]) return samples[id];
  const s = newScore({ bars: 1, time: { num: 2, den: 4 }, tempo: { bpm: 90, base: 4, dots: 0, text: '', show: false } });
  Object.assign(s.page, { style: id, margin: 82, grips: 'aus', staff: 7 });
  write(s, 0, '8 E5 C5 16 G4 A4 8 D5');
  writeChords(s, 'Am7');
  const L = layout(s), y = L.systems[0];
  return (samples[id] = `<svg viewBox="80 ${y.y + y.top * y.sp - 1.5} 50 ${(y.bottom - y.top) * y.sp + 3}" aria-hidden="true">${pageBody(L.pages[0], id)}</svg>`);
}
export const styleChoice = (now, pick) => h('div', { class: 'stile', role: 'radiogroup', 'aria-label': 'Stil' }, Object.entries(STYLES).map(([id, s]) => h('button', { type: 'button', role: 'radio', id: 'f-stil-' + id, 'aria-checked': String(id === now), title: s.note, onclick: () => pick(id) }, h('span', { html: sample(id) }), s.name)));
