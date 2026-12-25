// Automatische Prüfung: Ergibt das Eingegebene Sinn?
//
// Volle Takte garantiert schon das Datenmodell. Hier geht es um alles, was notierbar, aber
// vermutlich nicht gemeint ist. Jede Meldung sagt, was los ist, wo es steht und, wenn möglich,
// wie es sich mit einem Klick beheben lässt.

import { parseText } from './liedtext.js';
import { cap, isEN, t, tn } from '../sprache.js';
import { asValue, beatLabel, meterOf, Q, valueTicks, WHOLE } from '../music/time.js';
import { dia, fifthIndex, keyAlter, keyName, midi, mod, noteName, pitchName, respell } from '../music/pitch.js';
import { chordName, parseChord } from '../music/chords.js';
import { compareGrip, playable } from '../music/guitar.js';
import { CLEFS, instrument } from '../music/instruments.js';
import { notate } from '../engrave/notate.js';
import { contentEnd, findEvent, measureAt, measuresOf, movePitch, nextEvent, setAlter, setKey, setMark } from './score.js';

const MAX = 40;
export const barName = m => (isEN() ? (m.num === 0 ? 'the pickup bar' : 'bar ' + m.num) : m.num === 0 ? 'Auftakt' : 'Takt ' + m.num);
/** Takt und Zählzeit eines Zeitpunkts: "Takt 3, Zählzeit 2+" */
export const spotName = (m, at) => t('{bar}, Zählzeit {beat}', { bar: barName(m), beat: beatLabel(meterOf(m.time), at - m.origin) });
const inBar = (m, text, vars) => `${barName(m)}: ${t(text, vars)}`;

/**
 * Liefert Meldungen: { level: 'fehler'|'hinweis'|'tipp', text, bar?, si?, ev?, k?, chord?, go?, fix? }
 * fix: { label, run(score) } ändert das übergebene Stück.
 */
export function check(score, { crowded = [] } = {}) {
  const out = [], ms = measuresOf(score);
  const add = (level, text, at = {}, fix = null) => { if (out.length < MAX) out.push({ level, text: cap(t(text)), ...at, fix }); };
  const pitched = score.staves.filter(s => !CLEFS[s.clef].one);
  const sounding = pitched.some(s => s.events.some(e => e.p.length));

  bars(score, ms, add);
  form(ms, add);
  score.staves.forEach((st, si) => { if (!CLEFS[st.clef].one) notes(score, ms, st, si, add); });
  chords(score, ms, add);
  if (sounding) {
    keyFits(score, ms, add);
    ending(score, ms, add);
    speed(score, ms, add);
  }
  const m0 = meterOf(score.time);
  if (score.swing.amount > 50 && score.swing.unit === 8 && m0.compound) add('tipp', t('Swing-Achtel wirken in {takt} nicht: Dort bilden je drei Achtel einen Schlag. Für Swing nimm 4/4 oder stelle auf Sechzehntel um.', { takt: `${score.time.num}/${score.time.den}` }), { go: 'swing' });
  score.staves.forEach(st => Object.entries(st.wait || {}).forEach(([v, text]) => { const n = parseText(text).filter(y => y.s).length; if (n) add('tipp', tn(n, 'Strophe {v}: Für die Silbe „{silbe}“ fehlt noch eine Note.', 'Strophe {v}: Für {n} Silben ab „{silbe}“ fehlen noch Noten.', { v: +v + 1, silbe: text.trim().split(/\s+/)[0] }), { panel: 'text' }); }));
  for (const i of crowded) add('hinweis', t('{bar} ist zu voll für eine Zeile. Kleinere Notengröße wählen.', { bar: barName(ms[i]) }), { bar: i, go: 'staff' });
  if (contentEnd(score) > 3 * m0.len && !score.title.trim()) add('tipp', 'Das Stück hat noch keinen Titel.', { go: 'title' });
  const rank = { fehler: 0, hinweis: 1, tipp: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || (a.bar ?? 1e9) - (b.bar ?? 1e9));
}

function bars(score, ms, add) {
  notate(score, ms).forEach((staff, si) => staff.forEach((b, i) => {
    const sum = b.items.reduce((s, it) => s + it.d, 0);
    if (sum !== ms[i].len) add('fehler', t('{bar} ist nicht vollständig gefüllt.', { bar: barName(ms[i]) }), { bar: i, si });
    else if (b.items.some(it => it.odd)) add('fehler', t('{bar} enthält einen Rhythmus, der sich nicht sauber notieren lässt.', { bar: barName(ms[i]) }), { bar: i, si });
  }));
}

