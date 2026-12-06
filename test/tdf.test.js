// Tour de France du 5 juillet (n° 288, 290, tdf.js), fête de l'Indépendance du 4 juillet (n° 289) : calendrier, demande,
// foule de la digue, animations les bons jours seulement, véhicules en 3D, répliques exactes, une du journal, ventes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createAnims, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { moduleRng } from '../src/render/registry.js';
import { planTdf, drawTdf, tdfFlight, followFlight, pressSay, headX, along, heliPos, ROAD_Z, giftPose, tdfTexts, TDF_TX, TDF_N, CAMILLE_N, X_FROM, PEL_V, CAR_V, SAY_AT, EVENING_AT, BROW_AT } from '../src/render/tdf.js';
import { FLOATS, floatModel, teamCarModel, directorModel, broomModel, motoModel, heliModel, carModel } from '../src/render/tdf-art.js';
import { planBeach, USA_STEPS, TX as BEACH_TX } from '../src/render/events-beach.js';
import { planGestures } from '../src/render/gestures.js';
import { planCloseups } from '../src/render/closeups.js';
import { crowdBoost, walkerPool } from '../src/render/density.js';
import { EVENTS, RANDOM_EVENTS, summerEvents, eventsOn, eventFactor, eventMinClass, announcementsFor } from '../src/sim/events.js';
import { groupPlan } from '../src/sim/groups.js';
import { uneThemes, journalOf } from '../src/ui/journal.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { unregisterDayEffect, registerDayEffect } from '../src/sim/effects.js';
import { GROUPS_EFFECT } from '../src/sim/groups.js';
import { createRng } from '../src/sim/rng.js';
import { isGreyDay } from '../src/sim/grey.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

const SEEDS = [1, 2, 3, 7, 42];
const stateOf = (seed, d) => ({...initialState(seed), day:d, slate:true, price:1.5});
const plan = (seed, d) => planTdf(d, stateOf(seed, d), moduleRng(seed, d, 'tdf'));
const sunny = (t) => ({temp:t, rain:false, sky:'sun'});
const g2d = new Proxy({}, {get:(t, k) => (k in t ? t[k] : () => ({addColorStop() {}})), set:(t, k, v) => { t[k] = v; return true; }});
function fakeScene(flying = false) {
  const rec = {sprites:[], meshes:[], bubbles:[], sounds:[], overlays:[]};
  return {rec, flying, sunny:true, camille:{pos:[0, 0, 0]}, overlays:{add:(f) => rec.overlays.push(f)}, setTimeline() {}, setStandMode() {}, setObstacle() {}, camPos:[-10, 5.2, -6], camF:800,
    project:() => [480, 270, 50],
    sprites:{add:(s) => rec.sprites.push(s), remove() {}}, meshes:{add:(m) => rec.meshes.push(m), remove() {}}, bubbles:{add:(p, t) => rec.bubbles.push([p, t])}};
}

test('calendrier : Tour de France le 5 juillet (jour 5, fixe, annoncé la veille), aucun autre grand événement ce jour-là', () => {
  const e = EVENTS.find((x) => x.id === 'tour');
  assert.ok(e.fixed && e.day === 5 && e.span === 1 && e.announce && e.demand === 8 && e.minClass === 2 && e.crowd === 15);
  assert.equal(e.label, 'Tour de France');
  assert.deepEqual(e.text, ['Demain, 5 juillet : le Tour de France', 'passe à Villers, devant ton stand !']);
  for (const l of e.text) assert.ok(l.length <= 42, l);
  const ind = EVENTS.find((x) => x.id === 'independance');
  assert.ok(ind.fixed && ind.day === 4 && ind.ambient && ind.demand === 1.1);
  for (const l of ind.text) assert.ok(l.length <= 42, l);
  for (let seed = 1; seed <= 300; seed++) {
    const on5 = eventsOn(seed, 5).map((x) => x.id), on4 = eventsOn(seed, 4).map((x) => x.id);
    assert.deepEqual(on5, ['tour'], `graine ${seed} : ${on5}`);
    assert.ok(on4.includes('chateaux') && on4.includes('independance'), `graine ${seed}`);
    assert.ok(on4.filter((id) => !['chateaux', 'independance'].includes(id)).every((id) => !RANDOM_EVENTS.some((r) => r.id === id)), 'pas d\'événement tiré le 4');
    assert.ok(summerEvents(seed).filter((x) => !x.fixed && !x.ambient).every((x) => x.day > 5 || x.day + x.span - 1 < 4), `graine ${seed} : rien de mobile le 4 ni le 5`);
    assert.ok(announcementsFor(seed, 4).some((m) => m.lines.join(' ') === e.text.join(' ')), 'annonce la veille');
    assert.equal(eventFactor(seed, 5, 1), 8); assert.equal(eventMinClass(seed, 5), 2); assert.equal(eventMinClass(seed, 6), 0);
  }
});

