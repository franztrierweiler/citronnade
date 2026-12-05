import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { registerAnimations, unregisterAnimations, registered, planRegistered, drawRegistered, flightRegistered, decorRegistered,
  soundRegistered, moduleRng } from '../src/render/registry.js';
import { registerDayEffect, unregisterDayEffect } from '../src/sim/effects.js';
import { planDay, createAnims } from '../src/render/anims.js';
import { planBikers, bikerDays, bikerPose, drawBikers } from '../src/render/bikers.js';
import { frameFlight } from '../src/render/drone-view.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

// moteurs chargés comme dans index.html (scripts classiques) : createAnims dessine dans une scène factice
const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

function fakeScene() {
  const rec = {sprites:[], meshes:0, bubbles:[], sounds:[]};
  return {rec, camille:{pos:[0, 0, 0]}, overlays:{add() {}}, setTimeline() {}, setStandMode() {}, setObstacle() {}, camPos:[0, 5, -20], project:() => null,
    sprites:{add:(s) => rec.sprites.push(s), remove() {}}, meshes:{add:() => rec.meshes++, remove() {}}, bubbles:{add:(p, t) => rec.bubbles.push([p, t])}};
}
const dayOf = (seed, d) => {
  const s = {...initialState(seed), day:d, slate:true, price:1.5};
  return {s, ...simulateDay(s, {deliveryMinute:0})};
};

test('registre : enregistrement, ordre par order puis id (l\'ordre des imports ne compte pas), erreurs', () => {
  assert.ok(registered().some((m) => m.id === 'bikers'), 'motards migrés');
  registerAnimations({id:'zz-test', plan:() => []});
  registerAnimations({id:'aa-test', plan:() => []});
  registerAnimations({id:'tard-test', order:99, plan:() => []});
  try {
    const ids = registered().map((m) => m.id);
    assert.ok(ids.indexOf('bikers') < ids.indexOf('aa-test') && ids.indexOf('aa-test') < ids.indexOf('zz-test'), 'motards (order -10) d\'abord');
    assert.equal(ids[ids.length - 1], 'tard-test');
    assert.throws(() => registerAnimations({plan:() => []}));
    assert.throws(() => registerAnimations({id:'x'}));
  } finally { ['zz-test', 'aa-test', 'tard-test'].forEach(unregisterAnimations); }
  assert.ok(!registered().some((m) => m.id.endsWith('-test')));
});

test('registre : plan agrégé de tous les modules, trié par minute, item.module ajouté, item incomplet refusé', () => {
  registerAnimations({id:'a-test', plan:() => [{n:9001, t:300, dur:10}, {n:9001, t:50, dur:5}]});
  registerAnimations({id:'b-test', plan:(day) => (day === 7 ? {n:9002, t:120, dur:8} : null)});
  try {
    const s = initialState(3), its = planRegistered(7, {...s, day:7}).filter((it) => it.n > 9000);
    assert.deepEqual(its.map((it) => [it.t, it.module]), [[50, 'a-test'], [120, 'b-test'], [300, 'a-test']]);
    assert.equal(planRegistered(8, {...s, day:8}).filter((it) => it.n === 9002).length, 0);
    registerAnimations({id:'c-test', plan:() => [{n:1, t:5}]});
    assert.throws(() => planRegistered(7, {...s, day:7}), /c-test/);
  } finally { ['a-test', 'b-test', 'c-test'].forEach(unregisterAnimations); }
});

test('registre : générateur propre à chaque module, le plan existant et les ventes ne bougent pas quand on en ajoute un', () => {
  const seed = 11, d = bikerDays(seed, initialState(seed).weather)[0], {s, report, timeline} = dayOf(seed, d);
  const before = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
  const seen = [];
  registerAnimations({id:'bruyant-test', plan(day, state, ctx) {
    seen.push(ctx.rng());
    for (let i = 0; i < 500; i++) ctx.rng(); // tirages nombreux : sans effet sur les autres
    return [{n:9100, kind:'test', t:200 + Math.floor(ctx.rng() * 100), dur:20}];
  }});
  try {
    const after = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    const mine = after.items.filter((it) => it.module === 'bruyant-test');
    assert.equal(mine.length, 1);
    assert.deepEqual({...after, items:after.items.filter((it) => it.module !== 'bruyant-test')}, before);
    assert.deepEqual(simulateDay(s, {deliveryMinute:0}).report, report);
    planDay(d, s, report, timeline, {rand:createRng(99), last:new Map()});
    assert.equal(seen[0], seen[1], 'générateur tiré de la graine, du jour et de l\'id, pas du tirage des animations');
    assert.notEqual(moduleRng(seed, d, 'bruyant-test')(), moduleRng(seed, d + 1, 'bruyant-test')());
    assert.notEqual(moduleRng(seed, d, 'bruyant-test')(), moduleRng(seed, d, 'autre')());
  } finally { unregisterAnimations('bruyant-test'); }
});

