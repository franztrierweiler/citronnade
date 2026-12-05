// Véhicules routiers en 3D : voitures modernes et remorque à bateau (car3d.js), camping-car (camper3d.js), autocar
// (coach3d.js), trottinette et poussette (small3d.js) ; dessin par les modules (grands départs, colonie, course cycliste,
// bout est de la digue, scènes de la vie) en maillages, sans sprite plat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { liteModel } from '../src/render/vehicle-kit.js';
import { CARS, CAR_STYLES, carModel, carPose, carMeshes, carDecals, carWorld, carBox, trailerModel, TRAILER, zForward, flankGrid, clipY } from '../src/render/car3d.js';
import { CAMPER, camperModel, camperPose, camperMeshes, camperDecals, camperBox } from '../src/render/camper3d.js';
import { COACH, coachModel, coachPose, coachMeshes, coachDecals, coachBox } from '../src/render/coach3d.js';
import { SCOOTER, scooterModel, scooterPose, scooterMeshes, PRAM, pramModel, pramPose, pramMeshes, babyDecal } from '../src/render/small3d.js';
import { builder, GLASS } from '../src/render/mesh-kit.js';
import { CAMERA } from '../src/render/camera.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
if (!globalThis.CAM?.P3) for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const { drawBeach } = await import('../src/render/events-beach.js');
const { drawEast, eastCar, eastTrailer } = await import('../src/render/east-art.js');
const { eastPose, planEast } = await import('../src/render/east.js');
const { drawLife, lifeItem } = await import('../src/render/catalog-life.js');
const { initialState } = await import('../src/sim/game.js');
const { createRng } = await import('../src/sim/rng.js');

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
    ellipse() {}, arc() {}, rect() {}, clip() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, drawImage() {}, measureText:(s) => ({width:s.length * 10}),
    createLinearGradient:() => ({addColorStop() {}}), fillText(s) { texts.push(s); }};
}
// emprise : le maillage posé tient dans le gabarit, centré sur la pose, posé au sol
function footprint(ms, p, LEN, WID, label, side = 0.5, long = 0.7) {
  const b = bboxOf(ms);
  assert.ok(b.x[1] - b.x[0] <= LEN + long && b.x[1] - b.x[0] >= LEN * 0.9, `${label} : longueur ${b.x[1] - b.x[0]}`);
  assert.ok(b.z[1] - b.z[0] <= WID + side && b.z[1] - b.z[0] >= WID * 0.85, `${label} : largeur ${b.z[1] - b.z[0]}`);
  assert.ok(Math.abs((b.x[0] + b.x[1]) / 2 - p.x) < 0.5 && Math.abs((b.z[0] + b.z[1]) / 2 - p.z) < 0.35, `${label} : centré`);
  assert.ok(b.y[0] > -0.01 && b.y[0] < 0.05, `${label} : au sol (${b.y[0]})`);
}
// la jante tourne avec la position, le pneu non (maillages 1 et 2 : pneu et jante de la première roue)
function wheelsTurn(meshesAt, label) {
  const a = meshesAt(10), c = meshesAt(10.3), rel = (ms, k) => ms[k].verts[3].map((v, j) => v - ms[k].verts[0][j]);
  assert.notDeepEqual(rel(a, 2), rel(c, 2), `${label} : jante`); assert.deepEqual(rel(a, 1), rel(c, 1), `${label} : pneu`);
}

test('grille de flanc : cases coplanaires, fusion des voisines de même couleur, coupure aux roues', () => {
  const b = builder(), sq = [[0, 0], [4, 0], [4, 2], [0, 2]];
  const n = flankGrid(b, sq, [0, 1, 2, 3, 4], [0, 1, 2], (x, y) => (y > 1 && x > 1 && x < 2 ? GLASS : '#888888'), 0, b.v([0, 0, 1]), [3], 10);
  assert.equal(n, 2 + 4); // bas : deux carreaux (coupure en x = 3) ; haut : gris, vitre, gris, gris
  assert.ok(b.faces.some((f) => f.c === GLASS));
  assert.deepEqual(clipY(sq, 0.5, 1.5).map(([, y]) => y).sort(), [0.5, 0.5, 1.5, 1.5]);
});

