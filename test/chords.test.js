import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseChord, chordName, diatonic, borrowed, transposeCode, presetBars, PRESETS, pianoVoicing, roleOf, suggestChords } from '../js/music/chords.js';
import { voicings, fingering, midiOf, compareGrip, playable, TUNING } from '../js/music/guitar.js';
import { mod, transpose, midi, noteName, pitchName, keyAlter, keySteps, keyName, tonicOf, respell, nearestSemis } from '../js/music/pitch.js';

const tones = (t, n) => parseChord(t, n).tones.map(x => 'CDEFGAB'[x.s] + ({ '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' })[x.a]).join(' ');
const grip = t => voicings(parseChord(t))[0].map(n => (n < 0 ? 'x' : n)).join('');

test('Akkorde lesen und Töne richtig schreiben', () => {
  assert.equal(tones('Am'), 'A C E');
  assert.equal(tones('F#m7b5'), 'F# A C E');
  assert.equal(tones('Bb7'), 'Bb D F Ab');
  assert.equal(tones('Cdim7'), 'C Eb Gb Bbb');
  assert.equal(tones('Dsus4'), 'D G A');
  assert.equal(tones('G7#9'), 'G B D F A#');
  assert.equal(tones('Cmaj9'), 'C E G B D');
  assert.equal(tones('E/G#'), 'E G# B');
});

test('Schreibweisen führen zum selben Akkord', () => {
  for (const [a, b] of [['CΔ', 'Cmaj7'], ['Cj7', 'Cmaj7'], ['CM7', 'Cmaj7'], ['C-7', 'Cm7'], ['Cmin7', 'Cm7'], ['Cø', 'Cm7b5'], ['C°7', 'Cdim7'], ['C+', 'Caug'], ['Fis', 'F#'], ['Es', 'Eb'], ['As7', 'Ab7'], ['H7', 'B7'], ['C(b5)', 'C-5'], ['C7sus', 'C7sus4'], ['Cm(maj7)', 'CmM7'], ['am', 'Am'], ['Cmoll', 'Cm'], ['C6/9', 'C69']]) {
    const x = parseChord(a), y = parseChord(b);
    assert.ok(x.ok, a + ': ' + x.error);
    assert.equal(x.code, y.code, `${a} = ${b}`);
  }
});

test('Asus und Esus sind kein As und Es', () => {
  assert.equal(parseChord('Asus4').code, 'Asus4');
  assert.equal(parseChord('Esus2').code, 'Esus2');
});

test('Deutsche Namen: B ist B♭, H ist B', () => {
  assert.equal(parseChord('B', 'de').code, 'Bb');
  assert.equal(parseChord('H7', 'de').code, 'B7');
  assert.equal(parseChord('a', 'de').code, 'Am');
  assert.equal(parseChord('B', 'int').code, 'B');
  assert.equal(chordName(parseChord('Bb'), 'de'), 'B');
  assert.equal(chordName(parseChord('Bb'), 'int'), 'B♭');
  assert.equal(chordName(parseChord('B7'), 'de'), 'H7');
  assert.equal(chordName(parseChord('G/B'), 'de'), 'G/H');
});

test('Gespeicherter Text liest sich wieder gleich', () => {
  for (const t of ['C', 'Am', 'F#m7b5', 'Bbmaj7', 'Cdim7', 'Caug', 'G7sus4', 'E7#9', 'C7#5#9', 'D/F#', 'Cadd9', 'C6/9', 'Cmmaj7', 'G13', 'Ab(b5)', 'G7alt', 'Dm11', 'N.C.', 'C5', 'Cm7b5/Gb', 'Cmadd9', 'Cmaj7#11']) {
    const c = parseChord(t);
    assert.ok(c.ok, t + ' ' + c.error);
    const again = parseChord(c.code);
    assert.equal(again.code, c.code);
    assert.deepEqual(again.tones, c.tones, t);
  }
});

test('Unsinn wird erkannt und erklärt', () => {
  for (const t of ['X', 'Cxyz', 'Cmsus4', 'Cm5', 'C7b11', '']) { const c = parseChord(t); assert.equal(c.ok, false, t); assert.ok(c.error.length > 10); }
});

test('Stufenakkorde', () => {
  assert.equal(diatonic({ f: 1, mode: 'dur' }).map(d => d.code).join(' '), 'G Am Bm C D Em F#dim');
  assert.equal(diatonic({ f: 0, mode: 'moll' }).map(d => d.code).join(' '), 'Am Bdim C Dm E F G');
  assert.equal(diatonic({ f: 6, mode: 'dur' }).at(-1).code, 'E#dim');
  for (let f = -7; f <= 7; f++) for (const mode of ['dur', 'moll']) {
    for (const c of [...diatonic({ f, mode }), ...diatonic({ f, mode }, true), ...borrowed({ f, mode })]) assert.ok(parseChord(c.code).ok, c.code);
    for (const p of PRESETS) for (const c of presetBars(p, { f, mode: p.mode }).flat()) assert.ok(parseChord(c).ok, c);
  }
});

test('Transponieren von Akkorden', () => {
  assert.equal(transposeCode('Am7', 2), 'Bm7');
  assert.equal(transposeCode('F#m7b5/E', -3), 'Am7b5/G');
  assert.equal(transposeCode('C(b5)', 1), 'G(b5)');
  for (let df = -7; df <= 7; df++) assert.equal(parseChord(transposeCode('Ebmaj7', df)).rootPc, mod(3 + 7 * df, 12));
});

