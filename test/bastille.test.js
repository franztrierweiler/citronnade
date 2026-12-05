// 14 juillet (bastille.js) : digue pavoisée, fanfare, Patrouille de France, retraite aux flambeaux, feu d'artifice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { planBastille, bastilleTexts, jetsOf, jetAt, trailOf, fireworksAt, fanfarePose, torchPose, NIGHT_END, SPARK_CAP, SMOKE_LIFE,
  BASTILLE_DAY } from '../src/render/bastille.js';
import { jetMesh, lowJetMesh, pavoisMesh } from '../src/render/bastille-art.js';
import { planRegistered, nightEndRegistered, nightSpeedRegistered, moduleOf, flightRegistered } from '../src/render/registry.js';
import { planDay, createAnims, bubbleLines } from '../src/render/anims.js';
import { CAMERA } from '../src/render/camera.js';
import { sunsetHour } from '../src/render/scene.js';
import { nightEnd } from '../src/clock.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
if (!globalThis.CAM?.P3) for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const T = globalThis.T, cam = T.camera(CAMERA.pos, CAMERA.target, CAMERA.fov);
const onScreen = (q) => q && q[0] >= 0 && q[0] <= CAM.W && q[1] >= 0 && q[1] <= CAM.H;
const dayOf = (seed, d) => { const s = {...initialState(seed), day:d, slate:true, price:1.5}; return {s, ...simulateDay(s, {deliveryMinute:0})}; };
const byKind = (items) => Object.fromEntries([...items].reverse().map((it) => [it.kind, it])); // premier de chaque type

test('14 juillet : programme du jour 14 seulement, de la digue pavoisée au feu d\'artifice de 23 h', () => {
  for (const seed of [1, 7, 42]) {
    const s = initialState(seed);
    for (const d of [1, 13, 15, 46]) assert.deepEqual(planBastille(d, {...s, day:d}, {rng:createRng(1)}), [], `jour ${d}`);
    const its = planBastille(BASTILLE_DAY, {...s, day:14}, {rng:createRng(seed)}), k = byKind(its);
    for (const kind of ['pavois', 'drapeaux', 'fanfare', 'patrouille', 'coeur', 'flambeaux', 'feu']) assert.ok(k[kind], kind);
    for (const it of its) { assert.ok(Number.isFinite(it.t) && it.dur > 0 && it.n !== undefined); assert.ok(it.t + it.dur <= NIGHT_END); }
    assert.equal(k.fanfare.n, 87); assert.equal(k.patrouille.n, 101); assert.equal(k.coeur.n, 182);
    assert.ok(k.fanfare.t >= 300 && k.fanfare.t < 480, 'fanfare l\'après-midi');
    assert.ok(k.patrouille.t >= 240 && k.patrouille.t < 480, 'Patrouille l\'après-midi');
    assert.ok(k.coeur.t >= k.patrouille.t + 10, 'second passage après le premier');
    assert.ok(k.flambeaux.t >= (sunsetHour(14) - 9) * 60, 'flambeaux au crépuscule');
    assert.ok(k.feu.t >= k.flambeaux.t + k.flambeaux.dur - 5 && k.feu.t + k.feu.dur === NIGHT_END, 'feu d\'artifice jusqu\'à 23 h');
    assert.equal(NIGHT_END, 840);
    assert.ok(its.every((it) => !it.steps), 'aucun visiteur du stand : la file et les tours en skate ne bougent pas');
  }
});

