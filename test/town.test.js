import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { buildTown, hillY, isOldTown, WIN, TOWN, EAST, GROUP, VILLA_LOTS, TOWN_LOD } from '../src/render/town.js';
import { lodHidden, LOD_FAR } from '../src/render/decor.js';

// vrai décor de la digue : moteurs chargés comme dans index.html (scripts classiques), M et V rendus par une fonction
const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const world = () => vm.runInThisContext('(function(){' + engine('monde3d') + ';return {M, V};})()');

const faces = (list) => list.reduce((s, m) => s + m.faces.length, 0);
const single = (m) => { const c = m.faces[0]?.c; return c && m.faces.every((f) => f.c === c) ? c : null; };
const bounds = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } return {lo, hi}; };
const radius = (m) => { const {lo, hi} = bounds(m); return Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2; };

test('ville : la colline, les arbres et les villas d\'origine sont remplacés, le reste du décor est gardé', () => {
  const {M, V} = world(), before = M.slice();
  const old = M.filter(isOldTown);
  assert.ok(old.some((m) => single(m) === '#5f8a4a' && bounds(m).lo[2] === -90), 'colline d\'origine repérée');
  assert.ok(old.filter((m) => m.faces.some((f) => f.c === V.slate)).length > 100, 'villas d\'origine repérées');
  assert.ok(old.some((m) => ['#4f7a3a', '#456c34'].includes(single(m))), 'arbres d\'origine repérés');
  const made = buildTown(M);
  for (const m of old) assert.ok(!M.includes(m));
  assert.deepEqual(M.filter(isOldTown), []);
  assert.equal(M.length, before.length - old.length + made.length);
  for (const m of before) if (!old.includes(m)) assert.ok(M.includes(m), 'maillage hors de la ville gardé');
  // casino gardé, fenêtres aux couleurs des vitres (allumées la nuit)
  assert.ok(M.some((m) => single(m) === '#f2f0ea' && bounds(m).lo[0] === 8), 'casino');
  assert.ok(M.filter((m) => single(m) === V.win && bounds(m).lo[2] >= -3.6 && bounds(m).hi[2] <= -3.4).length === 7, 'fenêtres du casino');
  // une villa détaillée par lot, des vitres de la couleur V.win (winFaces de scene.js)
  assert.equal(WIN, V.win);
  assert.equal(made.filter((m) => m.town === 'villa').length, VILLA_LOTS.length);
  assert.ok(VILLA_LOTS.length > 60);
  const panes = made.flatMap((m) => m.faces.filter((f) => f.c === WIN));
  assert.ok(panes.length > 1000, `${panes.length} vitres`);
  assert.ok(made.some((m) => m.town === 'houses') && made.some((m) => m.town === 'trees') && made.some((m) => m.town === 'terrain'));
  // faces valides pour le moteur : indices dans le maillage, trois premiers sommets non alignés
  for (const m of made.concat(made.flatMap((m) => m.lod || []))) for (const f of m.faces) {
    assert.ok(f.i.every((k) => k >= 0 && k < m.verts.length) && (f.ci === undefined || f.ci < m.verts.length));
    const [a, b, c] = f.i.slice(0, 3).map((k) => m.verts[k]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    assert.ok(Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-9, `face dégénérée (${m.town})`);
  }
});

test('ville : la colline monte en s\'éloignant de la mer, du bord de la rue au sommet boisé', () => {
  for (let x = TOWN.x0; x <= EAST.x1; x += 20) {
    assert.equal(hillY(x, TOWN.front), 0, `bord de la rue en x = ${x}`);
    let prev = 0;
    for (let d = 2; d <= TOWN.depth; d += 2) {
      const y = hillY(x, TOWN.front - d);
      assert.ok(y >= prev - 1e-9, `x = ${x}, d = ${d} : ${y} < ${prev}`); prev = y;
    }
    assert.ok(prev > 60, `sommet en x = ${x} : ${prev}`);
  }
  // pente douce près de la mer, puis plus forte
  const at = (d) => hillY(TOWN.xc, TOWN.front - d);
  assert.ok(at(20) < 2 && at(100) - at(80) > 2 * (at(20) - at(0)), 'douce puis plus forte');
  // les sommets des dalles suivent le relief
  const {M} = world(), made = buildTown(M);
  for (const m of made.filter((m) => m.town === 'terrain')) for (const v of m.verts) assert.ok(Math.abs(v[1] - hillY(v[0], v[2])) < 1e-9);
});

test('ville : appel idempotent (la scène peut être créée plusieurs fois)', () => {
  const {M} = world(), made = buildTown(M), copy = M.slice();
  const again = buildTown(M);
  assert.equal(again, made);
  assert.equal(M.length, copy.length);
  assert.ok(M.every((m, i) => m === copy[i]));
});

test('ville : plafond de faces (décor de la vue de jeu, vue drone au loin)', () => {
  const {M} = world(), f0 = faces(M), old = faces(M.filter(isOldTown)), made = buildTown(M);
  const game = faces(M) - f0;
  assert.ok(game <= 15000, `${game} faces de plus dans le décor de la vue de jeu`);
  // vu de loin : version simple des villas, sans arbres des jardins (petits blocs laissés de côté au-delà de 250 m)
  const far = faces(made.filter((m) => m.town !== 'villa' && m.town !== 'gardens')) + faces(made.flatMap((m) => m.lod || []));
  assert.ok(far <= 12000, `${far} faces vues de loin (ville d'origine : ${old})`);
});

test('ville : niveaux de détail du vol (villas détaillées de près, simples au-delà de LOD_FAR)', () => {
  const {M} = world(), made = buildTown(M);
  assert.equal(TOWN_LOD, LOD_FAR);
  const villas = made.filter((m) => m.town === 'villa'), fars = villas.flatMap((m) => m.lod || []);
  assert.equal(fars.length, Math.ceil(VILLA_LOTS.length / GROUP));
  for (const f of fars) {
    assert.equal(f.town, 'villas-far'); assert.equal(f.lodRole, 'orig'); assert.ok(!M.includes(f));
    const group = villas.filter((v) => v.lodC === f.lodC);
    assert.ok(group.length >= 1 && group.length <= GROUP);
    for (const v of group) assert.equal(v.lodRole, 'detail');
    assert.ok(faces([f]) < faces(group) / 2, 'version simple plus légère');
    // près du groupe : détaillé seul ; loin : simple seul
    const near = [f.lodC[0], f.lodC[1] + 10, f.lodC[2] + 30], away = [f.lodC[0], f.lodC[1] + 40, f.lodC[2] + 120];
    assert.ok(group.every((v) => !lodHidden(v, near)) && lodHidden(f, near));
    assert.ok(group.every((v) => lodHidden(v, away)) && !lodHidden(f, away));
  }
  // vitres, maisons de la pente, bois, dalles : toujours dessinés, en blocs de plus de 25 m (gardés au loin en vol) ;
  // arbres des jardins en petits blocs (laissés de côté au loin en vol)
  for (const m of made.filter((m) => m.town !== 'villa')) {
    assert.ok(!m.lodRole && !lodHidden(m, [0, 50, 100]));
    if (m.town === 'gardens') assert.ok(radius(m) < 25, 'jardins'); else if (m.town !== 'glass') assert.ok(radius(m) >= 25, m.town);
  }
});