test('voitures modernes : caisse, vitres, phares, quatre roues qui tournent, conducteur et inscription peints', () => {
  for (const style of CAR_STYLES) {
    const S = CARS[style], K = carModel(style, '#2e7d4f');
    assert.equal(K.parts.wheels, 4); assert.equal(K.wheels.length, 4);
    assert.ok(K.parts.headlights === 2 && K.parts.mirrors === 2 && K.parts.flankTiles >= 12, style);
    assert.ok(K.body.faces.some((f) => f.c === GLASS) && K.body.faces.some((f) => f.c === '#2e7d4f') && K.body.faces.some((f) => f.e), style);
    for (const m of [K.body, ...K.wheels.flatMap((w) => [w.tyre, w.rim])]) assert.ok(valid(m), style);
    for (const dir of [-1, 1]) {
      const p = carPose(style, 12, dir, -6.4), ms = carMeshes(style, '#2e7d4f', p, true);
      footprint(ms, p, S.LEN, S.WID, style);
      assert.ok(faces(ms) < 500, `${style} : ${faces(ms)} faces`);
      const front = carWorld(style, p, [S.LEN, 0.6, S.WID / 2]), rear = carWorld(style, p, [0, 0.6, S.WID / 2]);
      assert.equal(Math.sign(front[0] - rear[0]), dir, `${style} : avant dans le sens de marche`);
    }
    wheelsTurn((x) => carMeshes(style, '#2e7d4f', carPose(style, x, 1, 6), false), style);
    assert.ok(faces(carMeshes(style, '#2e7d4f', carPose(style, 40, 1, 6), false, true)) < faces(carMeshes(style, '#2e7d4f', carPose(style, 40, 1, 6), false)), `${style} : allégée`);
    const box = carBox(style, carPose(style, 12, -1, 6)); assert.ok(box.x0 < 12 - S.LEN / 2 + 0.01 && box.x1 > 12 + S.LEN / 2 - 0.01 && box.z0 < 6 - S.WID / 2 && box.z1 > 6 + S.WID / 2);
    const g = fakeG(), ds = carDecals(style, carPose(style, 12, -1, 7.6), project, 500, CAMERA.pos, 1, {text:'ASSISTANCE'});
    assert.ok(ds.length >= 2 && ds.every((d) => d.bias > 0 && d.pos.length === 3));
    for (const d of ds) d.draw(g);
    assert.ok(g.texts.includes('ASSISTANCE'));
  }
});

test('vélos sur le toit ou à l\'arrière, gyrophare, attelage ; remorque à bateau', () => {
  const bare = carModel('break', '#ffffff'), roof = carModel('break', '#ffffff', {bikes:'roof'}), back = carModel('citadine', '#ffffff', {bikes:'back'});
  assert.equal(roof.parts.bikes, 2); assert.equal(back.parts.bikes, 2);
  assert.ok(roof.body.faces.length > bare.body.faces.length + 100);
  const hb = (K) => bboxOf([K.body]);
  assert.ok(hb(roof).y[1] > CARS.break.roof + 0.9, 'vélos debout sur le toit');
  assert.ok(hb(back).x[0] < -0.4, 'vélos derrière le hayon');
  const beacon = carModel('citadine', '#ffffff', {beacon:true});
  assert.ok(beacon.body.faces.filter((f) => f.e).length > bare.body.faces.filter((f) => f.e).length, 'gyrophare allumé');
  const T2 = trailerModel();
  assert.equal(T2.parts.wheels, 2); assert.ok(T2.parts.rollers >= 4 && T2.parts.lights === 2);
  assert.ok(valid(T2.body));
  // repère « avant vers +z » d'east.js : longueur le long de z, centrée
  const z = bboxOf(zForward(T2, TRAILER.LEN, TRAILER.WID));
  assert.ok(Math.abs(z.z[1] - z.z[0] - TRAILER.LEN) < 0.3 && Math.abs(z.z[0] + z.z[1]) < 0.3 && z.x[1] - z.x[0] < TRAILER.WID + 0.2);
  const zr = bboxOf(zForward(carModel('break', '#2e7d4f', {hitch:true}), CARS.break.LEN, CARS.break.WID));
  assert.ok(zr.z[1] > 2.2 && zr.z[0] < -2.3, 'voiture le long de z');
});