test('14 juillet : module du registre, soirée prolongée jusqu\'à 23 h, horloge ralentie pour les flambeaux et le feu', () => {
  const s = {...initialState(3), day:14}, its = planRegistered(14, s).filter((it) => it.module === 'bastille');
  assert.ok(its.length >= 7);
  assert.equal(planRegistered(13, {...s, day:13}).filter((it) => it.module === 'bastille').length, 0);
  assert.equal(nightEndRegistered(14, nightEnd(14)), 840);
  assert.equal(nightEndRegistered(13, nightEnd(13)), nightEnd(13));
  assert.ok(nightEnd(14) < 840, 'sans le module, la soirée finirait avant 23 h');
  const k = byKind(its);
  assert.equal(nightSpeedRegistered(14, 730), null, 'début de soirée : vitesse habituelle');
  assert.equal(nightSpeedRegistered(14, k.feu.t + 5), 0.6, "feu d'artifice : une vingtaine de secondes");
  assert.equal(nightSpeedRegistered(14, k.flambeaux.t + 5), 1);
  assert.equal(nightSpeedRegistered(13, k.feu.t + 5), null);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /nightEndRegistered\(game\.day, nightEnd\(game\.day, closeMin\(\)\)\)/);
  assert.match(main, /nightSpeedRegistered\(/);
});

test('14 juillet : plan des autres animations et ventes identiques avec le module', () => {
  const {s, report, timeline} = dayOf(9, 14);
  const p = planDay(14, s, report, timeline, {rand:createRng(4), last:new Map()});
  const mine = p.items.filter((it) => it.module === 'bastille');
  assert.ok(mine.length >= 7);
  assert.deepEqual(simulateDay(s, {deliveryMinute:0}).report, report);
  const again = planDay(14, s, report, timeline, {rand:createRng(4), last:new Map()});
  assert.deepEqual(again.items.filter((it) => it.module === 'bastille'), mine, 'déterministe');
});

test('Patrouille de France : 8 Alpha Jet, fumées bleu-blanc-rouge, arrivée de la mer vue de la digue', () => {
  const it = byKind(planBastille(14, {...initialState(5), day:14}, {rng:createRng(5)})).patrouille;
  const jets = jetsOf(it);
  assert.equal(jets.length, 8);
  const colors = jets.map((j) => j.color);
  for (const c of ['blue', 'white', 'red']) assert.ok(colors.includes(c), c);
  let near = Infinity, seen = 0;
  for (let m = 0; m < it.dur; m += 0.25) for (const j of jets) {
    const p = jetAt(j, m); if (!p) continue;
    near = Math.min(near, Math.hypot(p.pos[0] - CAMERA.pos[0], p.pos[2] - CAMERA.pos[2]));
    if (onScreen(T.project(p.pos, cam))) seen++;
    assert.ok(p.pos[1] > 30, 'toujours bien au-dessus de la plage');
    if (p.pos[2] > 80) assert.ok(p.dir[2] < 0, 'de la mer vers la digue');
  }
  assert.ok(near < 60, `passe au-dessus de la digue (${near.toFixed(0)} m)`);
  assert.ok(seen > 40, `visibles dans la vue de jeu (${seen})`);
  const late = jets.map((j) => jetAt(j, it.dur - 1));
  assert.ok(late.every((p) => p === null), 'partis avant la fin : seules restent les fumées');
});

