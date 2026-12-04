import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGES, challengeStatus, newlyDone, tierGauge } from '../src/sim/challenges.js';
import { initialState } from '../src/sim/game.js';

const rapport = (day, o = {}) => ({ day, revenue: 40, tips: 0, glassesSold: 30, reputationEnd: 50, ...o });
const avec = (history, o = {}) => ({ ...initialState(1), history, ...o });
const get = (s, id) => challengeStatus(s).find((c) => c.id === id);

test('verres : un jour à 80 verres, défi fait', () => {
  const s = avec([rapport(1), rapport(2, { glassesSold: 80 })]);
  assert.equal(get(s, 'cent').done, true);
  assert.equal(get(avec([rapport(1)]), 'cent').done, false);
});

test('progression : meilleur jour à 150 €, progrès 0,75', () => {
  const s = avec([rapport(1, { revenue: 150 }), rapport(2, { revenue: 60 })]);
  const c = get(s, 'recette');
  assert.equal(c.done, false);
  assert.equal(c.progress, 0.75);
  assert.equal(get(avec([rapport(1, { revenue: 190, tips: 12 })]), 'recette').done, true);
});

test('réputation : meilleure réputation de fin de journée', () => {
  const c = get(avec([rapport(1, { reputationEnd: 90 }), rapport(2)]), 'reputation');
  assert.equal(c.done, true);
  assert.equal(c.progress, 1);
});

test('nouveaux défis : seulement ceux passés à fait', () => {
  const avant = avec([rapport(1, { glassesSold: 100 })]);
  const apres = avec([rapport(1, { glassesSold: 100 }), rapport(2, { revenue: 210 })]);
  assert.deepEqual(newlyDone(avant, apres), ['recette']);
  assert.deepEqual(newlyDone(apres, apres), []);
});

test('palier : bénéfice 4000', () => {
  const s = avec([rapport(1)], { money: 4050 });
  const g = tierGauge(s);
  assert.equal(g.title, "Entrepreneur de l'été");
  assert.equal(g.next, 'Le roi de la citronnade normande');
  assert.ok(g.ratio > 0 && g.ratio < 1);
  assert.equal(get(s, 'palier').done, true);
  assert.equal(tierGauge(avec([], { money: 9000 })).next, null);
});

test('défi de couverture : « Commerçant prometteur », 2 000 € de bénéfice', () => {
  assert.equal(get(avec([]), 'palier').label, 'Couverture « Commerçant prometteur »');
  const at = (money) => get(avec([rapport(1)], { money }), 'palier');
  assert.equal(tierGauge(avec([rapport(1)], { money: 2050 })).title, 'Commerçant prometteur');
  assert.equal(at(2050).done, true); // bénéfice 2 000 €
  assert.equal(at(1550).done, false); // bénéfice 1 500 €
  assert.equal(at(1550).progress, 0.75);
  assert.equal(tierGauge(avec([], { money: 0 })).ratio, 0);
});

test('drone visible depuis la V3 : cinq défis', () => {
  assert.ok(CHALLENGES.some((c) => c.id === 'drone' && !c.hidden));
  assert.equal(get(avec([]), 'drone').done, false);
  assert.equal(challengeStatus(avec([])).length, 5);
});

test('aide-mémoire du grand-père : chaque règle est un bulletin de la table, phrases courtes', async () => {
  const { MEMO_RULES } = await import('../src/ui/carnet.js');
  const { generateSummer, truthOf } = await import('../src/sim/weather.js');
  const key = (b) => [b.pressure, b.clouds, b.wind, b.sea].join('|');
  const real = new Set(generateSummer(3).map((d) => key(truthOf(d))));
  assert.ok(MEMO_RULES.length >= 4);
  for (const r of MEMO_RULES) assert.ok(r.text.length <= 42, r.text);
  // toutes les combinaisons observées pendant un été ont leur règle
  for (const k of real) assert.ok(MEMO_RULES.some((r) => key(r) === k), k);
});