function notes(score, ms, st, si, add) {
  const inst = instrument(st.inst), clef = CLEFS[st.clef], range = t('{von} bis {bis}', { von: pitchOfMidi(inst.lo), bis: pitchOfMidi(inst.hi) }), name = t(inst.name);
  let ledger = 0;
  st.events.forEach((e, ei) => {
    if (!e.p.length) return;
    const m = measureAt(ms, e.t), at = { bar: m.i, si, ev: e.id };
    e.p.forEach((p, k) => {
      const n = midi(p);
      if (n < inst.lo || n > inst.hi) {
        const up = n < inst.lo, away = up ? inst.lo - n : n - inst.hi, by = Math.ceil(away / 12);
        const fits = n + (up ? 12 : -12) * by >= inst.lo && n + (up ? 12 : -12) * by <= inst.hi;
        add('hinweis', inBar(m, up ? '{note} liegt unter dem Tonumfang von {inst} ({range}).' : '{note} liegt über dem Tonumfang von {inst} ({range}).', { note: pitchName(p), inst: name, range }), { ...at, k },
          fits ? { label: up ? tn(by, 'Eine Oktave höher', '{n} Oktaven höher') : tn(by, 'Eine Oktave tiefer', '{n} Oktaven tiefer'), run: s => movePitch(s, e.id, k, up ? by : -by, 'oktave') } : null);
      }
      const y = (clef.topDia - dia(p)) / 2, lines = y < 0 ? Math.floor(-y) : y > 4 ? Math.floor(y - 4) : 0;
      if (lines > 4 && ledger++ < 2) add('tipp', inBar(m, '{note} braucht {n} Hilfslinien. Ein anderer Schlüssel liest sich leichter.', { note: pitchName(p), n: lines }), { ...at, k });
      if (p.tie) {
        const nx = nextEvent(st, ei);
        if (!nx?.p.some(q => dia(q) === dia(p) && q.a === p.a)) add('hinweis', inBar(m, 'Der Haltebogen am {note} führt ins Leere, danach kommt kein {note}.', { note: pitchName(p) }), { ...at, k }, { label: 'Bogen entfernen', run: s => { const f = findEvent(s, e.id); if (f?.ev.p[k]) delete f.ev.p[k].tie; } });
      }
      const better = clearer(p, m.key);
      if (better) add('tipp', inBar(m, '{note} ist in {key} ungewöhnlich, üblich wäre {besser}.', { note: noteName(p), key: keyName(m.key), besser: noteName(better) }), { ...at, k }, { label: t('Als {note} schreiben', { note: noteName(better) }), run: s => { const f = findEvent(s, e.id); if (f?.ev.p[k]) Object.assign(f.ev.p[k], { s: better.s, a: better.a, o: better.o }); } });
    });
    const count = e.p.length, midis = e.p.map(midi);
    if (count > inst.poly) add('hinweis', inBar(m, inst.poly === 1 ? '{inst} kann nur einen Ton zugleich, hier stehen {n} übereinander.' : '{inst} kann höchstens {max} Töne zugleich, hier stehen {n} übereinander.', { inst: name, max: inst.poly, n: count }), at);
    else if (st.inst === 'gitarre' && count > 1 && !playable(midis)) add('hinweis', inBar(m, 'Dieser Mehrklang ist auf der Gitarre nicht greifbar.'), at);
    else if (st.inst === 'klavier' && count > 1 && Math.max(...midis) - Math.min(...midis) > 16) add('tipp', inBar(m, 'Der Griff ist mit einer Hand kaum zu erreichen ({n} Halbtöne).', { n: Math.max(...midis) - Math.min(...midis) }), at);
  });
}
const pitchOfMidi = n => { const s = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][mod(n, 12)], a = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0][mod(n, 12)]; return pitchName({ s, a, o: Math.floor(n / 12) - 1 }); };

/** Schreibt eine Taste näher an der Tonart, wenn die jetzige Schreibweise weit weg liegt. */
function clearer(p, key) {
  if (!p.a || keyAlter(key.f, p.s) === p.a) return null;
  const f = fifthIndex(p);
  const far = f < key.f - 5 ? 12 : f > key.f + 9 ? -12 : 0;
  if (!far) return null;
  const q = respell(p, far);
  if (!q) return null;
  const g = fifthIndex(q);
  return g >= key.f - 5 && g <= key.f + 9 && Math.abs(q.a) <= 1 ? q : null;
}

