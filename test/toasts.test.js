import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createToastQueue, toastText, adviceIntro, primeurAck, PRIMEUR_ACKS, ADVICE_LEAD_MS } from '../src/ui/toasts.js';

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

test('messages : un message arrivé pendant un panneau attend sa fermeture (bip, geste de Camille)', () => {
  const q = createToastQueue(4000), m = {from:'Mamie', text:'Voilà 20 € !'};
  q.push(m);
  for (const t of [0, 1000, 9000]) assert.equal(q.step(t, true).started, null);
  assert.ok(q.has(m));
  const s = q.step(9500, false);
  assert.equal(s.started.from, 'Mamie');
  assert.equal(q.step(13499, false).started, null); assert.equal(q.current.from, 'Mamie'); // durée comptée depuis l'affichage
});

test('messages : durée propre à un message, has() jusqu\'à la fin de son affichage', () => {
  const q = createToastQueue(4000), m = {from:'Oncle Franz', text:'Demain il fait chaud.', ms:3000};
  q.push(m);
  assert.ok(q.has(m));
  q.step(100, false); assert.ok(q.has(m));
  q.step(3099, false); assert.ok(q.has(m));
  q.step(3100, false); assert.equal(q.has(m), false);
});

const fakePhone = () => {
  const log = [];
  return { log, close() { log.push('close'); }, advice(a, cb, o) { log.push(['advice', a.text[0], o]); } };
};

test('17 h : conseil de Franz en bandeau (téléphone fermé), environ 3 s, puis la soirée', async () => {
  const q = createToastQueue(4000), phone = fakePhone(), advice = {text:['Demain il fera chaud.', 'Prends 4 kg.'], order:{}};
  let now = 0;
  const until = async (cond) => {
    for (;;) {
      const s = q.step(now, false);
      if (s.started) phone.log.push(['toast', s.started.from, s.started.text]);
      if (cond()) return;
      now += 100;
    }
  };
  await adviceIntro(advice, {phone, toasts:q, until, onApply:() => true});
  assert.deepEqual(phone.log, ['close', ['advice', 'Demain il fera chaud.', {open:false}], ['toast', 'Oncle Franz', 'Demain il fera chaud.']]);
  assert.equal(now, ADVICE_LEAD_MS); // la soirée s'ouvre à la fin du bandeau
  assert.ok(ADVICE_LEAD_MS >= 2500 && ADVICE_LEAD_MS <= 3500);
});

test('primeur : accusé de réception après une commande validée, rien sans commande', () => {
  assert.equal(primeurAck(true).from, 'M. Ranvel');
  const days = Array.from({length:15}, (_, i) => primeurAck(true, i + 1).lines[0]);
  assert.equal(new Set(days).size, 15);
  assert.ok(days.every((l, i) => PRIMEUR_ACKS.includes(l) && l.length <= 40 && (i === 0 || l !== days[i - 1])));
  assert.equal(primeurAck(false), null);
});
