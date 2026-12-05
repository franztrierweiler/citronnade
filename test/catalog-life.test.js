import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { LIFE, LIFE_NUMBERS, COOLDOWN, MAX_PER_DAY, FIRST_DAY, lifeDays, planLife, drawLife, dayFacts, SOLD } from '../src/render/catalog-life.js';
import { groupPlan } from '../src/sim/groups.js';
import { registered, unregisterAnimations, registerAnimations } from '../src/render/registry.js';
import * as A from '../src/render/anims-art.js';
import { PHRASES } from '../src/render/phrases.js';
import { bubbleLines, planDay } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

const MAXC = 42;

test('catalogue de vie : module enregistré, numéros hors V1 et hors marée', () => {
  assert.ok(registered().some((m) => m.id === 'catalog-life'));
  for (const n of [21, 28, 36, 39, 41, 42, 48, 55]) assert.ok(!LIFE_NUMBERS.includes(n), String(n));
  assert.deepEqual(LIFE_NUMBERS.slice().sort((a, b) => a - b), Object.keys(LIFE).map(Number).sort((a, b) => a - b));
});

test('conditions du catalogue : vent, chaleur, semaine, week-end, samedi, août, mer calme', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = initialState(seed);
    for (const n of LIFE_NUMBERS) for (const d of lifeDays(seed, s.weather, n)) {
      const c = dayFacts(s.weather[d - 1], d);
      assert.ok(LIFE[n].when(c), `n°${n} graine ${seed} jour ${d}`);
      assert.ok(d >= FIRST_DAY);
      if (n === 22 || n === 52) assert.ok(c.wind >= 3);
      if (n === 27) assert.ok(!c.weekend);
      if (n === 50 || n === 57) assert.ok(c.weekend);
      if (n === 60) assert.equal(c.weekday, 6);
      if (n === 58) assert.equal(c.month, 8);
      if (n === 53) assert.equal(c.sea, 'calme');
      if (n === 47) assert.ok(c.maxT >= 30);
    }
  }
});

test('une même animation ne revient pas avant 3 jours ; plan déterministe', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = initialState(seed);
    for (const n of LIFE_NUMBERS) {
      const days = lifeDays(seed, s.weather, n);
      for (let i = 1; i < days.length; i++) assert.ok(days[i] - days[i - 1] >= COOLDOWN, `n°${n} ${days}`);
      assert.deepEqual(lifeDays(seed, s.weather, n), days);
    }
  }
});

test('chaque animation arrive dans l\'été, au plus 4 par jour, dans la journée', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const s = initialState(seed);
    for (let d = 1; d <= 62; d++) {
      const ctx = () => ({VISIT:12, reserve:(t) => t, rng:createRng(d + seed)});
      const its = planLife(d, {...s, day:d, price:1}, ctx());
      assert.ok(its.length <= MAX_PER_DAY);
      for (const it of its) {
        seen.add(it.n); assert.ok(it.t >= 0 && it.t + it.dur <= 720, `n°${it.n} ${it.t}+${it.dur}`);
        assert.equal(it.kind, 'life');
        for (const v of Object.values(it.tx)) assert.ok(bubbleLines(v).length <= 2 && v.length <= MAXC, v);
        if (it.steps) assert.ok(it.steps.length >= 2 && it.dur >= 2 * it.visit);
      }
      assert.deepEqual(planLife(d, {...s, day:d, price:1}, ctx()), its);
    }
  }
  // n° 23, 24, 32, 34, 35 : clients qui achètent, planifiés par la simulation (src/sim/groups.js, test/groups.test.js)
  for (const n of LIFE_NUMBERS) if (n !== 45 && !SOLD.has(n)) assert.ok(seen.has(n), `n°${n} jamais planifié sur 12 étés`);
  for (const n of SOLD) assert.ok(!seen.has(n), `n°${n} planifié sans la simulation`);
});

test('prix bas (35) et stand sans auvent (38) dépendent de l\'état', () => {
  let low = 0, high = 0, awn = 0, bare = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = initialState(seed);
    for (let d = 1; d <= 62; d++) {
      const run = (st) => planLife(d, {...s, day:d, ...st}, {rng:createRng(1)}).map((it) => it.n);
      const kid = (price) => groupPlan({...s, day:d, price}).some((g) => g.n === 35); // n° 35 : vente planifiée par la simulation
      low += kid(1.0) ? 1 : 0; high += kid(2) ? 1 : 0;
      awn += run({equipment:{stand:2}}).includes(38) ? 1 : 0; bare += run({equipment:{stand:0}}).includes(38) ? 1 : 0;
    }
  }
  assert.ok(low > 0 && high === 0 && bare > 0 && awn === 0, `${low} ${high} ${bare} ${awn}`);
});

test('répliques de phrases.js : deux lignes de 42 caractères au plus', () => {
  const keys = Object.keys(PHRASES).filter((k) => /^cat\d/.test(k));
  assert.ok(keys.length >= 40);
  for (const k of keys) for (const s of PHRASES[k]) assert.ok(bubbleLines(s).length <= 2 && s.length <= MAXC, s);
});

test('dessin : chaque animation se dessine sans erreur sur toute sa durée', () => {
  const drawn = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const s = initialState(seed);
    for (let d = 1; d <= 62; d++) for (const it of planLife(d, {...s, day:d}, {VISIT:12, rng:createRng(d),
      timeline:simulateDay({...s, day:d, slate:true, price:1}, {deliveryMinute:0}).timeline})) { // clients qui achètent (n° 23, 24, 32, 34, 35)
      const people = new Map(), out = {sprites:0, bubbles:[]};
      const api = {art:A, day:() => d, camHead:() => [-1.3, 1.5, 4.3], rng:() => createRng(1),
        pos:{LEFT:-12, LANE:5.8, SPOT:[0.55, 3.15], TABLE_Y:0.9},
        actor:(k, make) => { let a = people.get(k); if (!a) people.set(k, a = make()); return a; },
        sprite:(sp) => { assert.ok(Array.isArray(sp.pos) && sp.pos.every(Number.isFinite), `n°${it.n} pos`); assert.equal(typeof sp.draw, 'function'); out.sprites++; },
        bubble:(pos, text) => { assert.ok(pos.every(Number.isFinite) && typeof text === 'string' && text.length, `n°${it.n}`); out.bubbles.push(text); }};
      for (let m = 0; m < it.dur; m += 0.5) drawLife(it, m, api);
      assert.ok(out.sprites > 0, `n°${it.n} ne dessine rien`);
      if (![43, 49, 52, 53].includes(it.n)) assert.ok(out.bubbles.length > 0, `n°${it.n} sans bulle`);
      drawn.add(it.n);
    }
  }
  assert.ok(drawn.size >= LIFE_NUMBERS.length - 1, `${drawn.size}`);
});

test('ventes identiques avec ou sans le module', () => {
  const s0 = initialState(5), days = [3, 10, 20, 33, 47];
  const run = () => days.map((d) => {
    const s = {...s0, day:d, slate:true, price:1.5}, r = simulateDay(s, {deliveryMinute:0}), p = planDay(d, s, r.report, r.timeline, {rand:createRng(4), last:new Map()});
    return JSON.stringify([r.report, r.timeline, p.items.filter((it) => it.module !== 'catalog-life' && !it.steps && it.n < 250).map((it) => [it.n, it.t, it.dur])]);
  });
  const withMod = run(), mod = registered().find((m) => m.id === 'catalog-life');
  unregisterAnimations('catalog-life');
  try { assert.deepEqual(run(), withMod); } finally { registerAnimations(mod); }
});
