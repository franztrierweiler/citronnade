import { readTime } from '../src/lecture.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createToastQueue, toastText, toastLines, notifHtml, adviceIntro, primeurAck, PRIMEUR_ACKS, ADVICE_LEAD_MS,
  READY_TEXT, READY_FROM, READY_MS, MSG_APP } from '../src/ui/toasts.js';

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
  return { log, close() { log.push('close'); }, advice(a, cb, o) { log.push(['advice', a.text[0], o]); },
    post(from, lines) { log.push(['post', from, lines[0]]); } };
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
  assert.deepEqual(phone.log, ['close', ['post', READY_FROM, READY_TEXT], ['advice', 'Demain il fera chaud.', {open:false}],
    ['toast', READY_FROM, READY_TEXT], ['toast', 'Oncle Franz', 'Demain il fera chaud.']]);
  assert.equal(now, READY_MS + ADVICE_LEAD_MS); // la soirée s'ouvre à la fin du bandeau du conseil
  assert.ok(ADVICE_LEAD_MS >= readTime(2500) && ADVICE_LEAD_MS <= readTime(3500));
});

test('primeur : accusé de réception après une commande validée, rien sans commande', () => {
  assert.equal(primeurAck(true).from, 'M. Ranvel');
  const days = Array.from({length:15}, (_, i) => primeurAck(true, i + 1).lines[0]);
  assert.equal(new Set(days).size, 15);
  assert.ok(days.every((l, i) => PRIMEUR_ACKS.includes(l) && l.length <= 40 && (i === 0 || l !== days[i - 1])));
  assert.equal(primeurAck(false), null);
});

test('message de 17 h : texte exact, en premier dans la file à 17 h', async () => {
  assert.equal(READY_TEXT, "17h, c'est l'heure de préparer la journée de demain");
  const q = createToastQueue(4000), phone = fakePhone();
  const started = [];
  let now = 0;
  const until = async (cond) => { for (;;) { const s = q.step(now, false); if (s.started) started.push(s.started); if (cond()) return; now += 100; } };
  await adviceIntro({text:['Demain, pression en hausse.', 'Il fera chaud.', '4 kg de citrons, 8 kg de glace.'], order:{}},
    {phone, toasts:q, until, onApply:() => true});
  assert.equal(started[0].text, READY_TEXT);
  assert.deepEqual(started[0].lines, [READY_TEXT]);
  assert.equal(started[1].from, 'Oncle Franz');
  assert.ok(READY_MS >= readTime(2000) && READY_MS <= readTime(4000));
});

test('notification : plusieurs lignes, chacune coupée à 48 caractères', () => {
  assert.deepEqual(toastLines(['Bonjour Camille !', 'Il fera beau.', 'Prends 4 kg.', 'Bises']), ['Bonjour Camille !', 'Il fera beau.', 'Prends 4 kg.']);
  assert.deepEqual(toastLines('Ligne 1\nLigne 2'), ['Ligne 1', 'Ligne 2']);
  assert.ok(toastLines(['x'.repeat(80)])[0].length <= 48);
});

test('notification : messagerie inventée, expéditeur, « maintenant », texte en bulle, échappé', () => {
  const h = notifHtml({from:'Oncle Franz', lines:['Demain <chaud>', 'Prends 4 kg.']});
  assert.ok(MSG_APP && !/whatsapp/i.test(MSG_APP));
  for (const part of [MSG_APP, 'Oncle Franz', 'maintenant', 'Demain &lt;chaud&gt;', 'Prends 4 kg.', 'nt-bubble']) assert.ok(h.includes(part), part);
  assert.equal((h.match(/class="nt-line"/g) ?? []).length, 2); // deux lignes au moins pour un message de deux lignes
  assert.ok(notifHtml({from:'Mamie', text:'Voilà 20 € !'}).includes('Voilà 20 € !')); // ancien format {from, text}
});
