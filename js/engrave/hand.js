// Handschrift für den Stil „Skizze“: schnell mit dünner Feder hingeworfen.
//
// Jedes Zeichen ist eine Folge von Federstrichen. Ein Strich ist eine Punktliste [x, y, x, y, …] in
// Zwischenräumen (y nach unten, Ursprung wie in SMuFL). Beim Zeichnen wird jedes Vorkommen etwas
// anders: verschoben, gedreht, gestaucht, und der Strich läuft am Ende dünn aus.

const NIB = 0.115; // Federbreite

// ---------------------------------------------------------------- Vorlagen

const DIGIT = {
  0: [[0.55, -0.92, 0.12, -0.25, 0.18, 0.62, 0.6, 0.93, 1, 0.35, 0.96, -0.55, 0.62, -0.95, 0.42, -0.86]],
  1: [[0.12, -0.42, 0.52, -0.95], [0.54, -1, 0.44, 0.98]],
  2: [[0.12, -0.5, 0.46, -0.95, 0.88, -0.6, 0.66, 0.02, 0.04, 0.88], [0.02, 0.88, 0.5, 0.74, 1.08, 0.86]],
  3: [[0.14, -0.78, 0.56, -0.95, 0.84, -0.55, 0.4, -0.08], [0.4, -0.08, 0.94, 0.24, 0.74, 0.84, 0.04, 0.8]],
  4: [[0.62, -0.98, 0.06, 0.26], [0.04, 0.26, 1.12, 0.18], [0.82, -0.32, 0.7, 1]],
  5: [[0.3, -0.9, 0.2, -0.1], [0.18, -0.1, 0.72, -0.26, 0.96, 0.32, 0.6, 0.9, 0.04, 0.76], [0.26, -0.88, 1, -0.98]],
  6: [[0.88, -0.98, 0.34, -0.35, 0.1, 0.4, 0.44, 0.92, 0.9, 0.52, 0.6, 0.04, 0.14, 0.36]],
  7: [[0.04, -0.82, 0.98, -0.9], [0.98, -0.9, 0.52, 0.08, 0.36, 1], [0.2, 0.06, 0.84, -0.04]],
  8: [[0.88, -0.66, 0.46, -0.95, 0.16, -0.55, 0.54, -0.05, 0.9, 0.48, 0.5, 0.94, 0.1, 0.5, 0.5, -0.05, 0.9, -0.72]],
  9: [[0.86, -0.52, 0.46, -0.92, 0.1, -0.46, 0.4, -0.06, 0.84, -0.44, 0.8, 0.2, 0.48, 1]],
};
const move = (strokes, dx, dy = 0, k = 1) => strokes.map(s => (s.blob ? { blob: [s.blob[0] * k + dx, s.blob[1] * k + dy, s.blob[2] * k] } : s.map((v, i) => (typeof v === 'string' ? v : v * k + (i % 2 ? dy : dx)))));
const flip = strokes => strokes.map(s => (s.blob ? { blob: [s.blob[0], -s.blob[1], s.blob[2]] } : s.map((v, i) => (i % 2 ? -v : v))));
const dot = (x, y, r) => ({ blob: [x, y, r] });

const LETTER = {
  p: [[0.38, -1.05, 0.02, 0.78], [0.28, -0.72, 0.72, -1.05, 0.94, -0.6, 0.62, -0.06, 0.18, -0.16]],
  m: [[0.04, -0.72, 0.26, -1, 0.16, 0], [0.2, -0.5, 0.56, -1.02, 0.6, -0.55, 0.5, 0], [0.54, -0.5, 0.94, -1.02, 1, -0.45, 1, -0.04, 1.24, -0.16]],
  f: [[1.2, -1.66, 0.9, -1.94, 0.64, -1.3, 0.38, 0.2, 0.1, 0.78, -0.14, 0.5], [0.16, -0.92, 0.98, -1.02]],
  s: [[0.78, -0.88, 0.42, -1.05, 0.22, -0.74, 0.6, -0.4, 0.5, -0.02, 0.04, -0.14]],
  z: [[0.1, -0.94, 0.72, -1], [0.72, -1, 0.04, -0.02], [0.04, -0.02, 0.84, -0.1]],
};
const word = s => { const step = { p: 0.96, m: 1.3, f: 0.94, s: 0.86, z: 0.86 }; let x = 0; return [...s].flatMap(c => { const r = move(LETTER[c], x); x += step[c]; return r; }); };

