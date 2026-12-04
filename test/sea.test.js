import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seaState, seaMotion, seaItems, crestAt, surfAt, glintAt, fadeEnv, seaDim } from '../src/render/sea.js';
import { truthOf } from '../src/sim/weather.js';

const day = (temps, rains = [false, false, false]) => ({slots:temps.map((temp, i) => ({temp, rain:rains[i]}))});
const lum = (h) => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0);

test('mer : calme par grand beau temps, agitée les jours de pluie, comme le bulletin vrai', () => {
  const hot = day([28, 30, 29]), mild = day([22, 24, 23]), wet = day([16, 17, 16], [true, true, false]);
  assert.equal(seaState(hot).state, 'calme'); assert.equal(truthOf(hot).sea, 'calme');
  assert.equal(seaState(mild).state, 'peu agitée');
  assert.equal(seaState(wet).state, 'agitée'); assert.equal(seaState(wet).wind, 4);
});

test('mer : vagues, moutons et ressac croissent avec l\'agitation ; scintillement par mer calme', () => {
  const c = seaState(day([28, 30, 29])), p = seaState(day([22, 24, 23])), a = seaState(day([16, 17, 16], [true, true, false]));
  assert.ok(c.waves < p.waves && p.waves < a.waves);
  assert.equal(c.whitecaps, 0); assert.ok(a.whitecaps > p.whitecaps);
  assert.ok(a.surf > c.surf);
  assert.equal(c.glitter, true); assert.equal(a.glitter, false);
});

test('mer : grise sous la pluie de la tranche, plus sombre quand elle est agitée', () => {
  const wet = day([16, 17, 16], [true, true, false]);
  const rain = seaState(wet, true), dry = seaState(wet, false), calm = seaState(day([28, 30, 29]));
  assert.equal(rain.grey, true); assert.equal(dry.grey, false);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(rain.colors[0].slice(i, i + 2), 16));
  assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 40, 'gris');
  assert.ok(lum(dry.colors[0]) < lum(calm.colors[0]));
  assert.equal(seaState(day([28, 30, 29]), true).glitter, false);
});

// ---------- mouvement ----------
const calm = seaState(day([28, 30, 29])), rough = seaState(day([16, 17, 16], [true, true, false]));
const seq = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('mouvement : presque immobile par mer calme, plus vif et plus ample par mer agitée', () => {
  const c = seaMotion(calm), a = seaMotion(rough);
  assert.ok(c.speed < 0.2 && a.speed > 4 * c.speed);
  assert.ok(a.drift > c.drift && a.reach > 3 * c.reach && a.period < c.period && a.life < c.life);
});

test('crête : avance vers le rivage pendant sa vie, apparaît et disparaît en douceur', () => {
  const m = seaMotion(rough), it = {x:10, z:200, len:4, a:0.4, ph:0, seed:3};
  const p0 = crestAt(it, m, 0.01), p1 = crestAt(it, m, m.life / 2);
  assert.ok(p1.z < p0.z && p1.x > p0.x);
  assert.ok(p0.alpha < 0.01 && Math.abs(p1.alpha - 1) < 1e-9);
  assert.ok(crestAt(it, m, m.life - 0.01).alpha < 0.01); // renaît ailleurs quand elle est invisible
  // mouvement continu tant qu'elle est visible : pas de saut d'une image à l'autre (30 i/s)
  for (let t = 0.2; t < 20; t += 1 / 30) {
    const a = crestAt(it, m, t), b = crestAt(it, m, t + 1 / 30);
    if (a.alpha > 0.05 && b.alpha > 0.05) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.2, `t = ${t}`);
  }
  // sur une même durée, la crête calme bouge bien moins
  const mc = seaMotion(calm), dc = crestAt(it, mc, 2).z - crestAt(it, mc, 1).z, da = crestAt(it, m, 2).z - crestAt(it, m, 1).z;
  assert.ok(Math.abs(dc) < Math.abs(da) / 4);
});

test('enveloppe : 0 aux bords, 1 au milieu', () => {
  assert.equal(fadeEnv(0), 0); assert.ok(fadeEnv(0.999) < 1e-4); assert.equal(fadeEnv(0.5), 1);
});

test('ressac : monte puis se retire, périodique, continu, borné par la montée du jour', () => {
  for (const sea of [calm, rough]) {
    const m = seaMotion(sea); let max = 0;
    for (let t = 0; t < 3 * m.period; t += 1 / 30) {
      const a = surfAt(m, t, 1, 3), b = surfAt(m, t + 1 / 30, 1, 3);
      assert.ok(a.up >= 0 && a.up <= m.reach + 1e-9 && a.alpha >= 0 && a.alpha <= 1);
      assert.ok(Math.abs(a.up - b.up) < m.reach * 0.2 && Math.abs(a.alpha - b.alpha) < 0.2, `saut à t = ${t}`);
      max = Math.max(max, a.up);
      const p = surfAt(m, t + m.period, 1, 3); assert.ok(Math.abs(p.up - a.up) < 1e-6);
    }
    assert.ok(max > 0.95 * m.reach);
  }
  const m = seaMotion(rough); // montée plus rapide que le retrait
  assert.ok(surfAt(m, 0.3 * m.period).up > surfAt(m, 0.7 * m.period).up);
  assert.notDeepEqual(surfAt(m, 1, 0, 3), surfAt(m, 1, 1, 3)); // vagues déphasées
});

test('reflets : clignotent dans le temps, entre 0 et 1', () => {
  const m = seaMotion(calm), it = seaItems(calm, seq(5));
  assert.equal(it.glints.length, 120); assert.equal(seaItems(rough, seq(5)).glints.length, 0);
  const on = (t) => it.glints.map((g) => glintAt(g, m, t) > 0);
  const a = on(5), b = on(8);
  assert.ok(a.some(Boolean) && a.some((v) => !v));
  assert.notDeepEqual(a, b);
  for (const g of it.glints) { const v = glintAt(g, m, 3.3); assert.ok(v >= 0 && v <= 1); }
});

test('éléments du jour : nombre selon la mer, tirage reproductible', () => {
  const a = seaItems(rough, seq(9)), b = seaItems(rough, seq(9)), c = seaItems(calm, seq(9));
  assert.deepEqual(a, b);
  assert.equal(a.waves.length, rough.waves); assert.equal(a.caps.length, rough.whitecaps);
  assert.ok(c.waves.length < a.waves.length); assert.equal(c.caps.length, 0);
  for (const w of a.waves) assert.ok(w.z >= 76 && w.x >= -60 && w.x <= 140);
});

test('intensité : atténuée au crépuscule, la nuit et sous la pluie', () => {
  assert.equal(seaDim('day', false), 1);
  assert.ok(seaDim('night', false) < seaDim('dusk', false) && seaDim('dusk', false) < 1);
  assert.ok(seaDim('day', true) < 1);
});
