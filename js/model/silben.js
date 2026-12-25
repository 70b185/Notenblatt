// Wörter in Singsilben trennen, deutsch und englisch. Beides sind Faustregeln: meistens richtig, nicht immer.
//
// german() und english() liefern die Stellen, an denen ein Wort getrennt wird.

// ---------------------------------------------------------------- Deutsch

const VOWEL = 'aeiouyäöüáàâéèêëíìîïóòôúùûœæ';
const PAIR = /^(aa|ee|oo|ai|ay|ei|ey|au|äu|eu|ie)/;
const UNIT = /^(sch|ch|ck|ph|th|qu|rh|sh)/;
const ONSET = new Set(['schl', 'schm', 'schn', 'schr', 'schw', 'bl', 'br', 'dr', 'fl', 'fr', 'gl', 'gr', 'kl', 'kn', 'kr', 'pfl', 'pl', 'pr', 'spr', 'str', 'tr', 'zw']);
/** Trennt ein deutsches Wort in Sprechsilben. Zusammengesetzte Wörter gelingen meist, nicht immer. */
function german(word) {
  const low = word.toLocaleLowerCase('de');
  // in Laute zerlegen: v = Selbstlaut (auch doppelte), k = Mitlaut (auch sch, ch, ck …)
  const u = [];
  for (let i = 0; i < low.length;) {
    const rest = low.slice(i), y = low[i] === 'y' && VOWEL.includes(low[i + 1] || '');
    const n = UNIT.exec(rest)?.[0].length || (PAIR.exec(rest)?.[0].length ?? 1), v = !UNIT.test(rest) && VOWEL.includes(low[i]) && !y;
    u.push({ at: i, v, t: low.slice(i, i + n) }); i += n;
  }
  const cuts = new Set(), prefix = /^(ver|zer|ent|er|un|aus|miss|vor)(?=[aeiouäöü])/.exec(low);
  if (prefix && low.length > prefix[0].length + 2) cuts.add(prefix[0].length);
  let last = -1;
  u.forEach((x, i) => {
    if (!x.v) return;
    if (last >= 0) {
      const mid = u.slice(last + 1, i);
      let k = i; // hier beginnt die neue Silbe
      if (mid.length) {
        k = i - 1;
        if (mid.length > 2 || (mid.length === 2 && last < 0)) for (let j = Math.max(1, mid.length - 3); j < mid.length - 1; j++) if (ONSET.has(mid.slice(j).map(q => q.t).join('')) ) { k = last + 1 + j; break; }
        if (k === i - 1 && mid.length > 2 && /^s[tp]$/.test(mid.slice(-2).map(q => q.t).join('')) && /[bdgkpt]$/.test(mid.at(-3).t)) k = i - 2; // Abend-stern
      }
      const at = u[k].at;
      if (![...cuts].some(c => c > u[last].at && c <= x.at)) cuts.add(at);
    }
    last = i;
  });
  return cuts;
}

// ---------------------------------------------------------------- Englisch

// Häufige Wörter, die sich an keine Regel halten
const SPECIAL = new Map(`an-y an-y-bod-y an-y-more an-y-one an-y-thing an-y-way an-y-where ev-ery ev-ery-bod-y ev-ery-day ev-ery-one ev-ery-thing ev-ery-where
  man-y ver-y bod-y no-bod-y some-bod-y some-one cit-y pit-y bus-y busi-ness stud-y cop-y mon-ey hon-ey o-ver o-pen e-ven eve-ning bro-ken spo-ken cho-sen fro-zen sto-len wa-ter pa-per
  fa-ther su-per fe-ver ti-ger spi-der an-oth-er for-ev-er how-ev-er what-ev-er when-ev-er wher-ev-er who-ev-er with-out with-in up-on no-where may-be beau-ti-ful beau-ty
  peo-ple i-de-a i-de-as re-al real-ly re-al-i-ty re-al-ize re-al-ized re-ac-tion cre-ate cre-at-ed cre-a-tion cre-a-tor cre-a-tive are-a are-as the-a-ter the-a-tre mu-se-um no-el po-em po-et po-et-ry qui-et qui-et-ly sci-ence so-ci-e-ty di-et
  sav-ior be-hav-ior shep-herd shep-herds o'er cru-el fu-el ru-in ar-gue awe-some wednes-day mar-riage car-riage sol-dier sol-diers su-i-cide sci-en-tist on-ly be-lov-ed sa-cred hun-dred na-ked wick-ed dar-ling noth-ing hal-le-lu-jah al-le-lu-ia rhy-thm
  is-n't was-n't has-n't had-n't did-n't does-n't could-n't would-n't should-n't must-n't`.split(/\s+/).map(w => [w.replace(/-/g, ''), w]));
