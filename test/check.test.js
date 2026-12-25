import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Q } from '../js/music/time.js';
import * as S from '../js/model/score.js';
import { check } from '../js/model/check.js';
import { ablauf } from '../js/audio/ablauf.js';
import { CAROLS, EXAMPLES } from '../js/model/beispiele.js';
import { write, writeChords } from '../js/model/kurzschrift.js';

const texts = (sc, o) => check(sc, o).map(m => m.text).join('\n');
const make = (over, ...lines) => { const s = S.newScore({ title: 'x', bars: 1, ...over }); lines.forEach((l, i) => { if (i) s.staves.push(S.newStaff(s)); write(s, i, l); }); return s; };
const fixAll = sc => { for (let k = 0; k < 30; k++) { const m = check(sc).find(x => x.fix); if (!m) return; m.fix.run(sc); } };

test('Beispielstücke sind ohne Beanstandung', () => {
  for (const e of EXAMPLES) assert.equal(texts(e.make()), '', e.name);
});
test('Tonumfang mit Reparatur', () => {
  const s = make({}, '4 C4 C4 C4 C7');
  s.staves[0].inst = 'sopran';
  const m = check(s).find(x => /Tonumfang/.test(x.text));
  assert.match(m.text, /c⁗ liegt über dem Tonumfang von Gesang Sopran \(c′ bis c‴\)/);
  m.fix.run(s);
  assert.equal(S.findEvent(s, m.ev).ev.p[0].o, 6);
  assert.doesNotMatch(texts(s), /Tonumfang/);
});
test('Haltebogen ins Leere', () => {
  const s = make({}, '4 C4~ D4 E4 F4');
  assert.match(texts(s), /Haltebogen am c′ führt ins Leere/);
  fixAll(s);
  assert.equal(texts(s), '');
});
test('Falsche Schreibweise und unpassende Tonart', () => {
  const s = make({ key: { f: -1, mode: 'dur' } }, '4 F4 A#4 C5 F5');
  const m = check(s).find(x => /ungewöhnlich/.test(x.text));
  assert.match(m.text, /Ais ist in F-Dur ungewöhnlich, üblich wäre B/);
  m.fix.run(s);
  assert.equal(texts(s), '');
  const d = make({}, '8 D4 E4 F#4 G4 A4 B4 C#5 D5 | F#4 G4 A4 B4 C#5 D5 E5 F#5');
  const k = check(d).find(x => /passen besser/.test(x.text));
  assert.match(k.text, /D-Dur oder h-Moll \(2 ♯\)/);
  k.fix.run(d);
  assert.equal(d.key.f, 2);
  assert.equal(texts(d), '');
});
test('Akkorde: unverständlich, fremder Griff, Reibung', () => {
  const s = make({}, '1 F5');
  S.setChord(s, 0, 'C');
  assert.match(texts(s), /f″ reibt sich mit C, es liegt einen Halbton über E/);
  S.setChord(s, 0, 'Cxy');
  assert.match(texts(s), /kenne ich nicht/);
  S.setChord(s, 0, 'F', [0, 0, 0, 0, 0, 0]);
  const m = check(s).find(x => /eigene Griff/.test(x.text));
  m.fix.run(s);
  assert.equal(texts(s), '');
});
test('Mehrklänge je Instrument', () => {
  const s = make({}, '1 C4+E4+G4');
  s.staves[0].inst = 'floete';
  assert.match(texts(s), /Flöte kann nur einen Ton zugleich, hier stehen 3/);
  s.staves[0].inst = 'gitarre';
  assert.equal(texts(s), '');
});
test('Form: fehlende Gegenstücke', () => {
  const m = marks => texts(make({ bars: 4, marks }, '1 C4 | C4 | C4 | C4'));
  assert.match(m({ 1: { start: true } }), /nirgends geschlossen/);
  assert.match(m({ 3: { jump: 'dsfine' } }), /kein|keines/);
  assert.match(m({ 3: { jump: 'dccoda' } }), /„al Coda“ braucht/);
  assert.match(m({ 1: { volta: [1] }, 2: { volta: [2] } }), /Klammer 1 braucht am Ende/);
  assert.match(m({ 2: { volta: [2] } }), /Klammer 2 ohne Klammer 1/);
  assert.equal(m({ 1: { volta: [1], end: 2 }, 2: { volta: [2] } }), '');
  const s = make({ bars: 4, marks: { 1: { volta: [1] } } }, '1 C4 | C4 | C4 | C4');
  fixAll(s);
  assert.equal(texts(s), '');
});
test('Leere Takte am Ende, Auftakt und Schlusstakt', () => {
  assert.equal(texts(make({ bars: 4 }, '1 C4')), '', 'ein begonnenes Blatt ist kein Fehler');
  const s = make({ bars: 6 }, '1 C4');
  assert.match(texts(s), /5 leere Takte/);
  fixAll(s);
  assert.equal(S.measuresOf(s).length, 1);
  const a = S.newScore({ title: 'x', bars: 1 });
  S.setPickup(a, Q); write(a, 0, '4 G4 | 2. C5');
  assert.match(texts(a), /Auftakt und letzter Takt/);
  fixAll(a);
  assert.equal(S.measuresOf(a)[1].len, 3 * Q);
  assert.equal(texts(a), '');
});
test('Kein Titel, zu schnelle Noten, volle Zeile', () => {
  const s = make({ title: '', tempo: { bpm: 220, base: 4, dots: 0 } }, '64 C4 D4 E4 F4 G4 A4 B4 C5 2 C5 | 1 C5 C5 C5');
  assert.match(texts(s), /noch keinen Titel/);
  assert.match(texts(s), /Millisekunden/);
  assert.match(texts(s, { crowded: [0] }), /zu voll/);
});