test('cœur de fumée (n° 182) : deux avions partent ensemble d\'en bas et se rejoignent en haut, puis la flèche', () => {
  const it = byKind(planBastille(14, {...initialState(5), day:14}, {rng:createRng(5)})).coeur;
  const jets = jetsOf(it), heart = jets.filter((j) => j.role === 'heart'), arrow = jets.filter((j) => j.role === 'arrow');
  assert.equal(heart.length, 2); assert.equal(arrow.length, 1);
  assert.ok(heart.every((j) => j.color === 'red'));
  const [a, b] = heart, [s0, s1] = a.smoke;
  const d = (m) => { const p = jetAt(a, m).pos, q = jetAt(b, m).pos; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  assert.ok(d(s0) < 1, 'en bas, ensemble'); assert.ok(d(s1 - 0.01) < 3, 'en haut, ensemble');
  assert.ok(d((s0 + s1) / 2) > 40, 'écartés au milieu du dessin');
  const bottom = jetAt(a, s0).pos[1], top = jetAt(a, s1 - 0.01).pos[1];
  assert.ok(top > bottom + 20, 'pointe en bas, creux en haut');
  for (let m = s0; m < s1; m += 0.5) assert.ok(onScreen(T.project(jetAt(a, m).pos, cam)) && onScreen(T.project(jetAt(b, m).pos, cam)), `cœur dans le champ (${m})`);
});

test('fumées : traînée bornée, plus vieille au bout, effacée à la fin de l\'item', () => {
  const its = byKind(planBastille(14, {...initialState(5), day:14}, {rng:createRng(5)}));
  for (const it of [its.patrouille, its.coeur]) for (const j of jetsOf(it)) {
    assert.deepEqual(trailOf(j, j.smoke[0] - 0.1), []);
    const mid = trailOf(j, (j.smoke[0] + j.smoke[1]) / 2);
    assert.ok(mid.length >= 2 && mid.length <= 40, `${mid.length} points`);
    assert.ok(mid.every((p) => p.age >= 0 && p.age <= SMOKE_LIFE));
    assert.ok(mid[0].age >= mid[mid.length - 1].age, 'du plus vieux au plus récent');
    assert.ok(j.smoke[1] + SMOKE_LIFE <= it.dur + 1e-9, 'fumée dissipée avant la fin de l\'item');
  }
});

test('feu d\'artifice : au-dessus de la mer, dans le champ, particules plafonnées, bouquet final plus dense', () => {
  const it = byKind(planBastille(14, {...initialState(8), day:14}, {rng:createRng(8)})).feu;
  assert.ok(it.shells.length >= 20);
  let maxN = 0, early = 0, finale = 0;
  for (let m = 0; m < it.dur; m += 0.1) {
    const f = fireworksAt(it, m);
    maxN = Math.max(maxN, f.sparks.length);
    if (m > 5 && m < 15) early = Math.max(early, f.sparks.length);
    if (m > it.dur - 8) finale = Math.max(finale, f.sparks.length);
    for (const s of f.sparks) assert.ok(s.a > 0 && s.a <= 1);
  }
  assert.ok(maxN <= SPARK_CAP, `${maxN} > ${SPARK_CAP}`);
  let lite = 0; for (let m = 0; m < it.dur; m += 0.1) lite = Math.max(lite, fireworksAt(it, m, 96).sparks.length); // appareil lent
  assert.ok(lite <= 96 && lite > 0, `${lite} étincelles sur un appareil lent`);
  assert.ok(finale > early, `bouquet final ${finale} > ${early}`);
  assert.equal(fireworksAt(it, it.dur - 0.01).sparks.length, 0, 'tout est éteint à 23 h');
  for (const sh of it.shells) {
    assert.ok(sh.z > 90, 'au-dessus de la mer');
    const q = T.project([sh.x, sh.y, sh.z], cam);
    assert.ok(onScreen(q) && q[1] > 10, `bouquet dans la vue de jeu (${q && q.map(Math.round)})`);
  }
});

test('fanfare et flambeaux : défilé sur la promenade, lampions allumés au crépuscule', () => {
  const its = byKind(planBastille(14, {...initialState(2), day:14}, {rng:createRng(2)}));
  const f0 = fanfarePose(its.fanfare, 0), f1 = fanfarePose(its.fanfare, its.fanfare.dur - 0.1);
  assert.equal(f0.length, 7);
  assert.ok(f0.every((p) => p.z > 5 && p.z < 8.5), 'sur la promenade, derrière la file');
  assert.ok(f1[0].x > f0[0].x + 30, 'la fanfare traverse la digue');
  assert.ok(new Set(f0.map((p) => p.inst)).size === 3, 'trompettes, tambours, tubas');
  const t0 = torchPose(its.flambeaux, 0), t1 = torchPose(its.flambeaux, its.flambeaux.dur / 2);
  assert.ok(t0.length >= 10);
  assert.ok(t1.some((p) => p.x > -8 && p.x < 25), 'dans le champ au milieu du défilé');
});

test('14 juillet : répliques courtes (bulles de 2 lignes de 42 caractères au plus)', () => {
  const texts = bastilleTexts();
  assert.ok(texts.includes('Vive le 14 juillet !') && texts.includes('Bravo la patrouille !') && texts.includes('La Patrouille de France !'));
  for (const t of texts) { const l = bubbleLines(t); assert.ok(l.length <= 2 && l.every((x) => x.length <= 42), t); }
});

test('Alpha Jet : modèle détaillé et modèle de loin, digue pavoisée en un seul maillage', () => {
  const full = jetMesh(T), low = lowJetMesh(T), pav = pavoisMesh(T);
  assert.ok(full.faces.length > 100 && low.faces.length <= 30, `${full.faces.length} / ${low.faces.length}`);
  for (const m of [full, low]) {
    const xs = m.verts.map((v) => v[0]), zs = m.verts.map((v) => v[2]);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 11 && Math.max(...xs) - Math.min(...xs) < 15, 'longueur ~12,3 m');
    assert.ok(Math.max(...zs) - Math.min(...zs) > 8 && Math.max(...zs) - Math.min(...zs) < 10, 'envergure ~9,1 m');
  }
  const cols = new Set(pav.faces.map((f) => f.c));
  for (const c of ['#2f5fd0', '#ffffff', '#d8312f']) assert.ok(cols.has(c));
  assert.ok(pav.faces.length < 400, `${pav.faces.length} faces`);
  assert.equal(jetMesh(T), full, 'construit une seule fois');
});

