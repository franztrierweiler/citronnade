import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  START_STOCK, glassesPerKg, glassesPossible, consumeGlass, spoilLemons, meltIce, breakLuxe, addDelivery,
} from '../src/sim/stock.js';

test('départ : 50 verres (gobelets)', () => assert.equal(glassesPossible(START_STOCK, 'main'), 50));
test('gain de jus', () => {
  const s = { lemons: [{ kg: 1, day: 1 }], sugarKg: 9, iceKg: 0, cups: 999, luxe: 0 };
  assert.equal(glassesPossible(s, 'main'), 40);
  assert.equal(glassesPossible(s, 'colonne'), 48);
  assert.equal(glassesPossible(s, 'electrique'), 52);
  assert.equal(glassesPerKg('manivelle'), 44);
});
test('verres de luxe : pas de gobelet consommé', () => {
  const s = consumeGlass({ ...START_STOCK, luxe: 50 }, 'main', true, false);
  assert.equal(s.cups, 50);
});
test('frigo : 50 verres par kg et pas de fonte', () => {
  assert.ok(Math.abs(consumeGlass({ ...START_STOCK, iceKg: 3 }, 'main', true, true).iceKg - 2.98) < 1e-9);
  assert.equal(meltIce({ ...START_STOCK, iceKg: 10 }, 33, true).lostKg, 0);
});
test('fonte', () => {
  assert.equal(meltIce({ ...START_STOCK, iceKg: 10 }, 25, false).lostKg, 0);
  assert.ok(Math.abs(meltIce({ ...START_STOCK, iceKg: 10 }, 28, false).lostKg - 1) < 1e-9);
  assert.ok(Math.abs(meltIce({ ...START_STOCK, iceKg: 10 }, 33, false).lostKg - 2) < 1e-9);
});
test('citrons perdus le 4e jour', () => {
  const r = spoilLemons({ ...START_STOCK, lemons: [{ kg: 2, day: 1 }, { kg: 1, day: 3 }] }, 4);
  assert.equal(r.lostKg, 2);
  assert.deepEqual(r.stock.lemons, [{ kg: 1, day: 3 }]);
  assert.equal(spoilLemons(START_STOCK, 3).lostKg, 0);
});
test('jamais négatif', () => {
  let s = { lemons: [{ kg: 0.025, day: 1 }], sugarKg: 0.01, iceKg: 0, cups: 1, luxe: 0 };
  assert.equal(glassesPossible(s, 'main'), 1);
  s = consumeGlass(s, 'main', false, false);
  assert.equal(glassesPossible(s, 'main'), 0);
  assert.ok(s.sugarKg >= 0 && s.cups >= 0 && s.lemons.every((l) => l.kg >= 0));
});
test('consommation : citrons les plus anciens, sans mutation', () => {
  const s = { lemons: [{ kg: 0.01, day: 1 }, { kg: 1, day: 2 }], sugarKg: 1, iceKg: 0.05, cups: 5, luxe: 0 };
  const r = consumeGlass(s, 'main', true, false);
  assert.equal(s.lemons[0].kg, 0.01);
  assert.equal(r.lemons.length, 1);
  assert.ok(Math.abs(r.lemons[0].kg - 0.985) < 1e-9);
  assert.equal(r.iceKg, 0);
  assert.equal(r.cups, 4);
});
test('casse du luxe : 2 %, arrondi inférieur', () => {
  assert.equal(breakLuxe({ ...START_STOCK, luxe: 49 }).lost, 0);
  const r = breakLuxe({ ...START_STOCK, luxe: 100 });
  assert.equal(r.lost, 2);
  assert.equal(r.stock.luxe, 98);
});
test('livraison', () => {
  const s = addDelivery(START_STOCK, { lemonsKg: 3, sugarKg: 1, iceKg: 2, cups100: 2 }, 5);
  assert.deepEqual(s.lemons, [{ kg: 2, day: 1 }, { kg: 3, day: 5 }]);
  assert.equal(s.sugarKg, 2);
  assert.equal(s.iceKg, 2);
  assert.equal(s.cups, 250);
  assert.equal(addDelivery(START_STOCK, { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 }, 5).lemons.length, 1);
});
test('un lot de citrons sert exactement le nombre de verres du pressoir', () => {
  const expected = { main: 40, manivelle: 44, colonne: 48, electrique: 52 };
  for (const [press, perKg] of Object.entries(expected)) {
    for (const kg of [1, 2, 5]) {
      let s = { lemons: [{ kg, day: 1 }], sugarKg: 100, iceKg: 0, cups: 9999, luxe: 0 };
      let served = 0;
      while (glassesPossible(s, press) > 0) { s = consumeGlass(s, press, false, false); served++; }
      assert.equal(served, kg * perKg, `${press} ${kg} kg`);
    }
  }
});
