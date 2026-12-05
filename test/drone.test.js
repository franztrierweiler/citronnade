// Drone de livraison (CDC § 14) : règles chiffrées, vent fort, limite de 10, coûts, défi, ventes du stand inchangées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, buy, startDay, endDay } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { canBuy } from '../src/sim/catalog.js';
import { DRONE, droneGrounded, droneFlights, droneStatus } from '../src/sim/drone.js';
import { challengeStatus } from '../src/sim/challenges.js';
import { liveDay } from '../src/ui/hud.js';
import { catalog } from '../src/ui/panels.js';

const slots = (t, rain = false) => [{ temp: t - 2, rain }, { temp: t, rain }, { temp: t - 1, rain }];
const hot = { slots: slots(31), bulletin: { pressure: 'hausse', wind: 1, clouds: 'cumulus', sea: 'calme' } };
const windy = { slots: slots(27), bulletin: { pressure: 'baisse', wind: 4, clouds: 'cumulonimbus', sea: 'agitée' } };
const BIG = { lemons: [{ kg: 30, day: 6 }], sugarKg: 20, iceKg: 0, cups: 2000, luxe: 0 };
const base = (eq = {}, o = {}) => ({ ...initialState(5), day: 6, slate: true, price: 2, stock: BIG, weather: Array(62).fill(hot),
  equipment: { stand: 2, press: 'colonne', caisse: false, tpe: false, phone: true, drone: true, ...eq }, ...o });
const run = (s) => simulateDay(s, { deliveryMinute: 0 });
const droneBuys = (r) => r.timeline.filter((e) => e.type === 'buy' && e.who === 'drone');

test('drone : 1 200 €, livré le lendemain matin', () => {
  const s = { ...initialState(1), money: 1300 };
  assert.equal(canBuy(s, 'drone').ok, true);
  assert.equal(canBuy({ ...s, money: 1199 }, 'drone').reason, 'argent');
  const b = buy(s, 'drone');
  assert.ok(b.ok);
  assert.equal(b.state.money, 100);
  assert.equal(startDay(b.state).equipment.drone, true);
  assert.equal(buy(b.state, 'drone').reason, 'deja');
});

test('livraison : payée par téléphone, 1 € de plus par verre, 2 % de frais', () => {
  const r = run(base()), d = droneBuys(r);
  assert.ok(d.length > 0, 'des livraisons un jour chaud');
  for (const e of d) { assert.equal(e.pay, 'phone'); assert.equal(e.price, 2 + DRONE.fee); }
  const glasses = d.reduce((s, e) => s + e.qty, 0);
  assert.equal(r.report.drone.deliveries, d.length);
  assert.equal(r.report.drone.glasses, glasses);
  assert.equal(r.report.drone.supplement, glasses * DRONE.fee);
  assert.equal(r.report.drone.revenue, glasses * 3);
  assert.equal(r.report.drone.grounded, null);
});

test('client du drone : pas sur la digue (aucune arrivée au stand), commandes espacées d\'un aller-retour', () => {
  const r = run(base());
  assert.ok(!r.timeline.some((e) => e.type === 'arrive' && e.who === 'drone'));
  const f = droneFlights(r.timeline);
  for (let i = 1; i < f.length; i++) assert.ok(f[i].b >= f[i - 1].b + DRONE.trip - 1e-9, 'un seul drone');
  for (const x of f) assert.ok(x.b >= DRONE.from && x.b < 720);
});

test('électricité : 10 € par jour, dans les coûts et déduite le soir', () => {
  const s = base(), r = run(s);
  assert.equal(r.report.costs.drone, DRONE.electricity);
  const sum = r.report.costs.goods + r.report.costs.ads + r.report.costs.fees + r.report.costs.express + r.report.costs.drone;
  assert.ok(Math.abs(r.report.costs.total - sum) < 1e-6);
  const e = endDay(s, r);
  assert.ok(Math.abs(e.money - (s.money + r.report.revenue + r.report.tips - r.report.fees - DRONE.electricity)) < 1e-6);
});

