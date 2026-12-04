import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, startDay, deliveryMinuteFor, ZERO_ORDER } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { PROFILES, playSummer, decideEvening, EXPERT_PURCHASES } from '../src/sim/strategies.js';
import { categoryOf } from '../src/sim/advisor.js';
import { specialComparison } from '../src/sim/special.js';
import { dateOfDay, DAYS } from '../src/sim/calendar.js';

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

// Lundi de la semaine d'un jour (jour 1 = jeudi).
const mondayOf = (day) => day - ((dateOfDay(day).weekday + 6) % 7);

test('expert : un Jour spécial par semaine, le premier jour annoncé chaud, sinon le dimanche', () => {
  for (const seed of [1, 2]) {
    const { state } = playSummer(seed, 'expert');
    const weeks = new Map();
    for (const d of state.specialDays) weeks.set(mondayOf(d), [...(weeks.get(mondayOf(d)) ?? []), d]);
    for (let monday = mondayOf(2); monday <= mondayOf(DAYS); monday += 7) {
      const days = weeks.get(monday) ?? [];
      assert.equal(days.length, 1, `graine ${seed}, semaine du jour ${monday}`);
      const [d] = days;
      const hotBefore = [];
      for (let k = Math.max(2, monday); k < d; k++) if (categoryOf(state.weather[k - 1].bulletin) === 'chaud') hotBefore.push(k);
      assert.deepEqual(hotBefore, [], `graine ${seed} : jour chaud annoncé avant le jour ${d}`);
      assert.ok(categoryOf(state.weather[d - 1].bulletin) === 'chaud' || dateOfDay(d).weekday === 0 || d === DAYS);
    }
  }
});

test('Jour spécial bien choisi : en moyenne, plus de bénéfice qu\'un jour comparable', () => {
  const deltas = [];
  for (let seed = 1; seed <= 10; seed++) {
    const { state } = playSummer(seed, 'expert');
    for (const d of state.specialDays) {
      const c = specialComparison(state.history, d);
      if (c) deltas.push(c.delta);
    }
  }
  assert.ok(deltas.length >= 50);
  assert.ok(deltas.reduce((a, b) => a + b, 0) / deltas.length > 0);
});

test('soirée vue comme dans le jeu : stock du soir et caisse de 17 h, recette du jour ajoutée une seule fois', () => {
  const s = startDay(initialState(3));
  const result = simulateDay(s, { deliveryMinute: deliveryMinuteFor(s) });
  let seen = null;
  PROFILES.spy = (v) => { seen = v; return v; };
  try {
    const { state, low } = decideEvening(s, result, 'spy');
    assert.deepEqual(seen.stock, result.stock);
    assert.ok(seen.money > s.money && seen.money <= s.money + result.report.revenue + result.report.tips);
    assert.equal(low, seen.money);
    assert.equal(state.money, s.money);
  } finally { delete PROFILES.spy; }
});
