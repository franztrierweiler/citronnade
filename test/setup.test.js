import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { standPhases, standAt, phaseAt, bandOf, installStep, packStep, cartMeshes, stepPos, BANDS, INSTALL, PACK, CART_PARK, HITCH, PICK }
  from '../src/render/setup.js';
import { arrivalOf, arrivalPose, departOf, departPose, departSpeed, parked, CAM_POS, SKATE_POS, OUT_X } from '../src/render/skate.js';
import { createAnims } from '../src/render/anims.js';
import { standMeshes } from '../src/render/stands.js';
import { FOLD_AFTER } from '../src/clock.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

const finite = (v) => (Array.isArray(v) ? v.every(finite) : v && typeof v === 'object' ? Object.values(v).every(finite) : typeof v !== 'number' || Number.isFinite(v));
const BUB = 6, DRY = {slots:[{rain:false}]}, WET = {slots:[{rain:true}]};

test('stand par bandes : chaque objet dans une bande, rien à 0, tout à 1, objets qui se posent réduits et finis', () => {
  for (let level = 0; level <= 5; level++) {
    const meshes = standMeshes(level), ph = standPhases(meshes);
    assert.equal(ph.length, meshes.length, `niveau ${level}`);
    assert.ok(ph.every((p) => p.band >= 0 && p.band < BANDS && bandOf(p.m) === p.band));
    for (let i = 1; i < ph.length; i++) assert.ok(ph[i].band >= ph[i - 1].band, 'ordre de pose : du sol vers le haut');
    assert.equal(standAt(ph, 0).length, 0);
    const all = standAt(ph, 1);
    assert.ok(all.length === meshes.length && meshes.every((m) => all.includes(m)), 'stand complet : les maillages d’origine');
    let prev = 0;
    for (let k = 0; k <= 1.0001; k += 0.02) {
      const cut = standAt(ph, k);
      assert.ok(cut.length >= prev, 'le stand ne fait que grandir');
      prev = cut.length;
      for (const m of cut) assert.ok(m.verts.every(finite) && m.faces === meshes.find((x) => x.faces === m.faces)?.faces);
    }
    assert.ok(ph.every((p) => phaseAt(p, 1) === 1 && phaseAt(p, 0) === 0));
  }
});

test('installation et rangement : avancement monotone, remorque vidée puis remplie, Camille jamais loin', () => {
  let k = 0, load = BANDS;
  for (let v = 0; v <= INSTALL + 0.5; v += 0.05) {
    const st = installStep(v);
    assert.ok(finite(st) && st.k >= k - 1e-9 && st.load <= load, `installation à ${v}`);
    assert.ok(st.away >= 0 && st.away <= 1);
    k = st.k; load = st.load;
  }
  assert.ok(k === 1 && load === 0);
  for (let v = 0; v <= PACK + 0.5; v += 0.05) {
    const st = packStep(v);
    assert.ok(finite(st) && st.k <= k + 1e-9 && st.load >= load, `rangement à ${v}`);
    k = st.k; load = st.load;
  }
  assert.ok(k === 0 && load === BANDS);
  const far = stepPos(CAM_POS, 1);
  assert.deepEqual(far, PICK);
  assert.ok(Math.hypot(PICK[0] - CAM_POS[0], PICK[1] - CAM_POS[2]) < 1, 'pas de grands déplacements');
});

test('soir : stand rangé dans la remorque, Camille part avec ; rien sur la digue la nuit', () => {
  for (const foot of [false, true]) {
    const d = departOf(foot, BUB);
    assert.ok(d.bub < d.pack && d.pack < d.hook && d.hook < d.go && d.go <= d.gear && d.gear <= d.ride && d.ride < d.gone);
    assert.ok(d.gone <= FOLD_AFTER, `parti avant la fin de la soirée affichée (${d.gone})`);
    assert.equal(departPose(d, 1).k, 1, '« À demain ! » : stand encore installé');
    assert.equal(departPose(d, d.pack).k, 0, 'tout rangé');
    for (let u = 0; u <= 120; u += 0.25) {
      const p = departPose(d, u, true);
      assert.ok(finite(p), `minute ${u}`);
      if (u >= d.pack) assert.equal(p.k, 0);
      if (u >= d.pack) assert.equal(p.cart.load, BANDS, 'remorque pleine');
      if (p.cart.hand) { const h = Math.hypot(p.cart.hand[0] - p.cart.x, p.cart.hand[2] - p.cart.z); assert.ok(h > 0.6 && h < HITCH + 0.01, 'Camille tient le timon'); }
    }
    const night = departPose(d, d.gone + 0.01);
    assert.ok(night.cam.x < OUT_X + 0.01 && night.cart.x < OUT_X + 1.01, 'hors de l’image, remorque comprise');
    assert.ok(!night.skate && !night.helmet, 'skate et casque emportés');
    assert.equal(departSpeed(d, d.bub), 1, 'temps normal pendant le rangement');
    assert.equal(departSpeed(d, d.gone + 1), null, 'nuit accélérée ensuite');
  }
});

