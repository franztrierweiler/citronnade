import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { replaceCliffs, farCoast, isOldCliff, cliffHeight, ravine, CLIFF, CLIFF_LOD, EAST_COAST, canisyY } from '../src/render/coast.js';
import { lodHidden } from '../src/render/decor.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d']) vm.runInThisContext(engine(f), {filename:f});
const T = globalThis.CAM.P3;
const world = () => vm.runInThisContext('(function(){' + engine('monde3d') + ';return M;})()');
const colors = (m) => new Set(m.faces.map((f) => f.c));

test('Vaches Noires : la masse simple de monde3d.js est remplacée, une seule fois', () => {
  const M = world(), old = M.filter(isOldCliff).length;
  assert.ok(old > 50, `${old} maillages d’origine`);
  const made = replaceCliffs(M, T);
  assert.equal(M.filter(isOldCliff).length, 0);
  assert.ok(made.every((m) => M.includes(m)));
  const n = M.length;
  assert.equal(replaceCliffs(M, T).length, made.length); assert.equal(M.length, n, 'sans effet la deuxième fois');
  // segments jointifs du pied de la digue (x = -1060) jusqu'à Houlgate
  const xs = made.map((m) => [Math.min(...m.verts.map((v) => v[0])), Math.max(...m.verts.map((v) => v[0]))]);
  assert.ok(Math.abs(Math.max(...xs.map((x) => x[1])) - CLIFF.x0) < 1e-6 && Math.abs(Math.min(...xs.map((x) => x[0])) - CLIFF.x1) < 1e-6);
  // la digue s'arrête toujours au pied des falaises
  assert.ok(M.some((m) => m.faces[0]?.c === '#c9c1b1' && m.verts.some((v) => v[0] === -1060)));
});

test('Vaches Noires : strates sombres, grises et ocre, ravines, sommet vert, blocs noirs sur la plage', () => {
  const made = replaceCliffs(world(), T), near = made.filter((m) => m.cliff === 'detail');
  assert.equal(near.length, Math.round((CLIFF.x0 - CLIFF.xDetail) / CLIFF.seg));
  const all = new Set(near.flatMap((m) => [...colors(m)]));
  for (const c of ['#3b3733', '#7d6b4c', '#5d5850', '#9a7f4e', '#4f7a3a', '#5e574d']) assert.ok(all.has(c), c);
  // blocs noirs posés sur le sable devant le pied des éboulis
  const rocks = near.flatMap((m) => m.faces.filter((f) => f.c === '#211f1c' || f.c === '#2b3328').flatMap((f) => f.i.map((k) => m.verts[k])));
  assert.ok(rocks.length > 200 && rocks.every((v) => v[2] > 44 && v[2] < 70 && v[1] < 3));
  // ravines : le front de la falaise recule par endroits, hauteur de 60 à 105 m
  const r = []; for (let x = -2000; x < -1100; x += 1) r.push(ravine(x));
  assert.ok(Math.max(...r) > 0.95 && Math.min(...r) < 0.01);
  for (let x = -7000; x < -1000; x += 37) assert.ok(cliffHeight(x) > 55 && cliffHeight(x) < 110);
});

test('Vaches Noires : version détaillée de près, simple au loin pour le drone (même au-delà de 60 m)', () => {
  const made = replaceCliffs(world(), T), d = made.find((m) => m.cliff === 'detail'), s = d.lod[0];
  assert.ok(d.faces.length > 4 * s.faces.length, `${d.faces.length} faces contre ${s.faces.length}`);
  const at = (dist) => [d.lodC[0], d.lodC[1], d.lodC[2] + dist];
  assert.equal(lodHidden(d, at(100)), false); assert.equal(lodHidden(s, at(100)), true);
  assert.equal(lodHidden(d, at(CLIFF_LOD + 50)), true); assert.equal(lodHidden(s, at(CLIFF_LOD + 50)), false);
  assert.equal(lodHidden(s, at(3000)), false, 'au loin : version simple');
});

test('côte est : plage, mer repeinte chaque jour, mont Canisy, maisons de Deauville et Trouville', () => {
  const C = farCoast(T), faces = C.flatMap((m) => m.faces.map((f) => [f, m]));
  assert.ok(faces.some(([f]) => f.c === '#3a80b8') && faces.some(([f]) => f.c === '#3c84bc'), 'mer aux couleurs repeintes');
  const [ca, cb] = EAST_COAST.canisy; assert.ok(canisyY((ca + cb) / 2, -100) > 80 && canisyY(ca - 50, -100) === 0);
  const roofs = (a, b) => faces.filter(([f, m]) => f.c === '#3e4450' && f.i.some((k) => m.verts[k][0] > a && m.verts[k][0] < b)).length;
  assert.ok(roofs(...EAST_COAST.deauville) > 30, 'toits de Deauville');
  assert.ok(roofs(...EAST_COAST.trouville) > 20, 'toits de Trouville');
  // le terrain est du sol (dessiné avant les maisons en vol)
  assert.ok(faces.filter(([f]) => ['#8aa05e', '#46663a'].includes(f.c)).every(([f]) => f.seam));
  assert.ok(C.length < 30, `${C.length} maillages`);
});