function chords(score, ms, add) {
  const naming = score.page.naming;
  score.chords.forEach((c, i) => {
    const m = measureAt(ms, c.t), at = { bar: m.i, chord: c.id }, ch = parseChord(c.c);
    if (!ch.ok) { add('fehler', `${barName(m)}: ${ch.error}`, at); return; }
    if (ch.nc) return;
    if (c.grip) {
      const { extra, missing } = compareGrip(c.grip, ch);
      if (extra.length || missing.length) add('hinweis', inBar(m, 'Der eigene Griff passt nicht zu {chord}: {was}.', { chord: chordName(ch, naming), was: [extra.length && t('fremder Ton {toene}', { toene: extra.map(pcName).join(', ') }), missing.length && t('es fehlt {toene}', { toene: missing.map(noteName).join(', ') })].filter(Boolean).join('; ') }), at, { label: 'Üblichen Griff nehmen', run: s => { const x = s.chords.find(o => o.id === c.id); if (x) delete x.grip; } });
    }
    // lange Melodietöne, die einen Halbton über einem Akkordton liegen
    const end = score.chords[i + 1]?.t ?? Infinity, st = score.staves.find(x => !CLEFS[x.clef].one), beat = meterOf(m.time).felt;
    for (const e of st?.events || []) {
      if (e.t < c.t || e.t >= end || e.d < beat) continue;
      const mm = measureAt(ms, e.t);
      if (!meterOf(mm.time).beats.includes(e.t - mm.origin)) continue;
      const p = e.p.at(-1);
      if (!p) continue;
      const pc = mod(midi(p), 12);
      if (ch.pcs.has(pc) || pc === ch.bassPc) continue;
      const low = ch.tones.find(t => mod(pc - t.pc, 12) === 1);
      if (!low || (ch.shape.seventh === 10 && low.deg === 1)) continue;
      add('tipp', inBar(mm, 'Das {note} reibt sich mit {chord}, es liegt einen Halbton über {ton}. Wenn das so klingen soll, ist alles gut.', { note: pitchName(p), chord: chordName(ch, naming), ton: noteName(low) }), { bar: mm.i, si: score.staves.indexOf(st), ev: e.id, k: e.p.length - 1 });
      break;
    }
  });
}
const pcName = pc => noteName({ s: [0, 0, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6][pc], a: [0, 1, 0, -1, 0, 0, 1, 0, -1, 0, -1, 0][pc] }); // C Cis D Es …

function form(ms, add) {
  const has = f => ms.some(m => m.mark[f]);
  let open = null;
  ms.forEach((m, i) => {
    const k = m.mark;
    if (k.start) { if (open !== null) unclosed(open); open = i; }
    if (k.end) open = null;
    if (k.volta) {
      const from = ms[i - 1]?.mark.volta?.join() !== k.volta.join() || ms[i - 1]?.mark.end;
      const last = ms[i + 1]?.mark.volta?.join() !== k.volta.join() || k.end;
      if (from && k.volta[0] > 1 && !ms.slice(0, i).some(x => x.mark.volta?.includes(k.volta[0] - 1))) add('hinweis', inBar(m, 'Klammer {n} ohne Klammer {davor} davor.', { n: k.volta[0], davor: k.volta[0] - 1 }), { bar: i });
      if (last && k.volta.includes(1) && !k.end) add('hinweis', inBar(m, 'Klammer 1 braucht am Ende ein Wiederholungszeichen, sonst wird nie zurückgesprungen.'), { bar: i }, { label: 'Wiederholung setzen', run: s => setMark(s, i, { end: 2 }) });
      if (last && k.volta.includes(1) && k.end && !ms[i + 1]?.mark.volta) add('hinweis', inBar(m, 'Nach Klammer 1 fehlt Klammer 2.'), { bar: i }, ms[i + 1] ? { label: 'Klammer 2 setzen', run: s => setMark(s, i + 1, { volta: [2] }) } : null);
    }
    if (k.jump) {
      if (k.jump.startsWith('ds') && !has('segno')) add('fehler', inBar(m, '„D.S.“ springt zum Segno, aber es ist keines gesetzt.'), { bar: i });
      if (k.jump.endsWith('fine') && !has('fine')) add('fehler', inBar(m, '„al Fine“ braucht ein „Fine“ im Stück.'), { bar: i });
      if (k.jump.endsWith('coda') && !(has('coda') && has('tocoda'))) add('fehler', inBar(m, '„al Coda“ braucht „zur Coda“ als Absprung und das Coda-Zeichen als Ziel.'), { bar: i });
    }
  });
  function unclosed(i) { add('hinweis', inBar(ms[i], 'Die Wiederholung beginnt hier, wird aber nirgends geschlossen.'), { bar: i }, { label: 'Zeichen entfernen', run: s => setMark(s, i, { start: null }) }); }
  if (open !== null) unclosed(open);
  if (has('segno') && !ms.some(m => m.mark.jump?.startsWith('ds'))) add('tipp', 'Es gibt ein Segno, aber keinen Sprung dorthin (D.S.).', { bar: ms.findIndex(m => m.mark.segno) });
  if (has('fine') && !ms.some(m => m.mark.jump?.endsWith('fine'))) add('tipp', 'Es gibt ein „Fine“, aber kein „D.C. al Fine“ oder „D.S. al Fine“.', { bar: ms.findIndex(m => m.mark.fine) });
}