// ---------------------------------------------------------------- Ablauf
const seq = (s, o) => ablauf(s, { akkorde: false, ...o }).notes.map(n => n.midi + '@' + Math.round(n.at * 1000) / 1000);
test('Ablauf: Zeiten, Haltebögen, Wiederholung', () => {
  const s = make({ tempo: { bpm: 60, base: 4, dots: 0 } }, '4 C4 D4 2 E4~ | 4 E4 r 2 G4');
  assert.deepEqual(seq(s), ['60@0', '62@1', '64@2', '67@6']);
  assert.ok(Math.abs(ablauf(s, { akkorde: false }).notes[2].dur - 3 * 0.96) < 1e-9);
  S.setMark(s, 1, { end: 2 });
  assert.equal(seq(s).length, 8);
  assert.equal(ablauf(s).total, 16);
  assert.deepEqual(seq(s, { from: 1, to: 1 }).slice(0, 2), ['64@0', '67@2']);
});
test('Ablauf: Swing auf Achtel, Triolen bleiben', () => {
  const s = make({ tempo: { bpm: 60, base: 4, dots: 0 }, swing: { amount: 75, unit: 8 } }, '8 C4 D4 E4 F4 2 G4');
  assert.deepEqual(seq(s), ['60@0', '62@0.75', '64@1', '65@1.75', '67@2']);
  s.swing = { amount: 50, unit: 8 };
  assert.deepEqual(seq(s), ['60@0', '62@0.5', '64@1', '65@1.5', '67@2']);
});
test('Ablauf: punktierte Viertel als Schlag, Fermate, Vorzähler', () => {
  const s = make({ time: { num: 6, den: 8 }, tempo: { bpm: 60, base: 4, dots: 1 } }, '4. C4 D4');
  assert.deepEqual(seq(s), ['60@0', '62@1']);
  assert.deepEqual(seq(s, { vorzaehler: true }).slice(-2), ['60@2', '62@3']);
  S.toggleArt(s, s.staves[0].events[0].id, 'fermate');
  assert.ok(ablauf(s, { akkorde: false }).notes[1].at > 1.5);
});
test('Ablauf: Begleitung klingt nach dem Akkord', () => {
  const s = S.newScore({ bars: 2 });
  writeChords(s, 'Am | F G');
  for (const begleitung of ['halten', 'schlagen', 'zupfen']) for (const klang of ['guitar', 'piano']) {
    const a = ablauf(s, { begleitung, klang });
    assert.ok(a.notes.length > 6);
    for (const n of a.notes) {
      const want = n.at < 2.4 - 1e-6 ? [9, 0, 4] : n.at < 3.6 - 1e-6 ? [5, 9, 0] : [7, 11, 2];
      assert.ok(want.includes(n.midi % 12), `${begleitung} ${klang} ${n.midi}@${n.at}`);
    }
  }
  assert.equal(ablauf(s, { akkorde: false }).notes.length, 0);
});
test('Rhythmuszeile gibt der Begleitung das Schlagmuster', () => {
  const s = S.newScore({ title: 'x', bars: 1, tempo: { bpm: 60, base: 4, dots: 0 } });
  s.staves.push(S.newStaff(s, 'rhythmus'));
  write(s, 1, '4 B4 8 B4 B4 4 r 8 r B4');
  assert.deepEqual([...new Set(ablauf(s).notes.map(n => n.sound))], ['wood'], 'ohne Akkorde klopft sie');
  S.setChord(s, 0, 'Am');
  const a = ablauf(s, { klang: 'piano' }).notes;
  assert.deepEqual([...new Set(a.map(n => Math.round(n.at * 1e6) / 1e6))], [0, 1, 1.5, 3.5]);
  assert.ok(a.every(n => [9, 0, 4].includes(n.midi % 12)));
  assert.equal(texts(s), '', 'keine Meldungen über Tonhöhen');
  write(s, 0, '4 C5 D5 2 E5');
  assert.ok(ablauf(s, { klopfen: true, akkorde: false }).notes.every(n => n.sound === 'wood'));
});
