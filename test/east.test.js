import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/engine/poly3d.js';
import { planEast, eastPose, boatPose, tractorPose, petanquePose, eastDecor, eastIdle, groundY, rampY, fineEast, calmSea,
  RAMP, PLAT, COURT, SAND_Y, WALL_Z, WATER_Z, TRACTOR_PARK, EAST_N } from '../src/render/east.js';
import { PHRASES } from '../src/render/phrases.js';
import { planDay, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { flightPath } from '../src/render/drone-view.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const T = globalThis.CAM.P3;
const summer = (seeds, f) => { for (const seed of seeds) { const s = initialState(seed); for (let d = 1; d <= 62; d++) f(s, d, planEast(d, {...s, day:d})); } };
const range = (a, b) => Array.from({length:b - a + 1}, (_, i) => a + i);
const dusk = (day) => (22 - 1.25 * (day - 1) / 61 - 9) * 60;

test('cale : 4 m de large, de la promenade à la plage, pente douce et continue', () => {
  assert.equal(RAMP.x1 - RAMP.x0, 4);
  assert.equal(groundY(RAMP.axis, RAMP.z0) + 0, 0, 'en haut, au niveau de la promenade');
  assert.equal(groundY(RAMP.axis, RAMP.z0 - 1), 0);
  assert.equal(groundY(RAMP.axis, RAMP.z1), SAND_Y, 'en bas, au niveau du sable');
  assert.equal(groundY(RAMP.axis, RAMP.z1 + 1), SAND_Y);
  assert.ok(RAMP.z0 <= WALL_Z && RAMP.z1 > WALL_Z, 'elle franchit le mur de la digue');
  const grade = -SAND_Y / (RAMP.z1 - RAMP.z0);
  assert.ok(grade > 0.08 && grade <= 0.15, `pente ${(grade * 100).toFixed(1)} %`);
  for (let z = RAMP.z0; z < RAMP.z1; z += 0.25) assert.ok(rampY(z + 0.25) < rampY(z) && rampY(z) - rampY(z + 0.25) < 0.05);
  // terre-plein et terrain de pétanque au niveau de la promenade, à l'est de la cale
  assert.ok(PLAT.x0 >= RAMP.x1 && COURT.x0 > PLAT.x0 && COURT.x1 < PLAT.x1 && COURT.z0 > PLAT.z0 && COURT.z1 < PLAT.z1);
  assert.equal(groundY((COURT.x0 + COURT.x1) / 2, (COURT.z0 + COURT.z1) / 2), 0);
  assert.ok(COURT.x1 - COURT.x0 >= 10 && COURT.z1 - COURT.z0 >= 3, 'terrain de 12 × 4 m');
});

test('décor de l\'est : maillages légers, cale du haut de la promenade jusqu\'au sable, pièces de 20 m au plus', () => {
  const ms = eastDecor(T);
  const faces = ms.reduce((s, m) => s + m.faces.length, 0);
  assert.ok(faces < 2500, `${faces} faces`);
  let rampTop = Infinity, rampBottom = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const m of ms) {
    for (const f of m.faces) {
      const v = f.i.map((k) => m.verts[k]), xs = v.map((p) => p[0]);
      assert.ok(Math.max(...xs) - Math.min(...xs) <= 40.01, 'face trop longue (moteur : face écartée si un sommet est derrière la caméra)');
      if (v.every((p) => p[0] >= RAMP.x0 && p[0] <= RAMP.x1 && p[2] >= RAMP.z0 && p[2] <= RAMP.z1) && !v.every((p) => p[1] === v[0][1]) && !v.every((p) => p[0] === v[0][0])) { // dalles en pente (ni murets ni sol plat)
        for (const p of v) { rampTop = Math.min(rampTop, p[2]); rampBottom = Math.max(rampBottom, p[2]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      }
    }
  }
  assert.equal(rampTop, RAMP.z0); assert.equal(rampBottom, RAMP.z1);
  assert.equal(maxY, 0); assert.equal(minY, SAND_Y);
});

test('n° 270 : une à deux fois par beau jour, mer calme ou peu agitée seulement, aux bonnes heures', () => {
  let fine = 0, two = 0, out = 0;
  summer(range(1, 40), (s, d, items) => {
    const w = s.weather[d - 1], boats = items.filter((it) => it.n === EAST_N.boat);
    if (!fineEast(w) || !calmSea(w)) { assert.equal(boats.length, 0, `graine ${s.seed}, jour ${d}`); return; }
    fine++;
    assert.ok(boats.length >= 1 && boats.length <= 2, `graine ${s.seed}, jour ${d} : ${boats.length}`);
    if (boats.length === 2) two++;
    for (const b of boats) {
      assert.ok(b.t >= 20 && b.t + b.dur <= dusk(d), `${b.t} + ${b.dur}`);
      if (b.dir === 'out') { out++; assert.ok(b.t >= 400, 'sortie de l\'eau le soir'); }
      else assert.equal(b.dir, 'in');
    }
  });
  assert.ok(fine > 500 && two > fine * 0.3 && two < fine * 0.8 && out > 50, `${fine} beaux jours, ${two} doubles, ${out} sorties de l'eau`);
});

test('n° 271 et 272 : tracteur de temps en temps, pétanque l\'après-midi, la cale à un seul engin à la fois', () => {
  let days = 0, tractors = 0, rake = 0, tow = 0, games = 0, family = 0;
  summer(range(1, 30), (s, d, items) => {
    days++;
    const w = s.weather[d - 1], ramp = items.filter((it) => it.sub !== 'petanque').sort((a, b) => a.t - b.t);
    for (let i = 1; i < ramp.length; i++) assert.ok(ramp[i].t >= ramp[i - 1].t + ramp[i - 1].dur, `graine ${s.seed}, jour ${d} : chevauchement`);
    for (const it of items) {
      if (it.sub === 'tractor') {
        tractors++; it.job === 'rake' ? rake++ : tow++;
        if (it.job === 'rake') assert.ok(it.t >= 480, 'ratissage en fin de journée');
        else assert.ok(fineEast(w) && calmSea(w));
        for (let t = it.t; t < it.t + it.dur; t += 10) assert.ok(!w.slots[t < 240 ? 0 : t < 480 ? 1 : 2].rain, 'pas sous la pluie');
      }
      if (it.sub === 'petanque') {
        games++; if (it.family) family++;
        assert.ok(it.t >= 300 && it.t + it.dur <= 690, `${it.t} + ${it.dur}`);
        assert.ok(!w.slots[1].rain && !w.slots[2].rain);
        assert.ok(it.players.length >= 2 && it.players.length <= 4);
        if (!it.family) assert.ok(it.players.every((p) => ['#e8e8e8', '#9a9a9a'].includes(p.hair)), 'retraités aux cheveux blancs ou gris');
        else assert.ok(it.players.some((p) => p.kid));
      }
    }
  });
  assert.ok(tractors > days * 0.12 && tractors < days * 0.45 && rake > 0 && tow > 0, `${tractors} sorties du tracteur sur ${days} jours`);
  assert.ok(games > days * 0.25 && family > games * 0.15 && family < games * 0.5, `${games} parties, ${family} en famille`);
});

const boatDay = (dir) => { for (let seed = 1; ; seed++) { const s = initialState(seed); for (let d = 1; d <= 62; d++) { const it = planEast(d, {...s, day:d}).find((x) => x.sub === 'boat' && x.dir === dir); if (it) return it; } } };

test('n° 270 : la voiture recule doucement sur la cale, on détache le bateau, elle remonte sans lui', () => {
  const it = boatDay('in'), poses = [];
  for (let m = 0; m <= it.dur; m += 0.25) poses.push([m, boatPose(it, m)]);
  const onRamp = poses.filter(([, p]) => p.cars.length && p.cars[0].z > RAMP.z0 + 1 && p.cars[0].z < RAMP.z1 && p.boats[0]?.on === 'trailer');
  assert.ok(onRamp.length > 10, 'la voiture descend la cale avec le bateau');
  let backing = 0;
  for (let i = 1; i < onRamp.length; i++) {
    const [m0, a] = onRamp[i - 1], [m1, b] = onRamp[i], ca = a.cars[0], cb = b.cars[0];
    if (cb.z <= ca.z) continue;
    backing++;
    assert.ok(Math.cos(cb.yaw) < -0.95, 'capot tourné vers la promenade : marche arrière');
    assert.ok((cb.z - ca.z) / (m1 - m0) < 0.8, 'tout doucement');
    assert.ok(b.trailers[0].z > cb.z && b.trailers[0].y < cb.y, 'la remorque passe devant, plus bas sur la cale');
    assert.ok(b.boats[0].z > cb.z);
    assert.ok(cb.pitch < 0, 'sur la pente, le capot plus haut que le coffre');
  }
  assert.ok(backing > 10);
  // le bateau glisse sur le sable, poussé jusqu'à l'eau ; la voiture repart sans bateau, en marche avant
  const later = poses.filter(([, p]) => p.boats.length && p.boats[0].on !== 'trailer');
  assert.ok(later.some(([, p]) => p.boats[0].on === 'water' && p.people.some((q) => q.inBoat)), 'le propriétaire part à bord');
  assert.ok(later.some(([, p]) => p.people.length && p.boats[0].on === 'sand' && p.people[0].walk), 'il pousse le bateau');
  const leaving = poses.filter(([, p]) => p.cars.length && p.boats.every((b) => b.on !== 'trailer'));
  const lz = leaving.map(([, p]) => p.cars[0]);
  assert.ok(lz.length > 10 && lz[lz.length - 1].x > 60, 'la voiture repart vers la rue');
  assert.ok(lz.some((c) => c.z > RAMP.z0 && Math.cos(c.yaw) < -0.95), 'remonte la cale en marche avant');
  assert.ok(poses.some(([, p]) => p.people.length && !p.people[0].inBoat && Math.abs(p.people[0].x - RAMP.axis) < 2 && p.boats[0]?.on === 'trailer'), 'quelqu\'un détache le bateau');
  assert.ok(boatPose(it, it.dur + 1).cars.length === 0);
});

test('n° 270, le soir : le bateau rentre, la voiture recule et repart avec le bateau sur sa remorque', () => {
  const it = boatDay('out');
  const first = boatPose(it, 1), last = boatPose(it, it.dur - 2);
  assert.equal(first.boats[0].on, 'water'); assert.equal(first.cars.length, 0);
  assert.equal(last.boats[0].on, 'trailer'); assert.equal(last.cars.length, 1);
  assert.ok(last.cars[0].x > 60);
  let backing = false;
  for (let m = 0; m < it.dur; m += 0.5) { const p = boatPose(it, m); if (p.cars.length && p.cars[0].z > RAMP.z0 + 2 && Math.cos(p.cars[0].yaw) < -0.95 && p.boats[0].on === 'sand') backing = true; }
  assert.ok(backing);
});

test('n° 271 : le tracteur descend sur la plage puis revient à sa place', () => {
  for (const job of ['rake', 'tow']) {
    let it = null;
    summer(range(1, 20), (s, d, items) => { it ||= items.find((x) => x.sub === 'tractor' && x.job === job); });
    assert.ok(it, job);
    let sand = false, rakeDown = false;
    for (let m = 0; m < it.dur; m += 0.5) {
      const p = tractorPose(it, m), t = p.tractors[0];
      if (t && t.z > RAMP.z1 + 2 && t.y === SAND_Y) sand = true;
      if (p.rakes.some((r) => r.y === SAND_Y)) rakeDown = true;
    }
    assert.ok(sand, `${job} : sur le sable`);
    if (job === 'rake') assert.ok(rakeDown, 'râteau baissé sur le sable');
    const end = tractorPose(it, it.dur - 0.01).tractors[0];
    assert.ok(Math.hypot(end.x - TRACTOR_PARK[0], end.z - TRACTOR_PARK[1]) < 0.5 && Math.abs(Math.sin(end.yaw) + 1) < 0.01, `${job} : garé à sa place`);
    if (job === 'tow') {
      const mid = tractorPose(it, it.dur * 0.6);
      assert.ok(mid.boats.length === 1 && mid.boats[0].kind === 'fishing');
      assert.ok(eastIdle([it], it.t + it.dur + 1).fishingBoat && !eastIdle([it], it.t + 1).fishingBoat);
    }
    assert.ok(!eastIdle([it], it.t + 1).tractor && eastIdle([it], it.t + it.dur).tractor);
  }
});

test('n° 272 : on lance des boules sur le terrain, cochonnet compris ; répliques courtes', () => {
  let it = null;
  summer(range(1, 10), (s, d, items) => { it ||= items.find((x) => x.sub === 'petanque'); });
  let throws = 0, inside = true, says = new Set(), jack = false;
  for (let m = 0; m < it.dur; m += 0.25) {
    const p = petanquePose(it, m);
    if (p.people.some((q) => q.throwing)) throws++;
    for (const b of p.boules) { if (b.jack) jack = true; if (b.y < 0.1) inside &&= b.x >= COURT.x0 && b.x <= COURT.x1 && b.z >= COURT.z0 && b.z <= COURT.z1; }
    if (p.say) says.add(p.say.text);
  }
  assert.ok(throws > 10 && jack && inside, `${throws} lancers`);
  assert.ok(says.size >= 2);
  for (const t of says) assert.ok([...PHRASES.petanque, ...PHRASES.petanque_kids].includes(t));
  for (const s of [...PHRASES.petanque, ...PHRASES.petanque_kids]) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2 && lines.every((l) => l.length <= BUBBLE_MAX), s);
  }
  assert.ok(PHRASES.petanque.includes('Elle est devant !') && PHRASES.petanque.includes('Tu tires ou tu pointes ?'));
});

