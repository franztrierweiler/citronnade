import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRenderer, prepMesh, prepared } from '../src/render/fly-render.js';
import { flyItems, flyCandidates, flySelect, samplePoses, FLY } from '../src/render/fly-list.js';
import { CAMERA } from '../src/render/camera.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d']) vm.runInThisContext(engine(f), {filename:f});
const T = globalThis.CAM.P3;
const world = () => vm.runInThisContext('(function(){' + engine('monde3d') + ';return M;})()');

// contexte 2D qui enregistre les tracés : [couleur, nombre de sommets] par face, dans l'ordre
function rec() {
  const out = [], pts = []; let cur = null, n = 0, key = '';
  const k = (x, y) => Math.round(x) + ',' + Math.round(y) + ' ';
  return {out, pts, set fillStyle(c) { cur = c; }, get fillStyle() { return cur; }, beginPath() {}, closePath() { out.push([cur, n, cur + ' ' + key]); n = 0; },
    moveTo(x, y) { n = 1; key = k(x, y); pts.push([x, y]); }, lineTo(x, y) { n++; key += k(x, y); pts.push([x, y]); }, fill() {}, save() {}, restore() {}, translate() {}, scale() {}};
}
const OPT = {ambient:0.6, light:[0.4, 0.85, 0.1], fog:'#d4eaf5', fogFar:1200};

test('moteur rapide : mêmes faces, mêmes couleurs, même ordre que T.render sur le décor vu par la caméra de jeu', () => {
  const M = world(), cam = T.camera(CAMERA.pos, CAMERA.target, CAMERA.fov);
  const a = rec(), b = rec();
  T.render(a, M, cam, OPT);
  createRenderer(960, 540).render(b, M, cam, {...OPT, clip:false}, () => true);
  assert.ok(a.out.length > 3000, `${a.out.length} faces`);
  // en plus : faces hors champ ou noyées dans le brouillard de maillages gardés par leur sphère englobante (élimination plus prudente)
  assert.ok(b.out.length >= a.out.length && b.out.length < a.out.length * 1.02, `${b.out.length} faces contre ${a.out.length}`);
  // même face (couleur et sommets à l'écran) retrouvée, à sa place sauf quelques profondeurs presque égales
  const at = new Map(b.out.map((x, i) => [x[2], i]));
  let miss = 0, swaps = 0, last = -1;
  for (const x of a.out) { const i = at.get(x[2]); if (i === undefined) { miss++; continue; } if (i < last) swaps++; last = i; }
  assert.ok(miss < a.out.length * 0.01 && swaps < a.out.length * 0.05, `${miss} faces manquantes, ${swaps} inversions sur ${a.out.length}`);
});

test('moteur rapide : une face coupée par le plan de la caméra est dessinée (le moteur l’écarte)', () => {
  const cam = T.camera([0, 2, 0], [0, 0, 10], 60), floor = {verts:[[-5, 0, -5], [5, 0, -5], [5, 0, 20], [-5, 0, 20]], faces:[{i:[0, 1, 2, 3], c:'#808080'}]};
  const a = rec(), b = rec();
  T.render(a, [floor], cam, OPT); createRenderer(960, 540).render(b, [floor], cam, OPT);
  assert.equal(a.out.length, 0);
  assert.equal(b.out.length, 1);
  assert.ok(b.pts.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
});

test('moteur rapide : sol (seam) dessiné avant tout le reste et agrandi ; faces minuscules écartées', () => {
  const cam = T.camera([0, 10, -20], [0, 0, 10], 60);
  const near = T.box([-1, 0, 0], [1, 2, 2], '#ff0000'); // boîte posée au sol, plus loin que le centre de la dalle
  const ground = {verts:[[-50, 0, -10], [50, 0, -10], [50, 0, 5], [-50, 0, 5]], faces:[{i:[0, 1, 2, 3], c:'#3a80b8', seam:true}]};
  const r = createRenderer(960, 540), g = rec();
  r.render(g, [near, ground], cam, {...OPT, seam:2});
  const plain = rec(); createRenderer(960, 540).render(plain, [ground], cam, OPT);
  const usual = rec(); createRenderer(960, 540).render(usual, [near, {...ground, faces:[{...ground.faces[0], seam:false}]}], cam, OPT);
  assert.equal(g.out.length, 3); // dalle + dessus et face avant de la boîte
  assert.equal(g.out[0][0], plain.out[0][0], 'dalle dessinée d’abord');
  assert.equal(usual.out[2][0], plain.out[0][0], 'sans seam : dalle (plus proche en moyenne) dessinée après la boîte');
  const w = (p) => Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0]));
  assert.ok(Math.abs(w(g.pts.slice(0, 4)) - w(plain.pts) - 4) < 0.5, 'dalle élargie de 2 unités de chaque côté');
  const tiny = T.box([0, 0, 500], [0.01, 0.01, 500.01], '#000000'), t = rec();
  createRenderer(960, 540).render(t, [tiny], cam, {...OPT, minArea:1});
  assert.equal(t.out.length, 0);
});

test('moteur rapide : préparation mise en cache sur les maillages fixes, refaite si les sommets changent', () => {
  const m = T.box([0, 0, 0], [1, 1, 1], '#ffffff'), p = prepared(m);
  assert.equal(prepared(m), p);
  m.verts = m.verts.map((v) => [v[0] + 1, v[1], v[2]]);
  assert.notEqual(prepared(m), p);
  assert.equal(prepMesh(m).n, 9);
});

test('liste du vol : candidats calculés une fois par trajet, liste de chaque image réutilisée sans allocation', () => {
  const M = world(), items = flyItems(M), f = (fov) => 480 / Math.tan(fov * Math.PI / 360);
  const path = {duration:2, at:(t) => ({pos:[-10 + t * 20, 30, 60], target:[0, 0, 0], fov:60})};
  const poses = samplePoses(path, f);
  assert.equal(poses.length, 9);
  const cands = flyCandidates(items, poses);
  assert.ok(cands.length > 100 && cands.length < items.length, `${cands.length} candidats sur ${items.length}`);
  const out = [], a = flySelect(cands, poses[3], out), n = a.length;
  assert.equal(a, out);
  assert.equal(flySelect(cands, poses[3], out), out);
  assert.equal(out.length, n);
  // chaque maillage retenu est un candidat, et respecte les seuils de taille et de distance
  const set = new Set(cands.map((it) => it.m));
  assert.ok(out.every((m) => set.has(m)));
  for (const it of cands) if (out.includes(it.m)) { const d = Math.max(1, Math.hypot(...it.c.map((c, k) => c - poses[3].pos[k])) - it.r); assert.ok(poses[3].f * it.med / d >= FLY.px); }
  // niveau de détail : un maillage caché par hidden n'est pas retenu
  assert.equal(flySelect(cands, poses[3], out, () => true).length, 0);
});
