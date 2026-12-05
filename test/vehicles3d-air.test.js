// Véhicules en 3D des incidents et de l'avion publicitaire : tracteur, buggy, petit avion, hélicoptère de la gendarmerie,
// voilier échoué. Maillages valides, roues / hélice / rotor qui tournent, emprise, poses, dessin par les modules sans sprite plat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { GLASS } from '../src/render/mesh-kit.js';
import { placeVert, headingOf, sideFacing, readableU } from '../src/render/pose3d.js';
import { TRACTOR, tractorModel, tractorPose, tractorAlong, tractorMeshes, tractorBox, tractorHitch, tractorDecals, tractorWorld } from '../src/render/tractor3d.js';
import { BUGGY, buggyModel, buggyPose, buggyMeshes, buggyBox, buggyDecals } from '../src/render/buggy3d.js';
import { PLANE, planeModel, planePose, planeMeshes, planeDecals, bannerDecal } from '../src/render/plane3d.js';
import { HELI, heliBody, heliMeshes, heliPose3d, heliDecals, heliHub } from '../src/render/heli3d.js';
import { sailboatModel, sailboatPose, sailboatMeshes, sailboatDecals, liftFor, SINK } from '../src/render/sailboat3d.js';
import { voilierPose, swimPose, tractorPath, boatPath, buggyPath, heliPath, BOAT } from '../src/render/incidents.js';
import { drawAdPlane, adPlaneAt } from '../src/render/catalog-clients-art.js';
import { NH } from '../src/render/navy-art.js';
import { CAMERA } from '../src/render/camera.js';
import { moduleOf } from '../src/render/registry.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
if (!globalThis.CAM?.P3) for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const T = globalThis.CAM.P3;

const project = (() => {
  const [px, py, pz] = CAMERA.pos, d = CAMERA.target.map((v, i) => v - CAMERA.pos[i]);
  const yaw = Math.atan2(d[0], d[2]), pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])), f = 480 / Math.tan(CAMERA.fov * Math.PI / 360);
  return ([x, y, z]) => {
    const dx = x - px, dy = y - py, dz = z - pz, x1 = dx * Math.cos(yaw) - dz * Math.sin(yaw), z1 = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const y2 = dy * Math.cos(pitch) - z1 * Math.sin(pitch), z2 = dy * Math.sin(pitch) + z1 * Math.cos(pitch);
    return z2 < 0.05 ? null : [480 + f * x1 / z2, 270 - f * y2 / z2, z2];
  };
})();
const faces = (ms) => ms.reduce((s, m) => s + m.faces.length, 0);
const valid = (m) => m.faces.every((f) => f.i.length >= 3 && f.i.every((i) => m.verts[i]) && (f.ci === undefined || m.verts[f.ci]));
const bboxOf = (ms) => { const v = ms.flatMap((m) => m.verts); const ax = (k) => [Math.min(...v.map((p) => p[k])), Math.max(...v.map((p) => p[k]))]; return {x:ax(0), y:ax(1), z:ax(2)}; };
const rel = (m) => m.verts[Math.min(3, m.verts.length - 1)].map((v, j) => v - m.verts[0][j]);
function fakeG() {
  const texts = [];
  return {texts, fillStyle:'', strokeStyle:'', lineWidth:1, lineCap:'', globalAlpha:1, font:'', textAlign:'', textBaseline:'',
    save() {}, restore() {}, scale() {}, translate() {}, transform() {}, rotate() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    ellipse() {}, arc() {}, rect() {}, clip() {}, fill() {}, stroke() {}, fillRect() {}, measureText:(s) => ({width:s.length * 10}),
    createLinearGradient:() => ({addColorStop() {}}), fillText(s) { texts.push(s); }};
}
const textsOf = (ds) => { const g = fakeG(); for (const d of ds) d.draw(g); return g.texts; };

test('pose libre : cap d\'un déplacement, gîte, flanc tourné vers la caméra, texte lisible', () => {
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0.5], [0.3, -2]]) {
    const p = {x:0, y:0, z:0, yaw:headingOf(dx, dz)}, f = placeVert([1, 0, 0], p, [0, 0, 0]), L = Math.hypot(dx, dz);
    assert.ok(Math.abs(f[0] - dx / L) < 1e-9 && Math.abs(f[2] - dz / L) < 1e-9, `${dx},${dz}`);
  }
  assert.ok(placeVert([0, 1, 1], {x:0, y:0, z:0, yaw:0, bank:0.5}, [0, 0, 0])[1] < 1, 'gîte : le flanc z > 0 descend');
  assert.equal(sideFacing({x:0, z:20, yaw:0}, [0, 5, 0]), '0');
  assert.equal(sideFacing({x:0, z:20, yaw:Math.PI}, [0, 5, 0]), 'W');
  const U = readableU((p) => p, [0, 1, 20], [1, 0, 0], project), a = project([0, 1, 20]), b = project([U[0], 1, 20]);
  assert.ok(b[0] > a[0], 'U vers la droite de l\'écran');
});

