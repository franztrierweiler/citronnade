import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/sim/rng.js';
import { potentialPerHour, heatBonus, referencePrice, drawClient, buys } from '../src/sim/demand.js';

const st = { reputation: 50, equipment: { stand: 0, press: 'main', caisse: false, tpe: false, phone: false }, stock: { luxe: 0 }, ads: [] };
test('pluie ou froid : personne', () => { assert.equal(potentialPerHour({ temp: 30, rain: true }, 6, 0, st), 0); assert.equal(potentialPerHour({ temp: 16, rain: false }, 6, 0, st), 0); });
test('chaleur et week-end', () => {
  assert.ok(potentialPerHour({ temp: 30, rain: false }, 20, 0, st) > potentialPerHour({ temp: 22, rain: false }, 20, 0, st));
  assert.ok(potentialPerHour({ temp: 22, rain: false }, 24, 0, st) > potentialPerHour({ temp: 22, rain: false }, 26, 0, st));
});
test('paliers de chaleur', () => { assert.equal(heatBonus(26), 0); assert.equal(heatBonus(27), 0.4); assert.equal(heatBonus(30), 0.7); assert.equal(heatBonus(33), 1); });
test('référence de départ', () => assert.equal(referencePrice({ temp: 22, rain: false }, st), 1.5));
test('achat', () => { const c = { maxPrice: 2, foreign: false, qty: 1 }; assert.equal(buys(c, 2, true), true); assert.equal(buys(c, 2.1, true), false); assert.equal(buys(c, 1.5, false), false); });
test('moitié des clients achètent au prix de référence', () => { const r = createRng(5); let n = 0; for (let i = 0; i < 4000; i++) if (drawClient(r, 1.5, 7).maxPrice >= 1.5) n++; assert.ok(n / 4000 > 0.5 && n / 4000 < 0.6); });

test('affluence : peu de monde le matin, digue chargée l’après-midi, pic vers 17 h, moyenne 1', async () => {
  const { crowdAt, HOUR_CROWD } = await import('../src/sim/demand.js');
  const mean = HOUR_CROWD.reduce((a, b) => a + b, 0) / HOUR_CROWD.length;
  assert.ok(Math.abs(mean - 1) < 0.01);
  assert.ok(crowdAt(30) < 0.4 && crowdAt(6 * 60) > 1.2 && crowdAt(8 * 60 + 30) > 1.6, 'creux à 9 h, après-midi chargé, pic vers 17 h');
  let best = 0; for (let t = 0; t < 720; t += 5) if (crowdAt(t) > crowdAt(best)) best = t;
  assert.ok(best >= 7.5 * 60 && best <= 9 * 60, `pic à ${best}`);
  assert.equal(crowdAt(800), HOUR_CROWD.at(-1));
});
