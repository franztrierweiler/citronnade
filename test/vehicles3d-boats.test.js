// Bateaux et véhicules de la plage en 3D (boat3d.js, sweeper3d.js, wedding.js) : canot des sauveteurs (n° 88), bateau de
// pêche (n° 154), ferry (n° 153), bateau de la procession, vedette du comité de course, canot et bateau de pêche du bout est,
// cortège de mariage (n° 169), balayeuse (n° 180). Maillages valides (pas de sprite plat), coque posée sur l'eau et dans
// son gabarit, houle, sillage, brosses et roues qui tournent, peintures dans le plan des faces, emprise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { BOATS, BOAT_KINDS, boatModel, boatPose, placeBoat, boatMeshes, boatWorld, boatFar, wakeMesh, station, eastBoatMesh, festoonMesh,
  committeeFlags, flankText, deckCrew, cabinPilot } from '../src/render/boat3d.js';
import { SWEEPER, sweeperModel, sweeperPose, sweeperMeshes, sweeperDecals, sweeperBox, brushAt } from '../src/render/sweeper3d.js';
import { WEDDING_CARS, weddingPose, weddingMeshes, weddingDecals, weddingDeco, cansMesh } from '../src/render/wedding.js';
import { CAMERA } from '../src/render/camera.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
if (!globalThis.CAM?.P3) for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
await import('../src/render/modules.js');
const { moduleOf } = await import('../src/render/registry.js');
const { drawCatalog } = await import('../src/render/catalog-beach.js');
const { drawWeather } = await import('../src/render/catalog-weather.js');
const { drawTown } = await import('../src/render/events-town.js');
const { eastMeshes } = await import('../src/render/east-art.js');

// projection de la caméra de jeu (comme test/vehicles3d.test.js), et d'une caméra de drone au-dessus de la mer
const projector = (pos, target, fov) => {
  const [px, py, pz] = pos, d = target.map((v, i) => v - pos[i]);
  const yaw = Math.atan2(d[0], d[2]), pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])), f = 480 / Math.tan(fov * Math.PI / 360);
  return ([x, y, z]) => {
    const dx = x - px, dy = y - py, dz = z - pz, x1 = dx * Math.cos(yaw) - dz * Math.sin(yaw), z1 = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const y2 = dy * Math.cos(pitch) - z1 * Math.sin(pitch), z2 = dy * Math.sin(pitch) + z1 * Math.cos(pitch);
    return z2 < 0.05 ? null : [480 + f * x1 / z2, 270 - f * y2 / z2, z2];
  };
};
const project = projector(CAMERA.pos, CAMERA.target, CAMERA.fov);
const valid = (m) => m.faces.length > 0 && m.faces.every((f) => f.i.length >= 3 && f.i.every((i) => m.verts[i]) && (f.ci === undefined || m.verts[f.ci]));
// boîte des sommets des faces (les points intérieurs ci ne comptent pas)
const bbox = (ms) => { const v = ms.flatMap((m) => m.faces.flatMap((f) => f.i.map((i) => m.verts[i]))), ax = (k) => [Math.min(...v.map((p) => p[k])), Math.max(...v.map((p) => p[k]))]; return {x:ax(0), y:ax(1), z:ax(2)}; };
function fakeG() {
  const texts = [];
  return {texts, fillStyle:'', strokeStyle:'', lineWidth:1, lineCap:'', globalAlpha:1, font:'', textAlign:'', textBaseline:'',
    save() {}, restore() {}, scale() {}, translate() {}, transform() {}, rotate() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    ellipse() {}, arc() {}, rect() {}, clip() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, measureText:(s) => ({width:s.length * 10}),
    createLinearGradient:() => ({addColorStop() {}}), fillText(s) { texts.push(s); }};
}
const paint = (sprites) => { const g = fakeG(); for (const s of sprites) s.draw(g); return g.texts; };
// api factice des modules : maillages, sprites, emprises ; caméra au choix
function fakeApi(cam = {pos:CAMERA.pos, target:CAMERA.target, fov:CAMERA.fov}) {
  const pr = projector(cam.pos, cam.target, cam.fov), rec = {meshes:[], sprites:[], obstacles:[]};
  const api = {rec, art:{personSprite:(look) => ({pos:[0, 0, 0], h:1.7, o:{...look}, draw() {}}), gull:(pos) => ({pos, px:6, h:0.3, gull:true, draw() {}})},
    actor:(k, make) => make(), sprite:(s) => rec.sprites.push(s), mesh:(m) => rec.meshes.push(m), obstacle:(b) => rec.obstacles.push(b),
    bubble() {}, overlay() {}, camHead:() => [0, 1.5, 4], day:() => 5, sound() {}, once:() => false, project:pr, lite:() => false, flying:() => !!cam.drone,
    scene:{sunny:true, project:pr, camF:500, camPos:cam.pos, camille:{pos:[0, 0, 0]}, flying:!!cam.drone}, pos:{SPOT:[0.55, 3.15], LANE:5.8, LEFT:-12, TRUCK_PARK:[24, 7]}};
  return api;
}
const droneOver = (x, z, d = 30) => ({pos:[x - 9, 8, z - d], target:[x, -2, z], fov:55, drone:true});

