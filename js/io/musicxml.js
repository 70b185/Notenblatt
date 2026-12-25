// MusicXML schreiben und lesen, für den Austausch mit MuseScore, Sibelius, Dorico, Finale & Co.

import { esc, parseXML } from './xml.js';
import { clean } from './datei.js';
import { notate } from '../engrave/notate.js';
import { measuresOf, newScore, newStaff, voltaAt } from '../model/score.js';
import { meterOf, Q, valueTicks, WHOLE } from '../music/time.js';
import { parseChord } from '../music/chords.js';
import { fingering, voicings } from '../music/guitar.js';
import { CLEFS, instrument, RHYTHM_PITCH } from '../music/instruments.js';
import { MAX_VERSES, putSyllable, singable, verseCount } from '../model/liedtext.js';
import { t, tn } from '../sprache.js';

const STEP = 'CDEFGAB';
const TYPE = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd', 64: '64th', 128: '128th' };
const ACC = { '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' };
const ART = { staccato: 'staccato', tenuto: 'tenuto', akzent: 'accent', marcato: 'strong-accent' };
const JUMP = { dc: 'D.C.', dcfine: 'D.C. al Fine', dccoda: 'D.C. al Coda', ds: 'D.S.', dsfine: 'D.S. al Fine', dscoda: 'D.S. al Coda' };
const KIND = {
  '': 'major', m: 'minor', aug: 'augmented', dim: 'diminished', 7: 'dominant', maj7: 'major-seventh', m7: 'minor-seventh', dim7: 'diminished-seventh', '7#5': 'augmented-seventh', m7b5: 'half-diminished', mmaj7: 'major-minor',
  6: 'major-sixth', m6: 'minor-sixth', 9: 'dominant-ninth', maj9: 'major-ninth', m9: 'minor-ninth', 11: 'dominant-11th', m11: 'minor-11th', maj11: 'major-11th', 13: 'dominant-13th', maj13: 'major-13th', m13: 'minor-13th', sus2: 'suspended-second', sus4: 'suspended-fourth', 5: 'power',
};
const QUALITY = Object.fromEntries(Object.entries(KIND).map(([q, k]) => [k, q]));

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// ---------------------------------------------------------------- Schreiben

