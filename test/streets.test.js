import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, statSync } from 'node:fs';
import { STREETS, PROJ, REF, KIND } from '../src/render/villers-streets.js';
import { WAYS, SEGS, roadHit, roadDist, streetMeshes, avenueMeshes, toGame, STREET_LOD, AVENUE } from '../src/render/streets.js';
import { buildTown, hillY, TOWN, PLAIN, CHURCH, CHURCH_BOX, VILLA_LOTS, VILLA_D, houseBlocked } from '../src/render/town.js';
import { CASINO } from '../src/render/casino.js';
import { MANOR } from '../src/render/manoir.js';
import { gameOf } from '../tools/villers-streets.js';
import { createRenderer } from '../src/render/fly-render.js';
import { lodHidden } from '../src/render/decor.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const world = () => vm.runInThisContext('(function(){' + engine('monde3d') + ';return {M, V};})()');
const all = (made) => made.flatMap((m) => [m, ...(m.lod || [])]);

test('plan des rues : données OpenStreetMap chargées, compactes, attribuées, dans l\'emprise de la ville', () => {
  const src = new URL('../src/render/villers-streets.js', import.meta.url), txt = readFileSync(src, 'utf8');
  assert.match(txt, /© contributeurs OpenStreetMap/);
  assert.match(txt, /ODbL/);
  assert.ok(statSync(src).size < 40000, `${statSync(src).size} octets`);
  assert.ok(STREETS.length > 100 && WAYS.length === STREETS.length && SEGS.length > 250);
  for (const w of WAYS) {
    assert.ok(KIND[w.k], `type ${w.k}`);
    for (const [x, z] of w.pts) assert.ok(x >= TOWN.x0 && x <= TOWN.x1 && z <= TOWN.front + 1e-9 && z >= TOWN.front - PLAIN, `point (${x}, ${z})`);
  }
  // rue principale (route de Dives à Trouville par le centre) et rues connues
  for (const n of ['Rue du Maréchal Foch', 'Rue du Général de Gaulle', 'Rue de Strasbourg', 'Rue des Bains']) assert.ok(WAYS.some((w) => w.name === n), n);
  assert.ok(WAYS.filter((w) => w.k === 'S').length >= 10, 'rues principales');
});

test('plan des rues : conversion calée sur le casino et la digue réels', () => {
  // projection du module = celle de l'outil de conversion
  for (const [lat, lon] of [REF.casino, REF.church, ...REF.promenade]) assert.deepEqual(toGame(lat, lon), gameOf(PROJ, lat, lon));
  const [cx, cz] = toGame(...REF.casino);
  assert.ok(Math.abs(cx - CASINO.cx) < 1e-6 && Math.abs(cz - CASINO.cz) < 5, `casino réel en (${cx.toFixed(1)}, ${cz.toFixed(1)})`);
  // la digue réelle (Promenade Claude Lelouch, Promenade de l'Europe) tombe sur la promenade du jeu (de −2,4 à 10,55)
  for (const p of REF.promenade) { const [x, z] = toGame(...p); assert.ok(z > -2.4 - 3 && z < 10.55 + 3, `promenade réelle en (${x.toFixed(0)}, ${z.toFixed(1)})`); }
  // repère à l'échelle et à l'endroit : l'est vers +x, la mer vers +z, l'église Saint-Martin à 500 m à l'ouest, 250 m dans les terres
  const [ex, ez] = toGame(...REF.church);
  assert.ok(ex < cx - 450 && ex > cx - 560 && ez < -200 && ez > -320, `église réelle en (${ex.toFixed(0)}, ${ez.toFixed(0)})`);
  const c = [(CHURCH_BOX[0] + CHURCH_BOX[2]) / 2, (CHURCH_BOX[1] + CHURCH_BOX[3]) / 2];
  assert.ok(Math.hypot(c[0] - ex, c[1] - ez) < 15, 'église du jeu à sa place réelle');
  // la rue à l'est du casino passe entre le casino et le manoir ; aucune rue sur le casino ni sur le manoir
  assert.ok(WAYS.some((w) => w.pts.some(([x, z]) => z === TOWN.front && x > CASINO.x1 && x < MANOR.x0)), 'rue entre casino et manoir');
  assert.ok(!roadHit(CASINO.x0, CASINO.back, CASINO.x1, TOWN.front - 1), 'casino hors des rues');
  assert.ok(!roadHit(MANOR.x0 + 1, -32, MANOR.x1, TOWN.front - 1), 'manoir hors des rues');
  assert.ok(!roadHit(...CHURCH_BOX), 'église hors des rues');
});

