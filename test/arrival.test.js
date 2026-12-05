import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDay } from '../src/render/anims.js';
import { arrivalOf, arrivalPose, arrivalClosure, openingOf, ARRIVAL_N, HELM } from '../src/render/skate.js';
import { INSTALL, BANDS, CART_PARK } from '../src/render/setup.js';
import { TRUCK } from '../src/render/truck.js';
import { RANVEL_WALK } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { openDay } from '../src/flow.js';
import { createRng } from '../src/sim/rng.js';

const sunny = (t) => ({temp:t, rain:false});
const rainy = {temp:16, rain:true};
const DRY = {slots:[sunny(24), sunny(27), sunny(25)]}, WET = {slots:[rainy, rainy, sunny(18)]};

function summer(days) {
  const base = initialState(7);
  base.weather = base.weather.map((w, i) => ({...w, slots:(i % 3 === 2 ? WET : DRY).slots}));
  const ctx = {rand:createRng(3), last:new Map(), slateText:null}, out = [];
  let history = [], prev = null;
  for (let day = 1; day <= days; day++) {
    const state = {...base, day, price:1.5, history, reputation:60, slate:day > 1, prepareTarget:6, ads:[],
      stock:{lemons:[{kg:40, day}], sugarKg:20, iceKg:30, cups:900, luxe:0}, order:{lemonsKg:2, sugarKg:1, iceKg:0, cups100:1}};
    const opts = {deliveryMinute:0, closed:[arrivalClosure(state.weather[day - 1])]};
    const {timeline, report} = simulateDay(state, opts);
    out.push({day, state, items:planDay(day, state, prev, timeline, ctx).items});
    history = [...history, report]; prev = report;
  }
  return out;
}

test('arrivée de Camille planifiée chaque matin à 9 h : en skate, ou à pied quand il pleut à 9 h', () => {
  for (const d of summer(9)) {
    const rain = d.state.weather[d.day - 1].slots[0].rain;
    const a = d.items.filter((i) => i.n === ARRIVAL_N);
    assert.equal(a.length, 1, `jour ${d.day}`);
    assert.equal(a[0].t, 0);
    assert.equal(a[0].kind, rain ? 'foot' : 'skate', `jour ${d.day}`);
    const opening = Math.ceil(a[0].arrival.end);
    // M. Ranvel parle à Camille une fois le stand déplié ; cabines (78) et pyramide de verres (106) après l'ouverture
    const r72 = d.items.find((i) => i.n === 72 && !i.express);
    const talk = r72.steps ? r72.t + 12 : r72.t + TRUCK.tIn + RANVEL_WALK;
    assert.ok(talk >= opening, `jour ${d.day} : M. Ranvel à ${talk}, ouverture à ${opening}`);
    for (const n of [78, 106]) for (const i of d.items.filter((x) => x.n === n)) assert.ok(i.t >= opening, `n° ${n}`);
  }
});

test('arrivée : avec la remorque, avant 9 h, il installe le stand ; skate et casque posés (casque seulement en skate)', () => {
  for (const w of [DRY, WET]) {
    const a = arrivalOf(w);
    assert.equal(a.foot, w === WET);
    assert.ok(a.end >= 15 && a.end <= 30, `${a.end} minutes`);
    assert.ok(Math.abs(a.end - openingOf(a.foot)) < 1e-9, 'ouverture inchangée');
    assert.ok(a.start < 0 && a.start > -12, `parti de chez lui plus tôt (${a.start})`);
    assert.ok(Math.abs(a.end - a.walk - INSTALL) < 1e-9 && Math.abs(a.gear - a.in - HELM) < 1e-9);
    const first = arrivalPose(a, 0);
    assert.ok(first.k === 0 && !first.skate && !first.helmet && first.cam.x < -3 && first.cam.x > -9, 'à 9 h, il arrive de la gauche, dans l’image, stand pas installé');
    assert.ok(first.cart.x < first.cam.x && first.cart.load === BANDS, 'remorque chargée derrière lui');
    assert.equal(first.cam.mode, a.foot ? 'walk' : 'ride');
    assert.equal(first.cam.helmet, !a.foot, 'casque sur la tête en skate');
    assert.equal(first.cam.umbrella, a.foot, 'parapluie sous la pluie');
    const mid = arrivalPose(a, a.walk + INSTALL / 2);
    assert.ok(mid.k > 0.2 && mid.k < 0.8, 'il installe le stand');
    assert.ok(arrivalPose(a, a.walk - 0.1).k === 0 && arrivalPose(a, a.end - 0.01).k > 0.9);
    const done = arrivalPose(a, a.end + 0.1);
    assert.equal(done.cam, null);
    assert.ok(done.k === 1 && done.cart.load === 0 && done.skate && done.helmet === !a.foot);
    assert.ok(Math.hypot(done.cart.x - CART_PARK[0], done.cart.z - CART_PARK[2]) < 1e-9, 'remorque garée derrière le stand');
  }
});

test('arrivée : stand fermé jusqu\'à l\'ouverture, passants arrivés avant servis ensuite, sans perte de réputation', () => {
  const s = {...initialState(11), day:6, slate:true, price:1.5, reputation:50, prepareTarget:6,
    stock:{lemons:[{kg:20, day:6}], sugarKg:10, iceKg:10, cups:500, luxe:0}};
  s.weather = s.weather.map(() => ({slots:[sunny(30), sunny(31), sunny(29)]}));
  const c = arrivalClosure(s.weather[5]), opening = c.until;
  assert.deepEqual(c, {from:0, to:opening, hold:true, until:opening});
  const shut = simulateDay(s, {deliveryMinute:0, closed:[c]}), open = simulateDay(s, {deliveryMinute:0});
  const tl = shut.timeline;
  assert.equal(tl.filter((e) => (e.type === 'buy' || e.type === 'press') && e.t < opening).length, 0);
  const early = tl.filter((e) => e.type === 'arrive' && e.t < opening).map((e) => e.clientId);
  assert.ok(early.length > 0);
  const servedEarly = tl.filter((e) => e.type === 'buy' && early.includes(e.clientId));
  assert.ok(servedEarly.length > 0 && servedEarly.every((e) => e.t >= opening), 'ils attendent l\'ouverture');
  assert.ok(!tl.some((e) => e.type === 'leave' && early.includes(e.clientId) && e.reason === 'wait'), 'pas de client perdu pour l\'attente');
  assert.ok(shut.reputation >= open.reputation);
  // la partie : l'arrivée est fermée dès le matin
  const o = openDay({...s, day:5, order:{lemonsKg:0, sugarKg:0, iceKg:0, cups100:0}});
  assert.equal(o.day.closed[0].from, 0);
  assert.ok(o.day.closed[0].hold);
});
