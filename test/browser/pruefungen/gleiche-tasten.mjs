// Dieselbe Tastenfolge ohne und mit Klaviatur muss immer dasselbe ergeben, in jedem Reiter
import { open } from '../lib.mjs';
const { b, p, errs } = await open({ w: 1440, h: 900 });
const N = +process.argv[2] || 60, LEN = +process.argv[3] || 40;
const res = await p.evaluate(async ([N, LEN, SEED]) => {
  const { pending } = await import('/js/ui/zeichen.js'), { app, load, select, setMode, step } = await import('/js/ui/app.js'), kl = await import('/js/ui/klaviatur.js'), S = await import('/js/model/score.js'), { EXAMPLES, CAROLS } = await import('/js/model/beispiele.js'), { write } = await import('/js/model/kurzschrift.js'), { closePopover } = await import('/js/ui/dom.js'), { notate } = await import('/js/engrave/notate.js');
  app.prefs.vorspielen = false; const wait = ms => new Promise(r => setTimeout(r, ms));
  let seed = SEED; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); }, pick = l => l[rnd(l.length)];
  const K = (key, o = {}) => ({ key, code: key.startsWith('Arrow') || key.length > 1 ? key : '', ...o });
  const KEYS = [...Array(4).fill(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']).flat().map(k => K(k)), ...['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map(k => K(k, { shiftKey: true })), ...['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map(k => K(k, { ctrlKey: true })), K('ArrowRight', { ctrlKey: true, shiftKey: true }), K('ArrowLeft', { ctrlKey: true, shiftKey: true }),
    ...Array(8).fill(K('Enter')), K('Escape'), K('Escape'), K('Delete'), K('Backspace'), ...'1234560.,#-=+'.split('').map(k => K(k)), ...'cvbnccv'.split('').map(k => K(k, { code: 'Key' + k.toUpperCase() })), K('0'), K('4'), K('3'), K('z', { ctrlKey: true }), K('z', { ctrlKey: true }), K('Z', { ctrlKey: true, shiftKey: true }), K('c', { ctrlKey: true }), K('v', { ctrlKey: true }), K('a', { ctrlKey: true })];
  const pult = document.getElementById('pult');
  const press = k => { pult.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...k })); pult.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, cancelable: true, ...k })); };
  const snap = () => { const order = app.score.staves.flatMap(s => s.events.map(e => e.id)); return JSON.stringify({ st: app.score.staves.map(s => ({ e: s.events.map(e => [e.t, e.d, e.p, e.art, e.ly]), t: s.tuplets.map(r => [r.t, r.d, r.n]), b: s.slurs.map(x => [order.indexOf(x.a), order.indexOf(x.b)]) })), ch: app.score.chords.map(c => [c.t, c.c]), m: app.score.marks, cur: app.cursor, sel: app.sel && [app.sel.ids.map(i => order.indexOf(i)), app.sel.k], c: !!app.chord, tool: { ...app.tool, alter: 0 }, ps: app.kb.ps, last: app.last && order.indexOf(app.last), box: document.getElementById('popover').hidden, undo: app.undo.length, bow: order.indexOf(pending()), arc: !!app.trial?.slur }); };
  const full = () => { const ms = S.measuresOf(app.score); return notate(app.score, ms).every(st => st.every((bar, i) => bar.items.reduce((x, it) => x + it.d, 0) === ms[i].len)); };
  const starts = [() => S.newScore(), () => EXAMPLES[0].make(), () => CAROLS[0].make(), () => { const s = S.newScore({ bars: 3 }); s.staves.push(S.newStaff(s, 'klavier', 'bass')); write(s, 1, '2 C3 G2 | 4 E3 r F3 r | 1 C3'); write(s, 0, '4 C5 D5 E5 F5 | 8 G5 F#5 G#5 A5 4 Bb5 r | 2 C5 C5'); return s; }, () => { const s = S.newScore({ bars: 3 }); write(s, 0, '4 C5 D5 E5 F5 | 8 G5 F#5 G#5 A5 4 Bb5 r | 2 C5 C5'); s.page.view = 'rhythmus'; return s; }];
  const tool0 = structuredClone(app.tool), out = { keys: 0, runs: 0, diff: [], bad: [], used: {} };
  for (let r = 0; r < N; r++) {
    const make = starts[r % starts.length], mode = pick(['noten', 'noten', 'noten', 'zeichen', 'takte', 'akkorde', 'text']), seq = Array.from({ length: LEN }, () => pick(KEYS)), logs = [];
    const start = make(), src = JSON.stringify(start);
    for (const on of [false, true]) {
      kl.toggle(false); closePopover(); setMode('noten'); load(starts[3]()); select([app.score.staves[0].events[0].id]); (await import('/js/ui/eingabe.js')).copy(); load(JSON.parse(src)); // Zwischenablage immer gleich app.undo.length = 0; app.redo.length = 0; app.merge = null; Object.assign(app.tool, structuredClone(tool0));
      if (on) kl.toggle(true);
      setMode(mode); app.cursor = { si: 0, t: 0 }; Object.assign(app.tool, structuredClone(tool0));
      const log = [snap()];
      for (const k of seq) {
        try { press(k); } catch (e) { out.bad.push(['FEHLER', mode, on, k.key, e.message]); }
        if (!document.getElementById('popover').hidden) { log.push('Fenster'); closePopover(); }
        const f = document.querySelector('.silbenfeld'); if (f && !f.hidden) { log.push('Silbe'); (await import('/js/ui/liedtext.js')).close(); }
        log.push(snap()); out.keys++;
        if (!full()) out.bad.push(['Takt nicht voll', mode, on, k.key]);
      }
      let n = 0; while (app.undo.length && n++ < 300) step(true);
      const back = structuredClone(app.score), a = JSON.stringify(back.staves.map(s => [s.events, s.slurs])), z = JSON.stringify(JSON.parse(src).staves.map(s => [s.events, s.slurs])); if (a !== z) out.bad.push(['Rückgängig führt nicht zum Anfang', mode, on]);
      logs.push(log);
    }
    out.runs++;
    const i = logs[0].findIndex((x, j) => x !== logs[1][j]);
    if (i >= 0) out.diff.push({ r, mode, i, keys: seq.slice(Math.max(0, i - 4), i).map(k => (k.ctrlKey ? 'Strg+' : '') + (k.shiftKey ? 'Um+' : '') + k.key).join(' '), ...(() => { const [x, y] = [logs[0][i] || '', logs[1][i] || '']; let j = 0; while (x[j] === y[j] && j < x.length) j++; return { a: x.slice(Math.max(0, j - 90), j + 170), b: y.slice(Math.max(0, j - 90), j + 170) }; })() });
    if (r % 10 === 9) await wait(0);
  }
  // Buchstaben ohne Klaviatur: nichts darf sich ändern, in keinem Reiter
  kl.toggle(false); out.stumm = [];
  for (const mode of ['noten', 'akkorde', 'text', 'zeichen', 'takte']) for (const sel of [false, true]) {
    load(starts[3]()); setMode(mode); app.cursor = { si: 0, t: 3360 }; if (sel) select([app.score.staves[0].events[1].id]);
    const was = snap() + app.kb.on;
    for (const c of 'adefghijklopqrstuwxyzäöü;\'') { press({ key: c, code: /[a-z]/.test(c) ? 'Key' + c.toUpperCase() : c === ';' ? 'Semicolon' : 'Quote' }); press({ key: c.toUpperCase(), code: /[a-z]/.test(c) ? 'Key' + c.toUpperCase() : 'Quote', shiftKey: true }); if (snap() + app.kb.on !== was) { out.stumm.push([mode, sel, c]); break; } }
  }
  return out;
}, [N, LEN, +process.argv[4] || 7]);
console.log(`${res.runs} Folgen, ${res.keys} Tastendrücke, Unterschiede: ${res.diff.length}, Fehler: ${res.bad.length}`);
for (const d of res.diff.slice(0, 3)) { console.log(d.r, d.mode, 'nach', d.keys, '\n  aus:', d.a, '\n  an: ', d.b); }
console.log('Buchstaben ohne Klaviatur ändern etwas in:', JSON.stringify(res.stumm));
console.log([...new Set(res.bad.map(x => x.join(' | ')))].slice(0, 12).join('\n'));
console.log(errs.slice(0, 5).join('\n') || 'keine Fehler'); await b.close();
