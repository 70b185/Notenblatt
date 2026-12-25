import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Q } from '../js/music/time.js';
import * as S from '../js/model/score.js';
import { CAROLS, EXAMPLES } from '../js/model/beispiele.js';
import { pitchOf, write, writeChords } from '../js/model/kurzschrift.js';
import { toFile, fromFile, fileName } from '../js/io/datei.js';
import { toMusicXML, fromMusicXML } from '../js/io/musicxml.js';
import { toMidi } from '../js/io/midi.js';
import { toPDF } from '../js/io/pdf.js';
import { layout } from '../js/engrave/layout.js';

const strip = s => JSON.parse(JSON.stringify(s, (k, v) => (['id', 'n', 'page', 'swing', 'inst', 'a', 'b'].includes(k) && typeof v !== 'object' && k !== 'a' ? undefined : v)));
/** Ein Stück mit allem, was der Editor kann. */
export function everything() {
  const s = S.newScore({ title: 'Alles & mehr <Test>', subtitle: 'Unter "Titel"', composer: 'Jörg Ö.', lyricist: 'Text', copyright: '© 2026', bars: 10, key: { f: -2, mode: 'moll' }, time: { num: 3, den: 4 }, swing: { amount: 66, unit: 8 }, tempo: { bpm: 88, base: 4, dots: 0, text: 'Moderato' } });
  s.staves.push(S.newStaff(s, 'cello'));
  S.setPickup(s, Q);
  write(s, 0, '4 D4 | 8 G4 A4 Bb4 C5 D5 E5 | 2 F#5~ 4 F#5 | 8. G4+Bb4+D5 16 A4 4 r Bb4 | 4 C5 D5 | 4 r 8 r 16 C5 D5 4 E5 | 2. G4 | 2. A4');
  S.place(s, 0, { t: 22 * Q, group: { t: 22 * Q, d: Q, n: 3, m: 2 } }, { base: 8, dots: 0 }, [pitchOf('C5')]);
  S.place(s, 0, { t: 22 * Q + (2 * Q) / 3 }, { base: 8, dots: 0 }, [pitchOf('D5')]);
  write(s, 1, '4 r | 2. G2 | 2. D3 | 2 G2 4 F2 | 2. Eb2 | 1 C3');
  writeChords(s, 'Gm | D7/F# | Gm Cm7b5 | Eb | Am7b5 | D7#9 | N.C. | Bbmaj7 | A7sus4 | Gadd9', 1);
  S.setChord(s, Q, 'Gm', [3, 1, 0, 0, 3, 3]);
  const e = s.staves[0].events;
  S.toggleArt(s, e[1].id, 'staccato'); S.toggleArt(s, e[2].id, 'akzent'); S.toggleArt(s, e[7].id, 'fermate'); S.setDyn(s, e[1].id, 'p'); S.setDyn(s, e[7].id, 'ff'); S.toggleSlur(s, e[1].id, e[5].id);
  S.setMark(s, 1, { start: true, segno: true }); S.setMark(s, 3, { volta: [1], end: 2 }); S.setMark(s, 4, { volta: [2] }); S.setMark(s, 5, { bar: 'double', tocoda: true }); S.setMark(s, 6, { jump: 'dscoda' }); S.setMark(s, 7, { coda: true, key: { f: 1, mode: 'dur' }, tempo: { bpm: 60, base: 2, dots: 0, text: 'Langsam' } }); S.setMark(s, 8, { time: { num: 4, den: 4, sym: 'c' } });
  return s;
}

