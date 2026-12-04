import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planRides, ridePose, rideTimes, rideDistance, rideClosures, rideAt, gearAt, rideWeather, ridePair,
  MIN_MIN, MAX_MIN, MAX_DIST, GEAR, TALK, RIDE_N } from '../src/render/skate.js';
import { planDay, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { buildClients } from '../src/render/scene.js';
import { PHRASES } from '../src/render/phrases.js';
import { flightPath, CAMILLE_AT } from '../src/render/drone-view.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { resimulate } from '../src/flow.js';
import { createRng } from '../src/sim/rng.js';

const dayOf = (s, d) => ({...s, day:d});
const planOf = (state, d, timeline) => planDay(d, state, null, timeline, {rand:createRng(state.seed * 13 + d), last:new Map()});

// tous les tours de quelques étés, avec leur journée
function sample(seeds = 30) {
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const s = initialState(seed);
    for (let d = 1; d <= 62; d++) {
      const state = dayOf(s, d), timeline = simulateDay(state, {deliveryMinute:0}).timeline, r = planOf(state, d, timeline);
      out.push({seed, d, state, timeline, items:r.items, rides:r.rides});
    }
  }
  return out;
}
const SAMPLE = sample();

test('tour en skate : un beau jour seulement, au plus deux par jour, jamais le jour 1', () => {
  let days = 0, total = 0;
  for (const {d, state, rides} of SAMPLE) {
    assert.ok(rides.length <= 2, `jour ${d}`);
    if (!rides.length) continue;
    days++; total += rides.length;
    assert.ok(d > 1);
    assert.ok(rideWeather(state.weather[d - 1]), `graine ${state.seed}, jour ${d}`);
    const w = state.weather[d - 1].slots;
    assert.ok(w.every((s) => !s.rain && s.temp >= 20));
    if (rides.length === 2) assert.ok(rides[1].out - rides[0].out >= 90);
  }
  assert.ok(days > 100 && total > days, `${days} jours, ${total} tours`); // de temps en temps
});

test('tour en skate : dans un creux, sans client dans la file ni attendu dans les 10 minutes, hors des visites', () => {
  for (const {timeline, items, rides} of SAMPLE) {
    const clients = buildClients(timeline);
    for (const it of rides) {
      const end = Math.max(it.out + 10, it.back);
      assert.ok(!clients.some((c) => c.arrive <= end && c.end >= it.out), `tour de ${it.out}`);
      assert.ok(it.out >= 60 && it.back <= 450, `${it.out}`); // avant la liste du soir (TIMES.checklist)
      for (const o of items) { // visiteurs, livraison, motards : jamais en même temps
        if (o.kind === 'ride' || !(o.steps || o.n === 72 || o.kind === 'bikers')) continue;
        assert.ok(it.back <= o.t || it.out >= o.t + o.dur, `tour ${it.out}-${it.back} et n° ${o.n} ${o.t}-${o.t + o.dur}`);
      }
    }
  }
});

test('tour en skate : au plus 30 m du stand, de 8 à 15 minutes de jeu', () => {
  for (const {rides} of SAMPLE) for (const it of rides) {
    const total = it.back - it.out;
    assert.ok(total >= MIN_MIN && total <= MAX_MIN, `${total}`);
    assert.ok(MIN_MIN === 8 && MAX_MIN === 15 && MAX_DIST === 30);
    assert.ok(rideDistance(it) <= MAX_DIST && rideDistance(it) >= 5, `${rideDistance(it)}`);
    assert.ok(Math.abs(total - rideTimes(it.x1).total) < 1e-9);
    // Camille ne s'éloigne jamais de plus de 30 m pendant tout le tour
    for (let m = it.out; m < it.back; m += 0.25) {
      const p = ridePose(it, m).cam;
      assert.ok(p && Math.hypot(p.x + 1.3, p.z - 4.3) <= MAX_DIST);
    }
    assert.equal(ridePose(it, it.out - 0.1).cam, null);
    assert.equal(ridePose(it, it.back + 0.1).cam, null);
  }
});

