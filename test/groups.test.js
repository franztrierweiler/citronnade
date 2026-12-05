// Visites de groupe des animations (src/sim/groups.js) : ventes réelles, planifiées par la simulation, lues par les animations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { GROUPS, GROUP_RATE, GROUP_WAIT, GROUP_GAP, groupPlan, groupVisits, groupsOf, groupDef, GROUPS_EFFECT } from '../src/sim/groups.js';
import { registerDayEffect, unregisterDayEffect } from '../src/sim/effects.js';
import { simulateDay } from '../src/sim/day.js';
import { initialState } from '../src/sim/game.js';
import { specialPrice } from '../src/sim/special.js';
import { liveDay } from '../src/ui/hud.js';
import { planGestures } from '../src/render/gestures.js';
import { numWord, shortReply, servedAt, cupsAt } from '../src/render/group-sale.js';
import { createRng } from '../src/sim/rng.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const { planDay } = await import('../src/render/anims.js');
const { TX: CAT_TX } = await import('../src/render/catalog-clients.js');
const { TX: BEACH_TX } = await import('../src/render/events-beach.js');
const { TOWN_TX } = await import('../src/render/events-town.js');
const { PHRASES } = await import('../src/render/phrases.js');

const RICH = { lemons: [{ kg: 30, day: 1 }], sugarKg: 20, iceKg: 30, cups: 2000, luxe: 0 };
const stateOn = (seed, day, extra = {}) => ({ ...initialState(seed), day, slate: true, price: 1.5, stock: { ...RICH, lemons: [{ kg: 30, day }] }, ...extra });
const withoutGroups = (f) => { unregisterDayEffect('groups'); try { return f(); } finally { registerDayEffect(GROUPS_EFFECT); } };
// jours avec au moins une visite de groupe, sur quelques étés
function groupDays(seeds = [1, 2, 3, 5, 8]) {
  const out = [];
  for (const seed of seeds) for (let d = 2; d <= 62; d++) { const s = stateOn(seed, d); if (groupPlan(s).length) out.push(s); }
  return out;
}

test('plan des groupes : déterministe, jamais le jour 1, espacé, dans la journée, quantités du catalogue', () => {
  let n = 0;
  for (const seed of [1, 4, 9, 16]) for (let d = 1; d <= 62; d++) {
    const s = stateOn(seed, d), p = groupPlan(s), again = groupPlan({ ...s });
    assert.deepEqual(again, p, 'même plan pour le même état');
    if (d === 1) assert.equal(p.length, 0);
    for (const v of p) {
      n++;
      const g = groupDef(v.id);
      assert.ok(v.t >= 0 && v.t + 30 < 720, `${v.id} ${v.t}`);
      if (Array.isArray(g.qty)) assert.ok(v.qty >= g.qty[0] && v.qty <= g.qty[1]); else assert.equal(v.qty, g.qty);
    }
    const plain = p.filter((v) => v.id !== 'fans'); // les curieux suivent la vedette de près
    for (let i = 1; i < plain.length; i++) assert.ok(plain[i].t - plain[i - 1].t >= GROUP_GAP, `${seed}/${d}`);
  }
  assert.ok(n > 300, `${n} visites`);
});

test('journée identique au caractère près quand aucun groupe n\'est prévu', () => {
  let checked = 0;
  for (const seed of [1, 2, 3]) for (let d = 1; d <= 62 && checked < 12; d++) {
    const s = stateOn(seed, d);
    if (groupPlan(s).length) continue;
    const a = JSON.stringify(simulateDay(s, { deliveryMinute: 0 })), b = JSON.stringify(withoutGroups(() => simulateDay(s, { deliveryMinute: 0 })));
    assert.equal(a, b, `graine ${seed}, jour ${d}`);
    checked++;
  }
  assert.ok(checked >= 10);
});