test('coques : maillages valides, posées à la flottaison, dans leur gabarit, étrave relevée ; maquette allégée', () => {
  for (const k of BOAT_KINDS) {
    const K = boatModel(k), S = BOATS[k], b = bbox([K.body]);
    assert.ok(valid(K.body), k);
    assert.ok(K.body.faces.length >= 60, `${k} : ${K.body.faces.length} faces`);
    assert.ok(K.lite.faces.length <= K.body.faces.length && K.lite.faces.length > 20, `${k} allégée`);
    assert.ok(b.z[0] > -0.5 && b.z[1] < S.WID + 0.5, `${k} : largeur ${b.z}`);
    assert.ok(b.x[1] <= S.LEN + 0.3 && b.x[1] - b.x[0] >= S.LEN * 0.95, `${k} : longueur ${b.x}`);
    assert.ok(Math.abs(b.y[0] + S.draft) < 0.6 * S.LEN / 6 + 0.01, `${k} : fond à ${b.y[0]}`);
    assert.ok(station(S, 1).ys > station(S, 0.3).ys, `${k} : étrave relevée`);
  }
  // cabines vitrées, mâts, bastingage, moteur
  assert.ok(boatModel('fishing').body.faces.some((f) => f.c === '#2f4a62') && boatModel('fishing').parts.masts >= 2 && boatModel('fishing').parts.rail);
  assert.ok(boatModel('rescue').parts.tubes >= 10 && boatModel('rescue').parts.motor && boatModel('committee').parts.cabin);
  assert.ok(boatModel('ferry').parts.decks === 3 && boatModel('ferry').parts.funnel);
});

test('houle : roulis et tangage autour du milieu, sens de marche, sillage seulement en route', () => {
  const S = BOATS.fishing, flat = boatPose(10, -2.55, 100, 1, 0, 0), p = boatPose(10, -2.55, 100, -1, 1.3, 1);
  assert.equal(flat.roll, 0); assert.equal(p.yaw, Math.PI); assert.ok(Math.abs(p.roll) > 0.01);
  const c = placeBoat({verts:[[S.LEN / 2, 0, S.WID / 2]], faces:[]}, p, S).verts[0];
  assert.ok(Math.abs(c[0] - 10) < 1e-9 && Math.abs(c[2] - 100) < 1e-9 && Math.abs(c[1] - (-2.55 + p.heave)) < 1e-9, 'pivot au milieu, à la flottaison');
  const bow = boatWorld('fishing', p, [S.LEN, 0, S.WID / 2]);
  assert.ok(bow[0] < 10, 'étrave vers −x quand dir = −1');
  assert.equal(boatMeshes('fishing', flat).length, 1);
  const moving = boatMeshes('fishing', flat, {speed:0.6});
  assert.equal(moving.length, 2);
  const w = bbox([moving[0]]); assert.ok(w.x[0] < 10 - S.LEN && Math.abs(w.y[0] - (-2.55 + 0.04)) < 1e-6, 'sillage derrière, à plat sur l\'eau');
  assert.ok(bbox([wakeMesh(S, 1)]).x[0] < bbox([wakeMesh(S, 0.2)]).x[0], 'sillage plus long à pleine vitesse');
  assert.ok(boatFar('ferry', CAMERA.pos, boatPose(0, -2.55, 400, 1)) && !boatFar('rescue', CAMERA.pos, boatPose(0, -2.55, 20, 1)));
});