const FLAG = [0, 0, 0.16, 0.62, 0.78, 1.16, 0.74, 2.1];
const flags = (n, lift) => Array.from({ length: n }, (_, i) => FLAG.map((v, k) => (k % 2 ? v * (n > 1 ? 0.8 : 1) + i * 0.78 - lift : v)));
const HOOK = (x, y) => [x - 0.86, y + 0.14, x - 0.66, y + 0.48, x - 0.24, y + 0.36, x, y];
const smallRest = (n, top) => { const len = 1.75 + (n - 1) * 0.98, s = [[1.06, top, 1.06 - len * 0.31, top + len]]; for (let i = 0; i < n; i++) s.push(HOOK(1.06 - i * 0.98 * 0.31, top + i * 0.98)); return s; };
const FLAT = [[0.1, -1.78, 0.06, 0.62], [0.08, -0.06, 0.48, -0.46, 0.76, -0.12, 0.5, 0.34, 0.04, 0.66]];
const MET = 1.083; // Kopfbreite

const SIGNS = {
  brace: [[0.34, -4, 0.13, -3.5, 0.24, -2.5, 0.02, -2, 0.24, -1.5, 0.13, -0.5, 0.34, 0]],
  repeatDot: [dot(0.2, 0, 0.19)], augmentationDot: [dot(0.17, 0, 0.165)], metAugmentationDot: [dot(0.17, -0.1, 0.17)],
  segno: [[1.52, -2.25, 0.95, -2.62, 0.45, -2.1, 1, -1.42, 1.5, -0.75, 1, -0.2, 0.42, -0.58], [1.95, -2.75, 0.02, 0], dot(0.26, -1.3, 0.15), dot(1.72, -1.5, 0.15)],
  coda: [[1.05, -2.4, 0.42, -1.75, 0.5, -0.85, 1.12, -0.4, 1.74, -1, 1.66, -1.95, 1.1, -2.42, 0.86, -2.3], [1.16, -2.95, 1.04, 0.12], [0, -1.32, 2.2, -1.48]],
  gClef: [[1.28, 0.52, 0.94, 0.12, 1.2, -0.46, 1.78, -0.48, 2.2, 0.12, 1.88, 0.86, 1.12, 1.06, 0.34, 0.6, 0.2, -0.36, 0.74, -1.5, 1.54, -2.45, 1.94, -3.35, 1.64, -4.2, 1.24, -3.7, 1.2, -2.6, 1.48, -0.8, 1.74, 1.2, 1.7, 2.1, 1.14, 2.55, 0.62, 2.2]],
  cClef: [[0.12, -2, 0.08, 2.04], [0.5, -2.04, 0.46, 2], [0.72, -1.45, 1.26, -2, 1.86, -1.45, 1.6, -0.5, 0.7, 0], [0.7, 0, 1.62, 0.5, 1.9, 1.42, 1.28, 2, 0.68, 1.5]],
  fClef: [dot(0.52, 0.06, 0.2), [0.6, 0.12, 0.28, -0.3, 0.76, -0.95, 1.56, -0.76, 1.88, 0.1, 1.52, 1.2, 0.74, 2.1, 0, 2.58], dot(2.36, -0.5, 0.15), dot(2.34, 0.5, 0.15)],
  unpitchedPercussionClef1: [[0.3, -1.05, 0.24, 1.05], [0.42, -1.04, 0.38, 1], [0.94, -1, 0.9, 1.06], [1.06, -1.06, 1.02, 1.02]],
  timeSigCommon: [[1.36, -0.62, 0.86, -0.98, 0.22, -0.42, 0.16, 0.42, 0.74, 0.98, 1.42, 0.56]],
  timeSigPlus: [[0.1, 0, 1, -0.04], [0.56, -0.46, 0.52, 0.44]],
  accidentalFlat: FLAT, accidentalDoubleFlat: [...FLAT, ...move(FLAT, 0.72)],
  accidentalNatural: [[0.14, -1.35, 0.1, 0.64], [0.06, 0.6, 0.7, 0.3], [0.1, -0.34, 0.72, -0.64], [0.68, -0.66, 0.62, 1.34]],
  accidentalSharp: [[0.36, -1.24, 0.26, 1.36], [0.76, -1.38, 0.64, 1.22], [0, -0.24, 1.02, -0.62], [0, 0.62, 1.02, 0.24]],
  accidentalDoubleSharp: [[0.04, -0.46, 0.98, 0.48], [0.96, -0.5, 0.02, 0.46]],
  accidentalParensLeft: [[0.42, -1.12, 0.08, -0.35, 0.1, 0.4, 0.42, 1.12]], accidentalParensRight: [[0.04, -1.12, 0.38, -0.35, 0.36, 0.4, 0.04, 1.12]],
  articStaccatoAbove: [dot(0.16, -0.17, 0.155)], articTenutoAbove: [[0, -0.12, 1.16, -0.17]], articAccentAbove: [[0.02, -0.94, 1.32, -0.5], [1.3, -0.48, 0, -0.06]],
  articMarcatoAbove: [[0, 0, 0.5, -1.08], [0.48, -1.06, 0.98, 0.02]], fermataAbove: [[0.02, 0, 0.34, -0.95, 1.18, -1.32, 2.02, -0.98, 2.36, 0], dot(1.2, -0.26, 0.17)],
  breathMarkComma: [[0.2, -0.95, 0.34, -0.55, 0.1, -0.1]],
  restWhole: [{ bar: [0, 0.2, 1.16, 0.24, 0.36] }], restHalf: [{ bar: [0, -0.2, 1.16, -0.24, 0.36] }],
  restQuarter: [[0.22, -1.5, 0.78, -0.66], [0.8, -0.68, 0.26, 0.02], [0.26, 0, 0.94, 0.86], [0.94, 0.88, 0.42, 0.62, 0.2, 1.06, 0.66, 1.56]],
  rest8th: smallRest(1, -0.72), rest16th: smallRest(2, -0.72), rest32nd: smallRest(3, -1.7), rest64th: smallRest(4, -1.7), rest128th: smallRest(5, -2.68),
  repeat1Bar: [[1.9, -0.95, 0.1, 0.95], dot(0.4, -0.5, 0.17), dot(1.6, 0.5, 0.17)],
  flag8thUp: flags(1, 0), flag16thUp: flags(2, 0), flag32ndUp: flags(3, 0.75), flag64thUp: flags(4, 1.5),
};
SIGNS.gClef8vb = [...SIGNS.gClef, ...move(DIGIT[8], 0.98, 3.4, 0.62)];
SIGNS.fClef8vb = [...SIGNS.fClef, ...move(DIGIT[8], 0.5, 3.4, 0.62)];
SIGNS.timeSigCutCommon = [...SIGNS.timeSigCommon, [0.9, -1.45, 0.72, 1.45]];
for (const n of ['Staccato', 'Tenuto', 'Accent', 'Marcato']) SIGNS[`artic${n}Below`] = flip(SIGNS[`artic${n}Above`]);
SIGNS.fermataBelow = flip(SIGNS.fermataAbove);
for (const n of ['8th', '16th', '32nd', '64th']) SIGNS[`flag${n}Down`] = flip(SIGNS[`flag${n}Up`]);
for (let d = 0; d < 10; d++) { SIGNS['timeSig' + d] = move(DIGIT[d], 0.05, 0, 0.9); SIGNS['tuplet' + d] = move(DIGIT[d], 0.04, -0.62, 0.64); }
Object.assign(SIGNS, { dynamicPiano: word('p'), dynamicPP: word('pp'), dynamicPPP: word('ppp'), dynamicMP: word('mp'), dynamicMF: word('mf'), dynamicForte: word('f'), dynamicFF: word('ff'), dynamicFFF: word('fff'), dynamicSforzato: word('sfz') });
const metStem = [MET - 0.02, -0.2, MET + 0.04, -2.95];
Object.assign(SIGNS, {
  metNoteWhole: [{ head: 'whole' }], metNoteHalfUp: [{ head: 'half' }, metStem], metNoteQuarterUp: [{ head: 'black' }, metStem],
  metNote8thUp: [{ head: 'black' }, metStem, ...move(flags(1, 0), MET + 0.02, -2.95, 0.86)], metNote16thUp: [{ head: 'black' }, metStem, ...move(flags(2, 0), MET + 0.02, -2.95, 0.86)], metNote32ndUp: [{ head: 'black' }, metStem, ...move(flags(3, 0), MET + 0.02, -2.95, 0.8)],
  noteheadBlack: [{ head: 'black' }], noteheadHalf: [{ head: 'half' }], noteheadWhole: [{ head: 'whole' }],
  noteheadSlashHorizontalEnds: [{ bar: [0.1, 0.98, 1.4, -0.98, 0.3] }],
  noteheadSlashWhiteHalf: [[0.06, 0.96, 1.5, -1, 2.06, -0.94, 0.62, 1, 0.02, 0.92]], noteheadSlashWhiteWhole: [[0.06, 0.96, 1.5, -1, 2.4, -0.94, 0.96, 1, 0.02, 0.92]],
});

