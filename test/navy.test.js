import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { planDay, createAnims, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { unregisterAnimations, registered, moduleRng, flightRegistered, soundRegistered } from '../src/render/registry.js';
import { planNavy, rafalePose, deckPose, nhPose, vendorPose, spectatorPose, navyFlight, navyTexts, heliPoint,
  SHIP, TOUCH, HOVER, RAF, NH, DAY_END, NAVY_N, deckDur, TD0, TD_GAP, deckAim, drawNavy, chaseFlight, CHASE_OUT, patrolPose, PAT, NAVY_TX, GLASSES } from '../src/render/navy.js';
import { EVENTS, eventsOn, eventFactor } from '../src/sim/events.js';
import { crowdBoost, walkerPool } from '../src/render/density.js';
import { rafaleMesh, rafaleFar, cdgMesh, cdgMid, cdgFar, nh90Body, nh90Rotor, bake, NH_DOOR } from '../src/render/navy-art.js';
import { summerEvents } from '../src/sim/events.js';
import { CAMERA } from '../src/render/camera.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
const T = globalThis.CAM.P3;

const SEEDS = [1, 2, 3, 42, 7];
const evDay = (seed, id) => summerEvents(seed).find((e) => e.id === id).day;
const stateOf = (seed, d) => ({...initialState(seed), day:d, slate:true, price:1.5});
const plan = (seed, d) => planNavy(d, stateOf(seed, d), moduleRng(seed, d, 'navy'));
const dayOf = (seed, d) => { const s = stateOf(seed, d); return {s, ...simulateDay(s, {deliveryMinute:0})}; };
// contexte 2D factice : toute méthode appelée est comptée (dessin exécuté sans erreur)
const calls = {};
const g2d = new Proxy({}, {get:(t, k) => (k in t ? t[k] : (...a) => { calls[k] = (calls[k] || 0) + 1; return {addColorStop() {}}; }), set:(t, k, v) => { t[k] = v; return true; }});
function fakeScene(flying = false) {
  const rec = {sprites:[], meshes:[], bubbles:[], sounds:[], overlays:[]};
  return {rec, flying, camille:{pos:[0, 0, 0]}, overlays:{add:(f) => rec.overlays.push(f)}, setTimeline() {}, setStandMode() {}, setObstacle() {}, camPos:[-10, 5.2, -6], camF:800,
    project:() => [480, 270, 50],
    sprites:{add:(s) => rec.sprites.push(s), remove() {}}, meshes:{add:(m) => rec.meshes.push(m), remove() {}}, bubbles:{add:(p, t) => rec.bubbles.push([p, t])}};
}

test('aéronavale : module enregistré, NH90 le jour 27 du calendrier (le matin), rien les autres jours', () => {
  assert.ok(registered().some((m) => m.id === 'navy'));
  for (const seed of SEEDS) {
    const d = evDay(seed, 'nh90'), its = plan(seed, d);
    const nh = its.filter((it) => it.kind === 'nh90');
    assert.equal(nh.length, 1, `graine ${seed}`);
    assert.equal(nh[0].n, 220);
    assert.ok(nh[0].t >= 30 && nh[0].t + NH.leave <= 180, 'un matin : stationnaire fini avant midi');
    const pa = evDay(seed, 'porteavions');
    for (let x = 2; x <= 62; x++) if (x !== d && (x < pa - 1 || x > pa + 3)) assert.deepEqual(plan(seed, x), [], `jour ${x}`);
  }
});

test('aéronavale : porte-avions les quatre jours, Rafale le premier, appontages chaque jour, marchand de journaux la veille', () => {
  for (const seed of SEEDS) {
    const d = evDay(seed, 'porteavions'), j1 = plan(seed, d), j2 = plan(seed, d + 1), eve = plan(seed, d - 1);
    for (const its of [j1, j2, plan(seed, d + 2), plan(seed, d + 3)]) {
      const c = its.filter((it) => it.kind === 'carrier');
      assert.equal(c.length, 1); assert.equal(c[0].n, 221); assert.equal(c[0].t, 0); assert.equal(c[0].dur, DAY_END);
      const deck = its.filter((it) => it.kind === 'deck');
      assert.ok(deck.length >= 2, `${deck.length} appontages`);
      assert.ok(deck.every((it) => it.n === 247 && it.jets >= 2 && it.t + it.dur <= 640), 'plusieurs Rafale, avant la nuit');
      assert.equal(deck.filter((it) => it.film).length, 1, 'un appontage filmé par le drone');
      const busy = its.filter((it) => it.kind === 'deck' || it.kind === 'rafale').sort((a, b) => a.t - b.t);
      for (let i = 1; i < busy.length; i++) assert.ok(busy[i].t >= busy[i - 1].t + busy[i - 1].dur, 'pas de chevauchement');
    }
    const raf = j1.filter((it) => it.kind === 'rafale');
    assert.equal(raf.length, 1); assert.equal(raf[0].n, 221);
    assert.ok(raf[0].t >= 50 && raf[0].t + RAF.pass < 118, 'vers 10 h, passage avant le premier vol automatique du drone (11 h)');
    for (const k of [1, 2, 3]) assert.equal(plan(seed, d + k).filter((it) => it.kind === 'rafale').length, 0, 'passage du Rafale le premier jour seulement');
    const v = eve.filter((it) => it.kind === 'vendor');
    assert.equal(v.length, 1); assert.equal(v[0].n, 222);
    assert.ok(v[0].t + v[0].dur <= 540, 'avant 18 h : le joueur peut commander davantage');
    assert.deepEqual(plan(seed, d), j1, 'déterministe');
  }
});

test('porte-avions Charles de Gaulle : 4 jours, demande ×2, promeneurs ×3, hors du 13-15 juillet et du 15 août', () => {
  const e = EVENTS.find((x) => x.id === 'porteavions');
  assert.equal(e.label, 'Porte-avions Charles de Gaulle au large');
  assert.equal(e.span, 4); assert.equal(e.demand, 2); assert.equal(e.crowd, 3);
  assert.deepEqual(e.text, ['Le porte-avions Charles de Gaulle', 'reste 4 jours au large de Villers :', 'des Rafale tous les jours !']);
  for (let seed = 1; seed <= 200; seed++) {
    const d = evDay(seed, 'porteavions');
    for (let k = 0; k < 4; k++) {
      assert.ok(![13, 14, 15, 46].includes(d + k), `graine ${seed}`);
      assert.ok(eventsOn(seed, d + k).some((x) => x.id === 'porteavions'));
      assert.equal(crowdBoost(d + k, 300, seed), 3);
      assert.equal(walkerPool(d + k, seed), 60);
    }
    assert.ok(!eventsOn(seed, d + 4).some((x) => x.id === 'porteavions') && !eventsOn(seed, d - 1).some((x) => x.id === 'porteavions'));
    if (seed <= 20) { const f = eventFactor(seed, d + 1, 1), others = eventsOn(seed, d + 1).filter((x) => x.id !== 'porteavions').reduce((a, x) => a * x.demand, 1); assert.ok(Math.abs(f - 2 * others) < 1e-9); }
  }
});

test('patrouilles de Rafale (n° 287) : 2 à 4 avions, plusieurs passages bas chaque jour des quatre jours, bruit et réplique', () => {
  for (const seed of SEEDS) {
    const d = evDay(seed, 'porteavions');
    for (let k = 0; k < 4; k++) {
      const pats = plan(seed, d + k).filter((it) => it.kind === 'patrol');
      assert.ok(pats.length >= 3, `graine ${seed}, jour ${d + k} : ${pats.length} patrouilles`);
      assert.ok(pats.every((it) => it.n === 287 && it.jets >= 2 && it.jets <= 4 && it.t + it.dur <= 660 && it.dur === PAT.end));
      for (let i = 1; i < pats.length; i++) assert.ok(pats[i].t >= pats[i - 1].t + pats[i - 1].dur);
      const raf = plan(seed, d + k).find((it) => it.kind === 'rafale');
      if (raf) for (const it of pats) assert.ok(it.t >= raf.t + raf.dur || it.t + it.dur <= raf.t, 'pas pendant le Rafale catapulté');
      assert.equal(pats.filter((it) => it.film).length, raf ? 0 : 1, 'une patrouille filmée par le drone les jours sans catapultage');
    }
    for (const x of [d - 2, d + 4]) assert.equal(plan(seed, x).filter((it) => it.kind === 'patrol').length, 0);
  }
  // passage bas (moins de 60 m) au-dessus du bord de l'eau, avions en échelon, puis dégagement
  const it = {jets:4, dir:-1, t:0, dur:PAT.end};
  const at = patrolPose(it, PAT.pass + 3 * PAT.lag);
  assert.equal(at.length, 4);
  assert.ok(at.every((j) => j.pos[1] < 60 && j.pos[2] > 150 && j.pos[2] < 260), 'bas, devant la plage');
  assert.ok(new Set(at.map((j) => Math.round(j.pos[2]))).size === 4, 'en échelon');
  const west = patrolPose({...it, dir:1}, PAT.pass)[0], east = patrolPose(it, PAT.pass)[0];
  assert.ok(Math.sign(west.dir[0]) === -Math.sign(east.dir[0]), 'deux sens de passage');
  assert.ok(patrolPose(it, PAT.end)[0].pos[1] > 600, 'dégagement');
  assert.equal(NAVY_TX.patrol, 'Regarde, encore des Rafale !');
  assert.equal(NAVY_TX.glasses, 'On voit le Charles de Gaulle avec des jumelles !');
  assert.ok(GLASSES.length >= 3);
  assert.equal(navyFlight({kind:'patrol', module:'navy', t:0, dur:PAT.end, jets:2, dir:1, film:true}, PAT.pass - 8).kind, 'rafale');
  assert.equal(navyFlight({kind:'patrol', module:'navy', t:0, dur:PAT.end, jets:2, dir:1, film:false}, PAT.pass - 8), null);
});

test('aéronavale : ventes et plan des autres animations identiques avec ou sans le module', async () => {
  const seed = 3, d = evDay(seed, 'porteavions'), {s, report, timeline} = dayOf(seed, d);
  const withNavy = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
  assert.ok(withNavy.items.some((it) => it.module === 'navy'));
  const mod = registered().find((m) => m.id === 'navy');
  unregisterAnimations('navy');
  try {
    const without = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    assert.deepEqual({...withNavy, items:withNavy.items.filter((it) => it.module !== 'navy')}, without);
  } finally { (await import('../src/render/registry.js')).registerAnimations(mod); }
  assert.deepEqual(simulateDay(s, {deliveryMinute:0}).report, report);
});

test('Rafale : catapulté depuis la proue, hors de vue au-dessus du Havre, passage bas au-dessus de la plage, puis dégagement', () => {
  const p0 = rafalePose(0), p2 = rafalePose(RAF.off - 0.01);
  assert.equal(p0.phase, 'deck'); assert.ok(p0.steam && p0.gear);
  assert.ok(Math.abs(p0.pos[2] - SHIP[2]) < 20 && p0.pos[1] > SHIP[1] + 15, 'sur le pont du porte-avions');
  assert.ok(p2.pos[0] < p0.pos[0] - 60, 'accélère vers la proue (ouest)');
  assert.equal(rafalePose(16).phase, 'off');
  let best = Infinity, at = 0;
  for (let m = 22; m < RAF.end; m += 0.05) { const p = rafalePose(m); assert.equal(p.phase, 'air');
    const d = Math.hypot(p.pos[0], p.pos[2] - 4); if (d < best) { best = d; at = m; } }
  assert.ok(best < 220 && rafalePose(at).pos[2] > 72, `passe le long du bord de l'eau, devant le stand (${best.toFixed(0)} m)`);
  const cam = T.camera(CAMERA.pos, CAMERA.target, CAMERA.fov), on = [];
  for (let m = RAF.pass - 3; m < RAF.pass + 1; m += 0.25) { const q = T.project(rafalePose(m).pos, cam); if (q && q[0] > 0 && q[0] < 960 && q[1] > 60 && q[1] < 200) on.push(m); }
  assert.ok(on.length >= 6, `traverse le ciel de la vue de jeu (${on.length})`);
  assert.ok(Math.abs(at - RAF.pass) < 1.5, `au plus près vers la minute ${RAF.pass} (${at.toFixed(1)})`);
  const low = rafalePose(at);
  assert.ok(low.pos[1] > 30 && low.pos[1] < 80, `basse altitude (${low.pos[1].toFixed(0)} m)`);
  assert.ok(low.ab, 'post-combustion pour le passage');
  assert.ok(rafalePose(30).pos[1] > rafalePose(44).pos[1], 'descend en revenant de la mer');
  assert.ok(rafalePose(RAF.end - 1).pos[1] > 600, 'remonte et s\'éloigne');
  for (const m of [5, 30, 40, 46, 50]) { const p = rafalePose(m); assert.ok(Math.abs(Math.hypot(...p.dir) - 1) < 1e-9 && Math.abs(p.pitch) < 1.2 && Math.abs(p.roll) <= 1.1); }
});

test('appontages : en ligne sur la pente, toucher à l\'arrière du pont, arrêt par le brin, puis plus visibles', () => {
  const it = {jets:3};
  assert.equal(deckPose(it, 0).length, 1, 'le premier arrive');
  const a = deckPose(it, TD0 - 4).find((j) => j.k === 0), b = deckPose(it, TD0 - 1).find((j) => j.k === 0);
  assert.ok(a.pos[1] > b.pos[1] && b.pos[1] > TOUCH[1] && a.pos[0] > b.pos[0], 'descend vers la poupe (à l\'est du navire)');
  assert.ok(Math.abs(Math.atan2(a.pos[1] - b.pos[1], Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2])) - 4 * Math.PI / 180) < 0.005, 'pente de 4°');
  const t = deckPose(it, TD0).find((j) => j.k === 0);
  assert.ok(t.landed && Math.abs(t.pos[0] - TOUCH[0]) < 1e-9 && t.pos[1] === TOUCH[1], 'toucher au point prévu');
  const stop = deckPose(it, TD0 + 1).find((j) => j.k === 0);
  assert.ok(TOUCH[0] - stop.pos[0] > 70 && TOUCH[0] - stop.pos[0] < 100, 'arrêté en quelques dizaines de mètres');
  assert.ok(Math.abs(stop.pos[2] - SHIP[2]) < 30, 'sur le pont');
  const last = TD0 + TD_GAP * 2;
  assert.ok(deckPose(it, last - 0.1).some((j) => j.k === 2 && !j.landed));
  assert.deepEqual(deckPose(it, deckDur(3) - 0.01), [], 'tous rangés avant la fin');
  assert.ok(deckPose(it, TD0 + TD_GAP - 1).filter((j) => !j.landed).length >= 1 && deckPose(it, TD0 + 0.1).some((j) => j.landed), 'en ligne : l\'un a touché, l\'autre suit');
  // jumelles : elles suivent l'avion qui approche, puis visent le pont au toucher
  const far = deckPose(it, 1).find((j) => j.k === 0), aim = deckAim(it, 1);
  assert.ok(Math.hypot(aim[0] - far.pos[0], aim[2] - far.pos[2]) < 1, 'loin : sur l\'avion');
  const at = deckAim(it, TD0 + 0.2); assert.ok(Math.hypot(at[0] - TOUCH[0], at[2] - TOUCH[2]) < 60, 'au toucher : sur le pont');
  const v0 = (deckPose(it, TD0 - 0.01)[0].pos[0] - TOUCH[0]) / 0.01, v1 = (TOUCH[0] - deckPose(it, TD0 + 0.01)[0].pos[0]) / 0.01;
  assert.ok(Math.abs(v0 - v1) < 15 && v0 > 100 && v0 < 140, `vitesse continue au toucher (${v0.toFixed(0)}, ${v1.toFixed(0)} m/min)`);
});

