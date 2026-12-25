import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pluckString } from '../js/audio/klang.js';

/** Grundfrequenz aus der Autokorrelation. */
function pitch(x, sr, guess) {
  const a = Math.floor(sr * 0.08), n = 8192, lo = Math.floor(sr / (guess * 1.06)), hi = Math.ceil(sr / (guess * 0.94));
  const r = [];
  for (let l = lo - 1; l <= hi + 1; l++) { let s = 0; for (let i = 0; i < n; i++) s += x[a + i] * x[a + i + l]; r.push(s); }
  let k = 1; for (let i = 1; i < r.length - 1; i++) if (r[i] > r[k]) k = i;
  const d = (r[k - 1] - r[k + 1]) / (2 * (r[k - 1] - 2 * r[k] + r[k + 1]));
  return sr / (lo - 1 + k + d);
}
test('Zupfsaite ist sauber gestimmt und klingt aus', () => {
  for (const sr of [44100, 48000]) for (const m of [40, 45, 50, 55, 59, 64, 69, 76, 83, 88]) {
    const f = 440 * 2 ** ((m - 69) / 12), low = Math.max(0, Math.min(1, (76 - m) / 40));
    const x = pluckString(f, sr, 1.6, { bright: 0.55, damp: 0.16 + 0.32 * low, t60: 1.4 + 3.4 * low, seed: m });
    const cents = 1200 * Math.log2(pitch(x, sr, f) / f);
    assert.ok(Math.abs(cents) < 5, `MIDI ${m} bei ${sr} Hz: ${cents.toFixed(1)} Cent`);
    const rms = (a, b) => Math.sqrt(x.slice(a, b).reduce((s, v) => s + v * v, 0) / (b - a));
    assert.ok(rms(sr * 1.2, sr * 1.3) < rms(sr * 0.05, sr * 0.15));
    assert.ok(x.every(v => Number.isFinite(v) && Math.abs(v) <= 0.801));
  }
});