export function toMusicXML(score) {
  const ms = measuresOf(score), parts = notate(score, ms);
  let div = Q;
  for (const p of parts) for (const b of p) for (const it of b.items) div = gcd(div, it.d);
  for (const c of score.chords) div = gcd(div, c.t);
  const D = t => Math.round(t / div);
  const brace = score.staves.length > 1;
  const o = ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">', '<score-partwise version="4.0">'];
  o.push(`<work><work-title>${esc(score.title)}</work-title></work>`, '<identification>');
  if (score.composer) o.push(`<creator type="composer">${esc(score.composer)}</creator>`);
  if (score.lyricist) o.push(`<creator type="lyricist">${esc(score.lyricist)}</creator>`);
  if (score.copyright) o.push(`<rights>${esc(score.copyright)}</rights>`);
  o.push('<encoding><software>Notenblatt</software></encoding></identification>');
  if (score.subtitle) o.push(`<credit page="1"><credit-type>subtitle</credit-type><credit-words>${esc(score.subtitle)}</credit-words></credit>`);
  o.push('<part-list>');
  if (brace) o.push('<part-group type="start" number="1"><group-symbol>brace</group-symbol><group-barline>yes</group-barline></part-group>');
  score.staves.forEach((s, i) => { const n = instrument(s.inst); o.push(`<score-part id="P${i + 1}"><part-name>${esc(t(n.name))}</part-name><score-instrument id="P${i + 1}-I1"><instrument-name>${esc(t(n.name))}</instrument-name></score-instrument><midi-instrument id="P${i + 1}-I1"><midi-channel>${i < 9 ? i + 1 : i + 2}</midi-channel><midi-program>${n.gm + 1}</midi-program></midi-instrument></score-part>`); });
  if (brace) o.push('<part-group type="stop" number="1"/>');
  o.push('</part-list>');
  score.staves.forEach((st, si) => {
    const clef = CLEFS[st.clef];
    const slurIds = new Map(), sung = lyricsXML(st);
    o.push(`<part id="P${si + 1}">`);
    ms.forEach((m, i) => {
      const k = m.mark, volta = voltaAt(ms, i), top = si === 0;
      o.push(`<measure number="${m.num}"${m.len < m.full ? ' implicit="yes"' : ''}>`);
      const br = ms[i - 1]?.mark.brk;
      if (br && top) o.push(`<print new-${br === 'page' ? 'page' : 'system'}="yes"/>`);
      if (k.start || volta?.from === i) o.push(`<barline location="left">${k.start ? '<bar-style>heavy-light</bar-style>' : ''}${volta?.from === i ? `<ending number="${volta.nums.join(', ')}" type="start"/>` : ''}${k.start ? '<repeat direction="forward"/>' : ''}</barline>`);
      if (i === 0 || k.key || k.time) {
        o.push('<attributes>');
        if (i === 0) o.push(`<divisions>${D(Q)}</divisions>`);
        if (i === 0 || k.key) o.push(`<key><fifths>${m.key.f}</fifths><mode>${m.key.mode === 'moll' ? 'minor' : 'major'}</mode></key>`);
        if (i === 0 || k.time) o.push(`<time${m.time.sym ? ` symbol="${m.time.sym === 'c' ? 'common' : 'cut'}"` : ''}><beats>${m.time.num}</beats><beat-type>${m.time.den}</beat-type></time>`);
        if (i === 0) o.push(clef.one ? '<clef><sign>percussion</sign></clef><staff-details><staff-lines>1</staff-lines></staff-details>' : `<clef><sign>${clef.xml[0]}</sign><line>${clef.xml[1]}</line>${clef.xml[2] ? `<clef-octave-change>${clef.xml[2]}</clef-octave-change>` : ''}</clef>`);
        o.push('</attributes>');
      }
      const words = (w, sound = '', place = 'above') => o.push(`<direction placement="${place}"><direction-type><words font-weight="bold">${esc(w)}</words></direction-type>${sound ? `<sound ${sound}/>` : ''}</direction>`);
      if (top) {
        if (i === 0 || k.tempo) {
          const t = m.tempo, text = i === 0 ? t.text : k.tempo.text;
          o.push(`<direction placement="above">${text ? `<direction-type><words font-weight="bold">${esc(text)}</words></direction-type>` : ''}<direction-type><metronome${text ? ' parentheses="yes"' : ''}><beat-unit>${TYPE[t.base]}</beat-unit>${t.dots ? '<beat-unit-dot/>' : ''}<per-minute>${Math.round(t.bpm)}</per-minute></metronome></direction-type><sound tempo="${Math.round((t.bpm * valueTicks(t.base, t.dots) * 100) / Q) / 100}"/></direction>`);
          if (i === 0 && score.swing.amount > 50) words('Swing');
        }
        if (k.segno) o.push('<direction placement="above"><direction-type><segno/></direction-type><sound segno="1"/></direction>');
        if (k.coda) o.push('<direction placement="above"><direction-type><coda/></direction-type><sound coda="1"/></direction>');
      }
      const chords = top ? score.chords.filter(c => c.t >= m.t && c.t < m.t + m.len) : [];
      for (const it of parts[si][i].items) {
        while (chords.length && chords[0].t < it.t + it.d) { const c = chords.shift(); harmony(o, c, D(c.t - it.t)); }
        if (it.first && it.ev?.dyn) o.push(`<direction placement="below"><direction-type><dynamics><${it.ev.dyn}/></dynamics></direction-type></direction>`);
        writeItem(o, it, D, st, slurIds, clef.one && (score.page.heads === 'striche' ? 'slash' : 'normal'), sung);
      }
      if (top) {
        if (k.tocoda) words(t('zur Coda'), 'tocoda="1"');
        if (k.fine) words('Fine', 'fine="yes"');
        if (k.jump) words(JUMP[k.jump], k.jump.startsWith('ds') ? 'dalsegno="1"' : 'dacapo="yes"');
      }
      const lastBar = i === ms.length - 1, stop = volta?.to === i;
      if (k.end || k.bar || stop || lastBar) o.push(`<barline location="right"><bar-style>${k.end || (lastBar && !k.bar) || k.bar === 'final' ? 'light-heavy' : k.bar === 'double' ? 'light-light' : 'regular'}</bar-style>${stop ? `<ending number="${volta.nums.join(', ')}" type="${k.end || volta.nums[0] === 1 ? 'stop' : 'discontinue'}"/>` : ''}${k.end ? `<repeat direction="backward"${k.end > 2 ? ` times="${k.end}"` : ''}/>` : ''}</barline>`);
      o.push('</measure>');
    });
    o.push('</part>');
  });
  o.push('</score-partwise>', '');
  return o.join('\n');
}

