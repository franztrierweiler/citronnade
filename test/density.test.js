import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRIO, itemPriority, capFrame, budgetOf, thin, DENSITY } from '../src/render/density.js';
import { spriteOff, silhouette, SPRITE_LOD, createRenderer } from '../src/render/fly-render.js';
import { screenBox, plantersOver } from '../src/render/planter.js';
import { pathKey, candidateJob, stepJob, flyCandidates } from '../src/render/fly-list.js';
import { registerAnimations, unregisterAnimations, flightsAhead } from '../src/render/registry.js';
import { frameFlight } from '../src/render/drone-view.js';

test('priorités : événements, puis visiteurs du stand, puis ambiance', () => {
  assert.equal(itemPriority({module:'bastille', n:1403}), PRIO.event);
  assert.equal(itemPriority({module:'navy', n:220}), PRIO.event);
  assert.equal(itemPriority({module:'catalog-life', n:12}), PRIO.ambient);
  assert.equal(itemPriority({module:'catalog-clients', n:5, steps:[{}]}), PRIO.visitor); // visiteur d'un module d'ambiance
  assert.equal(itemPriority({n:61, steps:[{}]}), PRIO.visitor);
  assert.equal(itemPriority({n:48}), PRIO.ambient); // joggeur
  assert.equal(itemPriority({n:72}), PRIO.visitor); // camion de M. Ranvel
});

test('plafond : événements et visiteurs toujours dessinés, l\'ambiance prend la place qui reste', () => {
  const b = {total:10, ambient:6};
  const st = new Map();
  const e = [{key:'ev', prio:0, inField:6, t:0}, {key:'vis', prio:1, inField:1, t:5},
    {key:'a1', prio:2, inField:2, t:1}, {key:'a2', prio:2, inField:2, t:2}, {key:'a3', prio:2, inField:1, t:3}];
  const drop = capFrame(e, b, st);
  // place : min(6, 10 - 7) = 3 → a1 (2) puis a3 (1) ; a2 ne tient pas
  assert.deepEqual([...drop], ['a2']);
  assert.equal(st.get('a1'), 'shown');
  // l'événement s'arrête : a2 revient (place libre), sans retirer a1 ni a3
  const drop2 = capFrame(e.filter((x) => x.key !== 'ev'), b, st);
  assert.equal(drop2.size, 0);
});

test('plafond : une ambiance déjà montrée garde sa place devant une nouvelle ; hors champ, rien n\'est écarté', () => {
  const b = {total:100, ambient:2}, st = new Map();
  capFrame([{key:'old', prio:2, inField:2, t:50}], b, st);
  const drop = capFrame([{key:'new', prio:2, inField:2, t:1}, {key:'old', prio:2, inField:2, t:50}, {key:'away', prio:2, inField:0, t:0}], b, st);
  assert.deepEqual([...drop], ['new']);
  assert.ok(!st.has('away'));
  // une animation disparue du plan est oubliée
  capFrame([], b, st); assert.equal(st.size, 0);
});

test('appareil lent : moins d\'ambiance, de passants et de particules', () => {
  const n = budgetOf(false), s = budgetOf(true);
  assert.equal(n, DENSITY.normal);
  assert.ok(s.total < n.total && s.ambient < n.ambient && s.walkers < n.walkers && s.particles < n.particles);
  assert.equal(thin(12, s.walkers), 4);
  assert.equal(thin(240, s.particles), 96);
  assert.equal(thin(1, 0.1), 1);
  assert.equal(thin(0, 1), 0);
});

test('sprites hors champ : personnages écartés, dessins spéciaux (px hors de 3 à 60, cull: false) gardés', () => {
  const p = {px:44};
  assert.equal(spriteOff(p, 480, 300, 1, 960, 540), false);
  assert.equal(spriteOff(p, -500, 300, 1, 960, 540), true);
  assert.equal(spriteOff(p, 1500, 300, 1, 960, 540), true);
  assert.equal(spriteOff(p, -100, 300, 1, 960, 540), false); // marge : trois hauteurs
  assert.equal(spriteOff(p, 480, 700, 1, 960, 540), false); // pieds sous l'image, dessin encore visible au-dessus
  assert.equal(spriteOff(p, 480, 1000, 0.5, 960, 540), true);
  assert.equal(spriteOff({px:1}, -5000, 300, 1, 960, 540), false);
  assert.equal(spriteOff({px:100}, -5000, 300, 1, 960, 540), false);
  assert.equal(spriteOff({px:20, cull:false}, -5000, 300, 1, 960, 540), false);
});