test('peintures dans le plan du flanc : nom, immatriculation, équipage, pilote ; pavois, pavillons', () => {
  const cam = droneOver(30, 120), pr = projector(cam.pos, cam.target, cam.fov), p = boatPose(30, -2.55, 120, -1, 0.5);
  const d = flankText('fishing', p, pr, 500, cam.pos, [{x:10.2, text:'CN 154', size:42, w:1.8}]);
  assert.equal(d[0].text, 'CN 154'); assert.deepEqual(paint(d), ['CN 154']);
  const o = station(BOATS.fishing, 10.2 / 12), near = boatWorld('fishing', p, [10.2, (o.ys + o.yc) / 2, BOATS.fishing.WID / 2 + (o.w + o.wc) / 2]), side = d[0].pos; // flanc z = WID, tourné vers la caméra
  assert.ok(Math.hypot(side[0] - near[0], side[1] - near[1], side[2] - near[2]) < 0.8, 'peinture sur le flanc');
  assert.equal(deckCrew('rescue', p, pr, 500, [{x:3, y:0.3, look:{}}]).length, 1);
  assert.ok(cabinPilot('fishing', p, pr, 500, cam.pos, {xa:7.5, xb:8.2, yw0:2.4, yw1:3, z0:1.15, z1:3.05}, {}).draw);
  assert.ok(valid(festoonMesh()) && festoonMesh().faces.length > 30);
  assert.ok(committeeFlags(true).faces.length > committeeFlags(false).faces.length);
});

test('modules : sauveteurs, pêche, ferry, procession, comité de course en maillages (aucun sprite plat)', () => {
  const only = (rec) => rec.sprites.every((s) => s.px === 1 || s.gull || s.o);  // peintures (decal), goélands, personnages
  const a = fakeApi(droneOver(14, 88, 26)); drawWeather({n:88, kind:'w88', side:1, t:0, dur:30}, 12, a);
  assert.ok(a.rec.meshes.length >= 3 && only(a.rec), 'canot des sauveteurs');
  assert.ok(paint(a.rec.sprites.filter((s) => s.text)).includes('SAUVETAGE'));
  const f = fakeApi(droneOver(38, 128, 34)); drawCatalog({n:154, x:10, z:128, t:0, dur:70}, 30, f);
  assert.ok(f.rec.meshes.length >= 2 && only(f.rec) && f.rec.sprites.some((s) => s.text === 'CN 154'), 'bateau de pêche');
  const fe = fakeApi(); drawCatalog({n:153, z:220, dir:1, t:0, dur:130}, 60, fe);
  assert.ok(fe.rec.meshes.length >= 2 && fe.rec.sprites.length === 0, 'ferry au loin : maquette allégée, sans peinture');
  assert.ok(bbox(fe.rec.meshes).x[1] - bbox(fe.rec.meshes).x[0] > 100);
  const pc = fakeApi(droneOver(9, 74)); drawTown({n:181, kind:'procession', t:0, dur:62}, 22, pc);
  const boat = pc.rec.meshes.filter((m) => m.faces.some((fc) => fc.c === '#3f8f3a'));
  assert.ok(boat.length >= 1 && pc.rec.sprites.some((s) => s.text === 'STELLA MARIS'), 'bateau pavoisé de la procession');
  const rg = fakeApi(droneOver(28, 114, 16)); moduleOf('events-beach').draw({n:236, kind:'regatta', t:0, dur:360, startAt:20, boats:[], crowd:[], says:[{text:'a'}]}, 5, rg);
  assert.ok(rg.rec.meshes.length >= 2 && rg.rec.sprites.some((s) => s.text === 'COMITÉ DE COURSE'), 'vedette du comité');
});

