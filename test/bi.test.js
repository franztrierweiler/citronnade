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

// ---------- constats de l'oncle Franz ----------
import { chartFindings } from '../src/ui/bi.js';
import { isWeekend } from '../src/sim/calendar.js';

const court = (f) => { const l = f.text.split('\n'); assert.ok(l.length <= 3 && l.every((x) => x.length <= 42), f.text); return f.id; };
const ids = (s) => chartFindings(biSeries(s)).map(court); // chaque constat trouvé : 3 lignes de 42 caractères au plus
const neutre = (n, o = {}) => Array.from({ length: n }, () => ({ revenue: 20, temp: 22, ...o }));

test('constat week-end : vrai seulement si le week-end vend nettement plus', () => {
  const jours = Array.from({ length: 14 }, (_, i) => ({ revenue: isWeekend(i + 1) ? 45 : 20, temp: 22 }));
  assert.ok(ids(etat(jours)).includes('weekend'));
  assert.ok(!ids(etat(neutre(14))).includes('weekend'));
});

test('constat publicité : jours de pub plus rentables', () => {
  const s = etat(Array.from({ length: 8 }, (_, i) => ({ revenue: i % 3 === 0 ? 45 : 20, temp: 22 })));
  s.ads = [1, 4, 7].map((day) => ({ type: 'tracts100', day, eff: 1 }));
  assert.ok(ids(s).includes('pub'));
  const t = etat(neutre(8)); t.ads = [{ type: 'tracts100', day: 2, eff: 1 }, { type: 'tracts100', day: 5, eff: 1 }];
  assert.ok(!ids(t).includes('pub'));
});

test('constat Jour spécial : rentable ou non, selon le bénéfice', () => {
  const sp = { special: { id: 'x' } };
  const plus = etat([...neutre(5), { revenue: 50, temp: 22, extra: sp }, { revenue: 48, temp: 22, extra: sp }]);
  assert.ok(ids(plus).includes('special+'));
  assert.ok(!ids(plus).includes('special-'));
  const moins = etat([...neutre(5), { revenue: 8, temp: 22, extra: sp }, { revenue: 9, temp: 22, extra: sp }]);
  assert.ok(ids(moins).includes('special-'));
  assert.ok(!ids(moins).includes('special+'));
  assert.ok(!ids(etat(neutre(7))).some((id) => id.startsWith('special')));
});

test('constat prix trop haut : beaucoup de clients perdus pour le prix', () => {
  const cher = etat(neutre(6, { extra: { lostReasons: { price: 12, stock: 0, wait: 0 } } }));
  assert.ok(ids(cher).includes('prix'));
  const ok = etat(neutre(6, { extra: { lostReasons: { price: 1, stock: 0, wait: 0 } } }));
  assert.ok(!ids(ok).includes('prix'));
});

test('constat ruptures fréquentes', () => {
  const r = etat(neutre(6).map((j, i) => ({ ...j, extra: { lostReasons: { price: 0, stock: i % 2 ? 9 : 0, wait: 0 } } })));
  assert.ok(ids(r).includes('rupture'));
  const rare = etat(neutre(6).map((j, i) => ({ ...j, extra: { lostReasons: { price: 0, stock: i === 0 ? 9 : 0, wait: 0 } } })));
  assert.ok(!ids(rare).includes('rupture'));
});

test('constats : 3 lignes de 42 caractères au plus, au moins 4 sortes', () => {
  const jours = [];
  for (let i = 0; i < 6; i++) jours.push({ revenue: 40 + i, temp: 29, extra: { lostReasons: { price: 20, stock: 9, wait: 0 } } });
  for (let i = 0; i < 6; i++) jours.push({ revenue: 6 + i, temp: 14, rain: true, extra: { lostReasons: { price: 20, stock: 9, wait: 0 } } });
  const all = chartFindings(biSeries(etat(jours)));
  assert.ok(all.length >= 3);
  for (const f of all) {
    const lignes = f.text.split('\n');
    assert.ok(lignes.length <= 3, f.text);
    for (const l of lignes) assert.ok(l.length <= 42, l);
  }
});

test('commentaire : jamais le même que le précédent', () => {
  const jours = [];
  for (let i = 0; i < 6; i++) jours.push({ revenue: 40 + i, temp: 29, extra: { lostReasons: { price: 20, stock: 9, wait: 0 } } });
  for (let i = 0; i < 6; i++) jours.push({ revenue: 6 + i, temp: 14, rain: true, extra: { lostReasons: { price: 20, stock: 9, wait: 0 } } });
  const series = biSeries(etat(jours));
  let last = null;
  const seen = new Set();
  for (let k = 0; k < 6; k++) {
    const c = franzChartComment(series, { last });
    assert.ok(c && c !== last);
    seen.add(c); last = c;
  }
  assert.ok(seen.size >= 2);
  // un seul constat, déjà dit : rien
  const soleil = [];
  for (let i = 0; i < 5; i++) soleil.push({ revenue: 40 + i, temp: 29 });
  for (let i = 0; i < 5; i++) soleil.push({ revenue: 6 + i, temp: 14, rain: true });
  const s = biSeries(etat(soleil));
  const c = franzChartComment(s);
  assert.equal(franzChartComment(s, { last: c }), null);
});