test('tracteur : capot, cabine vitrée, grandes roues à crampons qui tournent, emprise, attelage', () => {
  const K = tractorModel();
  assert.equal(K.parts.wheels, 4); assert.equal(K.wheels.length, 4);
  assert.ok(K.parts.lugs >= 50 && K.parts.posts === 4 && K.parts.glass === 4 && K.parts.headlights === 2);
  assert.ok(K.body.faces.some((f) => f.c === GLASS) && K.body.faces.some((f) => f.e), 'vitres, phares allumés');
  for (const m of [K.body, ...K.wheels.flatMap((w) => [w.tyre, w.rim])]) assert.ok(valid(m));
  assert.ok(K.wheels[0].cy > K.wheels[2].cy * 1.5, 'roues arrière bien plus grandes');
  const p = tractorPose(10, -2.5, 30, 0, 0), ms = tractorMeshes(p, true), b = bboxOf(ms);
  assert.ok(Math.abs(b.x[1] - b.x[0] - TRACTOR.LEN) < 0.4 && b.z[1] - b.z[0] <= TRACTOR.WID + 0.4 && b.z[1] - b.z[0] >= TRACTOR.WID * 0.9);
  assert.ok(Math.abs(b.y[0] + 2.5) < 0.05, 'au sol (sable)');
  assert.ok(faces(ms) < 900, `${faces(ms)} faces`);
  assert.ok(faces(tractorMeshes(tractorPose(10, 0, 30, 0, 0), false, true)) < faces(tractorMeshes(tractorPose(10, 0, 30, 0, 0), false)), 'allégé');
  // roues : jante et crampons tournent avec la distance, pneu fixe ; la petite roue tourne plus vite
  const a = tractorMeshes(tractorPose(10, 0, 30, 0, 0), false), c = tractorMeshes(tractorPose(10, 0, 30, 0, 0.3), false);
  assert.notDeepEqual(rel(a[2]), rel(c[2]), 'jante arrière'); assert.deepEqual(rel(a[1]), rel(c[1]), 'pneu');
  // cap : l'avant regarde le sens de marche ; attelage à l'arrière ; emprise
  const q = tractorAlong([0, 0, 0], [0, 0, 10], 0.5), front = tractorWorld(q, [TRACTOR.LEN, 0, TRACTOR.WID / 2]);
  assert.ok(front[2] > q.z + 1.5 && Math.abs(front[0] - q.x) < 0.01);
  assert.ok(tractorHitch(q)[2] < q.z - 1.5);
  const bx = tractorBox(p); assert.ok(bx.x0 < 8.2 && bx.x1 > 11.8 && bx.z0 < 29.1 && bx.z1 > 30.9);
  assert.equal(tractorDecals(p, project, 500, CAMERA.pos).length, 1);
});

test('buggy : baquet, arceaux, quatre roues qui tournent, drapeau, « SAUVETAGE »', () => {
  const K = buggyModel();
  assert.equal(K.parts.wheels, 4); assert.ok(K.parts.tubes >= 10 && K.parts.seats === 2 && K.parts.flag === 1 && K.parts.headlights === 2);
  for (const m of [K.body, ...K.wheels.flatMap((w) => [w.tyre, w.rim])]) assert.ok(valid(m));
  const p = buggyPose(5, -2.5, 40, 0, 0), b = bboxOf(buggyMeshes(p, true));
  assert.ok(b.x[1] - b.x[0] <= BUGGY.LEN + 0.8 && b.z[1] - b.z[0] <= BUGGY.WID + 0.2 && Math.abs(b.y[0] + 2.5) < 0.05);
  const a = buggyMeshes(buggyPose(5, 0, 40, 0, 0), false), c = buggyMeshes(buggyPose(5, 0, 40, 0, 0.5), false);
  assert.notDeepEqual(rel(a[2]), rel(c[2]));
  assert.ok(buggyBox(p).x1 - buggyBox(p).x0 > BUGGY.LEN);
  assert.ok(textsOf(buggyDecals(p, project, 500, CAMERA.pos, true)).includes('SAUVETAGE'));
});

