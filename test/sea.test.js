import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seaState } from '../src/render/sea.js';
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
