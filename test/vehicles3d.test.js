// Véhicules en 3D (vehicle-kit.js) : voitures anciennes du rallye, camionnette du cirque, chariot du glacier, motos des motards,
// vélos des cyclistes, camion du marché. Chacun produit des maillages (pas de sprite plat), a ses roues, et garde une emprise
// au sol cohérente avec son gabarit et sa pose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { liteModel, faceArea, clipX, prismZ, vehiclePose, placePt, farFrom, LITE_DEPTH } from '../src/render/vehicle-kit.js';
import { builder } from '../src/render/mesh-kit.js';
import { OLDCARS, OLDCAR_STYLES, oldCarModel, oldCarPose, oldCarMeshes, oldCarDecals, oldCarWorld } from '../src/render/oldcars.js';
import { circusModel, circusPose, circusMeshes, circusDecals } from '../src/render/circus-van.js';
import { ICECART, iceCartModel, iceCartPose, iceCartMeshes, iceCartDecals } from '../src/render/icecart.js';
import { MOTO, motoModel, motoPose, motoMeshes } from '../src/render/moto3d.js';
import { BIKE, bikeModel, bikePose, bikeMeshes } from '../src/render/bike3d.js';
import { marketPose, marketMeshes, marketDecals, marketBox, MARKET } from '../src/render/market-truck.js';
import { FIRETRUCK, fireModel, firePose, fireMeshes, fireDecals, fireBox } from '../src/render/firetruck.js';
import { drawTown } from '../src/render/events-town.js';
import { drawBikers, planBikers, bikerDays } from '../src/render/bikers.js';
import { drawWeather } from '../src/render/catalog-weather.js';
import { drawCatalog, DEFS, visitDur } from '../src/render/catalog-clients.js';
import { initialState } from '../src/sim/game.js';
import { CAMERA } from '../src/render/camera.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

// projection de la caméra de jeu (même calcul que T.camera / T.project, image 960×540) : [x, y, profondeur]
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
function fakeG() {
  const texts = [];
  return {texts, fillStyle:'', strokeStyle:'', lineWidth:1, lineCap:'', globalAlpha:1, font:'', textAlign:'', textBaseline:'',
    save() {}, restore() {}, scale() {}, translate() {}, transform() {}, rotate() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    ellipse() {}, arc() {}, rect() {}, clip() {}, fill() {}, stroke() {}, fillRect() {}, measureText:(s) => ({width:s.length * 10}),
    createLinearGradient:() => ({addColorStop() {}}), fillText(s) { texts.push(s); }};
}
// emprise : le maillage posé tient dans le gabarit (longueur et largeur), centré sur la pose, posé au sol
function footprint(ms, p, LEN, WID, label, side = 0.5) {
  const b = bboxOf(ms), along = p.yaw === 0 || Math.abs(p.yaw - Math.PI) < 1e-9;
  assert.ok(along, label);
  assert.ok(b.x[1] - b.x[0] <= LEN + 0.7 && b.x[1] - b.x[0] >= LEN * 0.85, `${label} : longueur ${b.x[1] - b.x[0]}`);
  assert.ok(b.z[1] - b.z[0] <= WID + side && b.z[1] - b.z[0] >= WID * 0.8, `${label} : largeur ${b.z[1] - b.z[0]}`);
  assert.ok(Math.abs((b.x[0] + b.x[1]) / 2 - p.x) < 0.45 && Math.abs((b.z[0] + b.z[1]) / 2 - p.z) < 0.35, `${label} : centré`);
  assert.ok(b.y[0] > -0.01 && b.y[0] < 0.05, `${label} : au sol (${b.y[0]})`);
}

test('outils : découpe d\'un contour, prisme à normales extérieures, pose et sens de marche', () => {
  assert.deepEqual(clipX([[0, 0], [4, 0], [4, 2], [0, 2]], 1, 3).map(([x]) => x).sort(), [1, 1, 3, 3]);
  const b = builder(); prismZ(b, [[0, 0], [2, 0], [2, 1], [1, 0.5], [0, 1]], 0, 1, '#888888', '#888888');
  assert.equal(b.faces.length, 5 + 2); assert.ok(valid(b.mesh()));
  assert.ok(b.faces.every((f) => f.ci !== undefined), 'chaque face a son point intérieur');
  for (const dir of [-1, 1]) { const p = vehiclePose(10, dir, 7, 0.3), f = placePt(p, [1, 0, 0.5], [2, 0, 0.5]); assert.equal(Math.sign(f[0] - 10), dir); }
  assert.notEqual(vehiclePose(10, -1, 7, 0.3).roll, vehiclePose(9, -1, 7, 0.3).roll, 'roues qui tournent');
  assert.ok(farFrom(CAMERA.pos, {x:CAMERA.pos[0] + LITE_DEPTH + 1, z:CAMERA.pos[2]}) && !farFrom(CAMERA.pos, {x:0, z:4}));
});