test('foule de la digue : promeneurs ×5 le 5 juillet, ×60 le 14 juillet dès 11 h, ×1 sinon', () => {
  assert.equal(crowdBoost(5, 0), 15); assert.equal(crowdBoost(5, 600), 15); assert.equal(walkerPool(5), 300);
  assert.equal(crowdBoost(5, 300, 7), 15); assert.equal(walkerPool(5, 7), 300);
  assert.equal(crowdBoost(14, 119), 1); assert.equal(crowdBoost(14, 120), 60); assert.equal(walkerPool(14), 1000);
  assert.equal(crowdBoost(4, 300), 1); assert.equal(crowdBoost(6, 300), 1); assert.equal(walkerPool(6), 20);
});

test('Tour de France : animations le 5 juillet seulement ; caravane vers 11 h 30, peloton en début d\'après-midi', () => {
  for (const seed of SEEDS) {
    for (const d of [2, 3, 4, 6, 7, 14, 30]) assert.deepEqual(plan(seed, d), [], `graine ${seed}, jour ${d}`);
    const its = plan(seed, 5), by = (k) => its.filter((it) => it.kind === k);
    assert.equal(by('crowd').length, 1); assert.equal(by('caravan').length, 1); assert.equal(by('peloton').length, 1);
    const cv = by('caravan')[0], pl = by('peloton')[0], cr = by('crowd')[0];
    assert.ok(its.filter((it) => it.kind !== 'say' && it.kind !== 'brow').every((it) => it.n === TDF_N));
    const atStand = (it, v) => it.t + X_FROM / v; // la tête de course passe devant le stand (x = 0)
    assert.ok(atStand(cv, CAR_V) >= 150 && atStand(cv, CAR_V) <= 200, 'caravane en fin de matinée');
    assert.ok(atStand(pl, PEL_V) >= 240 && atStand(pl, PEL_V) <= 330, 'peloton en début d\'après-midi');
    assert.ok(pl.t >= cv.t + cv.dur, 'le peloton après la caravane');
    assert.ok(cr.t <= cv.t && cr.t + cr.dur >= pl.t + pl.dur, 'spectateurs en place avant et pendant');
    // spectateurs des deux côtés, beaucoup de drapeaux
    assert.ok(cr.people.filter((p) => p.z > -8 && p.z < -2.4).length >= 100 && cr.people.filter((p) => p.z < -14).length >= 60, 'deux trottoirs de l’avenue');
    assert.ok(cr.people.filter((p) => p.flag).length >= cr.people.length * 0.4);
    assert.ok(cr.people.every((p) => p.z < -1), 'personne sur la promenade');
    assert.ok(cr.people.filter((p) => p.z > -2.4).every((p) => p.x <= -8 || p.x >= 8), 'personne devant le stand');
    // peloton : maillot jaune en tête, une quarantaine de coureurs, motos, voiture de direction, voitures d'équipe, voiture-balai, hélicoptère
    assert.equal(pl.riders[0].d, 0); assert.ok(pl.riders[0].yellow && pl.riders[0].jersey === '#f6d12a');
    assert.ok(pl.riders.length >= 40 && pl.riders.slice(1).every((r) => r.d > 0 && !r.yellow));
    const kinds = pl.vehicles.map((v) => v.kind);
    assert.ok(kinds.filter((k) => k === 'moto').length >= 3 && kinds.includes('director') && kinds.filter((k) => k === 'team').length === 4 && kinds.includes('broom') && pl.heli);
    assert.ok(cv.cars.length >= 6 && new Set(cv.cars.map((c) => c.f)).size === FLOATS.length);
    // Camille débordé : répliques et gestes du jour
    assert.deepEqual(by('say').map((it) => [it.t, it.text, it.n]), [...SAY_AT.map((t, i) => [t, TDF_TX.busy[i], CAMILLE_N]), [EVENING_AT, TDF_TX.evening, CAMILLE_N]]);
    assert.deepEqual(by('brow').map((it) => it.t), BROW_AT);
    for (const it of by('say')) assert.ok(it.t + it.dur <= cv.t || it.t >= pl.t + pl.dur, 'pas pendant les répliques de la course');
  }
});

