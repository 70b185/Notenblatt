import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Q, WHOLE, asValue, meterOf, fillRests, splitNote, tupletTree, valueTicks, swingTicks, beatLabel } from '../js/music/time.js';

const E = Q / 2, S = Q / 4;
const val = d => { const v = asValue(d); return v ? v.base + '.'.repeat(v.dots) : '?' + d; };
const rests = (time, a, b) => fillRests(meterOf(time).tree, a, b).map(([, d]) => val(d)).join(' ');
const notes = (time, a, b) => splitNote(meterOf(time), a, b).map(([, d]) => val(d)).join(' ');
const T = (num, den, groups) => ({ num, den, groups });

test('Notenwerte', () => {
  assert.deepEqual(asValue(Q), { base: 4, dots: 0 });
  assert.deepEqual(asValue(Q * 3), { base: 2, dots: 1 });
  assert.deepEqual(asValue(Q * 3.5), { base: 2, dots: 2 });
  assert.equal(asValue(Q * 2.5), null);
  assert.equal(valueTicks(8, 1), Q * 0.75);
});

test('Pausen in 4/4 lassen die Taktmitte frei', () => {
  assert.equal(rests(T(4, 4), Q, 4 * Q), '4 2');
  assert.equal(rests(T(4, 4), 0, 3 * Q), '2 4');
  assert.equal(rests(T(4, 4), E, 4 * Q), '8 4 2');
  assert.equal(rests(T(4, 4), Q + S, 2 * Q), '16 8');
  assert.equal(rests(T(4, 4), Q, 3 * Q), '4 4');
});

test('Pausen in 3/4: keine halbe Pause', () => {
  assert.equal(rests(T(3, 4), Q, 3 * Q), '4 4');
  assert.equal(rests(T(3, 4), 0, 2 * Q), '4 4');
});

test('Pausen in 6/8 und 12/8 folgen den Dreiergruppen', () => {
  assert.equal(rests(T(6, 8), 3 * E, 6 * E), '4.');
  assert.equal(rests(T(6, 8), E, 6 * E), '8 8 4.');
  assert.equal(rests(T(6, 8), 0, 2 * E), '4');
  assert.equal(rests(T(12, 8), 0, 6 * E), '2.');
  assert.equal(rests(T(6, 8), 2 * E, 6 * E), '8 4.');
});

test('Pausen in ungeraden Takten', () => {
  assert.equal(rests(T(5, 4), Q, 5 * Q), '4 4 2');
  assert.equal(rests(T(7, 8), 0, 4 * E), '4 4');
  assert.equal(rests(T(7, 8, [3, 2, 2]), 0, 3 * E), '4.');
  assert.equal(rests(T(5, 8), 3 * E, 5 * E), '4');
});

test('Pausen füllen jede Lücke in jeder Taktart lückenlos', () => {
  for (const num of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15]) for (const den of [2, 4, 8, 16]) {
    const m = meterOf(T(num, den)), step = m.unit / 4;
    for (let a = 0; a < m.len; a += step) for (let b = a + step; b <= m.len; b += step) {
      if (a === 0 && b === m.len) continue;
      let t = a;
      for (const [s, d] of fillRests(m.tree, a, b)) { assert.equal(s, t); assert.ok(asValue(d, 1), `${num}/${den} ${a}-${b}: ${d}`); t += d; }
      assert.equal(t, b, `${num}/${den} ${a}–${b}`);
    }
  }
});

test('Noten: ganze Werte bleiben ganz, krumme werden übergebunden', () => {
  assert.equal(notes(T(4, 4), Q, 4 * Q), '2.');
  assert.equal(notes(T(4, 4), 0, 2.5 * Q), '2 8');
  assert.equal(notes(T(4, 4), 1.5 * Q, 4 * Q), '8 2');
  assert.equal(notes(T(6, 8), 0, 4 * E), '4. 8');
  assert.equal(notes(T(6, 8), 2 * E, 4 * E), '8 8');
  assert.equal(notes(T(6, 8), 0, 6 * E), '2.');
});

test('Noten jeder Länge gehen in jeder Taktart auf', () => {
  for (const num of [2, 3, 4, 5, 6, 7, 9, 12]) for (const den of [4, 8]) {
    const m = meterOf(T(num, den)), step = Q / 4;
    for (let a = 0; a < m.len; a += step) for (let b = a + step; b <= m.len; b += step) {
      const parts = splitNote(m, a, b);
      assert.equal(parts.reduce((x, p) => x + p[1], 0), b - a);
      for (const [, d] of parts) assert.ok(asValue(d, 1), `${num}/${den} ${a}-${b}`);
    }
  }
});

test('Triolen in notierten Werten', () => {
  const tree = tupletTree(3, E);
  assert.equal(fillRests(tree, 0, 2 * E).map(([, d]) => val(d)).join(' '), '4');
  assert.equal(fillRests(tree, E, 3 * E).map(([, d]) => val(d)).join(' '), '8 8');
});

test('Swing verschiebt nur die zweite Hälfte', () => {
  assert.equal(swingTicks(0, 66, 8), 0);
  assert.equal(Math.round(swingTicks(E, 75, 8)), Q * 0.75);
  assert.equal(swingTicks(Q, 66, 8), Q);
  assert.equal(swingTicks(E, 50, 8), E);
});

test('Zählzeiten', () => {
  const m = meterOf(T(4, 4));
  assert.equal(beatLabel(m, 0), '1');
  assert.equal(beatLabel(m, 2.5 * Q), '3+');
  assert.equal(beatLabel(meterOf(T(6, 8)), 3 * E), '2');
  assert.equal(WHOLE, 4 * Q);
});
