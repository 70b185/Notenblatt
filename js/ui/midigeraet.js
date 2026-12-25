// MIDI-Keyboard: spielt in die Klaviatur, genau wie die Computertastatur.
//
//   Tasten            Töne, mehrere zugleich ergeben einen Akkord
//   Haltepedal        Enter: Note setzen, dann weiter
//   Pitch-Rad         Pfeil links und rechts: Position, beim Anpassen die Länge
//
// Geht nur in Browsern mit Web MIDI (Chrome, Edge, Firefox) und nach Erlaubnis.

import { say } from './dom.js';
import { t } from '../sprache.js';

let access = null, handlers = null, pedal = false, wheel = 0, repeat = 0;
const down = new Set(), hooks = [];
export const midi = { state: 'aus', name: '' }; // aus | an (verbunden, kein Gerät) | geraet
export const onChange = fn => hooks.push(fn);
export const possible = () => typeof navigator.requestMIDIAccess === 'function';

function set(state, name = '') { Object.assign(midi, { state, name }); hooks.forEach(fn => fn()); }

/** Nimmt Geräte in Betrieb; wird auch beim An- und Abstecken aufgerufen. */
function scan() {
  const list = [...access.inputs.values()].filter(i => i.state !== 'disconnected' && !/through port/i.test(i.name || ''));
  for (const i of list) i.onmidimessage = message;
  const was = midi.state, name = list.map(i => i.name || t('MIDI-Gerät')).join(', ');
  if (!list.length) release();
  if (was === 'geraet' && !list.length) say('Das MIDI-Keyboard ist nicht mehr verbunden.');
  if (was !== 'geraet' && list.length) say(t('{name} ist verbunden. Pedal ist Enter, das Pitch-Rad wirkt wie Pfeil links und rechts.', { name }), 7000);
  set(list.length ? 'geraet' : 'an', name);
}

/** Fragt nach Erlaubnis und verbindet. quiet: ohne Meldungen (beim Laden, wenn schon erlaubt). */
export async function connect(quiet = false) {
  if (!possible()) { if (!quiet) say('Dieser Browser kann keine MIDI-Keyboards ansprechen. Mit Chrome oder Edge geht es.', 7000); return false; }
  try {
    access = await navigator.requestMIDIAccess({ sysex: false });
    access.onstatechange = scan;
    set('an');
    scan();
    if (!quiet && midi.state === 'an') say('Noch kein MIDI-Keyboard gefunden. Einfach anstecken, es wird dann erkannt.', 6000);
    return true;
  } catch (e) {
    if (!quiet) {
      const framed = globalThis.claude?.use || self !== top;
      say(framed ? 'Hier in Claude darf die Seite nicht auf MIDI-Geräte zugreifen. Auf deiner eigenen Webseite geht es.' : e?.name === 'SecurityError' || e?.name === 'NotAllowedError' ? 'Der Browser hat den Zugriff auf MIDI abgelehnt. Erlauben lässt er sich in den Einstellungen der Seite, links neben der Adresse.' : 'Das MIDI-Keyboard ließ sich nicht ansprechen.', 8000);
    }
    return false;
  }
}

function release() { for (const n of down) handlers.up('MIDI' + n); down.clear(); clearInterval(repeat); wheel = 0; }

function message({ data }) {
  const [status, a, b = 0] = data, kind = status & 0xf0;
  if (status >= 0xf0) return; // Takt und Lebenszeichen, die manche Geräte laufend schicken
  if (document.querySelector('dialog[open]')) return;
  if (kind === 0x90 && b > 0) { down.add(a); handlers.down('MIDI' + a, a, b / 127); }
  else if (kind === 0x80 || kind === 0x90) { down.delete(a); handlers.up('MIDI' + a); }
  else if (kind === 0xb0 && a === 64) { const on = b >= 64; if (on && !pedal) handlers.enter(); pedal = on; }
  else if (kind === 0xb0 && (a === 120 || a === 123)) release();
  else if (kind === 0xe0) bend(((b << 7) | a) - 8192);
}
/** Das Rad löst einen Schritt aus und wiederholt ihn, solange es ausgelenkt bleibt. */
function bend(v) {
  const dir = Math.abs(v) > 4500 ? Math.sign(v) : Math.abs(v) < 1800 ? 0 : wheel;
  if (dir === wheel) return;
  wheel = dir;
  clearInterval(repeat);
  if (!dir || down.size) return; // während eine Taste klingt, ist es ein echtes Ziehen am Ton (auch bei MPE-Geräten)
  handlers.arrow(dir);
  let n = 0;
  repeat = setInterval(() => { if (++n > 2) handlers.arrow(dir); }, 150);
}

export function init(h) {
  handlers = h;
  // schon früher erlaubt: gleich verbinden
  navigator.permissions?.query({ name: 'midi' }).then(p => { if (p.state === 'granted' && possible()) connect(true); }, () => {});
}