test('Projektdatei: Speichern und Öffnen ist verlustfrei', () => {
  for (const s of [...EXAMPLES.map(e => e.make()), everything(), S.newScore()]) {
    const back = fromFile(toFile(s));
    assert.deepEqual(JSON.parse(JSON.stringify(back)), JSON.parse(JSON.stringify(s)));
  }
});
test('Projektdatei: Müll wird abgewiesen oder bereinigt', () => {
  for (const t of ['', '{', '[]', '{"format":"anders"}', 'null']) assert.throws(() => fromFile(t), /Notenblatt-Datei/);
  assert.throws(() => fromFile('{"format":"notenblatt","version":99}'), /neueren Fassung/);
  const s = fromFile(JSON.stringify({ format: 'notenblatt', version: 1, title: 5, time: { num: 999, den: 7 }, key: { f: 40 }, bars: 1e9, staves: [{ inst: '<b>', clef: 'x', events: [{ t: 0, d: Q, p: [{ s: 1, a: 9, o: 4 }, { s: 1, a: 0, o: 4 }, 'x'] }, { t: 5, d: Q, p: [] }, { t: -4, d: 1 }, null] }], chords: [{ t: 0, c: '<img src=x>' }, { t: 'a' }], marks: { 0: { end: 77, jump: 'x' }, zz: {} }, page: { staff: 1e6 } }));
  assert.deepEqual(s.time, { num: 32, den: 4 });
  assert.equal(s.staves[0].events.length, 1);
  assert.deepEqual(s.staves[0].events[0].p, [{ s: 1, a: 2, o: 4 }]);
  assert.equal(s.marks[0].end, 9);
  assert.ok(layout(s).pages.length);
});
test('Dateiname aus dem Titel', () => {
  assert.equal(fileName({ title: 'Für Elise: (Teil 1) / Entwurf' }, '.pdf'), 'Für Elise Teil 1 Entwurf.pdf');
  assert.equal(fileName({ title: ' ' }, '.mid'), 'Notenblatt.mid');
});
test('MusicXML: Hin und zurück ergibt dasselbe Stück', () => {
  for (const s of [...EXAMPLES.map(e => e.make()), everything()]) {
    const { score, notes } = fromMusicXML(toMusicXML(s));
    assert.deepEqual(notes, []);
    const a = strip(s), b = strip(score);
    for (const k of ['title', 'subtitle', 'composer', 'lyricist', 'copyright', 'tempo', 'time', 'key', 'pickup', 'bars', 'marks']) assert.deepEqual(b[k], a[k], s.title + ': ' + k);
    assert.deepEqual(score.chords.map(c => [c.t, c.c, c.grip]), s.chords.map(c => [c.t, c.c, c.grip]));
    s.staves.forEach((st, i) => {
      assert.equal(score.staves[i].clef, st.clef);
      const flat = x => x.events.filter(e => e.p.length).map(e => [e.t, e.d, e.p, e.art, e.dyn]);
      assert.deepEqual(flat(score.staves[i]), flat(st), s.title + ' System ' + (i + 1));
      assert.deepEqual(score.staves[i].tuplets.map(r => [r.t, r.d, r.n, r.m]), st.tuplets.map(r => [r.t, r.d, r.n, r.m]));
      assert.equal(score.staves[i].slurs.length, st.slurs.length);
    });
  }
});
test('MusicXML: fremde Dateien', () => {
  assert.throws(() => fromMusicXML('<html></html>'), /keine MusicXML/);
  assert.throws(() => fromMusicXML('<score-partwise><part>'), /unvollständig/);
  const x = `<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "x" "y"><score-partwise version="3.1"><movement-title>Zwei Stimmen</movement-title><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>2</divisions><key><fifths>1</fifths></key><time><beats>2</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>
  <note><grace/><pitch><step>B</step><octave>4</octave></pitch><voice>1</voice><staff>1</staff></note><note><pitch><step>F</step><alter>1</alter><octave>5</octave></pitch><duration>2</duration><voice>1</voice><staff>1</staff></note><note><pitch><step>G</step><octave>5</octave></pitch><duration>2</duration><voice>1</voice><staff>1</staff></note><backup><duration>4</duration></backup><note><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration><voice>2</voice><staff>1</staff></note><backup><duration>4</duration></backup><note><pitch><step>G</step><octave>2</octave></pitch><duration>4</duration><voice>5</voice><staff>2</staff></note></measure></part></score-partwise>`;
  const { score, notes } = fromMusicXML(x);
  assert.equal(score.title, 'Zwei Stimmen');
  assert.equal(score.staves.length, 2);
  assert.equal(score.staves[1].clef, 'bass');
  assert.deepEqual(score.staves[0].events.map(e => e.d / Q), [1, 1]);
  assert.match(notes.join(' '), /Eine Note aus einer weiteren Stimme.*Eine Vorschlagsnote/);
});
test('MIDI-Datei: Kopf, Spuren, Ende', () => {
  const m = toMidi(EXAMPLES[0].make()), s = Buffer.from(m).toString('latin1');
  assert.equal(s.slice(0, 4), 'MThd');
  assert.equal((s.match(/MTrk/g) || []).length, 3);
  assert.equal(m[11], 3);
  let p = 14;
  while (p < m.length) { const len = (m[p + 4] << 24) | (m[p + 5] << 16) | (m[p + 6] << 8) | m[p + 7]; p += 8 + len; assert.deepEqual([...m.slice(p - 3, p)], [0xff, 0x2f, 0]); }
  assert.equal(p, m.length);
});
test('PDF: A4, Schriften eingebettet, Verweise stimmen', async () => {
  const load = async f => { const b = await readFile(new URL(`../assets/fonts/${f}.ttf`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const pdf = Buffer.from(await toPDF(layout(everything()), { title: 'Alles – ünïcode', author: 'Jörg' }, load)).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-1.5'));
  assert.match(pdf, /MediaBox\[0 0 595\.2756 841\.8898\]/);
  const start = +/startxref\n(\d+)/.exec(pdf)[1];
  assert.equal(pdf.slice(start, start + 4), 'xref');
  [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(pdf.slice(+m[1]).startsWith(`${i + 1} 0 obj`)));
});

test('Rhythmuszeile: MusicXML hin und zurück, Datei behält Ansicht und Stil', () => {
  const s = S.newScore({ title: 'Schlag', bars: 2 });
  s.staves.push(S.newStaff(s, 'rhythmus'));
  write(s, 0, '1 C5 | 1 D5'); write(s, 1, '4 B4 8 B4 B4 r B4 4 B4 | 2 B4~ 8 B4 B4 4 r');
  writeChords(s, 'Am | G');
  Object.assign(s.page, { style: 'jazz', view: 'rhythmus', heads: 'striche', count: true });
  const { score, notes } = fromMusicXML(toMusicXML(s));
  assert.deepEqual(notes, []);
  assert.equal(score.staves[1].clef, 'rhythmus');
  assert.equal(score.staves[1].inst, 'rhythmus');
  assert.deepEqual(score.staves[1].events.filter(e => e.p.length).map(e => [e.t, e.d]), s.staves[1].events.filter(e => e.p.length).map(e => [e.t, e.d]));
  assert.deepEqual(fromFile(toFile(s)).page, s.page);
  assert.equal(fromFile(toFile(s).replace('"jazz"', '"<x>"')).page.style, 'klassisch');
});
