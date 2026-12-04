import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mealAt, drawCamille, poseTargets } from '../src/render/camille.js';
import { planGestures, gestureAt, planLunch, SERVICE_POSES, PRESS_POSES, CHORES, IDLE } from '../src/render/gestures.js';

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

// contexte de dessin factice : toutes les méthodes du canevas ne font rien ; globaux des moteurs remplacés
function fakeCanvas() {
  const calls = {n:0};
  const g = new Proxy({}, {get:(o, k) => (k in o ? o[k] : () => { calls.n++; }), set:(o, k, v) => { o[k] = v; return true; }});
  for (const f of ['poly', 'P', 'rrect', 'ell', 'face']) globalThis[f] = () => { calls.n++; };
  globalThis.shade = (c) => c;
  return {g, calls};
}

test('poses : chaque geste se dessine, objets en main compris, à tout avancement', () => {
  const {g, calls} = fakeCanvas();
  const poses = [...SERVICE_POSES, ...Object.values(PRESS_POSES), 'fill', ...new Set([...CHORES, ...IDLE]), 'ready', 'eat', 'phone'];
  for (const pose of poses) for (const k of [0, 0.3, 0.6, 0.95]) for (const o of [{}, {item:'glass', qty:3}])
    drawCamille(g, pose, k, 123.4 + k, 'pasta', null, {...o, t0:0, from:{pose:'wipe'}});
  assert.ok(calls.n > poses.length * 50);
});

test('poses : transition douce, les mains partent de la fin du geste précédent', () => {
  const from = {pose:'give'}, end = poseTargets('give', 1, 50, {}), cur = poseTargets('coin', 0, 50, {});
  const t0 = poseTargets('coin', 0, 50, {}, from, 0), mid = poseTargets('coin', 0, 50, {}, from, 0.15), done = poseTargets('coin', 0, 50, {}, from, 1);
  assert.deepEqual(t0.R, end.R); assert.deepEqual(done.R, cur.R);
  assert.ok(mid.R[0] !== end.R[0] && mid.R[0] !== cur.R[0]);
  assert.deepEqual(poseTargets('coin', 0.5, 50, {}, {pose:'coin'}, 0).R, poseTargets('coin', 0.5, 50, {}).R, 'même geste : pas de transition');
});

test('poses : verres et terminal tenus dans la main qui les tend', () => {
  const give = poseTargets('give', 0.5, 10, {}), card = poseTargets('card', 0.5, 10, {});
  assert.ok(give.props.some((d) => d.p === 'cup' && d.on === 'R') && give.R[0] > 8, 'gobelet tendu au client');
  assert.ok(poseTargets('give', 0.5, 10, {item:'glass'}).props.some((d) => d.p === 'glass'));
  assert.ok(card.props.some((d) => d.p === 'tpe' && d.on === 'R') && card.R[0] > 8, 'terminal tendu');
  assert.ok(poseTargets('qr', 0.5, 10, {}).props.some((d) => d.p === 'qr'));
  assert.ok(!poseTargets('give', 0.9, 10, {}).props.some((d) => d.p === 'cup'), 'verre pris par le client');
});
