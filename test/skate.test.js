import { readTime } from '../src/lecture.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planRides, ridePose, rideTimes, rideDistance, rideClosures, rideAt, gearAt, rideWeather, ridePair,
  MIN_MIN, MAX_MIN, MAX_DIST, GEAR, TALK, RIDE_N, QUIET, HOLD_MIN, WALK_T, RIDE_V, RIDE_BUB } from '../src/render/skate.js';
import { planDay, bubbleLines, BUBBLE_MAX, rideAdjust, VISIT } from '../src/render/anims.js';
import { buildClients, SPEED } from '../src/render/scene.js';
import { PHRASES } from '../src/render/phrases.js';
import { flightPath, CAMILLE_AT } from '../src/render/drone-view.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { resimulate } from '../src/flow.js';
import { createRng } from '../src/sim/rng.js';

const dayOf = (s, d) => ({...s, day:d});
const ctxOf = (state, d, extra = {}) => ({rand:createRng(state.seed * 13 + d), last:new Map(), ...extra});

// tous les tours de quelques étés, avec leur journée (beaux jours seulement : les autres n'en ont pas, voir plus bas)
let FINE = 0;
function sample(seeds = 30) {
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const s = initialState(seed);
    for (let d = 2; d <= 62; d++) {
      if (!rideWeather(s.weather[d - 1])) continue;
      FINE++;
      const state = dayOf(s, d), timeline = simulateDay(state, {deliveryMinute:0}).timeline, r = planDay(d, state, null, timeline, ctxOf(state, d));
      out.push({seed, d, state, timeline, items:r.items, rides:r.rides});
    }
  }
  return out;
}
const SAMPLE = sample();
const RIDES = SAMPLE.filter((x) => x.rides.length);

test('tour en skate : un beau jour seulement, au plus deux par jour, environ un tous les 2 ou 3 beaux jours', () => {
  let total = 0;
  for (const {d, state, rides} of SAMPLE) {
    assert.ok(rides.length <= 2, `jour ${d}`);
    if (!rides.length) continue;
    total += rides.length;
    assert.ok(d > 1);
    assert.ok(rideWeather(state.weather[d - 1]), `graine ${state.seed}, jour ${d}`);
    assert.ok(state.weather[d - 1].slots.every((s) => !s.rain && s.temp >= 20));
    if (rides.length === 2) assert.ok(rides[1].out - rides[0].out >= 120);
  }
  const fine = FINE;
  for (let seed = 1; seed <= 5; seed++) { // ni le jour 1, ni un jour qui n'est pas beau
    const s = initialState(seed);
    for (let d = 1; d <= 62; d++) if (d === 1 || !rideWeather(s.weather[d - 1])) {
      const state = dayOf(s, d), r = planDay(d, state, null, simulateDay(state, {deliveryMinute:0}).timeline, ctxOf(state, d));
      assert.equal(r.rides.length, 0);
    }
  }
  assert.ok(total >= 300 && total <= 600, `${total} tours, ${fine} beaux jours`);
  assert.ok(fine / total >= 1.5 && fine / total <= 3.5, `${fine} beaux jours pour ${total} tours`);
});

test('tour en skate : dans un creux, sans client dans la file ni attendu dans les 15 minutes ; ni livraison, ni motards, ni repas', () => {
  assert.equal(QUIET, 15);
  for (const {timeline, items, rides} of RIDES) {
    const clients = buildClients(timeline);
    for (const it of rides) {
      assert.ok(!clients.some((c) => c.arrive < it.out + QUIET && c.end > it.out - 1), `tour de ${it.out}`);
      assert.ok(it.out >= 60 && it.back <= 450, `${it.out}`); // avant la liste du soir (TIMES.checklist)
      for (const o of items) {
        if (o.n === 72 || o.kind === 'bikers' || o.kind === 'lunch' || o.zoom) assert.ok(it.back <= o.t || it.out >= o.t + o.dur, `tour ${it.out}-${it.back} et n° ${o.n}`);
        if (o.steps && o.kind !== 'ride' && !o.hold) assert.ok(!(o.t + VISIT < it.out && o.t + o.dur - VISIT > it.out), 'pas de départ en pleine conversation');
      }
    }
  }
});

test('tour en skate : une visite attend le retour de Camille, les remarques et ses gestes au stand sautent', () => {
  let held = 0;
  for (const {d, state, timeline, items, rides} of RIDES) {
    const none = planDay(d, state, null, timeline, ctxOf(state, d, {rides:[]})).items;
    assert.deepEqual(rideAdjust(none, rides), items.filter((it) => it.kind !== 'ride'));
    for (const it of items) if (it.hold) {
      held++;
      const r = rides.find((x) => it.t + VISIT >= x.out && it.t + VISIT < x.back);
      assert.ok(r && it.t + VISIT + it.hold >= r.back, 'la conversation commence au retour');
    }
    for (const it of items) if (it.kind === 'remark') {
      const w = it.walker ? (it.dur - 6) / 2 : 0;
      assert.ok(!rides.some((r) => it.t + w < r.back && it.t + w + 6 > r.out), 'pas de remarque devant le stand vide');
    }
  }
  assert.ok(held > 0, 'au moins une visite qui attend');
});

