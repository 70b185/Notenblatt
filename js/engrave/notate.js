// Vom Notenmodell zu Notenzeichen: teilt Noten an Taktstrichen, füllt Pausen auf,
// setzt Vorzeichen, Halsrichtungen und Balkengruppen. Noch ohne Positionen auf dem Papier.

import { asValue, fillRests, meterOf, splitNote, tupletTree, WHOLE } from '../music/time.js';
import { dia, keyAlter } from '../music/pitch.js';
import { CLEFS } from '../music/instruments.js';
import { nextEvent } from '../model/score.js';

/**
 * Ergebnis je System und Takt: { items, beams, groups }
 * item: { kind: 'note'|'rest', t, d, base, dots, full?, ev, first, last, heads, group, beam, up }
 * head: { s, a, o, dia, k, acc, caution, tieIn, tieOut }   k = Platz im Akkord des Ereignisses
 */
export function notate(score, measures) {
  return score.staves.map(staff => {
    const mid = CLEFS[staff.clef].topDia - 4;
    const next = new Map();
    staff.events.forEach((e, i) => next.set(e, nextEvent(staff, i)));
    let from = 0;
    const evs = staff.events;
    const bars = measures.map(m => {
      while (from < evs.length && evs[from].t + evs[from].d <= m.t) from++;
      const here = [];
      for (let i = from; i < evs.length && evs[i].t < m.t + m.len; i++) if (evs[i].t + evs[i].d > m.t) here.push(evs[i]);
      return bar(staff, m, here);
    });
    ties(bars, next);
    accidentals(bars, measures, score.page?.cautions !== false);
    bars.forEach((b, i) => { b.beams = beams(b.items, measures[i]); stems(b, mid); });
    return bars;
  });
}

function bar(staff, m, evs) {
  const a = m.t, b = m.t + m.len, meter = meterOf(m.time), items = [], groups = [];
  const regs = staff.tuplets.filter(r => r.t < b && r.t + r.d > a);
  const sounding = evs.some(e => e.p.length);
  const restSum = evs.reduce((s, e) => s + Math.min(b, e.t + e.d) - Math.max(a, e.t), 0);
  if (!sounding && !regs.length && m.len === m.full && (restSum === 0 || restSum === m.len)) {
    items.push({ kind: 'rest', full: true, t: a, d: m.len, base: 1, dots: 0, heads: [], ev: evs[0] || null, first: true, last: true });
    return { items, groups, beams: [] };
  }
  const rest = (t, d, value, group, ev = null) => items.push({ kind: 'rest', t, d, base: value?.base ?? 4, dots: value?.dots ?? 0, odd: !value, heads: [], group, ev, first: !ev || ev.t === t, last: !ev || ev.t + ev.d === t + d });
  const note = (t, d, value, group, ev) => items.push({
    kind: 'note', t, d, base: value?.base ?? 4, dots: value?.dots ?? 0, odd: !value, group, ev, first: t === ev.t, last: t + d === ev.t + ev.d,
    heads: ev.p.map((p, k) => ({ s: p.s, a: p.a, o: p.o, dia: dia(p), k, tie: p.tie })),
  });

  const fill = (sa, sb, toMeter, fromMeter, mt, group) => {
    let cur = sa;
    const gap = (x, y) => { for (const [t, d] of fillRests(mt.tree, toMeter(x), toMeter(y))) rest(fromMeter(t), fromMeter(t + d) - fromMeter(t), asValue(d), group); };
    for (const e of evs) {
      const x = Math.max(sa, e.t), y = Math.min(sb, e.t + e.d);
      if (y <= x) continue;
      if (x > cur) gap(cur, x);
      const whole = x === e.t && y === e.t + e.d;
      if (e.p.length) for (const [t, d] of splitNote(mt, toMeter(x), toMeter(y), whole ? 2 : 1)) note(fromMeter(t), fromMeter(t + d) - fromMeter(t), asValue(d), group, e);
      else {
        const v = asValue(toMeter(y) - toMeter(x), 1);
        if (v && splitNote(mt, toMeter(x), toMeter(y)).length === 1) rest(x, y - x, v, group, e); else for (const [t, d] of fillRests(mt.tree, toMeter(x), toMeter(y))) rest(fromMeter(t), fromMeter(t + d) - fromMeter(t), asValue(d), group, e);
      }
      cur = y;
    }
    if (cur < sb) gap(cur, sb);
  };

  let pos = a;
  const plain = (x, y) => fill(x, y, t => t - m.origin, t => t + m.origin, meter, null);
  for (const r of regs) {
    const x = Math.max(a, r.t), y = Math.min(b, r.t + r.d);
    if (x > pos) plain(pos, x);
    const g = { r, n: r.n, m: r.m, items: [], whole: x === r.t && y === r.t + r.d };
    const start = items.length;
    fill(x, y, t => ((t - r.t) * r.n) / r.m, t => r.t + (t * r.m) / r.n, { compound: false, tree: tupletTree(r.n, r.d / r.m) }, g);
    g.items = items.slice(start);
    groups.push(g);
    pos = y;
  }
  if (pos < b) plain(pos, b);
  return { items, groups, beams: [] };
}

