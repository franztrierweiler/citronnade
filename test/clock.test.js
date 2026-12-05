import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, step, nightEnd, DT_MAX, TIMES } from '../src/clock.js';

test('5 minutes réelles pour 720 minutes de jeu', () => {
  let m = 0;
  for (let i = 0; i < 3000; i++) m = advance(m, 100, 1); // 300 s par pas de 100 ms
  assert.ok(Math.abs(m - 720) < 1e-6);
});
test('dt plafonné à 100 ms : pas de bond au retour d’un onglet en arrière-plan', () => {
  assert.equal(DT_MAX, 100);
  assert.equal(advance(0, 60000, 1), advance(0, 100, 1));
  assert.ok(advance(0, 60000, 1) < 0.25);
  assert.equal(advance(10, -5, 1), 10); // horloge qui recule : rien
  assert.equal(advance(10, NaN, 1), 10);
});
test('avance rapide ×4', () => assert.ok(Math.abs(advance(0, 100, 4) - 4 * advance(0, 100, 1)) < 1e-12));
test('arrêt à la minute visée, sans la dépasser ; pause', () => {
  let c = { minute: 449.9, target: 450, speed: 1, paused: false };
  c = step(c, 100);
  assert.equal(c.minute, 450);
  assert.equal(c.reached, true);
  const p = step({ minute: 100, target: 450, speed: 1, paused: true }, 100);
  assert.equal(p.minute, 100);
  assert.equal(p.reached, false);
  const idle = step({ minute: 100, target: null, speed: 1, paused: false }, 100);
  assert.equal(idle.minute, 100); // sans minute visée, l'horloge est arrêtée
});
test('heures de la journée', () => {
  assert.deepEqual(TIMES, { checklist: 450, evening: 480, reminder: 525, orderClose: 540, close: 720 });
});
test('fin de soirée : nuit tombée, bornée, n° 100 terminé (Camille parti avec sa remorque)', () => {
  assert.equal(nightEnd(1), 825);   // coucher à 22 h + 45 min de crépuscule
  assert.equal(nightEnd(62), 760);  // coucher à 20 h 45, mais 40 minutes au moins pour ranger et partir
  for (let d = 1; d <= 62; d++) assert.ok(nightEnd(d) >= 760 && nightEnd(d) <= 840);
});
