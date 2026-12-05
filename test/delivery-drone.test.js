// Séquence animée du drone de livraison (n° 98, 136, 191 à 194) : plan, poses, dessin dans une api factice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { planDelivery, dronePose, drawDelivery, idleDelivery, droneTexts, REL, BASE, DELIVERY_N, DELIVERY_SOUNDS } from '../src/render/delivery-drone.js';
import { planDay } from '../src/render/anims.js';
import { moduleRng, drawRegistered } from '../src/render/registry.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { DRONE } from '../src/sim/drone.js';
import { createRng } from '../src/sim/rng.js';
import * as art from '../src/render/anims-art.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});

const slots = (t) => [{ temp: t - 2, rain: false }, { temp: t, rain: false }, { temp: t - 1, rain: false }];
const hot = { slots: slots(31), bulletin: { pressure: 'hausse', wind: 1, clouds: 'cumulus', sea: 'calme' } };
const windy = { slots: slots(27), bulletin: { pressure: 'baisse', wind: 4, clouds: 'cumulonimbus', sea: 'agitée' } };
const BIG = { lemons: [{ kg: 30, day: 6 }], sugarKg: 20, iceKg: 0, cups: 2000, luxe: 0 };
const base = (eq = {}, o = {}) => ({ ...initialState(5), day: 6, slate: true, price: 2, stock: BIG, weather: Array(62).fill(hot),
  equipment: { stand: 2, press: 'colonne', caisse: false, tpe: false, phone: true, drone: true, ...eq }, ...o });
const plan = (s) => {
  const r = simulateDay(s, { deliveryMinute: 0 });
  return { r, items: planDelivery(s.day, s, { rng: moduleRng(s.seed, s.day, 'delivery-drone'), timeline: r.timeline, clients: [], CLOSE: 720, BUB: 4, FOLD: 6 }) };
};

test('sans drone : rien', () => {
  assert.deepEqual(plan(base({ drone: false })).items, []);
});

test('une livraison par vente du drone, 20 minutes chacune, base toute la journée', () => {
  const { r, items } = plan(base());
  const sales = r.timeline.filter((e) => e.type === 'buy' && e.who === 'drone');
  const del = items.filter((it) => it.n === DELIVERY_N);
  assert.equal(del.length, sales.length);
  assert.ok(del.length > 0);
  for (const it of del) {
    assert.equal(it.dur, DRONE.trip);
    assert.equal(it.t, it.b - 3);
    assert.ok(it.spot[1] > 20, 'sur la plage');
  }
  const b = items.find((it) => it.kind === 'base');
  assert.ok(b && b.from > 0 && b.until > 720 && b.why === null);
});

test('vent fort : refus de décoller (n° 193), voyant rouge ; sans téléphone de même', () => {
  const w = plan(base({}, { weather: Array(62).fill(windy) })).items;
  assert.ok(w.some((it) => it.n === 193 && it.why === 'wind'));
  assert.ok(!w.some((it) => it.n === DELIVERY_N));
  assert.equal(w.find((it) => it.kind === 'base').why, 'wind');
  assert.ok(plan(base({ phone: false })).items.some((it) => it.n === 193 && it.why === 'phone'));
});

test('dixième livraison sans batterie d\'appoint : batterie vide (n° 194)', () => {
  let found = false;
  for (let seed = 1; seed <= 8 && !found; seed++) {
    const { items } = plan({ ...base(), seed });
    if (items.filter((it) => it.n === DELIVERY_N).length < DRONE.limit) continue;
    found = true;
    const last = items.filter((it) => it.n === DELIVERY_N)[DRONE.limit - 1];
    assert.ok(last.battery);
    assert.ok(items.some((it) => it.n === 194 && it.t === last.t + last.dur));
    assert.equal(items.find((it) => it.kind === 'base').empty, last.t + last.dur);
  }
  assert.ok(found, 'un jour chaud à 10 livraisons');
});

test('poses : posé, décollage, vol au-dessus du muret, verre au bout du fil, retour sur la base', () => {
  const it = { spot: [10, 30], crooked: false };
  assert.deepEqual(dronePose(it, -2).pos, BASE);
  assert.equal(dronePose(it, -2).glass, false);
  assert.equal(dronePose(it, -0.5).glass, true);
  const fly = dronePose(it, (REL.fly + REL.approach) / 2);
  assert.ok(fly.spin && fly.pos[1] > 2.5, 'en altitude');
  const d = dronePose(it, REL.deliver + 0.2);
  assert.ok(Math.abs(d.pos[0] - 10) < 0.1 && Math.abs(d.pos[2] - 30) < 0.1);
  assert.equal(d.string, 0.9);
  assert.equal(dronePose(it, REL.take + 0.1).glass, false, 'le client a pris le verre');
  const end = dronePose(it, REL.end - 0.1);
  assert.ok(end.onBase && Math.abs(end.pos[1] - BASE[1]) < 1e-6);
  assert.ok(dronePose({ ...it, crooked: true }, REL.end - 0.7).tilt > 0.2, 'pose de travers (n° 191)');
});

