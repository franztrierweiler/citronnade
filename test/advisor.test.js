import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { adviseOrder, ADVICE_INTROS, helpLevel, eveningChecklist, orderReminderDue } from '../src/sim/advisor.js';

test('conseil fondé sur le bulletin, pas sur la météo réelle', () => {
  const s = initialState(2); const t = JSON.parse(JSON.stringify(s));
  t.weather[1].slots = [{ temp: 35, rain: false }, { temp: 35, rain: false }, { temp: 35, rain: false }];
  assert.deepEqual(adviseOrder(s).order, adviseOrder(t).order);
});
test('veille de pluie : pas de glace', () => {
  const s = initialState(2);
  s.weather[1].bulletin = { pressure: 'baisse', wind: 4, clouds: 'stratus', sea: 'agitée' };
  assert.equal(adviseOrder(s).order.iceKg, 0);
});
test('Jour spécial choisi pour demain : le conseil prévoit plus de clients', async () => {
  const { planSpecial } = await import('../src/sim/special.js');
  const s = initialState(2); s.stock = { lemons: [], sugarKg: 0, iceKg: 0, cups: 0, luxe: 0 };
  s.weather[1].bulletin = { pressure: 'hausse', wind: 1, clouds: 'cumulus', sea: 'calme' };
  const normal = adviseOrder(s).order, special = adviseOrder(planSpecial(s, true)).order;
  assert.ok(special.lemonsKg >= normal.lemonsKg && special.iceKg > normal.iceKg, JSON.stringify({ normal, special }));
  // grosse journée : citrons aussi
  s.reputation = 100; s.equipment.stand = 4; s.equipment.press = 'colonne';
  assert.ok(adviseOrder(planSpecial(s, true)).order.lemonsKg > adviseOrder(s).order.lemonsKg);
});
test('messages courts', () => {
  const a = adviseOrder(initialState(2));
  assert.ok(a.text.length >= 2 && a.text.length <= 3 && a.text.every((l) => l.length <= 40));
});
test('messages courts, grosse commande', () => {
  const s = initialState(2); s.reputation = 100; s.equipment.stand = 5; s.equipment.press = 'electrique';
  s.stock = { lemons: [], sugarKg: 0, iceKg: 0, cups: 0, luxe: 0 };
  s.weather[1].bulletin = { pressure: 'hausse', wind: 1, clouds: 'cumulus', sea: 'calme' };
  const a = adviseOrder(s);
  assert.ok(a.order.lemonsKg > 0 && a.order.iceKg > 0 && a.order.cups100 > 0);
  assert.ok(a.text.length <= 3 && a.text.every((l) => l.length <= 40));
  assert.ok(Object.values(a.order).every(Number.isInteger));
});
test('chaud demande plus que pluie', () => {
  const s = initialState(2); s.stock.lemons = []; const t = structuredClone(s);
  s.weather[1].bulletin = { pressure: 'hausse', wind: 1, clouds: 'cumulus', sea: 'calme' };
  t.weather[1].bulletin = { pressure: 'baisse', wind: 4, clouds: 'stratus', sea: 'agitée' };
  assert.ok(adviseOrder(s).order.lemonsKg > adviseOrder(t).order.lemonsKg);
});
test('aide dégressive', () => {
  assert.equal(helpLevel(1), 'explications'); assert.equal(helpLevel(2), 'explications');
  assert.equal(helpLevel(3), 'conseils'); assert.equal(helpLevel(4), 'conseils');
  assert.equal(helpLevel(5), 'alertes'); assert.equal(helpLevel(6), null);
});
test('rappel à 17 h 45', () => {
  assert.equal(orderReminderDue(524, false), false);
  assert.equal(orderReminderDue(525, false), true);
  assert.equal(orderReminderDue(600, true), false);
  // soirée validée, même sans commande : pas de rappel
  assert.equal(orderReminderDue(530, false, true), false);
});
test('liste du soir', () => {
  const l = eveningChecklist(initialState(1), { heardBulletin: true, checkedStock: false, ordered: true, choseAd: false });
  assert.deepEqual(l.map((x) => x.label), ['Écouter la météo de 17 h', 'Vérifier les stocks', 'Passer la commande avant 18 h', 'Choisir la publicité de demain']);
  assert.deepEqual(l.map((x) => x.done), [true, false, true, false]);
});

test('été généré : les bulletins réels donnent plusieurs catégories', () => {
  const s = initialState(1);
  const headlines = new Set();
  for (let day = 1; day < 62; day++) headlines.add(adviseOrder({ ...s, day }).text[1]);
  assert.ok(headlines.size >= 2, [...headlines].join(' / '));
});

test('conseil du soir : introduction qui change chaque jour', () => {
  const s = initialState(2);
  const intros = [];
  for (let day = 1; day <= 30; day++) intros.push(adviseOrder({ ...s, day }).text[0]);
  assert.equal(new Set(intros).size, 30);
  assert.ok(intros.every((l, i) => ADVICE_INTROS.includes(l) && l.length <= 40 && l.endsWith(':') && (i === 0 || l !== intros[i - 1])));
  assert.equal(adviseOrder(s).text.length, 3);
});
