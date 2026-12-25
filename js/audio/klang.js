// Klangerzeugung mit Web Audio: Klavier aus Aufnahmen, Zupfsaiten berechnet, übrige Instrumente
// aus Schwingungen. Keine Bibliothek, funktioniert ohne Netz.

const PIANO = [33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84, 87, 90, 93, 96, 99];
const hz = m => 440 * 2 ** ((m - 69) / 12);

export class Klang {
  constructor(base = 'assets/piano/') {
    this.base = base;
    this.ctx = null;
    this.samples = new Map();
    this.strings = new Map();
    this.live = new Set();
    this.volume = { melodie: 1, akkorde: 0.8, klick: 0.8 };
  }

  /** Muss einmal aus einer Benutzeraktion heraus aufgerufen werden. */
  async wake() {
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) throw new Error('Dieser Browser kann keinen Ton ausgeben.');
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.build();
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
    return this.ctx;
  }

  build() {
    const c = this.ctx, comp = c.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.18;
    this.master = c.createGain(); this.master.gain.value = 0.85;
    this.master.connect(comp); comp.connect(c.destination);
    // kleiner Raum
    const len = Math.floor(c.sampleRate * 1.5), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let s = 0; for (let i = 0; i < len; i++) { s += 0.35 * (Math.random() * 2 - 1 - s); d[i] = s * Math.exp((-5.5 * i) / len) * (i < 400 ? i / 400 : 1); } }
    const room = c.createConvolver(), wet = c.createGain(); room.buffer = ir; wet.gain.value = 0.22; room.connect(wet); wet.connect(comp);
    this.bus = {};
    for (const k of ['melodie', 'akkorde', 'klick']) { const g = c.createGain(); g.gain.value = this.volume[k]; g.connect(this.master); if (k !== 'klick') g.connect(room); this.bus[k] = g; }
    // Korpus für Zupfinstrumente
    const body = {};
    for (const k of ['melodie', 'akkorde']) {
      const a = c.createBiquadFilter(), b = c.createBiquadFilter(), h = c.createBiquadFilter();
      a.type = 'peaking'; a.frequency.value = 108; a.Q.value = 1.6; a.gain.value = 5;
      b.type = 'peaking'; b.frequency.value = 215; b.Q.value = 1.4; b.gain.value = 3.5;
      h.type = 'highshelf'; h.frequency.value = 4200; h.gain.value = -5;
      a.connect(b); b.connect(h); h.connect(this.bus[k]); body[k] = a;
    }
    this.body = body;
  }

  setVolume(k, v) { this.volume[k] = v; if (this.bus) this.bus[k].gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }

  /** Lädt die Klavieraufnahmen; bis dahin klingt ein berechneter Ersatz. */
  loadPiano(onProgress) {
    this.loading ||= (async () => {
      const OC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
      if (!OC) return;
      const dec = new OC(1, 1, 44100), order = [60, 69, 66, 63, 72, 57, 75, 54, 78, 51, 48, 81, 45, ...PIANO].filter((v, i, a) => a.indexOf(v) === i);
      let next = 0, done = 0;
      const work = async () => {
        while (next < order.length) {
          const m = order[next++];
          try {
            const r = await fetch(`${this.base}${m}.mp3`);
            if (!r.ok) continue;
            const buf = await dec.decodeAudioData(await r.arrayBuffer()), d = buf.getChannelData(0);
            let i = 0; while (i < d.length && Math.abs(d[i]) < 0.004) i++;
            this.samples.set(m, { buf, off: Math.max(0, i / buf.sampleRate - 0.002) });
          } catch { /* Ersatzklang bleibt */ }
          onProgress?.(++done / order.length);
        }
      };
      await Promise.all([work(), work(), work(), work()]);
    })();
    return this.loading;
  }

  /** Spielt einen Ton. when: Zeit im AudioContext, dur in Sekunden. */
  note({ midi, vel = 0.6, sound = 'piano', part }, when, dur) {
    const c = this.ctx, bus = part === 'akkorde' ? 'akkorde' : part === 'klick' ? 'klick' : 'melodie';
    const t = Math.max(when, c.currentTime + 0.002), g = c.createGain(), v = Math.min(1, vel) ** 1.5;
    let end;
    const nodes = [];
    if (sound === 'click') {
      const o = c.createOscillator(); o.frequency.value = midi > 80 ? 1760 : 1175; o.connect(g); g.connect(this.bus.klick);
      g.gain.setValueAtTime(v * 0.9, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.06);
      o.start(t); o.stop(end = t + 0.07); nodes.push(o);
    } else if (sound === 'wood') { // Holzblock
      const o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(), f = midi > 70 ? 920 : 640;
      o.type = 'sine'; o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.02); o2.type = 'triangle'; o2.frequency.value = f * 2.7; g2.gain.value = 0.3;
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.bus[bus]);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 1.3, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
      end = t + 0.15; for (const x of [o, o2]) { x.start(t); x.stop(end); nodes.push(x); }
    } else if (sound === 'piano' && this.samples.size) {
      let best = null; for (const m of this.samples.keys()) if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m;
      const { buf, off } = this.samples.get(best), s = c.createBufferSource(), lp = c.createBiquadFilter();
      s.buffer = buf; s.playbackRate.value = 2 ** ((midi - best) / 12);
      lp.type = 'lowpass'; lp.frequency.value = 1800 + 9000 * v + hz(midi) * 2;
      s.connect(lp); lp.connect(g); g.connect(this.bus[bus]);
      const stop = t + Math.max(0.12, dur);
      g.gain.setValueAtTime(v * 1.9, t); g.gain.setValueAtTime(v * 1.9, stop); g.gain.exponentialRampToValueAtTime(0.0004, stop + 0.28);
      s.start(t, off); s.stop(end = stop + 0.3); nodes.push(s);
    } else if (sound === 'guitar' || sound === 'bass' || sound === 'piano') {
      const s = c.createBufferSource(); s.buffer = this.pluck(midi, sound); s.connect(g); g.connect(sound === 'piano' ? this.bus[bus] : this.body[bus]);
      const stop = t + Math.max(0.15, dur), a = v * (sound === 'bass' ? 1.5 : 1.15);
      g.gain.setValueAtTime(a, t); g.gain.setValueAtTime(a, stop); g.gain.exponentialRampToValueAtTime(0.0005, stop + 0.12);
      s.start(t); s.stop(end = stop + 0.14); nodes.push(s);
    } else end = this.sustain(sound, midi, v, t, dur, g, bus, nodes);
    const voice = { nodes, g, end };
    this.live.add(voice);
    nodes[0].onended = () => { this.live.delete(voice); g.disconnect(); };
    return voice;
  }

  sustain(sound, midi, v, t, dur, g, bus, nodes) {
    const c = this.ctx, f = hz(midi);
    const P = {
      flute: { h: [1, 0.32, 0.1, 0.04, 0.02], a: 0.07, r: 0.12, gain: 0.34, vib: 5, depth: 7, lp: 5200, air: 0.05 },
      reed: { h: [1, 0.05, 0.62, 0.06, 0.36, 0.05, 0.2, 0.03, 0.12, 0.02, 0.07], a: 0.045, r: 0.09, gain: 0.26, vib: 0, lp: 4600 },
      brass: { h: [1, 0.85, 0.7, 0.55, 0.42, 0.32, 0.24, 0.17, 0.12, 0.08], a: 0.05, r: 0.1, gain: 0.17, vib: 5, depth: 5, lp: 2600, sweep: 1 },
      strings: { h: [1, 0.62, 0.45, 0.33, 0.26, 0.2, 0.16, 0.13, 0.1, 0.08, 0.06, 0.05], a: 0.1, r: 0.2, gain: 0.17, vib: 5.6, depth: 9, lp: 3600, twin: 6 },
      voice: { h: [1, 0.72, 0.5, 0.36, 0.26, 0.18, 0.12, 0.09, 0.06], a: 0.09, r: 0.16, gain: 0.34, vib: 5.2, depth: 14, formant: [[720, 6, 1], [1180, 9, 0.6], [2700, 10, 0.22]] },
      organ: { h: [1, 0.8, 0.45, 0.55, 0, 0.3, 0, 0.32], a: 0.015, r: 0.06, gain: 0.17, vib: 0, lp: 6000 },
    }[sound] || { h: [1, 0.4, 0.2], a: 0.02, r: 0.1, gain: 0.3, vib: 0, lp: 5000 };
    const im = new Float32Array(P.h.length + 1), re = new Float32Array(P.h.length + 1);
    P.h.forEach((x, i) => { im[i + 1] = f * (i + 1) < c.sampleRate / 2.2 ? x : 0; });
    const wave = c.createPeriodicWave(re, im), stop = t + Math.max(P.a + 0.04, dur), end = stop + P.r + 0.05, mix = c.createGain();
    for (const det of P.twin ? [-P.twin, P.twin] : [0]) {
      const o = c.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = f; o.detune.value = det;
      if (P.vib) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = P.vib; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(P.depth, t + 0.45); l.connect(d); d.connect(o.detune); l.start(t); l.stop(end); nodes.push(l); }
      o.connect(mix); o.start(t); o.stop(end); nodes.unshift(o);
    }
    if (P.air) { const n = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); n.buffer = this.noise(); n.loop = true; b.type = 'bandpass'; b.frequency.value = Math.min(9000, f * 2.5); b.Q.value = 1.2; a.gain.value = P.air; n.connect(b); b.connect(a); a.connect(mix); n.start(t); n.stop(end); nodes.push(n); }
    if (P.formant) for (const [fr, q, a] of P.formant) { const b = c.createBiquadFilter(), x = c.createGain(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = q / 3; x.gain.value = a * 1.6; mix.connect(b); b.connect(x); x.connect(g); }
    else { const l = c.createBiquadFilter(); l.type = 'lowpass'; const top = Math.min(16000, P.lp + f * 1.5); if (P.sweep) { l.frequency.setValueAtTime(f * 1.2, t); l.frequency.linearRampToValueAtTime(top * (0.5 + v * 0.7), t + 0.07); } else l.frequency.value = top * (0.7 + 0.4 * v); mix.connect(l); l.connect(g); }
    g.connect(this.bus[bus]);
    const a = v * P.gain * 1.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + P.a); g.gain.linearRampToValueAtTime(a * 0.86, Math.max(t + P.a + 0.01, Math.min(stop, t + P.a + 0.25))); g.gain.setValueAtTime(a * 0.86, stop); g.gain.linearRampToValueAtTime(0, stop + P.r);
    return end;
  }
  noise() { if (!this.air) { const b = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.air = b; } return this.air; }

  /** Gezupfte Saite nach Karplus und Strong: Rauschen kreist durch eine leicht dämpfende Schleife. */
  pluck(midi, sound) {
    const id = sound + midi;
    if (this.strings.has(id)) return this.strings.get(id);
    const sr = this.ctx.sampleRate, f = hz(midi), low = Math.max(0, Math.min(1, (76 - midi) / 40));
    const secs = sound === 'bass' ? 3 : 1.6 + 2.2 * low, buf = this.ctx.createBuffer(1, Math.floor(sr * secs), sr);
    buf.getChannelData(0).set(pluckString(f, sr, secs, { bright: sound === 'bass' ? 0.22 : sound === 'piano' ? 0.4 : 0.55, damp: 0.16 + 0.32 * low, t60: sound === 'bass' ? 4 : 1.4 + 3.4 * low, seed: midi }));
    this.strings.set(id, buf);
    return buf;
  }

  /** Lässt alles verstummen. */
  hush(fade = 0.05) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.live) { try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, fade / 3); v.nodes.forEach(n => { try { n.stop(t + fade); } catch { /* schon aus */ } }); } catch { /* egal */ } }
    this.live.clear();
  }

  /** Taste drücken: klingt, bis release() kommt. */
  press(midi, { sound = 'piano', vel = 0.62, part = 'melodie' } = {}) {
    const key = { up: false, voice: null, at: 0, ready: null };
    const start = () => { key.at = this.ctx.currentTime; key.voice = this.note({ midi, vel, sound, part }, key.at + 0.004, 9); if (key.up) this.release(key); };
    if (this.ctx?.state === 'running') start(); else key.ready = this.wake().then(start);
    return key;
  }
  /** Taste loslassen. Auch ein kurzer Tipp klingt lang genug, um ihn zu erkennen. */
  release(key) {
    key.up = true;
    if (!key.voice || key.done) return;
    key.done = true;
    const t = Math.max(this.ctx.currentTime, key.at + 0.24), { g, nodes } = key.voice;
    try { if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(t); else g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.07); for (const n of nodes) n.stop(t + 0.5); } catch { /* schon verklungen */ }
  }

  /** Kurzes Vorspielen: ein oder mehrere Töne sofort, strum = Abstand zwischen den Tönen. */
  async preview(midis, { sound = 'piano', dur = 0.9, vel = 0.62, strum = 0, part = 'melodie' } = {}) {
    await this.wake();
    const t = this.ctx.currentTime + 0.01;
    midis.forEach((m, i) => this.note({ midi: m, vel: vel / Math.max(1, midis.length ** 0.18), sound, part }, t + i * strum, dur));
  }
}