test('vent fort (bulletin force 4) : au sol, aucune livraison, électricité payée quand même', () => {
  const s = base({}, { weather: Array(62).fill(windy) });
  assert.equal(droneGrounded(s), 'wind');
  const r = run(s);
  assert.equal(droneBuys(r).length, 0);
  assert.equal(r.report.drone.grounded, 'wind');
  assert.equal(r.report.costs.drone, DRONE.electricity);
});

test('sans paiement par téléphone : au sol', () => {
  const s = base({ phone: false });
  assert.equal(droneGrounded(s), 'phone');
  const r = run(s);
  assert.equal(droneBuys(r).length, 0);
  assert.equal(r.report.drone.grounded, 'phone');
});

test('sans batterie d\'appoint (stand 0 à 2) : 10 livraisons au plus ; table de luxe : plus', () => {
  for (const stand of [0, 1, 2]) assert.ok(droneBuys(run(base({ stand }))).length <= DRONE.limit);
  const r2 = run(base({ stand: 2 }));
  assert.equal(r2.report.drone.limit, DRONE.limit);
  let more = false;
  for (let seed = 1; seed <= 6 && !more; seed++) more = droneBuys(run({ ...base({ stand: 3 }), seed })).length > DRONE.limit;
  assert.ok(more, 'avec la batterie de la table de luxe, plus de 10 livraisons un jour chaud');
  assert.equal(run(base({ stand: 3 })).report.drone.limit, null);
});

test('ventes du stand inchangées par le drone (stock suffisant) ; sans drone, aucun rapport', () => {
  const a = run(base({ drone: false })), b = run(base());
  assert.equal(a.report.drone, undefined);
  const stand = (r) => r.timeline.filter((e) => (e.type === 'buy' || e.type === 'arrive' || e.type === 'leave') && !e.who)
    .map(({ clientId, ...e }) => e); // numéros des clients décalés par les commandes du drone
  assert.deepEqual(stand(b), stand(a));
  assert.ok(b.report.revenue > a.report.revenue);
});

test('bénéfice net du drone : recette − frais − marchandises − électricité', () => {
  const r = run(base()), d = r.report.drone;
  const goods = r.report.costs.goods * d.glasses / r.report.glassesSold;
  assert.ok(Math.abs(d.net - (d.revenue - d.fees - goods - d.electricity)) < 0.02);
});

test('états du drone : au sol, en vol, en retour ; batterie', () => {
  const s = base(), r = run(s), f = droneFlights(r.timeline)[0];
  assert.equal(droneStatus(s, r.timeline, f.b - 10).phase, 'sol');
  assert.equal(droneStatus(s, r.timeline, f.b + 1).phase, 'vol');
  assert.equal(droneStatus(s, r.timeline, f.end - 1).phase, 'retour');
  assert.equal(droneStatus(s, r.timeline, f.end + 1).phase, 'sol');
  const st = droneStatus(s, r.timeline, 719);
  assert.equal(st.done, droneBuys(r).length);
  if (st.done >= DRONE.limit) assert.equal(st.battery, 'vide'); else assert.equal(st.battery, 'ok');
  assert.equal(droneStatus(base({}, { weather: Array(62).fill(windy) }), [], 100).why, 'wind');
  assert.equal(droneStatus(base({ drone: false }), [], 100), null);
});

test('tableau de bord : coût du drone et état en direct', () => {
  const s = base(), r = run(s), f = droneFlights(r.timeline)[0];
  const l = liveDay(s, r.report, r.timeline, f.b + 1);
  assert.equal(l.report.costs.drone, DRONE.electricity);
  assert.equal(l.report.droneNow.phase, 'vol');
});

test('défi « Drone remboursé » : visible, gains nets cumulés sur 1 200 €', () => {
  const st = (h) => challengeStatus({ ...initialState(1), history: h }).find((c) => c.id === 'drone');
  assert.ok(st([]), 'visible');
  assert.equal(st([]).progress, 0);
  const day = (net) => ({ day: 1, revenue: 0, glassesSold: 0, reputationEnd: 50, drone: { net } });
  assert.equal(st([day(600), day(-10), day(10)]).progress, 0.5);
  assert.equal(st([day(1000), day(200)]).done, true);
});