test('positions : tête de course, course sur l’avenue, hélicoptère au-dessus de la rue, cadeaux lancés vers la foule', () => {
  const pl = plan(1, 5).find((it) => it.kind === 'peloton'), cv = plan(1, 5).find((it) => it.kind === 'caravan');
  assert.equal(headX(pl, 0), X_FROM); assert.ok(headX(pl, 10) < headX(pl, 0));
  assert.ok(ROAD_Z > -14 && ROAD_Z < -8, 'sur la chaussée de l’avenue');
  assert.equal(along(pl, 0, 30), null, 'pas encore entré');
  assert.equal(along(pl, pl.dur, Math.max(...pl.vehicles.map((v) => v.d))), null, 'toute la course est passée à la fin');
  for (let m = 0; m < pl.dur; m += 2) { const h = heliPos(pl, m); assert.ok(h[1] > 8 && h[2] > -8 && h[2] < 4, 'au-dessus du bord de la digue'); }
  let gifts = 0;
  for (let m = 0; m < cv.dur; m += 0.25) for (const c of cv.cars) for (const th of c.throws) { const g = giftPose(cv, m, c, th); if (g) { gifts++; assert.ok(g.pos[1] > 0.5 && g.pos[2] < -6); } }
  assert.ok(gifts > 50, `${gifts} positions de cadeaux`);
});

test('véhicules en 3D : chars de la caravane, voitures d\'équipe avec vélos sur le toit, motos, direction, voiture-balai, hélicoptère', () => {
  const faces = (m) => [m.body, m.extra, ...m.wheels, ...m.rims.map((r) => r.mesh)].filter(Boolean).reduce((s, x) => s + x.faces.length, 0);
  for (const f of FLOATS) { const m = floatModel(f); assert.ok(m.extra.faces.length >= 6 && faces(m) > 200 && faces(m) < 600, f.id); }
  const tc = teamCarModel('#1f5ab0', '#ffffff');
  assert.ok(tc.extra.faces.length >= 3 * 30, 'trois vélos sur le toit');
  assert.ok(tc.extra.verts.every((v) => v[1] >= tc.K.roof), 'vélos au-dessus du toit');
  for (const m of [directorModel(), broomModel(), motoModel('#ffffff', '#1f2f5a', '#1f2f5a'), motoModel('#1f5ab0', '#1f2a44', '#f2f2f2', true)]) {
    assert.ok(m.wheels.length >= 2 && m.rims.length >= 2 && faces(m) > 150);
    assert.ok(m.body.faces.some((f) => f.e), 'phares ou feux lumineux');
  }
  const car = carModel('break', '#c8202f');
  assert.ok(car.body.faces.some((f) => f.c === '#2f4a62'), 'vitres');
  assert.equal(car.wheels.length, 4);
  const h = heliModel(0.4);
  assert.ok(h.body.faces.length > 60 && h.rotor.faces.length >= 4);
});

test('répliques exactes : bulles de 2 lignes de 42 caractères au plus, reprises dans cdc/repliques.md', () => {
  assert.equal(TDF_TX.cheer, 'Allez, allez !'); assert.equal(TDF_TX.yellow, 'Le maillot jaune !'); assert.equal(TDF_TX.camille, 'Le Tour de France devant mon stand !');
  assert.deepEqual(TDF_TX.busy, ['Ouf, quelle foule !', 'Je n\'ai plus que deux mains !', 'Courage, Camille, tu tiens le coup !']);
  assert.equal(TDF_TX.evening, 'Quelle journée… mais j\'ai tenu !');
  assert.deepEqual(BEACH_TX.americains, ['Happy Fourth of July!', 'Six lemonades, please!', 'Happy Independence Day ! Six citronnades !', 'Merci beaucoup, young man!']);
  const cdc = readFileSync(new URL('../cdc/repliques.md', import.meta.url), 'utf8');
  for (const s of [...tdfTexts(), ...BEACH_TX.americains]) {
    const lines = bubbleLines(s); assert.ok(lines.length <= 2, s); for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, s);
    assert.ok(cdc.includes(s), `absente de cdc/repliques.md : ${s}`);
  }
});