// Halbachsen, Neigung und Breite der Köpfe
const HEAD = { black: [0.6, 0.29, -0.52], half: [0.6, 0.34, -0.5], whole: [0.78, 0.4, -0.2] };
const headHalf = ([rx, ry, a]) => Math.hypot(rx * Math.cos(a), ry * Math.sin(a));

// ---------------------------------------------------------------- Maße für den Notensatz (250 = ein Zwischenraum, y nach oben)

function measure(strokes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const see = (x, y, r = 0) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
  for (const s of strokes) {
    if (s.blob) see(...s.blob);
    else if (s.bar) { see(s.bar[0], s.bar[1], s.bar[4] / 2 - 0.05); see(s.bar[2], s.bar[3], s.bar[4] / 2 - 0.05); }
    else if (s.head) { const h = HEAD[s.head], w = headHalf(h), v = Math.hypot(h[0] * Math.sin(h[2]), h[1] * Math.cos(h[2])); see(0, -v); see(2 * w, v); }
    else for (let i = 0; i < s.length; i += 2) see(s[i], s[i + 1], 0.03);
  }
  return [x0, y0, x1, y1];
}
const r250 = v => Math.round(v * 250);
export const GLYPHS = {};
for (const [name, strokes] of Object.entries(SIGNS)) {
  const [x0, y0, x1, y1] = measure(strokes);
  GLYPHS[name] = { w: r250(x1), b: [r250(x0), r250(-y1), r250(x1), r250(-y0)] };
}
for (const [name, k] of [['noteheadBlack', 'black'], ['noteheadHalf', 'half']]) { const [rx, ry, a] = HEAD[k], w = headHalf(HEAD[k]), y = ((rx * rx - ry * ry) * Math.sin(-a) * Math.cos(a)) / w; GLYPHS[name].a = { stemUpSE: [r250(2 * w), r250(y)], stemDownNW: [0, r250(-y)] }; }
GLYPHS.noteheadSlashHorizontalEnds.a = { stemUpSE: [r250(1.46), r250(0.9)], stemDownNW: [r250(0.04), r250(-0.9)] };
GLYPHS.noteheadSlashWhiteHalf.a = { stemUpSE: [r250(2.06), r250(0.9)], stemDownNW: [r250(0.04), r250(-0.9)] };
for (const [n, l] of [['8th', 0], ['16th', 0], ['32nd', 0.75], ['64th', 1.5]]) { GLYPHS[`flag${n}Up`].a = { stemUpNW: [0, r250(l)] }; GLYPHS[`flag${n}Down`].a = { stemDownSW: [0, r250(-l)] }; }

