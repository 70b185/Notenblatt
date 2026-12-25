import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Q, asValue, meterOf } from '../js/music/time.js';
import * as S from '../js/model/score.js';
import { notate } from '../js/engrave/notate.js';

const P = (n, a = 0) => { const [l, o] = [n[0], +n.at(-1)]; return { s: 'CDEFGAB'.indexOf(l), a: n.includes('#') ? 1 : n.includes('b') ? -1 : a, o }; };
const V = (base, dots = 0) => ({ base, dots });
const put = (sc, t, v, ...p) => S.place(sc, 0, { t }, v, p.map(x => P(x)));
/** Kurzschrift der Takte: "4 r2 8" */
export const text = sc => {
  const ms = S.measuresOf(sc);
  return notate(sc, ms)[0].map(b => b.items.map(i => (i.kind === 'rest' ? 'r' : '') + (i.full ? 'T' : i.base + '.'.repeat(i.dots)) + (i.group ? 't' : '') + (i.heads.some(h => h.tieOut) ? '~' : '')).join(' ')).join(' | ');
};
const sums = sc => { const ms = S.measuresOf(sc); return notate(sc, ms).every(st => st.every((b, i) => b.items.reduce((x, it) => x + it.d, 0) === ms[i].len)); };

test('Leeres Blatt: vier Takte mit ganzen Pausen', () => {
  assert.equal(text(S.newScore()), 'rT | rT | rT | rT');
});

test('Noten nacheinander setzen: Pausen füllen den Rest', () => {
  const sc = S.newScore();
  put(sc, 0, V(4), 'C4');
  assert.equal(text(sc), '4 r4 r2 | rT | rT | rT');
  put(sc, Q, V(8), 'D4');
  assert.equal(text(sc), '4 8 r8 r2 | rT | rT | rT');
  put(sc, 1.5 * Q, V(4), 'E4');
  assert.equal(text(sc), '4 8 4 r8 r4 | rT | rT | rT');
});

test('Über den Taktstrich: wird geteilt und übergebunden, neue Takte entstehen', () => {
  const sc = S.newScore({ bars: 1 });
  put(sc, 3 * Q, V(2), 'G4');
  assert.equal(text(sc), 'r2 r4 4~ | 4 r4 r2');
  put(sc, 7 * Q, V(1), 'G4');
  assert.equal(S.measuresOf(sc).length, 3);
  assert.equal(text(sc), 'r2 r4 4~ | 4 r4 r4 4~ | 2. r4');
});

test('Überschreiben kürzt, Einschieben schiebt', () => {
  const sc = S.newScore();
  for (let i = 0; i < 4; i++) put(sc, i * Q, V(4), 'C4');
  const b = structuredClone(sc);
  put(sc, Q, V(2), 'D4');
  assert.equal(text(sc).split(' | ')[0], '4 2 4');
  S.place(b, 0, { t: Q }, V(4), [P('D4')], { insert: true });
  assert.equal(text(b).split(' | ').slice(0, 2).join(' | '), '4 4 4 4 | 4 r4 r2');
});

test('Einschieben nutzt zuerst vorhandene Pausen', () => {
  const sc = S.newScore();
  put(sc, 0, V(4), 'C4'); put(sc, 2 * Q, V(4), 'E4');
  S.place(sc, 0, { t: Q }, V(4), [P('D4')], { insert: true });
  assert.deepEqual(sc.staves[0].events.map(e => e.t / Q), [0, 1, 2]);
  S.place(sc, 0, { t: Q }, V(2), [P('F4')], { insert: true });
  assert.deepEqual(sc.staves[0].events.map(e => e.t / Q), [0, 1, 3, 4]);
});

test('Gesetzte Pausen bleiben, wie sie gesetzt wurden', () => {
  const sc = S.newScore();
  put(sc, 0, V(8));
  assert.equal(text(sc).split(' | ')[0], 'r8 r8 r4 r2');
  put(sc, 0.5 * Q, V(4), 'C4');
  assert.equal(text(sc).split(' | ')[0], 'r8 4 r8 r2');
});

