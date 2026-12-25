import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAROLS, EXAMPLES, templates } from '../js/model/beispiele.js';
import { SONGS } from '../js/lieder/weihnachten.js';
import { check } from '../js/model/check.js';
import { singable } from '../js/model/liedtext.js';
import * as S from '../js/model/score.js';
import { parseChord } from '../js/music/chords.js';
import { meterOf } from '../js/music/time.js';
import { layout } from '../js/engrave/layout.js';
import { pageBody } from '../js/engrave/svg.js';
import { STYLES } from '../js/engrave/stile.js';
import { fromFile, toFile } from '../js/io/datei.js';
import { setLang } from '../js/sprache.js';

afterEach(() => setLang('de'));

test('Vorlagen: jede Kennung und jeder Titel nur einmal', () => {
  for (const l of ['de', 'en']) { setLang(l); for (const of of [x => x.id, x => x.title()]) assert.equal(new Set(templates().map(of)).size, EXAMPLES.length + CAROLS.length); }
  for (const x of templates()) assert.equal(x.make().title, x.title(), x.id);
});
test('Weihnachtslieder: Die Takte gehen auf, und nichts wird beanstandet', () => {
  for (const x of CAROLS) {
    const s = x.make(), ms = S.measuresOf(s), ev = s.staves[0].events, end = ms.at(-1).t + ms.at(-1).len;
    assert.ok(ev.every((e, i) => e.t === (i ? ev[i - 1].t + ev[i - 1].d : 0)), x.id + ': Lücke');
    assert.equal(ev.at(-1).t + ev.at(-1).d, end, x.id + ': Ende');
    if (s.pickup) assert.equal(s.pickup + ms.at(-1).len, meterOf(s.time).len, x.id + ': Auftakt und letzter Takt');
    assert.deepEqual(check(s).map(f => f.text), [], x.id);
    assert.deepEqual(s.chords.filter(c => !parseChord(c.c).ok).map(c => c.c), [], x.id);
    assert.equal(s.chords.length > 3, true, x.id);
  }
});
test('Weihnachtslieder: Jede Strophe füllt die Noten, keine Silbe bleibt übrig', () => {
  for (const l of ['de', 'en']) {
    setLang(l);
    CAROLS.forEach((x, i) => {
      const s = x.make(), st = s.staves[0], notes = singable(st), verses = typeof SONGS[i].verses === 'function' ? SONGS[i].verses() : SONGS[i].verses;
      assert.equal(st.wait, undefined, x.id + ': Silben ohne Note');
      verses.forEach((_, v) => { // der gemeinsame Kehrreim steht bei „Lasst uns froh“ nur unter der ersten
        const end = notes.findLastIndex(n => n.ly?.[v]);
        assert.ok(end === notes.length - 1 || (x.id === 'lasst-uns-froh-und-munter-sein' && v && notes[end].ly[0].s === 'freun!'), `${x.id}, Strophe ${v + 1}: endet zu früh`);
      });
    });
  }
});
test('Weihnachtslieder: in jedem Stil auf einer Seite, und beim Sichern geht nichts verloren', () => {
  for (const l of ['de', 'en']) {
    setLang(l);
    for (const x of CAROLS) {
      const s = x.make();
      for (const style of Object.keys(STYLES)) {
        s.page.style = style; const L = layout(s);
        assert.equal(L.pages.length, 1, `${x.id} (${l}, ${style}) braucht mehr als eine Seite`); assert.equal(L.crowded.length, 0, x.id);
        if (l === 'de') assert.doesNotMatch(pageBody(L.pages[0], style), /NaN|undefined/, x.id);
      }
      if (l === 'de') { const f = toFile(s); assert.equal(toFile(fromFile(f)), f, x.id); }
    }
  }
});
test('Weihnachtslieder: Die Herkunft steht auf jedem Blatt und in lizenzen/lieder.md', () => {
  const list = readFileSync(new URL('../lizenzen/lieder.md', import.meta.url), 'utf8');
  for (const x of CAROLS) { const s = x.make(); assert.match(s.composer, /^Melodie: ./, x.id); assert.match(x.from(), /^[A-Z0-9]/, x.id); assert.ok(list.includes(`| ${x.title()} |`), x.title() + ' fehlt in lizenzen/lieder.md'); }
  setLang('en');
  for (const x of CAROLS) { const s = x.make(); assert.match(s.composer, /^Music: ./, x.id); assert.match(s.lyricist, /^(Words: .|$)/, x.id); assert.doesNotMatch([s.composer, s.lyricist, s.tempo.text, x.from()].join(), /Volks|Jahrhundert|gedruckt|Strophe|Fröhlich|Ruhig|Feierlich|\b(aus|nach|um)\b/, x.id); }
});
