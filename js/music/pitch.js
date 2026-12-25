// Tonhöhen, Tonarten und Tonnamen.
//
// Eine Tonhöhe ist { s, a, o }:
//   s  Stammton 0–6 (C D E F G A H)
//   a  Vorzeichen −2 … 2 (𝄫 ♭ ♮ ♯ 𝄪)
//   o  Oktave, wissenschaftlich gezählt (c′ liegt in Oktave 4)

import { isEN } from '../sprache.js';

export const SEMI = [0, 2, 4, 5, 7, 9, 11];
const FIFTH_OF_STEP = [0, 2, 4, -1, 1, 3, 5];
const STEP_OF_FIFTH = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E H
export const mod = (n, m) => ((n % m) + m) % m;

/** Fortlaufende Nummer des Stammtons, unabhängig vom Vorzeichen. */
export const dia = p => p.o * 7 + p.s;
export const midi = p => 12 * (p.o + 1) + SEMI[p.s] + p.a;
export const fromDia = (d, a = 0) => ({ s: mod(d, 7), a, o: Math.floor(d / 7) });
export const samePitch = (p, q) => p.s === q.s && p.a === q.a && p.o === q.o;

/** Platz in der Quintenkette: F = −1, C = 0, G = 1, … */
export const fifthIndex = p => FIFTH_OF_STEP[p.s] + 7 * p.a;
export const fromFifth = f => ({ s: STEP_OF_FIFTH[mod(f + 1, 7)], a: Math.floor((f + 1) / 7) });

/** Vorzeichen, das die Tonart einem Stammton gibt. fifths > 0: Kreuze, < 0: Be. */
export function keyAlter(fifths, step) {
  const i = STEP_OF_FIFTH.indexOf(step);
  if (fifths > 0) return i < fifths ? 1 : 0;
  if (fifths < 0) return 6 - i < -fifths ? -1 : 0;
  return 0;
}

/** Stammtöne der Vorzeichnung in der üblichen Reihenfolge. */
export function keySteps(fifths) {
  return fifths >= 0 ? STEP_OF_FIFTH.slice(0, fifths) : STEP_OF_FIFTH.slice().reverse().slice(0, -fifths);
}

const MAJOR = ['Ces', 'Ges', 'Des', 'As', 'Es', 'B', 'F', 'C', 'G', 'D', 'A', 'E', 'H', 'Fis', 'Cis'];
const MINOR = ['as', 'es', 'b', 'f', 'c', 'g', 'd', 'a', 'e', 'h', 'fis', 'cis', 'gis', 'dis', 'ais'];
/** Name der Tonart: a-Moll, B-Dur; englisch A minor, B♭ major */
export const keyName = k => (isEN() ? letterName(tonicOf(k)) + (k.mode === 'moll' ? ' minor' : ' major') : k.mode === 'moll' ? MINOR[k.f + 7] + '-Moll' : MAJOR[k.f + 7] + '-Dur');
export const keySignText = f => (f === 0 ? '' : Math.abs(f) + ' ' + (f > 0 ? '♯' : '♭'));
/** Grundton der Tonart als { s, a }. */
export const tonicOf = k => fromFifth(k.f + (k.mode === 'moll' ? 3 : 0));

/** Tonname ohne Oktave: Fis, B, H, Es …; englisch F♯, B♭, B, E♭ */
export function noteName({ s, a }) {
  if (isEN()) return letterName({ s, a });
  const base = 'CDEFGAH'[s];
  if (a === 0) return base;
  if (a > 0) return base + 'is'.repeat(a);
  if (a === -1) return s === 6 ? 'B' : s === 2 || s === 5 ? base + 's' : base + 'es';
  return s === 2 ? 'Eses' : s === 5 ? 'Ases' : base + 'eses';
}

/** Tonname mit Oktavlage: fis″, c′, A, ₁H …; englisch F♯5, C4, A2, B1 */
export function pitchName(p) {
  const n = noteName(p);
  if (isEN()) return n + p.o;
  if (p.o >= 3) return n.toLowerCase() + ['', '′', '″', '‴', '⁗', '⁗′', '⁗″'][Math.min(6, p.o - 3)];
  return p.o === 2 ? n : (p.o === 1 ? '₁' : '₂') + n;
}

const SIGN = { '-2': '♭♭', '-1': '♭', 0: '', 1: '♯', 2: '♯♯' };
/** Name in Buchstaben für Akkorde: international (B, B♭) oder deutsch (H, B). */
export function letterName({ s, a }, naming = 'int') {
  if (naming === 'de' && s === 6) return a === -1 ? 'B' : 'H' + SIGN[a];
  return 'CDEFGAB'[s] + SIGN[a];
}

/**
 * Verschiebt eine Tonhöhe. df = Schritte in der Quintenkette, semis = Halbtöne;
 * beide müssen denselben Abstand meinen (semis ≡ 7·df mod 12).
 */
export function transpose(p, df, semis) {
  let f = fifthIndex(p) + df;
  while (f > 13) f -= 12; // höchstens ein Doppelkreuz auf F
  while (f < -9) f += 12; // höchstens ein Doppel-Be auf H
  const { s, a } = fromFifth(f);
  const o = Math.round((midi(p) + semis - a - SEMI[s]) / 12) - 1;
  return { ...p, s, a, o };
}

/** Halbtonschritte für df Quinten, möglichst nah: −5 … +6. */
export function nearestSemis(df) {
  const m = mod(7 * df, 12);
  return m > 6 ? m - 12 : m;
}

/** Dieselbe Taste anders geschrieben, oder null. */
export function respell(p, df) {
  const f = fifthIndex(p) + df;
  if (f < -15 || f > 19) return null;
  const { s, a } = fromFifth(f);
  const o = (midi(p) - a - SEMI[s]) / 12 - 1;
  return Number.isInteger(o) ? { ...p, s, a, o } : null;
}