// ---------------------------------------------------------------- Feder

/** Glatte Kurve durch Punkte (Catmull-Rom als Bézierstücke). head: Pfad beginnt mit M, sonst mit L. */
function through(P, closed = false, start = 'M') {
  const n = P.length, at = i => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]), d = [start, P[0][0], P[0][1]];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2); d.push('C', b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]); }
  return d;
}
/** Punkte auf der glatten Kurve in etwa gleichen Abständen */
function sample(P, gap) {
  const out = [], n = P.length, at = i => P[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2), k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / gap));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t3))); }
  }
  out.push(P[n - 1]);
  return out;
}
/** Umriss eines Federstrichs, der am Anfang aufsetzt und am Ende dünn ausläuft. */
export function brush(P, w, { gap = 0.42, from = 0.75, to = 0.3 } = {}) {
  const Q = sample(P, gap), n = Q.length, L = [], R = [];
  Q.forEach((q, i) => {
    const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, t = i / (n - 1);
    const h = (w / 2) * Math.min(1, from + t * 6 * (1 - from), to + (1 - t) * 2.6 * (1 - to));
    L.push([q[0] - (dy / l) * h, q[1] + (dx / l) * h]); R.push([q[0] + (dy / l) * h, q[1] - (dx / l) * h]);
  });
  return [...through(L), ...through(R.reverse(), false, 'L'), 'Z'];
}
/** Gefüllter, unregelmäßiger Fleck */
function blob(cx, cy, rx, ry, a, rnd, rough = 0.1, n = 8) {
  const P = [], c = Math.cos(a), s = Math.sin(a), lean = 0.07 * rnd(), turn = rnd();
  for (let i = 0; i < n; i++) { const t = ((i + 0.22 * rnd()) / n) * 2 * Math.PI, k = 1 + rough * rnd() + lean * Math.cos(t + turn * 3), x = rx * k * Math.cos(t), y = ry * k * Math.sin(t); P.push([cx + x * c - y * s, cy + x * s + y * c]); }
  return [...through(P, true), 'Z'];
}
function head(kind, rnd) {
  const [rx0, ry0, a0] = HEAD[kind], cx = headHalf(HEAD[kind]), rx = rx0 * (1 + 0.12 * rnd()), ry = ry0 * (1 + 0.2 * rnd()), a = a0 + 0.2 * rnd(), cy = 0.06 * rnd();
  if (kind === 'black') return blob(cx + 0.03 * rnd(), cy, rx, ry, a, rnd, 0.12, 9);
  // offene Köpfe: eine Schleife, deren Enden sich nicht genau treffen
  const P = [], n = 11, t0 = -2.3 + 0.5 * rnd(), over = 0.35 + 0.3 * rnd(), c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i <= n; i++) { const u = i / n, t = t0 + u * (2 * Math.PI + over), k = 0.93 + 0.13 * u + 0.035 * rnd(), x = rx * k * Math.cos(t), y = ry * k * Math.sin(t); P.push([cx + x * c - y * s, cy + x * s + y * c]); }
  return brush(P, NIB * 1.25, { gap: 0.3, from: 0.7, to: 0.4 });
}