test('moteur rapide : sprites hors champ non dessinés ; vue drone : silhouette des personnes lointaines, rien sous un pixel et demi', () => {
  const cam = {pos:[0, 2, -10], yaw:0, pitch:0, f:500};
  const calls = [];
  const g = {fillRect() { calls.push('rect'); }, set fillStyle(c) {}, save() {}, restore() {}, translate() {}, scale() {}, beginPath() {}, fill() {}, moveTo() {}, lineTo() {}, closePath() {}};
  const mk = (pos, h) => ({pos, h, px:44, o:{h:44, skin:'#e0b48a', shirt:'#d8312f', pants:'#333333'}, draw:() => calls.push('full')});
  const r = createRenderer(960, 540);
  r.render(g, [], cam, {sprites:[mk([0, 0, 0], 1.7), mk([300, 0, 0], 1.7)]});
  assert.equal(r.spriteCount, 1); // le second, 300 m à droite à 10 m : hors champ
  calls.length = 0;
  r.render(g, [], cam, {lod:true, sprites:[mk([0, 0, 0], 1.7), mk([0, 0, 200], 1.7), mk([0, 0, 2000], 1.7)]});
  assert.deepEqual(calls.filter((c) => c === 'full').length, 1);
  assert.equal(calls.filter((c) => c === 'rect').length, 4); // silhouette : quatre rectangles
  assert.equal(r.spriteCount, 2);
  assert.ok(SPRITE_LOD.tiny < SPRITE_LOD.small);
  calls.length = 0; silhouette(g, {h:30}); assert.equal(calls.length, 4);
});

test('jardinières : redessinées seulement devant un objet animé qui passe derrière elles', () => {
  const project = (p) => (p[2] <= 0 ? null : [480 + 500 * p[0] / p[2], 270 - 500 * p[1] / p[2], p[2]]);
  const box = (x0, z0) => ({verts:[[x0, 0, z0], [x0 + 1, 0.6, z0 + 0.7]], faces:[]});
  const pb = [box(0, 5), box(10, 5)].map((m) => screenBox(m, null, project));
  assert.deepEqual(plantersOver(pb, [screenBox(box(0, 8), null, project)]), [0]); // derrière la première
  assert.deepEqual(plantersOver(pb, [screenBox(box(0, 2), null, project)]), []); // devant : rien à redessiner
  assert.deepEqual(plantersOver(pb, [screenBox(box(30, 8), null, project)]), []); // ailleurs à l'écran
  const behind = screenBox({verts:[[0, 0, -1], [1, 1, 3]]}, null, project); // un coin derrière la caméra : tout l'écran
  assert.equal(behind.x0, -Infinity);
});

test('listes de vol : clé stable d\'un trajet figé, calcul par morceaux identique à flyCandidates', () => {
  const a = frameFlight([10, 2, 20], {hold:5}), b = frameFlight([10, 2, 20], {hold:5}), c = frameFlight([40, 2, 20], {hold:5});
  assert.equal(pathKey(a), pathKey(b));
  assert.notEqual(pathKey(a), pathKey(c));
  assert.equal(pathKey({...a, follow:true}), null);
  assert.equal(pathKey({kind:'retour', duration:1, at:a.at}), null);
  const items = [];
  for (let i = 0; i < 5000; i++) items.push({c:[(i % 100) * 10 - 500, 0, Math.floor(i / 100) * 10 - 250], r:2, med:2, small:true});
  const poses = [{pos:[0, 10, 0], f:500}, {pos:[100, 10, 50], f:500}];
  const job = candidateJob(items, poses, 700);
  let steps = 0; while (!job.done) { job.gen.next(); steps++; }
  assert.ok(steps >= 7);
  assert.deepEqual(job.out, flyCandidates(items, poses));
  let t = 0; const j2 = candidateJob(items, poses, 700);
  assert.equal(stepJob(j2, 3, () => t++), false); // budget de trois tics : pas fini
  assert.equal(stepJob(j2, 1e9, () => t++), true);
  assert.deepEqual(j2.out, job.out);
});

test('vols prévisibles : flightsAhead rend le trajet qu\'un item demandera dans les minutes à venir', () => {
  registerAnimations({id:'test-ahead', plan:() => [], flight:(it, m) => (m >= 10 && m < 14 ? frameFlight([0, 0, 0]) : null)});
  try {
    const it = {n:1, t:100, dur:30, module:'test-ahead'};
    assert.equal(flightsAhead([it], 105, 1).length, 0); // vol à 110 : pas encore dans la fenêtre de 4 minutes
    assert.equal(flightsAhead([it], 107, 1).length, 1);
    assert.equal(flightsAhead([it], 140, 1).length, 0); // fini
    const follow = {n:2, t:0, dur:30, module:'test-follow'};
    registerAnimations({id:'test-follow', plan:() => [], flight:() => ({...frameFlight([0, 0, 0]), follow:true})});
    assert.equal(flightsAhead([follow], 5, 1).length, 0); // trajet qui suit une cible mobile : pas préparé à l'avance
  } finally { unregisterAnimations('test-ahead'); unregisterAnimations('test-follow'); }
});

