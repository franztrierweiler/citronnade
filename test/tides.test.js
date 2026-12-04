import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tideLevel, tidePhase, tideTimes, tideCoef, bigTideDay, exceptional, shoreZ, tideAt, planTides, estranCandidates, minShore,
  netsPose, tideTexts, ESTRAN, TIDE_PERIOD, setTideSeed, shoreNow, tideDay, flyShoreZ, estranMeshes, shadeGround, promPose } from '../src/render/tides.js';
import { planRegistered } from '../src/render/registry.js';
import { bubbleLines, BUBBLE_MAX, planDay } from '../src/render/anims.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { initialState } from '../src/sim/game.js';
import { summerEvents } from '../src/sim/events.js';

test('marée : deux basses mers par jour, 50 minutes plus tard chaque jour, hauteur de 0 à 1', () => {
  for (let d = 1; d <= 62; d++) {
    const lows = tideTimes(d, 0, -540, 900), highs = tideTimes(d, 0.5, -540, 900);
    assert.ok(lows.length >= 1 && lows.length <= 2 && highs.length >= 1 && highs.length <= 2, `jour ${d}`);
    for (const m of lows) assert.ok(tideLevel(d, m) < 1e-3);
    for (const m of highs) assert.ok(tideLevel(d, m) > 0.999);
    const a = tideTimes(d, 0, -540, 900 + TIDE_PERIOD);
    assert.ok(Math.abs(a[1] - a[0] - TIDE_PERIOD) <= 1);
  }
  // décalage d'un jour à l'autre : environ 50 minutes
  const l1 = tideTimes(10, 0, 0, 745)[0], l2 = tideTimes(11, 0, 0, 800).find((m) => Math.abs(m - l1 - 50) < 5);
  assert.ok(l2 !== undefined, `${l1} → ${tideTimes(11, 0, 0, 800)}`);
  for (let m = 0; m < 840; m += 7) { const v = tideLevel(5, m); assert.ok(v >= 0 && v <= 1); assert.ok(tidePhase(5, m) >= 0 && tidePhase(5, m) < 1); }
  // continuité à minuit (temps absolu)
  assert.ok(Math.abs(tideLevel(3, 900) - tideLevel(4, -540)) < 1e-9);
});

test('marée : coefficient au plus haut le jour de la grande marée du calendrier, marée exceptionnelle ce jour-là seulement', () => {
  for (const seed of [1, 7, 42, 99]) {
    const big = bigTideDay(seed);
    assert.equal(big, summerEvents(seed).find((e) => e.id === 'maree').day);
    for (let d = 1; d <= 62; d++) {
      const c = tideCoef(seed, d);
      assert.ok(c >= 30 && c <= 120, `${c}`);
      assert.equal(exceptional(seed, d), d === big);
      if (d !== big) assert.ok(c <= 100 && c < tideCoef(seed, big));
    }
  }
});

test('marée : rivage loin à basse mer, au bord du sable mouillé à pleine mer, au pied de la digue le jour exceptionnel', () => {
  for (const c of [36, 70, 100]) {
    assert.ok(shoreZ(0, c) > 160, `${shoreZ(0, c)}`);
    assert.ok(shoreZ(1, c) > 62 && shoreZ(1, c) < 70);
  }
  assert.ok(shoreZ(0, 100) > shoreZ(0, 40)); // grand coefficient : estran découvert plus loin
  assert.ok(shoreZ(1, 118, true) < 14 && shoreZ(1, 118, true) > 10.55);
  assert.ok(shoreZ(0, 118, true) > 280);
  const seed = 5, big = bigTideDay(seed), hi = tideTimes(big, 0.5, 0, 840)[0];
  assert.ok(tideAt(seed, big, hi).shore < 14 && tideAt(seed, big, hi).exc);
  setTideSeed(seed);
  assert.equal(shoreNow(big, hi), tideAt(seed, big, hi).shore);
  assert.ok(tideDay(big).exc && tideDay(big).near < 11);
  assert.ok(!tideDay(big === 3 ? 4 : 3).exc && tideDay(3).near > 55);
});

test('estran : flaques et rivières sur le sable mouillé, entre le sable sec et la basse mer', () => {
  assert.ok(ESTRAN.puddles.length > 30 && ESTRAN.rivers.length >= 4);
  for (const p of ESTRAN.puddles) assert.ok(p.z >= 64 && p.z <= 290 && p.w > 0);
  for (const r of ESTRAN.rivers) { assert.ok(r[0][1] <= 66); for (const [, z, w] of r) assert.ok(z >= 62 && w > 0 && w < 5); }
});

const near = (seed) => ({...initialState(seed)});
test('estran : animations à marée basse seulement, zone découverte, pas de pluie, pas deux fois en 3 jours', () => {
  let count = 0;
  for (const seed of [1, 2, 3, 11, 23]) {
    const s = near(seed), last = new Map();
    for (let d = 1; d <= 62; d++) {
      const items = planTides(d, {...s, day:d}).filter((it) => it.kind !== 'board' && it.kind !== 'surge' && ![28, 41, 55].includes(it.n));
      for (const it of items) {
        count++;
        assert.ok(it.t >= 0 && it.t + it.dur <= 840, `${it.n} ${it.t}`);
        assert.ok(estranCandidates(seed, d, s.weather[d - 1]).some((c) => c.n === it.n && c.t === it.t), 'candidat');
        assert.ok(minShore(seed, d, it.t, it.t + it.dur) > 85, 'zone découverte');
        const w = s.weather[d - 1].slots; assert.ok(!w[Math.min(2, Math.floor(it.t / 240))].rain);
        if (!(it.n === 217 && exceptional(seed, d))) { if (last.has(it.n)) assert.ok(d - last.get(it.n) >= 3, `${it.n} jours ${last.get(it.n)} et ${d}`); }
        last.set(it.n, d);
      }
      assert.deepEqual(planTides(d, {...s, day:d}).map((it) => [it.n, it.t]), [...planTides(d, {...s, day:d})].map((it) => [it.n, it.t])); // déterministe
    }
  }
  assert.ok(count > 60, `${count}`);
});

