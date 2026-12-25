import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import EN from '../js/sprache/en.js';
import { cap, preferred, setLang, t, tn } from '../js/sprache.js';
import { keyName, noteName, pitchName } from '../js/music/pitch.js';
import { beatLabel, countLabels, meterOf, Q, valueName } from '../js/music/time.js';
import { parseChord, roleOf } from '../js/music/chords.js';
import { check, spotName } from '../js/model/check.js';
import { CAROLS, EXAMPLES } from '../js/model/beispiele.js';
import { write, writeChords } from '../js/model/kurzschrift.js';
import * as S from '../js/model/score.js';
import { layout } from '../js/engrave/layout.js';
import { pageBody } from '../js/engrave/svg.js';
import { notate } from '../js/engrave/notate.js';
import { fromMusicXML, toMusicXML } from '../js/io/musicxml.js';

afterEach(() => setLang('de'));

const root = new URL('../js/', import.meta.url), sources = [];
(function walk(dir) { for (const f of readdirSync(new URL(dir, root))) { const p = dir + f; if (statSync(new URL(p, root)).isDirectory()) { if (!/zeichen|sprache/.test(f)) walk(p + '/'); } else if (!/fontdata|hand\.js|sprache\.js/.test(f)) sources.push([p, readFileSync(new URL(p, root), 'utf8')]); } })('');
const strings = src => [...src.replace(/^\s*(\/\/|\*|\/\*).*$/gm, '').matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'"));

test('Das Wörterbuch kennt jeden Text', () => {
  const missing = [];
  // Texte mit Werten stehen in t(), tn() …; feste deutsche Texte erkennt man an Umlauten, Anführungszeichen oder Satzpunkten
  const fine = /^(aeiouyäöü.*|[ÖÄß„]|Takt |[a-z]+[äöü]?[a-z]* ?|Zweiunddreißigstel|Schrift fehlt)$/;
  for (const [file, src] of sources) for (const s of strings(src)) if (!Object.hasOwn(EN, s) && !fine.test(s) && (/[äöüÄÖÜß„]/.test(s) || /\{\w+\}/.test(s) || /^[A-ZÄÖÜ][^<>=]*[a-z]{3}[^<>=]* [^<>=]+[.…]$/.test(s)) && !/^[mM\d\s.,-]*$|--/.test(s)) missing.push(`${file}: ${s}`);
  assert.deepEqual(missing, []);
  const html = readFileSync(new URL('../index.html', root), 'utf8').split('<body>')[1].replace(/<div class="wahl sprache"[\s\S]*?<\/div>|<svg[\s\S]*?<\/svg>|<script[\s\S]*?<\/script>/g, '');
  for (const m of html.matchAll(/(?:title|aria-label)="([^"]+)"|>([^<>]*\p{L}[^<>]*)</gu)) assert.ok(Object.hasOwn(EN, (m[1] || m[2]).trim()), 'index.html: ' + (m[1] || m[2]));
});
test('Einträge: gleiche Platzhalter, keine Überbleibsel, nichts wird zweimal übersetzt', () => {
  const all = sources.map(s => s[1]).join('\n') + readFileSync(new URL('../index.html', root), 'utf8'), slots = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [de, en] of Object.entries(EN)) {
    if (!de.startsWith('Ton spielen')) assert.equal([...new Set(slots(en).split(','))].join(), [...new Set(slots(de).split(','))].join(), de);
    assert.ok(all.includes(de) || all.includes(de.replace(/'/g, "\\'")), 'unbenutzt: ' + de);
    assert.equal(EN[en] ?? en, en, `„${en}“ ist selbst ein Schlüssel`);
    assert.doesNotMatch(en, /[äöüÄÖÜß„]/, de);
  }
});
test('Sprache wählen, einsetzen, Mehrzahl', () => {
  assert.equal(preferred(['de-AT', 'en']), 'de'); assert.equal(preferred(['fr', 'de']), 'de'); assert.equal(preferred(['en-US']), 'en'); assert.equal(preferred(['ja']), 'en'); assert.equal(preferred(undefined), 'en');
  assert.equal(t('Seite {n}', { n: 2 }), 'Seite 2'); assert.equal(tn(1, 'Eine Anmerkung', '{n} Anmerkungen'), 'Eine Anmerkung'); assert.equal(cap('c′'), 'c′');
  setLang('en');
  assert.equal(t('Seite {n}', { n: 2 }), 'Page 2'); assert.equal(tn(3, 'Eine Anmerkung', '{n} Anmerkungen'), '3 remarks'); assert.equal(cap('bar 3'), 'Bar 3'); assert.equal(t('constructor'), 'constructor');
});
test('Englische Ton-, Tonart- und Notennamen', () => {
  setLang('en');
  assert.deepEqual([[6, 0, 4], [6, -1, 4], [3, 1, 5], [0, 0, 4], [2, -1, 2]].map(([s, a, o]) => pitchName({ s, a, o })), ['B4', 'B♭4', 'F♯5', 'C4', 'E♭2']);
  assert.equal(noteName({ s: 6, a: -1 }), 'B♭');
  assert.deepEqual([[0, 'dur'], [0, 'moll'], [-2, 'dur'], [3, 'moll'], [-3, 'dur']].map(([f, mode]) => keyName({ f, mode })), ['C major', 'A minor', 'B♭ major', 'F♯ minor', 'E♭ major']);
  assert.deepEqual([[4, 0], [4, 1], [16, 0], [2, 2]].map(([base, dots]) => valueName({ base, dots })), ['quarter note', 'dotted quarter note', 'sixteenth note', 'double-dotted half note']);
  const m = meterOf({ num: 4, den: 4 });
  assert.deepEqual([0, Q / 4, Q / 2, (3 * Q) / 4].map(x => beatLabel(m, Q + x)), ['2', '2e', '2&', '2a']);
  assert.equal(beatLabel(meterOf({ num: 6, den: 8 }), Q / 2), '1 (2nd eighth)');
  assert.equal(roleOf(parseChord('Am'), 64), 'fifth');
  assert.match(parseChord('Xy').error, /^“Xy” does not start with a root note/); setLang('de'); assert.match(parseChord('Xy').error, /^„Xy“ beginnt nicht/);
});
test('Zählen: 1 e + e und 1 e & a', () => {
  const s = S.newScore({ bars: 1 }); write(s, 0, '16 C5 C5 C5 C5'); const ms = S.measuresOf(s), labels = () => countLabels(ms[0], notate(s, ms)[0][0].items).filter(c => !c.quiet).map(c => c.label).join(' ');
  assert.equal(labels(), '1 e + e'); setLang('en'); assert.equal(labels(), '1 e & a');
});
test('Prüfung und Beispiele auf Englisch', () => {
  setLang('en');
  const s = S.newScore({ bars: 4 }); write(s, 0, '4 C2 D5 E5 F5 | 4 G#5 C5 r r'); writeChords(s, 'Quatsch | C'); S.setMark(s, 1, { start: true }); s.staves[0].wait = { 0: 'more' };
  const texts = check(s).map(f => f.text + ' ' + (f.fix?.label || ''));
  assert.ok(texts.some(x => /^Bar 1: C2 is below the range of this instrument/.test(x)) || s.staves[0].inst === 'klavier', texts.join('\n'));
  assert.ok(texts.some(x => x.startsWith('Bar 1: Unknown part') || x.startsWith('Bar 1: “Quatsch” does not')), texts.join('\n')); assert.ok(texts.some(x => x.startsWith('Verse 1: the syllable “more” still needs a note.')), texts.join('\n'));
  assert.equal(spotName(S.measuresOf(s)[0], Q), 'bar 1, beat 2');
  for (const e of EXAMPLES) {
    const x = e.make(), all = JSON.stringify([x.title, x.subtitle, x.composer, x.tempo.text, x.staves.map(st => st.events.map(ev => ev.ly))]);
    assert.doesNotMatch(all, /[äöüß]|Traditionell|Volkslied|Ruhig|Takte/, e.id); assert.deepEqual(check(x).map(f => f.text), [], e.id); assert.equal(x.staves[0].wait, undefined);
    assert.doesNotMatch(pageBody(layout(x).pages[0], x.page.style), /NaN|undefined/);
  }
  const night = CAROLS[0].make(); assert.equal(night.title, 'Silent Night'); assert.ok(night.staves[0].events.every(ev => ev.ly?.length === 3), 'jede Note hat alle Strophen');
  S.setMark(night, 3, { tocoda: true }); const xml = toMusicXML(night); assert.match(xml, /<words font-weight="bold">To Coda</); assert.match(xml, /<part-name>Piano</); assert.ok(fromMusicXML(xml).score.marks[3].tocoda);
});
