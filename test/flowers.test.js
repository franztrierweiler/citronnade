import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowerDays, planFlowers, bouquetOn, weekOf, FLOWERS_N } from '../src/render/flowers.js';
import { fineDay } from '../src/render/bikers.js';
import { planDay, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { PHRASES } from '../src/render/phrases.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { dateOfDay } from '../src/sim/calendar.js';

test('fleurs : une à trois fois dans l\'été, de beaux jours, jamais deux fois la même semaine', () => {
  const counts = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const s = initialState(seed), days = flowerDays(seed, s.weather);
    assert.ok(days.length >= 1 && days.length <= 3, `graine ${seed} : ${days}`);
    counts.add(days.length);
    for (const d of days) assert.ok(d >= 2 && fineDay(s.weather[d - 1]), `graine ${seed}, jour ${d}`);
    assert.equal(new Set(days.map(weekOf)).size, days.length, `graine ${seed} : ${days}`);
    assert.deepEqual(flowerDays(seed, s.weather), days, 'même graine, mêmes jours');
    for (let d = 1; d <= 62; d++) assert.equal(!!planFlowers(d, s), days.includes(d));
  }
  assert.deepEqual([...counts].sort(), [1, 2, 3]);
  // semaine du lundi au dimanche
  for (let d = 2; d <= 62; d++) assert.equal(weekOf(d) === weekOf(d - 1), dateOfDay(d).weekday !== 1, `jour ${d}`);
});

test('fleurs : visite planifiée au stand dans la journée, bouquet visible jusqu\'au soir', () => {
  const seed = 5, base = initialState(seed);
  base.weather = base.weather.map((w) => ({...w, slots:[{temp:24, rain:false}, {temp:27, rain:false}, {temp:25, rain:false}]}));
  const days = flowerDays(seed, base.weather);
  const ctx = {rand:createRng(1), last:new Map(), slateText:null};
  let seen = 0;
  for (let day = 1; day <= 62; day++) {
    const state = {...base, day, price:1.5, history:[], reputation:60, slate:day > 1, prepareTarget:6, ads:[],
      stock:{lemons:[{kg:40, day}], sugarKg:20, iceKg:30, cups:900, luxe:0}, order:{lemonsKg:2, sugarKg:1, iceKg:0, cups100:1}};
    const {timeline} = simulateDay(state, {deliveryMinute:0});
    const items = planDay(day, state, null, timeline, ctx).items.filter((i) => i.n === FLOWERS_N);
    assert.equal(items.length, days.includes(day) ? 1 : 0, `jour ${day}`);
    if (!items.length) continue;
    seen++;
    const it = items[0], given = it.t + it.give + (it.hold || 0);
    assert.ok(it.kind === 'flowers' && it.t >= 60 && it.t + it.dur < 720, `t=${it.t}`);
    assert.deepEqual(it.steps.map((s) => s.who), ['v', 'c']);
    assert.ok(PHRASES.fleurs_v.includes(it.steps[0].text) && PHRASES.fleurs_c.includes(it.steps[1].text));
    assert.ok(!bouquetOn(it, given - 0.5), 'encore dans les mains de la petite fille');
    assert.ok(bouquetOn(it, given) && bouquetOn(it, 600) && bouquetOn(it, 725), 'sur la table jusqu\'au soir');
    assert.ok(!bouquetOn(it, it.until) && it.until > 720, 'rangé quand Camille plie le stand');
  }
  assert.equal(seen, days.length);
});

test('fleurs : répliques courtes, variées', () => {
  for (const k of ['fleurs_v', 'fleurs_c']) {
    assert.ok(PHRASES[k].length >= 8, k);
    for (const s of PHRASES[k]) {
      assert.ok(s.length <= 32, `trop longue : ${s}`);
      assert.ok(bubbleLines(s).every((l) => l.length <= BUBBLE_MAX));
    }
  }
  assert.ok(PHRASES.fleurs_v.includes('C\'est pour toi !') && PHRASES.fleurs_v.includes('Elles sentent bon !'));
  assert.ok(PHRASES.fleurs_c.includes('Merci, elles sont belles !'));
});