test('NH90 : stationnaire au-dessus de la plage, commandos à la corde, tous remontés avant le départ', () => {
  assert.ok(HOVER[1] > 5 && HOVER[2] > 13 && HOVER[2] < 62, 'au-dessus du sable');
  const arrive = nhPose(0);
  assert.ok(arrive.heli.pos[2] > 500, 'arrive de la mer');
  for (let m = NH.arrive; m < NH.leave; m += 0.5) { const p = nhPose(m); assert.ok(Math.hypot(p.heli.pos[0] - HOVER[0], p.heli.pos[2] - HOVER[2]) < 1.5); }
  const r = nhPose(NH.down + 0.5);
  assert.ok(r.rope && r.rope.bottom[1] === -2.5 && r.rope.top[1] > 6, 'corde de la porte jusqu\'au sable');
  assert.equal(r.men.length, 1); assert.equal(r.men[0].mode, 'rope');
  const ex = nhPose(24);
  assert.equal(ex.men.length, 6, 'six commandos sur la plage');
  assert.ok(ex.men.every((c) => c.pos[1] === -2.5 && c.pos[2] > 13 && c.pos[2] < 62));
  assert.ok(ex.sand > 0.5, 'le souffle soulève le sable');
  assert.equal(nhPose(NH.leave - 0.2).men.length, 0, 'tous remontés');
  assert.equal(nhPose(NH.leave + 1).rope, null);
  const gone = nhPose(NH.gone - 0.1);
  assert.ok(gone.heli.pos[2] > 900 && gone.heli.pos[1] > 80, 'repart vers le large');
  assert.equal(nhPose(NH.gone + 1).heli, null);
  const door = heliPoint(nhPose(20).heli, NH_DOOR);
  assert.ok(door[2] < HOVER[2], 'porte côté digue (face à la caméra de jeu)');
});

