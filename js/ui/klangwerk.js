// Verbindet Editor und Klang: Vorspielen einzelner Töne, Abspielen, Mitlaufen auf dem Blatt.

import { app, emit, on } from './app.js';
import { Klang, Spieler } from '../audio/klang.js';
import { ablauf } from '../audio/ablauf.js';
import { findEvent, measureAt } from '../model/score.js';
import { midi } from '../music/pitch.js';
import { parseChord, pianoVoicing } from '../music/chords.js';
import { midiOf, voicings } from '../music/guitar.js';
import { instrument } from '../music/instruments.js';
import { say } from './dom.js';

export const klang = new Klang();
export const spieler = new Spieler(klang);
let warned = false;
const guard = p => p.catch(e => { if (!warned) { warned = true; say(e?.message || 'Der Ton lässt sich gerade nicht starten.'); } });

/** Spielt eine Note oder einen gesetzten Akkord. k = nur dieser Ton. */
export function hearEvent(id, k = null) {
  const f = findEvent(app.score, id);
  if (!f?.ev.p.length || spieler.on) return;
  if (f.staff.clef === 'rhythmus' || (app.prefs.klopfen && app.score.page.view === 'rhythmus')) { guard(klang.preview([76], { sound: 'wood', dur: 0.2 })); return; }
  const inst = instrument(f.staff.inst), ps = k === null ? f.ev.p : [f.ev.p[k]];
  guard(klang.preview(ps.map(midi), { sound: inst.sound, dur: 0.75, strum: inst.sound === 'guitar' && ps.length > 1 ? 0.02 : 0 }));
}
export function hearPitch(p, si = 0) { if (!spieler.on) guard(klang.preview([midi(p)], { sound: instrument(app.score.staves[si].inst).sound, dur: 0.6 })); }
/** Töne einer Klaviatur: hearMidi kurz anspielen, pressKey hält bis klang.release(). */
export function hearMidi(ms, si = 0) { guard(klang.preview(ms, { sound: instrument(app.score.staves[si].inst).sound, dur: 0.6 })); }
export function pressKey(m, sound, vel) { const k = klang.press(m, { sound, ...(vel && { vel }) }); if (k.ready) guard(k.ready); return k; }
/** Spielt einen Akkord so, wie er begleitet wird: mit dem gezeigten Griff oder am Klavier. */
export function hearChord(code, grip = null) {
  if (spieler.on) return;
  const ch = parseChord(code);
  if (!ch.ok || ch.nc) return;
  const g = grip || voicings(ch)[0], guitar = app.prefs.klang === 'guitar' && g;
  guard(klang.preview(guitar ? midiOf(g) : pianoVoicing(ch), { sound: guitar ? 'guitar' : 'piano', dur: 1.8, strum: guitar ? 0.035 : 0, part: 'akkorde', vel: 0.6 }));
}
export function hearGrip(grip) { if (!spieler.on) guard(klang.preview(midiOf(grip), { sound: 'guitar', dur: 1.8, strum: 0.045, part: 'akkorde', vel: 0.6 })); }

let plan = null;
/** what: 'alles' | 'melodie' | 'akkorde'; from: Takt, sonst ab Markierung oder Anfang */
export async function start({ what = app.prefs.was, from, loop = app.prefs.schleife } = {}) {
  const p = app.prefs;
  if (from === undefined) {
    const id = app.sel?.ids[0], c = app.score.chords.find(x => x.id === app.chord), t = id ? findEvent(app.score, id)?.ev.t : c?.t;
    if (t !== undefined) from = measureAt(app.L.measures, t).i;
  }
  plan = ablauf(app.score, { melodie: what !== 'akkorde', akkorde: what !== 'melodie', begleitung: p.begleitung, klang: p.klang, klick: p.klick, vorzaehler: p.vorzaehler, klopfen: p.klopfen && app.score.page.view === 'rhythmus', ...(from ? { from } : {}) });
  if (!plan.notes.some(n => n.part !== 'klick')) { say(what === 'akkorde' ? 'Es sind noch keine Akkorde gesetzt.' : what === 'melodie' ? 'Es sind noch keine Noten gesetzt.' : 'Das Blatt ist noch leer.'); return; }
  try {
    await spieler.play(plan, { loop, onFrame: t => emit('frame', { t, plan }), onEnd: () => emit('stop') });
    emit('play');
  } catch (e) { say(e?.message || 'Der Ton lässt sich gerade nicht starten.'); }
}
export function halt() { spieler.stop(); emit('stop'); }
export const toggle = o => (spieler.on ? halt() : start(o));

export function init() {
  for (const k of ['melodie', 'akkorde']) klang.setVolume(k, app.prefs.laut[k]);
  // Klavierklang im Hintergrund laden, sobald die Seite steht
  const go = () => klang.loadPiano();
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 800);
  on('load', () => spieler.stop());
}