test('Triolen: Gruppe entsteht, füllt sich, verschwindet', () => {
  const sc = S.newScore();
  const g = { t: 0, d: Q, n: 3, m: 2 };
  const a = S.place(sc, 0, { t: 0, group: g }, V(8), [P('C4')]);
  assert.equal(text(sc).split(' | ')[0], '8t r8t r8t r4 r2');
  S.place(sc, 0, { t: Q / 3 }, V(8), [P('D4')]);
  S.place(sc, 0, { t: (2 * Q) / 3 }, V(8), [P('E4')]);
  assert.equal(text(sc).split(' | ')[0], '8t 8t 8t r4 r2');
  assert.ok(sums(sc));
  S.place(sc, 0, { t: Q / 3 }, V(2), [P('F4')]); // zu lang: endet mit der Gruppe
  assert.equal(text(sc).split(' | ')[0], '8t 4t r4 r2');
  for (const e of sc.staves[0].events.slice()) S.removeEvent(sc, e.id);
  assert.equal(sc.staves[0].tuplets.length, 0);
  assert.equal(text(sc).split(' | ')[0], 'rT');
  assert.ok(a);
});

test('Triole über dem Taktstrich bleibt lesbar', () => {
  const sc = S.newScore({ time: { num: 2, den: 4 } });
  S.place(sc, 0, { t: Q, group: { t: Q, d: 2 * Q, n: 3, m: 2 } }, V(4), [P('C4')]);
  S.place(sc, 0, { t: Q + (2 * Q) / 3 }, V(4), [P('D4')]);
  S.place(sc, 0, { t: Q + (4 * Q) / 3 }, V(4), [P('E4')]);
  assert.equal(text(sc).split(' | ').slice(0, 2).join(' | '), 'r4 4t 8t~ | 8t 4t r4');
  assert.ok(sums(sc));
});

test('Akkorde: Ton dazu, doppelter Ton wird abgewiesen', () => {
  const sc = S.newScore();
  const e = put(sc, 0, V(4), 'C4');
  assert.ok(S.addPitch(sc, e.id, P('E4')));
  assert.ok(S.addPitch(sc, e.id, P('G4')));
  assert.equal(S.addPitch(sc, e.id, P('E4')), null);
  S.addPitch(sc, e.id, P('Eb4'));
  assert.deepEqual(S.findEvent(sc, e.id).ev.p.map(p => p.a), [0, -1, 0]);
  S.removePitch(sc, e.id, 0); S.removePitch(sc, e.id, 0); S.removePitch(sc, e.id, 0);
  assert.equal(sc.staves[0].events.length, 0);
});

test('Vorzeichen gelten bis zum Taktende', () => {
  const sc = S.newScore({ key: { f: 1, mode: 'dur' } });
  put(sc, 0, V(4), 'F#4'); put(sc, Q, V(4), 'F4'); put(sc, 2 * Q, V(4), 'F4'); put(sc, 3 * Q, V(4), 'F#4'); put(sc, 4 * Q, V(4), 'F#4');
  const heads = notate(sc, S.measuresOf(sc))[0].flatMap(b => b.items).filter(i => i.kind === 'note').map(i => i.heads[0].acc ?? '-');
  assert.deepEqual(heads, ['-', 0, '-', 1, '-']);
  const ms = S.measuresOf(sc);
  assert.equal(S.alterAt(sc, sc.staves[0], ms, 2 * Q, 3, 4), 0);
  assert.equal(S.alterAt(sc, sc.staves[0], ms, 5 * Q, 3, 4), 1);
});

test('Warnvorzeichen im Folgetakt', () => {
  const sc = S.newScore();
  put(sc, 0, V(4), 'F#4'); put(sc, 4 * Q, V(4), 'F4');
  const h = notate(sc, S.measuresOf(sc))[0][1].items[0].heads[0];
  assert.equal(h.acc, 0); assert.equal(h.caution, true);
});

test('Haltebogen nur zum selben Ton', () => {
  const sc = S.newScore();
  const a = put(sc, 0, V(4), 'C4');
  assert.equal(S.toggleTie(sc, a.id), false);
  const b = put(sc, Q, V(4), 'C4');
  assert.equal(S.toggleTie(sc, a.id), true);
  S.movePitch(sc, a.id, 0, 1);
  assert.equal(S.findEvent(sc, b.id).ev.p[0].s, 1, 'übergebundene Note wandert mit');
});

