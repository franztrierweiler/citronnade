import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mealAt } from '../src/render/camille.js';
import { planGestures, gestureAt, planLunch } from '../src/render/gestures.js';

test('repas : en main pendant qu\'il mange, posé sur la table quand un client arrive, repris ensuite', () => {
  const plan = [
    {t0:0, t1:180, pose:'ready'},
    {t0:180, t1:183, pose:'eat', food:'pasta'}, {t0:183, t1:185, pose:'serve'}, {t0:185, t1:190, pose:'eat', food:'pasta'},
    {t0:190, t1:720, pose:'wipe'},
  ];
  assert.equal(mealAt(plan, 170), null, 'pas encore de repas');
  assert.deepEqual(mealAt(plan, 181), {food:'pasta', on:'hand'});
  assert.deepEqual(mealAt(plan, 184), {food:'pasta', on:'table'});
  assert.deepEqual(mealAt(plan, 186), {food:'pasta', on:'hand'});
  assert.equal(mealAt(plan, 191), null, 'repas fini');
  assert.equal(mealAt([], 100), null);
});

test('repas : jamais de disparition entre la première et la dernière bouchée (chronologie réelle)', () => {
  // un client arrive en plein repas : Camille le sert, puis reprend
  const tl = [{type:'arrive', t:186, clientId:1}, {type:'press', t:186.5}, {type:'buy', t:188, clientId:1}];
  const rand = (() => { let s = 3; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const lunch = {...planLunch([], rand), t:180, food:'sandwich'};
  const plan = planGestures(tl, {rand, lunch});
  const eats = plan.filter((s) => s.pose === 'eat');
  assert.ok(eats.length >= 2, 'repas interrompu');
  let onTable = 0;
  for (let m = eats[0].t0; m < eats[eats.length - 1].t1; m += 0.25) {
    const meal = mealAt(plan, m);
    assert.ok(meal && meal.food === 'sandwich', `repas visible à ${m}`);
    assert.equal(meal.on, gestureAt(plan, m).pose === 'eat' ? 'hand' : 'table');
    if (meal.on === 'table') onTable++;
  }
  assert.ok(onTable > 0);
});