test('ventes réelles : recette, verres vendus, stock et gobelets comptent les groupes ; prix payé ; rapport du soir', () => {
  for (const s of groupDays([1, 2])) {
    const r = simulateDay(s, { deliveryMinute: 0 }), groups = groupsOf(r.timeline);
    assert.deepEqual(r.report.groups.map((g) => [g.id, g.t, g.qty, g.served]), groups.map((g) => [g.id, g.t, g.qty, g.served]));
    const buys = r.timeline.filter((e) => e.type === 'buy');
    assert.equal(r.report.glassesSold, buys.reduce((x, e) => x + e.qty, 0), 'verres vendus');
    assert.equal(r.report.revenue, Math.round(buys.reduce((x, e) => x + e.qty * e.price, 0) * 100) / 100, 'recette');
    // chaque verre vendu ou perdu a été pressé (citrons, sucre, gobelet)
    const presses = r.timeline.filter((e) => e.type === 'press').length;
    assert.equal(presses, r.report.glassesSold + r.report.wasted.glasses);
    assert.equal(r.stock.cups, s.stock.cups - presses);
    for (const g of groups) {
      assert.ok(g.served <= g.qty);
      for (const x of g.sales) {
        assert.equal(x.price, 1.5);
        assert.ok(x.qty <= GROUP_RATE && x.t >= g.t && x.t <= g.t + GROUP_WAIT, `${g.id} ${x.t}`);
      }
      assert.ok(!r.timeline.some((e) => e.type === 'leave' && e.clientId === g.clientId), 'un groupe ne compte pas dans les clients perdus');
      assert.ok(!r.timeline.some((e) => e.type === 'arrive' && e.clientId === g.clientId), 'pas dans la file des passants');
    }
    const g0 = groups.find((g) => g.served > 0);
    if (!g0) continue;
    // la vente apparaît dans la barre de suivi pendant la visite
    const before = liveDay(s, r.report, r.timeline, g0.t - 1).report, after = liveDay(s, r.report, r.timeline, g0.t + GROUP_WAIT).report;
    assert.ok(after.glassesSold - before.glassesSold >= g0.served && after.revenue - before.revenue >= g0.served * 1.5 - 1e-9);
    assert.ok(after.lastHour >= g0.served);
  }
});

test('prix changé en cours de journée et Jour spécial (−30 %) : le groupe paie le prix du moment', () => {
  const s = groupDays([3]).find((x) => groupPlan(x).some((v) => v.t > 100));
  const v = groupPlan(s).find((x) => x.t > 100);
  const r = simulateDay(s, { deliveryMinute: 0, priceSchedule: [{ t: v.t - 30, price: 2.4 }] });
  for (const x of groupsOf(r.timeline).find((g) => g.t === v.t).sales) assert.equal(x.price, 2.4);
  const sp = simulateDay({ ...s, specialDays: [s.day] }, { deliveryMinute: 0 });
  for (const g of groupsOf(sp.timeline)) for (const x of g.sales) assert.equal(x.price, specialPrice(1.5));
});

test('pas de visite pendant une fermeture (tour en skate, mini-jeu, fermeture du soir) ni près d\'un camion express', () => {
  for (const s of groupDays([5]).slice(0, 15)) {
    const p = groupPlan(s), v = p[0];
    for (const closed of [[{ from: v.t - 5, to: v.t + 40, hold: true, until: v.t + 40 }], [{ from: v.t + 3, to: v.t + 60 }], [{ from: v.t - 50, to: v.t + 1, ride: true }]]) {
      const r = simulateDay(s, { deliveryMinute: 0, closed });
      assert.ok(!groupsOf(r.timeline).some((g) => g.t === v.t), `${v.id} pendant ${JSON.stringify(closed)}`);
      assert.ok(groupVisits(s, { closed }).every((x) => x.t !== v.t));
    }
    const rx = groupVisits(s, { deliveries: [{ t: v.t + 20, order: {} }] });
    assert.ok(rx.every((x) => x.t !== v.t), 'camion express au stand');
    for (const x of p) assert.ok(x.t + GROUP_WAIT < 720, 'avant la fermeture du soir');
  }
});

test('stock épuisé : commande en partie servie, Camille s\'excuse, verres montrés = verres servis', () => {
  let partial = 0;
  for (const s0 of groupDays([1, 2, 3, 5, 8])) {
    const big = groupPlan(s0).find((v) => v.qty >= 5);
    if (!big) continue;
    const s = { ...s0, stock: { ...s0.stock, cups: 2 } }; // deux gobelets seulement
    const r = simulateDay(s, { deliveryMinute: 0 }), g = groupsOf(r.timeline).find((x) => x.t === big.t);
    if (!g || g.served >= g.qty) continue;
    partial++;
    assert.ok(g.served <= 2);
    assert.match(shortReply(g), /^Désolé/);
    assert.equal(servedAt(g, 720), g.served);
    assert.ok(cupsAt(g, 720, g.qty) <= Math.max(1, g.served));
  }
  assert.ok(partial > 0);
  assert.equal(shortReply({ qty: 3, served: 3 }), null);
});