test('Töne verschieben: Stufe, Halbton, Oktave', () => {
  const sc = S.newScore({ key: { f: -1, mode: 'dur' } });
  const e = put(sc, 0, V(4), 'A4');
  S.movePitch(sc, e.id, 0, 1);
  assert.deepEqual(S.findEvent(sc, e.id).ev.p[0], { s: 6, a: -1, o: 4 });
  S.movePitch(sc, e.id, 0, 1, 'halbton');
  assert.deepEqual(S.findEvent(sc, e.id).ev.p[0], { s: 6, a: 0, o: 4 });
  S.movePitch(sc, e.id, 0, -1, 'oktave');
  assert.equal(S.findEvent(sc, e.id).ev.p[0].o, 3);
});

test('Mehrere Noten verschieben: Übergebundene rücken nur ein Mal', () => {
  const sc = S.newScore(), a = put(sc, 0, V(4), 'G4').id, b = put(sc, Q, V(4), 'G4').id, c = put(sc, 2 * Q, V(4), 'C5').id, done = new Set();
  S.toggleTie(sc, a, null);
  for (const id of [a, b, c]) assert.ok(S.movePitch(sc, id, null, 1, 'oktave', done));
  assert.deepEqual(sc.staves[0].events.map(e => e.p[0].o), [5, 5, 6]);
  assert.equal(sc.staves[0].events[0].p[0].tie, true);
});

test('Vorzeichen: Schwarze Tasten werden umgeschrieben, alles andere ändert sich auf seiner Zeile', () => {
  const show = p => 'CDEFGAB'[p.s] + ({ '-1': 'b', 0: '', 1: '#' })[p.a] + p.o;
  const to = (a, ...names) => { const ps = names.map(x => P(x)), now = new Map(S.withAlter([{ all: ps, pick: ps }], a)); return ps.map(p => show(now.get(p) || p)).join(' '); };
  assert.deepEqual([to(1, 'F4'), to(-1, 'F4'), to(0, 'F#4'), to(1, 'F#4')], ['F#4', 'Fb4', 'F4', 'F#4']);
  assert.deepEqual([to(-1, 'G#4'), to(1, 'Ab4'), to(-1, 'A#4'), to(1, 'Db5')], ['Ab4', 'G#4', 'Bb4', 'C#5']); // gleicher Klang
  assert.deepEqual([to(-1, 'B#4'), to(-1, 'E#4'), to(1, 'Cb5')], ['Bb4', 'Eb4', 'C#5']); // klingen als weiße Taste: nichts umzuschreiben
  assert.equal(to(1, 'C4', 'E4', 'G4', 'Bb4'), 'C4 E4 G4 A#4'); // im Akkord nur die schwarze Taste
  assert.equal(to(1, 'C4', 'E4', 'G4'), 'C#4 E#4 G#4');
  assert.equal(to(-1, 'F#4', 'G4'), 'F#4 G4'); // auf der G-Zeile sitzt schon ein Ton
  assert.equal(to(-1, 'F#4', 'G#4', 'A#4'), 'Gb4 Ab4 Bb4'); assert.equal(to(1, 'Gb4', 'Ab4', 'Bb4'), 'F#4 G#4 A#4');
  const sc = S.newScore(), a = put(sc, 0, V(4), 'G#4').id, b = put(sc, Q, V(4), 'G#4').id, c = put(sc, 2 * Q, V(4), 'C5').id;
  S.toggleTie(sc, a, null);
  S.setAlter(sc, [b, c], null, -1);
  assert.deepEqual(sc.staves[0].events.map(e => show(e.p[0]) + (e.p[0].tie ? '~' : '')), ['Ab4~', 'Ab4', 'C5']);
});

test('Taktart ändern: Noten fließen neu, Akkorde ohne Melodie behalten ihren Takt', () => {
  const sc = S.newScore();
  for (let i = 0; i < 8; i++) put(sc, i * Q, V(4), 'C4');
  S.setTime(sc, 0, { num: 3, den: 4 });
  assert.equal(text(sc), '4 4 4 | 4 4 4 | 4 4 r4 | rT');
  const p = S.newScore();
  ['C', 'F', 'G', 'C'].forEach((c, i) => S.setChord(p, i * 4 * Q, c));
  S.setTime(p, 0, { num: 3, den: 4 });
  assert.deepEqual(p.chords.map(c => c.t / Q), [0, 3, 6, 9]);
  S.setTime(p, 0, { num: 6, den: 8 });
  assert.deepEqual(p.chords.map(c => c.t / Q), [0, 3, 6, 9]);
  S.setTime(p, 0, { num: 4, den: 4 });
  assert.deepEqual(p.chords.map(c => c.t / Q), [0, 4, 8, 12]);
});

