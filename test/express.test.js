import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { dayPrices, orderCost, EXPRESS_FEE } from '../src/sim/economy.js';
import { openDay, closeDay, liveView, orderExpress, expressInfo, resimulate, EXPRESS_DELAY } from '../src/flow.js';

const hot = { slots: [{ temp: 28, rain: false }, { temp: 31, rain: false }, { temp: 27, rain: false }], bulletin: null };
// stock bas : 20 gobelets, rupture en fin de matinée
const lowDay = (money = 80) => ({ ...initialState(5), day: 6, slate: true, money, weather: Array(62).fill(hot),
  stock: { lemons: [{ kg: 3, day: 5 }], sugarKg: 2, iceKg: 0, cups: 20, luxe: 0 }, order: { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 } });
const ORDER = { lemonsKg: 2, sugarKg: 0, iceKg: 0, cups100: 1 };

test('express : stock ajouté à la minute de livraison, ventes reprises ensuite', () => {
  const { day, state } = openDay(lowDay());
  const r = orderExpress(day, state, 240.5, ORDER);
  assert.ok(r.ok);
  assert.equal(r.t, 240 + EXPRESS_DELAY);
  const ev = r.day.result.timeline.find((e) => e.type === 'express');
  assert.equal(ev.t, r.t);
  assert.deepEqual(ev.order, ORDER);
  const cupsBefore = liveView(r.day, r.state, r.t - 1).state.stock.cups;
  const cupsAt = liveView(r.day, r.state, r.t).state.stock.cups;
  assert.ok(cupsAt >= cupsBefore + 100 - 5); // 100 gobelets livrés (quelques verres pressés dans la minute)
  const after = (d) => d.result.timeline.filter((e) => e.type === 'buy' && e.t > r.t).length;
  assert.equal(after(day), 0, 'sans express : plus rien à vendre');
  assert.ok(after(r.day) > 0, 'avec express : les ventes reprennent');
  assert.deepEqual(r.day.result.report.express, ORDER);
});

test('express : ventes avant la livraison identiques avec et sans', () => {
  const { day, state } = openDay(lowDay());
  const r = orderExpress(day, state, 200, ORDER);
  const head = (d) => d.result.timeline.filter((e) => e.t < r.t);
  assert.deepEqual(head(r.day), head(day));
  // simulateDay directement : même chose
  const a = simulateDay(day.morning, { deliveryMinute: 0 });
  const b = simulateDay(day.morning, { deliveryMinute: 0, deliveries: [{ t: 300, order: ORDER }] });
  assert.deepEqual(b.timeline.filter((e) => e.t < 300), a.timeline.filter((e) => e.t < 300));
});

test('express : coût = prix du jour + 10 €, débité à la commande, dans les coûts et le point mort', () => {
  const { day, state } = openDay(lowDay());
  const cost = orderCost(ORDER, dayPrices(state, state.day)) + EXPRESS_FEE;
  const r = orderExpress(day, state, 240, ORDER);
  assert.equal(r.cost, Math.round(cost * 100) / 100);
  assert.equal(r.state.money, Math.round((state.money - r.cost) * 100) / 100);
  const rep = r.day.result.report;
  assert.equal(rep.costs.express, r.cost);
  assert.equal(rep.costs.total, Math.round((rep.costs.goods + rep.costs.ads + rep.costs.fees + r.cost) * 100) / 100);
  assert.equal(liveView(r.day, r.state, 300).report.costs.express, r.cost);
  // le bilan du soir garde la ligne ; l'argent n'est pas débité deux fois
  const c = closeDay(r.state, r.day.result);
  const last = c.state.history.at(-1);
  assert.equal(last.costs.express, r.cost);
  assert.equal(c.state.money, Math.round((r.state.money + rep.revenue + rep.tips - rep.fees) * 100) / 100);
  // sans express : champ à 0
  assert.equal(day.result.report.costs.express, 0);
  assert.equal(day.result.report.express, null);
});

test('express : une seule par jour, de 9 h 30 à 18 h, après le passage du matin', () => {
  const { day, state } = openDay(lowDay());
  assert.equal(orderExpress(day, state, 20, ORDER).ok, false);
  assert.match(orderExpress(day, state, 540, ORDER).why, /18 h/);
  assert.equal(orderExpress(day, state, 539.9, ORDER).ok, true);
  const r = orderExpress(day, state, 100, ORDER);
  assert.ok(r.ok);
  const again = orderExpress(r.day, r.state, 300, ORDER);
  assert.equal(again.ok, false);
  assert.match(again.why, /une seule/);
  assert.equal(expressInfo(r.day, r.state, 300).open, false);
  // camion du matin en retard : pas d'express avant son passage
  assert.equal(orderExpress({ ...day, deliveryMinute: 120 }, state, 60, ORDER).ok, false);
  // quantité vide refusée
  assert.equal(orderExpress(day, state, 100, { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 }).ok, false);
});

test('express : refus si l’argent manque, rien ne change', () => {
  const { day, state } = openDay(lowDay(5));
  const big = { lemonsKg: 10, sugarKg: 5, iceKg: 0, cups100: 3 };
  const r = orderExpress(day, state, 60, big);
  assert.equal(r.ok, false);
  assert.match(r.why, /Pas assez d’argent/);
  assert.equal(r.day, undefined);
});

test('resimulate {delivery} : livraison EXPRESS_DELAY minutes plus tard', () => {
  const { day, state } = openDay(lowDay());
  const r = resimulate(day, state, 150.2, { delivery: ORDER });
  assert.deepEqual(r.day.deliveries, [{ t: 150 + EXPRESS_DELAY, order: ORDER }]);
  assert.equal(r.state, state); // l'argent est débité par orderExpress, pas par resimulate
});
