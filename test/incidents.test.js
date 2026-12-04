import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { planIncidents, towMinute, paraDays, horseDays, swimDays, horseMinute, voilierPose, heliPose, firePose, paraPose, horsePose, swimPose,
  incidentTexts, BOAT } from '../src/render/incidents.js';
import { tideAt, tideLevel } from '../src/render/tides.js';
import { planRegistered, drawRegistered, unregisterAnimations, registerAnimations, moduleOf } from '../src/render/registry.js';
import { planDay, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { eventsOn } from '../src/sim/events.js';
import { seaState } from '../src/render/sea.js';
import { createRng } from '../src/sim/rng.js';
import { isGreyDay } from '../src/sim/grey.js';
import { truthOf } from '../src/sim/weather.js';

const ev = (seed, id) => { for (let d = 1; d <= 62; d++) if (eventsOn(seed, d).some((e) => e.id === id)) return d; return 0; };

test('incidents du calendrier : voilier, hélicoptère et feu de poubelle le jour prévu, sans annonce, une fois', () => {
  for (const seed of [1, 2, 3, 17, 40]) {
    const s = initialState(seed);
    for (const [id, kind] of [['voilier', 'voilier'], ['helico', 'helico'], ['poubelle', 'poubelle']]) {
      const d = ev(seed, id);
      for (let day = 1; day <= 62; day++) {
        const its = planIncidents(day, {...s, day}).filter((it) => it.kind === kind);
        assert.equal(its.length, day === d ? 1 : 0, `${id} graine ${seed} jour ${day}`);
        for (const it of its) assert.ok(it.t >= 0 && it.t + it.dur <= 840);
      }
    }
  }
});

test('voilier : échoué le matin, périmètre de police, remis à l\'eau par le tracteur à la marée montante, applaudissements', () => {
  for (const seed of [1, 5, 9, 33]) {
    const d = ev(seed, 'voilier'), it = planIncidents(d, {...initialState(seed), day:d}).find((x) => x.kind === 'voilier');
    assert.equal(it.t, 0);
    assert.equal(it.tow, towMinute(seed, d));
    const a = tideAt(seed, d, it.tow);
    if (it.tow !== 360) assert.ok(a.rising && a.shore <= BOAT[2] + 2.5, 'marée montante au bateau');
    const morning = voilierPose(it, 10);
    assert.ok(morning.tape && morning.police && morning.heel > 0.2 && !morning.tractor);
    const towing = voilierPose(it, it.tow + 5);
    assert.ok(towing.tractor && towing.boat[2] > BOAT[2]);
    assert.ok(voilierPose(it, it.tow + 12).cheer);
    const gone = voilierPose(it, it.dur - 1);
    assert.ok(gone.float && gone.boat[2] > BOAT[2] + 60 && !gone.tape);
  }
});

test('hélicoptère : arrive au-dessus de la mer, treuille le véliplanchiste, repart ; la digue applaudit', () => {
  const it = {n:204, kind:'helico', t:300, dur:42, wz:120};
  const a = heliPose(it, 1), hov = heliPose(it, 15), up = heliPose(it, 20), end = heliPose(it, 41);
  assert.ok(a.heli[0] < hov.heli[0] && a.surfer);
  assert.ok(hov.cable > 15 && Math.abs(hov.heli[2] - 120) < 1);
  assert.ok(up.person && !up.surfer && up.person[1] > -2.55);
  assert.ok(end.heli[0] > 100 && end.cable === 0 && !end.person);
  assert.ok(/Bravo/.test(heliPose(it, 30).say));
});

test('feu de poubelle : fumée noire, camion de pompiers avec sirène, lance à eau, fumée blanche puis plus rien', () => {
  const it = {n:205, kind:'poubelle', t:200, dur:50};
  const p0 = firePose(it, 5), p1 = firePose(it, 10), p2 = firePose(it, 20), p3 = firePose(it, 49);
  assert.ok(p0.fire > 0.9 && p0.smoke > 0.9 && !p0.white && !p0.truck);
  assert.ok(p1.truck && p1.siren);
  assert.ok(p2.firemen.some((f) => f[2]) && p2.white);
  assert.ok(p3.fire === 0 && p3.smoke === 0 && !p3.truck && !p3.firemen.length);
});

test('parachutiste : après-midi de beau temps, vent faible, jour sans événement, une ou deux fois dans l\'été', () => {
  let any = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = initialState(seed), days = paraDays(seed, s.weather);
    assert.ok(days.length <= 2);
    if (days.length === 2) assert.ok(days[1] - days[0] >= 10);
    for (const d of days) {
      any++;
      const w = s.weather[d - 1];
      assert.ok(!isGreyDay(w) && !w.slots[1].rain && (truthOf(w).wind || 0) < 3);
      assert.ok(eventsOn(seed, d).every((e) => e.ambient));
      const it = planIncidents(d, {...s, day:d}).find((x) => x.kind === 'para');
      assert.ok(it.t >= 300 && it.t + it.dur <= 500);
    }
  }
  assert.ok(any > 30, `${any}`);
  const it = {n:248, kind:'para', t:300, dur:38, turn:1};
  assert.ok(paraPose(it, 2).plane && !paraPose(it, 2).jumper);
  assert.ok(paraPose(it, 15).open && paraPose(it, 15).jumper[1] > 0);
  const land = paraPose(it, 33); assert.ok(land.folded && land.jumper[1] === -2.5);
});

