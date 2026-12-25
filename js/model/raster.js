// Rasterpositionen für die Eingabe mit der Klaviatur: Stellen, an denen eine Note beginnen oder
// enden kann. Reine Rechnung ohne Oberfläche.
//
// grid: { raster, trip, base }   raster = Teile einer Ganzen (8 = Achtelraster),
//                                trip = Triolen des Notenwerts base statt des geraden Rasters

import { WHOLE } from '../music/time.js';
import { MAX_BARS, measureAt, measuresOf, tupletAt } from './score.js';

const SMALLEST = WHOLE / 64;
export const stepOf = ({ raster, trip, base }) => (trip ? (2 * WHOLE) / base / 3 : WHOLE / raster);

/** Takte bis einschließlich der Zeit t, auch hinter dem Ende des Stücks, dazu immer einer mehr. */
export function measuresTo(score, t) {
  let extra = 1, ms = measuresOf(score, extra);
  while (ms.at(-1).t <= t && ms.length < MAX_BARS) ms = measuresOf(score, ++extra);
  return ms;
}

/** Alle Positionen eines Taktes: Raster ab Taktanfang, dazu Anfang und Ende vorhandener Noten. */
export function stops(staff, m, grid) {
  const R = stepOf(grid), end = m.t + m.len, set = new Set([m.t]);
  for (let t = m.origin + Math.ceil((m.t - m.origin) / R) * R; t < end; t += R) set.add(t);
  for (const r of staff.tuplets) { // in einer Triole zählen nur ihre eigenen Teile
    for (const t of [...set]) if (t > r.t && t < r.t + r.d) set.delete(t);
    for (let j = 0; j <= r.n; j++) set.add(r.t + (j * r.d) / r.n);
  }
  for (const e of staff.events) { set.add(e.t); set.add(e.t + e.d); }
  return [...set].filter(t => t >= m.t && t < end).sort((a, b) => a - b);
}

/** Nächste Position in Richtung dir (−1 oder 1); bar: gleich zum nächsten Taktanfang. */
export function nextStop(score, si, t, dir, grid, bar = false) {
  const staff = score.staves[si], ms = measuresTo(score, t), m = measureAt(ms, t), after = ms[m.i + 1]?.t ?? t;
  if (bar) return dir > 0 ? after : t > m.t ? m.t : ms[m.i - 1]?.t ?? 0;
  const list = stops(staff, m, grid);
  if (dir > 0) return list.find(x => x > t) ?? after;
  return list.findLast(x => x < t) ?? (m.i > 0 ? stops(staff, ms[m.i - 1], grid).at(-1) : t);
}

/** Neue Triole für eine Note an der Stelle t, oder null, wenn keine nötig ist oder keine passt. */
export function groupFor(staff, m, t, { trip, base }) {
  if (!trip || tupletAt(staff, t)) return null;
  const d = (2 * WHOLE) / base, rel = t - m.origin, off = rel % d, start = t - off, end = m.t + m.len, make = a => ({ t: a, d, n: 3, m: 2 });
  const free = !staff.events.some(e => e.p.length && e.t < t && e.t + e.d > start);
  if ((off * 3) % d === 0 && start >= m.t && start + d <= end && free) return make(start);
  return t + d <= end ? make(t) : null;
}

/** Dauer, nachdem das Ende der Note um einen Schritt gewandert ist. big: um einen ganzen Schlag. */
export function resize(score, si, ev, dir, grid, big = false) {
  const r = tupletAt(score.staves[si], ev.t);
  if (r) {
    const u = r.d / r.n, most = r.t + r.d - ev.t;
    if (dir > 0) return Math.min(most, ev.d < u ? Math.min(ev.d * 2, u) : (Math.floor(ev.d / u) + 1) * u);
    return ev.d > u ? (Math.ceil(ev.d / u) - 1) * u : Math.max(ev.d / 2, u / 4);
  }
  const R = big ? WHOLE / 4 : WHOLE / grid.raster, end = ev.t + ev.d, ms = measuresTo(score, end);
  if (dir > 0) {
    const m = measureAt(ms, end), to = Math.min(m.origin + (Math.floor((end - m.origin) / R) + 1) * R, m.t + m.len);
    return ev.d * 2 < to - ev.t && ev.d < R ? ev.d * 2 : to - ev.t;
  }
  const m = measureAt(ms, end - 1), to = Math.max(m.origin + (Math.ceil((end - m.origin) / R) - 1) * R, m.t);
  if (to > ev.t) return to - ev.t;
  return ev.d / 2 >= SMALLEST && Number.isInteger(ev.d / 2) ? ev.d / 2 : ev.d;
}