test('tour en skate : allure calme, 15 à 20 m à l\'aller, au plus 30 m du stand, bulles de 7 minutes (plus le facteur de lecture)', () => {
  const s = 300 / 720; // secondes réelles par minute de jeu
  assert.ok(RIDE_V / s >= 2 && RIDE_V / s <= 3, `skate ${RIDE_V / s} m/s à l'écran`);
  assert.ok(Math.abs(WALK_T * SPEED - 3.89) < 0.05, 'il marche jusqu\'à son skate à la vitesse des promeneurs');
  assert.ok(Math.abs(RIDE_BUB - readTime(7)) < 1e-9 && MAX_DIST === 30 && HOLD_MIN === 20);
  for (const {rides} of RIDES) for (const it of rides) {
    const total = it.back - it.out;
    assert.ok(total >= MIN_MIN && total <= MAX_MIN, `${total}`);
    assert.ok(it.x1 - 0.8 >= 14.9 && it.x1 - 0.8 <= 20.1, `aller ${it.x1 - 0.8}`);
    assert.ok(rideDistance(it) <= MAX_DIST && rideDistance(it) >= 15, `${rideDistance(it)}`);
    assert.ok(Math.abs(total - rideTimes(it.x1).total) < 1e-9);
    for (let m = it.out; m < it.back; m += 0.5) { // Camille ne s'éloigne jamais de plus de 30 m
      const p = ridePose(it, m).cam;
      assert.ok(p && Math.hypot(p.x + 1.3, p.z - 4.3) <= MAX_DIST);
    }
    assert.equal(ridePose(it, it.out - 0.1).cam, null);
    assert.equal(ridePose(it, it.back + 0.1).cam, null);
  }
});

test('tour en skate : il marche, met son casque, roule, deux bulles avec le passant, retour', () => {
  const it = RIDES[0].rides[0];
  const said = [], modes = new Set();
  for (let m = it.t; m < it.t + it.dur; m += 0.1) {
    const p = ridePose(it, m);
    if (p.cam) modes.add(p.cam.mode);
    if (p.say && said[said.length - 1] !== p.say.text) said.push(p.say.text);
    if (p.say) assert.ok(p.walker, 'le passant est là quand on parle');
    if (p.cam && p.cam.mode === 'ride') assert.ok(p.cam.helmet && !p.skate && !p.helmet, 'casque sur la tête, skate sous les pieds');
  }
  assert.deepEqual(said, it.steps.map((st) => st.text));
  assert.deepEqual(it.steps.map((st) => st.who), ['v', 'c']);
  for (const k of ['walk', 'stand', 'ride', 'stop']) assert.ok(modes.has(k), k);
});

test('tour en skate : skate et casque posés toute la journée, sauf pendant le tour, avant l\'arrivée du jour 1 et après le départ du soir', () => {
  const it = RIDES[0].rides[0], rides = [it];
  assert.ok(GEAR > WALK_T);
  assert.deepEqual(gearAt(rides, it.out - 1), {skate:true, helmet:true});
  assert.deepEqual(gearAt(rides, it.out + 1), {skate:true, helmet:true}); // il marche encore vers son skate
  assert.deepEqual(gearAt(rides, it.out + GEAR + 1), {skate:false, helmet:false});
  assert.deepEqual(gearAt(rides, it.out + GEAR + rideTimes(it.x1).ride + TALK / 2), {skate:false, helmet:false});
  assert.deepEqual(gearAt(rides, it.back + 0.1), {skate:true, helmet:true});
  assert.deepEqual(gearAt([], 3, {arrive:7.4}), {skate:false, helmet:false});
  assert.deepEqual(gearAt([], 8, {arrive:7.4}), {skate:true, helmet:true});
  assert.deepEqual(gearAt([], 740, {leave:735, leaveHelmet:734}), {skate:false, helmet:false});
  assert.deepEqual(gearAt([], 734.5, {leave:735, leaveHelmet:734}), {skate:true, helmet:false});
  assert.equal(rideAt(rides, it.out + 1), it);
  assert.equal(rideAt(rides, it.back), null);
});

test('tour en skate : générateur à part, les autres animations ne changent pas les jours sans tour', () => {
  for (const {d, state, timeline, items, rides} of SAMPLE.slice(0, 200)) {
    const none = planDay(d, state, null, timeline, ctxOf(state, d, {rides:[]}));
    assert.equal(none.rides.length, 0);
    if (!rides.length) assert.deepEqual(none.items, items);
  }
});