// contexte de dessin factice : compte les tracés
function fakeG() {
  const n = {fill:0, stroke:0, rect:0, arc:0};
  const g = new Proxy({}, {get:(o, k) => {
    if (k === 'n') return n;
    if (k === 'fillRect') return () => n.rect++;
    if (k === 'arc') return () => n.arc++;
    if (k === 'fill') return () => n.fill++;
    if (k === 'stroke') return () => n.stroke++;
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({addColorStop() {}});
    return k in o ? o[k] : () => {};
  }, set:(o, k, v) => { o[k] = v; return true; }});
  return g;
}

test('dessin : chaque item se dessine sans erreur, calques dans le champ, feu d\'artifice plafonné, bruitages une fois', () => {
  const {s, report, timeline} = dayOf(4, 14);
  const rec = {sprites:0, meshes:0, bubbles:[], sounds:[], overlays:0};
  const g = fakeG();
  const sc = {camille:{pos:[-1.3, 0, 4.3]}, overlays:{add() {}}, setTimeline() {}, setStandMode() {}, setObstacle() {}, camPos:CAMERA.pos, camF:cam.f,
    project:(pt) => T.project(pt, cam), sprites:{add:() => rec.sprites++, remove() {}}, meshes:{add:() => rec.meshes++, remove() {}},
    bubbles:{add:(p, t) => rec.bubbles.push(t)}};
  const a = createAnims(sc, createRng(4));
  a.onSound = (k) => rec.sounds.push(k);
  a.plan(14, s, report, timeline);
  // calques des modules : appelés à la main (la scène factice ne dessine pas)
  const mod = moduleOf('bastille');
  const items = a.items.filter((it) => it.module === 'bastille');
  for (const it of items) for (let m = 0; m < it.dur; m += Math.max(0.5, it.dur / 60)) {
    const ov = [];
    const api = {art:null, scene:sc, actor:(k, make) => make(), camHead:() => [-1.3, 1.6, 4.3], project:sc.project, day:() => 14, flying:() => false,
      sprite:() => rec.sprites++, mesh:() => rec.meshes++, bubble:(p, t) => rec.bubbles.push(t), overlay:(f) => ov.push(f), sound:(k) => rec.sounds.push(k),
      once:(() => { const seen = new Set(); return (x, key) => (seen.has(key) ? false : (seen.add(key), true)); })(), rng:() => createRng(1),
      pos:{CAMILLE:[-1.3, 0, 4.3]}};
    api.art = {personSprite:(look) => ({pos:[0, 0, 0], h:1.7, px:42, o:{h:42, ...look}, draw() {}})};
    mod.draw(it, m, api);
    for (const f of ov) { f(g, sc.project); rec.overlays++; }
  }
  assert.ok(rec.sprites > 100 && rec.meshes > 50 && rec.overlays > 50, JSON.stringify({...rec, bubbles:rec.bubbles.length, sounds:rec.sounds.length}));
  for (const t of ['Bravo la patrouille !', 'La Patrouille de France !', 'Un cœur dans le ciel !']) assert.ok(rec.bubbles.includes(t), t);
  for (const k of ['fanfare', 'jets', 'boom']) assert.ok(rec.sounds.includes(k), k);
  for (const k of ['fanfare', 'jets', 'boom']) assert.equal(typeof mod.sounds[k], 'function');
  // dans le vrai jeu (createAnims) : aucune exception de 9 h à 23 h
  for (let minute = 0; minute < 840; minute += 1.5) a.update(minute);
});