test('voitures anciennes : carrosserie modelée, vitres, phares, quatre roues, maquette allégée au loin', () => {
  for (const style of ['roadster', 'berline', 'deuche']) {
    const K = oldCarModel(style, '#c0392b'), S = OLDCARS[style];
    assert.equal(K.parts.wheels, 4, style); assert.equal(K.wheels.length, 4);
    assert.ok(K.parts.headlights >= 2 && K.parts.flankTiles >= 6, style);
    assert.ok(K.body.faces.some((f) => f.c === '#2f4a62'), `${style} : vitres`);
    assert.ok(K.body.faces.some((f) => f.c === '#c0392b'), `${style} : couleur de la caisse`);
    assert.ok(K.body.faces.some((f) => f.e), `${style} : phares allumés`);
    for (const m of [K.body, ...K.wheels.flatMap((w) => [w.tyre, w.rim])]) assert.ok(valid(m), style);
    for (const dir of [-1, 1]) {
      const p = oldCarPose(style, 12, dir, 7.6), ms = oldCarMeshes(style, '#c0392b', p, true);
      footprint(ms, p, S.LEN, S.WID, style);
      assert.ok(faces(ms) < 650, `${style} : ${faces(ms)} faces`);
      const front = oldCarWorld(style, p, [S.LEN, 0.6, S.WID / 2]), rear = oldCarWorld(style, p, [0, 0.6, S.WID / 2]);
      assert.equal(Math.sign(front[0] - rear[0]), dir, `${style} : avant dans le sens de marche`);
    }
    assert.ok(faces(oldCarMeshes(style, '#c0392b', oldCarPose(style, 40, -1, 7.6), false, true)) < faces(oldCarMeshes(style, '#c0392b', oldCarPose(style, 40, -1, 7.6), false)), `${style} : allégée`);
    // conducteur peint derrière la vitre (ou assis dans le cabriolet)
    const ds = oldCarDecals(style, '#c0392b', oldCarPose(style, 12, -1, 7.6), project, 500, CAMERA.pos, 0);
    assert.ok(ds.length >= 1 && ds.every((d) => d.bias > 0 && d.pos.length === 3));
    for (const d of ds) d.draw(fakeG());
  }
  // le camion à tôle ondulée du défilé (truck.js) : maillages du moteur, roues comprises
  const van = oldCarMeshes('van', '#a9ada8', oldCarPose('van', 12, -1, 7.6), true);
  assert.ok(van.length <= 5 && van.every((m) => m.faces.length > 0 && m.faces.length < 400) && faces(van) > 200, 'fondu en quelques maillages de moins de 400 faces');
  assert.ok(van.every((m) => m.faces.every((f) => f.c !== '#2e9d5a')), 'volet repeint');
  assert.equal(oldCarMeshes('van', '#a9ada8', oldCarPose('van', 12, -1, 7.6), true), van, 'pose en cache');
  // très lointain (défilé : la plupart des voitures au fond) : nettement moins de faces que la maquette allégée
  for (const style of OLDCAR_STYLES) {
    const p = oldCarPose(style, 50, -1, 7.6), n = (l) => faces(oldCarMeshes(style, '#c0392b', p, false, l));
    assert.ok(n(2) < n(true) * 0.6, `${style} : ${n(2)} / ${n(true)}`);
  }
});