test('index des rues : distance et collision', () => {
  const w = WAYS.find((q) => q.k === 'S'), [a, b] = w.pts, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  assert.ok(roadDist(m[0], m[1]) <= -w.hw + 1e-6, 'milieu de la chaussée');
  assert.ok(roadHit(m[0] - 0.5, m[1] - 0.5, m[0] + 0.5, m[1] + 0.5));
  assert.ok(houseBlocked([m[0] - 3, m[0] + 3, m[1] - 3, m[1] + 3]), 'maison sur la rue refusée');
  // rectangle loin de tout : pas de collision, distance bornée par le rayon
  let free = null;
  for (let x = -1000; x < 0 && !free; x += 7) for (let z = -100; z > -700 && !free; z -= 7) if (roadDist(x, z, 30) >= 30) free = [x, z];
  assert.ok(free && !roadHit(free[0] - 5, free[1] - 5, free[0] + 5, free[1] + 5));
});

test('ville sur le plan : aucune maison, villa, arbre ni église posé sur une rue ; préparation rapide', () => {
  const {M} = world(), t0 = performance.now(), made = buildTown(M), ms = performance.now() - t0;
  assert.ok(ms < 3000, `préparation de la ville : ${ms.toFixed(0)} ms`);
  const kinds = new Set(['houses', 'houses-far', 'houses-row', 'villa', 'villas-far', 'villas-block', 'glass', 'gardens', 'church']);
  let n = 0;
  for (const m of all(made)) if (kinds.has(m.town)) for (const v of m.verts) {
    n++; const d = roadDist(v[0], v[2], 6);
    assert.ok(d > -0.05, `${m.town} : sommet (${v[0].toFixed(1)}, ${v[2].toFixed(1)}) sur une rue (${d.toFixed(2)} m)`);
  }
  assert.ok(n > 50000, `${n} sommets vérifiés`);
  assert.ok(VILLA_LOTS.every((x) => !roadHit(x, TOWN.front - VILLA_D, x + 14, TOWN.front)));
  // maisons nombreuses le long des rues
  const houses = made.filter((m) => m.town === 'houses').reduce((s, m) => s + m.faces.length, 0);
  assert.ok(houses > 10000, `${houses} faces de maisons`);
});

test('rues : chaussée, trottoirs et marquages en couches, au sol, versions de loin', () => {
  const ms = streetMeshes(hillY);
  assert.ok(ms.length >= 20);
  const faces = ms.flatMap((m) => m.faces), far = ms.flatMap((m) => m.lod[0].faces);
  assert.ok(faces.every((f) => [1, 2, 3].includes(f.layer)) && far.every((f) => f.layer === 2));
  for (const l of [1, 2, 3]) assert.ok(faces.some((f) => f.layer === l), `couche ${l}`);
  assert.ok(far.length < faces.length / 2, `version de loin : ${far.length} faces contre ${faces.length}`);
  for (const m of ms) {
    for (const v of m.verts) assert.ok(Math.abs(v[1] - hillY(v[0], v[2]) - 0.03) < 0.05, 'rue posée sur le sol');
    assert.ok(lodHidden(m, [m.lodC[0], 50, m.lodC[2] - STREET_LOD - 60]) && !lodHidden(m.lod[0], [m.lodC[0], 50, m.lodC[2] - STREET_LOD - 60]), 'loin : version simple');
    assert.ok(!lodHidden(m, [m.lodC[0], 50, m.lodC[2]]) && lodHidden(m.lod[0], [m.lodC[0], 50, m.lodC[2]]), 'près : version détaillée');
  }
  // passages piétons au débouché des rues sur l'avenue, et sur l'avenue devant le stand (vol seulement)
  const zebra = faces.filter((f) => f.layer === 3 && f.i.length === 4);
  assert.ok(zebra.length > 40);
  const av = avenueMeshes(0), mid = av.flatMap((m) => m.faces.filter((f) => f.layer === 3).map((f) => f.i.map((k) => m.verts[k])));
  assert.ok(mid.some((p) => p.every((v) => Math.abs(v[0]) < 3 && v[2] >= AVENUE.z0 && v[2] <= AVENUE.z1)), 'passage piéton devant le stand');
});

test('moteur rapide : sol (under), puis couches 1 à 3 dans l\'ordre, puis le reste, quelle que soit la profondeur', () => {
  const cam = T.camera([0, 30, -40], [0, 0, 10], 60), log = [];
  const g = {set fillStyle(c) { log.push(c); }, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, fill() {}, save() {}, restore() {}, translate() {}, scale() {}};
  const quad = (z0, z1, w, c, o) => ({verts:[[-w, 0, z0], [w, 0, z0], [w, 0, z1], [-w, 0, z1]], faces:[{i:[0, 1, 2, 3], c, ...o}]});
  const box = T.box([-1, 0, 30], [1, 2, 32], '#fc0000');
  const meshes = [quad(0, 2, 1, '#f0f0f0', {layer:3}), quad(0, 4, 2, '#787878', {layer:2}), quad(-10, 60, 5, '#3c3c3c', {layer:1}), quad(-20, 80, 40, '#1e3c5a', {under:true}), box];
  createRenderer(960, 540).render(g, meshes, cam, {ambient:1, light:[0, 1, 0]});
  assert.deepEqual(log, ['rgb(30,60,90)', 'rgb(60,60,60)', 'rgb(120,120,120)', 'rgb(240,240,240)', 'rgb(252,0,0)']);
});