test('bout est de la digue : canot et bateau de pêche à coque à bouchain, quille au sol, étrave vers +z', () => {
  const K = eastMeshes(), d = K.dinghyOf('#2a6fb5'), b = bbox([d]);
  assert.ok(valid(d) && d.faces.length > 60 && valid(K.fishing));
  assert.ok(Math.abs(b.y[0]) < 1e-9 && b.z[1] > 2 && b.z[0] > -2.5 && b.x[1] - b.x[0] < 1.9);
  assert.ok(d.faces.some((f) => f.c === '#2a6fb5'));
  assert.deepEqual(bbox([eastBoatMesh('smallFishing')]).y[0], 0);
});

test('balayeuse : brosses qui tournent, roues, gyrophare qui clignote, peintures, emprise ; dessinée en maillages', () => {
  const K = sweeperModel(), p = sweeperPose(5, 1, -5.2);
  assert.ok(valid(K.body) && K.wheels.length === 4 && K.brushes.length === 2);
  const b0 = brushAt(K.brushes[0], 0).verts, b1 = brushAt(K.brushes[0], 1).verts;
  assert.ok(b0.some((v, i) => Math.hypot(v[0] - b1[i][0], v[2] - b1[i][2]) > 0.1), 'brosse tournée');
  assert.ok(b0.every((v, i) => Math.abs(Math.hypot(v[0] - K.brushes[0].cx, v[2] - K.brushes[0].cz) - Math.hypot(b1[i][0] - K.brushes[0].cx, b1[i][2] - K.brushes[0].cz)) < 1e-9), 'autour de son axe');
  const on = sweeperMeshes(p, 0, true, true), off = sweeperMeshes(p, 0, false, true);
  assert.ok(on.some((m) => m.faces.some((f) => f.e && f.c === '#ffb02a')) && !off.some((m) => m.faces.some((f) => f.c === '#ffb02a')));
  const bx = sweeperBox(p), bb = bbox(on);
  assert.ok(bx.x0 <= bb.x[0] + 0.3 && bx.x1 >= bb.x[1] - 0.3 && bx.z0 <= bb.z[0] + 0.1 && bx.z1 >= bb.z[1] - 0.1 && bb.y[0] > -0.01);
  assert.ok(bb.x[1] - bb.x[0] < SWEEPER.LEN + 0.9);
  assert.ok(paint(sweeperDecals(p, project, 500, CAMERA.pos)).includes('PROPRETÉ'));
  const a = fakeApi(droneOver(-6, -5.2, 12)); drawCatalog({n:180, t:0, dur:28}, 9, a);
  assert.ok(a.rec.meshes.length >= 10 && a.rec.sprites.some((s) => s.text === 'PROPRETÉ'));
});

test('cortège de mariage : trois voitures anciennes, rubans, boîtes de conserve qui sautillent, « Just married », mariés', () => {
  assert.equal(WEDDING_CARS.length, 3);
  for (let i = 0; i < 3; i++) assert.ok(valid(weddingDeco(i)) && weddingDeco(i).faces.some((f) => f.c === '#ffffff'));
  assert.ok(weddingDeco(0).faces.length > weddingDeco(1).faces.length, 'rubans en V et bouquet sur la voiture des mariés');
  assert.notDeepEqual(cansMesh(0).verts, cansMesh(0.1).verts);
  const p = weddingPose(0, 10, 1, -6.5), ms = weddingMeshes(0, p, true, false, 0);
  assert.ok(ms.length >= 10 && ms.every(valid));
  assert.ok(bbox(ms).x[0] < 10 - 2.2 - 0.5, 'boîtes de conserve derrière');
  // vue de derrière : plaque « Just married » ; mariés peints derrière la vitre arrière
  const behind = {pos:[-4, 2, -6.5], target:[10, 0.8, -6.5], fov:55}, pr = projector(behind.pos, behind.target, behind.fov);
  const d = weddingDecals(0, p, pr, 500, behind.pos);
  assert.ok(d.some((s) => s.text === 'Just married'));
  assert.ok(!weddingDecals(1, p, pr, 500, behind.pos).some((s) => s.text));
  const a = fakeApi(droneOver(16, -5.4, 14)); drawCatalog({n:169, dir:-1, t:0, dur:30}, 9, a);
  assert.ok(a.rec.meshes.length >= 20, `${a.rec.meshes.length} maillages`);
});
