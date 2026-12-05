import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFront, behindFront, FRONT_Z } from '../src/render/front-layer.js';

const box = (lo, hi) => ({verts:[lo, [hi[0], lo[1], lo[2]], [lo[0], hi[1], lo[2]], [lo[0], lo[1], hi[2]], hi], faces:[]});

test('premier plan : muret, cabines, bancs ; ni sol plat, ni escaliers, ni plage, ni promenade', () => {
  assert.ok(isFront(box([0, -2.5, 10.75], [1.6, 1.1, 13.15])), 'cabine');
  assert.ok(isFront(box([0, -2.5, 10], [2, 1.07, 10.55])), 'muret et garde-corps');
  assert.ok(isFront(box([0, 0, 8.5], [2, 0.95, 9])), 'banc côté mer');
  assert.ok(!isFront(box([0, -2.5, 10], [2.4, 0, 13.84])), 'escalier');
  assert.ok(!isFront(box([0, -2.5, 10.75], [2, -2.49, 12.95])), 'sol plat');
  assert.ok(!isFront(box([0, -2.5, 14], [2, 1, 16])), 'plage');
  assert.ok(!isFront(box([0, 0, 4], [2, 1, 5])), 'promenade');
});

test('derrière le premier plan : sprite par ses pieds, maillage tout entier au-delà des cabines', () => {
  assert.ok(behindFront({pos:[0, -2.5, FRONT_Z + 0.1]}));
  assert.ok(!behindFront({pos:[0, 0, 5]}));
  assert.ok(behindFront(box([0, -2.5, 20], [3, 0, 24])), 'tracteur sur la plage');
  assert.ok(!behindFront(box([0, -2.5, 12], [3, 0, 16])), 'à cheval sur la rangée');
});
