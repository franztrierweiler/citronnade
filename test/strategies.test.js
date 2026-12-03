import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, startDay, deliveryMinuteFor, ZERO_ORDER } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { PROFILES, playSummer, EXPERT_PURCHASES } from '../src/sim/strategies.js';

// État du soir du jour 1, après la vente.
function evening(seed) {
  let s = startDay(initialState(seed));
  simulateDay(s, { deliveryMinute: deliveryMinuteFor(s) });
  return { ...s, order: ZERO_ORDER };
}

test('expert : argent jamais négatif et pas de faillite sur un été', () => {
  for (const seed of [1, 2, 3]) {
    const r = playSummer(seed, 'expert');
    assert.equal(r.bankrupt, false);
    assert.equal(r.state.over, 'finished');
    assert.ok(r.minMoney >= 0, `graine ${seed} : ${r.minMoney}`);
  }
});

test('négligent : commande de 60 verres, 3 kg de glace, prix 1,50 €', () => {
  const s = PROFILES.negligent(evening(4), createRng(1));
  assert.deepEqual(s.order, { lemonsKg: 2, sugarKg: 1, iceKg: 3, cups100: 1 });
  assert.equal(s.price, 1.5);
});

test('expert : achats dans l\'ordre de sa liste, stands dans l\'ordre', () => {
  const r = playSummer(5, 'expert');
  const ranks = r.purchases.map((p) => EXPERT_PURCHASES.indexOf(p.item));
  assert.ok(ranks.every((k) => k >= 0));
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  const stands = r.purchases.filter((p) => p.item.startsWith('stand')).map((p) => p.item);
  assert.deepEqual(stands, ['stand1', 'stand2', 'stand3', 'stand4', 'stand5'].slice(0, stands.length));
});

test('négligent : stands 1 et 2 seulement', () => {
  const r = playSummer(6, 'negligent');
  assert.ok(r.purchases.every((p) => p.item === 'stand1' || p.item === 'stand2'));
});

test('même graine, même été', () => {
  assert.deepEqual(playSummer(7, 'applique'), playSummer(7, 'applique'));
  assert.deepEqual(playSummer(7, 'depensier'), playSummer(7, 'depensier'));
});
