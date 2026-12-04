import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bikerDays, planBikers, bikerPose, bikerTexts, fineDay, BIKERS_N, BIKER_BUB } from '../src/render/bikers.js';
import { planDay, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

test('motards : une ou deux fois dans l\'été, un beau jour, au plus une fois par semaine', () => {
  let one = 0, two = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = initialState(seed), days = bikerDays(seed, s.weather);
    assert.ok(days.length <= 2, `graine ${seed}`);
    if (days.length === 1) one++; else if (days.length === 2) two++;
    for (const d of days) { assert.ok(fineDay(s.weather[d - 1]), `graine ${seed}, jour ${d}`); assert.ok(d >= 3); }
    if (days.length === 2) {
      assert.ok(days[1] - days[0] >= 7);
      assert.notEqual(Math.floor((days[0] - 1) / 7), Math.floor((days[1] - 1) / 7));
    }
    assert.deepEqual(bikerDays(seed, s.weather), days); // déterministe
  }
  assert.ok(one > 20 && two > 20, `${one} / ${two}`);
});

test('motards : l\'après-midi, 4 à 6 motards, dialogue court, rien les autres jours', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = initialState(seed), days = bikerDays(seed, s.weather);
    for (let d = 1; d <= 62; d++) {
      const it = planBikers(d, {...s, day:d});
      if (!days.includes(d)) { assert.equal(it, null); continue; }
      assert.ok(it.t >= 240 && it.t + it.dur <= 600, `${it.t} + ${it.dur}`);
      assert.ok(it.count >= 4 && it.count <= 6);
      assert.equal(it.look.length, it.count);
      assert.ok(it.steps.some((st) => st.who === 'c' && /citronnade/.test(st.text)));
      assert.ok(it.steps.some((st) => /bière/.test(st.text)));
    }
  }
});

test('motards : répliques courtes et polies', () => {
  for (const s of bikerTexts()) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2, s);
    for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, s);
  }
});

test('motards : arrivée en moto, garés en rang, au stand, puis départ avec le bruit des moteurs', () => {
  const s = initialState(5), d = bikerDays(5, s.weather)[0], it = planBikers(d, {...s, day:d});
  const start = bikerPose(it, 0.5), end = bikerPose(it, it.dur - 0.1);
  assert.equal(start.sound, 'in');
  assert.ok(start.motos.every((mo) => mo.ridden));
  let parked = null, talking = null, out = null;
  for (let m = 0; m < it.dur; m += 0.5) {
    const p = bikerPose(it, m);
    if (!parked && p.motos.length === it.count && p.motos.every((mo) => !mo.ridden)) parked = p;
    if (!talking && p.say) talking = p;
    if (!out && p.sound === 'out') out = p;
  }
  assert.ok(parked && talking && out);
  const xs = parked.motos.map((mo) => mo.x), zs = new Set(parked.motos.map((mo) => mo.z));
  assert.equal(zs.size, 1, 'en rang');
  assert.ok(xs.every((x, i) => i === 0 || x > xs[i - 1]));
  assert.equal(talking.riders.length, it.count);
  assert.ok(talking.riders.every((r) => r.z < 6), 'au stand');
  assert.ok(end.motos.every((mo) => mo.ridden));
  // variante : le dernier motard achète quand même une citronnade et repart avec son gobelet
  const buyer = {...it, buyer:true, steps:[...it.steps.slice(0, 4), {who:it.count - 1, text:'x'}, {who:'c', text:'y'}]};
  buyer.dur = it.dur + (buyer.steps.length - it.steps.length) * BIKER_BUB;
  let cup = false;
  for (let m = 0; m < buyer.dur; m += 0.5) cup ||= bikerPose(buyer, m).riders.some((r) => r.cup && r.i === it.count - 1);
  assert.ok(cup);
});

test('motards : planDay les ajoute sans changer les ventes ni les autres animations', () => {
  const seed = 11, s0 = initialState(seed), d = bikerDays(seed, s0.weather)[0];
  const s = {...s0, day:d, slate:true, price:1.5};
  const {report, timeline} = simulateDay(s, {deliveryMinute:0});
  const a = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
  const bk = a.items.filter((it) => it.n === BIKERS_N);
  assert.equal(bk.length, 1);
  const again = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
  assert.deepEqual(again, a);
});
