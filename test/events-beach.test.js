import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { BEACH_IDS, EVE_IDS, TX, planBeach, beachTexts, drawBeach, flightBeach, castleStage, kitesUp, cyclingPass, BEACH_SOUNDS }
  from '../src/render/events-beach.js';
import * as art from '../src/render/events-beach-art.js';
import { registered, moduleRng, moduleOf, registerAnimations, unregisterAnimations } from '../src/render/registry.js';
import { summerEvents } from '../src/sim/events.js';
import { planDay, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { isGreyDay } from '../src/sim/grey.js';
import { BUB } from '../src/lecture.js';

// moteurs chargés comme dans index.html (scripts classiques) : les dessins lisent P, ell, poly… à l'appel
const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

const dayOf = (seed, id) => summerEvents(seed).find((e) => e.id === id).day;
// chronologie du jour : visiteurs qui commandent (joggeurs, colonie, coureur : src/sim/groups.js)
const timelineOf = (seed, day) => simulateDay({...initialState(seed), day, slate:true, price:1.5}, {deliveryMinute:0}).timeline;
const ctxOf = (seed, day, extra = {}) => ({rng:moduleRng(seed, day, 'events-beach'), reserve:(t) => t, rainAt:() => false, items:[], timeline:timelineOf(seed, day),
  visitDur:(steps) => 24 + steps.length * 6, VISIT:12, BUB:6, CLOSE:720, FOLD:6, ...extra});
const stateOf = (seed, day) => ({...initialState(seed), day});
const plan = (seed, day, extra) => planBeach(day, stateOf(seed, day), ctxOf(seed, day, extra));

// api factice : compte les sprites, maillages, bulles et sons ; tout est dans le champ
function fakeApi(day, o = {}) {
  const rec = {sprites:[], meshes:[], bubbles:[], sounds:[], overlays:[]};
  const actors = new Map();
  const api = {rec, art:{personSprite:(look, key) => ({pos:[0, 0, 0], h:1.8, px:45, o:{...look}, draw() {}}), moto:(pos) => ({pos, draw() {}})},
    sprite:(s) => rec.sprites.push(s), mesh:(m) => rec.meshes.push(m), bubble:(p, t, who) => rec.bubbles.push([p, t, who]),
    overlay:(f) => rec.overlays.push(f), actor:(k, make) => { if (!actors.has(k)) actors.set(k, make()); return actors.get(k); },
    camHead:() => [-1.3, 1.6, 4.3], project:() => [480, 270, 20], day:() => day, flying:() => !!o.flying, scene:{raining:false},
    sound:(k) => rec.sounds.push(k), once:(() => { const seen = new Set(); return (it, k) => { const key = `${it.kind}|${it.t}|${k}`; if (seen.has(key)) return false; seen.add(key); return true; }; })(),
    rng:(it, salt = 0) => createRng((it.t * 31 + salt) >>> 0),
    pos:{CAMILLE:[-1.3, 0, 4.3], SPOT:[0.55, 3.15], LANE:5.8, LEFT:-12, TABLE_Y:0.9, LAMPS_X:[8, 28], LAMP_Z:9.5}};
  return api;
}

test('événements de plage : module enregistré, un événement par jour prévu, rien les autres jours (hors veilles annoncées)', () => {
  assert.ok(registered().some((m) => m.id === 'events-beach'));
  for (const seed of [3, 17, 42]) {
    const events = summerEvents(seed);
    for (let d = 1; d <= 62; d++) {
      const items = plan(seed, d), today = events.filter((e) => d >= e.day && d < e.day + e.span && BEACH_IDS[e.id]);
      const eve = events.filter((e) => e.day === d + 1 && EVE_IDS.has(e.id));
      if (!today.length && !eve.length) { assert.deepEqual(items, [], `graine ${seed}, jour ${d}`); continue; }
      for (const e of today) assert.ok(items.some((it) => it.event === e.id && !it.eve && BEACH_IDS[e.id].includes(it.n)), `${e.id} le jour ${d}`);
      for (const e of eve) assert.ok(items.some((it) => it.event === e.id && it.eve), `veille de ${e.id}, jour ${d}`);
      for (const it of items) {
        assert.ok(it.t >= 0 && it.dur > 0 && it.t + it.dur <= 720 + 1, `${it.kind} ${it.t} + ${it.dur}`);
        assert.equal(typeof it.kind, 'string');
      }
    }
  }
});

test('événements de plage : chaque événement prévu (n° 255, 213, 224, 170, 234, 236, 237, 238, 245, 231, 223) a son animation', () => {
  const seed = 9, want = {chateaux:255, departs:223, joggeurs:213, volley:224, colonie:231, course:170, regates:236, cerfs:237, peche:238, cycliste:245};
  for (const [id, n] of Object.entries(want)) {
    const d = dayOf(seed, id), items = plan(seed, d).filter((it) => it.event === id && !it.eve);
    assert.ok(items.some((it) => it.n === n), id);
  }
  assert.deepEqual(BEACH_IDS.course, [170, 234]);
});

test('veilles : camping-cars et vélos (223), affiches du tournoi (224), car de la colonie (231), avec un mot de Camille pour le lendemain', () => {
  const seed = 9;
  for (const id of ['departs', 'volley', 'colonie']) {
    const d = dayOf(seed, id), items = plan(seed, d - 1).filter((it) => it.event === id && it.eve);
    assert.ok(items.length, id);
    const said = items.flatMap((it) => it.steps ?? it.says ?? []).map((s) => s.text).join(' ');
    assert.match(said, /[Dd]emain/, id);
    assert.ok(items.every((it) => it.t <= 560),'avant 18 h, l\'heure de la commande'); // annonce la veille, avant la commande
  }
  // les affiches restent sur le réverbère le jour du tournoi
  const dv = dayOf(seed, 'volley');
  assert.ok(plan(seed, dv).some((it) => it.kind === 'posters'));
});

test('ventes et plan des autres animations inchangés (seule la place au stand peut décaler un visiteur suivant)', () => {
  for (const seed of [5, 9]) for (const id of ['joggeurs', 'colonie', 'course', 'chateaux']) {
    const d = dayOf(seed, id), s = {...initialState(seed), day:d, slate:true, price:1.5};
    const {report, timeline} = simulateDay(s, {deliveryMinute:0});
    const p = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    const mine = p.items.filter((it) => it.module === 'events-beach');
    assert.ok(mine.length, `${id}, graine ${seed}`);
    assert.deepEqual(simulateDay(s, {deliveryMinute:0}).report, report);
    // déterministe
    const q = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map()});
    assert.deepEqual(q.items.filter((it) => it.module === 'events-beach'), mine);
    // sans le module : mêmes animations, hors visiteurs décalés par la place au stand (fleurs) et tours en skate qui s'y adaptent
    const mod = moduleOf('events-beach'); unregisterAnimations('events-beach');
    let without;
    // sans tour en skate (rides : []) : un tour évite les visites de groupe du module (src/sim/groups.js) et décale les autres visiteurs
    try { without = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map(), rides:[]}); } finally { registerAnimations(mod); }
    const withMod = planDay(d, s, report, timeline, {rand:createRng(4), last:new Map(), rides:[]});
    // animations du cœur seulement : les autres modules voient les visites des précédents (registre) et peuvent s'y adapter
    const strip = (list) => list.filter((it) => !it.module && it.kind !== 'flowers' && it.kind !== 'ride').map(({hold, dur, ...it}) => it);
    assert.deepEqual(strip(withMod.items), strip(without.items));
    assert.deepEqual(withMod.timeline, without.timeline);
  }
});