function harmony(o, c, offset) {
  const ch = parseChord(c.c);
  if (!ch.ok) return;
  const off = offset ? `<offset>${offset}</offset>` : '';
  if (ch.nc) { o.push(`<harmony><root><root-step text="">C</root-step></root><kind text="N.C.">none</kind>${off}</harmony>`); return; }
  let kind = KIND[ch.quality], degrees = [];
  if (kind === undefined) { // nächste einfache Art, Rest als Einzelstufen
    const s = ch.shape, base = s.power ? '5' : s.dim ? (s.seventh ? 'dim7' : 'dim') : s.half ? 'm7b5' : (s.third === 3 ? 'm' : '') + (s.ext ? (s.maj ? 'maj' : '') + s.ext : s.sixth ? '6' : '');
    kind = KIND[base] ?? 'other';
    const have = parseChord('C' + base), want = new Map(ch.tones.map(t => [t.deg, t.semi])), std = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 10, 9: 14, 11: 17, 13: 21 };
    const old = new Map(have.tones.map(t => [t.deg, t.semi]));
    for (const [d] of old) if (!want.has(d) && d !== 1) degrees.push([d, 0, 'subtract']);
    for (const t of ch.tones) if (old.get(t.deg) !== t.semi && t.deg !== 1) degrees.push([t.deg, t.semi - std[t.deg], old.has(t.deg) ? 'alter' : 'add']);
  }
  const grip = c.grip || voicings(ch)[0];
  o.push('<harmony>' + `<root><root-step>${STEP[ch.root.s]}</root-step>${ch.root.a ? `<root-alter>${ch.root.a}</root-alter>` : ''}</root>` + `<kind text="${esc(ch.quality)}">${kind}</kind>`
    + (ch.bass ? `<bass><bass-step>${STEP[ch.bass.s]}</bass-step>${ch.bass.a ? `<bass-alter>${ch.bass.a}</bass-alter>` : ''}</bass>` : '')
    + degrees.map(([d, a, t]) => `<degree><degree-value>${d}</degree-value><degree-alter>${a}</degree-alter><degree-type>${t}</degree-type></degree>`).join('')
    + (grip ? frame(grip) : '') + off + '</harmony>');
}
function frame(f) {
  const used = f.filter(v => v > 0), lo = Math.min(...used), hi = Math.max(...used), first = hi > 4 ? lo : 1, hand = fingering(f);
  return `<frame><frame-strings>6</frame-strings><frame-frets>${Math.max(4, hi - first + 1)}</frame-frets>${first > 1 ? `<first-fret>${first}</first-fret>` : ''}${f.map((v, i) => (v < 0 ? '' : `<frame-note><string>${6 - i}</string><fret>${v}</fret>${v && hand?.fingers[i] ? `<fingering>${hand.fingers[i]}</fingering>` : ''}</frame-note>`)).join('')}</frame>`;
}