test('appareil lent recalculé en continu : allégé après 3 s sous 25 images/s, normal après 10 s au-dessus de 40', async () => {
  const { slowStart, nextSlow } = await import('../src/render/density.js');
  const run = (s, fps, ms) => { for (let t = 0; t < ms; t += 1000 / fps) s = nextSlow(s, 1000 / fps); return s; };
  let s = slowStart();
  s = run(s, 60, 5000);
  assert.equal(s.slow, false);
  s = run(s, 20, 2500); // moyenne glissante : il faut d'abord descendre sous 25, puis y rester 3 s
  assert.equal(s.slow, false);
  s = run(s, 20, 2500);
  assert.equal(s.slow, true);
  s = run(s, 35, 20000); // entre les deux seuils : on reste allégé
  assert.equal(s.slow, true);
  s = run(s, 60, 8000);
  assert.equal(s.slow, true);
  s = run(s, 60, 4000);
  assert.equal(s.slow, false);
  // un trou (onglet caché) ne compte pas comme une image lente
  const t = nextSlow(slowStart(), 5000);
  assert.deepEqual(t, slowStart());
  // pointe brève : pas de bascule
  s = run(run(slowStart(), 60, 2000), 10, 1500);
  s = run(s, 60, 3000);
  assert.equal(s.slow, false);
  // images irrégulières (30 et 60 ms, environ 22 images/s) : bascule malgré le bruit de la moyenne
  let j = run(slowStart(), 60, 1000);
  for (let t = 0; t < 6000; t += 90) j = nextSlow(nextSlow(j, 30), 60);
  assert.equal(j.slow, true);
});

test('file et foule plafonnées : les premiers de la file, ceux qui arrivent s’il reste de la place, tirage stable', async () => {
  const { clientsShown, DENSITY } = await import('../src/render/density.js');
  const L = (states) => states.map((state, id) => ({id, state}));
  assert.deepEqual(clientsShown(L(['leave', 'queue', 'queue', 'queue', 'walk']), {queue:2, clients:10}), [true, true, true, false, false]);
  assert.deepEqual(clientsShown(L(['queue', 'walk', 'leave']), {queue:3, clients:10}), [true, true, true]);
  // foule : au plus 3 qui vont et viennent dans le champ ; hors du champ, toujours gardés (le moteur les écarte)
  const crowd = L(Array(8).fill('leave')); crowd.push({id:99, state:'leave', inField:false});
  const a = clientsShown(crowd, {queue:5, clients:3});
  assert.equal(a.filter(Boolean).length, 4);
  assert.equal(a[8], true);
  // stable : quand un client gardé s'en va, les autres gardés le restent
  const kept = crowd.filter((c, i) => a[i]).map((c) => c.id), gone = kept[0];
  const rest = crowd.filter((c) => c.id !== gone), b2 = clientsShown(rest, {queue:5, clients:3});
  const kept2 = rest.filter((c, i) => b2[i]).map((c) => c.id);
  for (const id of kept.slice(1)) assert.ok(kept2.includes(id));
  assert.ok(DENSITY.slow.queue < DENSITY.normal.queue && DENSITY.slow.clients < DENSITY.normal.clients && DENSITY.slow.flyRes < DENSITY.normal.flyRes && DENSITY.slow.beach < 1);
});

test('foule du 14 juillet : promeneurs ×60 dès 11 h, le 14 seulement ; assez de promeneurs préparés', async () => {
  const { crowdBoost, walkerPool } = await import('../src/render/density.js');
  assert.equal(crowdBoost(14, 119), 1);
  assert.equal(crowdBoost(14, 120), 60);
  assert.equal(crowdBoost(14, 800), 60);
  assert.equal(crowdBoost(13, 300), 1);
  assert.ok(walkerPool(14) >= Math.round(12 * 1.2 * 60)); // 14 h ; à la pointe de 17 h, plafonné
  assert.equal(walkerPool(15), 20);
});

test('soir du 14 juillet : plage pleine pour le feu d\'artifice', async () => {
  const { FEST_BEACH } = await import('../src/render/density.js');
  assert.ok(FEST_BEACH >= 1000);
});
