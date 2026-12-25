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

let from = null; // erste Note eines Bindebogens
export const pending = () => !!from;
export const signName = () => nameOf(app.tool.sign);
export const signHint = () => (app.tool.sign === 'bogen' ? (from ? 'Bindebogen: jetzt die letzte Note anklicken.' : 'Bindebogen: erste Note anklicken, dann die letzte.') : t('{zeichen}: Note anklicken, noch einmal anklicken entfernt das Zeichen.', { zeichen: nameOf(app.tool.sign) }));

/** Setzt oder entfernt das gewählte Zeichen an einer Note. */
export function applySign(id, sign = app.tool.sign) {
  if (sign === 'bogen') {
    if (!from || !S.findEvent(app.score, from)) { from = id; app.sel = { ids: [id], k: null }; emit('select'); return; }
    const a = from; from = null;
    app.sel = null;
    if (a !== id && edit(s => (S.toggleSlur(s, a, id) ? undefined : false)) === false) say('Ein Bogen verbindet Noten im selben System.');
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
/** Zeichen auf alles Markierte; bei Bögen zählt erste und letzte Note. */
export function applyToSelection(sign) {
  const ids = app.sel?.ids;
  if (!ids) return false;
  if (sign === 'bogen') { if (ids.length < 2) { from = ids[0]; return false; } edit(s => (S.toggleSlur(s, ids[0], ids.at(-1)) ? undefined : false)); return true; }
  if (sign === 'halte') { tie(ids, app.sel.k); return true; }
  edit(s => { for (const id of ids) if (DYNS.some(d => d[0] === sign)) S.setDyn(s, id, sign); else S.toggleArt(s, id, sign); });
  return true;
}
export const resetSign = () => { from = null; };
