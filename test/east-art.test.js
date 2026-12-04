import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wheelMesh, TRACTOR_WHEELS, WHEEL_SIDES } from '../src/render/east-art.js';

const axisDist = (v, w) => Math.hypot(v[1] - w.r, v[2] - w.z);

test('roues rondes : 16 à 20 pans, pneu cranté, jante et moyeu', () => {
  assert.ok(WHEEL_SIDES >= 16 && WHEEL_SIDES <= 20);
  const w = {x:0.78, z:-0.85, r:0.66, w:0.42}, m = wheelMesh(w.x, w.z, w.r, w.w, WHEEL_SIDES, {tread:true, rim:'#c9ccd0'});
  const tread = m.faces.filter((f) => f.i.length === 4 && f.c === '#1d1d1d');
  assert.equal(tread.length, 2 * WHEEL_SIDES, 'bande de roulement : un pan par crampon et par creux');
  const caps = m.faces.filter((f) => f.i.length === 2 * WHEEL_SIDES);
  assert.equal(caps.length, 2, 'deux flancs');
  // flancs : sommets alternativement sur le rayon du pneu et un peu en dedans (crampons)
  const d = caps[0].i.map((k) => axisDist(m.verts[k], w));
  assert.ok(d.every((x, k) => Math.abs(x - (k % 2 ? w.r * 0.92 : w.r)) < 1e-9));
  const rims = m.faces.filter((f) => f.c === '#c9ccd0');
  assert.equal(rims.length, 2); assert.equal(rims[0].i.length, WHEEL_SIDES);
  assert.ok(rims[0].i.every((k) => Math.abs(axisDist(m.verts[k], w) - 0.62 * w.r) < 1e-9));
  // jante et moyeu en saillie hors du pneu ; toutes les faces orientées par le centre
  const xs = (c) => m.faces.filter((f) => f.c === c).flatMap((f) => f.i.map((k) => Math.abs(m.verts[k][0] - w.x)));
  assert.ok(Math.min(...xs('#c9ccd0')) > w.w / 2);
  assert.ok(m.faces.every((f) => f.ci === 0));
});

test('roue sans crampons : n pans réguliers', () => {
  const m = wheelMesh(0, 0, 0.32, 0.24, 16);
  assert.equal(m.faces.filter((f) => f.c === '#1d1d1d' && f.i.length === 4).length, 16);
});

test('tracteur : grandes roues à l’arrière, petites à l’avant (avant vers +z)', () => {
  const {rear, front} = TRACTOR_WHEELS;
  assert.ok(rear.r > front.r * 1.5);
  assert.ok(rear.z < 0 && front.z > 0);
});
