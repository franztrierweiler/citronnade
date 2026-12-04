import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createToastQueue, toastText } from '../src/ui/toasts.js';

test('messages : affichés un par un, quelques secondes chacun', () => {
  const q = createToastQueue(4000);
  q.push({from:'Oncle Franz', text:'Bravo !'}); q.push({from:'Mamie', text:'Voilà 20 € !'});
  let s = q.step(0, false);
  assert.equal(s.started.from, 'Oncle Franz'); assert.equal(q.current.from, 'Oncle Franz');
  s = q.step(3999, false); assert.equal(s.started, null); assert.equal(q.current.from, 'Oncle Franz');
  s = q.step(4000, false); assert.equal(s.started.from, 'Mamie');
  s = q.step(8000, false); assert.equal(s.started, null); assert.equal(q.current, null);
});

test('messages : en attente tant qu\'un panneau couvre la scène', () => {
  const q = createToastQueue(4000);
  q.push({from:'Papi', text:'Voilà 10 € !'});
  assert.equal(q.step(0, true).started, null); assert.equal(q.current, null);
  assert.equal(q.step(50000, false).started.from, 'Papi');
  q.dismiss(); assert.equal(q.current, null);
});

test('messages : texte court, une ligne', () => {
  assert.equal(toastText(['Bonjour Camille !', 'Il fera beau.']), 'Bonjour Camille !');
  assert.equal(toastText('Voilà 20 € pour ta cagnotte !'), 'Voilà 20 € pour ta cagnotte !');
  assert.ok(toastText('x'.repeat(80)).length <= 48);
  assert.ok(toastText('x'.repeat(80)).endsWith('…'));
});