test('chevaux : matin tôt à marée basse, sur le sable mouillé découvert ; sauvetage : mer agitée, mer assez proche', () => {
  let h = 0, sw = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = initialState(seed);
    for (const d of horseDays(seed, s.weather)) {
      h++;
      const it = planIncidents(d, {...s, day:d}).find((x) => x.kind === 'chevaux');
      assert.ok(it.t <= 90 && tideLevel(d, it.t) < 0.3 && horseMinute(d) === it.t);
      assert.ok(it.z < tideAt(seed, d, it.t + it.dur).shore - 3, 'sable découvert');
      assert.ok(!s.weather[d - 1].slots[0].rain && eventsOn(seed, d).every((e) => e.ambient));
      const pose = horsePose(it, 8); assert.ok(pose.length >= 1 && pose.every((p) => p.x > -41));
    }
    for (const d of swimDays(seed, s.weather)) {
      sw++;
      assert.equal(seaState(s.weather[d - 1]).state, 'agitée');
      const it = planIncidents(d, {...s, day:d}).find((x) => x.kind === 'sauvetage');
      assert.ok(it.sz < 125);
      const p = swimPose(it, 4), q = swimPose(it, 28);
      assert.ok(p.wave && p.inWater && p.buggy);
      assert.ok(q.blanket && !q.inWater && q.guards.length === 2);
    }
  }
  assert.ok(h > 30 && sw > 5, `${h} / ${sw}`);
});

test('incidents : répliques courtes (2 lignes de 42 caractères au plus)', () => {
  for (const t of incidentTexts()) { const l = bubbleLines(t); assert.ok(l.length <= 2, t); for (const x of l) assert.ok(x.length <= BUBBLE_MAX, t); }
});

test('incidents et marée : ventes, chronologie et plan des autres animations identiques avec ou sans ces modules', () => {
  for (const seed of [3, 12]) {
    for (const d of [ev(seed, 'voilier'), ev(seed, 'helico'), 30]) {
      const s = {...initialState(seed), day:d, slate:true, price:1.5}, sim = simulateDay(s, {deliveryMinute:0});
      const strip = (r) => r.items.filter((it) => it.module !== 'incidents' && it.module !== 'tides').map((it) => [it.n, it.t, it.dur, it.kind]);
      const a = planDay(d, s, sim.report, sim.timeline, {rand:createRng(4), last:new Map()});
      const mods = ['incidents', 'tides'].map((id) => moduleOf(id));
      mods.forEach((m) => unregisterAnimations(m.id));
      let b;
      try { b = planDay(d, s, sim.report, sim.timeline, {rand:createRng(4), last:new Map()}); } finally { mods.forEach((m) => registerAnimations(m)); }
      assert.deepEqual(strip(a), strip(b), `graine ${seed} jour ${d}`);
      assert.deepEqual(simulateDay(s, {deliveryMinute:0}).report, sim.report);
    }
  }
});

test('incidents : module du registre ; dessin dans une scène factice sans erreur', () => {
  for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8'), {filename:f});
  const seed = 2, s = initialState(seed), d = ev(seed, 'poubelle');
  const its = planRegistered(d, {...s, day:d}).filter((it) => it.module === 'incidents' || it.module === 'tides');
  assert.ok(its.some((it) => it.kind === 'poubelle'));
  const rec = {sprites:0, bubbles:0, overlays:0, sounds:[]};
  const fakeCtx = new Proxy({}, {get:(o, k) => (k in o ? o[k] : () => {}), set:(o, k, v) => { o[k] = v; return true; }});
  const api = {art:{personSprite:() => ({pos:[0, 0, 0], h:1.7, o:{}}), splash:() => ({}), POLICE:{}, FISHER:{}, KID:{}},
    actor:(() => { const m = new Map(); return (k, mk) => { if (!m.has(k)) m.set(k, mk()); return m.get(k); }; })(),
    sprite:(spr) => { rec.sprites++; if (spr.draw) spr.draw(fakeCtx); }, bubble:() => rec.bubbles++, overlay:(f) => { rec.overlays++; f(fakeCtx, () => [1, 2, 3]); },
    sound:(k) => rec.sounds.push(k), once:(() => { const seen = new Set(); return (it, k) => { const key = it.n + k; if (seen.has(key)) return false; seen.add(key); return true; }; })(), day:() => d};
  const all = [...its,
    {n:219, kind:'voilier', t:0, dur:300, tow:250, module:'incidents'}, {n:204, kind:'helico', t:0, dur:42, wz:120, module:'incidents'},
    {n:248, kind:'para', t:0, dur:38, turn:-1, module:'incidents'}, {n:249, kind:'chevaux', t:0, dur:22, count:4, z:75, coats:[0, 1, 2, 3], module:'incidents'},
    {n:250, kind:'sauvetage', t:0, dur:42, sz:90, module:'incidents'}];
  for (const it of all) for (let m = 0; m < it.dur; m += 1.5) drawRegistered(it, m, api);
  assert.ok(rec.sprites > 100 && rec.bubbles > 10 && rec.overlays > 5);
  for (const k of ['siren', 'rotor', 'cheer', 'plane', 'whistle']) assert.ok(rec.sounds.includes(k), k);
});
