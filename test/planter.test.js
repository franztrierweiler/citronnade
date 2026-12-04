import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/engine/poly3d.js';
import { replacePlanters, planterMeshes, PLANTER } from '../src/render/planter.js';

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

test('jardinière : bac en pierre claire avec rebord, feuillage en touffes, petites fleurs rondes de quatre couleurs', () => {
  const m = planterMeshes(0), pts = m.verts;
  const span = (k) => [Math.min(...pts.map((v) => v[k])), Math.max(...pts.map((v) => v[k]))];
  const [x0, x1] = span(0), [y0, y1] = span(1), [z0, z1] = span(2);
  assert.ok(x0 >= PLANTER.x0 - 0.06 && x1 <= PLANTER.x1 + 0.06, `x ${x0} ${x1}`);
  assert.ok(z0 >= PLANTER.z0 - 0.06 && z1 <= PLANTER.z1 + 0.06, `z ${z0} ${z1}`);
  assert.ok(y0 === 0 && y1 > 0.75 && y1 < 1.1, `hauteur ${y1}`);
  assert.ok(PLANTER.z0 > -2, 'sur la promenade, derrière la bordure');
  const count = (c) => m.faces.filter((f) => f.c === c).length;
  for (const c of ['#d8312f', '#e87ab0', '#f6f3ea', '#f2c230']) assert.ok(count(c) >= 3, `fleurs ${c}`);
  const flowers = m.faces.filter((f) => f.i.length === 6 && ['#d8312f', '#e87ab0', '#f6f3ea', '#f2c230'].includes(f.c));
  assert.ok(flowers.length >= 30, `${flowers.length} fleurs`);
  const greens = m.faces.filter((f) => ['#3f7a35', '#4b8a3c', '#356b2e', '#5a9a45'].includes(f.c)).length;
  assert.ok(greens >= 80, `feuillage ${greens} faces`);
  assert.ok(count('#efe7d6') > 0, 'rebord');
  assert.ok(m.faces.length > 150 && m.faces.length < 500, `coût : ${m.faces.length} faces`);
  // fleurs petites : moins de 7 cm de rayon
  for (const f of flowers) { const c = f.i.map((k) => pts[k]), cx = c.reduce((s, v) => s + v[0], 0) / 6, cy = c.reduce((s, v) => s + v[1], 0) / 6;
    assert.ok(Math.hypot(c[0][0] - cx, c[0][1] - cy) < 0.07); }
});