test('répliques : 2 lignes de 42 caractères au plus, en français (touristes américains exceptés)', () => {
  const texts = beachTexts();
  assert.ok(texts.length > 25);
  for (const s of texts) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2, s);
    for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, s);
  }
});

test('châteaux de sable : ils grandissent dans la journée, le jury passe, puis la remise des prix', () => {
  const seed = 9, d = dayOf(seed, 'chateaux'), it = plan(seed, d).find((x) => x.kind === 'castles');
  assert.equal(it.n, 255);
  assert.ok(it.plots.length >= 5);
  const st = (m) => it.plots.map((_, i) => castleStage(it, m, i));
  assert.ok(st(10).every((v) => v === 0));
  assert.ok(st(450).every((v) => v === 4));
  for (let i = 0; i < it.plots.length; i++) for (let m = 0; m < 700; m += 10) assert.ok(castleStage(it, m + 10, i) >= castleStage(it, m, i));
  assert.ok(it.prizeAt > it.juryAt && it.prizeAt < 600);
  assert.ok(it.winner >= 0 && it.winner < it.plots.length);
  // le drapeau américain hissé près du mât français : un maillage, vu en vol seulement (derrière la caméra de jeu)
  const flag = plan(seed, d).find((x) => x.kind === 'usflag');
  assert.ok(flag);
  const api = fakeApi(d, {flying:true}); drawBeach(flag, 100, api); assert.ok(api.rec.meshes.length >= 2);
  const api2 = fakeApi(d); drawBeach(flag, 100, api2); assert.equal(api2.rec.meshes.length, 0);
  assert.equal(art.usFlag(0.9, 0.01), '#b22234'); assert.equal(art.usFlag(0.9, 1.5 / 13), '#ffffff');
});