function writeItem(o, it, D, st, slurIds, rhythm, sung) {
  const g = it.group, tail = [];
  tail.push('<voice>1</voice>');
  if (!it.full) tail.push(`<type>${TYPE[it.base]}</type>` + '<dot/>'.repeat(it.dots));
  const mod = g ? `<time-modification><actual-notes>${g.n}</actual-notes><normal-notes>${g.m}</normal-notes></time-modification>` : '';
  const tuplet = g ? (g.items[0] === it ? '<tuplet type="start" bracket="yes"/>' : '') + (g.items.at(-1) === it ? '<tuplet type="stop"/>' : '') : '';
  if (it.kind === 'rest') { o.push(`<note><rest${it.full ? ' measure="yes"' : ''}/><duration>${D(it.d)}</duration>${tail.join('')}${mod}${tuplet ? `<notations>${tuplet}</notations>` : ''}</note>`); return; }
  let beams = '';
  if (it.beam) {
    const list = it.beam.items, i = list.indexOf(it), lv = x => (x ? Math.log2(x.base) - 2 : 0);
    for (let n = 1; n <= lv(it); n++) { const b = lv(list[i - 1]) >= n, a = lv(list[i + 1]) >= n; beams += `<beam number="${n}">${b && a ? 'continue' : b ? 'end' : a ? 'begin' : i === 0 ? 'forward hook' : 'backward hook'}</beam>`; }
  }
  (rhythm ? it.heads.slice(0, 1) : it.heads).forEach((h, k) => {
    const nota = [];
    if (h.tieIn) nota.push('<tied type="stop"/>');
    if (h.tieOut && h.tieOut !== 'offen') nota.push('<tied type="start"/>');
    if (k === 0) {
      if (it.last) for (const s of st.slurs) if (s.b === it.ev.id && slurIds.has(s.id)) { nota.push(`<slur type="stop" number="${slurIds.get(s.id)}"/>`); slurIds.delete(s.id); }
      if (it.first) for (const s of st.slurs) if (s.a === it.ev.id) { const used = new Set(slurIds.values()); let n = 1; while (used.has(n)) n++; slurIds.set(s.id, n); nota.push(`<slur type="start" number="${n}"/>`); }
      if (tuplet) nota.push(tuplet);
      const art = it.first ? it.ev.art || [] : [];
      if (art.some(a => ART[a])) nota.push(`<articulations>${art.filter(a => ART[a]).map(a => `<${ART[a]}/>`).join('')}</articulations>`);
      if (art.includes('fermate')) nota.push('<fermata/>');
    }
    o.push(`<note>${k ? '<chord/>' : ''}${rhythm ? '<unpitched><display-step>B</display-step><display-octave>4</display-octave></unpitched>' : `<pitch><step>${STEP[h.s]}</step>${h.a ? `<alter>${h.a}</alter>` : ''}<octave>${h.o}</octave></pitch>`}<duration>${D(it.d)}</duration>${h.tieIn ? '<tie type="stop"/>' : ''}${h.tieOut && h.tieOut !== 'offen' ? '<tie type="start"/>' : ''}${tail.join('')}${h.acc !== undefined && !rhythm ? `<accidental${h.caution ? ' cautionary="yes" parentheses="yes"' : ''}>${ACC[h.acc]}</accidental>` : ''}${mod}${it.base > 1 ? `<stem>${it.up || rhythm ? 'up' : 'down'}</stem>` : ''}${rhythm === 'slash' ? '<notehead>slash</notehead>' : ''}${k ? '' : beams}${nota.length ? `<notations>${nota.join('')}</notations>` : ''}${k === 0 && it.first ? sung.get(it.ev.id) || '' : ''}</note>`);
  });
}

/** Liedtext als <lyric>-Elemente: Note → XML */
function lyricsXML(st) {
  const out = new Map(), notes = singable(st), n = verseCount(st);
  for (let v = 0; v < n; v++) {
    let joined = false; // hängt die nächste Silbe am Wort davor?
    notes.forEach((e, i) => {
      const y = e.ly?.[v], next = notes[i + 1]?.ly?.[v], held = q => q && !q.s && q.c === '_';
      if (!y || (!y.s && y.c !== '_')) return;
      const x = y.s ? `<syllabic>${joined ? (y.c === '-' ? 'middle' : 'end') : y.c === '-' ? 'begin' : 'single'}</syllabic><text>${esc(y.s)}</text>${held(next) ? '<extend type="start"/>' : ''}` : `<extend type="${held(next) ? 'continue' : 'stop'}"/>`;
      if (y.s) joined = y.c === '-';
      out.set(e.id, (out.get(e.id) || '') + `<lyric number="${v + 1}">${x}</lyric>`);
    });
  }
  return out;
}

// ---------------------------------------------------------------- Lesen

const GUESS = [[/git|guit/i, 'gitarre'], [/fl[öo]te|flute/i, 'floete'], [/clar|klar/i, 'klarinette'], [/tromp|trump/i, 'trompete'], [/cello/i, 'cello'], [/violin|geige/i, 'geige'], [/sopr/i, 'sopran'], [/\balt/i, 'altstimme'], [/tenor/i, 'tenorstimme'], [/org/i, 'orgel'], [/bass/i, 'bass'], [/voice|voc|gesang|stimme/i, 'sopran']];