test('spectateurs : arrivent au parapet, regardent la mer de dos, repartent ; marchand de journaux avant 18 h, acheteur', () => {
  const s = {x:10, z:9.4, side:1, delay:2};
  assert.equal(spectatorPose(s, 1, 60), null);
  assert.ok(spectatorPose(s, 3, 60).walk);
  const mid = spectatorPose(s, 30, 60);
  assert.deepEqual([mid.x, mid.z, mid.walk, mid.back], [10, 9.4, false, true]);
  assert.equal(spectatorPose(s, 59.99, 60), null, 'parti à la fin');
  const said = new Set(), papers = [];
  for (let m = 0; m < 64; m += 0.25) { const p = vendorPose(m); if (p.vendor.say) said.add(p.vendor.say); if (p.buyer.say) said.add(p.buyer.say); papers.push(p.buyer.paper); }
  assert.equal(said.size, 3, [...said].join(' | '));
  assert.ok(papers[0] === false && papers[papers.length - 1] === true, 'il achète le journal');
  assert.ok(vendorPose(63.9).vendor.x < -10, 'le marchand est passé');
});

test('textes : bulles de 2 lignes de 42 caractères au plus ; répliques du CDC reprises', () => {
  const all = navyTexts();
  for (const s of all) { const lines = bubbleLines(s); assert.ok(lines.length <= 2, s); for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, s); }
  const cdc = readFileSync(new URL('../cdc/repliques.md', import.meta.url), 'utf8');
  for (const s of all) assert.ok(cdc.includes(s.replace(/'/g, '\'')), `réplique absente de cdc/repliques.md : ${s}`);
});

