import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { schedule, SPECS, WEATHER_N, planWeather, sunsetMin, drawWeather } from '../src/render/catalog-weather.js';
import { registered, unregisterAnimations, registerAnimations } from '../src/render/registry.js';
import { planDay, createAnims, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { PHRASES } from '../src/render/phrases.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { eventsOn } from '../src/sim/events.js';
import { truthOf } from '../src/sim/weather.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

const ran = {sprites:0, bubbles:[], sounds:[], overlays:0};
function fakeScene() {
  return {camille:{pos:[0, 0, 0]}, overlays:{add() {}}, setTimeline() {}, setStandMode() {}, setObstacle() {}, camPos:[0, 5, -20], project:() => [100, 100, 10],
    sprites:{add:() => { ran.sprites++; }, remove() {}}, meshes:{add() {}, remove() {}}, bubbles:{add:(p, t) => ran.bubbles.push(t)}};
}
const dayOf = (seed, d) => { const s = {...initialState(seed), day:d, slate:true, price:1.5}; return {s, ...simulateDay(s, {deliveryMinute:0})}; };

test('textes météo : deux lignes de 42 caractères, sans doublon dans la situation', () => {
  const all = Object.keys(PHRASES).filter((k) => k.startsWith('meteo_')).flatMap((k) => PHRASES[k]);
  assert.ok(all.length >= 60);
  assert.equal(new Set(all).size, all.length);
  for (const t of all) { const l = bubbleLines(t); assert.ok(l.length <= 2 && l.every((x) => x.length <= BUBBLE_MAX), t); }
});

test('jours : conditions météo respectées, écart minimal, déterministe', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = initialState(seed), days = schedule(seed, s.weather);
    assert.deepEqual([...schedule(seed, s.weather).get(74)], [...days.get(74)]);
    for (const sp of SPECS) {
      const ds = [...days.get(sp.n)].sort((a, b) => a - b);
      ds.forEach((d, i) => {
        assert.ok(sp.ok(s.weather[d - 1], d, s.weather[d], seed), `n° ${sp.n} jour ${d}`);
        if (i) assert.ok(d - ds[i - 1] >= sp.gap, `n° ${sp.n} : ${ds}`);
      });
      if (sp.count !== undefined) assert.ok(ds.length <= sp.count);
    }
    for (const n of days.get(77)) assert.ok(!days.get(185).has(n), 'brume et brouillard épais ne se cumulent pas');
  }
});

test('fréquences : les animations de ciel et de vent existent dans l\'été', () => {
  const tot = new Map();
  for (let seed = 1; seed <= 30; seed++) { const s = initialState(seed); for (const [n, ds] of schedule(seed, s.weather)) tot.set(n, (tot.get(n) || 0) + ds.size); }
  for (const n of [74, 75, 77, 84, 86, 88, 187, 212, 227, 225, 233]) assert.ok(tot.get(n) > 5, `n° ${n} : ${tot.get(n)} sur 30 étés`);
});

test('plan : numéros du catalogue, minutes dans la journée, un seul item par numéro et par jour', () => {
  const seen = new Set();
  for (const seed of [2, 9, 17]) {
    const s0 = initialState(seed);
    for (let d = 1; d <= 62; d++) {
      const {s, report, timeline} = dayOf(seed, d), p = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
      const mine = p.items.filter((it) => it.module === 'catalog-weather'), ns = mine.map((it) => it.n);
      assert.equal(new Set(ns).size, ns.length, `jour ${d}`);
      for (const it of mine) { seen.add(it.n); assert.ok(WEATHER_N.includes(it.n) && it.t >= 0 && it.t <= 840 && it.dur > 0, `n° ${it.n}`); }
      if (d === 1) assert.ok(ns.includes(89));
      if (eventsOn(seed, d).some((e) => e.id === 'greve')) assert.ok(ns.includes(207));
      if (eventsOn(seed, d).some((e) => e.id === 'petittrain')) assert.ok(ns.includes(208));
      const w = s0.weather[d - 1];
      if (truthOf(w).clouds === 'cumulonimbus' && w.slots.some((x) => x.rain)) assert.ok(ns.includes(93) && ns.includes(186), `orage jour ${d}`);
    }
  }
  for (const n of [89, 207, 208, 212, 77, 74]) assert.ok(seen.has(n), `n° ${n} jamais planifié`);
});

