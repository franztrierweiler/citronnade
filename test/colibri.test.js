import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLIBRI, colibriModel, colibriPose, colibriMeshes, colibriDecals, colibriWorld, visibleSide } from '../src/render/colibri.js';
import { drawWeather } from '../src/render/catalog-weather.js';
import { CAMERA } from '../src/render/camera.js';

// projection de test : vue depuis la caméra de jeu, simple perspective vers +z
const project = (p) => { const z = p[2] - CAMERA.pos[2]; return z > 0.05 ? [480 + 500 * (p[0] - CAMERA.pos[0]) / z, 270 - 500 * (p[1] - CAMERA.pos[1]) / z, z] : null; };
function fakeG() {
  const texts = [];
  const g = {texts, fillStyle:'', strokeStyle:'', lineWidth:1, lineCap:'', globalAlpha:1, font:'', textAlign:'', textBaseline:'',
    save() {}, restore() {}, scale() {}, translate() {}, transform() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    ellipse() {}, rect() {}, clip() {}, fill() {}, stroke() {}, fillRect() {}, measureText:(s) => ({width:s.length * 10}),
    createLinearGradient:() => ({addColorStop() {}}), fillText(s) { texts.push(s); }};
  return g;
}

test('maquette : cabine vitrée, phares, rétroviseurs, quatre roues à jantes, ombre', () => {
  const K = colibriModel();
  assert.equal(K.parts.wheels, 4); assert.equal(K.rims.length, 4); assert.equal(K.parts.mirrors, 2);
  assert.ok(K.parts.headlights >= 4 && K.parts.flankTiles >= 20);
  assert.ok(K.body.faces.some((f) => f.c === '#2f4a62'), 'vitres');
  assert.ok(K.body.faces.some((f) => f.c === '#e8741a'), 'bande orange');
  const faces = colibriMeshes(colibriPose(14, -1), true).reduce((s, m) => s + m.faces.length, 0);
  assert.ok(faces < 600, `budget : ${faces} faces`);
  for (const m of [K.body, ...K.wheels, ...K.rims.map((r) => r.mesh)]) for (const f of m.faces) assert.ok(f.i.every((i) => m.verts[i]), 'indices valides');
});

test('sens de marche : l\'avant est du côté où elle roule ; roues qui tournent', () => {
  for (const dir of [-1, 1]) {
    const p = colibriPose(14, dir), front = colibriWorld(p, [COLIBRI.LEN, 1, COLIBRI.WID / 2]), rear = colibriWorld(p, [0, 1, COLIBRI.WID / 2]);
    assert.ok(Math.sign(front[0] - rear[0]) === dir, `dir ${dir}`);
    assert.ok(Math.abs((front[0] + rear[0]) / 2 - 14) < 1e-9 && Math.abs(front[2] - COLIBRI.Z) < 1e-9);
  }
  assert.notEqual(colibriPose(14, -1).roll, colibriPose(13, -1).roll);
  // vers −x (n° 189), le côté conducteur (z = WID) regarde la caméra de jeu
  assert.equal(visibleSide(colibriPose(14, -1), CAMERA.pos), 'W');
});

test('logo « COLIBRI » écrit en vrai texte, lisible dans les deux sens', () => {
  for (const dir of [-1, 1]) {
    const ds = colibriDecals(colibriPose(14, dir), project, 500, CAMERA.pos, true), g = fakeG();
    for (const s of ds) s.draw(g);
    assert.ok(g.texts.includes('COLIBRI'), g.texts.join());
    assert.equal(ds[0].text, 'COLIBRI');
    assert.ok(ds.every((s) => s.bias > 0 && s.pos.length === 3));
  }
  // vers −x, l'avant regarde la caméra : pare-brise peint (chauffeur au volant)
  assert.equal(colibriDecals(colibriPose(14, -1), project, 500, CAMERA.pos).length, 3);
});

test('n° 189 : la camionnette arrive par l\'est, se gare en x = 14, repart vers l\'ouest', () => {
  const meshes = [], sprites = [];
  const scene = {sunny:true, project, camF:500, camPos:CAMERA.pos};
  const api = {art:{personSprite:() => ({o:{}, h:1.6, pos:[0, 0, 0]})}, day:() => 7, actor:(k, make) => make(), scene,
    sprite:(s) => sprites.push(s), mesh:(m) => meshes.push(m), bubble() {}, camHead:() => [0, 1.5, 4], sound() {}, once:() => true, pos:{TRUCK_PARK:[24, 7]}};
  const centre = (m) => { meshes.length = 0; sprites.length = 0; drawWeather({n:189, kind:'w189', t:0, dur:70, visit:12, press:false}, m, api);
    const xs = meshes[0].verts.map((v) => v[0]); return (Math.min(...xs) + Math.max(...xs)) / 2; };
  const x0 = centre(0), x7 = centre(7), xp = centre(30), x63 = centre(63);
  assert.ok(x0 > 40 && x7 < x0 && x7 > 14, `${x0} ${x7}`);
  assert.ok(Math.abs(xp - 14) < 0.2, `garée : ${xp}`);
  assert.ok(x63 < 14);
  assert.ok(sprites.some((s) => s.text === 'COLIBRI'));
});
