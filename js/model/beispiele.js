// Vorlagen: zwei Beispielstücke und die Weihnachtslieder. Alle Melodien und Texte sind gemeinfrei.

import { newScore, newStaff, setMark, setPickup } from './score.js';
import { write, writeChords } from './kurzschrift.js';
import { valueTicks } from '../music/time.js';
import { t } from '../sprache.js';
import { CAROLS } from '../lieder/weihnachten.js';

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
  { id: 'greensleeves', name: 'Greensleeves', title: () => 'Greensleeves', make: greensleeves },
  { id: 'blues', name: 'Blues in A (nur Akkorde)', title: () => t('Zwölf Takte in A'), make: blues },
];
export { CAROLS };
/** Alle Vorlagen, um eine an ihrer Kennung oder am Titel zu finden */
export const templates = () => [...EXAMPLES, ...CAROLS];