test('grande marée : beaucoup de pêcheurs à pied, panneau « GRANDE MARÉE », mer au pied de la digue (n° 244)', () => {
  for (const seed of [1, 4, 8]) {
    const s = near(seed), d = bigTideDay(seed), items = planTides(d, {...s, day:d});
    const board = items.find((it) => it.n === 235);
    assert.ok(board.big && board.coef > 110);
    const nets = items.find((it) => it.n === 217);
    if (nets) assert.ok(nets.fishers.length >= 9);
    const surge = items.find((it) => it.n === 244);
    assert.ok(surge, `graine ${seed}`);
    assert.ok(tideAt(seed, d, surge.t + surge.dur / 2).shore < 20);
    // autres jours : panneau ordinaire, pas de 244
    const o = planTides(d === 10 ? 11 : 10, {...s, day:10});
    assert.ok(!o.find((it) => it.n === 235).big && !o.some((it) => it.n === 244));
  }
});

test('pêcheurs : partent vers les filets, travaillent, reviennent avec un seau plein vers l\'escalier', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = near(seed);
    for (let d = 1; d <= 62; d++) {
      const it = planTides(d, {...s, day:d}).find((x) => x.n === 217); if (!it) continue;
      const mid = netsPose(it, it.dur * 0.5), end = netsPose(it, it.dur - 0.5);
      assert.ok(mid.some((p) => p && !p.walk), 'au travail');
      assert.ok(end.every((p) => !p || (p.full && p.z < 60)), 'retour');
      return;
    }
  }
  assert.fail('aucun pêcheur');
});

test('vue drone : rangées du sol déplacées au rivage, dans l\'ordre ; flaques découvertes seulement', () => {
  const rows = [10.55, 36, 62, 71.5, 73, 100, 145, 210, 300, 430, 560];
  for (const S of [12.8, 40, 64, 73, 150, 302]) {
    const z = rows.map((r) => flyShoreZ(r, S));
    for (let i = 1; i < z.length; i++) assert.ok(z[i] > z[i - 1], `S ${S} : ${z}`);
    assert.ok(Math.abs(flyShoreZ(73, S) - S) < 1e-9);
    assert.equal(flyShoreZ(10.55, S), 10.55); assert.equal(flyShoreZ(430, S), 430); assert.equal(flyShoreZ(560, S), 560);
  }
  assert.equal(flyShoreZ(36, 73), 36); assert.equal(flyShoreZ(100, 73), 100); // marée du décor figé : sol inchangé
  assert.equal(estranMeshes(70), null);
  const a = estranMeshes(120), b = estranMeshes(280);
  assert.ok(a.faces.length < b.faces.length);
  for (const v of a.verts) assert.ok(v[2] < 121);
  assert.equal(estranMeshes(280.6), estranMeshes(280)); // par paliers, en cache
});

test('devant le stand : enfant au crabe (28) et pêcheur à l\'épuisette (55) à marée basse, chien mouillé (41) à marée haute', () => {
  const seen = {28:0, 41:0, 55:0};
  for (const seed of [1, 2, 3, 11, 23, 31]) {
    const s = near(seed), last = new Map();
    for (let d = 2; d <= 62; d++) {
      const st = {...s, day:d, slate:true, price:1.5}, sim = simulateDay(st, {deliveryMinute:0});
      const {items} = planDay(d, st, sim.report, sim.timeline, {rand:createRng(4), last:new Map()});
      const mine = items.filter((it) => it.module === 'tides' && [28, 41, 55].includes(it.n));
      for (const it of mine) {
        seen[it.n]++;
        const lv = tideLevel(d, it.t + 17);
        if (it.n === 41) assert.ok(lv > 0.75, `41 hauteur ${lv}`); else assert.ok(lv < 0.45, `${it.n} hauteur ${lv}`);
        assert.ok(!s.weather[d - 1].slots[Math.min(2, Math.floor(it.t / 240))].rain);
        assert.ok(it.t + it.dur <= 840);
        for (const v of items) if (v.steps && v.kind !== 'ride' && v.n !== 274) // fleurs (274) : planifiées après les modules, dans l'allée seulement
          assert.ok(it.t >= v.t + v.dur - (v.hold || 0) || it.t + it.dur <= v.t, `visiteur ${v.n} et ${it.n} jour ${d}`);
        if (last.has(it.n)) assert.ok(d - last.get(it.n) >= 3);
        last.set(it.n, d);
      }
    }
  }
  assert.ok(seen[28] > 5 && seen[41] > 5 && seen[55] > 5, JSON.stringify(seen));
  assert.deepEqual([promPose(0).walk, promPose(15).say, promPose(20).say, promPose(33).walk], [true, 0, 1, true]);
});

test('marée : répliques courtes (2 lignes de 42 caractères au plus)', () => {
  for (const t of tideTexts()) { const l = bubbleLines(t); assert.ok(l.length <= 2, t); for (const x of l) assert.ok(x.length <= BUBBLE_MAX, t); }
});

test('marée : module du registre, panneau chaque jour', () => {
  const s = near(3), its = planRegistered(12, {...s, day:12}).filter((it) => it.module === 'tides');
  assert.ok(its.some((it) => it.n === 235));
});