test('dessin : chaque item du 5 juillet se dessine sans erreur, véhicules en maillages, bulles, sons et vols du drone', () => {
  for (const flying of [false, true]) {
    const seed = 3, s = stateOf(seed, 5), {report, timeline} = simulateDay(s, {deliveryMinute:0});
    const sc = fakeScene(flying), a = createAnims(sc, createRng(4));
    a.onSound = (k) => sc.rec.sounds.push(k);
    a.plan(5, s, report, timeline);
    const mine = a.items.filter((it) => it.module === 'tdf');
    assert.ok(mine.length >= 3 + SAY_AT.length + 1 + BROW_AT.length);
    let meshes = 0;
    for (let m = 0; m < 700; m += 0.5) {
      const n0 = sc.rec.sprites.length, k0 = sc.rec.meshes.length; a.update(m);
      for (const sp of sc.rec.sprites.slice(n0)) if (sp.draw) { g2d.save(); sp.draw(g2d); g2d.restore(); }
      meshes += sc.rec.meshes.length - k0;
    }
    assert.ok(meshes > 100, `${meshes} maillages de véhicules`);
    const said = sc.rec.bubbles.map(([, t]) => t);
    if (!flying) for (const t of tdfTexts()) assert.ok(said.includes(t), `bulle absente : ${t}`);
    for (const k of ['tdf_horns', 'tdf_peloton', 'nh90far']) assert.ok(sc.rec.sounds.includes(k), k);
  }
  const its = plan(1, 5), cv = its.find((it) => it.kind === 'caravan'), pl = its.find((it) => it.kind === 'peloton');
  let fc = 0, fp = 0;
  for (let m = 0; m < cv.dur; m++) if (tdfFlight(cv, m)) fc++;
  for (let m = 0; m < pl.dur; m++) if (tdfFlight(pl, m)) fp++;
  assert.ok(fc > 0 && fp > 0, 'un vol du drone pour la caravane et un pour le peloton');
  assert.equal(tdfFlight(its.find((it) => it.kind === 'crowd'), 10), null);
  // le journaliste de Teurgoule TV annonce le drone juste avant la caravane et le peloton ; le drone suit la course
  const cr = its.find((it) => it.kind === 'crowd');
  assert.equal(pressSay(cr, cv.t - 2), TDF_TX.press); assert.equal(pressSay(cr, pl.t - 2), TDF_TX.press);
  assert.equal(pressSay(cr, cv.t + 1), null);
  const fl = tdfFlight(cv, 3);
  assert.ok(fl.follow && fl.live && fl.duration > 10);
  let mm = 3; const ff = followFlight(cv, undefined, () => mm);
  const x0 = ff.at(5).target[0]; mm = 30; const x1 = ff.at(5).target[0];
  assert.ok(x1 < x0 - 30, `le drone suit la caravane (${x0} -> ${x1})`);
  assert.ok(Math.abs(fl.at(5).target[2] - ROAD_Z) < 0.01 && fl.at(5).pos[2] > 0, 'au-dessus de la digue, regard sur l’avenue');
});

test('Camille débordé : il s\'essuie le front même en plein service (geste brow), le 5 juillet seulement ; gros plan essoufflé', () => {
  const tl = []; for (let t = 60; t < 120; t += 1.5) tl.push({t, type:'arrive', clientId:t}, {t:t + 0.5, type:'buy', clientId:t, qty:1, pay:'cash', price:1.5});
  const segs = planGestures(tl, {rand:createRng(1), actions:[{t0:80, t1:83, pose:'brow', top:true}]});
  assert.ok(segs.some((g) => g.pose === 'brow' && g.t0 < 83 && g.t1 > 80), 'le geste passe devant le service');
  const low = planGestures(tl, {rand:createRng(1), actions:[{t0:80, t1:83, pose:'brow'}]});
  assert.ok(!low.some((g) => g.pose === 'brow'), 'sans top, le service passe d\'abord');
  for (const seed of [1, 3]) {
    const sees = (d) => { const s = {...stateOf(seed, d), reputation:50, prepareTarget:10, stock:{lemons:[{kg:30, day:d}], sugarKg:10, iceKg:10, cups:500, luxe:0}}; s.weather = s.weather.map(() => ({slots:[sunny(25), sunny(28), sunny(26)]})); const {timeline} = simulateDay(s, {deliveryMinute:0}); return planCloseups(d, s, {rng:createRng(9), timeline}).map((it) => it.subject); };
    assert.ok(sees(5).includes('puff'), `graine ${seed}`);
    for (const d of [4, 6, 12]) assert.ok(!sees(d).includes('puff'));
  }
});

