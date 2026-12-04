import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planGestures, gestureAt, planLunch, LUNCH_FROM, LUNCH_TO, ik } from '../src/render/gestures.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { buildClients } from '../src/render/scene.js';

// journée chaude simulée : beaucoup de ventes
function busyDay(seed = 3) {
  const s = initialState(seed);
  const st = {...s, weather:s.weather.map((w) => ({...w, slots:w.slots.map(() => ({temp:29, rain:false}))}))};
  return simulateDay(st, {deliveryMinute:0}).timeline;
}

test('gestes : Camille presse un citron à chaque verre préparé, sert et encaisse à chaque vente', () => {
  const tl = busyDay(), plan = planGestures(tl, {rand:createRng(1)});
  const buys = tl.filter((e) => e.type === 'buy'), presses = tl.filter((e) => e.type === 'press');
  assert.ok(buys.length > 20 && presses.length > 20);
  for (const e of buys) assert.equal(gestureAt(plan, e.t).pose, 'serve', `vente à ${e.t}`);
  const near = (t) => buys.some((b) => t >= b.t - 1.2 && t < b.t + 1);
  for (const e of presses) if (!near(e.t + 0.3)) assert.equal(gestureAt(plan, e.t + 0.3).pose, 'press', `pressage à ${e.t}`);
});

test('gestes : jamais immobile, de l\'ouverture à la fermeture', () => {
  for (const tl of [busyDay(), []]) {
    const plan = planGestures(tl, {rand:createRng(2)});
    assert.equal(plan[0].t0, 0); assert.equal(plan[plan.length - 1].t1, 720);
    for (let i = 1; i < plan.length; i++) assert.equal(plan[i].t0, plan[i - 1].t1, 'segments contigus');
    for (const s of plan) assert.ok(s.t1 - s.t0 <= 8, `${s.pose} trop long : ${s.t0}–${s.t1}`);
    for (const s of plan) assert.ok(['press', 'serve', 'wipe', 'align', 'count', 'sea', 'stretch', 'ready', 'eat'].includes(s.pose), s.pose);
  }
});

test('gestes : entre deux clients il range, essuie, aligne ou compte ; seul, il regarde la mer ou s\'étire', () => {
  const quiet = planGestures([], {rand:createRng(4)});
  const poses = new Set(quiet.map((s) => s.pose));
  for (const p of ['wipe', 'align', 'count', 'sea', 'stretch']) assert.ok(poses.has(p), p);
});

test('gestes : les animations de Camille (103, 104, 106) imposent leur geste', () => {
  const plan = planGestures([], {rand:createRng(1), actions:[{t0:100, t1:110, pose:'wipe'}, {t0:240, t1:252, pose:'count'}]});
  assert.equal(gestureAt(plan, 105).pose, 'wipe'); assert.equal(gestureAt(plan, 245).pose, 'count');
});

test('repas de midi : entre 12 h et 13 h 30, sandwich ou salade de pâtes, au moment le plus calme', () => {
  const tl = busyDay(), foods = new Set();
  for (let seed = 1; seed < 30; seed++) {
    const l = planLunch(tl, createRng(seed));
    assert.ok(l.t >= LUNCH_FROM && l.t <= LUNCH_TO, `${l.t}`); foods.add(l.food);
    assert.deepEqual(planLunch(tl, createRng(seed)), l, 'même tirage, même repas');
  }
  assert.deepEqual([...foods].sort(), ['pasta', 'sandwich']);
  assert.equal(LUNCH_FROM, 180); assert.equal(LUNCH_TO, 270);
});

test('repas de midi : il pose son repas quand un client arrive, le sert, puis reprend', () => {
  const tl = busyDay(), lunch = planLunch(tl, createRng(5)), plan = planGestures(tl, {rand:createRng(5), lunch});
  const eat = plan.filter((s) => s.pose === 'eat');
  const total = eat.reduce((s, x) => s + x.t1 - x.t0, 0);
  assert.ok(total >= 4, `repas de ${total} min`);
  assert.ok(eat.every((s) => s.food === lunch.food));
  const clients = buildClients(tl);
  for (const s of eat) for (const c of clients) assert.ok(c.end <= s.t0 || c.arrive >= s.t1, `client ${c.id} pendant le repas`);
  assert.ok(eat[0].t0 >= lunch.t);
});

test('repas de midi : certains jours, la grand-mère l\'apporte', () => {
  const n = Array.from({length:40}, (_, i) => planLunch([], createRng(i + 1))).filter((l) => l.mamie).length;
  assert.ok(n > 4 && n < 25, `${n}`);
});

test('bras : la main atteint la cible quand elle est à portée, le coude plie vers l\'extérieur', () => {
  const r = ik([0, 0], [3, 4], 3, 3, -1);
  assert.ok(Math.abs(r.hand[0] - 3) < 1e-9 && Math.abs(r.hand[1] - 4) < 1e-9);
  assert.ok(Math.abs(Math.hypot(r.elbow[0], r.elbow[1]) - 3) < 1e-9);
  const far = ik([0, 0], [0, 20], 3, 3, 1);
  assert.ok(Math.abs(Math.hypot(...far.hand) - 6) < 1e-6, 'bras tendu');
});
