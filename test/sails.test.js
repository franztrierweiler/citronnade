import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sailInfo, sailFleet, sailingAt, boatPose, planSails, dryIntervals, fleetScale, sailsFlight, beachedMeshes, boatSprite,
  KINDS, LAST, LAUNCH_X, CRUISE_GAP, SAILS_N, SAILS_FLY_N, BEACHED } from '../src/render/sails.js';
import { registered, moduleRng } from '../src/render/registry.js';
import { itemPriority, PRIO } from '../src/render/density.js';
import { initialState } from '../src/sim/game.js';
import { createRng } from '../src/sim/rng.js';
import '../src/render/modules.js';

const fine = {wind:2, rain:[false, false, false], grey:false, weekend:false, month:7};
const fleetOf = (info, seed = 1) => sailFleet(info, createRng(seed));

test('voiles : module enregistré (plan, idle, décor, vol), ambiance pour density.js', () => {
  const mod = registered().find((m) => m.id === 'sails');
  assert.ok(mod && mod.idle && mod.decor && mod.flight);
  assert.equal(itemPriority({n:SAILS_N, module:'sails'}), PRIO.ambient);
});

test('voiles : par beau temps et vent modéré, une flotte des quatre types', () => {
  const f = fleetOf(fine);
  assert.ok(f.length >= 12, `${f.length} bateaux`);
  for (const k of Object.keys(KINDS)) assert.ok(f.some((b) => b.kind === k), k);
  for (const b of f) assert.ok(b.to <= LAST && b.to - b.from >= 60 && b.from >= 0);
});

test('voiles : aucune par vent fort ni sous la pluie toute la journée ; moins par jour gris ou vent faible', () => {
  assert.equal(fleetOf({...fine, wind:4}).length, 0);
  assert.equal(fleetOf({...fine, rain:[true, true, true]}).length, 0);
  assert.ok(fleetScale({...fine, grey:true}) < fleetScale(fine) / 2);
  assert.ok(fleetOf({...fine, wind:1}).length < fleetOf(fine).length);
  assert.ok(fleetOf({...fine, wind:1}).filter((b) => b.kind === 'windsurf').length <= 1);
});

test('voiles : chaque bateau rentre avant une averse', () => {
  assert.deepEqual(dryIntervals([false, true, false]), [[0, 240], [480, 720]]);
  assert.deepEqual(dryIntervals([false, false, true]), [[0, 480]]);
  for (let seed = 1; seed <= 30; seed++) for (const rain of [[false, true, false], [true, false, false], [false, false, true]]) {
    const f = fleetOf({...fine, rain}, seed);
    for (const b of f) for (let m = b.from; m < b.to; m += 5) assert.ok(!rain[Math.floor(m / 240)], `graine ${seed} : en mer à la minute ${m} sous la pluie`);
  }
});

test('voiles : peu le matin tôt et le soir, beaucoup l’après-midi', () => {
  let early = 0, mid = 0, late = 0, eleven = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const f = fleetOf(fine, seed);
    early += sailingAt(f, 20).length; eleven += sailingAt(f, 120).length; mid += sailingAt(f, 330).length; late += sailingAt(f, 630).length;
    assert.equal(sailingAt(f, LAST).length, 0);
  }
  assert.ok(early * 6 < mid, `9 h 20 : ${early}, 14 h 30 : ${mid}`);
  assert.ok(late * 4 < mid, `19 h 30 : ${late}`);
  assert.ok(eleven > early && eleven < mid, `11 h : ${eleven}`);
});

test('voiles : bords le long de la côte, virement au bout de chaque bord, dans l’eau quelle que soit la marée', () => {
  const f = fleetOf(fine, 3);
  for (const shore of [73, 140, 260]) for (const b of f) {
    let dirs = new Set();
    for (let m = b.from; m < b.to; m += 1) {
      const p = boatPose(b, m, shore);
      assert.ok(p && Number.isFinite(p.x) && Number.isFinite(p.z));
      assert.ok(p.z >= shore + 1, `${b.kind} sur le sable : z ${p.z.toFixed(1)}, rivage ${shore}`);
      if (b.kind === 'cruiser') assert.ok(p.z >= shore + CRUISE_GAP - 3);
      assert.ok(Math.abs(p.x - b.x0) <= b.span / 2 + 1e-9 || m - b.from < 60 || b.to - m < 60);
      assert.ok(p.tack >= 0 && p.tack <= 1 && p.alpha >= 0 && p.alpha <= 1);
      dirs.add(p.dir);
    }
    if ((b.to - b.from - 120) * b.v > 2 * b.span) assert.equal(dirs.size, 2, 'change de bord');
    assert.equal(boatPose(b, b.from - 1, shore), null);
    assert.equal(boatPose(b, b.to, shore), null);
  }
});

test('voiles : les petits bateaux partent du bord de l’eau devant la cale ; lents à l’écran', () => {
  for (const b of fleetOf(fine, 5)) {
    const p = boatPose(b, b.from, 90), q = boatPose(b, b.from + 1, 90);
    if (b.kind !== 'cruiser') { assert.ok(Math.abs(p.x - LAUNCH_X) < 1e-6 && Math.abs(p.z - 91.5) < 1e-6); }
    assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 3, `${b.kind} : ${Math.hypot(q.x - p.x, q.z - p.z).toFixed(2)} m par minute`);
  }
});

test('voiles : plan du jour déterministe, rien les jours de vent fort, vol du drone vers Le Havre', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const s = initialState(seed);
    for (let d = 1; d <= s.weather.length; d++) {
      const st = {...s, day:d}, a = planSails(d, st, {rng:moduleRng(seed, d, 'sails')}), b = planSails(d, st, {rng:moduleRng(seed, d, 'sails')});
      assert.deepEqual(a, b);
      if (sailInfo(st, d).wind >= 4) assert.equal(a.length, 0);
      for (const it of a) {
        assert.ok(it.t >= 0 && it.t + it.dur <= LAST);
        if (it.n === SAILS_FLY_N) { const path = sailsFlight(it); assert.ok(path && path.duration > 5); const q = path.at(5); assert.ok(q.target[2] > q.pos[2] + 100 && q.target[0] > q.pos[0]); }
      }
    }
  }
});

test('voiles : bateaux posés en haut de la plage, sprites dessinables', () => {
  const T = {prism:(pts, z0, z1, c) => ({verts:pts.flatMap(([x, y]) => [[x, y, z0], [x, y, z1]]), faces:[{i:[0, 1, 2], c}]}),
    box:(lo, hi, c) => ({verts:[lo, hi], faces:[{i:[0, 1], c}]})};
  const ms = beachedMeshes(T);
  assert.ok(ms.length >= BEACHED.length * 3);
  for (const m of ms) for (const v of m.verts) assert.ok(v[1] >= -2.5 && v[1] < 6.5 && v[2] > 20 && v[2] < 45, `${v}`);
  // sprites : les globaux du moteur (P, poly, ell, rrect) remplacés par des fonctions vides
  const g = new Proxy({}, {get:(o, k) => (k in o ? o[k] : () => {}), set:(o, k, v) => { o[k] = v; return true; }});
  for (const k of ['P', 'poly', 'ell', 'rrect']) globalThis[k] = () => {};
  try { for (const b of fleetOf(fine, 2)) { const s = boatSprite(b, boatPose(b, b.from + 70, 73)); assert.ok(s.h > 0 && s.px > 0); s.draw(g); } }
  finally { for (const k of ['P', 'poly', 'ell', 'rrect']) delete globalThis[k]; }
});
