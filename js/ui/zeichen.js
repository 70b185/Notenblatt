// Vortragszeichen: Artikulation, Dynamik, Bögen.

import { app, edit, emit } from './app.js';
import * as S from '../model/score.js';
import { say } from './dom.js';
import { t } from '../sprache.js';

export const SIGNS = [
  ['staccato', 'Staccato', 'articStaccatoAbove'], ['tenuto', 'Tenuto', 'articTenutoAbove'], ['akzent', 'Akzent', 'articAccentAbove'], ['marcato', 'Marcato', 'articMarcatoAbove'], ['fermate', 'Fermate', 'fermataAbove'],
];
export const DYNS = [['pp', 'dynamicPP'], ['p', 'dynamicPiano'], ['mp', 'dynamicMP'], ['mf', 'dynamicMF'], ['f', 'dynamicForte'], ['ff', 'dynamicFF'], ['sfz', 'dynamicSforzato']];
const nameOf = s => (DYNS.some(d => d[0] === s) ? t('Dynamik {zeichen}', { zeichen: s }) : t(SIGNS.find(x => x[0] === s)?.[1] || (s === 'bogen' ? 'Bindebogen' : 'Haltebogen')));

let bow = null; // begonnener Bindebogen: { id: erste Note, key: mit der Taste C begonnen }
/** Erste Note des begonnenen Bindebogens, sonst null. Ist sie gelöscht oder zur Pause geworden, ist auch der Bogen weg. */
export function pending() { if (bow && !S.findEvent(app.score, bow.id)?.ev.p.length) bow = null; return bow?.id ?? null; }
/** Beginnt einen Bindebogen an der Note oder beendet dort den begonnenen. true = beendet */
export function bowAt(id, key = false) {
  const a = pending();
  bow = a ? null : { id, key };
  if (a && a !== id && edit(s => (S.toggleSlur(s, a, id) ? undefined : false)) === false) say('Ein Bogen verbindet Noten im selben System.');
  return !!a;
}
/** Verwirft einen begonnenen Bogen. Einer von der Taste C übersteht den Wechsel von Reiter und Werkzeug, außer mit all. */
export function resetSign(all = false) { if (all || !bow?.key) bow = null; }
export const byKey = () => !!bow?.key;
export const signName = () => nameOf(app.tool.sign);
export const signHint = () => (app.tool.sign === 'bogen' ? (pending() ? 'Bindebogen: jetzt die letzte Note anklicken.' : 'Bindebogen: erste Note anklicken, dann die letzte.') : t('{zeichen}: Note anklicken, noch einmal anklicken entfernt das Zeichen.', { zeichen: nameOf(app.tool.sign) }));

/** Setzt oder entfernt das gewählte Zeichen an einer Note. */
export function applySign(id, sign = app.tool.sign) {
  if (sign === 'bogen') {
    app.sel = bowAt(id) ? null : { ids: [id], k: null };
    emit('select');
    return;
  }
  if (sign === 'halte') return tie([id]);
  edit(s => { if (DYNS.some(d => d[0] === sign)) S.setDyn(s, id, sign); else S.toggleArt(s, id, sign); });
}
export function tie(ids, k = null) {
  let ok = false;
  if (edit(s => { for (const id of ids) if (S.toggleTie(s, id, k)) ok = true; return ok ? undefined : false; }) === false) say('Ein Haltebogen braucht direkt danach denselben Ton.');
}
/** Zeichen auf alles Markierte. Den Bindebogen setzt slur() in eingabe.js. */
export function applyToSelection(sign) {
  const ids = app.sel?.ids;
  if (!ids) return false;
  if (sign === 'halte') { tie(ids, app.sel.k); return true; }
  edit(s => { for (const id of ids) if (DYNS.some(d => d[0] === sign)) S.setDyn(s, id, sign); else S.toggleArt(s, id, sign); });
  return true;
}
