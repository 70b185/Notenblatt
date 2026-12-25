// Kurzschrift für Noten und Akkorde, für Vorlagen, Notenproben und Tests.
//
// Zahl = Notenwert (8. = punktiert), dann Tonhöhen mit Oktave (c′ = C4), r = Pause, + = Akkordton, ~ = Haltebogen.
// "|" dient nur der Übersicht.

import { place, setChord, measuresOf } from './score.js';
import { meterOf, valueTicks } from '../music/time.js';

export function pitchOf(str) {
  const m = /^([A-GH])(##|bb|#|b)?(-?\d)(~)?$/.exec(str);
  if (!m) throw new Error('Ton nicht lesbar: ' + str);
  const p = { s: m[1] === 'H' ? 6 : 'CDEFGAB'.indexOf(m[1]), a: { '#': 1, '##': 2, b: -1, bb: -2 }[m[2]] || 0, o: +m[3] };
  if (m[4]) p.tie = true;
  return p;
}
/** Schreibt Kurzschrift ab Zeit t in ein System. */
export function write(score, si, text, t = 0) {
  let v = { base: 4, dots: 0 };
  for (const tok of text.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const d = /^(\d+)(\.*)$/.exec(tok);
    if (d) { v = { base: +d[1], dots: d[2].length }; continue; }
    place(score, si, { t }, v, tok === 'r' ? [] : tok.split('+').map(pitchOf));
    t += valueTicks(v.base, v.dots);
  }
  return t;
}
/** Akkorde je Takt: "Am | G D | …"; mehrere Akkorde teilen den Takt gleichmäßig. */
export function writeChords(score, text, firstBar = 0) {
  const ms = measuresOf(score);
  text.split('|').forEach((bar, i) => {
    const list = bar.trim().split(/\s+/).filter(Boolean), m = ms[firstBar + i];
    list.forEach((c, k) => { if (c !== '%') setChord(score, m.t + (k * meterOf(m.time).len) / list.length, c); });
  });
}