test('maillages : Rafale, porte-avions et NH90 avec insignes de l\'État ; versions de loin légères ; couleurs cuites', () => {
  const faces = (m) => m.faces.length, colors = (m) => new Set(m.faces.map((f) => f.c));
  const raf = rafaleMesh(T, true, true), far = rafaleFar(T, false);
  assert.ok(['#2f5fd0', '#ffffff', '#d8312f', '#151515'].every((c) => colors(raf).has(c)), 'cocarde de l\'aéronavale');
  assert.ok(faces(far) <= 80 && faces(raf) > 4 * faces(far));
  const cdg = cdgMesh(T), mid = cdgMid(T), cf = cdgFar(T);
  assert.ok(colors(cdg).has('#f2f2f2') && colors(mid).has('#f2f2f2'), 'numéro de coque 91');
  assert.ok(faces(cf) <= 80 && faces(mid) < faces(cdg) / 2 && faces(cdg) < 1200);
  const xs = cdg.verts.map((v) => v[0]); assert.ok(Math.max(...xs) - Math.min(...xs) > 250, '261 m');
  const nh = nh90Body(T); assert.ok(colors(nh).has('#2f5fd0') && faces(nh) < 600 && faces(nh90Rotor(T, 1)) < 60);
  const b = bake(cf, [0, 5, 0], {light:[-0.3, 0.9, -0.4], ambient:0.6, fog:'#d4eaf5', haze:0.5});
  assert.ok(b.faces.every((f) => f.e && /^#[0-9a-f]{6}$/.test(f.c)) && b.faces.length === cf.faces.length);
  assert.ok(b.faces.every((f) => !('_rgb' in f)));
});

test('dessin dans la scène : chaque item se dessine sans erreur, sons et vols du drone au bon moment', () => {
  for (const seed of [1, 3]) for (const which of ['nh90', 'porteavions', 'eve']) {
    const d = which === 'eve' ? evDay(seed, 'porteavions') - 1 : evDay(seed, which), {s, report, timeline} = dayOf(seed, d);
    for (const flying of [false, true]) {
      const sc = fakeScene(flying), a = createAnims(sc, createRng(4));
      a.onSound = (k) => sc.rec.sounds.push(k);
      a.plan(d, s, report, timeline);
      const mine = a.items.filter((it) => it.module === 'navy');
      assert.ok(mine.length >= 1);
      const end = Math.max(...mine.filter((it) => it.kind !== 'carrier').map((it) => it.t + it.dur));
      for (let m = 0; m < end + 2; m += 0.5) {
        const n0 = sc.rec.sprites.length; a.update(m);
        for (const f of sc.rec.overlays) f(g2d, sc.project); // calques des modules : jumelles, maillages en vue de jeu, rotor
        for (const sp of sc.rec.sprites.slice(n0)) if (sp.draw) { g2d.save(); sp.draw(g2d); g2d.restore(); }
      }
      if (!flying) assert.ok(sc.rec.meshes.every((x) => !mine.length || x.faces.length < 400), 'vue de jeu : pas de maillage lourd ajouté à la scène');
      assert.ok(sc.rec.meshes.length > 0 || which === 'eve');
      assert.ok(sc.rec.sprites.length > 0);
      if (which === 'nh90') assert.ok(sc.rec.sounds.some((k) => k === 'nh90' || k === 'nh90far'));
      if (which === 'porteavions') assert.ok(sc.rec.sounds.includes('rafale'));
      if (which === 'porteavions' && !flying) {
        assert.ok(sc.rec.bubbles.some(([, t]) => t === NAVY_TX.patrol), 'réplique après une patrouille');
        assert.ok(sc.rec.bubbles.some(([, t]) => t === NAVY_TX.glasses), 'réplique des jumelles');
      }
    }
  }
  for (const k of ['rafale', 'nh90', 'nh90far']) assert.equal(typeof soundRegistered(k), 'function');
  // vols : NH90 pendant la descente, Rafale avant le passage, appontage filmé ; jamais pour le porte-avions seul
  const nh = {kind:'nh90', module:'navy', t:40, dur:NH.dur}, raf = {kind:'rafale', module:'navy', t:80, dur:RAF.end, crowd:[]};
  assert.equal(navyFlight(nh, 2), null);
  assert.equal(navyFlight(nh, NH.down + 1).kind, 'nh90');
  assert.equal(navyFlight(raf, 20), null);
  assert.equal(navyFlight(raf, RAF.pass - 8).kind, 'rafale');
  let now = 100; const pr = chaseFlight(raf, () => now);
  assert.equal(navyFlight(raf, RAF.pass - 5), null, 'trop tard pour se poster');
  // le drone suit l'avion : il le vise pendant le passage, et revient quand l'avion est passé, quelle que soit la vitesse du jeu
  const sc = fakeScene(true), api = {day:() => 34, flying:() => true, scene:sc, mesh() {}, sprite() {}, bubble() {}, overlay() {}, once:() => false, sound() {},
    actor:(k, make) => make(), art:{personSprite:() => ({o:{}, h:1.7, px:44, draw() {}})}};
  drawNavy(raf, RAF.pass - 8, api);
  for (let t = 0; t < 20; t += 0.5) pr.at(t); // la scène échantillonne le trajet : sans effet sur sa durée
  now += 1; assert.ok(pr.duration > 10, 'en attente du passage');
  drawNavy(raf, RAF.pass, api); now += 3;
  const aim = pr.at(4).target, jet = rafalePose(RAF.pass).pos;
  assert.ok(Math.hypot(aim[0] - jet[0], aim[1] - jet[1], aim[2] - jet[2]) < 1e-6, "vise l'avion");
  drawNavy(raf, RAF.pass + 4, api); now += 2;
  assert.ok(Math.abs(pr.duration - (6 + CHASE_OUT)) < 1e-9, "revient une fois l'avion passé");
  now += 30; assert.ok(Math.abs(pr.duration - (6 + CHASE_OUT)) < 1e-9, 'durée fixée');
  assert.ok(pr.at(pr.duration).pos.every((v, i) => Math.abs(v - [-10, 5.2, -6][i]) < 1e-9), 'retour à la caméra de jeu');
  // vol parti tard (avion déjà loin, partie accélérée) : le regard s'arrête 3 minutes après le passage, pas vers le ciel
  drawNavy(raf, RAF.end - 1, api);
  const late = pr.at(CHASE_OUT).target, gone = rafalePose(RAF.pass + 3).pos;
  assert.ok(Math.hypot(late[0] - gone[0], late[1] - gone[1], late[2] - gone[2]) < 1e-6 && late[1] < 60, 'regard au ras de la mer');
  assert.ok(pr.live && pr.follow, 'décor choisi image par image');
  assert.equal(navyFlight({kind:'deck', film:false, jets:2}, 2), null);
  assert.equal(navyFlight({kind:'deck', film:true, jets:2}, 2).kind, 'appontage');
  assert.equal(navyFlight({kind:'carrier'}, 100), null);
  assert.equal(flightRegistered([nh], nh.t + NH.down + 1, 27).kind, 'nh90');
  assert.equal(NAVY_N.deck, 247);
});

test('appontage filmé : visée au milieu du pont, de plus près, retour court', async () => {
  const { DECK_AIM, DECK_FROM, toWorld } = await import('../src/render/navy.js');
  assert.ok(DECK_AIM[0] > -130 && DECK_AIM[0] < 130, 'visée sur le pont (repère du navire : -130 à 130 m)');
  const f = navyFlight({kind:'deck', film:true, jets:3}, 2), shot = f.at(2.5);
  const d = Math.hypot(...shot.pos.map((v, i) => v - shot.target[i]));
  assert.ok(d < 320, `drone à ${d.toFixed(0)} m du pont`);
  assert.deepEqual(shot.target, toWorld(DECK_AIM));
  assert.deepEqual(shot.pos, toWorld(DECK_FROM));
  assert.ok(Math.abs(f.duration - (2.5 + 7 + 1.6)) < 1e-9, 'retour en 1,6 s');
});