export function pluckString(f, sr, secs, { bright = 0.5, damp = 0.4, t60 = 3, seed = 1 } = {}) {
  const n = Math.floor(sr * secs), out = new Float32Array(n), period = sr / f - damp;
  const N = Math.max(2, Math.floor(period - 0.3)), frac = period - N, C = (1 - frac) / (1 + frac); // Feinstimmung mit Allpass
  let r = seed * 7919 + 13;
  const rnd = () => { r = (r * 16807) % 2147483647; return r / 1073741823.5 - 1; };
  const line = new Float32Array(N), src = new Float32Array(N), pick = Math.max(1, Math.floor(N * 0.17));
  let lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { lp += bright * (rnd() - lp); src[i] = lp; mean += lp; }
  mean /= N;
  for (let i = 0; i < N; i++) line[i] = src[i] - mean - 0.75 * (src[(i - pick + N) % N] - mean); // Zupfstelle
  const g = 10 ** ((-3 * (sr / f)) / (sr * t60));
  let p = 0, prev = 0, ax = 0, ay = 0, peak = 0;
  for (let i = 0; i < n; i++) {
    const x = line[p], y = g * ((1 - damp) * x + damp * prev);
    prev = x;
    ay = C * (y - ay) + ax; ax = y; // Allpass
    line[p] = ay;
    if (++p === N) p = 0;
    out[i] = x;
    if (Math.abs(x) > peak) peak = Math.abs(x);
  }
  const k = peak ? 0.8 / peak : 0, fade = Math.floor(sr * 0.15);
  for (let i = 0; i < n; i++) out[i] *= k * (i > n - fade ? (n - i) / fade : 1);
  return out;
}

