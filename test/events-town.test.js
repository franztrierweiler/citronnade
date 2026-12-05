import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { planTown, townPose, townTexts, townKindsOn, mascotDay, drawTown, townFlight, TOWN_N } from '../src/render/events-town.js';
import { planDay, createAnims, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { registered } from '../src/render/registry.js';
import { eventsOn, summerEvents } from '../src/sim/events.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

const CTX = {VISIT:12, BUB:6, CLOSE:720, FOLD:6, reserve:(t) => t, items:[], rainAt:() => false, visitDur:(steps) => 24 + steps.length * 6};
const dayOfEvent = (seed, id) => summerEvents(seed).find((e) => e.id === id).day;
const stateOn = (seed, d) => ({...initialState(seed), day:d, slate:true, price:1.5});
// chronologie du jour : visiteurs qui commandent (Dickey, bénévoles, client célèbre et curieux, maire : src/sim/groups.js)
const timelineOf = (seed, d) => simulateDay(stateOn(seed, d), {deliveryMinute:0}).timeline;
const plan = (seed, d, ctx = {}) => planTown(d, stateOn(seed, d), {...CTX, rng:createRng(d), timeline:timelineOf(seed, d), ...ctx});
function fakeScene() {
  const rec = {sprites:[], meshes:0, bubbles:[], sounds:[], overlays:0};
  return {rec, camille:{pos:[0, 0, 0]}, overlays:{add() {}}, setTimeline() {}, setStandMode() {}, setObstacle() {}, camPos:[0, 5, -20], project:() => [10, 10],
    sprites:{add:(s) => rec.sprites.push(s), remove() {}}, meshes:{add:() => rec.meshes++, remove() {}}, bubbles:{add:(p, t) => rec.bubbles.push([p, t])}};
}

test('événements de la ville : module enregistré', () => {
  assert.ok(registered().some((m) => m.id === 'events-town'));
});

test('événements de la ville : un item par événement de son jour, rien les autres jours', () => {
  const want = {glacier:['glacier'], rappeur:['rappeur'], voitures:['rallye'], tournage:['tournage'], braderie:['braderie'], concert:['concert'],
    cirque:['cirque'], '15aout':['procession'], nettoyage:['nettoyage', 'benevoles'], oncle:['oncle'], celebre:['celebre', 'fans'], maire:['maire'],
    reportage:['reportage'], journaliste:['magazine', 'adieu']};
  for (const seed of [3, 8, 21]) {
    for (let d = 1; d <= 62; d++) {
      const kinds = plan(seed, d).map((it) => it.kind), ids = eventsOn(seed, d).map((e) => e.id);
      for (const [id, ks] of Object.entries(want)) if (ids.includes(id)) for (const k of ks) assert.ok(kinds.includes(k), `graine ${seed}, jour ${d} : ${k}`);
      if (ids.includes('dickey')) assert.ok(kinds.includes('trampolines'));
      assert.equal(kinds.includes('dickey'), d === mascotDay(seed), `mascotte un seul matin (jour ${d})`);
      if (eventsOn(seed, d - 1).some((e) => e.id === 'reportage')) assert.ok(kinds.includes('journal'), 'le lendemain du reportage');
      assert.deepEqual([...new Set(kinds)].sort(), townKindsOn(seed, d).sort());
      for (const it of plan(seed, d)) {
        assert.ok(it.t >= 0 && it.dur > 0 && it.t + it.dur <= 840, `${it.kind} ${it.t} + ${it.dur}`);
        assert.equal(it.n, TOWN_N[it.kind]);
      }
    }
  }
});

test('événements de la ville : mascotte un matin pendant les trampolines, visiteurs au stand avec répliques', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const e = summerEvents(seed).find((x) => x.id === 'dickey'), md = mascotDay(seed);
    assert.ok(md >= e.day && md < e.day + e.span);
    const it = plan(seed, md).find((x) => x.kind === 'dickey');
    assert.ok(it.t < 240, 'le matin');
    assert.ok(it.steps.some((s) => s.who === 'c') && it.steps.some((s) => /Dickey/.test(s.text)));
  }
  for (const kind of ['oncle', 'maire', 'reportage', 'celebre', 'benevoles', 'magazine']) {
    const id = {oncle:'oncle', maire:'maire', reportage:'reportage', celebre:'celebre', benevoles:'nettoyage', magazine:'journaliste'}[kind];
    const it = plan(5, dayOfEvent(5, id)).find((x) => x.kind === kind);
    assert.ok(Array.isArray(it.steps) && it.steps.length >= 3, kind);
    assert.equal(it.dur, CTX.visitDur(it.steps), kind);
    assert.ok(it.t >= 30 && it.t + it.dur <= 720, kind);
  }
});

