// Instrumente (Klang, Tonumfang, üblicher Schlüssel) und Notenschlüssel.

/** topDia: Stammton-Nummer der obersten Linie; y: Zeile, auf der das Schlüsselzeichen sitzt. */
export const CLEFS = {
  violin: { name: 'Violinschlüssel', glyph: 'gClef', y: 3, topDia: 38, xml: ['G', 2, 0] },
  violin8: { name: 'Violinschlüssel, klingt 1 Oktave tiefer', glyph: 'gClef8vb', y: 3, topDia: 31, xml: ['G', 2, -1] },
  bass: { name: 'Bassschlüssel', glyph: 'fClef', y: 1, topDia: 26, xml: ['F', 4, 0] },
  bass8: { name: 'Bassschlüssel, klingt 1 Oktave tiefer', glyph: 'fClef8vb', y: 1, topDia: 19, xml: ['F', 4, -1] },
  alt: { name: 'Altschlüssel', glyph: 'cClef', y: 2, topDia: 32, xml: ['C', 3, 0] },
  tenor: { name: 'Tenorschlüssel', glyph: 'cClef', y: 1, topDia: 30, xml: ['C', 4, 0] },
  rhythmus: { name: 'Rhythmus auf einer Linie', glyph: 'unpitchedPercussionClef1', y: 2, topDia: 38, one: true, xml: ['percussion', 0, 0] },
};
/** Ton, der auf einer Rhythmuslinie gespeichert wird */
export const RHYTHM_PITCH = { s: 6, a: 0, o: 4 };

/** lo/hi: klingender Tonumfang (MIDI), poly: gleichzeitig spielbare Töne, gm: Klang in MIDI-Dateien. */
export const INSTRUMENTS = [
  { id: 'klavier', name: 'Klavier', sound: 'piano', clef: 'violin', lo: 21, hi: 108, poly: 10, gm: 0 },
  { id: 'gitarre', name: 'Gitarre', sound: 'guitar', clef: 'violin8', lo: 40, hi: 88, poly: 6, gm: 24 },
  { id: 'sopran', name: 'Gesang Sopran', sound: 'voice', clef: 'violin', lo: 60, hi: 84, poly: 1, gm: 52 },
  { id: 'altstimme', name: 'Gesang Alt', sound: 'voice', clef: 'violin', lo: 53, hi: 77, poly: 1, gm: 52 },
  { id: 'tenorstimme', name: 'Gesang Tenor', sound: 'voice', clef: 'violin8', lo: 47, hi: 72, poly: 1, gm: 52 },
  { id: 'bassstimme', name: 'Gesang Bass', sound: 'voice', clef: 'bass', lo: 40, hi: 64, poly: 1, gm: 52 },
  { id: 'floete', name: 'Flöte', sound: 'flute', clef: 'violin', lo: 59, hi: 98, poly: 1, gm: 73 },
  { id: 'klarinette', name: 'Klarinette (klingend)', sound: 'reed', clef: 'violin', lo: 50, hi: 94, poly: 1, gm: 71 },
  { id: 'trompete', name: 'Trompete (klingend)', sound: 'brass', clef: 'violin', lo: 52, hi: 82, poly: 1, gm: 56 },
  { id: 'geige', name: 'Geige', sound: 'strings', clef: 'violin', lo: 55, hi: 103, poly: 2, gm: 40 },
  { id: 'cello', name: 'Cello', sound: 'strings', clef: 'bass', lo: 36, hi: 84, poly: 2, gm: 42 },
  { id: 'bass', name: 'Bass', sound: 'bass', clef: 'bass8', lo: 28, hi: 67, poly: 2, gm: 33 },
  { id: 'rhythmus', name: 'Rhythmus, Schlagmuster', sound: 'wood', clef: 'rhythmus', lo: 0, hi: 127, poly: 1, gm: 115 },
  { id: 'orgel', name: 'Orgel', sound: 'organ', clef: 'violin', lo: 36, hi: 96, poly: 10, gm: 19 },
];
export const instrument = id => INSTRUMENTS.find(i => i.id === id) || INSTRUMENTS[0];
