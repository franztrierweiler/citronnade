import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mealAt, drawCamille, poseTargets, smoothHands, solveArm, shoulders, TRANS, TRANS_MAX } from '../src/render/camille.js';
import { planGestures, gestureAt, planLunch, SERVICE_POSES, PRESS_POSES, CHORES, IDLE, GMIN, SERVE_MIN } from '../src/render/gestures.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { DAY_MS, DAY_MINUTES } from '../src/clock.js';

const SEC = DAY_MS / DAY_MINUTES / 1000; // secondes réelles par minute de jeu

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
  const t0 = poseTargets('coin', 0, 50, {}, from, 0), mid = poseTargets('coin', 0, 50, {}, from, 0.15), done = poseTargets('coin', 0, 50, {}, from, TRANS_MAX);
  assert.deepEqual(t0.R, end.R); assert.deepEqual(done.R, cur.R);
  assert.ok(mid.R[0] !== end.R[0] && mid.R[0] !== cur.R[0]);
  // même geste pour le client suivant : la main repart aussi de la fin du précédent
  assert.deepEqual(poseTargets('give', 0, 50, {}, {pose:'give'}, 0).R, end.R, 'même geste : la main part de la fin du précédent');
});

test('poses : verres et terminal tenus dans la main qui les tend', () => {
  const give = poseTargets('give', 0.5, 10, {}), card = poseTargets('card', 0.5, 10, {});
  assert.ok(give.props.some((d) => d.p === 'cup' && d.on === 'R') && give.R[0] > 8, 'gobelet tendu au client');
  assert.ok(poseTargets('give', 0.5, 10, {item:'glass'}).props.some((d) => d.p === 'glass'));
  assert.ok(card.props.some((d) => d.p === 'tpe' && d.on === 'R') && card.R[0] > 8, 'terminal tendu');
  assert.ok(poseTargets('qr', 0.5, 10, {}).props.some((d) => d.p === 'qr'));
  assert.ok(!poseTargets('give', 0.9, 10, {}).props.some((d) => d.p === 'cup'), 'verre pris par le client');
});

// une journée chaude et chargée (beaucoup de ventes, rafales comprises), matériel varié
function busyPlan(seed, press) {
  const s = initialState(seed), eq = {...s.equipment, press, tpe:true, phone:true, stand:3};
  const st = {...s, reputation:95, price:1, day:30, equipment:eq, stock:{...s.stock, iceKg:40, cups:2000}, weather:s.weather.map((w) => ({...w, slots:w.slots.map(() => ({temp:29, rain:false}))}))};
  const tl = simulateDay(st, {deliveryMinute:0}).timeline;
  return planGestures(tl, {rand:createRng(seed), equipment:eq, lunch:planLunch(tl, createRng(seed))});
}

test('transitions : au moins 0,35 s réelle, plus longues quand la main va loin, en douceur (départ et arrivée sans à-coup)', () => {
  assert.ok(TRANS * SEC >= 0.35 - 1e-9, `${(TRANS * SEC).toFixed(2)} s`);
  for (const [a, b] of [['give', 'coin'], ['pour', 'give'], ['wave', 'count'], ['press', 'serve'], ['coin', 'ready'], ['sea', 'cap']]) {
    const end = poseTargets(a, 1, 80, {}), from = {pose:a, dur:3};
    const raw = (since) => poseTargets(b, 0, 80 + since, {}), cur = (since) => poseTargets(b, 0, 80 + since, {}, from, since);
    const far = Math.hypot(raw(0).R[0] - end.R[0], raw(0).R[1] - end.R[1]) + Math.hypot(raw(0).L[0] - end.L[0], raw(0).L[1] - end.L[1]);
    if (far < 0.5) continue;
    // pas encore arrivée avant TRANS : la main est encore en chemin
    const gap = (since) => Math.hypot(cur(since).R[0] - raw(since).R[0], cur(since).R[1] - raw(since).R[1]) + Math.hypot(cur(since).L[0] - raw(since).L[0], cur(since).L[1] - raw(since).L[1]);
    assert.ok(gap(TRANS * 0.9) > 1e-3, `${a} → ${b} : transition trop courte`);
    assert.ok(gap(TRANS_MAX) < 1e-9, `${a} → ${b} : transition finie`);
    // départ et arrivée en douceur : premier et dernier pas minuscules
    const step = 0.01, d0 = Math.hypot(cur(step).R[0] - end.R[0], cur(step).R[1] - end.R[1]);
    assert.ok(d0 < 0.05, `${a} → ${b} : départ brusque (${d0.toFixed(3)})`);
  }
});

test('gestes : chacun dure au moins 0,6 s réelle, le service regroupé au moins 0,8 s', () => {
  assert.ok(GMIN * SEC >= 0.6 - 1e-9 && SERVE_MIN * SEC >= 0.8 - 1e-9);
  const plan = busyPlan(1, 'main');
  for (const s of plan) if (s.t1 < 720) assert.ok((s.t1 - s.t0) * SEC >= 0.6 - 1e-9, `${s.pose} à ${s.t0} : ${((s.t1 - s.t0) * SEC).toFixed(2)} s`);
  for (const s of plan) if (s.pose === 'serve' && s.t1 < 720) assert.ok(s.t1 - s.t0 >= SERVE_MIN);
});

test('bras : aucun à-coup d\'une image à l\'autre (1/30 s) sur une journée chargée, rafales, repas et pauses compris', () => {
  const FRAME = 1 / 30 / SEC, MAX = 0.9; // radians par image (avant : des sauts d'un demi-tour)
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const [seed, press] of [[1, 'colonne'], [3, 'manivelle']]) {
    const plan = busyPlan(seed, press);
    assert.ok(plan.some((s) => s.pose === 'serve'), 'des rafales');
    let prev = null, worst = 0, at = 0;
    for (let m = 0; m < 720; m += FRAME) {
      const gs = gestureAt(plan, m), h = smoothHands(gs, m), [sL, sR] = shoulders(m), ang = [];
      for (const [s, t, left] of [[sL, h.L, true], [sR, h.R, false]]) {
        const r = solveArm(s, t, left);
        ang.push(Math.atan2(r.elbow[1] - s[1], r.elbow[0] - s[0]), Math.atan2(r.hand[1] - r.elbow[1], r.hand[0] - r.elbow[0]));
      }
      if (prev) { const d = Math.max(...ang.map((x, i) => Math.abs(wrap(x - prev[i])))); if (d > worst) { worst = d; at = m; } }
      prev = ang;
    }
    assert.ok(worst < MAX, `saut de ${worst.toFixed(2)} rad à la minute ${at.toFixed(2)} (${press})`);
  }
});

test('bras : le coude change de côté sans sauter, la main près de l\'épaule ne le fait pas basculer', () => {
  const [, s] = shoulders(0);
  // la main fait le tour de l'épaule, à plusieurs distances, par pas de 0,02 rad : le coude ne bondit jamais
  for (const left of [false, true]) for (const r of [3.2, 5, 7]) {
    let prev = null;
    for (let a = 0; a <= Math.PI * 2 + 1e-9; a += 0.02) {
      const e = solveArm(s, [s[0] + r * Math.cos(a), s[1] + r * Math.sin(a)], left).elbow;
      if (prev) assert.ok(Math.hypot(e[0] - prev[0], e[1] - prev[1]) < 0.5, `coude à ${a.toFixed(2)} rad, ${r}`);
      prev = e;
    }
  }
});
