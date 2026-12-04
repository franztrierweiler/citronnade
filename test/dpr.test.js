import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backingScale, backingSize, resolutionQuery } from '../src/render/dpr.js';

test('densité : largeur réelle = arrondi(largeur affichée × densité plafonnée à 2), échelle = largeur / 960', () => {
  assert.deepEqual(backingSize(960, 2), {scale:2, width:1920, height:1080});
  assert.deepEqual(backingSize(1280, 1), {scale:1280 / 960, width:1280, height:720});
  assert.deepEqual(backingSize(1280, 2), {scale:2560 / 960, width:2560, height:1440});
  assert.deepEqual(backingSize(1001.4, 1.5), {scale:1502 / 960, width:1502, height:845});
  assert.equal(backingSize(960, 3).width, 1920);      // densité plafonnée à 2
  assert.equal(backingSize(480, 1).width, 960);       // jamais sous 960×540
  assert.equal(backingSize(0, 2).width, 960);
  assert.equal(backingScale(960, undefined), 1);
  assert.equal(backingScale(960, 2), 2);
});

test('densité : requête sur la densité courante (tout changement, pas seulement 1 dppx)', () => {
  assert.equal(resolutionQuery(1), '(resolution: 1dppx)');
  assert.equal(resolutionQuery(1.25), '(resolution: 1.25dppx)');
  assert.equal(resolutionQuery(undefined), '(resolution: 1dppx)');
});