test('4 juillet : touristes américains au stand, six verres vendus (quantité dite = quantité vendue), drapeaux sur les réverbères', () => {
  let seen = 0;
  for (const seed of SEEDS) {
    for (const d of [3, 5, 6]) assert.ok(!groupPlan(stateOf(seed, d)).some((v) => v.id === 'americains'));
    const s = stateOf(seed, 4), g = groupPlan(s).find((v) => v.id === 'americains');
    if (!g) { assert.ok(isGreyDay(s.weather[3]), `graine ${seed} : pas de visite seulement un jour gris`); continue; }
    assert.equal(g.qty, 6); assert.equal(g.n, 289);
    s.stock = {lemons:[{kg:30, day:4}], sugarKg:10, iceKg:10, cups:500, luxe:0};
    const {timeline} = simulateDay(s, {deliveryMinute:0});
    const buys = timeline.filter((e) => e.type === 'buy' && e.who === 'g:americains').reduce((n, e) => n + e.qty, 0);
    assert.equal(buys, 6, 'six verres vendus');
    const its = planBeach(4, s, {rng:moduleRng(seed, 4, 'events-beach'), timeline, visitDur:(steps) => 24 + steps.length * 5});
    const v = its.find((it) => it.kind === 'visit' && it.g?.id === 'americains');
    assert.ok(v && its.some((it) => it.kind === 'usflags'));
    assert.deepEqual(v.steps.map((x) => x.text), BEACH_TX.americains);
    assert.equal(v.steps[2].who, 'c');
    assert.ok(v.who.every((p) => p.extra === 'usa'), 'casquettes, drapeaux et appareils photo');
    assert.ok(Math.abs(eventFactor(seed, 4, 1) - 1.15 * 1.1) < 1e-9);
    seen++;
  }
  assert.ok(seen >= 3);
  assert.deepEqual(USA_STEPS.map((x) => x.who), [0, 0, 'c', 1]);
  for (const seed of SEEDS) for (const d of [3, 5]) assert.ok(!planBeach(d, stateOf(seed, d), {rng:createRng(1), timeline:[]}).some((it) => it.kind === 'usflags' || it.g?.id === 'americains'));
});

test('journal : une du 4 juillet (Américains, Tour le lendemain) et une du 5 juillet (Tour de France)', () => {
  for (const seed of SEEDS) {
    const s = initialState(seed);
    assert.equal(uneThemes(s, 4).strong[0], 'usa4');
    assert.ok(uneThemes(s, 5).strong.includes('ev_tour'));
    const j4 = journalOf(s, 4), j5 = journalOf(s, 5);
    assert.equal(j4.une.title, 'Les Américains fêtent l\'Indépendance sur la Côte Fleurie');
    assert.ok(j4.une.lead.includes('Tour de France'));
    assert.equal(j5.une.theme, 'ev_tour');
    assert.ok(/Tour de France/.test(j5.une.title));
  }
});

test('ventes simulées du 5 juillet : elles explosent, environ dix fois un jour ordinaire (mardi 6 juillet sans événement), par beau temps, stock suffisant', () => {
  unregisterDayEffect('groups');
  try {
    let tour = 0, plain = 0;
    for (let seed = 1, n = 0; seed <= 80 && n < 20; seed++) {
      if (eventsOn(seed, 6).length) continue;
      n++;
      for (const d of [5, 6]) {
        const s = {...initialState(seed), day:d, slate:true, price:1.5, reputation:50, prepareTarget:40,
          stock:{lemons:[{kg:200, day:d}], sugarKg:100, iceKg:100, cups:5000, luxe:0}};
        s.weather = s.weather.map(() => ({slots:[sunny(25), sunny(28), sunny(26)]}));
        const r = simulateDay(s, {deliveryMinute:0}).report;
        if (d === 5) tour += r.glassesSold; else plain += r.glassesSold;
      }
    }
    const k = tour / plain;
    assert.ok(k > 8.5 && k < 12, `rapport ${k.toFixed(2)}`);
  } finally { registerDayEffect(GROUPS_EFFECT); }
});