test('cerfs-volants : tous en l\'air par vent suffisant, presque aucun sans vent', () => {
  const it = {kind:'kites', t:60, dur:540, wind:3, kites:Array.from({length:7}, (_, i) => ({kind:'poisson', x:i * 5, z:30, h:12, ph:i}))};
  assert.equal(kitesUp(it, 100), 7);
  assert.ok(kitesUp({...it, wind:1}, 100) <= 2);
  assert.ok(kitesUp(it, 0) < 7, 'ils montent au début');
});

test('course cycliste : deux passages du peloton dans la rue derrière la promenade, vol du drone au premier', () => {
  const seed = 9, d = dayOf(seed, 'cycliste'), it = plan(seed, d).find((x) => x.kind === 'cycling');
  assert.equal(it.n, 245);
  const a = cyclingPass(it, it.passes[0] + 1), b = cyclingPass(it, it.passes[1] + 1), none = cyclingPass(it, it.passes[0] - 5);
  assert.ok(a && b); assert.equal(none, null);
  let flight = null;
  for (let m = 0; m < it.dur && !flight; m += 0.5) flight = flightBeach(it, m, d);
  assert.ok(flight && flight.duration > 5);
});

test('dessin : chaque animation dessine sans erreur au long de sa fenêtre, bulles et sons compris', () => {
  const seed = 9, seen = new Set();
  for (const id of Object.keys(BEACH_IDS)) for (const dd of [0, -1]) {
    const d = dayOf(seed, id) + dd;
    for (const it of plan(seed, d).filter((x) => x.event === id)) {
      const api = fakeApi(d);
      for (let m = 0; m < it.dur; m += 1.5) drawBeach(it, m, api);
      assert.ok(api.rec.sprites.length > 0 || it.kind === 'usflag', `${it.kind} : aucun sprite`);
      for (const [, text] of api.rec.bubbles) assert.ok(beachTexts().includes(text) || /^Désolé/.test(text), text); // commande en partie servie (group-sale.js)
      for (const k of api.rec.sounds) assert.ok(BEACH_SOUNDS[k], k);
      seen.add(it.kind);
    }
  }
  for (const k of ['castles', 'traffic', 'beachfull', 'joggers', 'posters', 'volley', 'colonyEve', 'colonyBeach', 'race', 'regatta', 'kites', 'fishing', 'cycling'])
    assert.ok(seen.has(k), k);
});

