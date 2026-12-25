import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { assume, caption, guess, keyboard, learn, signKey } from '../js/ui/belegung.js';

beforeEach(() => assume('de'));
const signs = () => [1, -1, 0].map(signKey).join(' ');

test('Vermutung: deutsch, sobald etwas dafür spricht', () => {
  assert.equal(guess(['de-AT', 'en'], 'de'), 'de'); assert.equal(guess(['en-US', 'de'], 'en'), 'de'); assert.equal(guess(['en-US'], 'de'), 'de');
  assert.equal(guess(['en-GB', 'en'], 'en'), 'en'); assert.equal(guess(undefined, 'en'), 'en');
});
test('Aufschriften und Vorzeichen ohne Umschalt', () => {
  assert.equal(['KeyY', 'KeyZ', 'Semicolon', 'Quote', 'KeyA'].map(caption).join(' '), 'Z Y Ö Ä A'); assert.equal(signs(), '# B N');
  assume('en');
  assert.equal(['KeyY', 'KeyZ', 'Semicolon', 'Quote', 'KeyA'].map(caption).join(' '), "Y Z ; ' A"); assert.equal(signs(), '= - N');
});
test('Ein Tastendruck stellt die Vermutung richtig', () => {
  assert.equal(learn('KeyA', 'a'), false); assert.equal(learn('KeyZ', 'y'), false); assert.equal(keyboard(), 'de');
  assert.equal(learn('KeyZ', 'z'), true); assert.equal(keyboard(), 'en'); assert.equal(signs(), '= - N');
  assert.equal(learn('KeyY', 'z'), true); assert.equal(keyboard(), 'de');
  assume('de'); assert.equal(learn('Minus', '-'), true); assert.equal(keyboard(), 'en');
  assume('en'); assert.equal(learn('Minus', 'ß'), true); assert.equal(keyboard(), 'de'); assert.equal(caption('Minus'), 'ß');
  assert.equal(learn('Digit3', '3'), false); assert.equal(learn('Equal', 'Dead'), false); assert.equal(learn('KeyQ', undefined), false);
});
test('Andere Belegungen: einzelne Tasten überschreiben, ohne hin und her zu springen', () => {
  assume('en'); // schwedisch: Z und Y wie englisch, aber Ö und Ä, das Kreuz auf Umschalt+3
  for (const [c, k] of [['KeyZ', 'z'], ['KeyY', 'y'], ['Semicolon', 'ö'], ['Quote', 'ä'], ['Minus', '+'], ['Equal', '´'], ['Slash', '-']]) learn(c, k);
  assert.equal(keyboard(), 'en'); assert.equal(['KeyY', 'KeyZ', 'Semicolon', 'Quote'].map(caption).join(' '), 'Y Z Ö Ä'); assert.equal(signs(), '# B N');
  assume('en'); for (const [c, k] of [['KeyA', 'q'], ['KeyQ', 'a'], ['KeyW', 'z'], ['Semicolon', 'm'], ['KeyZ', 'w']]) learn(c, k); // französisch
  assert.equal(['KeyA', 'KeyW', 'Semicolon', 'KeyZ'].map(caption).join(' '), 'Q Z M W');
});
