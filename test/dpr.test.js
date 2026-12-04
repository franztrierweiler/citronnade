import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backingScale, backingSize } from '../src/render/dpr.js';

test('densité : échelle = largeur affichée × densité (plafonnée à 2) / 960', () => {
  assert.equal(backingScale(960, 1), 1);
  assert.equal(backingScale(960, 2), 2);
  assert.equal(backingScale(960, 3), 2);          // densité plafonnée à 2
  assert.equal(backingScale(1280, 2), 2.67);      // tablette récente
  assert.equal(backingScale(480, 1), 1);          // jamais sous 960×540
  assert.equal(backingScale(960, undefined), 1);
  assert.equal(backingScale(0, 2), 1);
});

test('densité : taille du canevas en pixels réels, repère interne 960×540', () => {
  assert.deepEqual(backingSize(960, 2), {scale:2, width:1920, height:1080});
  assert.deepEqual(backingSize(1280, 1), {scale:1.33, width:1277, height:718});
});
