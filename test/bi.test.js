import { test } from 'node:test';
import assert from 'node:assert/strict';
import { biSeries, franzChartComment } from '../src/ui/bi.js';
import { initialState } from '../src/sim/game.js';

const slot = (temp, rain = false) => ({ temp, rain });
const rapport = (day, revenue, total, extra = {}) => ({
  day, revenue, tips: 0, glassesSold: Math.round(revenue / 1.5), clientsLost: 2,
  costs: { goods: total, ads: 0, fees: 0, total }, ...extra,
});
function etat(jours) {
  const s = initialState(1);
  s.history = jours.map((j, i) => rapport(i + 1, j.revenue, j.total ?? 10, j.extra));
  s.weather = jours.map((j) => ({ slots: [slot(j.temp ?? 22, j.rain), slot(j.temp ?? 22, j.rain), slot(j.temp ?? 22, j.rain)] }));
  s.day = jours.length + 1;
  return s;
}

test('séries : historique de 3 jours, profit = recette − coûts', () => {
  const s = etat([{ revenue: 30, total: 12, temp: 25 }, { revenue: 5, total: 20, temp: 15 }, { revenue: 40, total: 10, rain: true }]);
  s.history[0].tips = 2;
  s.ads = [{ type: 'tracts100', day: 2, eff: 1 }];
  const { days } = biSeries(s, { eventsOf: (d) => (d === 3 ? [{ id: 'x' }] : []) });
  assert.equal(days.length, 3);
  assert.equal(days[0].profit, 20);
  assert.equal(days[0].revenue, 32);
  assert.equal(days[1].profit, -15);
  assert.equal(days[0].temp, 25);
  assert.equal(days[2].rain, true);
  assert.equal(days[0].sold, 20);
  assert.equal(days[0].lost, 2);
  assert.deepEqual(days[1].marks, ['ad']);
  assert.deepEqual(days[2].marks, ['event']);
});

test('champs absents : rapport V1.2 sans stockEnd ni special', () => {
  const s = etat([{ revenue: 30 }, { revenue: 20, extra: { stockEnd: { lemonsKg: 3, sugarKg: 2, cups: 40, iceKg: 1 }, special: { id: 'a' } } }]);
  const { days } = biSeries(s);
  assert.equal(days[0].stock, null);
  assert.deepEqual(days[1].stock, { lemonsKg: 3, sugarKg: 2, cups: 40, iceKg: 1 });
  assert.ok(days[1].marks.includes('special'));
  assert.ok(!days[0].marks.includes('special'));
  assert.ok(Number.isFinite(days[0].price));
});

test('commentaire : le soleil gagne', () => {
  const jours = [];
  for (let i = 0; i < 5; i++) jours.push({ revenue: 40 + i, temp: 29 });
  for (let i = 0; i < 5; i++) jours.push({ revenue: 6 + i, temp: 14, rain: true });
  const c = franzChartComment(biSeries(etat(jours)));
  assert.match(c, /soleil/);
  const lignes = c.split('\n');
  assert.ok(lignes.length <= 3);
  for (const l of lignes) assert.ok(l.length <= 42, l);
});

test('commentaire : rien sans contraste ni données', () => {
  assert.equal(franzChartComment(biSeries(etat([{ revenue: 10 }]))), null);
  const jours = Array.from({ length: 10 }, (_, i) => ({ revenue: 20, temp: i % 2 ? 29 : 14, rain: i % 2 === 0 }));
  assert.equal(franzChartComment(biSeries(etat(jours))), null);
});