test('poses finies à toute minute, déterministes', () => {
  summer([2, 9], (s, d, items) => {
    for (const it of items) for (let m = 0; m <= it.dur; m += 1.5) {
      const p = eastPose(it, m);
      for (const o of [...p.cars, ...p.trailers, ...p.boats, ...p.tractors, ...p.rakes, ...p.people, ...p.boules]) for (const k of ['x', 'y', 'z']) assert.ok(Number.isFinite(o[k]), `${it.sub} ${m}`);
    }
    assert.deepEqual(planEast(d, {...s, day:d}), items);
  });
});

test('animations de l\'est : ventes et autres animations identiques à graine égale', () => {
  for (const seed of [3, 11]) {
    const s0 = initialState(seed);
    for (const d of [2, 5, 9]) {
      const s = {...s0, day:d, slate:true, price:1.5};
      const a = simulateDay(s, {deliveryMinute:0}), b = simulateDay(s, {deliveryMinute:0});
      assert.deepEqual(a.report, b.report);
      const withEast = planDay(d, s, a.report, a.timeline, {rand:createRng(4), last:new Map()});
      const without = planDay(d, s, a.report, a.timeline, {rand:createRng(4), last:new Map(), noEast:true});
      assert.deepEqual(withEast.items.filter((it) => it.kind !== 'east'), without.items);
      assert.deepEqual(withEast.timeline, without.timeline);
      assert.deepEqual(withEast.items.filter((it) => it.kind === 'east'), planEast(d, s));
    }
  }
});

test('vue drone : le survol de l\'est passe au-dessus de la cale et du terrain de pétanque', () => {
  const p = flightPath('est', 4);
  assert.ok(p.duration >= 10 && p.duration <= 12);
  let near = Infinity;
  for (let t = 0; t < p.duration; t += 0.1) { const q = p.at(t); near = Math.min(near, Math.hypot(q.pos[0] - (RAMP.axis + COURT.x0) / 2, q.pos[2] - 20)); }
  assert.ok(near < 25, `${near.toFixed(1)} m`);
  assert.ok(p.at(0).pos[0] > 150, 'départ à l\'est, au large');
  assert.ok(WATER_Z > RAMP.z1);
});