/** Spielt einen Ablauf ab und meldet den Fortschritt. */
export class Spieler {
  constructor(klang) { this.klang = klang; this.on = false; }
  async play(plan, { loop = false, onFrame, onEnd } = {}) {
    this.stop();
    const ctx = await this.klang.wake();
    this.on = true;
    this.t0 = ctx.currentTime + 0.12;
    this.plan = plan;
    let next = 0;
    const run = (this.run = {});
    for (const n of plan.notes) if (n.sound === 'guitar' || n.sound === 'bass') this.klang.pluck(n.midi, n.sound); // vorher berechnen
    this.t0 = Math.max(this.t0, ctx.currentTime + 0.08);
    const feed = () => {
      if (this.run !== run) return;
      const until = ctx.currentTime + 0.9;
      for (;;) {
        while (next < plan.notes.length && this.t0 + plan.notes[next].at < until) { const n = plan.notes[next++]; this.klang.note(n, this.t0 + n.at, n.dur); }
        if (next >= plan.notes.length && loop && this.t0 + plan.total < until && plan.total > 0.2) { this.t0 += plan.total - plan.start; next = plan.notes.findIndex(n => n.at >= plan.start - 1e-6); if (next < 0) break; continue; }
        break;
      }
      if (!loop && ctx.currentTime > this.t0 + plan.total + 0.35) { this.stop(false); onEnd?.(); }
    };
    this.timer = setInterval(feed, 120);
    feed();
    const frame = () => { if (this.run !== run) return; onFrame?.(ctx.currentTime - this.t0); this.raf = requestAnimationFrame(frame); };
    this.raf = requestAnimationFrame(frame);
  }
  stop(hush = true) {
    if (!this.on) return;
    this.on = false; this.run = null;
    clearInterval(this.timer); cancelAnimationFrame(this.raf);
    if (hush) this.klang.hush();
  }
}
