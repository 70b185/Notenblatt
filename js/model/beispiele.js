// Beispielstücke, deutsch und englisch. Alle Melodien und Texte sind gemeinfrei.
//
// Kurzschrift: Zahl = Notenwert (8. = punktiert), dann Tonhöhen mit Oktave (c′ = C4),
// r = Pause, + = Akkordton, ~ = Haltebogen. "|" dient nur der Übersicht.

import { setVerse } from './liedtext.js';
import { newScore, newStaff, place, setChord, setMark, setPickup, measuresOf } from './score.js';
import { valueTicks, meterOf } from '../music/time.js';
import { isEN, t } from '../sprache.js';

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

function greensleeves() {
  const s = newScore({
    title: 'Greensleeves', subtitle: t('Traditionell, England, 16. Jahrhundert'), composer: t('Volkslied'), key: { f: 0, mode: 'moll' }, time: { num: 6, den: 8 }, bars: 16,
    tempo: { bpm: 56, base: 4, dots: 1, text: 'Andante' },
  });
  s.staves = [newStaff(s, 'gitarre', 'violin')];
  setPickup(s, valueTicks(8));
  write(s, 0, `8 A4 | 4 C5 8 D5 8. E5 16 F#5 8 E5 | 4 D5 8 B4 8. G4 16 A4 8 B4 | 4 C5 8 A4 8. A4 16 G#4 8 A4 | 4 B4 8 G#4 4 E4 8 A4
    | 4 C5 8 D5 8. E5 16 F#5 8 E5 | 4 D5 8 B4 8. G4 16 A4 8 B4 | 8. C5 16 B4 8 A4 8. G#4 16 F#4 8 G#4 | 2. A4
    | 4. G5 8. G5 16 F#5 8 E5 | 4 D5 8 B4 8. G4 16 A4 8 B4 | 4 C5 8 A4 8. A4 16 G#4 8 A4 | 4 B4 8 G#4 4. E4
    | 4. G5 8. G5 16 F#5 8 E5 | 4 D5 8 B4 8. G4 16 A4 8 B4 | 8. C5 16 B4 8 A4 8. G#4 16 F#4 8 G#4 | 2. A4`);
  writeChords(s, 'Am | G | Am | E | Am | G | Am E | Am | C | G | Am | E | C | G | Am E | Am', 1);
  setMark(s, 9, { start: true });
  setMark(s, 16, { end: 2 });
  return s;
}

function stilleNacht() {
  const s = newScore({
    title: t('Stille Nacht'), composer: 'Franz Xaver Gruber (1818)', lyricist: t('Joseph Mohr (1816)'), key: { f: 0, mode: 'dur' }, time: { num: 6, den: 8 }, bars: 12,
    tempo: { bpm: 44, base: 4, dots: 1, text: t('Ruhig') },
  });
  s.staves = [newStaff(s, 'klavier')];
  write(s, 0, `8. G4 16 A4 8 G4 4. E4 | 8. G4 16 A4 8 G4 4. E4 | 4 D5 8 D5 4. B4 | 4 C5 8 C5 4. G4
    | 4 A4 8 A4 8. C5 16 B4 8 A4 | 8. G4 16 A4 8 G4 4. E4 | 4 A4 8 A4 8. C5 16 B4 8 A4 | 8. G4 16 A4 8 G4 4. E4
    | 4 D5 8 D5 8. F5 16 D5 8 B4 | 4. C5 4. E5 | 8. C5 16 G4 8 E4 8. G4 16 F4 8 D4 | 2. C4`);
  writeChords(s, 'C | % | G7 | C | F | C | F | C | G7 | C | % G7 | C');
  const verses = isEN() ? [ // Übersetzung: John Freeman Young, 1859
    'Si--lent night, ho--ly night, all is calm, all is bright round yon vir-gin moth-er_ and child. Ho-ly in-fant so ten-der and mild, sleep in heav-en-ly peace,_ sleep_ in heav-en-ly peace.',
    'Si--lent night, ho--ly night, shep-herds quake at the sight, glo-ries stream from heav-en_ a-far, heav’n-ly hosts sing al-le-lu--ia; Christ, the Sav-ior, is born,_ Christ,_ the Sav-ior, is born!',
  ] : [
    'Stil--le Nacht, hei-li-ge Nacht! Al-les schläft, ein-sam wacht nur das trau-te, hoch-hei-li-ge Paar. Hol-der Kna-be im lo-cki-gen Haar, schlaf in himm-li-scher Ruh,_ schlaf_ in himm-li-scher Ruh!',
    'Stil--le Nacht, hei-li-ge Nacht! Hir-ten erst kund-ge-macht, durch der En-gel Hal-le-lu--ja tönt es laut von fern und__ nah: Christ, der Ret-ter ist da,_ Christ,_ der Ret-ter ist da!',
  ];
  verses.forEach((text, v) => setVerse(s.staves[0], v, text));
  return s;
}

function blues() {
  const s = newScore({
    title: t('Zwölf Takte in A'), subtitle: t('Nur die Akkordfolge: Melodie selbst darübersetzen'), key: { f: 3, mode: 'dur' }, bars: 12,
    tempo: { bpm: 112, base: 4, dots: 0, text: '' }, swing: { amount: 66, unit: 8 },
  });
  s.staves = [newStaff(s, 'gitarre', 'violin')];
  writeChords(s, 'A7 | D7 | A7 | A7 | D7 | D7 | A7 | A7 | E7 | D7 | A7 | E7');
  setMark(s, 0, { start: true });
  setMark(s, 11, { end: 2 });
  return s;
}

export const EXAMPLES = [
  { id: 'greensleeves', name: 'Greensleeves', make: greensleeves },
  { id: 'stille-nacht', name: 'Stille Nacht', make: stilleNacht },
  { id: 'blues', name: 'Blues in A (nur Akkorde)', make: blues },
];