test('ventes et plan des autres animations identiques sans le module (graine égale)', () => {
  for (const seed of [3, 12]) for (const d of [5, 20, 33]) {
    const {s, report, timeline} = dayOf(seed, d);
    const solo = JSON.stringify(simulateDay(s, {deliveryMinute:0}));
    const withMod = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    const mod = registered().find((m) => m.id === 'catalog-weather');
    unregisterAnimations('catalog-weather');
    let without;
    try { without = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()}); } finally { registerAnimations(mod); }
    assert.equal(JSON.stringify(simulateDay(s, {deliveryMinute:0})), solo);
    const key = (it) => `${it.n}:${it.kind}`;
    const rest = withMod.items.filter((it) => it.module !== 'catalog-weather');
    assert.deepEqual(timelineOf(withMod), timelineOf(without));
    assert.deepEqual(rest.filter((it) => !it.steps && it.kind !== 'ride').map(key), without.items.filter((it) => !it.steps && it.kind !== 'ride').map(key));
  }
});
const timelineOf = (p) => JSON.stringify(p.timeline);

test('dessin : chaque animation du plan se dessine sans exception sur toute sa durée', () => {
  const hit = new Set();
  for (const seed of [2, 9, 17, 25]) {
    for (let d = 1; d <= 62; d++) {
      const {s, report, timeline} = dayOf(seed, d), sc = fakeScene(), a = createAnims(sc, createRng(4));
      a.onSound = (k) => ran.sounds.push(k);
      a.plan(d, s, report, timeline);
      const mine = a.items.filter((it) => it.module === 'catalog-weather');
      if (!mine.length) continue;
      for (const it of mine) {
        hit.add(it.n);
        for (let m = it.t; m < it.t + it.dur; m += 1.5) a.update(m);
      }
    }
  }
  for (const n of [77, 89, 207, 212]) assert.ok(hit.has(n), `n° ${n} jamais dessiné`);
  assert.ok(ran.sprites > 100 && ran.bubbles.length > 10);
  for (const t of ran.bubbles) assert.ok(bubbleLines(t).every((x) => x.length <= BUBBLE_MAX), t);
});

test('equipement acheté la veille : camionnette de colis (189), presse (190)', () => {
  const seed = 6, base = initialState(seed), mk = (d, over) => ({...base, day:d, ...over});
  const ctx = () => ({rng:createRng(1), items:[], timeline:[], visitDur:(st) => 30, reserve:(t) => t});
  planWeather(10, mk(10, {equipmentValue:0}), ctx());
  const none = planWeather(11, mk(11, {equipmentValue:0}), ctx());
  assert.ok(!none.some((it) => it.n === 189));
  const buy = planWeather(12, mk(12, {equipmentValue:80, equipment:{...base.equipment, press:'manivelle'}}), ctx());
  const it = buy.find((x) => x.n === 189);
  assert.ok(it && it.press === true);
});

test('coucher de soleil : minute cohérente avec la scène', () => {
  assert.equal(sunsetMin(1), 780);
});

test('dessin direct : tous les numéros, y compris ceux qui dépendent de l\'équipement ou de la réputation', () => {
  const calls = {sprite:0, bubble:0, overlay:0}, art = {personSprite:() => ({o:{}, h:1.6, pos:[0, 0, 0]}), dog:() => ({}), JOGGER:{}, KID:{}};
  const g = {createLinearGradient:() => ({addColorStop() {}}), createRadialGradient:() => ({addColorStop() {}}), fillRect() {}, save() {}, restore() {},
    beginPath() {}, ellipse() {}, stroke() {}, fillStyle:'', strokeStyle:'', globalAlpha:1, lineWidth:2};
  const api = {art, day:() => 7, actor:(k, make) => make(), sprite:() => { calls.sprite++; }, bubble:() => { calls.bubble++; }, camHead:() => [0, 1.5, 4],
    overlay:(f) => { calls.overlay++; f(g, () => [100, 100, 10]); }, sound() {}, once:() => true, pos:{TRUCK_PARK:[24, 7]}};
  const base = {side:1, press:true, visit:12, steps:[{who:'v', text:'a'}, {who:'c', text:'b'}], temps:[30, 34, 33], look:0.5};
  const durs = {94:44, 183:32, 189:70, 199:46, 195:8, 196:100, 187:720, 230:250, 91:70, 225:30};
  for (const n of WEATHER_N) {
    const dur = durs[n] ?? 50;
    for (let m = 0; m < dur; m += 1) assert.doesNotThrow(() => drawWeather({n, kind:`w${n}`, t:0, dur, ...base}, m, api), `n° ${n} m ${m}`);
  }
  assert.ok(calls.sprite > 200 && calls.bubble > 20);
});
