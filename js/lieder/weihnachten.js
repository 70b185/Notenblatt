// Weihnachtslieder zum Öffnen, Singen und Bearbeiten.
//
// Nur Gemeinfreies: Melodien und Texte sind mehr als hundert Jahre alt. Woher sie stammen, wann sie gedruckt wurden
// und wann die Urheber lebten, steht in lizenzen/lieder.md. Die Akkorde gehören zu diesem Projekt.
// Nur bei „Es ist ein Ros entsprungen“ (Michael Praetorius, 1609) und „Fröhliche Weihnacht überall“ (Druck von 1882)
// folgen sie einem alten Satz.
//
// Kurzschrift wie in kurzschrift.js, dazu gilt: Die Vorzeichen der Tonart kommen von selbst (in D-Dur ist F4 ein Fis),
// n löst auf, # und b stehen nur vor abweichenden Tönen. Akkorde: je Takt gleich große Teile, % heißt „weiter so“.
// Text wie im Editor: - trennt Silben, jedes weitere - oder _ hält eine Note länger, * lässt eine Note aus.
// Texte in anderen Anführungszeichen als '…' sind Liedtext und werden nicht übersetzt.

import { setVerse, singable } from '../model/liedtext.js';
import { newScore, setMark, setPickup, toggleSlur } from '../model/score.js';
import { write, writeChords } from '../model/kurzschrift.js';
import { keyAlter } from '../music/pitch.js';
import { meterOf, valueTicks } from '../music/time.js';
import { isEN, t } from '../sprache.js';

