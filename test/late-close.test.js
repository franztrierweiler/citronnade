// 14 juillet : vente jusqu'à 23 h (CDC § 4), stand ouvert pendant la retraite aux flambeaux et le feu d'artifice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { closingMinute } from '../src/sim/events.js';
import { nightEnd } from '../src/clock.js';
import { nightEndRegistered } from '../src/render/registry.js';
import { planGestures, gestureAt } from '../src/render/gestures.js';
import { planDay } from '../src/render/anims.js';
import { resimulate } from '../src/flow.js';
import { createRng } from '../src/sim/rng.js';
import '../src/render/modules.js';

const hot = { slots: [{ temp: 28, rain: false }, { temp: 31, rain: false }, { temp: 27, rain: false }], bulletin: null };
const full = { lemons: [{ kg: 20, day: 1 }], sugarKg: 10, iceKg: 10, cups: 300, luxe: 0 };
const st = (day, seed = 5) => ({ ...initialState(seed), day, slate: true, weather: Array(62).fill(hot), stock: full });

test('fermeture : 21 h, 23 h le 14 juillet seulement', () => {
  for (const seed of [1, 5, 42]) for (let d = 1; d <= 62; d++) assert.equal(closingMinute(seed, d), d === 14 ? 840 : 720, `graine ${seed}, jour ${d}`);
});

test('14 juillet : ventes de 21 h à 23 h avec la météo de 17 h – 21 h, une case par heure ouverte', () => {
  const r = simulateDay(st(14), { deliveryMinute: 0 });
  const late = r.timeline.filter((e) => e.type === 'buy' && e.t >= 720);
  assert.ok(late.length > 0, 'des verres vendus après 21 h');
  assert.ok(r.timeline.every((e) => e.t <= 840));
  assert.equal(r.report.perHour.length, 14);
  assert.equal(r.report.perHour.reduce((a, b) => a + b, 0), r.report.glassesSold);
  assert.ok(r.report.perHour[12] + r.report.perHour[13] > 0);
});

test('autres jours : journée inchangée, rien après 21 h', () => {
  for (const d of [13, 15, 30]) {
    const r = simulateDay(st(d), { deliveryMinute: 0 });
    assert.ok(r.timeline.every((e) => e.t <= 720));
    assert.equal(r.report.perHour.length, 12);
  }
});

test('14 juillet : un changement de prix après 21 h est pris en compte', () => {
  const s = st(14), r = simulateDay(s, { deliveryMinute: 0 });
  const day = { morning: s, deliveryMinute: 0, schedule: [], visits: [], closed: [], result: r };
  const next = resimulate(day, s, 760, { price: s.price + 1 });
  assert.equal(next.day.schedule[0].t, 761);
});

test('14 juillet : gestes de Camille jusqu\'à 23 h ; Camille plie à 23 h (n° 100) ; soirée jusqu\'à 23 h 25', () => {
  const s = st(14), r = simulateDay(s, { deliveryMinute: 0 });
  const plan = planGestures(r.timeline, { rand: createRng(1), close: 840 });
  assert.equal(plan[plan.length - 1].t1, 840);
  assert.ok(gestureAt(plan, 800));
  assert.equal(gestureAt(plan, 840), null);
  assert.equal(gestureAt(planGestures(r.timeline, { rand: createRng(1) }), 800), null, 'sans close : fermeture à 21 h');
  const it = planDay(14, s, null, r.timeline, { rand: createRng(2), last: new Map() }).items;
  assert.equal(it.find((i) => i.n === 100).t, 840);
  const it13 = planDay(13, { ...s, day: 13 }, null, simulateDay({ ...s, day: 13 }, { deliveryMinute: 0 }).timeline, { rand: createRng(2), last: new Map() }).items;
  assert.equal(it13.find((i) => i.n === 100).t, 720);
  assert.equal(nightEndRegistered(14, nightEnd(14, closingMinute(s.seed, 14))), 865);
  assert.equal(nightEnd(13, 720), nightEnd(13));
});

test('main.js : stand ouvert jusqu\'à la fermeture du jour, horloge ralentie aussi stand ouvert', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /await runTo\(closeMin\(\)\)/);
  assert.match(main, /clockSpeed\(\{ night, slowNight,/); // vitesse de l'horloge : clockSpeed (clock.js), ralenti aussi stand ouvert
  assert.match(readFileSync(new URL('../src/clock.js', import.meta.url), 'utf8'), /\(slowNight \?\? 1\)/);
});
