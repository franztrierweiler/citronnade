import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, placeOrder } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { canPlanSpecial, planSpecial, isSpecial, specialComparison, SPECIAL_RATE } from '../src/sim/special.js';

const hot = { slots: [{ temp: 28, rain: false }, { temp: 31, rain: false }, { temp: 27, rain: false }], bulletin: null };
const mild = { slots: [{ temp: 22, rain: false }, { temp: 24, rain: false }, { temp: 22, rain: false }], bulletin: null };
const big = { lemons: [{ kg: 20, day: 6 }], sugarKg: 10, iceKg: 0, cups: 400, luxe: 0 };
// Jour 6 = mardi 6 juillet.
const base = (s) => ({ ...initialState(5), day: 6, slate: true, weather: Array(62).fill(hot), stock: big, ...s });
const buysOf = (r) => r.timeline.filter((e) => e.type === 'buy');

test('prix bradé : −30 % au centime, compté dans la recette', () => {
  const normal = simulateDay(base(), { deliveryMinute: 0 });
  const special = simulateDay(base({ specialDays: [6] }), { deliveryMinute: 0 });
  assert.equal(SPECIAL_RATE, 0.7);
  assert.ok(buysOf(special).length > 0);
  for (const b of buysOf(special)) assert.equal(b.price, 1.05);
  assert.ok(Math.abs(special.report.revenue - special.report.glassesSold * 1.05) < 0.005);
  assert.equal(special.report.special, true);
  assert.equal(normal.report.special, false);
  // Plus d'acheteurs au prix bradé, et réputation + 2
  assert.ok(special.report.glassesSold >= normal.report.glassesSold);
  assert.ok(special.reputation > normal.reputation || special.reputation === 100);
});

test('les clients décident sur le prix bradé : 3,00 € affichés un Jour spécial = 2,10 € un jour normal (sans bonus)', () => {
  const ice = { stock: { ...big, iceKg: 20 } };
  const special = simulateDay(base({ ...ice, price: 3, specialDays: [5, 6] }), { deliveryMinute: 0 }); // 2e de la semaine
  const normal = simulateDay(base({ ...ice, price: 2.1 }), { deliveryMinute: 0 });
  assert.ok(normal.report.glassesSold > 0);
  assert.equal(special.report.glassesSold, normal.report.glassesSold);
  assert.equal(special.report.lostReasons.price, normal.report.lostReasons.price);
});

test('prix bradé suit le prix changé en cours de journée', () => {
  const r = simulateDay(base({ specialDays: [6] }), { deliveryMinute: 0, priceSchedule: [{ t: 300, price: 2.3 }] });
  const late = buysOf(r).filter((b) => b.t >= 300);
  assert.ok(late.length > 0);
  for (const b of late) assert.equal(b.price, 1.61);
});

test('bonus de passants une fois par semaine (lundi à dimanche)', () => {
  // Jour 4 = dimanche 4 juillet, jour 5 = lundi 5 juillet.
  let s = { ...initialState(3), day: 5 };
  assert.deepEqual(canPlanSpecial(s), { ok: true, bonus: true });
  s = planSpecial(s, true); // jour 6, mardi
  assert.deepEqual(s.specialDays, [6]);
  assert.equal(isSpecial(s, 6), true);
  s = { ...s, day: 7 };
  assert.deepEqual(canPlanSpecial(s), { ok: true, bonus: false }); // jour 8, même semaine
  s = planSpecial(s, true);
  assert.deepEqual(s.specialDays, [6, 8]);
  s = { ...s, day: 11 }; // jour 12 = lundi suivant
  assert.deepEqual(canPlanSpecial(s), { ok: true, bonus: true });
  // Dimanche et lundi : deux semaines différentes
  assert.deepEqual(canPlanSpecial({ ...initialState(3), day: 4, specialDays: [4] }), { ok: true, bonus: true });
});

test('sans bonus, pas de passants en plus', () => {
  const mild6 = { weather: Array(62).fill(mild) };
  const first = simulateDay(base({ ...mild6, specialDays: [6] }), { deliveryMinute: 0 });
  const second = simulateDay(base({ ...mild6, specialDays: [5, 6] }), { deliveryMinute: 0 });
  const arrivals = (r) => r.timeline.filter((e) => e.type === 'arrive').length;
  assert.ok(arrivals(first) > arrivals(second));
  assert.equal(second.report.special, true);
});

