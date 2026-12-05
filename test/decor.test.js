import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { detailDecor, lodHidden, lampMesh, cabinMesh, LOD_NEAR, LOD_NEAR_CABIN, LOD_FAR, CAB_SKY } from '../src/render/decor.js';

// vrai décor de la digue : moteurs chargés comme dans index.html (scripts classiques), M rendu par une fonction
const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const world = () => vm.runInThisContext('(function(){' + engine('monde3d') + ';return M;})()');

const faces = (M) => M.reduce((s, m) => s + m.faces.length, 0);
const single = (m) => { const c = m.faces[0]?.c; return c && m.faces.every((f) => f.c === c) ? c : null; };
const span = (m, k) => [Math.min(...m.verts.map((v) => v[k])), Math.max(...m.verts.map((v) => v[k]))];

test('décor détaillé : chaque objet traité est remplacé, aucun maillage d\'origine ne reste dans M', () => {
  const M = world(), before = M.length;
  const isPar = (m) => single(m) === '#c9c1b1' && m.verts.length === 10 && span(m, 2)[0] === 10 && span(m, 2)[1] === 10.55;
  const isCabin = (m) => single(m) === '#f4f2ec' && span(m, 1)[0] === -2.5 && span(m, 1)[1] === 0.25 && span(m, 2)[0] === 10.75 && Math.abs(span(m, 0)[1] - span(m, 0)[0] - 1.6) < 1e-6;
  const walls = M.filter(isPar).length, cabins = M.filter((m) => isCabin(m) && span(m, 0)[0] > -220).length, farCabins = M.filter((m) => isCabin(m) && span(m, 0)[0] <= -220).length;
  const made = detailDecor(M), count = (t) => made.filter((m) => m.decor === t).length;
  assert.equal(count('bench'), 19); assert.equal(count('bin'), 13); assert.equal(count('lamp'), 6); assert.equal(count('mast'), 3); assert.equal(count('stair'), 6);
  assert.equal(count('wall'), walls); assert.equal(count('cabin'), cabins);
  assert.ok(cabins > 100 && walls > 200, `${cabins} cabines, ${walls} tronçons`);
  // maillages d'origine : tous rangés dans le lod d'un objet détaillé, plus aucun dans M
  const orig = made.flatMap((m) => m.lod.filter((p) => p.lodRole === 'orig'));
  assert.equal(M.length, before - orig.length + made.length);
  assert.ok(!orig.some((p) => M.includes(p)));
  const left = M.filter((m) => !m.decor && ['#8a5a32', '#2b3a33', '#2e5e3e', '#24492f', '#555', '#dddddd', '#dedbd2', '#e6e3da', '#f6f6f2'].includes(single(m)));
  assert.deepEqual(left, [], 'bancs, poubelles, mâts, marches, garde-corps');
  assert.equal(M.filter(isPar).length, 0, 'muret');
  assert.equal(M.filter((m) => isCabin(m)).length, farCabins, 'seules les cabines lointaines (déjà simples) restent');
  assert.ok(M.some((m) => single(m) === '#d8312f' && m.verts.length === 4), 'drapeau gardé');
  // faces valides pour le moteur : indices dans le maillage, trois premiers sommets non alignés
  for (const m of made) for (const f of m.faces) {
    assert.ok(f.i.every((k) => k >= 0 && k < m.verts.length) && (f.ci === undefined || f.ci < m.verts.length));
    const [a, b, c] = f.i.slice(0, 3).map((k) => m.verts[k]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    assert.ok(Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-9, `face dégénérée (${m.decor})`);
  }
});

test('décor détaillé : appel idempotent (la scène peut être créée plusieurs fois)', () => {
  const M = world(), made = detailDecor(M), copy = M.slice();
  const again = detailDecor(M);
  assert.equal(again.length, made.length);
  assert.ok(again.every((m, i) => m === made[i]));
  assert.equal(M.length, copy.length);
  assert.ok(M.every((m, i) => m === copy[i]));
});

test('décor détaillé : au plus 30 000 faces de plus dans le décor de la vue de jeu', () => {
  const M = world(), f0 = faces(M);
  detailDecor(M);
  const added = faces(M) - f0;
  assert.ok(added > 5000 && added <= 30000, `${added} faces ajoutées`);
});

test('niveaux de détail du vol : détaillé de près, simple ensuite, d\'origine au-delà de LOD_FAR', () => {
  const M = world(), made = detailDecor(M);
  assert.ok(LOD_NEAR_CABIN <= LOD_NEAR && LOD_NEAR < LOD_FAR && LOD_FAR === 60);
  const at = (m, d) => [m.lodC[0], m.lodC[1], m.lodC[2] - d]; // caméra à d mètres du centre de l'objet
  const shown = (m, d) => [m, ...m.lod].filter((p) => !lodHidden(p, at(m, d)));
  const bench = made.find((m) => m.decor === 'bench'), simple = bench.lod[0], orig = bench.lod.slice(1);
  assert.equal(simple.lodRole, 'simple');
  assert.ok(simple.faces.length * 4 < bench.faces.length, 'version simple : peu de faces');
  assert.deepEqual(shown(bench, 5), [bench]);
  assert.deepEqual(shown(bench, 30), [simple]);
  assert.deepEqual(shown(bench, 100), orig);
  const cabin = made.find((m) => m.decor === 'cabin');
  assert.deepEqual(shown(cabin, LOD_NEAR_CABIN - 1), [cabin]);
  assert.deepEqual(shown(cabin, LOD_NEAR_CABIN + 1), [cabin.lod[0]]);
  // sans version simple (lampadaires) : version détaillée jusqu'à LOD_FAR
  const lamp = made.find((m) => m.decor === 'lamp');
  assert.deepEqual(shown(lamp, 40), [lamp]);
  assert.deepEqual(shown(lamp, 61), lamp.lod);
  assert.equal(lodHidden(M.find((m) => !m.decor && !m.lodC), [0, 0, 0]), false, 'autres maillages : jamais écartés');
});

test('lampadaire : deux lanternes aux vitres blanches (allumées la nuit par la scène), bras de chaque côté du fût', () => {
  const l = lampMesh(8, 9.58);
  assert.equal(l.glass.length, 2); assert.equal(l.heads.length, 2);
  for (const g of l.glass) assert.ok(g.faces.length >= 6 && g.faces.every((f) => f.c === '#ffffff'));
  assert.deepEqual(l.heads.map((h) => Math.round(h[0] * 100) / 100), [6.95, 9.05]);
  const ys = l.mesh.verts.map((v) => v[1]);
  assert.ok(Math.min(...ys) === 0 && Math.max(...ys) > 7.3 && Math.max(...ys) < 7.6);
});

test('cabine : plaque numérotée côté mer ; toutes blanches (blanc cassé, détails gris clair), de près comme de loin', () => {
  const m = cabinMesh(0, 512), xs = span(m, 0), zs = span(m, 2);
  assert.ok(xs[0] >= -0.2 && xs[1] <= 1.8 && zs[0] >= 10.55 && zs[1] <= 13.2);
  const digits = m.faces.filter((f) => f.i.every((k) => Math.abs(m.verts[k][2] - 12.97) < 1e-6)), cs = new Set(digits.map((f) => f.c));
  assert.equal(cs.size, 2, 'plaque et chiffres');
  assert.ok(Math.min(...[...cs].map((c) => digits.filter((f) => f.c === c).length)) >= 10, 'chiffres : au moins 10 carreaux');
  // blanc ou gris clair : canaux au-dessus de 0x88, écart entre canaux de 20 au plus (pas de bleu, vert, brun…)
  const pale = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.min(...v) >= 0x88 && Math.max(...v) - Math.min(...v) <= 20; };
  const M = world(), cabins = detailDecor(M).filter((c) => c.decor === 'cabin');
  assert.ok(cabins.length > 100);
  for (const c of cabins) for (const v of [c, ...c.lod]) for (const f of v.faces) { assert.ok(pale(f.c), `couleur de cabine ${f.c}`); assert.equal(f.sky, CAB_SKY, 'ombre éclaircie'); }
  for (const c of M.filter((q) => !q.decor && !q.lodC && span(q, 2)[0] >= 10.75 && span(q, 2)[1] <= 13.2 && span(q, 1)[0] >= -2.5 && span(q, 1)[1] <= 1.2))
    for (const f of c.faces) assert.ok(pale(f.c), `cabine lointaine ${f.c}`);
});