test('Auftakt lässt die übrigen Takte stehen', () => {
  const sc = S.newScore({ bars: 2 });
  put(sc, 0, V(2), 'C4'); put(sc, 4 * Q, V(1), 'D4');
  S.setMark(sc, 1, { double: true });
  S.setPickup(sc, Q);
  assert.equal(text(sc), 'r4 | 2 r2 | 1');
  assert.equal(S.measuresOf(sc)[1].num, 1);
  assert.ok(sc.marks[2].double);
  put(sc, 0, V(4), 'G4');
  S.setPickup(sc, 0);
  assert.equal(text(sc), 'r2 r4 4 | 2 r2 | 1');
  const x = S.newScore({ bars: 2 });
  put(x, 0, V(1), 'C4');
  S.setPickup(x, Q); S.setPickup(x, 2 * Q); S.setPickup(x, 0);
  assert.equal(text(x), '1 | rT');
});

test('Takte einfügen, löschen, verdoppeln', () => {
  const sc = S.newScore({ bars: 3 });
  [0, 1, 2].forEach(i => { put(sc, i * 4 * Q, V(1), 'CDE'[i] + '4'); S.setChord(sc, i * 4 * Q, 'CDE'[i]); });
  S.setMark(sc, 2, { start: true });
  S.insertBars(sc, 1);
  assert.equal(text(sc), '1 | rT | 1 | 1');
  assert.deepEqual(sc.chords.map(c => c.t / Q), [0, 8, 12]);
  assert.ok(sc.marks[3].start);
  S.deleteBars(sc, 1);
  assert.equal(text(sc), '1 | 1 | 1');
  assert.ok(sc.marks[2].start);
  S.duplicateBars(sc, 0, 2);
  assert.equal(text(sc), '1 | 1 | 1 | 1 | 1');
  assert.deepEqual(sc.chords.map(c => c.c), ['C', 'D', 'C', 'D', 'E']);
  assert.ok(sc.marks[4].start);
  S.deleteBars(sc, 0, 4);
  assert.equal(text(sc), '1');
});

test('Transponieren verschiebt Noten, Akkorde und Tonart gemeinsam', () => {
  const sc = S.newScore();
  put(sc, 0, V(4), 'C4', 'E4'); S.setChord(sc, 0, 'C');
  S.transposeTo(sc, 2);
  assert.deepEqual(sc.staves[0].events[0].p, [{ s: 1, a: 0, o: 4 }, { s: 3, a: 1, o: 4 }]);
  assert.equal(sc.chords[0].c, 'D');
  S.transposeTo(sc, 0);
  assert.deepEqual(sc.staves[0].events[0].p, [{ s: 0, a: 0, o: 4 }, { s: 2, a: 0, o: 4 }]);
  S.transposeTo(sc, -3);
  assert.equal(sc.chords[0].c, 'Eb');
  assert.deepEqual(sc.staves[0].events[0].p[0], { s: 2, a: -1, o: 4 });
});

const order = (n, marks) => { const sc = S.newScore({ bars: n, marks }); return S.playOrder(S.measuresOf(sc)).map(i => i + 1).join(' '); };
test('Form: Wiederholungen, Klammern, Sprünge', () => {
  assert.equal(order(4, { 1: { start: true }, 2: { end: 2 } }), '1 2 3 2 3 4');
  assert.equal(order(4, { 3: { end: 2 } }), '1 2 3 4 1 2 3 4');
  assert.equal(order(4, { 1: { end: 2 }, 3: { end: 2 } }), '1 2 1 2 3 4 3 4');
  assert.equal(order(2, { 1: { end: 3 } }), '1 2 1 2 1 2');
  assert.equal(order(5, { 0: { start: true }, 2: { volta: [1], end: 2 }, 3: { volta: [2] } }), '1 2 3 1 2 4 5');
  assert.equal(order(4, { 1: { fine: true }, 3: { jump: 'dcfine' } }), '1 2 3 4 1 2');
  assert.equal(order(5, { 1: { segno: true }, 2: { tocoda: true }, 3: { jump: 'dscoda' }, 4: { coda: true } }), '1 2 3 4 2 3 5');
  assert.equal(order(3, { 2: { jump: 'dc' } }), '1 2 3 1 2 3');
  assert.equal(order(4, { 0: { start: true }, 1: { volta: [1], end: 2 }, 2: { volta: [2], fine: true }, 3: { jump: 'dcfine' } }), '1 2 1 3 4 1 3');
  assert.equal(order(6, { 0: { start: true }, 2: { volta: [1, 2], end: 3 }, 3: { volta: [3] }, 5: { end: 2 } }), '1 2 3 1 2 3 1 2 4 5 6 5 6');
});