test('petit avion : aile haute, vitres, train fixe, hélice qui tourne, porte de largage, immatriculation et banderole', () => {
  const K = planeModel(), D = planeModel({door:true});
  assert.ok(K.parts.glass >= 6 && K.parts.wheels === 3 && K.parts.struts === 2);
  assert.ok(valid(K.body) && valid(K.spin[0].mesh));
  assert.ok(D.body.faces.filter((f) => f.c === GLASS).length < K.body.faces.filter((f) => f.c === GLASS).length, 'porte ouverte');
  const p = planePose(0, 160, 190, 0), ms = planeMeshes(p, 0), b = bboxOf(ms);
  assert.ok(Math.abs(b.z[1] - b.z[0] - PLANE.SPAN) < 0.1 && b.x[1] - b.x[0] > PLANE.LEN * 0.95, 'envergure, longueur');
  assert.notDeepEqual(rel(planeMeshes(p, 0)[1]), rel(planeMeshes(p, 0.01)[1]), 'hélice');
  assert.ok(faces(ms) < 600);
  assert.ok(textsOf(planeDecals(p, project, 500, CAMERA.pos, 'F-HPAR')).includes('F-HPAR'));
  const ban = bannerDecal(planePose(100, 60, 300, 0), project, 500, 'CITRONNADE');
  assert.ok(ban.line[1][0] < ban.line[0][0], 'banderole derrière l\'avion');
  assert.deepEqual(textsOf([ban.decal]), ['CITRONNADE']);
});

test('hélicoptère de la gendarmerie : NH90 réduit et repeint en bleu, rotors qui tournent, « GENDARMERIE »', () => {
  const B = heliBody(T);
  assert.ok(valid(B) && B.faces.length > 200);
  assert.ok(!B.faces.some((f) => [NH.g1, NH.g2, NH.br].includes(f.c)), 'plus de camouflage');
  assert.ok(B.faces.some((f) => f.c === '#1f3a6e'));
  const p = heliPose3d([50, 16, 100], 0), b = bboxOf([heliMeshes(T, p, 0)[0]]);
  assert.ok(Math.abs(b.x[1] - b.x[0] - HELI.LEN) < 1.2, `longueur ${b.x[1] - b.x[0]}`);
  assert.ok(b.y[0] > 15.5 && b.y[0] < 16.3);
  assert.notDeepEqual(rel(heliMeshes(T, p, 0)[1]), rel(heliMeshes(T, p, 0.05)[1]), 'rotor');
  assert.ok(heliHub(p)[1] > 18);
  assert.ok(textsOf(heliDecals(p, project, 500, CAMERA.pos)).includes('GENDARMERIE'));
});

test('voilier : coque, quille et safran échoué, à flot sans œuvres vives, gîte posée sur le sable', () => {
  const G = sailboatModel(false), F = sailboatModel(true);
  assert.ok(sailboatModel(false, true).body.faces.length < G.body.faces.length * 0.75, 'maquette du lointain');
  assert.ok(G.parts.keel === 2 && G.parts.shrouds === 4 && G.parts.ports === 6);
  assert.ok(valid(G.body) && valid(F.body));
  assert.ok(G.body.faces.some((f) => f.c === '#8a2a24') && G.body.faces.length > F.body.faces.length);
  for (const heel of [0.2, 0.6]) {
    const p = sailboatPose([20, -2.5, 66.5], 0, heel); p.y += liftFor(heel);
    const ys = sailboatMeshes(p, false)[0].verts.map((v) => v[1]);
    assert.ok(Math.min(...ys) >= -2.5 - SINK - 1e-6, 'quille ensablée d\'au plus SINK');
  }
  const top = bboxOf(sailboatMeshes(sailboatPose([0, 0, 0], 0, 0), false)).y[1];
  assert.ok(top > 11, 'mât');
  assert.ok(textsOf(sailboatDecals(sailboatPose([20, -2.5, 66.5], 0, 0.6), project, 500, CAMERA.pos)).length === 1);
});

