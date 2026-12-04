import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/engine/poly3d.js';
import { replacePlanters, planterMeshes, PLANTER, STONE, LEAF, FLOWER } from '../src/render/planter.js';

globalThis.T = globalThis.CAM.P3;
const T = globalThis.T;

// décor minimal à la manière de src/engine/monde3d.js : jardinières grises à cinq blocs de fleurs, drapeau rouge, banc
function oldDecor() {
  const M = [];
  for (let x = -120; x < 30; x += 30) {
    M.push(T.box([x, 0, -1.6], [x + 1.2, 0.6, -0.8], '#7a8a80'));
    for (let k = 0; k < 5; k++) M.push(T.box([x + 0.1 + k * 0.22, 0.6, -1.4], [x + 0.25 + k * 0.22, 0.85, -1.0], k % 2 ? '#d8312f' : '#e87ab0'));
  }
  M.push({verts:[[-75, 7.9, 9.24], [-73.4, 7.7, 9.24], [-73.4, 6.9, 9.24], [-75, 7.1, 9.24]], faces:[{i:[0, 1, 2, 3], c:'#d8312f'}]});
  M.push(T.box([0, 0.42, 8.55], [2, 0.46, 8.67], '#8a5a32'));
  return M;
}

test('jardinières : les caisses grises et leurs blocs de fleurs sont remplacés, le reste du décor est gardé', () => {
  const M = oldDecor(), flag = M[M.length - 2], bench = M[M.length - 1];
  const made = replacePlanters(M);
  assert.deepEqual(made.map((m) => m.x), [-120, -90, -60, -30, 0]);
  assert.equal(M.length, 2 + 5);
  assert.ok(M.includes(flag) && M.includes(bench) && made.every((m) => M.includes(m)));
  assert.ok(!M.some((m) => m.faces.some((f) => f.c === '#7a8a80')));
  assert.equal(replacePlanters(M).length, 5, 'déjà fait : les mêmes, rien de plus');
  assert.equal(M.length, 7);
});

test('jardinière : bac en pierre appareillée à rebord chanfreiné, feuillage fourni, fleurs à pétales', () => {
  const m = planterMeshes(0), pts = m.verts;
  const span = (k) => [Math.min(...pts.map((v) => v[k])), Math.max(...pts.map((v) => v[k]))];
  const [x0, x1] = span(0), [y0, y1] = span(1), [z0, z1] = span(2);
  // les feuilles qui retombent dépassent un peu du rebord, côté promenade et côté ouest
  assert.ok(x0 >= PLANTER.x0 - 0.15 && x1 <= PLANTER.x1 + 0.06, `x ${x0} ${x1}`);
  assert.ok(z0 >= PLANTER.z0 - 0.15 && z1 <= PLANTER.z1 + 0.06, `z ${z0} ${z1}`);
  assert.ok(y0 === 0 && y1 > 0.85 && y1 < 1.1, `hauteur ${y1}`);
  assert.ok(PLANTER.z0 - 0.15 > -2, 'sur la promenade, derrière la bordure');
  const count = (c) => m.faces.filter((f) => f.c === c).length;
  // bac : blocs de pierre de plusieurs teintes sur joints, rebord et chanfrein
  assert.ok(STONE.block.filter((c) => count(c) > 0).length >= 3 && count(STONE.block[0]) + count(STONE.block[1]) + count(STONE.block[2]) + count(STONE.block[3]) >= 12, 'blocs');
  assert.ok(count(STONE.joint) >= 12 && count(STONE.coping) > 0 && count(STONE.chamfer) >= 5, 'joints, rebord, chanfrein');
  // feuillage : au moins quatre verts, touffes de hauteurs variées, feuilles pendantes sous le rebord
  const greens = m.faces.filter((f) => LEAF.includes(f.c));
  assert.ok(new Set(greens.map((f) => f.c)).size >= 4 && greens.length >= 250, `feuillage ${greens.length} faces`);
  const hanging = greens.filter((f) => f.i.length === 7 && f.i.some((k) => pts[k][1] < 0.5));
  assert.ok(hanging.length >= 8, `${hanging.length} feuilles qui retombent`);
  // fleurs : corolles à pétales (au moins 5 pétales, 4 sommets par pétale), cœur d'une autre couleur, tailles variées
  const petals = new Set(FLOWER.map((f) => f[0])), corollas = m.faces.filter((f) => petals.has(f.c) && f.i.length >= 20);
  assert.ok(corollas.length >= 50, `${corollas.length} fleurs`);
  for (const [pc, cc] of FLOWER) assert.notEqual(pc, cc);
  assert.ok(FLOWER.filter(([pc]) => count(pc) >= 3).length >= 5, 'au moins cinq couleurs de fleurs');
  const size = (f) => { const c = f.i.map((k) => pts[k]), cx = c.reduce((s, v) => s + v[0], 0) / c.length, cy = c.reduce((s, v) => s + v[1], 0) / c.length, cz = c.reduce((s, v) => s + v[2], 0) / c.length;
    return Math.max(...c.map((v) => Math.hypot(v[0] - cx, v[1] - cy, v[2] - cz))); };
  const sizes = corollas.map(size);
  assert.ok(Math.max(...sizes) < 0.075 && Math.max(...sizes) / Math.min(...sizes) > 1.6, `tailles ${Math.min(...sizes)} – ${Math.max(...sizes)}`);
  const tall = corollas.filter((f) => f.i.every((k) => pts[k][1] > 0.8));
  assert.ok(tall.length >= 3, `${tall.length} fleurs hautes`);
  for (const x of [0, -30, -60, -90, -120]) { const n = planterMeshes(x).faces.length; assert.ok(n >= 550 && n <= 900, `coût : ${n} faces`); }
});