test('camping-car et autocar : cellule, baies, roues, inscriptions, chauffeur, emprise', () => {
  const C = camperModel('#2a6fb5', true);
  assert.equal(C.parts.wheels, 4); assert.equal(C.parts.windows, 6); assert.equal(C.parts.bikes, 2);
  assert.ok(C.body.faces.some((f) => f.c === '#2a6fb5') && C.body.faces.some((f) => f.c === GLASS));
  for (const dir of [-1, 1]) { const p = camperPose(5, dir, -6.4), ms = camperMeshes('#2a6fb5', p, true, false, false); footprint(ms, p, CAMPER.LEN, CAMPER.WID, 'camping-car', 0.6, 0.8); assert.ok(ms.every(valid)); }
  wheelsTurn((x) => camperMeshes('#2a6fb5', camperPose(x, 1, -6), false), 'camping-car');
  const g = fakeG(); for (const d of camperDecals('#2a6fb5', camperPose(5, 1, 6), project, 500, CAMERA.pos)) d.draw(g);
  assert.ok(g.texts.includes('Les Escapades'));
  assert.ok(camperBox(camperPose(5, 1, 6)).x1 - camperBox(camperPose(5, 1, 6)).x0 > CAMPER.LEN);
  const K = coachModel('#2a6fb5');
  assert.equal(K.parts.wheels, 4); assert.ok(K.parts.windows >= 14 && K.parts.mirrors === 2 && K.parts.headlights === 2);
  for (const dir of [-1, 1]) { const p = coachPose(-22, dir, -10.2), ms = coachMeshes('#2a6fb5', p, true); footprint(ms, p, COACH.LEN, COACH.WID, 'autocar', 0.6, 0.8); assert.ok(ms.every(valid)); }
  wheelsTurn((x) => coachMeshes('#2a6fb5', coachPose(x, -1, -6), false), 'autocar');
  const g2 = fakeG(); for (const d of coachDecals(coachPose(-22, -1, 7), project, 500, CAMERA.pos)) d.draw(g2);
  assert.ok(g2.texts.includes('COLONIE DE VACANCES') && g2.texts.includes('Cars du Bocage'), g2.texts.join());
  assert.ok(coachBox(coachPose(-22, -1, -10.2)).z0 < -10.2 - COACH.WID / 2);
  assert.ok(liteModel(K).body.faces.length < K.body.faces.length);
});

test('trottinette et poussette : roues qui tournent, guidon, nacelle et capote, bébé peint', () => {
  const S = scooterModel(); assert.equal(S.parts.wheels, 2); assert.equal(S.parts.grips, 2);
  for (const dir of [-1, 1]) { const p = scooterPose(2, dir, 5), ms = scooterMeshes(p, true); footprint(ms, p, SCOOTER.LEN, SCOOTER.WID, 'trottinette', 0.1, 0.1); assert.ok(ms.every(valid)); }
  const P = pramModel(); assert.equal(P.parts.wheels, 4); assert.ok(P.parts.hood >= 4);
  for (const dir of [-1, 1]) { const p = pramPose(2, dir, 5), ms = pramMeshes(p, true); footprint(ms, p, PRAM.LEN, PRAM.WID, 'poussette', 0.1, 0.1); assert.ok(ms.every(valid)); }
  wheelsTurn((x) => pramMeshes(pramPose(x, 1, 5), false), 'poussette');
  const d = babyDecal(pramPose(2, 1, 5), project, 500, true); assert.ok(d.bias > 0); d.draw(fakeG());
});

// api factice des modules : maillages, sprites (les sprites plats des anciens dessins sont refusés)
function fakeApi(day = 5) {
  const rec = {meshes:[], sprites:[], obstacles:[]};
  const api = {rec, art:{personSprite:(look) => ({pos:[0, 0, 0], h:1.7, o:{...look}, draw() {}}), moto() { throw new Error('sprite plat de moto'); }, motoRider() {}, splash:() => ({draw() {}})},
    actor:(k, make) => make(), sprite:(s) => rec.sprites.push(s), mesh:(m) => rec.meshes.push(m), obstacle:(b) => rec.obstacles.push(b),
    bubble() {}, say() {}, overlay() {}, camHead:() => [0, 1.5, 4], day:() => day, sound() {}, once:() => true, project, lite:() => false, flying:() => true,
    scene:{sunny:true, project, camF:500, camPos:CAMERA.pos, camille:{pos:[0, 0, 0]}, flying:true}, pos:{SPOT:[0.55, 3.15], LANE:5.8, LEFT:-12, TRUCK_PARK:[24, 7]}};
  return api;
}
// un sprite de véhicule plat (ancien dessin) mesure plus de 1,2 m ; une peinture dans un plan a h = px = 1 ; une personne a .o
const flat = (rec) => rec.sprites.filter((s) => !s.o && !(s.h === 1 && s.px === 1) && s.h > 1.2);

