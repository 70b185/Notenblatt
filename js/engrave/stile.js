// Vier Erscheinungsbilder. Jeder Stil bringt seine Notenzeichen, Textschriften und Strichstärken mit.
//
// Strichstärken in Zwischenräumen. text: Rolle → [Schrift, Größenfaktor].

import klassisch from './zeichen/klassisch.js';
import modern from './zeichen/modern.js';
import jazz from './zeichen/jazz.js';
import skizze from './zeichen/skizze.js';

const all = (font, k, extra = {}) => ({ title: [font, k], sub: [font, k], credit: [font, k], foot: [font, k], tempo: [font, k], tempoNum: [font, k], words: [font, k], volta: [font, k], barnum: [font, k], chord: [font, k], grip: [font, k], count: [font, k], ...extra });

export const STYLES = {
  klassisch: {
    id: 'z', name: 'Klassisch', note: 'gestochen wie im Notenverlag', glyphs: klassisch,
    stem: 0.12, line: 0.13, ledger: 0.16, thin: 0.16, thick: 0.5, beam: 0.5, step: 0.75,
    text: { ...all('serif', 1), title: ['serifBold', 1], sub: ['serifItalic', 1], tempo: ['serifBold', 1], words: ['serifBold', 1], barnum: ['serifItalic', 1], chord: ['serifBold', 1.02], grip: ['sans', 1] },
  },
  modern: {
    id: 'm', name: 'Modern', note: 'schlank und serifenlos', glyphs: modern,
    stem: 0.1, line: 0.09, ledger: 0.12, thin: 0.11, thick: 0.4, beam: 0.42, step: 0.7, straight: true, left: true,
    text: { ...all('sans', 0.9), title: ['sansMedium', 0.86], sub: ['sans', 0.86], credit: ['sans', 0.88], tempo: ['sansMedium', 0.88], words: ['sansMedium', 0.86], chord: ['sansMedium', 0.94], barnum: ['sans', 0.8] },
  },
  jazz: {
    id: 'j', name: 'Jazz', note: 'mit breiter Feder wie im Realbook', glyphs: jazz,
    stem: 0.16, line: 0.12, ledger: 0.17, thin: 0.2, thick: 0.56, beam: 0.56, step: 0.84, caps: true,
    text: { ...all('jazz', 1.04), title: ['jazz', 1.12], chord: ['jazz', 1.2], grip: ['jazz', 1.05] },
  },
  skizze: {
    id: 's', name: 'Skizze', note: 'locker mit der Hand hingeschrieben', glyphs: skizze,
    stem: 0.14, line: 0.1, ledger: 0.15, thin: 0.15, thick: 0.46, beam: 0.46, step: 0.76, wobble: 1, underline: true,
    text: { ...all('hand', 1.22), title: ['handBold', 1.3], sub: ['hand', 1.25], tempo: ['handBold', 1.24], words: ['handBold', 1.2], chord: ['handBold', 1.32], grip: ['hand', 1.3], barnum: ['hand', 1.15] },
  },
};
export const styleOf = name => STYLES[name] || STYLES.klassisch;