test('matin et soir : remorque continue (pas de saut), garée au même endroit toute la journée', () => {
  for (const w of [DRY, WET]) {
    const a = arrivalOf(w);
    let prev = null;
    for (let m = 0; m <= a.end + 2; m += 0.05) {
      const c = arrivalPose(a, m).cart;
      if (prev) assert.ok(Math.hypot(c.x - prev.x, c.z - prev.z) < 0.2, `matin, minute ${m.toFixed(2)}`);
      prev = c;
    }
    assert.deepEqual([prev.x, prev.z], [CART_PARK[0], CART_PARK[2]]);
    const d = departOf(a.foot, BUB);
    prev = null;
    for (let u = 0; u <= d.gone; u += 0.05) {
      const p = departPose(d, u), c = p.cart;
      if (prev) assert.ok(Math.hypot(c.x - prev.x, c.z - prev.z) < 0.2, `soir, minute ${u.toFixed(2)}`);
      if (prev) assert.ok(Math.abs(Math.atan2(Math.sin(c.yaw - prev.yaw), Math.cos(c.yaw - prev.yaw))) < 0.5, `soir, minute ${u.toFixed(2)} : pas de demi-tour brusque`);
      prev = c;
    }
  }
});

test('remorque : maillages finis à vide comme chargée, timon tenu ou au sol', () => {
  for (const load of [0, 1, 2, 3, 4]) for (const hand of [null, [1, 0.42, 5]]) {
    const ms = cartMeshes({...parked(load), hand});
    assert.ok(ms.length >= 10 && ms.every((m) => m.verts.every(finite) && m.faces.length > 0));
  }
  assert.ok(cartMeshes(parked(4)).length > cartMeshes(parked(0)).length, 'chargements visibles');
});

test('jeu : stand vide la nuit et avant l’installation, remorque garée le jour (scène factice)', () => {
  const calls = [];
  const sc = {camille:{pos:[0, 0, 0]}, overlays:{add() {}}, setTimeline() {}, setStandMode:(mode, k) => calls.push([mode, k]), setObstacle() {},
    camPos:[0, 5, -20], project:() => null, sprites:{add() {}, remove() {}}, meshes:{add:() => calls.push('mesh'), remove() {}}, bubbles:{add() {}}};
  const s = {...initialState(4), day:5, slate:true, price:1.5};
  s.weather = s.weather.map((w) => ({...w, slots:w.slots.map((x) => ({...x, rain:false, temp:24}))}));
  const an = createAnims(sc, createRng(1));
  an.plan(5, s, null, simulateDay(s, {deliveryMinute:0}).timeline);
  const at = (m) => { calls.length = 0; an.update(m); return {mode:calls.find((c) => Array.isArray(c)), meshes:calls.filter((c) => c === 'mesh').length}; };
  const a = arrivalOf(s.weather[4]);
  assert.deepEqual(at(1).mode, ['build', 0], 'à 9 h, rien d’installé');
  assert.equal(at(a.walk + INSTALL / 2).mode[0], 'build');
  const noon = at(200);
  assert.equal(noon.mode[0], 'open');
  assert.ok(noon.meshes >= 10, 'remorque garée derrière le stand');
  assert.deepEqual(at(720 + BUB + PACK + 1).mode, ['build', 0], 'soir : tout rangé');
  const late = at(800);
  assert.deepEqual(late.mode, ['build', 0], 'nuit : emplacement vide');
  assert.ok(Math.hypot(SKATE_POS[0], SKATE_POS[2]) > 0 && an.departSpeed(800) === null && an.departSpeed(730) === 1);
});