test('événements de la ville : visiteurs placés par reserve et hors de la partie d\'un jour gris', () => {
  const d = dayOfEvent(5, 'oncle'), asked = [];
  const its = plan(5, d, {reserve:(t, dur) => { asked.push([t, dur]); return t + 7; }});
  const m = its.find((x) => x.kind === 'oncle');
  assert.ok(asked.some(([t, dur]) => t + 7 === m.t && dur === m.dur));
  // livraison express ce jour-là : le visiteur ne tombe pas pendant la présence du camion
  const free = plan(5, d).find((x) => x.kind === 'oncle');
  const truck = {n:72, t:free.t - 5, dur:40};
  const moved = plan(5, d, {items:[truck]}).find((x) => x.kind === 'oncle');
  assert.ok(moved.t >= truck.t + truck.dur || moved.t + moved.dur <= truck.t, `${moved.t}`);
});

test('événements de la ville : répliques de 2 lignes de 42 caractères au plus', () => {
  const all = townTexts();
  assert.ok(all.length > 30);
  for (const s of all) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2, s);
    for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, s);
  }
});

test('événements de la ville : poses (acteurs dans la scène, bulles, sons) pendant tout l\'item', () => {
  const seed = 8;
  const seen = new Set(), sounds = new Set();
  for (let d = 1; d <= 62; d++) for (const it of plan(seed, d)) {
    let actors = 0, says = 0;
    for (let m = 0; m < it.dur; m += 0.5) {
      const f = townPose(it, m);
      for (const a of f.actors) { assert.ok([a.x, a.y, a.z].every(Number.isFinite), `${it.kind} ${m}`); actors++; }
      for (const p of f.props) assert.ok(p.pos.every(Number.isFinite), `${it.kind} ${p.kind}`);
      says += f.says.length;
      for (const s of f.says) assert.ok(s.who === 'c' || f.actors.some((a) => a.id === s.who), `${it.kind} : bulle de ${s.who} sans acteur`);
      if (f.sound) sounds.add(f.sound);
    }
    assert.ok(actors > 0 || it.kind === 'adieu', it.kind); // n° 201 : Camille seul (cam)
    if (it.kind !== 'trampolines') assert.ok(says > 0, `${it.kind} sans réplique`);
    seen.add(it.kind);
  }
  assert.ok(seen.size >= 16, [...seen].join(' '));
  for (const s of ['horn', 'cheer', 'town-beat', 'town-shutter', 'town-circus']) assert.ok(sounds.has(s), s);
});

test('événements de la ville : visiteur au stand, il attend Camille pendant un tour en skate (hold)', () => {
  const it = plan(5, dayOfEvent(5, 'oncle')).find((x) => x.kind === 'oncle');
  const at = (x, m) => townPose(x, m).actors.find((a) => a.id === 'v');
  const talk = it.visit + 1;
  assert.ok(Math.hypot(at(it, talk).x - 0.55, at(it, talk).z - 3.15) < 0.01, 'au bout de la table');
  assert.ok(townPose(it, talk).says.length === 1);
  const held = {...it, hold:10, dur:it.dur + 10};
  assert.equal(townPose(held, talk).says.length, 0, 'il attend sans parler');
  assert.ok(townPose(held, talk + 10).says.length === 1);
  assert.ok(at(it, 0.2).x < -10 && at(it, it.dur - 0.2).x < -10, 'arrive et repart par l\'allée');
});