test('camionnette du cirque, chariot du glacier : maillages, roues, inscriptions', () => {
  const K = circusModel();
  assert.equal(K.wheels.length, 4); assert.equal(K.parts.horns, 2);
  assert.ok(K.body.faces.some((f) => f.c === '#d8312f') && K.body.faces.some((f) => f.c === '#f2c230'), 'rouge et jaune');
  for (const dir of [-1, 1]) { const p = circusPose(10, dir, 7.6); footprint(circusMeshes(p, true), p, 5.4, 1.96, 'cirque', 0.65); } // rétroviseurs compris
  const g = fakeG(); for (const d of circusDecals(circusPose(10, 1, 7.6), project, 500, CAMERA.pos)) d.draw(g);
  assert.ok(g.texts.includes('CIRQUE') && g.texts.includes('RINGER'), g.texts.join());
  const C = iceCartModel();
  assert.equal(C.parts.wheels, 2); assert.equal(C.parts.tubs, 4); assert.ok(C.parts.parasol >= 8);
  const p = iceCartPose(16, -1, 7.9), ms = iceCartMeshes(p, true);
  assert.ok(ms.every(valid));
  const b = bboxOf(ms); assert.ok(b.y[1] > 2.3, 'parasol'); assert.ok(b.x[0] > 16 - ICECART.LEN, 'guidon côté est (marchand)');
  const g2 = fakeG(); for (const d of iceCartDecals(p, project, 500, CAMERA.pos)) d.draw(g2);
  assert.ok(g2.texts.includes('GLACES'));
});

test('moto et vélo : roues fines qui tournent, cadre, guidon, emprise', () => {
  const M = motoModel('#c0392b');
  assert.equal(M.parts.wheels, 2); assert.ok(M.parts.fork === 2 && M.parts.headlights === 1 && M.parts.mirrors === 2);
  for (const dir of [-1, 1]) { const p = motoPose(8, dir, 7.8), ms = motoMeshes('#c0392b', p, true); footprint(ms, p, MOTO.LEN, MOTO.WID, 'moto'); assert.ok(ms.every(valid)); }
  const B = bikeModel('#2e7d4f');
  assert.equal(B.parts.wheels, 2); assert.ok(B.parts.tubes >= 10);
  for (const dir of [-1, 1]) { const p = bikePose(3, dir, 6), ms = bikeMeshes('#2e7d4f', p, true); footprint(ms, p, BIKE.LEN, BIKE.WID, 'vélo'); assert.ok(ms.every(valid)); }
  // roues : la jante tourne avec la position, le pneu non
  const a = bikeMeshes('#2e7d4f', bikePose(3, 1, 6), false), c = bikeMeshes('#2e7d4f', bikePose(3.3, 1, 6), false);
  const rel = (ms, k) => ms[k].verts[3].map((v, j) => v - ms[k].verts[0][j]);
  assert.notDeepEqual(rel(a, 2), rel(c, 2), 'jante'); assert.deepEqual(rel(a, 1), rel(c, 1), 'pneu');
  assert.ok(liteModel(B).wheels.every((w) => w.rim.faces.length < B.wheels[0].rim.faces.length));
  assert.ok(faceArea({verts:[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]}, {i:[0, 1, 2, 3]}) === 1);
});

test('camion du marché : maillages repeints, étal ouvert une fois garé, inscription, emprise contournée', () => {
  const drive = marketMeshes(marketPose(30, false), true), park = marketMeshes(marketPose(20, true), true);
  assert.ok(faces(drive) > 200 && faces(park) > faces(drive), 'étal ouvert');
  assert.ok(park.some((m) => m.faces.some((f) => f.c === '#d8312f')), 'cagettes de tomates');
  const box = marketBox(marketPose(20, true));
  assert.ok(box.x0 < 18 && box.x1 > 22 && box.z0 < MARKET.z && box.z1 > MARKET.z);
  const g = fakeG(); for (const d of marketDecals(marketPose(20, true), project, 500, CAMERA.pos, false)) d.draw(g);
  assert.ok(g.texts.includes(MARKET.paint.top));
});