test('registre : dessin appelé seulement pendant la fenêtre de l\'item, avec m depuis son début ; idle à chaque image', () => {
  const calls = [], idles = [];
  registerAnimations({id:'fenetre-test', plan:() => [{n:9200, kind:'test', t:100, dur:30}],
    draw(it, m, api) { calls.push(m); api.sprite({pos:[1, 0, 1]}); api.bubble([1, 2, 1], 'Coucou', 'test'); if (api.once(it, 'go')) api.sound('pouet'); },
    idle(items, minute) { idles.push([minute, items.length]); }, sounds:{pouet() {}}});
  try {
    const {s, report, timeline} = dayOf(4, 20), sc = fakeScene(), a = createAnims(sc, createRng(4));
    a.onSound = (k) => sc.rec.sounds.push(k);
    a.plan(20, s, report, timeline);
    for (let minute = 90; minute <= 140; minute += 0.5) a.update(minute);
    assert.ok(calls.length > 0);
    assert.ok(calls.every((m) => m >= 0 && m < 30), String(calls));
    assert.equal(calls[0], 0); assert.equal(calls[calls.length - 1], 29.5);
    assert.equal(idles.length, 101); assert.ok(idles.every(([, n]) => n === 1));
    assert.deepEqual(sc.rec.sounds.filter((k) => k === 'pouet'), ['pouet'], 'une seule fois par item');
    assert.equal(typeof soundRegistered('pouet'), 'function');
    assert.equal(drawRegistered({module:'fenetre-test', t:0, dur:10}, 10, {}), false);
    assert.equal(drawRegistered({n:1, t:0, dur:10}, 2, {}), false, 'pas un item de module');
  } finally { unregisterAnimations('fenetre-test'); }
});

test('registre : vol du drone demandé une fois par item, pendant sa fenêtre ; décor fixe des modules', () => {
  const box = {verts:[[0, 0, 0], [1, 0, 0], [1, 1, 0]], faces:[{i:[0, 1, 2], c:'#fff'}]};
  registerAnimations({id:'vol-test', plan:() => [], flight:(it, m) => (m >= 5 ? frameFlight([40, 0, 30]) : null), decor:() => [box]});
  try {
    const it = {n:9300, t:100, dur:60, module:'vol-test'};
    assert.equal(flightRegistered([it], 102, 1), null);
    const p = flightRegistered([it], 110, 1);
    assert.ok(p && p.duration > 5 && p.kind === 'cadre');
    assert.deepEqual(p.at(p.duration).pos, p.at(0).pos, 'retour à la caméra de jeu');
    assert.equal(flightRegistered([it], 120, 1), null, 'une seule fois');
    assert.equal(flightRegistered([{...it}], 200, 1), null, 'hors de la fenêtre');
    assert.ok(decorRegistered(globalThis.T).includes(box));
  } finally { unregisterAnimations('vol-test'); }
});

test('effets sur la vente : sans effet actif, journée identique ; actif, clients en plus et rapport complété', () => {
  const {s, report, timeline} = dayOf(6, 15);
  registerDayEffect({id:'plage-test', active:(st, o) => !!o.plage, visits:(st, o, rng) => [{t:200 + Math.floor(rng() * 10), qty:2, who:'plage'}],
    after:(st, o, out) => ({...out, report:{...out.report, plage:{n:1}}})});
  try {
    const off = simulateDay(s, {deliveryMinute:0});
    assert.deepEqual(off.report, report); assert.equal(off.timeline.length, timeline.length);
    const on = simulateDay(s, {deliveryMinute:0, plage:true});
    assert.deepEqual(on.report.plage, {n:1});
    assert.ok(on.timeline.some((e) => e.type === 'arrive' && e.who === 'plage'));
    assert.deepEqual(simulateDay(s, {deliveryMinute:0, plage:true}), on, 'déterministe');
  } finally { unregisterDayEffect('plage-test'); }
});

test('motards migrés : même item que planBikers (place au stand comprise), même dessin et même bruit de moteurs', () => {
  for (const seed of [5, 11, 23]) {
    const d = bikerDays(seed, initialState(seed).weather)[0], {s, report, timeline} = dayOf(seed, d);
    const p = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    const bk = p.items.filter((it) => it.n === 268);
    assert.equal(bk.length, 1);
    const ref = planBikers(d, s, timeline); // acheteur : visite de groupe de la simulation (src/sim/groups.js)
    assert.deepEqual({...bk[0], t:ref.t, module:undefined, hold:undefined}, {...ref, module:undefined, hold:undefined});
    assert.equal(bk[0].module, 'bikers');
    const sc = fakeScene(), a = createAnims(sc, createRng(4));
    a.onSound = (k) => sc.rec.sounds.push(k);
    a.plan(d, s, report, timeline);
    const it = a.items.find((x) => x.n === 268), mid = it.t + it.dur / 2, pose = bikerPose(it, mid - it.t);
    a.update(mid);
    assert.ok(sc.rec.sprites.length >= pose.motos.length + pose.riders.length);
    for (let m = it.t; m < it.t + it.dur; m += 0.25) a.update(m);
    assert.deepEqual(sc.rec.sounds, ['motos', 'motos'], 'arrivée et départ');
    // drawBikers seul, avec une api minimale : une moto par moto garée, un sprite par motard à pied
    let n = 0;
    drawBikers(it, mid - it.t, {art:{moto:() => ({}), personSprite:() => ({o:{}, h:1})}, day:() => d, sprite:() => { n++; },
      actor:(k, make) => make(), bubble() {}, camHead:() => [0, 1, 0], once:() => false, sound() {}});
    assert.equal(n, pose.motos.length + pose.riders.length);
  }
});