/** Liest MusicXML (partwise). Ergebnis: { score, notes: [Hinweise, was nicht übernommen wurde] } */
export function fromMusicXML(src) {
  const doc = parseXML(src), root = doc.get('score-partwise');
  if (!root) throw new Error(doc.get('score-timewise') ? 'Diese MusicXML-Variante (timewise) kann Notenblatt nicht lesen.' : 'Das ist keine MusicXML-Datei.');
  const score = newScore({ staves: [null] }), lost = { stimmen: 0, vorschlag: 0, schlagzeug: 0, akkord: 0 };
  score.staves = [];
  score.title = root.str('work/work-title') || root.str('movement-title');
  for (const c of root.get('identification')?.all('creator') || []) if (c.attr.type === 'composer') score.composer = c.text.trim(); else if (/lyric|poet/.test(c.attr.type || '')) score.lyricist = c.text.trim();
  score.copyright = root.str('identification/rights');
  for (const c of root.all('credit')) if (c.str('credit-type') === 'subtitle') score.subtitle = c.str('credit-words');
  const names = new Map((root.get('part-list')?.all('score-part') || []).map(p => [p.attr.id, p.str('part-name')]));
  const parts = root.all('part');
  if (!parts.length) throw new Error('Die MusicXML-Datei enthält keine Stimmen.');

  // Taktlängen und Angaben aus der ersten Stimme
  const bars = [];
  let time = { num: 4, den: 4 }, key = { f: 0, mode: 'dur' }, tempo = null, t0 = 0;
  {
    let div = 1;
    parts[0].all('measure').forEach((mx, i) => {
      const mark = {};
      let pos = 0, max = 0, sung = null;
      for (const el of mx.kids) {
        if (el.name === 'attributes') {
          div = el.num('divisions', div) || div;
          const tm = el.get('time'), ky = el.get('key');
          if (tm && tm.has('beats')) { time = { num: tm.str('beats').split('+').reduce((a, b) => a + (+b || 0), 0) || 4, den: tm.num('beat-type', 4) }; if (tm.attr.symbol === 'common') time.sym = 'c'; if (tm.attr.symbol === 'cut') time.sym = 'cut'; if (tm.str('beats').includes('+')) time.groups = tm.str('beats').split('+').map(Number); if (i) mark.time = time; else score.time = time; }
          if (ky && ky.has('fifths')) { key = { f: ky.num('fifths'), mode: ky.str('mode') === 'minor' ? 'moll' : 'dur' }; if (i) mark.key = key; else score.key = key; }
        } else if (el.name === 'note') { if (!el.has('chord') && !el.has('grace')) { pos += el.num('duration'); max = Math.max(max, pos); } }
        else if (el.name === 'backup') pos -= el.num('duration');
        else if (el.name === 'forward') { pos += el.num('duration'); max = Math.max(max, pos); }
        else if (el.name === 'direction') {
          const mt = el.all('direction-type').map(d => d.get('metronome')).find(Boolean), snd = el.get('sound'), wd = el.all('direction-type').map(d => d.str('words')).filter(Boolean).join(' ');
          if (mt && !tempo?.at) { const b = +Object.keys(TYPE).find(k => TYPE[k] === mt.str('beat-unit')) || 4, tp = { bpm: mt.num('per-minute', 100), base: b, dots: mt.has('beat-unit-dot') ? 1 : 0, text: wd.slice(0, 60) }; if (i) mark.tempo = tp; else score.tempo = tp; }
          else if (snd?.attr.tempo && i === 0) score.tempo = { bpm: +snd.attr.tempo || 100, base: 4, dots: 0, text: wd.slice(0, 60) };
          for (const d of el.all('direction-type')) { if (d.has('segno')) mark.segno = true; if (d.has('coda')) mark.coda = true; }
          if (/^\s*swing\s*$/i.test(wd)) score.swing = { amount: 66, unit: 8 };
          sung = [snd?.attr || {}, wd];
          const [s, w] = sung;
          if (s.fine || /^fine$/i.test(w)) mark.fine = true;
          if (s.tocoda || /to coda|zur coda/i.test(w)) { mark.tocoda = true; delete mark.coda; }
          if (s.dacapo || s.dalsegno || /^d\.\s?[cs]\./i.test(w)) mark.jump = (s.dalsegno || /^d\.\s?s\./i.test(w) ? 'ds' : 'dc') + (/fine/i.test(w) ? 'fine' : /coda/i.test(w) ? 'coda' : '');
        } else if (el.name === 'barline') {
          const r = el.get('repeat'), e = el.get('ending');
          if (r?.attr.direction === 'forward') mark.start = true;
          if (r?.attr.direction === 'backward') mark.end = Math.max(2, +r.attr.times || 2);
          if (e?.attr.type === 'start') time.volta = (e.attr.number || '1').split(/[\s,]+/).map(Number).filter(Boolean);
          if (e && e.attr.type !== 'start') mark.voltaStop = true;
          if (el.attr.location !== 'left' && el.str('bar-style') === 'light-light') mark.bar = 'double';
        }
      }
      const full = meterOf(time).len, got = Math.round((max * Q) / div);
      const len = got > 0 && got < full ? got : full;
      if (time.volta) { mark.volta = time.volta; if (mark.voltaStop) delete time.volta; }
      delete mark.voltaStop;
      if (i === 0 && len < full) score.pickup = len; else if (len < full) mark.len = len;
      bars.push({ t: t0, len, mark });
      t0 += len;
    });
    delete time.volta;
  }
  for (const b of bars) if (b.mark.time) b.mark.time = { num: b.mark.time.num, den: b.mark.time.den, ...(b.mark.time.sym ? { sym: b.mark.time.sym } : {}), ...(b.mark.time.groups ? { groups: b.mark.time.groups } : {}) };
  score.time = { num: score.time.num, den: score.time.den, ...(score.time.sym ? { sym: score.time.sym } : {}), ...(score.time.groups ? { groups: score.time.groups } : {}) };
  bars.forEach((b, i) => { if (Object.keys(b.mark).length) score.marks[i] = b.mark; });
  score.bars = Math.max(1, bars.length - (score.pickup ? 1 : 0));

  parts.forEach((part, pi) => {
    const count = Math.max(1, ...part.all('measure').flatMap(m => m.all('attributes').map(a => a.num('staves', 1))));
    const name = names.get(part.attr.id) || '', inst = GUESS.find(([re]) => re.test(name))?.[1] || 'klavier';
    const stavesHere = Array.from({ length: count }, () => { const st = newStaff(score, inst); score.staves.push(st); return st; });
    // Hauptstimme je System: die mit den meisten Noten
    const tally = stavesHere.map(() => new Map());
    for (const m of part.all('measure')) for (const nx of m.all('note')) { const s = tally[(nx.num('staff', 1) || 1) - 1]; if (s && !nx.has('rest')) { const v = nx.str('voice') || '1'; s.set(v, (s.get(v) || 0) + 1); } }
    const main = tally.map(m => [...m].sort((a, b) => b[1] - a[1])[0]?.[0]);
    let div = 1;
    const known = [], verse = id => { if (/^[1-9]$/.test(id)) return id - 1; if (!known.includes(id)) known.push(id); return known.indexOf(id); };
    const T = v => Math.round((v * Q) / div), slurs = new Map(), run = stavesHere.map(() => null);
    part.all('measure').forEach((mx, i) => {
      if (!bars[i]) return;
      let pos = 0, last = 0;
      const dyn = stavesHere.map(() => null);
      for (const el of mx.kids) {
        if (el.name === 'attributes') {
          div = el.num('divisions', div) || div;
          for (const c of el.all('clef')) { const st = stavesHere[(+c.attr.number || 1) - 1], x = [c.str('sign'), c.num('line'), c.num('clef-octave-change')]; const id = x[0] === 'percussion' ? 'rhythmus' : Object.keys(CLEFS).find(k => CLEFS[k].xml.join() === x.join()); if (st && id && !st.events.length) { st.clef = id; if (id === 'rhythmus') st.inst = id; } }
        } else if (el.name === 'backup') pos -= el.num('duration');
        else if (el.name === 'forward') pos += el.num('duration');
        else if (el.name === 'direction') { const d = el.all('direction-type').map(x => x.get('dynamics')?.kids[0]?.name).find(Boolean); if (d) dyn[Math.max(0, (el.num('staff', 1) || 1) - 1)] = d; }
        else if (el.name === 'harmony' && pi === 0) {
          const t = bars[i].t + T(pos + el.num('offset', 0)), c = readHarmony(el);
          if (c) { if (!score.chords.some(x => x.t === t)) score.chords.push({ id: 'h' + score.chords.length, t, ...c }); } else lost.akkord++;
        } else if (el.name === 'note') {
          if (el.has('grace')) { lost.vorschlag++; continue; }
          const si = Math.min(count, Math.max(1, el.num('staff', 1) || 1)) - 1, st = stavesHere[si], chord = el.has('chord');
          const start = chord ? last : pos, d = el.num('duration');
          if (!chord) { last = pos; pos += d; }
          if (el.has('rest')) { closeRun(st, run, si, el, bars[i].t + T(start), T(d)); continue; }
          if (el.has('unpitched') && st.clef !== 'rhythmus') { lost.schlagzeug++; continue; }
          const t = bars[i].t + T(start), dt = T(d), px = el.get('pitch');
          if (!px && st.clef !== 'rhythmus') continue;
          const p = px ? { s: STEP.indexOf(px.str('step')), a: Math.round(px.num('alter')), o: px.num('octave') } : { ...RHYTHM_PITCH };
          if (el.all('tie').some(x => x.attr.type === 'start')) p.tie = true;
          const old = st.events.findLast(e => e.t === t);
          if (old) { if (old.d === dt) { if (!old.p.some(q => q.s === p.s && q.o === p.o)) old.p.push(p); } else lost.stimmen++; continue; }
          if ((el.str('voice') || '1') !== (main[si] ?? '1') || st.events.some(e => e.t < t + dt && e.t + e.d > t)) { lost.stimmen++; continue; }
          const ev = { id: 'e' + ++score.n, t, d: dt, p: [p] };
          if (dyn[si]) { ev.dyn = dyn[si]; dyn[si] = null; }
          const art = [];
          for (const nt of el.all('notations')) {
            for (const a of nt.get('articulations')?.kids || []) { const n = Object.keys(ART).find(k => ART[k] === a.name); if (n) art.push(n); }
            if (nt.has('fermata')) art.push('fermate');
            for (const s of nt.all('slur')) { const id = si + ':' + (s.attr.number || 1); if (s.attr.type === 'start') slurs.set(id, ev.id); else if (s.attr.type === 'stop' && slurs.has(id)) { st.slurs.push({ id: 's' + ++score.n, a: slurs.get(id), b: ev.id }); slurs.delete(id); } }
          }
          if (art.length) ev.art = art;
          for (const l of el.all('lyric')) {
            const id = l.attr.number || l.attr.name || '1', v = verse(id), text = l.all('text').map(x => x.text).join(' ').trim();
            if (v < MAX_VERSES) putSyllable(ev, v, text ? { s: text.slice(0, 80), c: /begin|middle/.test(l.str('syllabic')) ? '-' : '' } : l.has('extend') ? { s: '', c: '_' } : null);
          }
          st.events.push(ev);
          closeRun(st, run, si, el, t, dt);
        }
      }
    });
    // über den Taktstrich gebundene Noten zu einer Note zusammenfassen
    for (const st of stavesHere) { mergeTies(st, bars); fillHeld(st); }
  });
  const notes = [];
  if (lost.stimmen) notes.push(tn(lost.stimmen, 'Eine Note aus einer weiteren Stimme im selben System wurde weggelassen.', '{n} Noten aus weiteren Stimmen im selben System wurden weggelassen.'));
  if (lost.vorschlag) notes.push(tn(lost.vorschlag, 'Eine Vorschlagsnote wurde weggelassen.', '{n} Vorschlagsnoten wurden weggelassen.'));
  if (lost.schlagzeug) notes.push(tn(lost.schlagzeug, 'Eine Schlagzeugnote wurde weggelassen.', '{n} Schlagzeugnoten wurden weggelassen.'));
  if (lost.akkord) notes.push(tn(lost.akkord, 'Ein Akkordsymbol war nicht lesbar.', '{n} Akkordsymbole waren nicht lesbar.'));
  return { score: clean(score), notes };
}

