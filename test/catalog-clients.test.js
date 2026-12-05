import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { DEFS, TX, fires, condOf, planCatalog, visitDur, visitPoints, catalogTexts, BUB, MAX_VISITS } from '../src/render/catalog-clients.js';
import * as CA from '../src/render/catalog-clients-art.js';
import { registered, moduleRng, soundRegistered, registerAnimations, unregisterAnimations, moduleOf } from '../src/render/registry.js';
import { planDay, createAnims, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { playSummer } from '../src/sim/strategies.js';
import { buildClients } from '../src/render/scene.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

function fakeScene() {
  const rec = {sprites:[], bubbles:[], sounds:[]};
  return {rec, camille:{pos:[0, 0, 0]}, overlays:{add() {}}, setTimeline() {}, setStandMode() {}, setObstacle() {}, camPos:[0, 5, -20], project:() => null,
    sprites:{add:(s) => rec.sprites.push(s), remove() {}}, meshes:{add() {}, remove() {}}, bubbles:{add:(p, t) => rec.bubbles.push([p, t])}};
}
const dayOf = (seed, d, eq = {}, extra = {}) => {
  const s = {...initialState(seed), day:d, slate:true, price:1.5, ...extra};
  s.equipment = {...s.equipment, ...eq};
  return {s, ...simulateDay(s, {deliveryMinute:0})};
};
const plans = (seed, d, eq, extra) => {
  const {s, report, timeline} = dayOf(seed, d, eq, extra);
  return {s, report, timeline, plan:planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()})};
};

test('module enregistré, une entrée par numéro, répliques courtes', () => {
  assert.ok(registered().some((m) => m.id === 'catalog-clients'));
  assert.equal(new Set(DEFS.map((d) => d.n)).size, DEFS.length);
  for (const s of catalogTexts()) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2, s);
    for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, `${l.length} : ${s}`);
  }
  for (const d of DEFS.filter((x) => x.steps)) assert.ok(d.steps.every((st) => st[0] === 'v' || st[0] === 'c' || (Number.isInteger(st[0]) && st[0] < d.people.length)), d.id);
});

test('fréquence : une animation ne revient pas avant 3 jours (période de 4 jours au moins), déterministe', () => {
  for (const def of DEFS) {
    if (def.n === 121) continue; // lié à la visite de Papi
    assert.ok(def.period >= 4, `${def.id} : ${def.period}`);
    for (const seed of [1, 7, 42]) {
      const days = []; for (let d = 1; d <= 62; d++) if (fires(seed, def, d)) days.push(d);
      for (let i = 1; i < days.length; i++) assert.ok(days[i] - days[i - 1] >= 4, `${def.id} graine ${seed}`);
      assert.ok(days.length >= 62 / def.period - 1, `${def.id} : ${days.length}`);
    }
  }
});

test('conditions : chaque animation respecte son « Quand » du catalogue', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 14; seed++) for (let d = 2; d <= 62; d += 1) {
    const eq = {stand:seed % 6, tpe:seed % 2 === 0, caisse:true};
    const {s, plan} = plans(seed, d, eq, {reputation:seed % 3 ? 80 : 40, price:seed % 4 === 0 ? 2.6 : 1.5,
      ads:seed % 5 === 0 ? [{type:'affiches', day:d, eff:1}, {type:'avion', day:d, eff:1}] : [], stock:{...initialState(seed).stock, luxe:seed % 2 ? 50 : 0}});
    const c = condOf(d, s);
    const mine = plan.items.filter((it) => it.module === 'catalog-clients');
    assert.ok(mine.filter((it) => it.people).length <= MAX_VISITS + 1, 'pas de foule de visiteurs');
    for (const it of mine) {
      seen.add(it.def);
      const def = DEFS.find((x) => x.id === it.def);
      assert.ok(def.when(c), `${it.def} jour ${d} graine ${seed}`);
      assert.ok(it.t >= 0 && it.t + it.dur <= 760, `${it.def} : ${it.t} + ${it.dur}`);
      assert.ok(fires(s.seed, def, d));
    }
    if (mine.some((it) => it.def === 'photo')) assert.ok(c.stand >= 3);
    if (mine.some((it) => it.def === 'refuse')) assert.ok(c.tpe);
    if (mine.some((it) => it.def === 'billet')) assert.ok(!c.tpe);
    if (mine.some((it) => it.def === 'allemand')) assert.equal(c.month, 8);
    if (mine.some((it) => it.def === 'klaxon')) assert.equal(c.stand, 5);
  }
  assert.ok(seen.size >= 22, `${seen.size} animations vues : ${[...seen].join(' ')}`);
});

