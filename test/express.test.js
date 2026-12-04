import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { dayPrices, orderCost, EXPRESS_FEE } from '../src/sim/economy.js';
import { openDay, closeDay, liveView, planState, orderExpress, expressInfo, resimulate, EXPRESS_DELAY, EXPRESS_AFTER_MORNING } from '../src/flow.js';
import { planDay, bubbleLines, BUBBLE_MAX, RANVEL_WALK } from '../src/render/anims.js';
import { TRUCK } from '../src/render/truck.js';
import { createRng } from '../src/sim/rng.js';
import { expressSums } from '../src/ui/phone.js';
import { nextSuggestion } from '../src/sim/suggest.js';

test('formulaire express : marchandises + 10 €, argent suffisant ou non', () => {
  const prices = { lemonsKg: 3, sugarKg: 1.5, iceKg: 1, cups100: 5 };
  const s = expressSums({ lemonsKg: 2, sugarKg: 1, iceKg: 0, cups100: 1 }, prices, 20);
  assert.deepEqual(s, { goods: 12.5, fee: 10, total: 22.5, enough: false });
  assert.equal(expressSums({ lemonsKg: 2, sugarKg: 1, iceKg: 0, cups100: 1 }, prices, 22.5).enough, true);
});

const hot = { slots: [{ temp: 28, rain: false }, { temp: 31, rain: false }, { temp: 27, rain: false }], bulletin: null };
// stock bas : 10 gobelets, rupture en fin de matinée
const lowDay = (money = 80) => ({ ...initialState(5), day: 6, slate: true, money, weather: Array(62).fill(hot),
  stock: { lemons: [{ kg: 3, day: 5 }], sugarKg: 2, iceKg: 0, cups: 10, luxe: 0 }, order: { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 } });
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
  assert.equal(rep.costs.express, EXPRESS_FEE); // marchandises comptées à la consommation, sans double compte
  assert.equal(rep.costs.total, Math.round((rep.costs.goods + rep.costs.ads + rep.costs.fees + EXPRESS_FEE) * 100) / 100);
  assert.equal(liveView(r.day, r.state, 300).report.costs.express, EXPRESS_FEE);
  // le bilan du soir garde la ligne ; l'argent n'est pas débité deux fois
  const c = closeDay(r.state, r.day.result);
  const last = c.state.history.at(-1);
  assert.equal(last.costs.express, EXPRESS_FEE);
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

test('animation : second passage du camion (n° 72), cagettes posées à la livraison, réplique express', () => {
  const { day, state } = openDay(lowDay());
  const r = orderExpress(day, state, 240, ORDER);
  const ctx = { rand: createRng(1), last: new Map(), slateText: null };
  const items = planDay(6, planState(r.day, r.state), null, r.day.result.timeline, ctx).items.filter((i) => i.n === 72);
  assert.equal(items.length, 2);
  const xp = items.find((i) => i.express);
  assert.equal(xp.t + TRUCK.tIn + RANVEL_WALK, r.t);
  assert.ok(xp.crates);
  assert.match(xp.say[0], /express.*10 €/);
  for (const s of [...xp.say, xp.reply]) assert.ok(bubbleLines(s).length <= 2 && bubbleLines(s).every((l) => l.length <= BUBBLE_MAX));
  // les deux camions ne se croisent pas, même commandée dès 9 h 30
  for (const at of [30, 240]) {
    const e = orderExpress(day, state, at, ORDER);
    const [a, b] = planDay(6, planState(e.day, e.state), null, e.day.result.timeline, { rand: createRng(1), last: new Map(), slateText: null })
      .items.filter((i) => i.n === 72).sort((x, y) => x.t - y.t);
    assert.ok(a.t + a.dur <= b.t, `commande à ${at}`);
  }
  assert.equal(orderExpress(day, state, 30, ORDER).t, EXPRESS_AFTER_MORNING);
});

test('suggestions : une suggestion déjà faite laisse passer « Plus que 10 gobelets ! » (action order)', () => {
  const st = { price: 1.5, reputation: 50, equipment: { stand: 0, press: 'main' }, stock: { lemons: [{ kg: 5, day: 1 }], sugarKg: 2, iceKg: 0, cups: 8, luxe: 0 } };
  const ctx = { minute: 780, lastMinute: null, day: 6, state: st, forecastTemp: 22, temp: 22, events: [],
    view: { state: st, report: { glassesSold: 4, lostReasons: { price: 6, stock: 0, wait: 0 } } } };
  assert.equal(nextSuggestion(ctx).id, 'trop-cher');
  const s = nextSuggestion({ ...ctx, skip: new Set(['trop-cher']) });
  assert.equal(s.id, 'gobelets');
  assert.equal(s.action.type, 'order');
});

test('resimulate {delivery} : livraison EXPRESS_DELAY minutes plus tard', () => {
  const { day, state } = openDay(lowDay());
  const r = resimulate(day, state, 150.2, { delivery: ORDER });
  assert.deepEqual(r.day.deliveries, [{ t: 150 + EXPRESS_DELAY, order: ORDER }]);
  assert.equal(r.state, state); // l'argent est débité par orderExpress, pas par resimulate
});

test('express refusée pendant un mini-jeu, avec un message clair', () => {
  const o = openDay(initialState(3));
  const m = Math.max(30, o.day.deliveryMinute) + 10;
  const info = expressInfo(o.day, o.state, m, { busy: true });
  assert.equal(info.open, false);
  assert.match(info.why, /partie/);
  const r = orderExpress(o.day, o.state, m, { lemonsKg: 1, sugarKg: 0, iceKg: 0, cups100: 0 }, { busy: true });
  assert.equal(r.ok, false);
  assert.match(r.why, /partie/);
  assert.equal(expressInfo(o.day, o.state, m).open, true);
});