function ties(bars, next) {
  const firstOf = new Map(), flat = [];
  for (const b of bars) for (const it of b.items) if (it.kind === 'note') { flat.push(it); if (it.first) firstOf.set(it.ev, it); }
  flat.forEach((it, i) => {
    if (!it.last) { // Teil einer Note, die weitergeht
      const n = flat[i + 1];
      it.heads.forEach((h, k) => { h.tieOut = n; n.heads[k].tieIn = it; });
      return;
    }
    const n = next.get(it.ev), target = n && firstOf.get(n);
    for (const h of it.heads) {
      if (!h.tie) continue;
      const to = target?.heads.find(x => x.dia === h.dia && x.a === h.a);
      if (to) { h.tieOut = target; to.tieIn = it; } else h.tieOut = 'offen';
    }
  });
}

function accidentals(bars, measures, cautions) {
  let before = new Map();
  bars.forEach((b, i) => {
    const f = measures[i].key.f, state = new Map(), changed = new Map();
    for (const it of b.items) for (const h of it.heads) {
      const id = h.dia;
      if (h.tieIn) { if (h.a !== keyAlter(f, h.s)) changed.set(id, h.a); continue; }
      const now = state.has(id) ? state.get(id) : keyAlter(f, h.s);
      if (h.a !== now) h.acc = h.a;
      else if (cautions && !state.has(id) && before.has(id) && before.get(id) !== h.a) { h.acc = h.a; h.caution = true; }
      state.set(id, h.a);
      if (h.a !== keyAlter(f, h.s)) changed.set(id, h.a); else changed.delete(id);
    }
    before = changed;
  });
}

/** Balkengruppen: reine Achtel je Takthälfte, alles andere je Schlag, Triolen für sich. */
function beams(items, m) {
  const meter = meterOf(m.time), out = [];
  const windowOf = (list, t) => { let k = 0; while (k + 1 < list.length - 1 && list[k + 1] <= t) k++; return k; };
  const add = run => { if (run.length > 1) { const g = { items: run }; run.forEach(it => { it.beam = g; }); out.push(g); } };
  const runs = [];
  let cur = null;
  for (const it of items) {
    const ok = it.kind === 'note' && it.base >= 8 && it.base <= 64;
    const t = it.t - m.origin;
    it.beatBase = m.origin;
    const id = !ok ? null : it.group ? 'g' + it.group.r.id + (it.group.r.d > WHOLE / 4 && it.group.n !== 3 ? ':' + Math.floor((it.t - it.group.r.t) / (it.group.r.d / it.group.n)) : '') : 'c' + windowOf(meter.coarse, t);
    if (!ok) { cur = null; continue; }
    if (!cur || cur.id !== id) runs.push((cur = { id, list: [] }));
    cur.list.push(it);
  }
  for (const { id, list } of runs) {
    if (id[0] === 'g' || list.every(it => it.base === 8 && !it.dots)) { add(list); continue; }
    let part = [], w = -1;
    for (const it of list) { const k = windowOf(meter.fine, it.t - m.origin); if (k !== w && part.length) { add(part); part = []; } w = k; part.push(it); }
    add(part);
  }
  return out;
}

function stems(b, mid) {
  const dirOf = heads => { // der am weitesten von der Mitte entfernte Ton entscheidet
    let hi = -Infinity, lo = Infinity;
    for (const h of heads) { hi = Math.max(hi, h.dia); lo = Math.min(lo, h.dia); }
    return mid - lo > hi - mid;
  };
  for (const it of b.items) if (it.kind === 'note' && !it.beam) it.up = dirOf(it.heads);
  for (const g of b.beams) { g.up = dirOf(g.items.flatMap(it => it.heads)); for (const it of g.items) it.up = g.up; }
}