const SILENT = /^(some|home|base|life|time|love|lone|fire|there|where|here|side|name|place|one|game|make|like|wife|safe|bare|fare|store|face|space|white|blue|more)(?=[^aeiouy'][a-z]*[aeiouy])/; // stummes e in der Mitte: some-times
const PAIRS = /^(eau|ai|au|ay|ea|ee|ei|eu|ey|ie|oa|oe|oi|oo|ou|oy|ue|ui|uy|[aeo]w(?![aeiou]|y(?![aeiou]))|[aeiouy])/;
const SOUND = /^(tch|ch|sh|th|ph|gh|wh|ck|qu|gu(?=[aeiouy])|[a-z']|.)/;
const START = new Set('bl br cl cr dr fl fr gl gr pl pr sk sl sm sn sp st sw tr tw thr shr str spr spl scr squ'.split(' '));

function english(word) {
  const low = word.toLowerCase().replace(/’/g, "'"), known = SPECIAL.get(low), cuts = new Set();
  if (known) { let at = 0; for (const p of known.split('-').slice(0, -1)) cuts.add((at += p.length)); return cuts; }
  const front = SILENT.exec(low);
  if (front && !/^(onero|liken|storey|moree)/.test(low)) { const n = front[0].length; cuts.add(n); for (const c of english(low.slice(n))) cuts.add(n + c); return cuts; }

  // Selbstlaute suchen; dazwischen Mitlaute, ch, th, ck … als ein Laut
  const units = [];
  for (let i = 0; i < low.length;) {
    const rest = low.slice(i), before = low[i - 1] || '';
    const glide = low[i] === 'y' && (!i || (/[aeiouw]/.test(before) && /^y[aeiou]/.test(rest))); // yes, be-yond, law-yer
    const inner = units.some(u => u.v), stem = low.slice(0, i);
    const soft = inner && ((/([tcsgx]|sh|ll)$/.test(stem) && /^i[aou]/.test(rest)) || (before === 'n' && /^io(?!us)/.test(rest)) || (before === 'g' && /^eo(us|n)/.test(rest))); // na-tion, mil-lion, sur-geon
    let v = !glide && !soft && PAIRS.exec(rest)?.[0];
    if (v && v.length > 1 && ((v.endsWith('y') && /^[aeiou]/.test(rest.slice(v.length))) || (v.endsWith('i') && /^ngs?$/.test(rest.slice(v.length))) || (v === 'ie' && inner && !/[tcs]$/.test(stem) && /^(rs?|st|nts?|nces?|ns?)$/.test(rest.slice(2))))) v = v.slice(0, -1); // play-er, go-ing, hap-pi-er
    const text = v || (soft ? low[i] : SOUND.exec(rest)[0]);
    units.push({ at: i, v: !!v, t: text }); i += text.length;
  }
  const heads = () => units.filter(u => u.v), mute = u => { u.v = false; };
  // stumme Endungen: love, loved, loves; aber want-ed, ros-es, lit-tle, trem-bled
  const e = units.findLast(u => u.v);
  if (e && e.t === 'e' && heads().length > 1) {
    const tail = low.slice(e.at), stem = low.slice(0, e.at), light = /[bcdfgkptz]l$/.test(stem);
    if ((tail === 'e' && !light) || (tail === 'ed' && !/[td]$/.test(stem) && !light) || (tail === 'es' && !/([sxzcg]|sh|ch)$/.test(stem) && !light)) mute(e);
  }
  for (const u of units) if (u.v && u.t === 'e' && /^e(ly|ness|ment|ful|less|ty)/.test(low.slice(u.at)) && heads()[0] !== u) mute(u); // lone-ly, move-ment

  const list = heads();
  for (let k = 1; k < list.length; k++) {
    const a = units.indexOf(list[k - 1]) + 1, b = units.indexOf(list[k]), mid = units.slice(a, b), tail = low.slice(list[k].at), n = mid.length, last = mid.at(-1)?.t;
    let c = b; // hier beginnt die neue Silbe
    const own = /^(ing|ings|ed|es|er|ers|en|est)$/.test(tail); // Endung an einem ganzen Wort: com-ing, riv-er
    const twin = n === 2 && mid[0].t === mid[1].t;
    const quote = mid.findIndex(u => u.t === "'");
    if (quote >= 0 && quote < n - 1) c = a + quote + 1; // ev'-ry
    else if (n > 1 && /[ie]/.test(last)) c = b - 2; // na-tion
    else if (n > 1 && last === 'l' && /[bcdfgkptz]$/.test(mid.at(-2).t) && /^(e|es|ed|ing|ings)$/.test(tail)) c = mid.at(-2).t === 'ck' ? b - 1 : b - 2; // lit-tle, trem-bling
    else if (/^(ing|ings|ed|es)$/.test(tail)) c = twin && !/[lsfz]/.test(last) ? b - 1 : b; // run-ning, call-ing
    else if (n === 1) c = last === 'x' || last === 'ck' || (own && last !== 'qu') || (tail === 'y' && list[k - 1].t === 'ea') ? b : b - 1;
    else if (n > 1) {
      c = b - 1;
      const pair = mid.slice(-2).map(u => u.t).join(''), three = mid.slice(-3).map(u => u.t).join('');
      if (n > 3 && START.has(three)) c = b - 3;
      else if (n === 3 && START.has(three) && !three.startsWith('s')) c = b - 3;
      else if (START.has(pair) && (n > 2 || !pair.startsWith('s'))) c = b - 2;
    }
    cuts.add(units[c].at);
  }
  return cuts;
}

// ---------------------------------------------------------------- Text

const WORDS_EN = /\b(the|and|you|your|my|is|are|of|to|it|i|me|we|be|on|with|for|that|this|when|what|don't|i'm|it's|love|night)\b/gi, WORDS_DE = /\b(der|die|das|und|ich|du|ist|nicht|ein|eine|es|wir|mir|mich|dich|dir|mein|dein|von|zu|mit|auf|den|dem|im|nur|wie)\b|[äöüß]/gi;
/** Ist der Text englisch? Es zählen die häufigsten kleinen Wörter; ohne Hinweis entscheidet fallback. */
export function isEnglish(text, fallback = false) {
  const en = (text.match(WORDS_EN) || []).length, de = (text.match(WORDS_DE) || []).length;
  return en === de ? fallback : en > de;
}
/** Trennt ein Wort in Silben; Satzzeichen und schon Getrenntes bleiben, wie sie sind. */
export function hyphenate(word, en = false) {
  const m = /^([^\p{L}]*)(.*?)([^\p{L}]*)$/u.exec(word), core = m[2];
  if (core.length < 3 || /[-_*~]/.test(core)) return word;
  const cuts = [...(en ? english : german)(core)].filter(c => c > 0 && c < core.length).sort((a, b) => a - b);
  return m[1] + [0, ...cuts].map((c, i) => core.slice(c, cuts[i])).join('-') + m[3];
}
/** Trennt alle Wörter, die noch keine Trennstriche haben. */
export function hyphenateText(text, fallback = false) {
  const en = isEnglish(text.replace(/-/g, ''), fallback);
  return text.split(/(\s+)/).map(w => (/\s/.test(w) ? w : hyphenate(w, en))).join('');
}