test('Bekannte Griffe stehen vorn', () => {
  const want = { C: 'x32010', D: 'xx0232', Dm: 'xx0231', E: '022100', Em: '022000', F: '133211', G: '320003', A: 'x02220', Am: 'x02210', B: 'x24442', Bm: 'x24432', B7: 'x21202', Bb: 'x13331', 'C#m': 'x46654', 'F#m': '244222', 'G#m': '466444', Gm: '355333', Cm: 'x35543', Ab: '466544', Fm: '133111', 'F#7': '242322', Bm7b5: 'x2323x', C9: 'x32333', 'D/F#': '2x0232', 'C/E': '032010', G5: '355xxx', Bbm: 'x13321' };
  for (const [c, g] of Object.entries(want)) assert.equal(grip(c), g, c);
});

test('Jeder vorgeschlagene Griff klingt nach seinem Akkord und ist greifbar', () => {
  const roots = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const kinds = ['', 'm', '7', 'm7', 'maj7', 'dim', 'dim7', 'm7b5', 'aug', 'sus4', 'sus2', '7sus4', '6', 'm6', '69', '9', 'm9', 'maj9', 'add9', '13', '7b9', '7#9', '7#5', '7b5', '7alt', '5', 'mmaj7', '11', 'm11'];
  for (const r of roots) for (const k of kinds) {
    const ch = parseChord(r + k), vs = voicings(ch);
    assert.ok(vs.length >= 1, r + k + ' hat keinen Griff');
    for (const f of vs) {
      assert.equal(f.length, 6);
      const cmp = compareGrip(f, ch);
      assert.deepEqual(cmp.extra, [], `${r}${k} ${f}`);
      assert.deepEqual(cmp.missing.map(t => t.deg), [], `${r}${k} ${f}`);
      const hand = fingering(f);
      assert.ok(hand, `${r}${k} ${f} braucht zu viele Finger`);
      const lowest = f.findIndex(v => v >= 0);
      assert.equal(mod(TUNING[lowest] + f[lowest], 12), ch.bassPc, `${r}${k} ${f}: Basston`);
      hand.fingers.forEach((n, i) => assert.ok(f[i] > 0 ? n >= 1 && n <= 4 : n === 0, `${r}${k} ${f} ${hand.fingers}`));
    }
  }
});

test('Fingersatz der offenen Griffe', () => {
  assert.deepEqual(fingering([-1, 3, 2, 0, 1, 0]).fingers, [0, 3, 2, 0, 1, 0]);
  assert.deepEqual(fingering([-1, -1, 0, 2, 3, 2]).fingers, [0, 0, 0, 1, 3, 2]);
  assert.deepEqual(fingering([1, 3, 3, 2, 1, 1]), { fingers: [1, 3, 4, 2, 1, 1], barres: [{ fret: 1, from: 0, to: 5 }] });
  assert.deepEqual(fingering([2, 4, 4, 2, 2, 2]).fingers, [1, 3, 4, 1, 1, 1]);
  assert.deepEqual(fingering([-1, 3, 2, 3, 3, 3]), { fingers: [0, 2, 1, 3, 3, 3], barres: [{ fret: 3, from: 3, to: 5 }] });
  assert.deepEqual(midiOf([-1, 0, 2, 2, 1, 0]), [45, 52, 57, 60, 64]);
});

test('Greifbarkeit einer Tonmenge', () => {
  assert.equal(playable([40, 47, 52, 56, 59, 64]), true);
  assert.equal(playable([60, 61, 62, 63]), false);
  assert.equal(playable([38]), false);
});

test('Klaviergriffe enthalten die wichtigen Töne', () => {
  for (const c of ['C', 'Am7', 'G7', 'F#m7b5', 'C/E', 'G13']) {
    const ch = parseChord(c), v = pianoVoicing(ch, [60, 64, 67]);
    assert.equal(mod(v[0], 12), ch.bassPc);
    for (const n of v) assert.ok(ch.pcs.has(mod(n, 12)) || mod(n, 12) === ch.bassPc);
  }
  assert.equal(roleOf(parseChord('Am'), 60), 'Terz');
  assert.equal(roleOf(parseChord('Am'), 62), null);
});

test('Akkordvorschläge zur Melodie', () => {
  assert.equal(suggestChords({ f: 0, mode: 'dur' }, { 0: 2, 4: 1, 9: 3 })[0].code, 'Am');
});

test('Tonhöhen: Namen, Tonarten, Transposition', () => {
  assert.equal(noteName({ s: 6, a: -1 }), 'B');
  assert.equal(noteName({ s: 6, a: 0 }), 'H');
  assert.equal(noteName({ s: 2, a: -1 }), 'Es');
  assert.equal(pitchName({ s: 3, a: 1, o: 5 }), 'fis″');
  assert.equal(pitchName({ s: 0, a: 0, o: 4 }), 'c′');
  assert.deepEqual(keySteps(2), [3, 0]);
  assert.deepEqual(keySteps(-3), [6, 2, 5]);
  assert.equal(keyAlter(-1, 6), -1);
  assert.equal(keyAlter(3, 4), 1);
  assert.equal(keyName({ f: -2, mode: 'dur' }), 'B-Dur');
  assert.equal(keyName({ f: 1, mode: 'moll' }), 'e-Moll');
  assert.deepEqual(tonicOf({ f: 1, mode: 'moll' }), { s: 2, a: 0 });
  const a4 = { s: 5, a: 0, o: 4 };
  for (let df = -7; df <= 7; df++) { const st = nearestSemis(df); assert.equal(midi(transpose(a4, df, st)), 69 + st); }
  assert.deepEqual(respell({ s: 5, a: 1, o: 4 }, -12), { s: 6, a: -1, o: 4 });
  assert.deepEqual(respell({ s: 6, a: 1, o: 4 }, -12), { s: 0, a: 0, o: 5 });
});