/** Passt eine andere Tonart viel besser zu den Noten? */
function keyFits(score, ms, add) {
  if (Object.values(score.marks).some(m => m.key)) return;
  const count = new Map();
  let total = 0;
  for (const st of score.staves) if (!CLEFS[st.clef].one) for (const e of st.events) for (const p of e.p) { const f = fifthIndex(p); count.set(f, (count.get(f) || 0) + 1); total++; }
  if (total < 12) return;
  const needs = f => { let n = 0; for (const [q, c] of count) if (q < f - 1 || q > f + 5) n += c; return n; };
  const now = needs(score.key.f);
  let best = { f: score.key.f, n: now };
  for (let f = -7; f <= 7; f++) { const n = needs(f); if (n < best.n || (n === best.n && Math.abs(f - score.key.f) < Math.abs(best.f - score.key.f))) best = { f, n }; }
  if (now / total < 0.2 || best.n * 3 > now) return;
  const key = { f: best.f, mode: score.key.mode };
  const word = best.f === 0 ? t('ohne Vorzeichen') : `${Math.abs(best.f)} ${best.f > 0 ? '♯' : '♭'}`;
  add('hinweis', t('{n} von {alle} Noten brauchen in {key} ein Vorzeichen. Die Noten passen besser zu {dur} oder {moll} ({zeichen}).', { n: now, alle: total, key: keyName(score.key), dur: keyName({ f: best.f, mode: 'dur' }), moll: keyName({ f: best.f, mode: 'moll' }), zeichen: word }), { go: 'key' }, { label: t('{key} vorzeichnen', { key: keyName(key) }), run: s => setKey(s, 0, key) });
}

function ending(score, ms, add) {
  let last = ms.length - 1;
  const used = i => score.staves.some(s => s.events.some(e => e.p.length && e.t < ms[i].t + ms[i].len && e.t + e.d > ms[i].t)) || score.chords.some(c => c.t >= ms[i].t && c.t < ms[i].t + ms[i].len) || Object.keys(ms[i].mark).some(k => k !== 'brk');
  while (last > 0 && !used(last)) last--;
  const empty = ms.length - 1 - last;
  if (empty > 0 && last < 3 && score.bars === 4) return; // ein neues Blatt darf noch leere Takte haben
  if (empty > 0) add('tipp', tn(empty, 'Am Ende steht ein leerer Takt, der mitgedruckt wird.', 'Am Ende stehen {n} leere Takte, die mitgedruckt werden.'), { bar: last + 1 }, { label: tn(empty, 'Leeren Takt entfernen', 'Leere Takte entfernen'), run: s => { s.bars = Math.max(1, last + 1 - (s.pickup ? 1 : 0)); for (const st of s.staves) st.events = st.events.filter(e => e.p.length || e.t < ms[last].t + ms[last].len); } });
  else if (score.pickup) {
    const m = ms[last], cut = m.full - score.pickup;
    const repeats = ms.findLastIndex(x => x.mark.start) > 0 && m.mark.end;
    if (m.len === m.full && last > 0 && !repeats && !score.staves.some(s => s.events.some(e => e.p.length && e.t + e.d > m.t + cut))) add('tipp', 'Üblich ist, dass Auftakt und letzter Takt zusammen einen ganzen Takt ergeben.', { bar: last }, { label: 'Letzten Takt kürzen', run: s => setMark(s, last, { len: cut }) });
  }
}

function speed(score, ms, add) {
  let worst = null;
  for (const st of score.staves) for (const e of st.events) {
    if (!e.p.length) continue;
    const m = measureAt(ms, e.t), beat = valueTicks(m.tempo.base, m.tempo.dots), sec = (e.d / beat) * (60 / m.tempo.bpm);
    if (!worst || sec < worst.sec) worst = { sec, e, m };
  }
  if (worst && worst.sec < 0.055) add('tipp', inBar(worst.m, 'Bei diesem Tempo dauert die kürzeste Note nur {ms} Millisekunden, das ist kaum spielbar.', { ms: Math.round(worst.sec * 1000) }), { bar: worst.m.i, ev: worst.e.id, go: 'bpm' });
}
export { asValue, Q, setAlter, WHOLE };