test('incidents : poses 3D cohérentes avec les poses des animations', () => {
  const it = {n:219, kind:'voilier', t:0, dur:440, tow:395};
  assert.equal(tractorPath(it, 100), null);
  let prev = -1;
  for (const m of [371, 375, 380, 385, 395, 400, 407, 412, 420]) {
    const p = tractorPath(it, m), q = voilierPose(it, m).tractor;
    assert.ok(p && Math.abs(p.x - q[0]) < 1e-9 && Math.abs(p.z - q[2]) < 1e-9, `${m}`);
    if (m <= 385) { assert.ok(p.s > prev, 'roues qui avancent'); prev = p.s; }
  }
  const b0 = boatPath(it, 100), b1 = boatPath(it, 430);
  assert.ok(!b0.afloat && b0.pose.bank > 0.5 && b0.pose.y > BOAT[1]); assert.ok(b1.afloat && b1.pose.bank < 0.01 && b1.pose.yaw !== 0);
  const sw = {n:250, kind:'sauvetage', t:0, dur:42, sz:90};
  for (const m of [4, 8, 20, 35]) { const q = buggyPath(sw, m), s = swimPose(sw, m).buggy; assert.ok(Math.abs(q.pose.x - s[0]) < 1e-9 && Math.abs(q.pose.z - s[1]) < 1e-9, `${m}`); }
  assert.ok(buggyPath(sw, 20).driving === false && buggyPath(sw, 5).driving);
  assert.equal(buggyPath(sw, 1), null);
  const h = heliPath({n:204, kind:'helico', t:0, dur:42, wz:100}, 20); assert.equal(h.y, 16);
});

function fakeApi() {
  const rec = {meshes:[], sprites:[], obstacles:[]};
  return {rec, art:{personSprite:(look) => ({pos:[0, 0, 0], h:1.7, o:{...look}, draw() {}}), splash:() => ({pos:[0, 0, 0], h:1, draw() {}}), POLICE:{}},
    actor:(k, make) => make(), sprite:(s) => rec.sprites.push(s), mesh:(m) => rec.meshes.push(m), obstacle:(b) => rec.obstacles.push(b),
    bubble() {}, overlay() {}, camHead:() => [0, 1.5, 4], day:() => 5, sound() {}, once:() => true, project, lite:() => false, flying:() => false,
    scene:{sunny:true, project, camF:500, camPos:CAMERA.pos, flying:false}};
}
// anciens sprites plats (px, h) : bateau, tracteur, hélicoptère, avion, buggy
const FLAT = [[110, 11], [52, 2.6], [72, 3.6], [30, 3], [36, 1.8]];
const flat = (rec) => rec.sprites.filter((s) => FLAT.some(([px, h]) => s.px === px && s.h === h));

test('module des incidents : voilier, tracteur, hélicoptère, avion, buggy dessinés en maillages', async () => {
  await import('../src/render/incidents.js');
  const draw = moduleOf('incidents').draw;
  const cases = [[{n:219, kind:'voilier', t:0, dur:440, tow:395}, [100, 380, 400, 430]], [{n:204, kind:'helico', t:0, dur:42, wz:100}, [5, 20, 35]],
    [{n:248, kind:'para', t:0, dur:38, turn:1}, [3, 6]], [{n:250, kind:'sauvetage', t:0, dur:42, sz:90}, [5, 20, 35]]];
  for (const [it, ms] of cases) {
    const api = fakeApi(); for (const m of ms) draw(it, m, api);
    assert.ok(api.rec.meshes.length >= ms.length * 2, `${it.kind} : ${api.rec.meshes.length} maillages`);
    assert.equal(flat(api.rec).length, 0, `${it.kind} : aucun sprite plat`);
    assert.ok(api.rec.sprites.some((s) => s.bias > 0 && s.draw), `${it.kind} : peintures`);
    assert.equal(api.rec.obstacles.length, 0, `${it.kind} : rien de garé sur la digue`);
  }
  // sans maillages (repli) : les dessins à plat
  const api = fakeApi(); delete api.mesh; draw({n:250, kind:'sauvetage', t:0, dur:42, sz:90}, 20, api);
  assert.equal(flat(api.rec).length, 1);
});

test('avion publicitaire : petit avion en 3D au loin, banderole « CITRONNADE »', () => {
  const api = fakeApi(); drawAdPlane(api, [0, 11, 30], 1);
  assert.ok(api.rec.meshes.length === 2 && api.rec.sprites.some((s) => s.text === 'CITRONNADE'));
  const w = adPlaneAt([0, 11, 30]); assert.ok(w[2] > 150 && w[1] > 30, 'repoussé au loin, à l\'échelle');
});
