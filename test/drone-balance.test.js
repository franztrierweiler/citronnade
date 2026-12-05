// Drone de livraison dans l'équilibre (V3, B1) : environ 13 € nets par jour sans batterie, conseil de commande de l'oncle
// Franz qui compte ses verres, achat par l'expert après la table de luxe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { DRONE, droneTrip, expectedDroneGlasses, equipmentTomorrow } from '../src/sim/drone.js';
import { adviseOrder } from '../src/sim/advisor.js';
import { playSummer, EXPERT_LIST, EXPERT_DRONE_AFTER, EXPERT_DRONE_UNTIL } from '../src/sim/strategies.js';

const BIG = (day) => ({ lemons: [{ kg: 40, day }], sugarKg: 20, iceKg: 20, cups: 600, luxe: 0 });
// journée de l'appliqué (prix 1,50 + 0,20 × stand, + 0,50 les jours chauds), stock large, drone et téléphone
const dayOf = (seed, day, stand) => {
  const s0 = initialState(seed), hot = s0.weather[day - 1].slots[1].temp > 26;
  return { ...s0, day, slate: true, reputation: 70, price: Math.round((1.5 + 0.2 * stand + (hot ? 0.5 : 0)) * 10) / 10, stock: BIG(day),
    equipment: { ...s0.equipment, stand, press: 'colonne', tpe: true, phone: true, drone: true } };
};

test('sans batterie : environ 13 € nets par jour (CDC § 14), bien plus avec la batterie de la table de luxe', () => {
  const net = (stand) => {
    let sum = 0, n = 0;
    for (let seed = 1; seed <= 12; seed++) for (let day = 1; day <= 62; day++) { sum += simulateDay(dayOf(seed, day, stand), { deliveryMinute: 0 }).report.drone.net; n++; }
    return sum / n;
  };
  const without = net(2), withBattery = net(3);
  assert.ok(without > 10 && without < 16, `sans batterie : ${without.toFixed(1)} € par jour`);
  assert.ok(withBattery > 2.5 * without, `avec batterie : ${withBattery.toFixed(1)} € par jour`);
  assert.ok(without * 62 < DRONE.cost, 'sans batterie, le drone ne se rembourse pas dans l\'été');
});

test('sans batterie : recharge sur la base entre deux livraisons ; avec batterie : un aller-retour', () => {
  assert.equal(droneTrip({ stand: 2 }), DRONE.trip + DRONE.recharge);
  assert.equal(droneTrip({ stand: 3 }), DRONE.trip);
  assert.ok(DRONE.recharge > 0);
});

test('verres attendus du drone : proches de la moyenne simulée, nuls sans drone, sans téléphone ou par vent fort', () => {
  for (const stand of [2, 3]) {
    let sim = 0, exp = 0;
    for (let seed = 1; seed <= 8; seed++) for (let day = 1; day <= 62; day++) {
      const s = dayOf(seed, day, stand), w = s.weather[day - 1];
      sim += simulateDay(s, { deliveryMinute: 0 }).report.drone.glasses;
      exp += expectedDroneGlasses(s.equipment, w.slots, w.bulletin);
    }
    assert.ok(Math.abs(exp / sim - 1) < 0.2, `stand ${stand} : ${exp.toFixed(0)} attendus, ${sim} simulés`);
  }
  const s = dayOf(1, 10, 3), w = s.weather[9];
  assert.ok(expectedDroneGlasses(s.equipment, w.slots, w.bulletin) > 0 || w.bulletin.wind >= DRONE.windy);
  assert.equal(expectedDroneGlasses({ ...s.equipment, drone: false }, w.slots, w.bulletin), 0);
  assert.equal(expectedDroneGlasses({ ...s.equipment, phone: false }, w.slots, w.bulletin), 0);
  assert.equal(expectedDroneGlasses(s.equipment, w.slots, { ...w.bulletin, wind: DRONE.windy }), 0);
});

test('conseil de l\'oncle Franz : les verres du drone de demain comptent (drone acheté ce soir compris)', () => {
  const calm = { pressure: 'stable', wind: 2, clouds: 'cumulus', sea: 'peu agitée' };
  const s0 = initialState(3), weather = s0.weather.map((w) => ({ ...w, bulletin: calm }));
  const s = { ...s0, day: 20, weather, price: 2.5, stock: { lemons: [], sugarKg: 0, iceKg: 0, cups: 0, luxe: 0 },
    equipment: { stand: 3, press: 'colonne', caisse: false, tpe: true, phone: true } };
  const plain = adviseOrder(s).order, drone = adviseOrder({ ...s, equipment: { ...s.equipment, drone: true } }).order;
  const bought = adviseOrder({ ...s, pending: ['drone'] }).order;
  assert.ok(drone.iceKg > plain.iceKg && drone.lemonsKg >= plain.lemonsKg && drone.cups100 >= plain.cups100, `glace : ${plain.iceKg} kg sans drone, ${drone.iceKg} kg avec`);
  assert.deepEqual(bought, drone);
  assert.equal(equipmentTomorrow({ ...s, pending: ['drone', 'stand4'] }).stand, 4);
  const windy = { ...s, equipment: { ...s.equipment, drone: true }, weather: weather.map((w) => ({ ...w, bulletin: { ...calm, wind: DRONE.windy } })) };
  assert.deepEqual(adviseOrder(windy).order, adviseOrder({ ...windy, equipment: s.equipment }).order, 'vent fort : drone au sol');
});

test('expert : drone acheté après la table de luxe, assez tôt pour le rembourser', () => {
  assert.equal(EXPERT_LIST[EXPERT_LIST.indexOf('drone') - 1], EXPERT_DRONE_AFTER);
  let found = null;
  for (let seed = 1; seed <= 40 && !found; seed++) {
    const r = playSummer(seed, 'expert'), p = r.purchases;
    const d = p.find((x) => x.item === 'drone');
    if (!d) continue;
    found = r;
    assert.ok(p.find((x) => x.item === EXPERT_DRONE_AFTER).day <= d.day, `graine ${seed}`);
    assert.ok(d.day <= EXPERT_DRONE_UNTIL, `graine ${seed} : drone le jour ${d.day}`);
    assert.ok(r.state.history.some((h) => h.drone && h.drone.deliveries > 0));
  }
  assert.ok(found, 'au moins un été avec le drone');
});
