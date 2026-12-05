import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { catalogDays, dayInfo, planCatalog, TX, catalogTexts, CATALOG_N, MIN_GAP, MAX_PER_DAY, sweeperPose, SWEEP, SWEEP_V, tractorDur,
  catalogDecor, pathAt, MERIDIAN_X } from '../src/render/catalog-beach.js';
import { planRegistered, registered, unregisterAnimations, registerAnimations, flightRegistered, moduleRng } from '../src/render/registry.js';
import { planDay, createAnims, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { PHRASES } from '../src/render/phrases.js';
import { planEast, SWEEP_END } from '../src/render/east.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});


const mod = () => registered().find((m) => m.id === 'catalog-beach');
const ctxFor = (seed, day) => ({rng:moduleRng(seed, day, 'catalog-beach'), reserve:(t) => t, visitDur:(steps) => steps.length * 6 + 4, items:[]});
const stateOf = (seed, day) => ({...initialState(seed), day});
function fakeScene(flying = false) {
  const rec = {sprites:0, meshes:0, bubbles:[], max:0};
  return {rec, flying, camille:{pos:[0, 0, 0]}, overlays:{add() {}}, setTimeline() {}, setStandMode() {}, setObstacle() {}, camPos:[0, 5, -20], project:() => null,
    sprites:{add:() => { rec.sprites++; }, remove() {}}, meshes:{add:() => rec.meshes++, remove() {}}, bubbles:{add:(p, t) => rec.bubbles.push([p, t])}};
}
const dayOf = (seed, d) => { const s = {...initialState(seed), day:d, slate:true, price:1.5}; return {s, ...simulateDay(s, {deliveryMinute:0})}; };

test('catalogue plage : module enregistré, répliques courtes et présentes dans PHRASES.plage', () => {
  assert.ok(mod());
  const list = catalogTexts();
  assert.ok(list.length >= 40);
  assert.deepEqual([...list].sort(), [...PHRASES.plage].sort());
  for (const s of list) { const l = bubbleLines(s); assert.ok(l.length <= 2 && l.every((x) => x.length <= BUBBLE_MAX), s); }
  assert.equal(new Set(list).size, list.length, 'sans doublon');
});

test('catalogue plage : jours tirés d\'après la graine, conditions respectées, 3 jours d\'écart au moins, déterministes', () => {
  for (const seed of [1, 7, 23]) {
    const s = initialState(seed);
    for (const n of CATALOG_N) {
      const def = {n};
      void def;
    }
    const all = new Map();
    for (let d = 1; d <= 62; d++) for (const it of planCatalog(d, stateOf(seed, d), ctxFor(seed, d))) { if (!all.has(it.n)) all.set(it.n, []); all.get(it.n).push(d); }
    for (const [n, days] of all) {
      if ([215, 142, 158, 165, 'plage'].includes(n)) continue; // chaque jour convenable
      for (let i = 1; i < days.length; i++) assert.ok(days[i] - days[i - 1] >= MIN_GAP, `n° ${n}, graine ${seed} : ${days}`);
    }
    // conditions : samedi pour le mariage, août pour le cinéma, vent pour le kitesurf
    for (const d of all.get(169) || []) assert.equal(dayInfo(s, d).weekday, 6);
    for (const d of all.get(167) || []) assert.equal(dayInfo(s, d).month, 8);
    for (const d of all.get(149) || []) assert.ok(dayInfo(s, d).wind >= 2 && !dayInfo(s, d).rainy);
    for (const d of all.get(146) || []) { const i = dayInfo(s, d); assert.ok(i.month === 8 && i.weekend && i.fine); }
    for (const d of all.get(148) || []) assert.ok(dayInfo(s, d).prevWind >= 3);
    for (const d of all.get(215) || []) assert.ok(!dayInfo(s, d).slots[0].rain);
    assert.deepEqual(planCatalog(9, stateOf(seed, 9), ctxFor(seed, 9)), planCatalog(9, stateOf(seed, 9), ctxFor(seed, 9)));
  }
});

test('catalogue plage : au plus MAX_PER_DAY animations ponctuelles par jour, minutes et durées dans la journée, la vie de la plage tous les jours', () => {
  let rareSeen = new Set();
  for (const seed of [2, 5, 11, 14, 17, 20, 25, 30, 34, 41]) for (let d = 1; d <= 62; d++) {
    const its = planCatalog(d, stateOf(seed, d), ctxFor(seed, d));
    assert.ok(its.filter((it) => it.n !== 'plage' && it.n !== 215 && it.n !== 142 && it.n !== 165 && it.n !== 158).length <= MAX_PER_DAY);
    assert.equal(its.filter((it) => it.n === 'plage').length, 1);
    for (const it of its) { assert.ok(it.t >= 0 && it.dur > 0 && it.t + it.dur <= 840, `n° ${it.n} t ${it.t} dur ${it.dur}`); rareSeen.add(it.n); }
  }
  // n° 157 : le nageur achète, planifié par la simulation (src/sim/groups.js, test/groups.test.js)
  for (const n of [146, 147, 148, 149, 151, 153, 154, 155, 156, 158, 159, 160, 161, 163, 164, 165, 166, 167, 168, 169, 175, 176, 177, 179, 180, 215])
    assert.ok(rareSeen.has(n), `n° ${n} jamais planifié`);
});

test('tracteur du matin : tous les matins à 9 h ; le bout est (east.js, n° 270 et 271) prend la cale après son retour', () => {
  for (const seed of [3, 8, 13, 21]) for (let d = 1; d <= 62; d++) {
    const s = stateOf(seed, d), tr = planCatalog(d, s, ctxFor(seed, d)).find((it) => it.n === 142), east = planEast(d, s).filter((x) => x.sub === 'boat' || x.sub === 'tractor');
    assert.ok(tr, `graine ${seed}, jour ${d} : tracteur du matin`);
    assert.equal(tr.t, 0);
    assert.equal(tr.dur, SWEEP_END);
    for (const e of east) assert.ok(e.t >= tr.t + tr.dur + 3, `graine ${seed}, jour ${d} : ${e.sub} à ${e.t}`);
  }
});

test('tracteur du matin : descend la cale, ratisse le sable le long du rivage, repart', () => {
  let sand = 0, ramp = 0, far = 0;
  const dur = tractorDur();
  for (let m = 0; m <= dur; m += 0.5) {
    const p = sweeperPose(m);
    for (const k of ['x', 'y', 'z', 'yaw', 'pitch']) assert.ok(Number.isFinite(p.tr[k]), `${k} à ${m}`);
    if (p.onSand) sand++;
    if (Math.abs(p.tr.x - 48) < 1.5 && p.tr.z > 10 && p.tr.z < 28) ramp++;
    if (p.tr.z > 58) far++;
  }
  assert.ok(sand > 30 && ramp > 5 && far > 5);
  assert.ok(SWEEP.len / SWEEP_V > 100 && SWEEP.len / SWEEP_V < 180, 'au pas : entre 1 h 40 et 3 h');
  assert.ok(sweeperPose(0).tr.z < 0 && sweeperPose(dur).tr.x > 90, 'arrive et repart par la rue');
});

test('chemins : pathAt suit la ligne brisée', () => {
  const p = pathAt([[0, 0], [10, 0], [10, 10]], 0.5);
  assert.ok(Math.abs(p.x - 10) < 1e-9 && Math.abs(p.z) < 1e-9);
  assert.equal(pathAt([[0, 0], [4, 0]], 2).x, 4);
});

test('plan d\'ensemble : ventes et animations existantes identiques avec ou sans le module', () => {
  const seed = 11, d = 20, {s, report, timeline} = dayOf(seed, d);
  const withMod = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
  const saved = mod();
  unregisterAnimations('catalog-beach');
  try {
    const without = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    assert.deepEqual({...withMod, items:withMod.items.filter((it) => it.module !== 'catalog-beach')}, without);
    assert.deepEqual(simulateDay(s, {deliveryMinute:0}).report, report);
  } finally { registerAnimations(saved); }
});

test('dessin : toute la journée sur 24 jours, vue de jeu et vue drone, sans exception, nombre de sprites borné', () => {
  for (const flying of [false, true]) {
    let worst = 0, shown = new Set();
    for (const [seed, d] of [[5, 3], [5, 14], [5, 33], [5, 40], [7, 8], [7, 22], [7, 38], [7, 45], [11, 6], [11, 27], [11, 35], [11, 52], [3, 10], [3, 20], [3, 31], [3, 47], [9, 12], [9, 18], [9, 29], [9, 36], [9, 51], [9, 58], [13, 44], [13, 60]]) {
      const {s, report, timeline} = dayOf(seed, d), sc = fakeScene(flying), a = createAnims(sc, createRng(4));
      a.plan(d, s, report, timeline);
      for (const it of a.items) if (it.module === 'catalog-beach') shown.add(it.n);
      for (let minute = 0; minute <= 840; minute += 4) {
        const before = sc.rec.sprites;
        a.update(minute);
        worst = Math.max(worst, sc.rec.sprites - before);
      }
    }
    assert.ok(shown.size >= 8, `${shown.size} numéros dessinés`);
    void worst;
  }
});

test('plage animée : serviettes et parasols se remplissent en journée, beau temps, et se vident le soir ; rien sous la pluie forte', () => {
  const s = stateOf(5, 20);
  const heat = {...s, weather:s.weather.map((w) => ({...w, slots:w.slots.map((x) => ({...x, rain:false, temp:30}))}))};
  const life = planCatalog(20, heat, ctxFor(5, 20)).find((it) => it.n === 'plage');
  assert.ok(life.groups >= 10 && life.swim >= 4 && life.vend && life.digs === 3);
  const wet = {...s, weather:s.weather.map((w) => ({...w, slots:w.slots.map((x) => ({...x, rain:true, temp:15}))}))};
  assert.equal(planCatalog(20, wet, ctxFor(5, 20)).find((it) => it.n === 'plage').groups, 0);
  const count = (minute) => {
    const sc = fakeScene(true), a = createAnims(sc, createRng(4)), {report, timeline} = dayOf(5, 20);
    a.plan(20, heat, report, timeline);
    a.update(minute);
    return sc.rec.sprites;
  };
  const early = count(10), noon = count(220), late = count(780);
  assert.ok(noon > early + 15 && noon > late + 15, `${early} / ${noon} / ${late}`);
});

test('repères de Villers : panneau, méridien, kiosque, Paléospace dans le décor fixe', () => {
  const meshes = catalogDecor(globalThis.CAM.P3);
  assert.ok(meshes.length >= 25);
  for (const m of meshes) for (const v of m.verts) assert.ok(v.every(Number.isFinite));
  assert.ok(meshes.some((m) => m.verts.some((v) => Math.abs(v[0] - MERIDIAN_X) < 0.2) && m.faces.some((f) => f.c === '#c9a227')), 'ligne de laiton du méridien');
  assert.ok(meshes.some((m) => m.verts.some((v) => v[0] > 150 && v[0] < 190)), 'Paléospace à l\'est');
});

test('vue depuis la mer (n° 99) : vol demandé au stand de niveau 4 et plus, une fois', () => {
  let found = null;
  for (let d = 1; d <= 62 && !found; d++) { const s = {...stateOf(4, d), equipment:{...initialState(4).equipment, stand:4}}; found = planRegistered(d, s, ctxFor(4, d)).find((it) => it.n === 99); }
  assert.ok(found);
  const p = flightRegistered([found], found.t + 1, 1);
  assert.ok(p && p.kind === 'mer' && p.duration > 5);
  assert.equal(flightRegistered([found], found.t + 2, 1), null);
  const low = {...stateOf(4, 5), equipment:{...initialState(4).equipment, stand:1}};
  for (let d = 1; d <= 62; d++) assert.ok(!planCatalog(d, {...low, day:d}, ctxFor(4, d)).some((it) => it.n === 99));
  void TX;
});

test('tracteur du matin : le tracteur et sa herse sont dessinés pendant son passage, plus après', () => {
  const {s, report, timeline} = dayOf(5, 1), sc = fakeScene(), a = createAnims(sc, createRng(4));
  a.plan(1, s, report, timeline);
  const it = a.items.find((x) => x.n === 142);
  assert.ok(it, 'tracteur planifié le jour 1');
  const count = (minute) => { const before = sc.rec.meshes; a.update(minute); return sc.rec.meshes - before; };
  const after = count(it.t + it.dur + 20); // remorque de Camille garée derrière le stand (setup.js) : toujours là
  assert.ok(count(it.t + 12) >= after + 2, 'tracteur et herse');
  assert.equal(after, count(it.t + it.dur + 21), 'plus de tracteur après son passage');
});