test('événements de la ville : dernier soir, Camille regarde la mer à côté du stand plié', () => {
  const it = plan(5, 62).find((x) => x.kind === 'adieu');
  assert.equal(it.t, 720);
  const f = townPose(it, it.dur - 1);
  assert.ok(f.cam && f.cam.mode === 'sea' && f.cam.z > 9);
  assert.equal(townPose(it, 1).cam, null, 'pas avant que le stand soit plié');
});

test('événements de la ville : planDay les ajoute sans changer les ventes ni les autres animations', () => {
  for (const id of ['voitures', 'maire', 'concert']) {
    const seed = 11, d = dayOfEvent(seed, id), s = stateOn(seed, d);
    const {report, timeline} = simulateDay(s, {deliveryMinute:0});
    const a = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    const b = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    assert.deepEqual(a, b, 'déterministe');
    assert.ok(a.items.some((it) => it.module === 'events-town'));
    const others = a.items.filter((it) => it.module !== 'events-town' && !it.steps).map((it) => [it.n, it.t]);
    assert.ok(others.length > 0);
    assert.deepEqual(simulateDay(s, {deliveryMinute:0}).report, report);
  }
});

test('événements de la ville : dessin dans une scène factice, sans erreur', () => {
  const seed = 8;
  for (const id of ['glacier', 'rappeur', 'voitures', 'dickey', 'tournage', 'braderie', 'concert', 'cirque', '15aout', 'nettoyage', 'oncle', 'celebre', 'maire',
    'reportage', 'journaliste']) {
    const d = id === 'dickey' ? mascotDay(seed) : dayOfEvent(seed, id), s = stateOn(seed, d);
    const {report, timeline} = simulateDay(s, {deliveryMinute:0});
    const sc = fakeScene(), a = createAnims(sc, createRng(4));
    a.onSound = (k) => sc.rec.sounds.push(k);
    a.plan(d, s, report, timeline);
    const mine = a.items.filter((it) => it.module === 'events-town');
    assert.ok(mine.length, id);
    for (const it of mine) for (let m = 0; m < it.dur; m += 3) { sc.rec.sprites.length = 0; a.update(it.t + m); }
    const g = new Proxy({}, {get:(o, k) => (k === 'canvas' ? {width:960, height:540} : typeof k === 'string' && /^[a-z]/.test(k) ? () => ({addColorStop() {}}) : undefined), set:() => true});
    for (const it of mine) {
      const api = {art:{personSprite:(look) => ({pos:[0, 0, 0], h:1.8, o:{...look}, draw() {}})}, actor:(k, make) => make(), sprite:(sp) => sp.draw?.(g), mesh() {},
        bubble() {}, overlay:(f) => f(g, () => [1, 1]), camHead:() => [0, 1, 0], day:() => d, sound() {}, once:() => true, scene:{camille:{pos:[0, 0, 0]}, flying:false}};
      for (let m = 0; m < it.dur; m += 2) drawTown(it, m, api);
    }
  }
});

test('événements de la ville : vols du drone (plan rapproché sur un visiteur, trampolines du premier jour, défilé, procession)', () => {
  const seed = 5, oncle = plan(seed, dayOfEvent(seed, 'oncle')).find((x) => x.kind === 'oncle');
  assert.equal(townFlight(oncle, 1), null);
  const p = townFlight(oncle, oncle.visit - 1);
  assert.ok(p && p.kind === 'cadre' && p.duration > 10 && p.bubbles, 'bulles lisibles pendant le plan rapproché');
  const e = summerEvents(seed).find((x) => x.id === 'dickey');
  const tr = (d) => plan(seed, d).find((x) => x.kind === 'trampolines');
  assert.ok(townFlight(tr(e.day), 95));
  assert.equal(townFlight(tr(e.day + 1), 95), null, 'une seule fois');
  assert.ok(townFlight(plan(seed, dayOfEvent(seed, 'voitures')).find((x) => x.kind === 'rallye'), 10));
  assert.ok(townFlight(plan(seed, 46).find((x) => x.kind === 'procession'), 22));
  for (let d = 1; d <= 62; d++) for (const it of plan(seed, d)) assert.ok(it.steps === undefined || it.t + it.dur <= 450 || it.kind === 'journal', `${it.kind} avant la soirée`);
});