/** Sammelt aufeinanderfolgende N-tolen-Noten zu Gruppen. */
function closeRun(st, run, si, el, t, d) {
  const tm = el.get('time-modification');
  if (!tm) { run[si] = null; return; }
  const n = tm.num('actual-notes', 3), m = tm.num('normal-notes', 2), base = +Object.keys(TYPE).find(k => TYPE[k] === (tm.str('normal-type') || el.str('type'))) || 8;
  const marks = el.all('notations').flatMap(x => x.all('tuplet').map(y => y.attr.type));
  let r = run[si];
  if (!r || r.n !== n || r.end !== t || marks.includes('start')) r = run[si] = { t, end: t, n, m, unit: WHOLE / base };
  r.end = t + d;
  const sum = r.end - r.t;
  if (marks.includes('stop') || (!marks.length && sum % (m * r.unit) === 0)) { if (sum % m === 0) st.tuplets.push({ id: 't' + r.t + '_' + si, t: r.t, d: sum, n, m }); run[si] = null; }
}
function mergeTies(st, bars) {
  st.events.sort((a, b) => a.t - b.t);
  const edge = new Set(bars.map(b => b.t)), out = [];
  for (const e of st.events) {
    const p = out.at(-1);
    if (p && edge.has(e.t) && p.t + p.d === e.t && p.p.every(q => q.tie) && p.p.length === e.p.length && p.p.every(q => e.p.some(x => x.s === q.s && x.a === q.a && x.o === q.o)) && !st.tuplets.some(r => (e.t >= r.t && e.t < r.t + r.d) || (p.t >= r.t && p.t < r.t + r.d))) {
      p.d += e.d; p.p.forEach(q => { delete q.tie; if (e.p.find(x => x.s === q.s && x.o === q.o)?.tie) q.tie = true; });
      for (const s of st.slurs) { if (s.a === e.id) s.a = p.id; if (s.b === e.id) s.b = p.id; }
      continue;
    }
    out.push(e);
  }
  st.events = out;
}
/** Noten zwischen zwei Silben eines Wortes halten die erste. */
function fillHeld(st) {
  const notes = singable(st);
  for (let v = 0; v < verseCount(st); v++) {
    let open = [], word = false;
    for (const e of notes) { const y = e.ly?.[v]; if (!y) { if (word) open.push(e); continue; } if (y.s) { if (word) for (const x of open) putSyllable(x, v, { s: '', c: '-' }); word = y.c === '-'; open = []; } }
  }
}
function readHarmony(el) {
  const kind = el.str('kind');
  if (kind === 'none') return { c: 'N.C.' };
  const acc = a => (a < 0 ? 'b'.repeat(-a) : '#'.repeat(a)), root = el.get('root');
  if (!root) return null;
  let q = QUALITY[kind], deg = el.all('degree').map(d => [d.num('degree-value'), d.num('degree-alter'), d.str('degree-type')]);
  if (q === undefined) q = el.get('kind')?.attr.text ?? '';
  if (deg.some(d => d[0] === 3 && d[2] === 'subtract')) { const s = deg.find(d => (d[0] === 4 || d[0] === 2) && d[2] === 'add'); q += s ? 'sus' + s[0] : 'no3'; deg = deg.filter(d => d[0] !== 3 && d !== s); }
  for (const [v, a, t] of deg) if (t !== 'subtract') q += (a ? acc(a) : t === 'add' ? 'add' : '') + v;
  const b = el.get('bass'), r = root.str('root-step') + acc(root.num('root-alter'));
  const make = x => parseChord(r + (/^[b#]\d/.test(x) ? `(${x})` : x) + (b ? '/' + b.str('bass-step') + acc(b.num('bass-alter')) : ''));
  let ch = make(q);
  if (!ch.ok) ch = make(QUALITY[kind] ?? '');
  if (!ch.ok) return null;
  const f = el.get('frame'), out = { c: ch.code };
  if (f && f.num('frame-strings') === 6) { const g = [-1, -1, -1, -1, -1, -1]; for (const n of f.all('frame-note')) { const s = 6 - n.num('string'); if (s >= 0 && s < 6) g[s] = n.num('fret'); } if (g.some(v => v >= 0) && g.join() !== (voicings(ch)[0] || []).join()) out.grip = g; }
  return out;
}

/** Entpackt eine .mxl-Datei (ZIP) und liefert den MusicXML-Text. */
export async function unpackMXL(buf) {
  const d = new DataView(buf), u = new Uint8Array(buf), files = new Map();
  let e = buf.byteLength - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Die MXL-Datei ist beschädigt.');
  let p = d.getUint32(e + 16, true);
  for (let i = 0, n = d.getUint16(e + 10, true); i < n; i++) {
    const len = d.getUint16(p + 28, true);
    files.set(new TextDecoder().decode(u.subarray(p + 46, p + 46 + len)), { how: d.getUint16(p + 10, true), size: d.getUint32(p + 20, true), at: d.getUint32(p + 42, true) });
    p += 46 + len + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  const read = async name => {
    const f = files.get(name);
    if (!f) throw new Error('Die MXL-Datei ist unvollständig.');
    const s = f.at + 30 + d.getUint16(f.at + 26, true) + d.getUint16(f.at + 28, true), raw = u.slice(s, s + f.size);
    if (f.how === 0) return new TextDecoder().decode(raw);
    return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
  let main = [...files.keys()].find(n => /\.(musicxml|xml)$/i.test(n) && !n.startsWith('META-INF'));
  if (files.has('META-INF/container.xml')) { const r = parseXML(await read('META-INF/container.xml')).get('container/rootfiles/rootfile'); if (r?.attr['full-path'] && files.has(r.attr['full-path'])) main = r.attr['full-path']; }
  if (!main) throw new Error('In der MXL-Datei steckt keine Partitur.');
  return read(main);
}