test('n° 141 (client célèbre) : seulement dans events-town ; n° 140 (« la même chose que lui ») quelques fois par été', () => {
  assert.ok(!DEFS.some((d) => d.n === 141));
  const per = [];
  for (let seed = 1; seed <= 6; seed++) {
    const ctx = {rand:createRng(seed), last:new Map()};
    let prev = null, k = 0;
    playSummer(seed, 'expert', (s, opts, result) => {
      const items = planDay(s.day, s, prev, result.timeline, ctx).items;
      prev = result.report;
      for (const it of items.filter((x) => x.module === 'catalog-clients' && x.n === 140)) {
        k++;
        const c = buildClients(result.timeline).find((x) => x.id === it.clientId);
        assert.ok(c && c.outcome === 'buy' && Math.abs(c.arrive - it.t) < 1e-9, `graine ${seed}, jour ${s.day}`);
      }
    });
    per.push(k);
  }
  const mean = per.reduce((a, b) => a + b, 0) / per.length;
  assert.ok(mean >= 1.5 && mean <= 8, `${per}`);
});

test('visites : pas de place réservée pour une visite écartée (pluie, fermeture)', () => {
  const ctx = (rain) => {
    const taken = [];
    return {taken, ctx:{rng:createRng(9), clients:[], items:[], rainAt:() => rain, peek:(t) => t, reserve:(t, dur) => { taken.push([t, dur]); return t; }}};
  };
  for (let d = 1; d <= 62; d++) {
    const s = {...initialState(3), day:d, slate:true, price:1.5};
    const wet = ctx(true), dry = ctx(false);
    assert.equal(planCatalog(d, s, wet.ctx).filter((it) => it.people).length, 0);
    assert.deepEqual(wet.taken, [], `jour ${d}`);
    const got = planCatalog(d, s, dry.ctx).filter((it) => it.people);
    assert.deepEqual(dry.taken.map(([t]) => t), got.map((it) => it.t));
  }
});

test('ventes inchangées et plan déterministe : le module n\'ajoute que ses items', () => {
  const mod = moduleOf('catalog-clients');
  for (const seed of [3, 11]) for (const d of [5, 20, 47]) {
    const {s, report, timeline, plan} = plans(seed, d, {stand:4, tpe:true});
    assert.deepEqual(simulateDay(s, {deliveryMinute:0}).report, report);
    const again = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    assert.deepEqual(again.items.map((it) => [it.n, it.t]), plan.items.map((it) => [it.n, it.t]));
    // sans le module : les autres animations gardent leur minute (sauf la visite des fleurs, qui peut glisser pour laisser la place au stand)
    unregisterAnimations('catalog-clients');
    let ref;
    // sans tour en skate (rides : []) : un tour évite les visites de groupe du module (src/sim/groups.js) et décale les autres visiteurs
    try { ref = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map(), rides:[]}).items; } finally { registerAnimations(mod); }
    const mine = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map(), rides:[]}).items;
    const key = (list) => list.filter((it) => it.module !== 'catalog-clients' && it.n !== 274).map((it) => [it.n, it.t]);
    assert.deepEqual(key(mine), key(ref));
  }
  assert.notEqual(moduleRng(3, 5, 'catalog-clients')(), moduleRng(3, 6, 'catalog-clients')());
});

test('visite : durée, marche d\'arrivée, attente, dialogue, départ ; hold ajoute l\'attente', () => {
  const pos = {SPOT:[0.55, 3.15], LANE:5.8, LEFT:-12};
  const it = {people:['adult', 'adult', 'adult'], steps:[{who:'v', text:'a'}, {who:'c', text:'b'}], t:0};
  it.dur = visitDur(3, it.steps);
  assert.equal(it.dur, 24 + 2 * 0.6 * 2 + 2 * BUB);
  const a = visitPoints(it, 5, pos), mid = visitPoints(it, 12 + 1.2 + 3, pos), end = visitPoints(it, it.dur - 0.1, pos);
  assert.ok(a.pts[0].walk && a.idx === -1);
  assert.equal(mid.idx, 0);
  assert.deepEqual([mid.pts[0].x, mid.pts[0].z], pos.SPOT);
  assert.ok(end.pts.every((p) => p.hidden || p.x < -5));
  const held = {...it, hold:10, dur:it.dur + 10};
  assert.equal(visitPoints(held, 12 + 1.2 + 3, pos).idx, -1);
  assert.equal(visitPoints(held, 12 + 1.2 + 13, pos).idx, 0);
});

