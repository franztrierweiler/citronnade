import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, ZERO_ORDER, placeOrder, endDay } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { PROFILES, playSummer } from '../src/sim/strategies.js';
import { openDay, repriceDay, closeDay, liveView, planState } from '../src/flow.js';

const hot = { slots: [{ temp: 28, rain: false }, { temp: 31, rain: false }, { temp: 27, rain: false }], bulletin: null };
const day6 = () => ({ ...initialState(5), day: 6, slate: true, weather: Array(62).fill(hot),
  stock: { lemons: [{ kg: 3, day: 5 }], sugarKg: 2, iceKg: 0, cups: 200, luxe: 0 }, order: { lemonsKg: 4, sugarKg: 1, iceKg: 5, cups100: 1 } });

test('matin : commande livrée par la simulation puis remise à zéro', () => {
  const { day, state } = openDay(day6());
  assert.deepEqual(state.order, ZERO_ORDER);
  assert.deepEqual(day.morning.order, day6().order);
  assert.ok(day.result.timeline.some((e) => e.type === 'delivery'));
  // la commande du matin n'est plus remboursable par une nouvelle commande du soir
  const r = placeOrder(state, ZERO_ORDER);
  assert.equal(r.state.money, state.money);
});

test('prix changé à 12 h : journée resimulée, passé identique, prix gardé pour demain', () => {
  const { day, state } = openDay(day6());
  const r = repriceDay(day, state, +1, 180.4);
  assert.equal(r.state.price, 1.6);
  assert.deepEqual(r.day.schedule, [{ t: 181, price: 1.6 }]);
  const head = (d) => d.result.timeline.filter((e) => e.t < 181);
  assert.deepEqual(head(r.day), head(day));
  assert.ok(r.day.result.timeline.filter((e) => e.type === 'buy' && e.t >= 181).every((e) => e.price === 1.6));
  // deuxième changement plus tard : le premier reste, le prix suit
  const r2 = repriceDay(r.day, r.state, +1, 400);
  assert.deepEqual(r2.day.schedule, [{ t: 181, price: 1.6 }, { t: 401, price: 1.7 }]);
  assert.deepEqual(head(r2.day), head(day));
  // changements dans la même minute : le dernier gagne
  const r3 = repriceDay(r2.day, r2.state, -1, 400.7);
  assert.deepEqual(r3.day.schedule, [{ t: 181, price: 1.6 }, { t: 401, price: 1.6 }]);
  // le prix passe au lendemain
  const next = closeDay(r3.state, r3.day.result).state;
  assert.equal(next.price, 1.6);
  assert.equal(openDay(next).day.morning.price, 1.6);
});

test('prix à la borne : pas de resimulation', () => {
  const { day, state } = openDay({ ...day6(), price: 6 });
  const r = repriceDay(day, state, +1, 100);
  assert.equal(r.day, day);
  assert.equal(r.state.price, 6);
});

test('vue en direct : argent du soir, stock rejoué, recette au prix de chaque vente', () => {
  const { day, state } = openDay(day6());
  const r = repriceDay(day, state, +5, 200);
  const live = liveView(r.day, r.state, 720);
  assert.equal(live.report.revenue, r.day.result.report.revenue);
  assert.ok(Math.abs(live.state.money - (state.money + r.day.result.report.revenue + r.day.result.report.tips - r.day.result.report.fees)) < 0.011);
  // après les dépenses du soir, l'argent part de state.money
  const evening = { ...r.state, money: r.state.money - 10 };
  assert.ok(Math.abs(liveView(r.day, evening, 720).state.money - (live.state.money - 10)) < 1e-9);
  assert.equal(liveView(r.day, r.state, 0).report.glassesSold, 0);
  assert.equal(planState(r.day, r.state).price, r.state.price);
  assert.deepEqual(planState(r.day, r.state).order, day6().order); // n° 72 et 109 voient la commande livrée
});

test('soir : endDay puis faillite', () => {
  const { day, state } = openDay(day6());
  const c = closeDay(state, day.result);
  assert.deepEqual(c.state, endDay(state, day.result));
  assert.equal(c.bankrupt, false);
  const broke = { ...initialState(5), day: 6, money: 0, weather: Array(62).fill(hot), stock: { lemons: [], sugarKg: 0, iceKg: 0, cups: 0, luxe: 0 } };
  const o = openDay(broke);
  const b = closeDay(o.state, o.day.result);
  assert.equal(b.bankrupt, true);
  assert.equal(b.state.over, 'bankrupt');
  assert.ok(b.reasons.length >= 1);
});

test('parcours rapide : même été que le profil expert de l’outil', () => {
  for (const seed of [3, 11]) {
    let s = initialState(seed);
    for (;;) {
      const o = openDay(s);
      s = o.state;
      if (s.day < 62) s = PROFILES.expert(s);
      const c = closeDay(s, o.day.result);
      s = c.state;
      if (s.over) break;
    }
    const ref = playSummer(seed, 'expert').state;
    assert.equal(s.over, ref.over ?? 'finished');
    assert.equal(s.money, ref.money);
    assert.equal(s.history.length, ref.history.length);
  }
});