/** Pfad eines Zeichens an der Stelle (x, y), Größe k. rnd liefert Zufallszahlen von −1 bis 1. */
export function handGlyph(name, x, y, k, rnd) {
  const note = name.startsWith('notehead'), big = /Clef|brace|segno|coda/.test(name), out = [];
  const turn = (note ? 0 : big ? 0.05 : 0.075) * rnd(), sx = 1 + (note ? 0 : 0.06) * rnd(), sy = 1 + (note ? 0 : 0.05) * rnd(), skew = (note ? 0 : 0.07) * rnd(), c = Math.cos(turn), s = Math.sin(turn);
  const b = GLYPHS[name].b, mx = (b[0] + b[2]) / 500, my = -(b[1] + b[3]) / 500, amp = big ? 0.06 : 0.045, w = NIB * Math.max(0.75, Math.min(1.15, k ** 0.5)) / k;
  const put = (px, py, j = amp) => { const u = (px - mx) * sx + skew * (py - my) + j * rnd(), v = (py - my) * sy + j * rnd(); return [mx + u * c - v * s, my + u * s + v * c]; };
  for (const q of SIGNS[name]) {
    let d;
    if (q.head) d = head(q.head, rnd);
    else if (q.blob) { const [px, py] = put(q.blob[0], q.blob[1]); d = blob(px, py, q.blob[2] * (1.05 + 0.15 * rnd()), q.blob[2] * (0.85 + 0.15 * rnd()), rnd(), rnd, 0.1, 6); }
    else if (q.bar) { const [ax, ay, bx, by, h] = q.bar; d = brush([put(ax, ay), put((ax + bx) / 2, (ay + by) / 2), put(bx, by)], h * (1 + 0.12 * rnd()), { gap: 0.4, from: 0.7, to: 0.55 }); }
    else { const P = []; for (let i = 0; i < q.length; i += 2) P.push(put(q[i], q[i + 1])); d = brush(P, w * (name === 'accidentalSharp' && q[2] > 0.9 ? 1.35 : 1)); }
    for (const v of d) out.push(v);
  }
  let i = 0;
  return out.map(v => { if (typeof v === 'string') { i = 0; return v; } return i++ % 2 ? y + v * k : x + v * k; });
}