test('textes : bulles de 42 caractères au plus', () => {
  for (const s of droneTexts()) assert.ok(s.length <= 42, s);
});

function fakeApi() {
  const rec = { sprites: [], bubbles: [], sounds: [], overlays: 0 };
  const done = new WeakMap(), actors = new Map();
  return { rec, art, day: () => 6, camHead: () => [0, 1.6, 4], project: () => [100, 100, 10], pos: { QUEUE: { x: 1.5, dx: 1.1, z: 3.4 } },
    sprite: (s) => { assert.ok(s && s.pos && typeof s.draw === 'function'); rec.sprites.push(s); },
    actor: (k, make) => { if (!actors.has(k)) actors.set(k, make()); return actors.get(k); },
    bubble: (p, t) => rec.bubbles.push(t), overlay: () => rec.overlays++, sound: (k) => rec.sounds.push(k),
    once: (it, key) => { let s = done.get(it); if (!s) done.set(it, s = new Set()); if (s.has(key)) return false; s.add(key); return true; } };
}
const ctx2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });

test('dessin d\'une livraison : sprites dessinables, bruitages une fois chacun, client qui remercie', () => {
  const { items } = plan(base());
  const it = { ...items.find((x) => x.n === DELIVERY_N), gull: true, kid: true };
  const api = fakeApi();
  for (let m = 0; m < it.dur; m += 0.25) drawDelivery(it, m, api);
  const g = ctx2d();
  for (const s of api.rec.sprites) s.draw(g);
  assert.deepEqual([...new Set(api.rec.sounds)].sort(), ['deliveryBeep', 'deliveryBuzz', 'deliveryDown', 'deliveryUp']);
  assert.equal(api.rec.sounds.length, 4);
  assert.ok(api.rec.bubbles.includes(it.thanks));
  assert.ok(api.rec.overlays > 0, 'épingle');
  for (const k of Object.keys(DELIVERY_SOUNDS)) assert.equal(typeof DELIVERY_SOUNDS[k], 'function');
});

test('dessin permanent : base, drone posé hors des vols, rien avant l\'arrivée ni après le pliage', () => {
  const { items } = plan(base());
  const b = items.find((x) => x.kind === 'base'), d = items.find((x) => x.n === DELIVERY_N);
  const count = (minute) => { const api = fakeApi(); idleDelivery(items, minute, api); return api.rec.sprites.length; };
  assert.equal(count(b.from - 1), 0);
  assert.equal(count(b.until), 0);
  assert.equal(count(d.t - 1 > b.from ? d.t - 1 : b.from), 2, 'base et drone posé');
  assert.equal(count(d.t + 5), 1, 'en vol : la base seule');
  const api = fakeApi();
  for (const it of items) if (it.kind !== 'delivery') drawRegistered({ ...it, module: 'delivery-drone' }, 0, api);
});

test('planDay : livraisons au plan du jour (modules du registre)', () => {
  const s = base(), r = simulateDay(s, { deliveryMinute: 0 });
  const p = planDay(s.day, s, r.report, r.timeline, { rand: createRng(4), last: new Map() });
  assert.equal(p.items.filter((it) => it.module === 'delivery-drone' && it.n === DELIVERY_N).length,
    r.timeline.filter((e) => e.type === 'buy' && e.who === 'drone').length);
});

test('stand fermé l\'après-midi : pas de livraison pendant la fermeture, aucune après le rangement de la base', () => {
  const s = base(), r = simulateDay(s, { deliveryMinute: 0, closed: [{ from: 400, to: 600 }] });
  const items = planDelivery(s.day, s, { rng: moduleRng(s.seed, s.day, 'delivery-drone'), timeline: r.timeline, clients: [], CLOSE: 720, BUB: 4, FOLD: 6 });
  const until = items[0].until, del = items.filter((it) => it.n === DELIVERY_N);
  assert.ok(del.length > 0);
  for (const it of del) { assert.ok(it.t + it.dur <= until); assert.ok(it.b < 400 || it.b >= 600, `vente ${it.b}`); }
});
