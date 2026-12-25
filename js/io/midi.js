// Standard-MIDI-Datei (Format 1): eine Spur je System, eine für die Akkordbegleitung.

import { ablauf } from '../audio/ablauf.js';
import { Q, valueTicks } from '../music/time.js';
import { instrument } from '../music/instruments.js';
import { t } from '../sprache.js';

const PPQ = 480, scale = t => Math.round((t * PPQ) / Q);
const vlq = n => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
const u32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = s => [...new TextEncoder().encode(s)].slice(0, 120);

function track(events) {
  events.sort((a, b) => a.t - b.t || a.o - b.o);
  const out = [];
  let last = 0;
  for (const e of events) { out.push(...vlq(e.t - last), ...e.b); last = e.t; }
  out.push(0, 0xff, 0x2f, 0);
  return [0x4d, 0x54, 0x72, 0x6b, ...u32(out.length), ...out];
}

/** Liefert die Datei als Uint8Array. */
export function toMidi(score, { akkorde = true, begleitung = 'schlagen', klang = 'guitar' } = {}) {
  const a = ablauf(score, { akkorde: akkorde && score.chords.length > 0, begleitung, klang });
  const meta = [{ t: 0, o: 0, b: [0xff, 3, ...vlq(ascii(score.title || 'Notenblatt').length), ...ascii(score.title || 'Notenblatt')] }];
  let tempo = 0, sig = '', key = '';
  for (const b of a.bars) {
    const t = scale(b.tick), us = Math.round((60e6 / b.tempo.bpm) * (Q / valueTicks(b.tempo.base, b.tempo.dots)));
    if (us !== tempo) { meta.push({ t, o: 1, b: [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255] }); tempo = us; }
    const s = b.sig.num + '/' + b.sig.den;
    if (s !== sig) { meta.push({ t, o: 1, b: [0xff, 0x58, 4, b.sig.num, Math.log2(b.sig.den), 24, 8] }); sig = s; }
    const k = b.key.f + b.key.mode;
    if (k !== key) { meta.push({ t, o: 1, b: [0xff, 0x59, 2, b.key.f & 255, b.key.mode === 'moll' ? 1 : 0] }); key = k; }
  }
  const tracks = [track(meta)];
  const parts = [...score.staves.map((s, i) => i), ...(a.notes.some(n => n.part === 'akkorde') ? ['akkorde'] : [])];
  parts.forEach((part, i) => {
    const list = a.notes.filter(n => n.part === part), ch = i < 9 ? i : i + 1;
    const name = ascii(t(part === 'akkorde' ? 'Akkorde' : instrument(score.staves[part].inst).name)), gm = part === 'akkorde' ? (klang === 'guitar' ? 24 : 0) : instrument(score.staves[part].inst).gm;
    const ev = [{ t: 0, o: 0, b: [0xff, 3, name.length, ...name] }, { t: 0, o: 1, b: [0xc0 | ch, gm] }];
    for (const n of list) {
      const on = scale(n.tick), off = Math.max(on + 1, scale(n.tick + n.len));
      ev.push({ t: on, o: 3, b: [0x90 | ch, n.midi, Math.max(1, Math.min(127, Math.round(n.vel * 127)))] }, { t: off, o: 2, b: [0x80 | ch, n.midi, 0] });
    }
    tracks.push(track(ev));
  });
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tracks.length, PPQ >> 8, PPQ & 255, ...tracks.flat()]);
}