test('tour en skate : casque, aller, deux bulles avec le passant, retour', () => {
  const it = SAMPLE.flatMap((x) => x.rides)[0];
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
  for (const k of ['walk', 'ride', 'stop']) assert.ok(modes.has(k), k);
});

test('tour en skate : skate et casque posés toute la journée, sauf pendant le tour, avant l\'arrivée du jour 1 et après le départ du soir', () => {
  const it = SAMPLE.flatMap((x) => x.rides)[0], rides = [it];
  assert.deepEqual(gearAt(rides, it.out - 1), {skate:true, helmet:true});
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

test('tour en skate : générateur à part, les autres animations ne changent pas', () => {
  for (const {d, state, timeline, items} of SAMPLE.slice(0, 400)) {
    const none = planDay(d, state, null, timeline, {rand:createRng(state.seed * 13 + d), last:new Map(), rides:[]});
    assert.deepEqual(none.items, items.filter((it) => it.kind !== 'ride'));
    assert.equal(none.rides.length, 0);
  }
});

test('tour en skate : stand fermé pendant le tour, sans perte de réputation ; un client arrivé attend le retour', () => {
  let checked = 0;
  for (const {state, rides} of SAMPLE) {
    if (!rides.length) continue;
    const open = simulateDay(state, {deliveryMinute:0});
    const day = {morning:state, deliveryMinute:0, schedule:[], visits:[], closed:[], result:open};
    const r = resimulate(day, state, 0, {closed:rideClosures(rides)});
    assert.deepEqual(r.day.closed, rideClosures(rides).sort((a, b) => a.from - b.from));
    const tl = r.day.result.timeline;
    for (const c of r.day.closed) assert.equal(tl.filter((e) => (e.type === 'press' || e.type === 'buy') && e.t >= c.from && e.t < c.to).length, 0);
    assert.equal(r.day.result.report.away, 0);
    assert.ok(r.day.result.report.reputationEnd >= open.report.reputationEnd - 0.5, `${r.day.result.report.reputationEnd} / ${open.report.reputationEnd}`);
    // tour annulé avant son départ (livraison express, main.js) : fermeture vidée, stand ouvert
    const c0 = r.day.closed[0], undo = resimulate(r.day, r.state, c0.from - 5, {closed:[{from:c0.from, to:c0.from, hold:true}]});
    assert.equal(undo.day.closed[0].to, c0.from);
    if (++checked >= 40) break;
  }
  assert.ok(checked >= 20);
  // client qui arrive pendant le tour (fermeture forcée en pleine affluence) : servi au retour, pas d'« away »
  const s = dayOf(initialState(3), 20), base = simulateDay(s, {deliveryMinute:0});
  const busy = base.timeline.find((e) => e.type === 'arrive' && e.t > 200).t;
  const held = simulateDay(s, {deliveryMinute:0, closed:[{from:busy - 2, to:busy + 10, hold:true}]});
  const arrived = held.timeline.filter((e) => e.type === 'arrive' && e.t >= busy - 2 && e.t < busy + 10).map((e) => e.clientId);
  assert.ok(arrived.length > 0);
  assert.equal(held.report.away, 0);
  for (const id of arrived) {
    const done = held.timeline.find((e) => (e.type === 'buy' || e.type === 'leave') && e.clientId === id);
    assert.ok(done.t >= busy + 10, 'servi (ou parti) après le retour');
    assert.notEqual(done.reason, 'away');
  }
  const plain = simulateDay(s, {deliveryMinute:0, closed:[{from:busy - 2, to:busy + 10}]});
  assert.ok(plain.report.away > 0, 'sans hold, les passants repartent');
});

test('tour en skate : rien dans le parcours rapide', () => {
  const {state, d} = SAMPLE.find((x) => x.rides.length);
  assert.deepEqual(planRides(d, state, [], [], null, {off:true}), []);
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /anims\.setRides\(parcoursOn \? \[\] : undefined\)/);
  assert.match(src, /rides = parcoursOn \? \[\] :/);
  assert.match(src, /function rideNow\(\) \{ return today && !parcoursOn/);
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
