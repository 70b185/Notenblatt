import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/model/score.js';
import { dropVerse, flow, parseText, putSyllable, setVerse, singable, toText, verseCount, verseText } from '../js/model/liedtext.js';
import { hyphenate, hyphenateText, isEnglish } from '../js/model/silben.js';
import { pitchOf, write } from '../js/model/kurzschrift.js';
import { fromFile, toFile } from '../js/io/datei.js';
import { fromMusicXML, toMusicXML } from '../js/io/musicxml.js';
import { layout } from '../js/engrave/layout.js';
import { Q } from '../js/music/time.js';

const under = (st, v = 0) => singable(st).map(e => { const y = e.ly?.[v]; return y ? y.s + y.c : '·'; }).join(' ');

test('Text zerlegen und wieder zusammensetzen', () => {
  assert.deepEqual(parseText('Stil-le Nacht,'), [{ s: 'Stil', c: '-' }, { s: 'le', c: '' }, { s: 'Nacht,', c: '' }]);
  assert.deepEqual(parseText('Glo--ri-a_ * so~o'), [{ s: 'Glo', c: '-' }, { s: '', c: '-' }, { s: 'ri', c: '-' }, { s: 'a', c: '' }, { s: '', c: '_' }, { skip: true }, { s: 'so o', c: '' }]);
  for (const t of ['Stil-le Nacht, hei-li-ge Nacht!', 'Glo---ri-a in ex-cel-sis De-o__', '* * Hal-lo * Welt', 'so~o Stil-']) assert.equal(toText(parseText(t)), t);
});
test('Text verteilen, Überschuss wartet und rückt auf neue Noten nach', () => {
  const s = S.newScore({ bars: 4 }); write(s, 0, '4 C5 D5 E5 r');
  const st = s.staves[0];
  setVerse(st, 0, 'Al-les schläft, ein-sam wacht');
  assert.equal(under(st), 'Al- les schläft,'); assert.equal(st.wait[0], 'ein-sam wacht');
  assert.equal(verseText(st, 0), 'Al-les schläft, ein-sam wacht');
  S.place(s, 0, { t: 4 * Q }, { base: 4, dots: 0 }, [pitchOf('F5')]); flow(st);
  assert.equal(under(st), 'Al- les schläft, ein-'); assert.equal(st.wait[0], 'sam wacht');
  S.removeEvent(s, st.events.at(-1).id); flow(st);
  assert.equal(verseText(st, 0), 'Al-les schläft, ein-sam wacht', 'Silbe der gelöschten letzten Note wartet wieder');
  write(s, 0, '4 F5 G5 A5', 4 * Q); flow(st);
  assert.equal(st.wait, undefined);
  assert.equal(under(st), 'Al- les schläft, ein- sam wacht');
});
test('Silben bleiben bei ihrer Stelle, wenn die Note ersetzt oder verlängert wird', () => {
  const s = S.newScore({ bars: 2 }); write(s, 0, '4 C5 D5 E5'); const st = s.staves[0];
  setVerse(st, 0, 'eins zwei drei'); setVerse(st, 1, 'a b c');
  const id = S.place(s, 0, { t: Q }, { base: 8, dots: 0 }, [pitchOf('A5')]).id;
  assert.equal(under(st), 'eins zwei drei'); assert.equal(under(st, 1), 'a b c');
  S.relength(s, id, S.staffWithout(st, id), { t: Q }, Q); assert.equal(under(st), 'eins zwei drei');
  assert.equal(verseCount(st), 2); dropVerse(st, 0); assert.equal(under(st), 'a b c'); assert.equal(verseCount(st), 1);
});
test('Kopieren nimmt den Text mit, wartender Text geht vor', () => {
  const s = S.newScore({ bars: 4 }); write(s, 0, '4 C5 D5 E5 F5'); const st = s.staves[0];
  setVerse(st, 0, 'la le li lo'); const clip = S.copyRange(s, 0, 0, 4 * Q);
  S.pasteRange(s, 0, 4 * Q, clip); flow(st); assert.equal(under(st), 'la le li lo la le li lo');
  setVerse(st, 0, 'la le li lo lu wei-ter im Text'); assert.equal(st.wait[0], 'Text');
  S.pasteRange(s, 0, 8 * Q, clip); flow(st); assert.equal(under(st), 'la le li lo lu wei- ter im Text · · ·'); assert.equal(st.wait, undefined);
});
test('Herübergebundene Noten bekommen keine eigene Silbe', () => {
  const s = S.newScore({ bars: 1 }); write(s, 0, '4 C5~ 8 C5 D5 E5'); const st = s.staves[0];
  assert.equal(singable(st).length, 3); setVerse(st, 0, 'la le lu'); assert.equal(under(st), 'la le lu'); assert.equal(st.events[1].ly, undefined);
});
test('Deutsche Silbentrennung', () => {
  const list = 'Stil-le hei-li-ge schläft ein-sam trau-te hoch-hei-li-ge hol-der Kna-be lo-cki-gen Haar himm-li-scher Ruh Was-ser Kas-ten ma-chen Zu-cker wa-schen Stra-ße Feu-er Bau-er Him-mel-reich Hand-schrift Jung-frau A-bend-stern ver-eint er-in-nern un-end-lich sin-gen En-gel Quel-le Weih-nacht Ap-fel Fens-ter Schwes-ter ü-ber Lie-be ru-hig Baum'.split(' ');
  for (const w of list) assert.equal(hyphenate(w.replace(/-/g, '')), w);
  assert.equal(hyphenateText('„Alles schläft,\neinsam wacht“'), '„Al-les schläft,\nein-sam wacht“');
  assert.equal(hyphenate('hei-lige'), 'hei-lige', 'schon Getrenntes bleibt');
});
test('Englische Silbentrennung', () => {
  const list = `lov-er lov-ing loved some-times to-night to-mor-row ev-ery-thing for-ev-er riv-er won-der-ful bro-ken heart dream-ing star-light rain-bow win-dow fol-low ba-by sto-ry hap-py hap-pi-er
    lit-tle ta-ble gen-tle peo-ple an-gel moth-er an-oth-er to-geth-er chil-dren sev-en a-way a-gain be-tween be-cause be-lieve be-yond re-mem-ber na-tion ques-tion spe-cial mu-sic si-lent vi-o-lin beau-ti-ful
    lone-ly care-ful move-ment sing-ing run-ning call-ing go-ing twin-kling want-ed kissed ros-es called eyes fire high-er flow-er moun-tain lan-guage mil-lion could-n't don't butter-fly`.replace('butter-fly', 'but-ter-fly').split(/\s+/);
  for (const w of list) assert.equal(hyphenate(w.replace(/-/g, ''), true), w);
  assert.equal(hyphenateText('Silent night, holy night, all is calm'), 'Si-lent night, ho-ly night, all is calm');
  assert.ok(isEnglish('Amazing grace, how sweet the sound')); assert.ok(!isEnglish('Alle meine Entchen schwimmen auf dem See')); assert.ok(isEnglish('la la la', true)); assert.ok(!isEnglish('la la la'));
});
test('Datei und MusicXML behalten Strophen, Haltezeichen und wartenden Text', () => {
  const s = S.newScore({ title: 'Lied', bars: 3 }); write(s, 0, '4 C5 D5 E5 F5 | 8 G5 A5 B5 C6 4 r D5 | 1 C5'); const st = s.staves[0];
  setVerse(st, 0, 'Glo--ri-a_ in ex-cel-sis De-o noch mehr'); setVerse(st, 1, '* Zwei-te <Stro-phe> & mehr');
  assert.deepEqual(fromFile(toFile(s)).staves[0].events, st.events); assert.deepEqual(fromFile(toFile(s)).staves[0].wait, st.wait);
  const xml = toMusicXML(s), back = fromMusicXML(xml);
  assert.deepEqual(back.notes, []);
  assert.equal(under(back.score.staves[0]), under(st)); assert.equal(under(back.score.staves[0], 1), under(st, 1));
  assert.match(xml, /<lyric number="1"><syllabic>begin<\/syllabic><text>Glo<\/text><\/lyric>/); assert.match(xml, /<syllabic>end<\/syllabic><text>a<\/text><extend type="start"\/>/);
  const bad = JSON.parse(toFile(s)); bad.staves[0].events[0].ly = [{ s: 5, c: 'x' }, 'nein', { s: 'x'.repeat(500), c: '-' }]; bad.staves[0].wait = { 9: 'x', 0: 7 };
  const ok = fromFile(JSON.stringify(bad)).staves[0]; assert.ok(ok.events[0].ly[2].s.length <= 80); assert.equal(ok.wait, undefined);
});
test('Lange Silben machen Platz und stoßen in keinem Stil aneinander', () => {
  for (const style of ['klassisch', 'modern', 'jazz', 'skizze']) for (const view of ['noten', 'rhythmus']) {
    const s = S.newScore({ bars: 4 }); Object.assign(s.page, { style, view }); write(s, 0, '16 C5 D5 E5 F5 G5 A5 B5 C6 8 D5 E5 F5 G5 | 4 C5 D5 E5 F5');
    setVerse(s.staves[0], 0, 'Schlummert schwarze Schlangen schlängeln schnell schluchzend Straßenbahnen schrecklich strickt schwankt Strumpf schlau eins zwei drei vier');
    for (const sys of layout(s).systems) {
      assert.ok(sys.texts.length >= 4, `${style} ${view}: ${sys.texts.length}`);
      for (let i = 1; i < sys.texts.length; i++) assert.ok(sys.texts[i].x0 >= sys.texts[i - 1].x1 + 0.3, `${style} ${view}: Silbe ${i} zu eng`);
    }
  }
});
