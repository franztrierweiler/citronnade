import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/render/scene.js';
import { signPos, drawSign } from '../src/render/town-sign.js';
import { moduleOf } from '../src/render/registry.js';
import { LAMPS_X, LAMP_Z } from '../src/render/scene.js';

test('plaque « Villers-sur-Mer » : sur le premier réverbère, côté caméra, au-dessus des affiches', () => {
  const [x, y, z] = signPos();
  assert.equal(x, LAMPS_X[0]); assert.ok(y > 2 && y < 3.5); assert.ok(z < LAMP_Z);
  const mod = moduleOf('town-sign'); assert.ok(mod && mod.plan(1, {}, {}).length === 0);
  const got = []; mod.idle([], 0, {sprite:(s, keep) => got.push([s, keep])});
  assert.equal(got.length, 1); assert.equal(got[0][1], true);
  const texts = []; const g = new Proxy({fillText:(t) => texts.push(t)}, {get:(o, k) => o[k] ?? (() => {}), set:() => true});
  drawSign(g); assert.deepEqual(texts, ['Villers-sur-Mer']);
});