test('camion de pompiers : cabine vitrée, coffres, échelle, gyrophares qui clignotent, emprise', () => {
  const K = fireModel();
  assert.equal(K.parts.wheels, 4); assert.ok(K.parts.lockers >= 8 && K.parts.rungs >= 10 && K.parts.headlights === 2);
  assert.ok(K.body.faces.some((f) => f.c === '#2f4a62'), 'vitres');
  for (const dir of [-1, 1]) { const p = firePose(30, dir, 6.4), ms = fireMeshes(p, 0, true); footprint(ms, p, FIRETRUCK.LEN, FIRETRUCK.WID, 'pompiers', 0.7); assert.ok(ms.every(valid)); }
  const lit = (flash) => fireMeshes(firePose(30, -1, 6.4), flash, false).at(-1).faces.filter((f) => f.e).length;
  assert.equal(lit(0), 0); assert.ok(lit(1) > 0 && lit(2) > 0);
  const box = fireBox(firePose(30, -1, 6.4)); assert.ok(box.x0 < 27 && box.x1 > 33 && box.z0 < 5.3 && box.z1 > 7.5);
  const g = fakeG(); for (const d of fireDecals(firePose(30, -1, 6.4), project, 500, CAMERA.pos)) d.draw(g);
  assert.ok(g.texts.includes('POMPIERS') && g.texts.includes('18'));
});

// api factice des modules : maillages, sprites, emprises
function fakeApi(day = 5) {
  const rec = {meshes:[], sprites:[], obstacles:[]};
  const api = {rec, art:{personSprite:(look) => ({pos:[0, 0, 0], h:1.7, o:{...look}, draw() {}}), moto() { throw new Error('sprite plat de moto'); }, motoRider() {}},
    actor:(k, make) => make(), sprite:(s) => rec.sprites.push(s), mesh:(m) => rec.meshes.push(m), obstacle:(b) => rec.obstacles.push(b),
    bubble() {}, overlay() {}, camHead:() => [0, 1.5, 4], day:() => day, sound() {}, once:() => true, project, lite:() => false,
    scene:{sunny:true, project, camF:500, camPos:CAMERA.pos, camille:{pos:[0, 0, 0]}, flying:false}, pos:{SPOT:[0.55, 3.15], LANE:5.8, LEFT:-12, TRUCK_PARK:[24, 7]}};
  return api;
}

test('modules : rallye, cirque, glacier, motards, cyclistes et marché dessinés en maillages', () => {
  const town = (it, ms) => { const api = fakeApi(); for (const m of ms) drawTown(it, m, api); return api.rec; };
  const cars = ['roadster', 'berline', 'van', 'deuche'].map((style) => ({style, color:'#1f3a6e'}));
  const r = town({n:239, kind:'rallye', t:0, dur:40, cars}, [12, 14, 16]);
  assert.ok(r.meshes.length > 20 && r.sprites.some((s) => s.bias > 0), 'voitures et conducteurs');
  const c = town({n:211, kind:'cirque', t:0, dur:30}, [6, 8]);
  assert.ok(c.meshes.length >= 9 && c.sprites.some((s) => s.text === 'CIRQUE RINGER'));
  const gl = town({n:68, kind:'glacier', t:30, dur:570}, [60]);
  assert.ok(gl.meshes.length >= 5 && gl.obstacles.length === 1 && gl.sprites.some((s) => s.text === 'GLACES'));
  // motards : un jour de motards ; motos en 3D, aucun sprite plat
  let it = null;
  for (let seed = 1; seed < 40 && !it; seed++) { const s = initialState(seed), d = bikerDays(seed, s.weather)[0]; if (d) it = planBikers(d, {...s, day:d}); }
  const api = fakeApi(); for (const m of [2, it.dur / 2, it.dur - 2]) drawBikers(it, m, api);
  assert.ok(api.rec.meshes.length >= it.count * 5);
  // cyclistes : vélo poussé ou posé, en maillages
  const def = DEFS.find((d) => d.id === 'cyclistes'), steps = [{who:'v', text:'a'}, {who:'c', text:'b'}];
  const cy = {n:10, def:'cyclistes', people:[...def.people ?? ['cyclist', 'cyclist']], steps, t:0};
  cy.dur = visitDur(cy.people.length, steps);
  const ac = fakeApi(); for (const m of [3, cy.dur / 2, cy.dur - 3]) drawCatalog(cy, m, ac);
  assert.ok(ac.rec.meshes.length >= 3, `${ac.rec.meshes.length} maillages`);
  // marché : camion 3D, emprise posée une fois garé
  const am = fakeApi(); for (const m of [10, 40]) drawWeather({n:230, kind:'w230', t:0, dur:250}, m, am);
  assert.ok(am.rec.meshes.length > 40 && am.rec.obstacles.length === 1 && am.rec.sprites.some((s) => s.text === MARKET.paint.top));
});
