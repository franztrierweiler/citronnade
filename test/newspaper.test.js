import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planNewspaper, dailySteps, giveMinute, newspaperTexts, NEWS_N, NEWS_TX, INTRO_DAY } from '../src/render/newspaper.js';
import { planDay, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const stateOf = (seed, day, slots) => {
  const base = initialState(seed);
  if (slots) base.weather = base.weather.map((w) => ({...w, slots}));
  return {...base, day, price:1.5, history:[], reputation:60, slate:true, prepareTarget:6, ads:[],
    stock:{lemons:[{kg:40, day}], sugarKg:20, iceKg:30, cups:900, luxe:0}, order:{lemonsKg:2, sugarKg:1, iceKg:0, cups100:1}};
};
const sunny = [{temp:24, rain:false}, {temp:27, rain:false}, {temp:25, rain:false}];

test('marchand de journaux : présentation le jour 3, journal chaque matin à partir du jour 4', () => {
  for (const seed of [2, 17]) {
    const ctx = {rand:createRng(1), last:new Map(), slateText:null};
    let early = 0;
    for (let day = 1; day <= 62; day++) {
      const state = stateOf(seed, day, sunny);
      const {timeline} = simulateDay(state, {deliveryMinute:0});
      const items = planDay(day, state, null, timeline, ctx).items;
      const news = items.filter((i) => i.n === NEWS_N);
      if (day < INTRO_DAY) { assert.equal(news.length, 0, `jour ${day}`); continue; }
      assert.equal(news.length, 1, `jour ${day}`);
      const it = news[0], arrival = items.find((i) => i.n === 273), opening = Math.ceil(arrival.t + arrival.dur);
      assert.equal(it.kind, day === INTRO_DAY ? 'intro' : 'news');
      assert.ok(it.t >= opening && it.t <= 150, `jour ${day} : t=${it.t}, ouverture ${opening}`); // le matin
      if (it.t <= opening + 30) early++;
      // visite du stand : place réservée, personne d'autre devant le stand en même temps
      for (const o of items) if (o !== it && o.steps && o.kind !== 'lunch' && o.n !== 'balade') assert.ok(o.t >= it.t + it.dur || o.t + (o.slot ?? o.dur) <= it.t, `jour ${day} : ${o.n} chevauche`);
      assert.ok(giveMinute(it) > it.t && giveMinute(it) < it.t + it.dur);
    }
    assert.ok(early >= 0.6 * (62 - INTRO_DAY + 1), `graine ${seed} : ${early} visites dans la première demi-heure`);
  }
});

test('marchand de journaux : répliques (présentation, verre offert, variées d\'un jour à l\'autre)', () => {
  const intro = NEWS_TX.intro.map((s) => s[1]).join(' ');
  assert.ok(intro.includes('Un entrepreneur doit lire le journal tous les jours') && intro.includes('pour anticiper ce qui va se passer !'));
  assert.ok(NEWS_TX.intro.some(([who]) => who === 'c'));
  for (let d = 7; d <= 62; d++) assert.notDeepEqual(dailySteps(4, d), dailySteps(4, d - 1), `jour ${d}`);
  for (const set of NEWS_TX.daily) assert.deepEqual(set.map((s) => s[0]), ['v', 'c', 'v']);
  assert.equal(new Set(newspaperTexts()).size, newspaperTexts().length);
  for (const s of newspaperTexts()) assert.ok(bubbleLines(s).length <= 2 && bubbleLines(s).every((l) => l.length <= BUBBLE_MAX), s);
});

test('marchand de journaux : jamais pendant la partie d\'un jour gris', () => {
  const state = stateOf(3, 10, sunny), arrival = {n:273, t:0, dur:8};
  const free = planNewspaper(10, state, {rng:createRng(1), items:[arrival], reserve:(t) => t, invite:null});
  assert.equal(free.length, 1);
  const busy = planNewspaper(10, state, {rng:createRng(1), items:[arrival], reserve:(t) => t, invite:[0, 200]});
  assert.equal(busy.length, 0);
  const intro = planNewspaper(INTRO_DAY, state, {rng:createRng(1), items:[arrival], reserve:(t) => t, invite:[0, 200]});
  assert.equal(intro.length, 0);
});

test('marchand de journaux : ventes identiques (le verre offert n\'est pas une vente)', () => {
  const state = stateOf(8, 12, sunny);
  const a = simulateDay(state, {deliveryMinute:0});
  const before = JSON.stringify(a);
  const items = planDay(12, state, null, a.timeline, {rand:createRng(1), last:new Map(), slateText:null}).items;
  assert.ok(items.some((i) => i.n === NEWS_N));
  assert.equal(JSON.stringify(a), before, 'chronologie intacte');
  assert.equal(JSON.stringify(simulateDay(state, {deliveryMinute:0})), before, 'même vente à graine égale');
});
