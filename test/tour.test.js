import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOUR, tourDue, tempText } from '../src/ui/tour.js';
import { bubbleLines } from '../src/render/scene.js';

test('explications : le bandeau d\'état puis chaque symbole de la barre, dans l\'ordre', () => {
  assert.deepEqual(TOUR.map((s) => s.target), ['.status .day', '.status .time', '.status .wx', '.status .temp', '.status .money',
    '.it-ca', '.it-v', '.it-l', '.it-s', '.it-c', '.it-i', '.it-l', '.bar .fold']);
  assert.ok(TOUR.find((s) => s.target === '.it-l' && s.low), 'rouge = stock bas');
  assert.match(TOUR[4].text, /caisse/); assert.match(TOUR[5].text, /aujourd/);
});

test('explications : textes courts, deux lignes au plus', () => {
  for (const s of TOUR) {
    const lines = bubbleLines(s.text);
    assert.ok(lines.length <= 2 && lines.every((l) => l.length <= 42), s.text);
  }
});

test('explications : le jour 1, aide « explications », hors parcours rapide', () => {
  assert.equal(tourDue(1, false), true); assert.equal(tourDue(2, false), false); assert.equal(tourDue(1, true), false);
});

test('température : une seule espace (insécable) avant °C', () => {
  assert.match(tempText(21.4), /^21\s°C$/u); assert.doesNotMatch(tempText(21), /\s\s/);
});
