import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { STANDS } from '../src/sim/catalog.js';

const hot = { slots: [{ temp: 28, rain: false }, { temp: 31, rain: false }, { temp: 27, rain: false }], bulletin: null };
const rainy = { slots: [{ temp: 16, rain: true }, { temp: 16, rain: true }, { temp: 17, rain: true }], bulletin: null };
const base = (s) => ({ ...initialState(5), day: 6, slate: true, ...s });

test('pluie : aucune vente', () => assert.equal(simulateDay(base({ weather: Array(62).fill(rainy) }), { deliveryMinute: 0 }).report.glassesSold, 0));
test('chaud : ventes bornées par le stock', () => {
  const r = simulateDay(base({ weather: Array(62).fill(hot) }), { deliveryMinute: 0 });
  assert.ok(r.report.glassesSold > 0 && r.report.glassesSold <= 50);
  assert.ok(r.stock.cups >= 0);
});
test('prix 6 € : refus de prix', () => {
  const r = simulateDay(base({ weather: Array(62).fill(hot), price: 6 }), { deliveryMinute: 0 });
  assert.ok(r.report.lostReasons.price > r.report.glassesSold);
});
test('déterministe', () => {
  const s = base({ weather: Array(62).fill(hot) });
  assert.deepEqual(simulateDay(s, { deliveryMinute: 0 }).report, simulateDay(s, { deliveryMinute: 0 }).report);
});
test('argent = recette + pourboires − frais', () => {
  const s = base({ weather: Array(62).fill(hot) }), r = simulateDay(s, { deliveryMinute: 0 });
  assert.ok(Math.abs(r.money - (s.money + r.report.revenue + r.report.tips - r.report.fees)) < 1e-6);
});
test('chronologie triée et bornée', () => {
  const r = simulateDay(base({ weather: Array(62).fill(hot) }), { deliveryMinute: 0 });
  r.timeline.reduce((p, e) => { assert.ok(e.t >= p && e.t <= 720); return e.t; }, 0);
});
test('livraison tardive : pas de vente avant si le stock est vide', () => {
  const s = base({ weather: Array(62).fill(hot), stock: { lemons: [], sugarKg: 0, iceKg: 0, cups: 0, luxe: 0 }, order: { lemonsKg: 2, sugarKg: 1, iceKg: 0, cups100: 1 } });
  assert.ok(simulateDay(s, { deliveryMinute: 120 }).timeline.filter((e) => e.type === 'buy').every((e) => e.t >= 120));
});
test('jour 1 sans ardoise : les clients demandent le prix', () => {
  const r = simulateDay({ ...base({ weather: Array(62).fill(hot) }), day: 1, slate: false }, { deliveryMinute: 0 });
  assert.ok(r.timeline.some((e) => e.type === 'ask'));
});
test('verres prêts bornés par le stand', () => {
  // Presse électrique et gros stock : le stand reste la borne haute.
  const s = base({ weather: Array(62).fill(hot), prepareTarget: 999,
    equipment: { ...initialState(5).equipment, press: 'electrique' },
    stock: { lemons: [{ kg: 20, day: 6 }], sugarKg: 10, iceKg: 0, cups: 1000, luxe: 0 } });
  const r = simulateDay(s, { deliveryMinute: 0 });
  let ready = 0, max = 0;
  for (const e of r.timeline) {
    if (e.type === 'press') ready += 1;
    else if (e.type === 'buy') ready -= e.qty;
    else if (e.type === 'waste') ready -= 1;
    max = Math.max(max, ready);
  }
  assert.ok(max >= 1 && max <= STANDS[s.equipment.stand].readyMax);
  assert.equal(ready, 0);
});
test('demande faible : peu de verres perdus', () => {
  const cool = { slots: [{ temp: 16, rain: true }, { temp: 22, rain: false }, { temp: 16, rain: true }], bulletin: null };
  const r = simulateDay(base({ weather: Array(62).fill(cool) }), { deliveryMinute: 0 });
  assert.ok(r.report.wasted.glasses < 10, `perdus : ${r.report.wasted.glasses}`);
});
test('réputation : les refus de prix ne comptent pas', () => {
  const s = base({ weather: Array(62).fill(hot), price: 6 });
  const r = simulateDay(s, { deliveryMinute: 0 });
  assert.equal(r.report.lostReasons.stock + r.report.lostReasons.wait, 0);
  assert.ok(r.report.lostReasons.price > 0);
  assert.ok(r.report.reputationEnd >= s.reputation);
});
test('jour 1 chaud sans ardoise : vente après la minute 0 et question du prix', () => {
  const r = simulateDay({ ...initialState(5), weather: Array(62).fill(hot) }, { deliveryMinute: 0 });
  assert.ok(r.timeline.some((e) => e.type === 'ask'));
  assert.ok(r.timeline.some((e) => e.type === 'buy' && e.t > 0));
});