test('dessin dans la scène : chaque animation planifiée se dessine sans erreur, avec bulles', () => {
  const kinds = new Set();
  const g = new Proxy(function () {}, {get:(t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'font' || k === 'fillStyle' ? '' : g), set:() => true, apply:() => g});
  for (let seed = 1; seed <= 10; seed++) for (let d = 2; d <= 62; d += 3) {
    const eq = {stand:5, tpe:true, press:'colonne'};
    const {s, report, timeline} = dayOf(seed, d, eq, {reputation:80, price:2.6, stock:{...initialState(seed).stock, luxe:50, sugarKg:0.5},
      ads:[{type:'tracts100', day:d, eff:1}, {type:'avion', day:d, eff:1}]});
    const sc = fakeScene(), a = createAnims(sc, createRng(4));
    a.onSound = (k) => sc.rec.sounds.push(k);
    a.plan(d, s, report, timeline);
    for (const it of a.items.filter((x) => x.module === 'catalog-clients')) {
      kinds.add(it.def);
      const b0 = sc.rec.bubbles.length;
      for (let m = it.t; m < it.t + it.dur; m += 0.5) { a.update(m); for (const spr of sc.rec.sprites) if (spr.draw) spr.draw(g); sc.rec.sprites.length = 0; }
      assert.ok(sc.rec.bubbles.length > b0, `${it.def} : bulles`);
    }
  }
  assert.ok(kinds.size >= 25, `${kinds.size} : ${[...kinds].join(' ')}`);
});

test('dessins : accessoires', () => {
  for (const f of ['bike', 'tray', 'bowl', 'paper', 'napkin', 'phoneUp', 'strawGlass', 'spill', 'fallingGlass', 'sacks', 'bell', 'tablecloth', 'juiceDrops', 'sugarPot', 'asideGlass', 'rollingCoin', 'smallCoins', 'plane']) {
    const s = CA[f]([0, 0, 0], f === 'smallCoins' ? 7 : undefined);
    assert.ok(s.pos && s.draw && s.h > 0, f);
  }
});

test('bruitage : la cloche est un son du module', () => {
  assert.equal(typeof soundRegistered('cloche'), 'function');
  const tones = []; soundRegistered('cloche')({ctx:{currentTime:0}, tone:(...a) => tones.push(a)});
  assert.ok(tones.length >= 4);
  assert.ok(TX.cloche.length >= 2 && BUB > 0 && typeof planCatalog === 'function');
});

test('file d\'attente : clients en attente les uns derrière les autres, ordre d\'arrivée, avance d\'une place par service, visible au pic', async () => {
  const { buildClients, clientPos, queueSlot } = await import('../src/render/scene.js');
  let peakLen = 0;
  for (const seed of [2, 5, 9]) for (const d of [20, 30, 46]) {
    const {timeline} = dayOf(seed, d, {stand:3});
    const cs = buildClients(timeline);
    for (let m = 0; m < 720; m += 1) {
      const q = cs.filter((c) => c.arrive <= m && c.end > m).map((c) => ({c, p:clientPos(cs, c, m)})).filter((o) => o.p.state === 'queue');
      peakLen = Math.max(peakLen, q.length);
      q.sort((a, b) => a.c.arrive - b.c.arrive || a.c.id - b.c.id);
      for (let i = 1; i < q.length; i++) assert.ok(q[i].p.x >= q[i - 1].p.x + 0.4, `graine ${seed} jour ${d} minute ${m} : places distinctes et ordonnées`);
    }
    // à chaque achat, celui qui suit avance vers la place libérée
    const first = cs.find((c) => c.outcome === 'buy' && cs.some((o) => o !== c && o.arrive < c.end && o.end > c.end));
    if (first) {
      const next = cs.find((o) => o !== first && o.arrive < first.end && o.end > first.end);
      assert.ok(clientPos(cs, next, first.end + 3).x <= clientPos(cs, next, first.end - 0.1).x);
    }
  }
  assert.ok(peakLen >= 3, `file visible au pic : ${peakLen}`);
  assert.deepEqual(queueSlot(1).map((v, i) => v - queueSlot(0)[i]), [1.1, 0]);
});