test('feu d\'artifice : une image ne dessine pas plus d\'étincelles que le plafond', () => {
  const it = byKind(planBastille(14, {...initialState(8), day:14}, {rng:createRng(8)})).feu, mod = moduleOf('bastille');
  let worst = 0;
  for (let m = 0; m < it.dur; m += 0.2) {
    const g = fakeG(), ov = [];
    const api = {art:{personSprite:(look) => ({pos:[0, 0, 0], h:1.7, px:42, o:{h:42, ...look}, draw() {}})}, scene:{camF:cam.f, camille:{pos:[0, 0, 0]}},
      actor:(k, make) => make(), camHead:() => [-1.3, 1.6, 4.3], project:(pt) => T.project(pt, cam), day:() => 14, flying:() => false,
      sprite() {}, mesh() {}, bubble() {}, overlay:(f) => ov.push(f), sound() {}, once:() => false, rng:() => createRng(1), pos:{CAMILLE:[-1.3, 0, 4.3]}};
    mod.draw(it, m, api);
    for (const f of ov) f(g, api.project);
    worst = Math.max(worst, g.n.rect);
  }
  assert.ok(worst > 0 && worst <= SPARK_CAP + 40, `${worst} tracés`);
});

test('vols : la Patrouille vue depuis la digue, le feu d\'artifice vu du drone (n° 96), une fois chacun', () => {
  const its = byKind(planRegistered(14, {...initialState(6), day:14}).filter((it) => it.module === 'bastille'));
  const p = flightRegistered([its.patrouille], its.patrouille.t + 0.5, 14);
  assert.ok(p && p.duration > 8, 'vol de la Patrouille');
  const q0 = p.at(4);
  assert.ok(q0.pos[1] < 5 && q0.target[1] > q0.pos[1] + 10, 'caméra sur la digue, tournée vers le ciel');
  assert.equal(flightRegistered([its.patrouille], its.patrouille.t + 2, 14), null);
  assert.equal(flightRegistered([its.feu], its.feu.t + 0.5, 14), null, 'pas avant les premiers bouquets');
  const f = flightRegistered([its.feu], its.feu.t + 5, 14);
  assert.ok(f && f.at(5).pos[1] > 12, 'vue drone de nuit, au-dessus de la plage');
  assert.equal(flightRegistered([its.fanfare, its.pavois], its.fanfare.t + 5, 14), null);
});

test('bruitages : fanfare, avions et bouquets jouent sur un contexte Web Audio factice', () => {
  const node = () => new Proxy(function () {}, {get:(o, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'connect' ? (x) => x : node()), apply:() => node(), set:() => true});
  const calls = [], a = {ctx:node(), out:node(), noise:{}, tone:(...x) => calls.push(x)};
  const mod = moduleOf('bastille');
  for (const k of ['fanfare', 'jets', 'boom']) { calls.length = 0; mod.sounds[k](a); assert.ok(calls.length > 0, k); }
});
