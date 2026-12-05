import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { simulateDay, iceForSale, reputationAfter, REP_CLIENTS } from '../src/sim/day.js';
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
test('glace livrée à 9 h : fond dès la première tranche', () => {
  const w = { slots: [{ temp: 28, rain: true }, { temp: 20, rain: true }, { temp: 20, rain: true }], bulletin: null };
  const s = base({ weather: Array(62).fill(w), stock: { ...initialState(5).stock, iceKg: 0 }, order: { lemonsKg: 0, sugarKg: 0, iceKg: 10, cups100: 0 } });
  const r = simulateDay(s, { deliveryMinute: 0 });
  assert.equal(r.report.wasted.iceKg, 1);
  assert.equal(r.stock.iceKg, 9);
});
test('glace livrée en cours de tranche : pas de fonte avant la tranche suivante', () => {
  const w = { slots: [{ temp: 28, rain: true }, { temp: 20, rain: true }, { temp: 20, rain: true }], bulletin: null };
  const s = base({ weather: Array(62).fill(w), stock: { ...initialState(5).stock, iceKg: 0 }, order: { lemonsKg: 0, sugarKg: 0, iceKg: 10, cups100: 0 } });
  assert.equal(simulateDay(s, { deliveryMinute: 60 }).report.wasted.iceKg, 0);
});
test('deux verres et glace pour un seul : vente glacée', () => {
  assert.deepEqual(iceForSale(0.1, 2, false), { iced: true, kg: 0.1 });
  assert.deepEqual(iceForSale(0.05, 1, false), { iced: false, kg: 0 });
  assert.deepEqual(iceForSale(1, 2, true), { iced: true, kg: 0.04 });
});
test('TPE et téléphone : les paiements par téléphone existent', () => {
  const s = base({ weather: Array(62).fill(hot), price: 0.5, equipment: { ...initialState(5).equipment, tpe: true, phone: true },
    stock: { lemons: [{ kg: 20, day: 6 }], sugarKg: 10, iceKg: 20, cups: 1000, luxe: 0 } });
  const pays = simulateDay(s, { deliveryMinute: 0 }).timeline.filter((e) => e.type === 'buy').map((e) => e.pay);
  assert.ok(pays.includes('card') && pays.includes('phone') && pays.includes('cash'));
});
test('pluie : réputation inchangée', () => {
  const s = base({ weather: Array(62).fill(rainy) });
  assert.equal(simulateDay(s, { deliveryMinute: 0 }).report.reputationEnd, s.reputation);
});
test('réputation pondérée par le nombre de clients : petite journée, petite variation', () => {
  const lost = (n) => ({ wait: 0, stock: n, lukewarm: 0 });
  // 4 clients perdus sur 4 : −7,2 points sans pondération, moins d'un point avec
  const small = 50 - reputationAfter(50, lost(4), 0);
  assert.ok(small > 0 && small < 1, `${small}`);
  assert.ok(Math.abs(small - 7.2 * 4 / REP_CLIENTS) < 1e-6);
  // grosse journée ratée (60 perdus sur 100) : variation pleine, comme avant
  assert.ok(Math.abs(reputationAfter(50, lost(60), 40) - (50 + 8 * (0.4 - 0.9))) < 1e-6);
  // tiède : pénalité pondérée elle aussi (15 clients, moitié du poids)
  assert.ok(Math.abs(reputationAfter(50, { wait: 0, stock: 0, lukewarm: 1 }, 15) - (50 + 0.5 * (0.8 - 2))) < 1e-6);
  // bornes 0 et 100 ; personne servi ni perdu : inchangée
  assert.equal(reputationAfter(1, lost(100), 0), 0);
  assert.equal(reputationAfter(100, lost(0), 100), 100);
  assert.equal(reputationAfter(50, lost(0), 0), 50);
});
test('chaque client arrivé est servi ou perdu', () => {
  for (const price of [0.5, 1.5, 3]) {
    const r = simulateDay(base({ weather: Array(62).fill(hot), price }), { deliveryMinute: 0 });
    // ventes aux passants (les visites de groupe, src/sim/groups.js, ont leur propre événement 'group')
    const n = (type) => r.timeline.filter((e) => e.type === type && !e.who?.startsWith('g:')).length;
    assert.equal(n('arrive'), n('buy') + n('leave'));
    assert.equal(n('buy') + r.report.clientsLost, n('arrive'));
  }
});
test('prix changé en cours de journée : le passé est inchangé, les ventes suivent le prix en vigueur', () => {
  const s = base({ weather: Array(62).fill(hot), price: 1.5, stock: { lemons: [{ kg: 20, day: 6 }], sugarKg: 10, iceKg: 20, cups: 1000, luxe: 0 } });
  const t = 300;
  const before = simulateDay(s, { deliveryMinute: 0 });
  const after = simulateDay(s, { deliveryMinute: 0, priceSchedule: [{ t, price: 2.5 }] });
  const head = (r) => r.timeline.filter((e) => e.t < t);
  assert.deepEqual(head(after), head(before));
  const buys = after.timeline.filter((e) => e.type === 'buy');
  assert.ok(buys.some((e) => e.t >= t));
  for (const e of buys) assert.equal(e.price, e.t < t ? 1.5 : 2.5);
  const revenue = Math.round(buys.reduce((x, e) => x + e.qty * e.price, 0) * 100) / 100;
  assert.equal(after.report.revenue, revenue);
  assert.notDeepEqual(after.report, before.report);
});
test('sans calendrier de prix : identique au prix du matin', () => {
  const s = base({ weather: Array(62).fill(hot) });
  assert.deepEqual(simulateDay(s, { deliveryMinute: 0, priceSchedule: [] }), simulateDay(s, { deliveryMinute: 0 }));
});