/** Gerader Strich: leicht gebogen, etwas schräg, läuft aus. len·Schräglage bleibt klein, damit Hälse und Balken sich treffen. */
export function handLine(x1, y1, x2, y2, w, u, rnd, loose = 1) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1e-6, dx = (x2 - x1) / len, dy = (y2 - y1) / len, off = Math.min(0.13 * u, len * 0.03) * loose, over = Math.min(0.22 * u, len * 0.05) * loose;
  const a = [x1 - dx * over * rnd() - dy * off * 0.4 * rnd(), y1 - dy * over * rnd() + dx * off * 0.4 * rnd()], b = [x2 + dx * over * (0.4 + rnd()) - dy * off * rnd(), y2 + dy * over * (0.4 + rnd()) + dx * off * rnd()], bow = Math.min(0.12 * u, len * 0.025) * rnd();
  return brush([a, [(a[0] + b[0]) / 2 - dy * bow, (a[1] + b[1]) / 2 + dx * bow], b], w, { gap: len / 2, from: 0.85, to: 0.45 });
}
/** Lange Linie (Notensystem): gleich dick, mit ruhigen Wellen und ungleichen Enden. */
export function handRule(x1, y1, x2, y2, u, rnd) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1e-6, dx = (x2 - x1) / len, dy = (y2 - y1) / len, n = Math.max(2, Math.round(len / (9 * u))), P = [];
  for (let i = 0; i <= n; i++) { const t = (i / n) * len + (i === 0 ? 0.22 * u * rnd() : i === n ? 0.3 * u * (0.3 + rnd()) : u * rnd()), o = 0.085 * u * rnd(); P.push([x1 + dx * t - dy * o, y1 + dy * t + dx * o]); }
  return through(P);
}
/** Bogen in einem Zug */
export function handArc(x1, y1, x2, y2, h, w, rnd) {
  const dx = x2 - x1, p = t => [x1 + dx * t, y1 + (y2 - y1) * t + h * 4 * t * (1 - t) * (0.98 + 0.12 * rnd())], lean = 0.06 * rnd();
  return brush([[x1 + 0.08 * rnd(), y1 + 0.08 * rnd()], p(0.2 + lean), p(0.5 + lean), p(0.8 + lean), [x2 + 0.1 * rnd(), y2 + 0.1 * rnd()]], w, { gap: Math.max(0.5, dx / 7), from: 0.5, to: 0.25 });
}
export const handDot = (x, y, r, rnd) => blob(x, y, r * (1 + 0.14 * rnd()), r * (0.9 + 0.14 * rnd()), rnd(), rnd, 0.1, 6);