/** Trägt die Vorzeichen der Tonart ein. */
const keyed = (text, f) => text.replace(/([A-G])(##|bb|[#bn])?(\d)/g, (_, s, a, o) => s + (a === 'n' ? '' : a || { 1: '#', '-1': 'b' }[keyAlter(f, 'CDEFGAB'.indexOf(s))] || '') + o);

/** Bindebögen über alle Noten, die eine Silbe der ersten Strophe trägt (außer bei sehr langen Läufen) */
function melismas(s) {
  const st = s.staves[0], notes = singable(st);
  notes.forEach((e, i) => {
    if (!e.ly?.[0]?.s) return;
    let j = i;
    while (notes[j + 1]?.ly?.[0] && !notes[j + 1].ly[0].s) j++;
    if (j > i && j - i < 8) toggleSlur(s, e.id, notes[j].id);
  });
}

function build(x) {
  const [f, mode = 'dur'] = x.key, [num, den] = x.time, [bpm, base, dots, text] = x.tempo(), bars = x.notes.split('|').length, up = x.pickup || 0;
  const s = newScore({
    title: x.title(), composer: t('Melodie: {von}', { von: x.music() }), lyricist: x.words ? t('Text: {von}', { von: x.words() }) : '',
    key: { f, mode }, time: { num, den }, bars: bars - (up ? 1 : 0), tempo: { bpm, base, dots, text },
  });
  Object.assign(s.page, { grips: 'anfang', ...x.page }); // so eingestellt, dass jedes Lied in allen Stilen auf eine Seite passt
  if (up) setPickup(s, up);
  write(s, 0, keyed(x.notes, f));
  writeChords(s, x.chords);
  (typeof x.verses === 'function' ? x.verses() : x.verses).forEach((text, v) => setVerse(s.staves[0], v, text));
  melismas(s);
  for (const [bar, mark] of Object.entries(x.marks || {})) setMark(s, +bar, mark);
  if (up) setMark(s, bars - 1, { len: meterOf(s.time).len - up }); // Auftakt und letzter Takt ergeben zusammen einen
  return s;
}
const hold = n => '-'.repeat(n + 1); // eine Silbe über n weitere Noten

const Q = valueTicks(4), E = valueTicks(8);
const SONGS = [
  // ---------------------------------------------------------------- deutsche Lieder
  {
    id: 'stille-nacht', group: () => (isEN() ? 'int' : 'de'), title: () => t('Stille Nacht'), music: () => 'Franz Xaver Gruber (1787–1863)', words: () => t('Joseph Mohr (1792–1848)'),
    key: [0], time: [6, 8], tempo: () => [44, 4, 1, t('Ruhig')],
    notes: `8. G4 16 A4 8 G4 4. E4 | 8. G4 16 A4 8 G4 4. E4 | 4 D5 8 D5 4. B4 | 4 C5 8 C5 4. G4
      | 4 A4 8 A4 8. C5 16 B4 8 A4 | 8. G4 16 A4 8 G4 4. E4 | 4 A4 8 A4 8. C5 16 B4 8 A4 | 8. G4 16 A4 8 G4 4. E4
      | 4 D5 8 D5 8. F5 16 D5 8 B4 | 4. C5 E5 | 8 C5 G4 E4 8. G4 16 F4 8 D4 | 2. C4`,
    chords: 'C | C | G7 | C | F | C | F | C | G7 | C | C G7 | C',
    verses: () => (isEN() ? [
      `Si--lent night, ho--ly night, all is calm, all is bright round yon vir-gin moth-er_ and child. Ho-ly in-fant so ten-der and mild, sleep in heav-en-ly peace,_ sleep_ in heav-en-ly peace.`,
      `Si--lent night, ho--ly night, shep-herds quake at the sight, glo-ries stream from heav-en_ a-far, heav’n-ly hosts sing al-le-lu--ia; Christ, the Sav-ior, is born,_ Christ,_ the Sav-ior, is born!`,
      `Si--lent night, ho--ly night, Son of God, love’s pure light ra-diant beams from thy ho-ly_ face, with the dawn of re-deem-ing_ grace, Je-sus, Lord, at thy birth,_ Je--sus, Lord, at thy birth.`,
    ] : [
      `Stil--le Nacht, hei-li-ge Nacht! Al-les schläft, ein-sam wacht nur das trau-te, hoch-hei-li-ge Paar. Hol-der Kna-be im lo-cki-gen Haar, schlaf in himm-li-scher Ruh,_ schlaf_ in himm-li-scher Ruh!`,
      `Stil--le Nacht, hei-li-ge Nacht! Hir-ten erst kund-ge-macht, durch der En-gel Hal-le-lu--ja tönt es laut_ von fern_ und nah: Christ, der Ret-ter ist da,_ Christ,_ der Ret-ter ist da!`,
      `Stil--le Nacht, hei-li-ge Nacht! Got-tes Sohn, o wie lacht Lieb aus dei--nem gött-li-chen Mund, da uns schlägt_ die ret-ten-de Stund, Christ, in dei-ner Ge-burt,_ Christ,_ in dei-ner Ge-burt!`,
    ]),
  },
  {
    id: 'o-du-froehliche', group: 'de', title: () => `O du fröhliche`, music: () => `O sanctissima, 1792`, words: () => `J. D. Falk (1768–1826), H. Holzschuher (1798–1847)`,
    key: [2], time: [4, 4], tempo: () => [100, 4, 0, t('Feierlich')],
    notes: `2 A4 B4 | 4. A4 8 G4 4 F4 G4 | 2 A4 B4 | 4. A4 8 G4 4 F4 G4
      | 2 A4 A4 | 2 B4 4 C5 D5 | 2 C5 B4 | 1 A4
      | 4. E4 8 F4 4 E4 F4 | 4. G4 8 A4 2 G4 | 4. F4 8 G4 4 F4 G4 | 4. A4 8 B4 2 A4
      | 4 D5 C5 B4 A4 | 4 D5 B4 A4 G4 | 2 F4 E4 | 1 D4`,
    chords: 'D G | D % % A7 | D G | D % % A7 | D | Bm E7 | A E7 | A | A7 | A7 | D % % A7 | D | D G | G % D A7 | D A7 | D',
    verses: [
      `O du fröh--li-che, o du se--li-ge, gna-den-brin-gen-de Weih-nachts-zeit! Welt_ ging ver-lo--ren, Christ_ ist ge-bo--ren: Freu-e, freu-e dich,_ o_ Chris-ten-heit!`,
      `O du fröh--li-che, o du se--li-ge, gna-den-brin-gen-de Weih-nachts-zeit! Christ_ ist er-schie--nen, uns_ zu ver-süh--nen: Freu-e, freu-e dich,_ o_ Chris-ten-heit!`,
      `O du fröh--li-che, o du se--li-ge, gna-den-brin-gen-de Weih-nachts-zeit! Himm--li-sche Hee--re jauch--zen dir Eh--re: Freu-e, freu-e dich,_ o_ Chris-ten-heit!`,
    ],
  },
  {
    id: 'o-tannenbaum', group: 'de', title: () => `O Tannenbaum`, music: () => t('Volksweise'), words: () => `A. Zarnack (1777–1827), E. Anschütz (1780–1861)`,
    key: [-1], time: [3, 4], pickup: E, tempo: () => [96, 4, 0, t('Gemütlich')],
    notes: `8 C4 | 8. F4 16 F4 4 F4 G4 | 8. A4 16 A4 4. A4 8 A4 | 8 G4 A4 4 B4 E4 | 4 G4 F4 8 r C5
      | 8 C5 A4 4. D5 8 C5 | 8. C5 16 B4 4. B4 8 B4 | 8 B4 G4 4. C5 8 B4 | 8. B4 16 A4 4 A4 8 r C4
      | 8. F4 16 F4 4 F4 G4 | 8. A4 16 A4 4. A4 8 A4 | 8 G4 A4 4 B4 E4 | 4 G4 F4 8 r`,
    chords: '% | F | F D7 % | Gm % C7 | C7 F % | F | C7 | C7 | F | F | F D7 % | Gm % C7 | C7 F %',
    verses: [
      `O Tan-nen-baum, o Tan-nen-baum, wie treu sind dei-ne Blät-ter! Du grünst nicht nur zur Som-mer-zeit, nein, auch im Win-ter, wenn es schneit. O Tan-nen-baum, o Tan-nen-baum, wie treu sind dei-ne Blät-ter!`,
      `O Tan-nen-baum, o Tan-nen-baum, du kannst mir sehr ge-fal-len! Wie oft hat nicht zur Weih-nachts-zeit ein Baum von dir mich hoch er-freut! O Tan-nen-baum, o Tan-nen-baum, du kannst mir sehr ge-fal-len!`,
      `O Tan-nen-baum, o Tan-nen-baum, dein Kleid will mich was leh-ren: Die Hoff-nung und Be-stän-dig-keit gibt Trost und Kraft zu je-der Zeit. O Tan-nen-baum, o Tan-nen-baum, dein Kleid will mich was leh-ren!`,
    ],
  },
  {
    id: 'ihr-kinderlein-kommet', group: 'de', title: () => `Ihr Kinderlein, kommet`, music: () => `Johann Abraham Peter Schulz (1747–1800)`, words: () => `Christoph von Schmid (1768–1854)`,
    key: [2], time: [2, 4], pickup: E, tempo: () => [84, 4, 0, t('Fröhlich')],
    notes: `8 A4 | 4 A4 8 F4 A4 | 4 A4 8 F4 A4 | 4 G4 8 E4 G4 | 4 F4 8 r A4
      | 4 A4 8 F4 A4 | 4 A4 8 F4 A4 | 4 G4 8 E4 G4 | 4 F4 8 r F4
      | 4 E4 8 E4 E4 | 4 G4 8 G4 G4 | 4 F4 8 F4 F4 | 4 B4 8 r B4
      | 4 A4 8 A4 A4 | 4 D5 8 A4 F4 | 4 A4 8 G4 E4 | 4. D4`,
    chords: '% | D | D | A7 | D | D | D | A7 | D | A7 | A7 | D | G | D | D | A7 | D',
    verses: [
      `Ihr Kin-der-lein, kom-met, o kom-met doch all, zur Krip-pe her kom-met in Beth-le-hems Stall, und seht, was in die-ser hoch-hei-li-gen Nacht der Va-ter im Him-mel für Freu-de uns macht!`,
      `O seht in der Krip-pe im nächt-li-chen Stall, seht hier bei des Licht-leins hell-glän-zen-dem Strahl in rein-li-chen Win-deln das himm-li-sche Kind, viel schö-ner und hol-der, als En-gel es sind.`,
      `Da liegt es, das Kind-lein, auf Heu und auf Stroh, Ma-ri-a und Jo-seph be-trach-ten es froh; die red-li-chen Hir-ten knien be-tend da-vor, hoch o-ben schwebt ju-belnd der En-ge-lein Chor.`,
      `O beugt wie die Hir-ten an-be-tend die Knie, er-he-bet die Händ-lein und dan-ket wie sie! Stimmt freu-dig, ihr Kin-der! Wer sollt sich nicht freun? Stimmt freu-dig zum Ju-bel der En-gel mit ein!`,
    ],
  },
  {
    id: 'leise-rieselt-der-schnee', group: 'de', title: () => `Leise rieselt der Schnee`, music: () => t('Volksweise'), words: () => `Eduard Ebel (1839–1905)`,
    key: [1], time: [6, 8], tempo: () => [46, 4, 1, t('Ruhig')],
    notes: `4 B4 8 B4 A4 B4 A4 | 2. G4 | 4 G4 8 E4 G4 F4 E4 | 2. D4
      | 8 A4 G#4 A4 C5 B4 A4 | 2. G4 | 8. A4 16 E4 8 E4 F4 E4 F4 | 2. G4`,
    chords: 'G D7 | G | C G | G | D7 | Em | Am D7 | G',
    verses: [
      `Lei-se rie-selt der Schnee, still und starr ruht der See, weih-nacht-lich glän-zet der Wald: Freu-e dich, Christ-kind kommt bald!`,
      `In den Her-zen ist’s warm, still schweigt Kum-mer und Harm, Sor-ge des Le-bens ver-hallt: Freu-e dich, Christ-kind kommt bald!`,
      `Bald ist Hei-li-ge Nacht, Chor der En-gel er-wacht, horcht nur, wie lieb-lich es schallt: Freu-e dich, Christ-kind kommt bald!`,
    ],
  },
  {
    id: 'alle-jahre-wieder', group: 'de', title: () => `Alle Jahre wieder`, music: () => `Friedrich Silcher (1789–1860)`, words: () => `Wilhelm Hey (1789–1854)`,
    key: [2], time: [4, 4], tempo: () => [92, 4, 0, t('Ruhig')],
    notes: `4. A4 8 B4 4 A4 G4 | 2 F4 E4 | 4 D4 8 E4 F4 4 G4 F4 | 2. E4 4 r
      | 4 F4 A4 B4 A4 | 2 D5 4 C5 B4 | 4 A4 8 G4 F4 4 G4 A4 | 2. F4 4 r`,
    chords: 'D A7 | D A7 | D % G D | A7 | D % G D | G A7 | D A7 | D',
    verses: [
      `Al-le Jah-re wie-der kommt das_ Chris-tus-kind auf die Er-de nie-der,_ wo wir_ Men-schen sind,`,
      `kehrt mit sei-nem Se-gen ein in_ je-des Haus, geht auf al-len We-gen_ mit uns_ ein und aus,`,
      `ist auch mir zur Sei-te, still und_ un-er-kannt, dass es treu mich lei-te_ an der_ lie-ben Hand.`,
    ],
  },
  {
    id: 'kling-gloeckchen', group: 'de', title: () => `Kling, Glöckchen, klingelingeling`, music: () => t('Volksweise'), words: () => `Karl Enslin (1819–1875)`,
    key: [1], time: [4, 4], tempo: () => [120, 4, 0, t('Fröhlich')],
    notes: `2 D5 4 B4 C5 | 8 D5 E5 D5 E5 2 D5 | 2 C5 4 A4 D5 | 1 B4
      | 4 A4 A4 B4 G4 | 2 B4 A4 | 4 C5 C5 D5 A4 | 2 C5 B4
      | 4 A4 A4 B4 C#5 | 2 D5 A4 | 4 B4 E5 D5 C#5 | 2 E5 D5
      | 2 D5 4 B4 C5 | 8 D5 E5 D5 E5 2 D5 | 2 C5 4 A4 D5 | 1 B4`,
    chords: 'G % % D7 | G | D7 | G | D7 G | G D7 | D7 | D7 G | A7 | D | Em % D A7 | A7 D7 | G % % D7 | G | D7 | G',
    verses: [
      `Kling, Glöck-chen, klin-ge-lin-ge-ling, kling, Glöck-chen, kling! Lasst mich ein, ihr Kin-der, ist so kalt der Win-ter, öff-net mir die Tü-ren, lasst mich nicht er-frie-ren! Kling, Glöck-chen, klin-ge-lin-ge-ling, kling, Glöck-chen, kling!`,
      `Kling, Glöck-chen, klin-ge-lin-ge-ling, kling, Glöck-chen, kling! Mäd-chen, hört, und Büb-chen, macht mir auf das Stüb-chen, bring euch vie-le Ga-ben, sollt euch dran er-la-ben. Kling, Glöck-chen, klin-ge-lin-ge-ling, kling, Glöck-chen, kling!`,
      `Kling, Glöck-chen, klin-ge-lin-ge-ling, kling, Glöck-chen, kling! Hell er-glühn die Ker-zen, öff-net mir die Her-zen, will drin woh-nen fröh-lich, from-mes Kind, wie se-lig. Kling, Glöck-chen, klin-ge-lin-ge-ling, kling, Glöck-chen, kling!`,
    ],
  },
  {
    id: 'froehliche-weihnacht', group: 'de', title: () => `Fröhliche Weihnacht überall`, music: () => `Rebecca S. Cook, New York 1870`, words: () => t('aus dem Englischen, Hamburg 1880'),
    key: [1], time: [4, 4], tempo: () => [126, 4, 0, t('Fröhlich')],
    notes: `8 D5 C5 B4 C5 4 D5 B4 | 4 G4 A4 2 B4 | 8 B4 A4 G4 A4 4 B4 G4 | 4 D4 F4 2 G4
      | 4 A4 D5 2 D5 | 4 B4 D5 2 D5 | 4 A4 E5 D5 B4 | 4 D5 8 C5 B4 2 A4
      | 8 D5 C5 B4 C5 4 D5 B4 | 4 G4 A4 2 B4 | 8 B4 A4 G4 A4 4 B4 G4 | 4 D4 F4 2 G4
      | 4. A4 8 B4 4 C5 A4 | 4 B4 C5 2 D5 | 4 E5 D5 C5 B4 | 2. C5 4 r
      | 4. A4 8 B4 4 C5 A4 | 4 B4 C5 2 D5 | 4 D4 B4 B4 A4 | 2. G4 4 r`,
    chords: 'G | G D G % | G | G D7 G % | D7 | G | D7 % G Em | G % D % | G | G D G % | G | G D7 G % | D7 | G D7 G % | C G Am E7 | Am | D7 | G D7 G % | G % % D7 | G',
    marks: { 11: { fine: true, bar: 'double' }, 19: { jump: 'dcfine' } },
    verses: [
      `Fröh--li-che Weih-nacht ü-ber-all tö-net durch die Lüf-te fro-her Schall. Weih-nachts-ton, Weih-nachts-baum, Weih-nachts-duft in je-dem_ Raum! Fröh--li-che Weih-nacht ü-ber-all tö-net durch die Lüf-te fro-her Schall. Da-rum al-le stim--met in den Ju-bel-ton, denn es kommt das Licht der Welt von des Va-ters Thron.`,
      `${'*'.repeat(50)} Licht auf dun-klem We--ge, un-ser Licht bist du; denn du führst, die dir ver-traun, ein zur sel’-gen Ruh.`,
      `${'*'.repeat(50)} Was wir an-dern ta--ten, sei ge-tan für dich, dass be-ken-nen je-der muss: Christ-kind kam für mich.`,
    ],
  },
  {
    id: 'suesser-die-glocken', group: 'de', title: () => `Süßer die Glocken nie klingen`, music: () => t('Volksweise aus Thüringen'), words: () => `Friedrich Wilhelm Kritzinger (1816–1890)`,
    key: [2], time: [6, 8], tempo: () => [52, 4, 1, t('Wiegend')],
    notes: `8. F4 16 F4 8 F4 F4 E4 F4 | 4. A4 E4 | 8. E4 16 E4 8 E4 E4 D4 E4 | 2. F4
      | 8. A4 16 A4 8 A4 A4 F4 D4 | 4. D5 B4 | 8. A4 16 B4 8 A4 A4 G4 E4 | 2. D4
      | 8. E4 16 E4 8 E4 F4 F4 F4 | 8. A4 16 G4 8 E4 4. F4 | 8. E4 16 E4 8 E4 F4 F4 F4 | 8. A4 16 G4 8 E4 4. F4
      | 8. A4 16 G4 8 F4 F4 E4 D4 | 4. D5 B4 | 8. A4 16 B4 8 A4 A4 G4 E4 | 2. D4`,
    chords: 'D | A7 | A7 | D | D | G | D A7 | D | A7 D | A7 D | A7 D | A7 D | D | G | D A7 | D',
    verses: [
      `Sü-ßer die Glo-cken nie klin-gen als zu der Weih--nachts-zeit, ’s~ist, als ob En-ge-lein sin-gen wie-der von Frie-den und Freud, wie sie ge-sun-gen in se-li-ger Nacht, wie sie ge-sun-gen in se-li-ger Nacht. Glo-cken mit hei-li-gem Klang,_ klin-get die Er-de ent-lang!`,
      `O wenn die Glo-cken er-klin-gen, schnell sie das Christ-kind-lein hört; tut sich vom Him-mel dann schwin-gen ei-lig her-nie-der zur Erd, seg-net den Va-ter, die Mut-ter, das Kind, seg-net den Va-ter, die Mut-ter, das Kind. Glo-cken mit hei-li-gem Klang,_ klin-get die Er-de ent-lang!`,
      `Klin-get mit lieb-li-chem Schal-le ü-ber die Mee-re noch weit, dass sich er-freu-en doch al-le se-li-ger Weih--nachts-zeit, al-le auf-jauch-zen mit ei-nem Ge-sang, al-le auf-jauch-zen mit ei-nem Ge-sang. Glo-cken mit hei-li-gem Klang,_ klin-get die Er-de ent-lang!`,
    ],
  },
  {
    id: 'morgen-kinder', group: 'de', title: () => `Morgen, Kinder, wird’s was geben`, music: () => t('aus Berlin, um 1811'), words: () => t('K. F. Splittegarbs Liederbuch, 1795'),
    key: [-1], time: [2, 4], tempo: () => [88, 4, 0, t('Fröhlich')],
    notes: `8 F4 F4 F4 C4 | 8 A4 A4 A4 F4 | 8 C5 C5 B4 B4 | 8 A4 A4 4 G4
      | 8 F4 F4 F4 C4 | 8 A4 A4 A4 F4 | 8 C5 C5 B4 B4 | 8 A4 A4 4 G4
      | 8 C5 C5 A4 F4 | 8 D5 D5 4 C5 | 8. F5 16 C5 8 A4 F4 | 8 C5 C5 4 F4`,
    chords: 'F | F | C7 | F C7 | F | F | C7 | F C7 | F | Bb F | F | C7 F',
    verses: [
      `Mor-gen, Kin-der, wird’s was ge-ben, mor-gen wer-den wir uns freun! Welch ein Ju-bel, welch ein Le-ben wird in un-serm Hau-se sein! Ein-mal wer-den wir noch wach, hei-ßa, dann ist Weih-nachts-tag!`,
      `Wie wird dann die Stu-be glän-zen von der gro-ßen Lich-ter-zahl, schö-ner als bei fro-hen Tän-zen ein ge-putz-ter Kro-nen-saal! Wisst ihr noch, wie vor’-ges Jahr es am Heil’-gen A-bend war?`,
      `Wisst ihr noch mein Rä-der-pferd-chen, Mal-chens net-te Schä-fe-rin, Jett-chens Kü-che mit dem Herd-chen und dem blank-ge-putz-ten Zinn? Hein-richs bun-ten Har-le-kin mit der gel-ben Vi-o-lin?`,
      `Welch ein schö-ner Tag ist mor-gen! Neu-e Freu-de hof-fen wir. Uns-re gu-ten El-tern sor-gen lan-ge, lan-ge schon da-für. O ge-wiss, wer sie nicht ehrt, ist der gan-zen Lust nicht wert.`,
    ],
  },
  {
    id: 'lasst-uns-froh-und-munter-sein', group: 'de', title: () => `Lasst uns froh und munter sein`, music: () => t('Volkslied, 19. Jahrhundert'),
    key: [0], time: [4, 4], tempo: () => [126, 4, 0, t('Munter')],
    notes: `4 G4 G4 8 G4 A4 G4 F4 | 4 E4 E4 E4 r | 4 F4 F4 8 F4 G4 F4 E4 | 4 D4 D4 D4 r
      | 4 C4 D4 E4 F4 | 8 G4 A4 G4 A4 4 G4 r | 4 C5 G4 8 G4 A4 G4 F4 | 4 E4 D4 G4 r
      | 4 C5 G4 8 G4 A4 G4 F4 | 4 E4 D4 C4 r`,
    chords: 'C | C | F | G7 | C % % F | C | C | C G7 % % | C | C G7 C %',
    verses: [
      `Lasst uns froh_ und_ mun-ter sein und uns recht_ von_ Her-zen freun! Lus-tig, lus-tig, tra-le-ra-le-ra! Bald ist Nik-o-laus--a-bend da, bald ist Nik-o-laus--a-bend da!`,
      `Bald ist un--sre_ Schu-le aus, dann ziehn wir_ ver--gnügt nach Haus.`,
      `Dann stell ich_ den_ Tel-ler auf, Nik-laus legt_ ge--wiss was drauf.`,
      `Wenn ich schlaf,_ dann_ träu-me ich, jetzt bringt Nik--laus_ was für mich.`,
      `Wenn ich auf--ge--stan-den bin, lauf ich schnell_ zum_ Tel-ler hin.`,
      `Nik-laus ist_ ein_ gu-ter Mann, dem man nicht_ g’nug_ dan-ken kann.`,
    ],
  },
  {
    id: 'es-ist-ein-ros', group: 'de', title: () => `Es ist ein Ros entsprungen`, music: () => t('Köln 1599, Akkorde nach M. Praetorius'), words: () => t('16. Jahrhundert, F. Layriz (1808–1859)'),
    key: [-1], time: [4, 4], pickup: 2 * Q, tempo: () => [92, 4, 0, t('Ruhig')],
    notes: `2 C5 | 4 C5 C5 D5 C5 | 2 C5 A4 | 2 B4 4 A4 G4~ | 4 G4 2 F4 4 E4 | 2 F4 C5
      | 4 C5 C5 D5 C5 | 2 C5 A4 | 2 B4 4 A4 G4~ | 4 G4 2 F4 4 E4 | 2 F4 4 r A4
      | 4 G4 E4 F4 D4 | 2 C4 4 r C5 | 4 C5 C5 D5 C5 | 2 C5 A4 | 2 B4 4 A4 G4~ | 4 G4 2 F4 4 E4 | 2 F4`,
    chords: 'F | F % Bb F | C Dm | Bb % F C | Gm Dm F C | F | F % Bb F | C Dm | Bb % F C | Gm Dm F C | F | Gm Am F G | C | C F Bb F | C D | Gm % F Gm | C F % C | F',
    page: { perLine: 5 },
    verses: [
      `Es ist ein Ros ent-sprun-gen aus ei-ner Wur-zel zart, wie uns die Al-ten sun-gen, von Jes-se kam die Art und hat ein Blüm-lein bracht mit-ten im kal-ten Win-ter wohl zu der hal-ben Nacht.`,
      `Das Rös-lein, das ich mei-ne, da-von Je-sa-ia sagt, hat uns ge-bracht al-lei-ne Ma-rie, die rei-ne Magd; aus Got-tes ew’-gem Rat hat sie ein Kind ge-bo-ren wohl zu der hal-ben Nacht.`,
      `Das Blü-me-lein so klei-ne, das duf-tet uns so süß; mit sei-nem hel-len Schei-ne ver-treibt’s die Fins-ter-nis. Wahr’ Mensch und wah-rer Gott, hilft uns aus al-lem Lei-de, ret-tet von Sünd und Tod.`,
    ],
  },
  {
    id: 'vom-himmel-hoch', group: 'de', title: () => `Vom Himmel hoch, da komm ich her`, music: () => `Martin Luther (1483–1546)`, words: () => `Martin Luther (1483–1546)`,
    key: [0], time: [4, 4], pickup: Q, tempo: () => [96, 4, 0, t('Feierlich')],
    notes: `4 C5 | 4 B4 A4 B4 G4 | 4 A4 B4 C5 C5 | 4 C5 G4 G4 E4 | 4 G4 F4 E4 E4
      | 4 A4 A4 G4 B4 | 4 C5 A4 G4 C5 | 4 B4 A4 G4 G4 | 8 F4 E4 4 D4 C4`,
    chords: 'C | G % % C | F G C % | C | C G7 C % | F % C G | C D7 G C | G F C % | F G7 C %',
    verses: [
      `Vom Him-mel hoch, da komm ich her, ich bring euch gu-te neu-e Mär; der gu-ten Mär bring ich so viel, da-von ich singn und sa--gen will.`,
      `Euch ist ein Kind-lein heut ge-born von ei-ner Jung-frau aus-er-korn, ein Kin-de-lein so zart und fein, das soll eur Freud und Won--ne sein.`,
      `Es ist der Herr Christ, un-ser Gott, der will euch führn aus al-ler Not, er will eur Hei-land sel-ber sein, von al-len Sün-den ma--chen rein.`,
      `Lob, Ehr sei Gott im höchs-ten Thron, der uns schenkt sei-nen ein’-gen Sohn. Des freu-en sich der En-gel Schar und sin-gen uns solch neu--es Jahr.`,
    ],
  },
  {
    id: 'kommet-ihr-hirten', group: 'de', title: () => `Kommet, ihr Hirten`, music: () => t('Volksweise aus Böhmen'), words: () => `Carl Riedel (1827–1888)`,
    key: [-1], time: [3, 4], tempo: () => [116, 4, 0, t('Fröhlich')],
    notes: `4 C5 8 C5 A4 D5 B4 | 4 C5 8 C5 A4 D5 B4 | 4 C5 8 A4 C5 G4 A4 | 2. F4
      | 4 C5 8 C5 A4 D5 B4 | 4 C5 8 C5 A4 D5 B4 | 4 C5 8 A4 C5 G4 A4 | 2. F4
      | 4 F4 8 A4 F4 A4 C5 | 4 F4 8 A4 F4 G4 C4 | 4 F4 8 A4 F4 A4 C5 | 4 F4 8 A4 F4 G4 C4 | 4 C5 8 A4 C5 G4 A4 | 2. F4`,
    chords: 'F % Bb | F % Bb | F % C7 | F | F % Bb | F % Bb | F % C7 | F | F | F % C7 | F | F % C7 | F % C7 | F',
    marks: { 3: { brk: 'line' }, 7: { brk: 'line' } }, page: { perLine: 6 },
    verses: [
      `Kom-met,_ ihr_ Hir-ten,_ ihr_ Män-ner_ und_ Fraun, kom-met,_ das_ lieb-li--che_ Kind-lein_ zu_ schaun! Chris-tus, der Herr, ist heu-te ge-bo-ren, den Gott zum Hei-land euch hat er-ko-ren. Fürch-tet_ euch_ nicht!`,
      `Las-set_ uns_ se-hen_ in_ Beth-le--hems_ Stall, was uns_ ver--hei-ßen_ der_ himm-li--sche_ Schall; was wir dort fin-den, las-set uns kün-den, las-set uns prei-sen in from-men Wei-sen: Hal-le--lu--ja!`,
      `Wahr-lich,_ die_ En-gel_ ver--kün-di--gen_ heut Beth-le--hems_ Hir-ten--volk_ gar gro--ße_ Freud: Nun soll es wer-den Frie-de auf Er-den, den Men-schen al-len ein Wohl-ge-fal-len. Eh-re_ sei_ Gott!`,
    ],
  },
  {
    id: 'tochter-zion', group: 'de', title: () => `Tochter Zion, freue dich`, music: () => `Georg Friedrich Händel (1685–1759)`, words: () => `Friedrich Heinrich Ranke (1798–1876)`,
    key: [2], time: [4, 4], tempo: () => [108, 4, 0, t('Feierlich')],
    notes: `2 A4 4. F4 8 G4 | 2 A4 D4 | 8 E4 F4 G4 A4 4 G4 F4 | 1 E4
      | 8 F4 G4 A4 B4 4 A4 A4 | 2 D5 A4 | 4 G4 F4 4. E4 8 D4 | 1 D4
      | 8 F4 E4 F4 G4 4 F4 F4 | 2 E4 D4 | 4 G4 F4 E4 D4 | 1 C4
      | 8 D4 C4 D4 E4 4 D4 D4 | 2 B4 G#4 | 4 A4 8 B4 A4 4. G#4 8 A4 | 1 A4`,
    chords: 'D | D | A7 % % D | A | D | G D | G A7 | D | Bm | A Bm | Em Bm | F# | Bm | E7 | A E7 | A7',
    marks: { 7: { fine: true, bar: 'double' }, 15: { jump: 'dcfine' } },
    verses: [
      `Toch-ter_ Zi-on, freu${hold(4)}e dich, jauch${hold(4)}ze laut, Je-ru${hold(2)}sa-lem! Sieh,____ dein Kö-nig kommt__ zu dir, ja,____ er kommt, der Frie${hold(3)}de-fürst.`,
      `Ho-si--an-na, Da${hold(4)}vids Sohn, sei____ ge-seg-net dei${hold(2)}nem Volk! Grün${hold(4)}de nun dein e${hold(2)}wig Reich, Ho${hold(4)}si-an-na in___ der Höh!`,
      `Ho-si--an-na, Da${hold(4)}vids Sohn, sei____ ge-grü-ßet, Kö${hold(2)}nig mild! E${hold(4)}wig steht dein Frie${hold(2)}dens-thron, du,____ des ew’-gen Va${hold(3)}ters Kind.`,
    ],
  },
  {
    id: 'macht-hoch-die-tuer', group: 'de', title: () => `Macht hoch die Tür`, music: () => `Halle 1704`, words: () => `Georg Weissel (1590–1635)`,
    key: [-1], time: [6, 4], pickup: Q, tempo: () => [58, 2, 1, t('Feierlich')],
    notes: `4 A4 | 2 C5 4 B4 2 A4 4 G4 | 4 F4 G4 A4 2 G4 4 C5 | 2 B4 4 B4 2 A4 4 A4 | 4 G4 F4 G4 2 F4 4 A4
      | 2 G4 4 G4 A4 Bn4 C5 | 4 C5 D5 Bn4 2 C5 4 G4 | 2 A4 4 G4 A4 Bn4 C5 | 4 C5 D5 Bn4 2 C5 4 C5
      | 2 D5 4 C5 2 D5 4 C5 | 4 D5 C5 B4 2 A4 4 C5 | 2 D5 4 C5 2 D5 4 C5 | 4 D5 C5 B4 2 A4 4 C5
      | 2 F4 4 F4 2 B4 4 A4 | 2. G4~ 2 G4 4 C5 | 2 B4 4 A4 G4 F4 G4 | 2. F4~ 2 F4`,
    chords: `F | F % % F % C | F % % C % % | Bb % % F % % | C7 % % F % % | C % % F G C | C % G7 C % % | F % C F G C | C % G7 C % %
      | Bb % F Bb % F | Bb % C7 F % % | Bb % F Bb % F | Bb % C7 F % % | Dm % % Gm % F | C | Gm % F C % C7 | F`,
    verses: [
      `Macht hoch die Tür, die Tor_ macht weit; es kommt der Herr der Herr--lich-keit, ein Kö-nig al--ler Kö--nig-reich, ein Hei-land al--ler Welt_ zu-gleich, der Heil und Le-ben mit_ sich bringt; der-hal-ben jauchzt, mit Freu--den singt: Ge-lo-bet sei mein Gott, mein Schöp-fer reich_ von Rat.`,
      `Er ist ge-recht, ein Hel--fer wert; Sanft-mü-tig-keit ist sein_ Ge-fährt, sein Kö-nigs-kron_ ist Hei--lig-keit, sein Zep-ter ist_ Barm-her--zig-keit; all uns-re Not zum End_ er bringt, der-hal-ben jauchzt, mit Freu--den singt: Ge-lo-bet sei mein Gott, mein Hei-land groß_ von Tat.`,
      `O wohl dem Land, o wohl_ der Stadt, so die-sen Kö-nig bei_ sich hat. Wohl al-len Her--zen ins--ge-mein, da die-ser Kö--nig zie--het ein. Er ist die rech-te Freu--den-sonn, bringt mit sich lau-ter Freud_ und Wonn. Ge-lo-bet sei mein Gott, mein Trös-ter früh_ und spat.`,
    ],
  },
  {
    id: 'maria-durch-ein-dornwald-ging', group: 'de', title: () => `Maria durch ein Dornwald ging`, music: () => t('Volkslied aus dem Eichsfeld, 1850'),
    key: [1, 'moll'], time: [4, 4], pickup: Q, tempo: () => [84, 4, 0, t('Ruhig')],
    notes: `4 B3 | 4. E4 8 F4 4 G4 B4 | 4 G4 8 F4 E4 2 F4 | 4 G4 8 G4 G4 2 A4 | 2 B4 4 r 8 G4 A4
      | 4. B4 8 A4 4 B4 8 C5 B4 | 4. A4 8 G4 4 A4 8 B4 A4 | 4. G4 8 F4 G4 G4 A4 G4 | 4. F4 8 E4 4 F4 F4
      | 4. E4 8 F4 4 G4 B4 | 8 G4 F4 2 E4`,
    chords: '% | Em | Em B7 | Em D | G | G | D | Em | B7 | Em G | Am7 B7 Em % % % % %',
    verses: [
      `Ma-ri-a durch ein Dorn-wald_ ging, Ky-rie e-lei-son. Ma--ri-a durch ein_ Dorn-wald ging, der_ hat in sie-ben Jahrn kein Laub ge-tra-gen. Je-sus und Ma-ri--a.`,
      `Was trug Ma-ri-a un-ter ihrem Herzen? Ky-rie e-lei-son. Ein_ klei-nes Kind-lein_ oh-ne Schmerzen, das_ trug Ma-ri-a un-ter ih-rem Her-zen. Je-sus und Ma-ri--a.`,
      `Da ha-ben~die Dor-nen Ro-sen ge-tragen, Ky-rie e-lei-son. Als das Kind-lein durch den_ Wald ge-tragen, da_ ha-ben die Dor-nen Ro-sen ge-tra-gen. Je-sus und Ma-ri--a.`,
    ],
  },
  {
    id: 'zu-bethlehem-geboren', group: 'de', title: () => `Zu Bethlehem geboren`, music: () => t('aus Frankreich, 1599'), words: () => `Friedrich Spee (1591–1635)`,
    key: [-1], time: [4, 4], pickup: Q, tempo: () => [96, 4, 0, t('Ruhig')],
    notes: `4 C4 | 4. F4 8 G4 4 A4 G4 | 2 F4 4 E4 F4 | 4 G4 8 F4 G4 4 A4 G4 | 2 F4 4 r C5
      | 4 C5 A4 B4 C5 | 2 D5 4 B4 B4 | 4 A4 B4 C5 8 B4 A4 | 2. G4 4 r
      | 2 C5 G4 | 2 A4 4 G4 8 A4 B4 | 4 C5 8 F4 G4 4 A4 G4 | 2. F4`,
    chords: '% | F % F C7 | F % C7 F | C7 % F C7 | F | F % Bb F | Bb Gm | F C7 F % | C | F C | F % C7 % | F % F C7 | F',
    verses: [
      `Zu Beth-le-hem ge-bo-ren ist uns ein_ Kin-de-lein. Das hab ich aus-er-ko-ren, sein ei-gen will ich_ sein. Ei-a, ei-a, sein_ ei-gen_ will ich sein.`,
      `In sei-ne Lieb ver-sen-ken will ich mich_ ganz hin-ab; mein Herz will ich ihm schen-ken und al-les, was ich_ hab. Ei-a, ei-a, und_ al-les,_ was ich hab.`,
      `O Kin-de-lein, von Her-zen dich will ich_ lie-ben sehr in Freu-den und in Schmer-zen, je län-ger mehr und_ mehr. Ei-a, ei-a, je_ län-ger_ mehr und mehr.`,
      `Da-zu dein Gnad mir ge-be, bitt ich aus_ Her-zens-grund, dass dir al-lein ich le-be jetzt und zu al-ler_ Stund. Ei-a, ei-a, jetzt_ und zu_ al-ler Stund.`,
    ],
  },
  {
    id: 'es-wird-scho-glei-dumpa', group: 'de', title: () => `Es wird scho glei dumpa`, music: () => `Anton Reidinger (1839–1912)`, words: () => `Anton Reidinger (1839–1912)`,
    key: [1], time: [3, 4], pickup: Q, tempo: () => [92, 4, 0, t('Wiegend')],
    notes: `4 D4 | 4 G4 G4 A4 | 8 B4 D5 4. D5 8 C5 | 4 B4 B4 A4 | 2 G4 4 D4
      | 4 G4 G4 A4 | 8 B4 D5 4. D5 8 C5 | 4 B4 B4 A4 | 2 G4 8 B4 C5
      | 4 D5 B4 D5 | 8 D5 C5 4. A4 8 C5 | 4 B4 G4 B4 | 2 A4 4 D4
      | 4 G4 G4 A4 | 8 B4 D5 4. D5 8 C5 | 4 B4 B4 A4 | 2 G4 8 B4 D4
      | 2 G4 8 B4 D4 | 4. G4 8 D4 G4 B4 | 4 D5 8 B4 G4 A4 D4 | 2 G4`,
    chords: '% | G | G | G % D7 | G | G | G | G % D7 | G | G | D7 | G | D7 | G | G | G % D7 | G | G | G | G % D7 | G',
    verses: [
      `Es wird scho glei dum--pa, es wird scho glei Nacht, drum kimm i zu dir_ her, mein Hei-land, auf d’Wacht. Will_ sin-ga a Lia--dl dem Liab-ling, dem kloan, du magst ja net schla--fn, i hör di nur woan. Hei,_ hei, hei,_ hei!_ Schlaf_ süaß, herz--liabs_ Kind!`,
      `Ver-giss jetzt, o Kin--derl, dein Kum-ma, dei Load, dass du da muasst lei--dn im Stall auf da Hoad. Es_ ziern ja die En--gerl dei Lie-ger-statt aus, möcht schö-ner net sein_ drin an Kö-nig sein Haus. Hei,_ hei, hei,_ hei!_ Schlaf_ süaß, du_ liabs_ Kind!`,
      `Ja, Kin-derl, du bist_ halt im Krip-perl so schön, mi ziemt, i kann nim--mer da weg von dir gehn. I_ wünsch dir von Her--zen die sü-ßes-te Ruah, die En-gerl vom Him--mel, die de-cken di zua. Hei,_ hei, hei,_ hei!_ Schlaf_ süaß, du_ schöns_ Kind!`,
    ],
  },
  {
    id: 'still-still-still', group: 'de', title: () => `Still, still, still`, music: () => t('Volkslied aus Salzburg, gedruckt 1865'),
    key: [2], time: [2, 4], tempo: () => [76, 4, 0, t('Ruhig')],
    notes: `4 A4 D5 | 4 F4 A4 | 4 D4 8 D4 F4 | 4 E4 8 E4 G4 | 4 C4 8 C4 E4 | 2 D4
      | 4 r D4 | 4 E4 8 E4 F4 | 4 G4 E4 | 4 F4 8 F4 G4 | 4 A4 F4 | 4 E4 8 E4 F4 | 4 G4 E4 | 4 F4 8 F4 G4 | 4 A4 F4
      | 4 A4 D5 | 4 F4 A4 | 4 D4 8 D4 F4 | 4 E4 8 E4 G4 | 4 C4 8 C4 E4 | 2 D4`,
    chords: 'D | D | D | A7 | A7 | D | D | A7 | A7 | D | D | A7 | A7 | D | D | D | D | D | A7 | A7 | D',
    marks: { 5: { brk: 'line' }, 10: { brk: 'line' }, 14: { brk: 'line' } }, page: { perLine: 6 },
    verses: [
      `Still,_ still,_ still, weil’s_ Kind-lein_ schla-fen_ will! Ma-ri-a_ tuat es nie-der--sin-gen, ih-re_ keu-sche Brust dar--brin-gen. Still,_ still,_ still, weil’s_ Kind-lein_ schla-fen_ will!`,
      `Schlaf,_ schlaf,_ schlaf, mein_ lia-bes_ Kind-lein,_ schlaf! Die En-gel_ tuan schön mu-si--zie-ren, bei dem_ Kind-lein ju-bi--lie-ren. Schlaf,_ schlaf,_ schlaf, mein_ lia-bes_ Kind-lein,_ schlaf!`,
      `Groß,_ groß,_ groß, die_ Liab ist_ ü-ber--groß! Gott hat den_ Him-mels-thron ver--las-sen und muaß_ rei-sen auf der_ Stra-ßen. Groß,_ groß,_ groß, die_ Liab ist_ ü-ber--groß!`,
    ],
  },
  {
    id: 'am-weihnachtsbaum', group: 'de', title: () => `Am Weihnachtsbaum die Lichter brennen`, music: () => t('Volksweise, um 1830'), words: () => `Hermann Kletke (1813–1886)`,
    key: [0], time: [3, 4], pickup: 3 * E, tempo: () => [92, 4, 0, t('Ruhig')], page: { perLine: 2 },
    notes: `8 C4 C4 E4 | 4 G4 8 E4 G4 C5 A4 | 4 G4 8 E4 G4 A4 G4 | 4 F4 D4 8 G4 G4 | 4 E4 8 r E4 E4 G4
      | 4 F4 8 D4 F4 F4 A4 | 4 G4 8 E4 E4 E4 G4 | 4 F4 D4 8 G4 G4 | 4. E4`,
    chords: '% | C | C | G7 | C | G7 | C | G7 | C',
    verses: [
      `Am Weih-nachts-baum_ die Lich-ter bren-nen, wie glänzt er fest-lich, lieb und mild, als spräch er: „Wollt_ in mir er-ken-nen ge-treu-er Hoff-nung stil-les Bild.“`,
      `Die Kin-der stehn_ mit hel-len Bli-cken, das Au-ge lacht, es lacht das Herz; o fröh-lich, se--li-ges Ent-zü-cken! Die Al-ten schau-en him-mel-wärts.`,
      `Zwei En-gel sind_ her-ein-ge-tre-ten, kein Au-ge hat sie kom-men sehn; sie gehn zum Weih--nachts-tisch und be-ten und wen-den wie-der sich und gehn.`,
      `Kein Ohr hat ih--ren Spruch ver-nom-men, un-sicht-bar je-des Men-schen Blick sind sie ge-gan--gen, wie ge-kom-men, doch Got-tes Se-gen blieb zu-rück!`,
    ],
  },
  {
    id: 'in-dulci-jubilo', group: 'de', title: () => `In dulci jubilo`, music: () => t('14. Jahrhundert'),
    key: [-1], time: [6, 4], pickup: Q, tempo: () => [60, 2, 1, t('Fröhlich')],
    notes: `4 F4 | 2 F4 4 F4 2 A4 4 B4 | 2 C5 4 D5 2 C5 4 C5 | 2 F4 4 F4 2 A4 4 B4 | 2 C5 4 D5 2. C5
      | 2 C5 4 D5 2 C5 4 B4 | 2. A4 2 F4 4 F4 | 2 G4 4 G4 2 A4 4 G4 | 2 F4 4 G4 2 A4 4 A4
      | 2 C5 4 D5 2 C5 4 B4 | 2. A4 2 F4 4 F4 | 2 G4 4 G4 2 A4 4 G4 | 2 F4 4 G4 2. A4
      | 2 D4 4 D4 2 E4 4 E4 | 2. F4 C5 | 2 A4 4 A4 2 G4 4 G4 | 2. F4~ 2 F4`,
    chords: `% | F | F % Bb F % % | F | F % Bb F % % | F % Bb F % C7 | F Dm | Gm % C7 F % C7 | Dm % C F % %
      | F % Bb F % C7 | F Dm | Gm % C7 F % C7 | Dm % C F % % | Bb C7 | F | F C7 | F`,
    verses: [
      `In dul-ci ju-bi-lo__ nun sin-get und seid froh!__ Un-sers Her-zens Won-ne liegt in prae-se-pi-o__ und leuch-tet wie die Son-ne ma-tris in gre-mi-o.__ Al-pha es et O,_ Al-pha es et O.`,
      `O Je-su par-vu-le,__ nach dir ist mir so weh.__ Tröst mir mein Ge-mü-te, o pu-er op-ti-me,__ durch al-le dei-ne Gü-te, o prin-ceps glo-ri-ae.__ Tra-he me post te,_ tra-he me post te!`,
      `U-bi sunt gau-di-a?__ * Nir-gend mehr denn da,__ da die En-gel sin-gen * no-va can-ti-ca__ * und die Schel-len klin-gen in re-gis cu-ri-a.__ Ei-a, wärn wir da,_ ei-a, wärn wir da!`,
    ],
  },

  // ---------------------------------------------------------------- international
  {
    id: 'adeste-fideles', group: 'int', title: () => `Adeste fideles`, sub: () => (isEN() ? `O Come, All Ye Faithful` : `Herbei, o ihr Gläub’gen`), music: () => `John Francis Wade (1711–1786)`, words: () => `J. F. Wade, F. Oakeley (1802–1880), F. H. Ranke (1798–1876)`,
    key: [1], time: [4, 4], pickup: Q, tempo: () => [108, 4, 0, t('Feierlich')],
    notes: `4 G4 | 2 G4 4 D4 G4 | 2 A4 D4 | 4 B4 A4 B4 C5 | 2 B4 4 A4 G4
      | 2 G4 4 F4 E4 | 4 F4 G4 A4 B4 | 2 F4 4. E4 8 D4 | 2. D4 4 r
      | 2 D5 4 C5 B4 | 2 C5 B4 | 4 A4 B4 G4 A4 | 4. F4 8 E4 4 D4 G4
      | 4 G4 F4 G4 A4 | 2 G4 4 D4 B4 | 4 B4 A4 B4 C5 | 2 B4 4 A4 B4
      | 4 C5 B4 A4 G4 | 2 F4 4 G4 C5 | 2 B4 4. A4 8 G4 | 2. G4`,
    chords: '% | G | D | G D7 G C | G % D G | Em % D A7 | D A7 D G | D A7 | D | G % D7 G | D7 G | D7 G Em D7 | D % % G | G D7 G D7 | G | G D7 G C | G % D7 G | C G D7 Em | D7 % G C | G D7 | G',
    verses: [
      `A-des-te fi-de-les, lae-ti tri-um-phan-tes, ve-ni-te, ve-ni--te in Beth--le-hem. Na-tum vi-de-te Re-gem an-ge-lo--rum: Ve-ni-te ad-o-re-mus, ve-ni-te ad-o-re-mus, ve-ni-te ad-o-re-mus_ Do--mi-num!`,
      `O come, all ye faith-ful, joy-ful and tri-um-phant, O come ye, O come_ ye to Beth--le-hem; come and be-hold him, born the King of an--gels: O come, let us a-dore him, O come, let us a-dore him, O come, let us a-dore him,_ Christ_ the Lord!`,
      `Her-bei, o ihr Gläub’-gen, fröh-lich tri-um-phie-ret, o kom-met, o kom--met nach Beth--le-hem! Se-het das Kind-lein, uns zum Heil ge-bo--ren! O las-set uns an-be-ten, o las-set uns an-be-ten, o las-set uns an-be-ten den Kö${hold(2)}nig!`,
    ],
  },
  {
    id: 'jingle-bells', group: 'int', title: () => `Jingle Bells`, music: () => `James Lord Pierpont (1822–1893)`, words: () => `James Lord Pierpont (1822–1893)`,
    key: [1], time: [4, 4], tempo: () => [112, 4, 0, t('Munter')],
    notes: `8 D4 B4 A4 G4 4. D4 16 D4 D4 | 8 D4 B4 A4 G4 2 E4 | 8 E4 C5 B4 A4 2 F4 | 8 D5 D5 C5 A4 2 B4
      | 8 D4 B4 A4 G4 2 D4 | 8 D4 B4 A4 G4 4. E4 8 E4 | 8 E4 C5 B4 A4 D5 D5 D5 D5 | 8 E5 D5 C5 A4 4 G4 D5
      | 8 B4 B4 4 B4 8 B4 B4 4 B4 | 8 B4 D5 8. G4 16 A4 2 B4 | 8 C5 C5 8. C5 16 C5 8 C5 B4 B4 16 B4 B4 | 8 B4 A4 A4 B4 4 A4 D5
      | 8 B4 B4 4 B4 8 B4 B4 4 B4 | 8 B4 D5 8. G4 16 A4 2 B4 | 8 C5 C5 8. C5 16 C5 8 C5 B4 B4 16 B4 B4 | 8 D5 D5 C5 A4 2 G4`,
    chords: 'G | G C | Am D7 | D7 G | G | G C | Am D7 | D7 % G D7 | G | G | C G | A7 D7 | G | G | C G | D7 G',
    marks: { 7: { bar: 'double', brk: 'line' } }, page: { perLine: 3 },
    verses: [
      `Dash-ing through the snow in a one-horse o-pen sleigh, o’er the fields we go, laugh-ing all the way. Bells on bob-tails ring, mak-ing spir-its bright; what fun it is to ride and sing a sleigh-ing song to-night! Oh! Jin-gle bells, jin-gle bells, jin-gle all the way! Oh, what fun it is to ride in a one-horse o-pen sleigh! Hey! Jin-gle bells, jin-gle bells, jin-gle all the way! Oh, what fun it is to ride in a one-horse o-pen sleigh!`,
    ],
  },
  {
    id: 'joy-to-the-world', group: 'int', title: () => `Joy to the World`, music: () => t('Lowell Mason (1792–1872), nach Händel'), words: () => `Isaac Watts (1674–1748)`,
    key: [2], time: [2, 4], tempo: () => [84, 4, 0, t('Feierlich')],
    notes: `4 D5 8. C5 16 B4 | 4. A4 8 G4 | 4 F4 E4 | 4. D4 8 A4 | 4. B4 8 B4 | 4. C5 8 C5 | 4. D5 8 D5
      | 8 D5 C5 B4 A4 | 8. A4 16 G4 8 F4 D5 | 8 D5 C5 B4 A4 | 8. A4 16 G4 8 F4 F4
      | 8 F4 F4 F4 16 F4 G4 | 4. A4 16 G4 F4 | 8 E4 E4 E4 16 E4 F4 | 4. G4 16 F4 E4
      | 8 D4 4 D5 8 B4 | 8. A4 16 G4 8 F4 G4 | 4 F4 E4 | 2 D4`,
    chords: 'D | D | D A7 | D | G | A7 | D | D | D | D | D | D | D | A7 | A7 | D % % G | D | D A7 | D',
    marks: { 6: { brk: 'line' } },
    verses: [
      `Joy to the world! The Lord is come; let earth re-ceive her King! Let ev--’ry_ heart__ pre-pare_ him_ room,__ and heav’n and na-ture_ sing, and_ heav’n and na-ture_ sing, and_ heav’n,_ and heav’n__ and na-ture sing.`,
      `Joy to the earth! The Sav-iour reigns; let men their songs em-ploy, while fields_ and_ floods,__ rocks, hills_ and_ plains__ re-peat the sound-ing_ joy, re--peat the sound-ing_ joy, re--peat,_ re-peat__ the sound-ing joy.`,
      `He rules the world with truth and grace, and makes the na-tions prove the glo--ries_ of__ his right--eous--ness__ and won-ders of his_ love, and_ won-ders of his_ love, and_ won--ders, won${hold(2)}ders of his love.`,
    ],
  },
  {
    id: 'deck-the-halls', group: 'int', title: () => `Deck the Halls`, music: () => t('Volksweise aus Wales'), words: () => t('nach Thomas Oliphant (1799–1873)'),
    key: [2], time: [4, 4], tempo: () => [138, 4, 0, t('Munter')],
    notes: `4. A4 8 G4 4 F4 E4 | 4 D4 E4 F4 D4 | 8 E4 F4 G4 E4 4. F4 8 E4 | 4 D4 C4 2 D4
      | 4. A4 8 G4 4 F4 E4 | 4 D4 E4 F4 D4 | 8 E4 F4 G4 E4 4. F4 8 E4 | 4 D4 C4 2 D4
      | 4. E4 8 F4 4 G4 E4 | 4. F4 8 G4 4 A4 E4 | 8 F4 G#4 4 A4 8 B4 C5 4 D5 | 4 C5 B4 2 A4
      | 4. A4 8 G4 4 F4 E4 | 4 D4 E4 F4 D4 | 8 B4 B4 B4 B4 4. A4 8 G4 | 4 F4 E4 2 D4`,
    chords: 'D | D | A7 D | D A7 D % | D | D | A7 D | D A7 D % | A7 | D % % A7 | D A % D | A E7 A % | D | D | G D | D A7 D %',
    verses: [
      `Deck the halls with boughs of hol-ly, fa la la la la, la la la la! ’Tis the sea-son to be jol-ly, fa la la la la, la la la la! Don we now our gay ap-par-el, fa la la, la la la, la la la! Troll the an-cient Yule-tide car-ol, fa la la la la, la la la la!`,
      `See the blaz-ing Yule be-fore us, fa la la la la, la la la la! Strike the harp and join the cho-rus, fa la la la la, la la la la! Fol-low me in mer-ry mea-sure, fa la la, la la la, la la la, while I tell of Yule-tide trea-sure, fa la la la la, la la la la!`,
      `Fast a-way the old year pass-es, fa la la la la, la la la la! Hail the new, ye lads and lass-es, fa la la la la, la la la la! Sing we joy-ous all to-geth-er, fa la la, la la la, la la la, heed-less of the wind and weath-er, fa la la la la, la la la la!`,
    ],
  },
  {
    id: 'hark-the-herald', group: 'int', title: () => `Hark! The Herald Angels Sing`, music: () => `Felix Mendelssohn Bartholdy (1809–1847)`, words: () => `Charles Wesley (1707–1788)`,
    key: [-1], time: [4, 4], tempo: () => [108, 4, 0, t('Feierlich')],
    notes: `4 C4 F4 4. F4 8 E4 | 4 F4 A4 A4 G4 | 4 C5 C5 4. C5 8 B4 | 4 A4 G4 2 A4
      | 4 C4 F4 4. F4 8 E4 | 4 F4 A4 A4 G4 | 4 C5 G4 4. G4 8 E4 | 4 E4 D4 2 C4
      | 4 C5 C5 C5 F4 | 4 B4 A4 A4 G4 | 4 C5 C5 C5 F4 | 4 B4 A4 A4 G4
      | 4 D5 D5 D5 C5 | 4 B4 A4 2 B4 | 4 G4 8 A4 B4 4. C5 8 F4 | 4 F4 G4 2 A4
      | 4. D5 8 D5 4 D5 C5 | 4 B4 A4 2 B4 | 4 G4 8 A4 B4 4. C5 8 F4 | 4 F4 G4 2 F4`,
    chords: 'F | F % % C | F % % C7 | F C7 F % | F | F % % C | C G7 C % | C G7 C % | F | C7 F % C | F | C7 F % C7 | Bb % % F | Gm D7 Gm % | C7 F | F C7 F % | Bb % % F | Gm D7 Gm % | C7 F | F C7 F %',
    verses: [
      `Hark! The her-ald an-gels sing,_ “Glo-ry to the new-born King; peace on earth, and mer-cy mild,_ God and sin-ners rec-on-ciled!” Joy-ful, all ye na-tions, rise,_ join the tri-umph of the skies;_ with th’an-gel-ic host pro-claim, “Christ is_ born in Beth-le-hem!” Hark! The her-ald an-gels sing, “Glo-ry_ to the new-born King!”`,
      `Christ, by high-est heav’n a-dored,_ Christ, the ev-er-last-ing Lord, late in time be-hold him come,_ off-spring of the Vir-gin’s womb. Veiled in flesh the God-head see;_ hail th’in-car-nate De-i-ty,_ pleased as man with man to dwell, Je-sus,_ our Em-man-u-el. Hark! The her-ald an-gels sing, “Glo-ry_ to the new-born King!”`,
      `Hail the heav’n-born Prince of Peace!_ Hail the Sun of Right-eous-ness! Light and life to all he brings,_ ris’n with heal-ing in his wings. Mild he lays his glo-ry by,_ born that man no more may die,_ born to raise the sons of earth, born to_ give them sec-ond birth. Hark! The her-ald an-gels sing, “Glo-ry_ to the new-born King!”`,
    ],
  },
  {
    id: 'god-rest-ye', group: 'int', title: () => `God Rest Ye Merry, Gentlemen`, music: () => t('Volkslied aus England'),
    key: [1, 'moll'], time: [4, 4], pickup: Q, tempo: () => [132, 4, 0, t('Bewegt')],
    notes: `4 E4 | 4 E4 B4 B4 A4 | 4 G4 F4 E4 D4 | 4 E4 F4 G4 A4 | 2. B4 4 E4
      | 4 E4 B4 B4 A4 | 4 G4 F4 E4 D4 | 4 E4 F4 G4 A4 | 2. B4 4 B4
      | 4 C5 A4 B4 C5 | 4 D5 E5 B4 A4 | 4 G4 E4 F4 G4 | 2 A4 4 G4 A4
      | 2 B4 4 C5 B4 | 4 B4 A4 G4 F4 | 2 E4 8 G4 F4 4 E4 | 2 A4 4 G4 A4
      | 4 B4 C5 D5 E5 | 4 B4 A4 G4 F4 | 2. E4`,
    chords: '% | Em | Em | C | B7 % % Em | Em | Em | C | B7 | Am | G | Em | D % G D | G % C G | B7 % Em B7 | Em | D % G D | G D7 G Em | B7 % Em B7 | Em',
    verses: [
      `God rest ye mer-ry, gen-tle-men, let noth-ing you dis-may, re-mem-ber Christ our Sav--iour was born on Christ-mas Day, to save us all from Sa-tan’s pow’r when we were gone a-stray. O_ ti-dings of com--fort and joy, com-fort and joy, O_ ti--dings of com--fort and joy!`,
      `From God our heav’n-ly Fa--ther a bless-ed an-gel came, and un-to cer-tain shep--herds brought ti-dings of the same: how that in Beth-le-hem was born the Son of God by name. O_ ti-dings of com--fort and joy, com-fort and joy, O_ ti--dings of com--fort and joy!`,
      `“Fear not, then,” said the an--gel, “let noth-ing you af-fright; this day is born a Sav--iour of a pure Vir-gin bright, to free all those who trust in him from Sa-tan’s pow’r and might.” O_ ti-dings of com--fort and joy, com-fort and joy, O_ ti--dings of com--fort and joy!`,
    ],
  },
  {
    id: 'the-first-noel', group: 'int', title: () => `The First Noel`, music: () => t('Volkslied aus England'),
    key: [2], time: [3, 4], pickup: Q, tempo: () => [100, 4, 0, t('Ruhig')], page: { staff: 6.5 },
    notes: `8 F4 E4 | 4. D4 8 E4 F4 G4 | 2 A4 8 B4 C5 | 4 D5 C5 B4 | 2 A4 8 B4 C5
      | 4 D5 C5 B4 | 4 A4 B4 C5 | 4 D5 A4 G4 | 2 F4 8 F4 E4
      | 4. D4 8 E4 F4 G4 | 2 A4 8 B4 C5 | 4 D5 C5 B4 | 2 A4 8 B4 C5
      | 4 D5 C5 B4 | 4 A4 B4 C5 | 4 D5 A4 G4 | 2 F4 8 F4 E4
      | 4. D4 8 E4 F4 G4 | 2 A4 8 D5 C5 | 2 B4 4 B4 | 2. A4
      | 4 D5 C5 B4 | 4 A4 B4 C5 | 4 D5 A4 G4 | 2 F4`,
    chords: '% | D | A | G | D | G | D % A7 | D % A7 | D | D | A | G | D | G | D % A7 | D % A7 | D | D | A | G | D | G | D % A7 | D % A7 | D',
    marks: { 16: { bar: 'double' } },
    verses: [
      `The_ first_ No--el the_ an-gel did say was to cer-tain poor shep-herds in fields as they lay; in_ fields_ where_ they lay_ keep-ing their sheep, on a cold win-ter’s night_ that was_ so deep. No--el,_ No--el, No--el, No-el, born is the King_ of Is--ra-el!`,
      `They_ look--ed_ up and_ saw_ a star, shin-ing in_ the east_ be-yond_ them far; and_ to_ the_ earth it_ gave_ great light, and_ so it con-tin-ued both day_ and night. No--el,_ No--el, No--el, No-el, born is the King_ of Is--ra-el!`,
      `And_ by_ the_ light of_ that_ same star three_ wise_ men came_ from coun--try far; to_ seek_ for a king was_ their_ in-tent, and to fol-low the star wher-ev-er_ it went. No--el,_ No--el, No--el, No-el, born is the King_ of Is--ra-el!`,
    ],
  },
  {
    id: 'angels-we-have-heard', group: 'int', title: () => `Angels We Have Heard on High`, music: () => t('Volksweise aus Frankreich'), words: () => `James Chadwick (1813–1882)`,
    key: [-1], time: [4, 4], tempo: () => [112, 4, 0, t('Fröhlich')], page: { staff: 6.5 },
    notes: `4 A4 A4 A4 C5 | 4. C5 8 B4 2 A4 | 4 A4 G4 A4 C5 | 4. A4 8 G4 2 F4
      | 4 A4 A4 A4 C5 | 4. C5 8 B4 2 A4 | 4 A4 G4 A4 C5 | 4. A4 8 G4 2 F4
      | 2 C5 8 D5 C5 B4 A4 | 2 B4 8 C5 B4 A4 G4 | 2 A4 8 B4 A4 G4 F4 | 4. G4 8 C4 2 C4 | 4 F4 G4 A4 B4 | 2 A4 4 G4 r
      | 2 C5 8 D5 C5 B4 A4 | 2 B4 8 C5 B4 A4 G4 | 2 A4 8 B4 A4 G4 F4 | 4. G4 8 C4 2 C4 | 4 F4 G4 A4 B4 | 2 A4 G4 | 1 F4`,
    chords: 'F | F C7 F % | F | F C7 F % | F | F C7 F % | F | F C7 F % | F D7 | Gm C7 | F Bb | C | F C F Bb | F C | F D7 | Gm C7 | F Bb | C | F C F Bb | F C7 | F',
    marks: { 3: { brk: 'line' }, 7: { brk: 'line' }, 10: { brk: 'line' }, 13: { brk: 'line' }, 16: { brk: 'line' } },
    verses: [
      `An-gels we have heard on high, sweet-ly sing-ing o’er the plains, and the moun-tains in re-ply ech-o back their joy-ous strains: Glo${hold(15)}ri-a in ex-cel-sis De-o, Glo${hold(15)}ri-a in ex-cel-sis De--o!`,
      `Shep-herds, why this ju-bi-lee? Why your joy-ous strains pro-long? What the glad-some ti-dings be which in-spire your heav’n-ly song? Glo${hold(15)}ri-a in ex-cel-sis De-o, Glo${hold(15)}ri-a in ex-cel-sis De--o!`,
      `Come to Beth-le-hem and see him whose birth the an-gels sing; come, a-dore on bend-ed knee Christ the Lord, the new-born King. Glo${hold(15)}ri-a in ex-cel-sis De-o, Glo${hold(15)}ri-a in ex-cel-sis De--o!`,
    ],
  },
  {
    id: 'away-in-a-manger', group: 'int', title: () => `Away in a Manger`, music: () => `James R. Murray (1841–1905)`, words: () => t('USA 1882, Strophe 3: 1892'),
    key: [-1], time: [3, 4], pickup: Q, tempo: () => [92, 4, 0, t('Wiegend')],
    notes: `4 C5 | 4. C5 8 B4 4 A4 | 4. A4 8 G4 4 F4 | 4 F4 E4 D4 | 2 C4 4 C4
      | 4. C4 8 D4 4 C4 | 4 C4 G4 E4 | 4 D4 C4 F4 | 2 A4 4 C5
      | 4. C5 8 B4 4 A4 | 4. A4 8 G4 4 F4 | 4 F4 E4 D4 | 2 C4 4 C4
      | 4. B4 8 A4 4 G4 | 4 A4 G4 F4 | 4 G4 D4 E4 | 2 F4`,
    chords: '% | F | F | Bb | F | C7 | C7 | Bb F % | F | F | F | Bb | F | C7 | F | Gm % C7 | F',
    verses: [
      `A-way in a man-ger, no crib for a bed, the lit-tle Lord Je-sus laid down his sweet head. The stars in the sky_ looked down where he lay, the lit-tle Lord Je-sus a-sleep on the hay.`,
      `The cat-tle are low-ing, the ba-by a-wakes, but lit-tle Lord Je-sus, no cry-ing he makes. I love thee, Lord Je-sus! Look down from the sky, and stay by my cra-dle till morn-ing is nigh.`,
      `Be near me, Lord Je-sus, I ask thee to stay close by me for-ev-er, and love me, I pray; bless all the dear chil-dren in thy ten-der care, and fit us for heav-en to live with thee there.`,
    ],
  },
  {
    id: 'o-holy-night', group: 'int', title: () => `O Holy Night`, sub: () => `Cantique de Noël`, music: () => `Adolphe Adam (1803–1856)`, words: () => `John Sullivan Dwight (1813–1893)`,
    key: [0], time: [12, 8], pickup: 6 * E, tempo: () => [58, 4, 1, t('Ruhig')], page: { perLine: 3, staff: 6, margin: 10 },
    notes: `4. E4 4 E4 8 E4 | 4. G4~ 4 G4 8 G4 4 A4 8 A4 4 F4 8 A4 | 2. C5 4 G4 8 G4 4 E4 8 D4 | 4. C4 4 E4 8 F4 4. G4 4 F4 8 D4 | 2. C4 4. E4 4 E4 8 E4
      | 4. G4~ 4 G4 8 G4 4 A4 8 A4 4 F4 8 A4 | 2. C5 4 G4 8 G4 4 F#4 8 E4 | 4. B4 4 G4 8 A4 4. B4 4 C5 8 B4 | 2. E4 4. r 4 r 8 G4
      | 4. G4 A4 D4 G4 | 4 A4 8 G4 4 C5 8 E4 4. A4 4 G4 8 G4 | 4. G4 A4 D4 G4 | 4 A4 8 G4 4 C5 8 E4 2. G4
      | 2. C5~ 4. C5 4 B4 8 A4 | 2. B4~ 4. B4 4 r 8 B4 | 2. D5~ 4 D5 8 A4 4 A4 8 A4 | 2. C5 4. C5 4 r 8 C5
      | 2. E5 4. D5~ 4 D5 8 G4 | 2. C5~ 4. C5 4 B4 8 A4 | 2. G4~ 4 G4 8 G4 4 A4 8 G4 | 2. G4~ 4. G4 4 r 8 C5
      | 2. D5~ 4. D5~ 4 D5 8 G4 | 2. G5~ 8 G5 F5 E5 4. D5 | 4. C5~ 4 C5 8 C5 4. B4 4 C5 8 D5 | 2. C5`,
    chords: `% | C F | F C | C G7 | C | C F | F C | Em B7 | Em % % G7 | G7 | C | G7 | C | Am | Em | Dm | Am | C G7 | C F | C G7 | C % % G7 | G7 | C F | C G7 | C`,
    verses: [
      `O ho-ly night! The stars are bright-ly shin-ing, it is the night of the dear Sav-iour’s birth. Long lay the world in sin and er-ror pin-ing, till he ap-peared and the soul felt its worth. A thrill of hope, the wea-ry world re-joic-es, for yon-der breaks a new and glo-rious morn! Fall on your knees! O hear the an-gel voic-es! O night_ di-vine, O_ night when Christ was born! O night di-vine! O__ night, O night di--vine!`,
      `Led by the light of faith se-rene-ly beam-ing, with glow-ing hearts by his cra-dle we stand. So led by light of a star sweet-ly gleam-ing, here came the wise men from O-ri-ent land. The King of kings lay thus in low-ly man-ger, in all our tri-als born to be our friend. He knows our need, our weak-ness is no stran-ger. Be-hold_ your King, be--fore him low-ly bend! Be-hold your King, be${hold(2)}fore him low-ly_ bend!`,
    ],
  },
  {
    id: 'il-est-ne', group: 'int', title: () => `Il est né, le divin enfant`, music: () => t('Volkslied aus Frankreich'),
    key: [1], time: [4, 4], tempo: () => [116, 4, 0, t('Munter')],
    notes: `4 D4 G4 G4 8 B4 G4 | 4 D4 G4 2 G4 | 4 G4 8 G4 A4 4 B4 8 C5 B4 | 4 A4 G4 A4 D4
      | 4 D4 G4 G4 8 B4 G4 | 4 D4 G4 2 G4 | 4 G4 A4 B4 8 C5 B4 | 4 A4 D5 2 G4
      | 4 B4 C5 D5 8 C5 B4 | 4 C5 E5 2 D5 | 4 B4 C5 D5 8 E5 D5 | 4 C5 B4 B4 A4
      | 4 B4 C5 D5 8 C5 B4 | 4 C5 E5 2 D5 | 4 B4 C5 D5 8 E5 D5 | 4 C5 B4 2 A4`,
    chords: 'G | G | G | D7 G D % | G | G | G | D7 G | G D7 G % | C G | G D7 G % | D7 G % D7 | G D7 G % | C G | G D7 G % | D7 G D7 %',
    marks: { 7: { fine: true, bar: 'double' }, 15: { jump: 'dcfine' } },
    verses: [
      `Il est né, le di-vin en-fant, jou-ez, haut-bois, ré-son-nez, mu-set-tes! Il est né, le di-vin en-fant, chan-tons tous son a-vè-ne-ment! De-puis plus de qua-tre mille ans nous le pro-met-taient les pro-phè-tes, de-puis plus de qua-tre mille ans nous at-ten-dions cet heu-reux temps.`,
      `${'*'.repeat(34)} Ah! qu’il est beau, qu’il est char-mant! Ah! que ses grâ-ces sont par-fai-tes! Ah! qu’il est beau, qu’il est char-mant! Qu’il est doux, ce di-vin en-fant!`,
      `${'*'.repeat(34)} U-ne~é-table est son lo-ge-ment, un peu de pail-le, sa cou-chet-te; u-ne~é-table est son lo-ge-ment: pour un Dieu, quel a-bais-se-ment!`,
    ],
  },
  {
    id: 'tu-scendi-dalle-stelle', group: 'int', title: () => `Tu scendi dalle stelle`, music: () => `Alfonso Maria de’ Liguori (1696–1787)`, words: () => `Alfonso Maria de’ Liguori (1696–1787)`,
    key: [2], time: [6, 8], pickup: E, tempo: () => [50, 4, 1, t('Wiegend')], page: { staff: 6.5 },
    notes: `8 A4 | 4 A4 8 B4 4 A4 8 G4 | 8 G4 2 F4 8 E4 | 8 F4 G4 A4 A4 G4 F4 | 4. E4~ 4 E4 8 F4
      | 4 E4 8 F4 4 G4 8 F4 | 4. E4 B4 | 8 A4 B4 A4 G4 F4 E4 | 4. F4~ 4 F4 8 F4
      | 4 E4 8 F4 4 G4 8 F4 | 4. E4 B4 | 8 A4 B4 A4 G4 F4 E4 | 4. D4 8 F4 G4 A4
      | 4 G4 8 G4 E4 F4 G4 | 4 F4 8 F4 F4 G4 A4 | 4 G4 8 G4 E4 F4 G4 | 4. F4~ 4 F4 8 E4
      | 8 F4 G4 A4 A4 G4 F4 | 4. E4~ 4 E4 8 F4
      | 4 E4 8 F4 4 G4 8 F4 | 4. E4 B4 | 8 A4 B4 A4 G4 F4 E4 | 4. F4~ 4 F4 8 F4
      | 4 E4 8 F4 4 G4 8 F4 | 4. E4 B4 | 8 A4 B4 A4 G4 F4 E4 | 4. D4~ 4 D4`,
    chords: '% | D | D | D | A7 | A7 | A7 | D A7 | D | A7 | A7 | D A7 | D | A7 | D | A7 | D | D | A7 | A7 | A7 | D A7 | D | A7 | A7 | D A7 | D',
    verses: [
      `Tu scen-di dal-le stel-le, o Re_ del cie${hold(2)}lo, e vie-ni~in u-na grot-ta~al fred--do~e~al ge${hold(2)}lo, e vie-ni~in u-na grot-ta~al fred--do~e~al ge${hold(2)}lo. O_ Bam-bi-no mi-o di-vi-no, i-o ti ve-do qui a tre-mar; o Di-o be-a${hold(2)}to! Ah, quan-to ti co-stò l’a-ver--mi~a-ma${hold(2)}to! Ah, quan-to ti co-stò l’a-ver--mi~a-ma${hold(2)}to!`,
      `A te, che sei del mon-do~il Cre-a${hold(2)}to${hold(2)}re, man-ca-no pan-ni~e fo-co,~o mio_ Si-gno${hold(2)}re, man-ca-no pan-ni~e fo-co,~o mio_ Si-gno${hold(2)}re. Ca--ro~e-let-to par-go--let-to, quan--ta que-sta po-ver--tà più m’in--na-mo${hold(2)}ra, giac-ché ti fe-ce~a-mor po-ve--ro~an-co${hold(2)}ra, giac-ché ti fe-ce~a-mor po-ve--ro~an-co${hold(2)}ra!`,
    ],
  },
];

/** Alle Lieder: { id, group(): 'de' oder 'int', title(), from(): kurze Herkunft, make(): das Stück } */
export const CAROLS = SONGS.map(x => ({ id: x.id, group: () => (typeof x.group === 'string' ? x.group : x.group()), title: x.title, from: () => { const f = x.sub?.() || x.music(); return f[0].toUpperCase() + f.slice(1); }, make: () => build(x) }));
export { SONGS };