test('quantité dite dans la bulle = quantité commandée et vendue', () => {
  const say = (id, text) => assert.ok(new RegExp(numWord(groupDef(id).qty), 'i').test(text), `${id} : « ${text} » / ${groupDef(id).qty}`);
  say('cyclistes', CAT_TX.cyclistes[0][1]);
  say('casino', CAT_TX.casino[0][1]);
  say('famille', CAT_TX.famille[0][1]);
  assert.match(CAT_TX.livreur[0][1], /Deux/); assert.equal(groupDef('livreur').qty, 2);
  say('joggeurs', BEACH_TX.joggers.visit[0]);
  say('colonie', BEACH_TX.colonie.visit[0]);
  say('benevoles', TOWN_TX.benevoles[0].text);
  for (const t of PHRASES.cat34a) assert.match(t, /Deux/); assert.equal(groupDef('jumeaux').qty, 2);
  for (const id of ['sansSucre', 'allemand', 'mamie', 'nageur', 'coureur', 'motard', 'celebre', 'maire', 'poussette']) assert.equal(groupDef(id).qty, 1, id);
  // pichet des scouts : 8 à 10 verres, dits par Camille ; « on s'est cotisés pour en boire plein »
  assert.deepEqual(groupDef('scouts').qty, [8, 10]);
  assert.match(CAT_TX.scouts[0][1], /cotisés pour en boire plein/);
  assert.match(CAT_TX.scouts[1][1], /\{N\} verres/);
});

test('animations : chaque groupe venu est montré à sa minute, avec sa quantité, la réponse de Camille à la vente', async () => {
  const { BUB } = await import('../src/lecture.js');
  let seen = 0;
  for (const s of groupDays([2, 7]).slice(0, 30)) {
    const r = simulateDay(s, { deliveryMinute: 0 }), p = planDay(s.day, s, r.report, r.timeline, { rand: createRng(4), last: new Map() });
    for (const g of groupsOf(r.timeline)) {
      const its = p.items.filter((it) => it.g && it.g.clientId === g.clientId);
      assert.equal(its.length, 1, `${g.id} jour ${s.day} : ${its.length} animation(s)`);
      const it = its[0];
      assert.equal(it.g.qty, g.qty);
      assert.ok(it.t < g.t && it.t + it.dur > g.t + 1, `${g.id} : visite ${it.t}–${it.t + it.dur}, vente ${g.t}`);
      if (it.module === 'catalog-clients' && it.def === 'scouts') assert.ok(it.steps.some((x) => x.text.includes(numWord(g.qty, true)) || /^Désolé/.test(x.text)));
      if (it.module === 'catalog-clients' && it.def === 'allemand' && g.served) assert.ok(it.steps.some((x) => x.text.startsWith('1,50 €')));
      void BUB;
      seen++;
    }
  }
  assert.ok(seen > 20, `${seen}`);
});

test('pichet des scouts : servi en quelques minutes, gestes de service rapprochés de Camille', () => {
  let found = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) for (let d = 2; d <= 62 && found < 3; d++) {
    const s = stateOn(seed, d);
    if (!groupPlan(s).some((v) => v.id === 'scouts')) continue;
    const r = simulateDay(s, { deliveryMinute: 0 }), g = groupsOf(r.timeline).find((x) => x.id === 'scouts');
    if (!g) continue;
    found++;
    assert.ok(g.qty >= 8 && g.qty <= 10);
    assert.equal(g.served, g.qty, 'stock abondant : tout est servi');
    const last = g.sales[g.sales.length - 1].t;
    assert.ok(last - g.t <= GROUP_WAIT && last - g.t >= Math.ceil(g.qty / GROUP_RATE) - 1, `${g.t} → ${last}`);
    const seg = planGestures(r.timeline, { rand: createRng(1), equipment: s.equipment });
    for (const x of g.sales) assert.ok(seg.some((k) => k.clientId === g.clientId && ['serve', 'give', 'pour', 'coin', 'ice', 'change'].includes(k.pose) && k.t0 <= x.t + 0.5 && k.t1 >= x.t - 3), `geste à ${x.t}`);
  }
  assert.ok(found > 0);
});