test('Zufallsprobe: Nach beliebigen Eingaben ist jeder Takt genau voll', () => {
  let seed = 7;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const pick = a => a[rnd(a.length)];
  for (let run = 0; run < 60; run++) {
    const sc = S.newScore({ time: pick([{ num: 4, den: 4 }, { num: 3, den: 4 }, { num: 6, den: 8 }, { num: 5, den: 4 }, { num: 7, den: 8 }, { num: 2, den: 2 }]), bars: 1 + rnd(4) });
    if (rnd(2)) sc.staves.push(S.newStaff(sc, 'cello'));
    for (let k = 0; k < 45; k++) {
      const si = rnd(sc.staves.length), st = sc.staves[si], ev = pick(st.events.length ? st.events : [null]);
      const v = V(pick([1, 2, 4, 4, 8, 8, 16, 32]), pick([0, 0, 0, 1]));
      const op = rnd(17), ms = S.measuresOf(sc), t = rnd(40) * (Q / 4), insert = !!rnd(2);
      const pit = { s: rnd(7), a: rnd(3) - 1, o: 3 + rnd(3) };
      if (op < 7) S.place(sc, si, { t: ev && rnd(2) ? ev.t + ev.d : t }, v, rnd(6) ? [pit] : [], { insert });
      else if (op === 7) { const b = pick([4, 8, 16]), d = 2 * (4 * Q) / b; const gt = Math.floor(t / d) * d; if (!st.tuplets.some(r => r.t < gt + d && r.t + r.d > gt)) S.place(sc, si, { t: gt + rnd(3) * (d / 3), group: { t: gt, d, n: 3, m: 2 } }, V(b), [pit], { insert }); }
      else if (op === 8 && ev) S.removeEvent(sc, ev.id, { close: insert });
      else if (op === 9 && ev) S.setValue(sc, ev.id, v, { insert });
      else if (op === 10 && ev?.p.length) S.addPitch(sc, ev.id, pit);
      else if (op === 11 && ev?.p.length) S.movePitch(sc, ev.id, null, rnd(5) - 2, pick(['stufe', 'halbton', 'oktave']));
      else if (op === 12) S.insertBars(sc, rnd(ms.length + 1), 1 + rnd(2));
      else if (op === 13 && ms.length > 2) S.deleteBars(sc, rnd(ms.length), 1 + rnd(2));
      else if (op === 14) S.setTime(sc, rnd(2) ? 0 : rnd(ms.length), pick([{ num: 4, den: 4 }, { num: 3, den: 4 }, { num: 6, den: 8 }, { num: 5, den: 8 }]));
      else if (op === 15) S.setPickup(sc, pick([0, Q, Q / 2, 2 * Q]));
      else if (op === 16) { const i = rnd(ms.length); S.duplicateBars(sc, i, 1); }
      if (contentTooLong(sc)) break;
      const now = S.measuresOf(sc), n = notate(sc, now);
      n.forEach((staff, x) => {
        staff.forEach((b, i) => {
          assert.equal(b.items.reduce((s, it) => s + it.d, 0), now[i].len, `Lauf ${run}, Schritt ${k}, op ${op}, Takt ${i + 1}`);
          for (const it of b.items) assert.ok(!it.odd, `Lauf ${run}, Schritt ${k}, op ${op}: nicht notierbare Dauer ${it.d} in Takt ${i + 1}`);
        });
        const e = sc.staves[x].events;
        for (let i = 0; i < e.length; i++) { assert.ok(e[i].t >= 0 && e[i].d > 0); if (i) assert.ok(e[i - 1].t + e[i - 1].d <= e[i].t, `Überlappung nach op ${op}`); }
      });
    }
  }
});
const contentTooLong = sc => S.measuresOf(sc).length > 150;
test('Taktlängen', () => { assert.equal(meterOf({ num: 7, den: 8 }).len, 3.5 * Q); assert.ok(asValue(Q)); });