test('modules : grands départs, autocar de la colonie, course cycliste en maillages', () => {
  const vehicles = [{at:0, kind:'auto', color:'#c0392b', bikes:true, dir:-1}, {at:2, kind:'campingcar', color:'#2a6fb5', bikes:true, dir:1}, {at:4, kind:'auto', color:'#f2f2f2', bikes:true, dir:-1}];
  const a = fakeApi(); for (const m of [10, 20]) drawBeach({n:223, kind:'traffic', t:0, dur:110, vehicles, says:[{who:'c', text:'x'}]}, m, a);
  assert.ok(a.rec.meshes.length >= 3 * 2 * 9, `${a.rec.meshes.length} maillages`); assert.deepEqual(flat(a.rec), []);
  const c = fakeApi(); drawBeach({n:231, kind:'colonyEve', t:0, dur:60, kids:4, bags:['#e23b2e', '#3a7bd5', '#f2c230', '#2e9d5a'], says:[{text:'a'}, {text:'b'}, {text:'c'}]}, 8, c);
  assert.ok(c.rec.meshes.length >= 9 && c.rec.sprites.some((s) => s.text === 'COLONIE DE VACANCES')); assert.deepEqual(flat(c.rec), []);
  const riders = Array.from({length:12}, (_, i) => ({d:20 + i * 2, z:-8.5 + (i % 3) * 0.6, jersey:['#e23b2e', '#3a7bd5', '#f2c230'][i % 3]}));
  const crowd = Array.from({length:6}, (_, i) => ({x:-20 + i * 6, shirt:'#3a7bd5'}));
  const k = fakeApi(); drawBeach({n:245, kind:'cycling', t:0, dur:170, passes:[10, 120], riders, crowd}, 10 + 100 / 6, k); // tête de course en x = 0
  assert.ok(k.rec.meshes.length >= 2 * 5 + riders.length, `${k.rec.meshes.length} maillages`);
  assert.ok(k.rec.sprites.filter((s) => s.h === 1 && s.px === 1).length >= riders.length + 2, 'coureurs et motards peints');
  assert.deepEqual(flat(k.rec), []);
});

test('bout est : voiture et remorque à bateau en 3D', () => {
  const it = planEast(1, initialState(7)).find((x) => x.sub === 'boat');
  const p = eastPose(it, 22);
  assert.ok(p.cars.length === 1 && p.trailers.length === 1);
  const car = eastCar(p.cars[0], {camPos:[p.cars[0].x, 5, p.cars[0].z + 8]}), tr = eastTrailer(p.trailers[0], {camPos:CAMERA.pos});
  assert.ok(car.length === 9 && faces(car) > 150 && car.every(valid), 'caisse et quatre roues');
  assert.ok(tr.length >= 5 && tr.every(valid));
  const b = bboxOf(car); assert.ok(Math.hypot(b.x[1] - b.x[0], b.z[1] - b.z[0]) > 4.2 && b.y[1] > 1.4, 'gabarit');
  const scene = {project:(q) => [480, 270, 10], camPos:[60, 10, -10], camF:500};
  const rec = []; drawEast(it, 22, {scene, mesh:(m) => rec.push(m), sprite() {}, actor:(k, make) => make(), say() {}});
  assert.ok(rec.length >= 9 + 5, `${rec.length} maillages`);
});

test('scènes de la vie : trottinettes et poussette en maillages', () => {
  const r = createRng(3);
  for (const n of [25, 29]) {
    const it = lifeItem(n, r, 12, 0), api = fakeApi(); api.flying = () => false; api.scene.flying = false;
    for (const m of [6, 18]) drawLife(it, m, api);
    assert.ok(api.rec.meshes.length >= 5, `${n} : ${api.rec.meshes.length} maillages`);
  }
});