test('comparaison avec un jour comparable', () => {
  const rep = (day, revenue, total, temp, special = false) => ({
    day, revenue, costs: { goods: 0, ads: 0, fees: 0, total }, special, middle: { temp, demandClass: temp > 26 ? 2 : 1 },
  });
  const history = [
    rep(1, 100, 30, 30),       // comparable mais plus loin
    rep(2, 80, 20, 25),        // autre classe
    rep(3, 90, 25, 34),        // même classe, mais 4 °C d'écart
    rep(4, 70, 20, 29),        // comparable, le plus proche
    rep(5, 120, 40, 30, true), // le Jour spécial
    rep(6, 60, 10, 28, true),  // spécial : jamais une référence
  ];
  assert.deepEqual(specialComparison(history, 5), { special: 80, reference: 50, delta: 30, referenceDay: 4 });
  // bénéfice comme au bilan du soir : pourboires compris
  const tipped = history.map((r) => (r.day === 5 ? { ...r, tips: 2.5 } : r));
  assert.deepEqual(specialComparison(tipped, 5), { special: 82.5, reference: 50, delta: 32.5, referenceDay: 4 });
  assert.equal(specialComparison(history, 4), null); // jour non spécial
  assert.equal(specialComparison(history, 9), null); // jour absent
  assert.equal(specialComparison([rep(5, 120, 40, 30, true)], 5), null); // aucun jour comparable
});

test('visites servies : acheteurs sûrs, en plus des clients', () => {
  const s = base();
  const without = simulateDay(s, { deliveryMinute: 0 });
  const withVisit = simulateDay(s, { deliveryMinute: 0, visits: [{ t: 30, qty: 3, who: 'morpion' }] });
  assert.equal(withVisit.report.glassesSold, without.report.glassesSold + 3);
  const visit = buysOf(withVisit).find((b) => b.who === 'morpion');
  assert.equal(visit.qty, 3);
  assert.equal(visit.price, s.price);
});

test('visites au prix fort, servies même trop cher pour un passant', () => {
  const r = simulateDay(base({ price: 6 }), { deliveryMinute: 0, visits: [{ t: 30, qty: 2, who: 'scrooble' }] });
  assert.equal(buysOf(r).find((b) => b.who === 'scrooble').qty, 2);
});

test('visites sans stock : pas de verre vendu', () => {
  const empty = { lemons: [], sugarKg: 0, iceKg: 0, cups: 0, luxe: 0 };
  const r = simulateDay(base({ stock: empty }), { deliveryMinute: 0, visits: [{ t: 30, qty: 3, who: 'familles' }] });
  assert.equal(r.report.glassesSold, 0);
});

test('stand fermé : pas de vente, clients partis sans perte de réputation', () => {
  const s = base();
  const open = simulateDay(s, { deliveryMinute: 0 });
  const closed = simulateDay(s, { deliveryMinute: 0, closed: [{ from: 60, to: 240 }] });
  const inside = (e) => e.t >= 60 && e.t < 240;
  assert.equal(buysOf(closed).filter(inside).length, 0);
  const leaves = closed.timeline.filter((e) => e.type === 'leave' && inside(e));
  assert.ok(leaves.length > 0);
  assert.ok(leaves.every((e) => e.reason === 'away'));
  const counted = (r) => r.timeline.filter((e) => e.type === 'leave' && !inside(e) && e.reason !== 'away').length;
  assert.equal(closed.report.clientsLost, counted(closed));
  assert.equal(closed.report.away, leaves.length);
  assert.ok(closed.reputation >= open.reputation - 0);
  assert.equal(closed.timeline.filter((e) => e.type === 'press' && inside(e)).length, 0);
});

test('stand fermé : la visite attend la réouverture', () => {
  const r = simulateDay(base(), { deliveryMinute: 0, closed: [{ from: 0, to: 180 }], visits: [{ t: 30, qty: 2, who: 'scrooble' }] });
  const visit = buysOf(r).find((b) => b.who === 'scrooble');
  assert.ok(visit && visit.t >= 180);
});

test('stock du soir avant les pertes de la nuit', () => {
  const r = simulateDay(base(), { deliveryMinute: 0 });
  const kg = r.stock.lemons.reduce((a, l) => a + l.kg, 0);
  assert.deepEqual(r.report.stockEnd, { lemonsKg: Math.round(kg * 1e6) / 1e6, sugarKg: r.stock.sugarKg, cups: r.stock.cups, iceKg: r.stock.iceKg });
  assert.deepEqual(r.report.middle, { temp: 31, demandClass: 2 });
});

test('commande refusée : le Jour spécial reste tel que choisi', () => {
  let s = { ...initialState(4), day: 3, money: 1 };
  s = planSpecial(s, true);
  const res = placeOrder(s, { lemonsKg: 50, sugarKg: 0, iceKg: 0, cups100: 0 });
  assert.equal(res.ok, false);
  assert.deepEqual(res.state.specialDays, [4]);
  const off = planSpecial(res.state, false);
  assert.deepEqual(off.specialDays, []);
  assert.equal(isSpecial(off, 4), false);
  assert.deepEqual(planSpecial(planSpecial(s, true), true).specialDays, [4]); // pas de doublon
});
