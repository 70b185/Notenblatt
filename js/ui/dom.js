// Kleine Helfer für die Oberfläche: Elemente bauen, Notenzeichen als Symbole.

import { Pen, glyphBox, inStyle } from '../engrave/pen.js';
import { itemsSVG } from '../engrave/svg.js';

export const $ = id => document.getElementById(id);

/** Baut ein Element. on…-Funktionen werden Ereignisse, alles andere Attribute. */
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v; // nur für selbst erzeugte Zeichnungen
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = !!v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false));
  return e;
}

/** Notenzeichen aus Bravura, sp = Pixel je Zwischenraum. */
export function glyphIcon(name, sp = 5.6, pad = 0) {
  const [x0, y0, x1, y1] = inStyle('klassisch', () => glyphBox(name)), w = x1 - x0 + 2 * pad, hh = y1 - y0 + 2 * pad;
  return `<svg width="${(w * sp).toFixed(1)}" height="${(hh * sp).toFixed(1)}" viewBox="${x0 - pad} ${y0 - pad} ${w} ${hh}" aria-hidden="true"><use href="#z-${name}"/></svg>`;
}
/** Zeichnung mit der Feder des Notensatzes. box: [x, y, Breite, Höhe] in Zwischenräumen */
export function penIcon(draw, box, sp = 5.6) {
  const pen = new Pen();
  inStyle('klassisch', () => draw(pen));
  return `<svg width="${box[2] * sp}" height="${box[3] * sp}" viewBox="${box.join(' ')}" aria-hidden="true">${itemsSVG(pen.out)}</svg>`;
}
export const svgIcon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
export const keyHint = s => (isMac ? s.replace('Strg+', '⌘').replace('Umschalt+', '⇧') : s);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const narrow = () => matchMedia('(max-width: 1080px)').matches;

let timer = 0;
/** Kurze Meldung am unteren Rand. */
export function say(text, ms = 3800) {
  const m = $('meldung');
  m.textContent = text; m.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { m.hidden = true; }, ms);
}

/** Aufklappfenster neben einem Punkt oder Element; schließt bei Klick daneben oder Escape. */
let closeCurrent = null;
export function popover(content, anchor, { cls = '', onClose, focus = true } = {}) {
  closePopover();
  const p = $('popover');
  p.className = 'popover ' + cls;
  p.replaceChildren(...[content].flat());
  p.hidden = false;
  const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { right: anchor.left + anchor.width, ...anchor };
  // unter oder über der Stelle, sonst daneben; wächst der Inhalt, rückt das Fenster nach
  let side = null;
  const put = () => {
    const w = p.offsetWidth, hh = p.offsetHeight, below = r.bottom + 8 + hh <= innerHeight, above = r.top - 8 - hh >= 0;
    if (!side || (side === 'unten' && !below) || (side === 'oben' && !above)) side = below ? 'unten' : above ? 'oben' : r.right + 12 + w <= innerWidth - 8 ? 'rechts' : r.left - 12 - w >= 8 ? 'links' : 'mitte';
    const x = side === 'rechts' ? r.right + 12 : side === 'links' ? r.left - 12 - w : r.left + r.width / 2 - w / 2;
    const y = side === 'unten' ? r.bottom + 8 : side === 'oben' ? r.top - 8 - hh : r.top + (r.bottom - r.top) / 2 - hh / 2;
    p.style.left = clamp(x, 8, Math.max(8, innerWidth - w - 8)) + 'px';
    p.style.top = clamp(y, 8, Math.max(8, innerHeight - hh - 8)) + 'px';
  };
  put();
  const watch = new ResizeObserver(put);
  watch.observe(p);
  const back = document.activeElement;
  const away = e => { if (!p.contains(e.target) && !(anchor.contains && anchor.contains(e.target))) closePopover(); };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); closePopover(); } };
  setTimeout(() => document.addEventListener('pointerdown', away, true));
  p.addEventListener('keydown', esc);
  closeCurrent = () => {
    closeCurrent = null; watch.disconnect(); p.hidden = true; p.replaceChildren();
    document.removeEventListener('pointerdown', away, true); p.removeEventListener('keydown', esc);
    onClose?.();
    if (back?.isConnected && (document.activeElement === document.body || !document.activeElement)) back.focus?.({ preventScroll: true });
  };
  if (focus) p.querySelector('[autofocus], input, button')?.focus({ preventScroll: true });
  return p;
}
export function closePopover() { closeCurrent?.(); }

/** Rückfrage. Ergebnis: Wert des gedrückten Knopfs oder null. */
export function ask(title, text, buttons) {
  const d = $('dialog');
  return new Promise(res => {
    const done = v => { d.close(); res(v); };
    d.replaceChildren(h('h2', {}, title), h('p', {}, text), h('div', { class: 'knoepfe' }, buttons.map(([label, value, main]) => h('button', { type: 'button', class: 'knopf' + (main ? ' voll' : ''), onclick: () => done(value) }, label))));
    d.oncancel = () => res(null);
    d.showModal();
  });
}