test('catalogue du soir : drone avec le conseil de Franz', () => {
  const s = { ...initialState(1), money: 2000 };
  const row = catalog(s, []).find((r) => r.id === 'drone');
  assert.ok(row && row.cost === 1200);
  assert.match(row.note, /table de luxe/);
  assert.match(row.note, /téléphone/);
  const s3 = { ...s, equipment: { ...s.equipment, stand: 3, phone: true } };
  assert.equal(catalog(s3, []).find((r) => r.id === 'drone').note, '');
  assert.ok(!catalog({ ...s3, equipment: { ...s3.equipment, drone: true } }, []).some((r) => r.id === 'drone'));
});

test('textes : tableau de bord (voyant rouge et raison) et bilan du soir', async () => {
  const { droneText } = await import('../src/ui/hud.js');
  const { droneLine } = await import('../src/ui/panels.js');
  assert.equal(droneText(null), null);
  assert.deepEqual(droneText({ why: 'wind', done: 0, limit: 10, battery: 'ok', phase: 'sol' }), { text: 'au sol : vent trop fort', red: true });
  assert.match(droneText({ why: 'phone', done: 0, limit: 10, battery: 'ok', phase: 'sol' }).text, /téléphone/);
  assert.equal(droneText({ why: null, done: 10, limit: 10, battery: 'vide', phase: 'sol' }).red, true);
  assert.equal(droneText({ why: null, done: 3, limit: 10, battery: 'ok', phase: 'vol' }).text, 'en vol · 3 livraisons · batterie 7/10');
  assert.equal(droneText({ why: null, done: 1, limit: null, battery: 'ok', phase: 'retour' }).text, 'en retour · 1 livraison');
  assert.equal(droneLine(undefined), '');
  assert.match(droneLine(run(base({}, { weather: Array(62).fill(windy) })).report.drone), /vent/);
  assert.match(droneLine(run(base()).report.drone), /^Drone : \d+ livraisons/);
});

test('stand fermé : aucune commande du drone pendant la fermeture, pas de rafale à la réouverture', () => {
  const s = base(), open = run(s), shut = simulateDay(s, { deliveryMinute: 0, closed: [{ from: 200, to: 400 }] });
  const t0 = droneBuys(open).map((e) => e.t), t1 = droneBuys(shut).map((e) => e.t);
  assert.ok(t0.some((t) => t >= 200 && t < 400), 'des commandes à ces heures, stand ouvert');
  assert.ok(!t1.some((t) => t >= 200 && t < 400), `${t1}`);
  assert.deepEqual(t1.filter((t) => t < 200), t0.filter((t) => t < 200));
  for (let i = 1; i < t1.length; i++) assert.ok(t1[i] - t1[i - 1] >= DRONE.trip - 1e-9, `${t1}`);
});

test('vols : aucun ne se pose après until (base rangée), ni les suivants', () => {
  const timeline = [100, 690, 700, 705, 710].map((t, i) => ({ t, type: 'buy', who: 'drone', qty: 1, clientId: i }));
  const all = droneFlights(timeline), cut = droneFlights(timeline, 727);
  assert.equal(all.length, 5);
  assert.ok(all.at(-1).end > 760, 'sans limite, les vols se décalent loin');
  assert.ok(cut.length >= 2 && cut.length < 5);
  for (const f of cut) assert.ok(f.end <= 727);
  assert.deepEqual(cut, all.slice(0, cut.length));
});

test('13 et 14 juillet : aucun drone (ciel réservé à la Patrouille de France)', async () => {
  const { droneGrounded, noFly } = await import('../src/sim/drone.js');
  const { initialState } = await import('../src/sim/game.js');
  const b = initialState(3);
  const st = (day) => ({...b, day, equipment:{...b.equipment, drone:true, phone:true}});
  assert.equal(droneGrounded(st(13)), 'fete');
  assert.equal(droneGrounded(st(14)), 'fete');
  assert.ok(noFly(13) && noFly(14) && !noFly(12) && !noFly(15));
});
