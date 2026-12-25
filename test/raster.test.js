import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/model/score.js';
import { groupFor, measuresTo, nextStop, resize, stops } from '../js/model/raster.js';
import { pitchOf, write } from '../js/model/beispiele.js';
import { pitchNameDE, midi } from '../js/music/pitch.js';
import { Q, WHOLE } from '../js/music/time.js';

const E = Q / 2, X = Q / 4, eighth = { raster: 8, trip: false, base: 4 };
const list = s => s.staves[0].events.map(e => `${e.p.map(pitchNameDE).join('+') || 'r'}@${e.t / Q}:${e.d / Q}`).join(' ');

test('Positionen: Raster, dazu Anfang und Ende vorhandener Noten', () => {
  const s = S.newScore({ bars: 2 }); write(s, 0, '16 C5 8. D5 4 E5');
  const m = S.measuresOf(s)[0];
  assert.deepEqual(stops(s.staves[0], m, eighth).map(t => t / Q), [0, 0.25, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
  assert.deepEqual(stops(s.staves[0], m, { ...eighth, raster: 4 }).map(t => t / Q), [0, 0.25, 1, 2, 3]);
});
test('Positionen: Auftakt zählt vom gedachten Taktanfang, Triolen behalten ihre Teile', () => {
  const s = S.newScore({ bars: 2, pickup: X * 3 }), ms = S.measuresOf(s);
  assert.deepEqual(stops(s.staves[0], ms[0], eighth).map(t => t / Q), [0, 0.25]); // 4+e, dann 4+ … in Rastern ab Taktanfang
  const u = S.newScore({ bars: 1 });
  S.place(u, 0, { t: Q, group: { t: Q, d: Q, n: 3, m: 2 } }, { base: 8, dots: 0 }, [pitchOf('C5')]);
  assert.deepEqual(stops(u.staves[0], S.measuresOf(u)[0], eighth).map(t => Math.round((t / Q) * 1000) / 1000), [0, 0.5, 1, 1.333, 1.667, 2, 2.5, 3, 3.5]);
});
test('Weiter und zurück geht über Taktgrenzen, hinter dem Ende kommen Takte dazu', () => {
  const s = S.newScore({ bars: 1 });
  assert.equal(nextStop(s, 0, 0, -1, eighth), 0);
  assert.equal(nextStop(s, 0, 7 * E, 1, eighth), WHOLE);
  assert.equal(nextStop(s, 0, WHOLE, -1, eighth), 7 * E);
  assert.equal(nextStop(s, 0, 5 * WHOLE, 1, eighth), 5 * WHOLE + E);
  assert.equal(nextStop(s, 0, 3 * E, 1, eighth, true), WHOLE);
  assert.equal(nextStop(s, 0, 3 * E, -1, eighth, true), 0);
  assert.equal(nextStop(s, 0, 2 * WHOLE, -1, eighth, true), WHOLE);
  assert.ok(measuresTo(s, 9 * WHOLE).at(-1).t > 9 * WHOLE);
});
test('Länge folgt dem Raster und halbiert darunter', () => {
  const s = S.newScore({ bars: 2 }); write(s, 0, '4 C5');
  const go = (dirs, grid = eighth, big = false) => dirs.map(d => { const e = s.staves[0].events[0]; e.d = resize(s, 0, e, d, grid, big); return e.d / Q; });
  assert.deepEqual(go([1, 1, 1, 1]), [1.5, 2, 2.5, 3]);
  assert.deepEqual(go([-1, -1, -1, -1, -1, -1, -1, -1]), [2.5, 2, 1.5, 1, 0.5, 0.25, 0.125, 0.0625]);
  assert.deepEqual(go([-1, 1, 1, 1, 1, 1]), [0.0625, 0.125, 0.25, 0.5, 1, 1.5]);
  assert.deepEqual(go([1, 1, 1], eighth, true), [2, 3, 4]);
  assert.deepEqual(go([1, 1, -1], eighth, true), [5, 6, 5], 'auch über den Taktstrich');
});
test('Länge in der Triole bleibt in der Triole', () => {
  const s = S.newScore({ bars: 1 });
  const e = S.place(s, 0, { t: 0, group: { t: 0, d: Q, n: 3, m: 2 } }, { base: 8, dots: 0 }, [pitchOf('C5')]);
  assert.equal(e.d, Q / 3);
  assert.equal(resize(s, 0, e, 1, eighth), (2 * Q) / 3);
  e.d = Q; assert.equal(resize(s, 0, e, 1, eighth), Q);
  assert.equal(resize(s, 0, e, -1, eighth), (2 * Q) / 3);
});
test('Triole beginnt am Schlag, wenn dort Platz ist, sonst an der Position selbst', () => {
  const s = S.newScore({ bars: 1 }), st = s.staves[0], m = S.measuresOf(s)[0], g = { trip: true, base: 8 };
  assert.deepEqual(groupFor(st, m, Q + Q / 3, g), { t: Q, d: Q, n: 3, m: 2 });
  assert.equal(groupFor(st, m, 0, { trip: false, base: 8 }), null);
  write(s, 0, '8 C5');
  assert.equal(groupFor(st, m, E, g).t, E);
  assert.equal(groupFor(st, m, 7 * E, g), null, 'passt nicht mehr in den Takt');
});
test('Kürzer machen bringt überdeckte Noten zurück', () => {
  const s = S.newScore({ bars: 2 }); write(s, 0, '4 C5 D5 E5 F5');
  const before = S.staffWithout(s.staves[0], null), at = { t: 0 };
  const id = S.place(s, 0, at, { base: 4, dots: 0 }, [pitchOf('G5')]).id;
  S.toggleArt(s, id, 'staccato');
  S.relength(s, id, before, at, 3 * Q);
  assert.equal(list(s), 'g″@0:3 f″@3:1');
  S.relength(s, id, before, at, Q);
  assert.equal(list(s), 'g″@0:1 d″@1:1 e″@2:1 f″@3:1');
  assert.deepEqual(S.findEvent(s, id).ev.art, ['staccato']);
  S.relength(s, id, before, at, 2 * Q, { insert: true });
  assert.equal(list(s), 'g″@0:2 c″@2:1 d″@3:1 e″@4:1 f″@5:1');
});
test('Schreibweise schwarzer Tasten richtet sich nach Tonart und Akkord', () => {
  const s = S.newScore({ bars: 1 }), n = m => pitchNameDE(S.spellAt(s, 0, m));
  assert.deepEqual([61, 63, 66, 68, 70].map(n), ['cis′', 'es′', 'fis′', 'gis′', 'b′']);
  s.key = { f: -3, mode: 'dur' }; assert.deepEqual([61, 63, 66, 68, 70].map(n), ['des′', 'es′', 'ges′', 'as′', 'b′']);
  s.key = { f: -3, mode: 'moll' }; assert.deepEqual([61, 63, 66, 68, 70].map(n), ['des′', 'es′', 'fis′', 'as′', 'b′']);
  s.key = { f: 0, mode: 'moll' }; assert.deepEqual([61, 63, 66, 68, 70].map(n), ['cis′', 'dis′', 'fis′', 'gis′', 'b′']);
  s.key = { f: 4, mode: 'dur' }; assert.deepEqual([61, 63, 66, 68, 70].map(n), ['cis′', 'dis′', 'fis′', 'gis′', 'ais′']);
  s.key = { f: 3, mode: 'dur' }; assert.deepEqual([60, 65, 67].map(n), ['c′', 'f′', 'g′'], 'weiße Tasten bleiben schlicht');
  s.key = { f: 3, mode: 'moll' }; assert.equal(n(65), 'eis′', 'Leitton in fis-Moll');
  s.key = { f: 6, mode: 'dur' }; assert.equal(n(65), 'eis′'); s.key = { f: -6, mode: 'dur' }; assert.equal(n(71), 'ces″');
  s.key = { f: 0, mode: 'dur' }; S.setChord(s, 0, 'Fm'); assert.equal(n(68), 'as′');
  S.setChord(s, 0, 'B7'); assert.equal(n(63), 'dis′');
  s.chords = []; for (const mode of ['dur', 'moll']) for (let f = -7; f <= 7; f++) { s.key = { f, mode }; for (let m = 40; m < 80; m++) { const p = S.spellAt(s, 0, m); assert.equal(midi(p), m); assert.ok(Math.abs(p.a) < 2); } }
  s.key = { f: 0, mode: 'dur' };
  const ps = [pitchOf('F#4'), pitchOf('A4')];
  assert.ok(S.respellAs(ps, -1)); assert.equal(pitchNameDE(ps[0]), 'ges′'); assert.equal(S.respellAs(ps, -1), false);
});