test('visiteurs du stand : jamais un jour gris (mini-jeux possibles), minute de la vente sinon', () => {
  const grey = 9, dg = dayOf(grey, 'joggeurs'); // graine 9 : pluie toute la journée des joggeurs
  assert.ok(isGreyDay(initialState(grey).weather[dg - 1]));
  assert.ok(plan(grey, dg).some((it) => it.kind === 'joggers'), 'le groupe passe quand même');
  assert.ok(!plan(grey, dg).some((it) => it.kind === 'visit'));
  const fine = 13, df = dayOf(fine, 'joggeurs'), asked = [];
  assert.ok(!isGreyDay(initialState(fine).weather[df - 1]));
  const v = plan(fine, df, {reserve:(t, dur) => { asked.push([t, dur]); return t + 5; }}).find((it) => it.kind === 'visit');
  // vente réelle (src/sim/groups.js) : la réponse de Camille tombe à la minute de la commande, sans décalage par reserve
  assert.ok(v && v.steps.length === 3 && asked.length === 0 && v.g.id === 'joggeurs' && v.g.qty === 2);
  assert.equal(v.t + 12 + BUB, v.g.t);
});

test('concours de pêche :cannes plantées le matin, pesée sur la promenade, puis on remballe', () => {
  const seed = 9, d = dayOf(seed, 'peche'), it = plan(seed, d).find((x) => x.kind === 'fishing');
  assert.equal(it.n, 238);
  const at = (m) => { const api = fakeApi(d); drawBeach(it, m, api); return api.rec; };
  const morning = at(60), weigh = at(it.weighAt + 5), end = at(it.dur - 1);
  assert.ok(morning.sprites.length >= 2 * it.rods.length);
  assert.ok(weigh.sprites.some((s) => s.pos[0] === 16 && s.pos[2] === 8.4), 'table de la pesée');
  assert.ok(weigh.bubbles.some(([, t]) => t === TX.peche.weigh));
  assert.ok(end.sprites.length < morning.sprites.length / 4, 'cannes rangées');
});

test('dessin : les sprites des dessins se tracent sur un canevas factice', () => {
  const calls = {n:0};
  const g = new Proxy({}, {get:(o, k) => (k in o ? o[k] : typeof k === 'string' && /^[a-z]/.test(k) ? (...a) => { calls.n++; return {addColorStop() {}}; } : undefined),
    set:(o, k, v) => { o[k] = v; return true; }});
  const list = [art.sandCastle([0, 0, 0], 4, 'chateau', '#d8312f'), art.sandCastle([0, 0, 0], 3, 'tortue'), art.sandCastle([0, 0, 0], 4, 'cathedrale'),
    art.vehicle([0, 0, 0], 'campingcar', '#2a6fb5', 1, true), art.vehicle([0, 0, 0], 'car', '#f29a30', -1), art.vehicle([0, 0, 0], 'suiveuse', '#ffffff', 1, true),
    art.cyclist([0, 0, 0], '#d8312f', '#fff', 1, 0.5), art.sailboat([0, 0, 0], '#d8312f', -1, 1), art.buoy([0, 0, 0]), art.committeeBoat([0, 0, 0], true),
    ...['poisson', 'dragon', 'pieuvre', 'losange', 'delta'].map((k) => art.kite([0, 0, 0], k, 1)), art.rod([0, 0, 0], 0.6), art.weighTable([0, 0, 0], true),
    art.volleyNet([0, 0, 0]), art.volleyBall([0, 0, 0]), art.volleyPoster([0, 0, 0], 'SAMEDI 10 JUILLET'), art.towel([0, 0, 0], '#fff', '#d8312f'),
    art.backpack([0, 0, 0], '#2a6fb5', 28), art.bib([0, 0, 0], 45, 12), art.bib([0, 0, 0], 45, 12, false),
    art.farPerson({pos:[0, 0, 0], h:1.8, px:45, o:{h:45, skin:'#f2c7a5', hair:'#3a2a1a', shirt:'#e23b2e', pants:'#2b3046'}}),
    art.farPerson({pos:[0, 0, 0], h:1.8, px:45, o:{h:45, skin:'#f2c7a5', hair:'#3a2a1a', shirt:'#e23b2e', pants:'#2b3046', gear:{coat:'#f2c230', boots:true, bootColor:'#1f2a44'}}})];
  for (const s of list) { assert.ok(s.h > 0 && s.px > 0); s.draw(g); }
  assert.ok(calls.n > 100);
});