test('tour en skate : stand fermé pendant le tour (20 minutes d\'attente, puis les passants repartent), réputation jamais plus basse', () => {
  let checked = 0;
  for (const {state, rides} of RIDES) {
    const cl = rideClosures(rides);
    assert.equal(cl.length, 2 * rides.length);
    for (const [k, it] of rides.entries()) {
      assert.deepEqual(cl[2 * k], {from:Math.floor(it.out), to:Math.floor(it.out) + HOLD_MIN, hold:true, until:Math.ceil(it.back)});
      assert.deepEqual(cl[2 * k + 1], {from:Math.floor(it.out) + HOLD_MIN, to:Math.ceil(it.back), ride:true});
    }
    const open = simulateDay(state, {deliveryMinute:0});
    const day = {morning:state, deliveryMinute:0, schedule:[], visits:[], closed:[], result:open};
    const r = resimulate(day, state, 0, {closed:cl});
    assert.deepEqual(r.day.closed, [...cl].sort((a, b) => a.from - b.from));
    const tl = r.day.result.timeline;
    for (const c of r.day.closed) assert.equal(tl.filter((e) => (e.type === 'press' || e.type === 'buy') && e.t >= c.from && e.t < c.to).length, 0);
    assert.ok(r.day.result.report.reputationEnd >= open.report.reputationEnd, `graine ${state.seed} jour ${state.day} : ${r.day.result.report.reputationEnd} / ${open.report.reputationEnd}`);
    // tour annulé avant son départ (livraison express, main.js) : fermetures vidées, stand ouvert
    const undo = resimulate(r.day, r.state, cl[0].from - 5, {closed:rideClosures([rides[0]]).map((c) => ({...c, to:c.from}))});
    assert.ok(undo.day.closed.filter((c) => c.from < cl[0].from + HOLD_MIN + 1).every((c) => c.to === c.from));
    if (++checked >= 50) break;
  }
  assert.ok(checked >= 50, `${checked}`);
  // fermeture forcée en pleine affluence : les passants des 20 premières minutes attendent le retour, les suivants repartent
  const s = dayOf(initialState(5), 30), base = simulateDay(s, {deliveryMinute:0});
  const t0 = base.timeline.find((e) => e.type === 'arrive' && e.t > 200).t - 2, back = t0 + 60;
  const sim = simulateDay(s, {deliveryMinute:0, closed:[{from:t0, to:t0 + HOLD_MIN, hold:true, until:back}, {from:t0 + HOLD_MIN, to:back, ride:true}]});
  const first = sim.timeline.filter((e) => e.type === 'arrive' && e.t >= t0 && e.t < t0 + HOLD_MIN).map((e) => e.clientId);
  const later = sim.timeline.filter((e) => e.type === 'arrive' && e.t >= t0 + HOLD_MIN && e.t < back).map((e) => e.clientId);
  assert.ok(first.length > 0 && later.length > 0);
  const end = (id) => sim.timeline.find((e) => (e.type === 'buy' || e.type === 'leave') && e.clientId === id);
  for (const id of first) { assert.ok(end(id).t >= back, 'il attend le retour de Camille'); assert.notEqual(end(id).reason, 'wait'); }
  assert.ok(first.some((id) => end(id).type === 'buy'), 'servi au retour');
  for (const id of later) assert.equal(end(id).reason, 'away');
});

test('tour en skate : rien dans le parcours rapide', () => {
  const {state, d} = RIDES[0];
  assert.deepEqual(planRides(d, state, [], [], null, {off:true}), []);
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /anims\.setRides\(parcoursOn \|\| galleryOn \? \[\] : undefined\)/); // ni dans la galerie (src/galerie.js)
  assert.match(src, /rides = parcoursOn \|\| galleryOn \? \[\] :/);
  assert.match(src, /function rideNow\(\) \{ return today && !parcoursOn && !galleryOn/);
});

test('tour en skate : répliques courtes (2 lignes de 42 caractères), variées, par paires', () => {
  assert.equal(PHRASES.balade_v.length, PHRASES.balade_c.length);
  assert.ok(PHRASES.balade_v.length >= 20);
  for (const s of [...PHRASES.balade_v, ...PHRASES.balade_c]) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2 && lines.every((l) => l.length <= BUBBLE_MAX), s);
    assert.ok(s.length <= 36, `courte : ${s}`);
  }
  const r = createRng(5), memo = {}, seen = new Set();
  for (let i = 0; i < 30; i++) { const [v, c] = ridePair(r, memo); seen.add(v.text); assert.equal(PHRASES.balade_c[PHRASES.balade_v.indexOf(v.text)], c.text); }
  assert.ok(seen.size >= 12);
  assert.equal(RIDE_N, 'balade');
});

test('vue drone : le plan rapproché suit Camille sur son skate', () => {
  const at = [6, 0, 5.7], still = flightPath('camille', 4), follow = flightPath('camille', 4, {focus:() => at});
  const a = still.at(1.4), b = follow.at(1.4);
  assert.ok(Math.abs(b.target[0] - a.target[0] - (at[0] - CAMILLE_AT[0])) < 1e-9);
  assert.ok(Math.abs(b.target[2] - a.target[2] - (at[2] - CAMILLE_AT[2])) < 1e-9);
  assert.deepEqual(follow.at(follow.duration), still.at(still.duration)); // retour à la vue de jeu
  const home = flightPath('camille', 4, {focus:() => [...CAMILLE_AT]});
  assert.deepEqual(home.at(2), still.at(2)); // derrière sa table : plan inchangé
});
