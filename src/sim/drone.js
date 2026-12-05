// Drone de livraison (CDC § 14) : commandes de la plage, livrées depuis la base fixée sur la table.
// Effet sur la vente (effects.js) : visites « remote » payées par téléphone, 1 € de plus par verre ; électricité 10 € par jour ;
// au sol sans paiement par téléphone ou par vent fort (bulletin) ; sans batterie d'appoint (stand 0 à 2), 10 livraisons au plus.
// Débit : une commande à la fois, un aller-retour dure DRONE.trip minutes de jeu, plus DRONE.recharge sans batterie d'appoint. Pur ; générateur propre (ventes du stand inchangées).
import { registerDayEffect } from './effects.js';
import { demandClass } from './weather.js';
import { isSpecial, specialPrice } from './special.js';
import { ITEMS } from './catalog.js';

export const DRONE = {
  cost: ITEMS.drone.cost, fee: 1, electricity: 10, limit: 10,
  batteryStand: 3,          // table de luxe et au-delà : batterie d'appoint, pas de limite
  windy: 4,                 // force du vent au bulletin à partir de laquelle le drone reste au sol
  trip: 20,                 // minutes entre deux commandes acceptées avec batterie d'appoint (aller-retour : PHASES)
  recharge: 35,             // sans batterie d'appoint : minutes de recharge sur la base en plus de l'aller-retour
  from: 60, until: 600,     // commandes de 10 h à 19 h
  perHour: [0, 5, 9, 12], // commandes par heure selon la classe de demande de la tranche, plage pleine
  two: 0.25,                // part des commandes de deux verres
};
// Phases d'une livraison, en minutes autour de la vente b (verre accroché sous le drone) :
// commande (épingle) et préparation avant b, puis décollage, vol, approche, livraison, retour et pose.
export const PHASES = { order: 2, prep: 1, takeoff: 1.5, fly: 5, approach: 2, deliver: 2, back: 6.5 }; // 3 + 17 = DRONE.trip
const LEAD = PHASES.order + PHASES.prep;
const OUT = PHASES.takeoff + PHASES.fly + PHASES.approach + PHASES.deliver; // b → début du retour
const END = OUT + PHASES.back;

// fréquentation de la plage selon l'heure (0 = 9 h)
const BEACH = [0, 0.5, 0.8, 1, 1, 1, 1, 1, 1, 0.6, 0, 0];
const beachAt = (t) => BEACH[Math.floor(t / 60)] ?? 0;
const round2 = (x) => Math.round(x * 100) / 100;

/** Jours sans aucun drone : 13 et 14 juillet, ciel réservé à la Patrouille de France et à l'armée de l'air. */
export const NO_FLY_DAYS = [13, 14];
export const noFly = (day) => NO_FLY_DAYS.includes(day);

/** Raison pour laquelle le drone reste au sol toute la journée : 'phone', 'fete' (13 et 14 juillet), 'wind' ou null (null aussi sans drone). */
export function droneGrounded(state) {
  const eq = state.equipment;
  if (!eq?.drone) return null;
  if (!eq.phone) return 'phone';
  if (noFly(state.day)) return 'fete';
  if ((state.weather[state.day - 1]?.bulletin?.wind ?? 0) >= DRONE.windy) return 'wind';
  return null;
}
/** Livraisons au plus dans la journée : DRONE.limit sans batterie d'appoint, sinon null (pas de limite). */
export const droneLimit = (eq) => (eq.stand >= DRONE.batteryStand ? null : DRONE.limit);
/** Minutes entre deux commandes acceptées : aller-retour, plus la recharge sur la base sans batterie d'appoint. */
export const droneTrip = (eq) => DRONE.trip + (eq.stand >= DRONE.batteryStand ? 0 : DRONE.recharge);

/**
 * Commandes du jour : visites sans passage au stand, une à la fois, espacées d'un aller-retour ;
 * refusées pendant une fermeture du stand (opts.closed de simulateDay : arrivée de Camille, tour en skate, stand fermé).
 */
export function droneVisits(state, opts, rng) {
  if (!state.equipment?.drone || droneGrounded(state)) return [];
  const limit = droneLimit(state.equipment) ?? Infinity, slots = state.weather[state.day - 1].slots, trip = droneTrip(state.equipment);
  const closed = opts?.closed ?? [], shut = (t) => closed.some((c) => t >= c.from && t < c.to);
  const out = [];
  let free = DRONE.from;
  for (let t = DRONE.from; t < DRONE.until; t++) {
    const lam = DRONE.perHour[demandClass(slots[Math.floor(t / 240)])] * beachAt(t) / 60;
    const hit = rng() < lam, two = rng() < DRONE.two; // deux tirages par minute : la suite ne dépend pas des refus
    if (!hit || t < free || out.length >= limit || shut(t)) continue;
    out.push({ t, qty: two ? 2 : 1, who: 'drone', pay: 'phone', extra: DRONE.fee, remote: true });
    free = t + trip;
  }
  return out;
}

/** Équipement de demain : celui du jour plus les achats en attente (drone, téléphone, tables), livrés au matin. */
export function equipmentTomorrow(state) {
  const eq = { ...state.equipment }, pending = state.pending ?? [];
  if (pending.includes('drone')) eq.drone = true;
  if (pending.includes('phone')) eq.phone = true;
  for (const it of pending) if (/^stand\d$/.test(it)) eq.stand = Math.max(eq.stand, Number(it.slice(5)));
  return eq;
}

/**
 * Verres que le drone devrait livrer dans une journée aux tranches `slots`, avec l'équipement `eq` et le bulletin du jour
 * (conseil de commande, profils automatiques) : 0 sans drone, sans paiement par téléphone ou par vent fort ;
 * commandes acceptées au rythme λ / (1 + λ × aller-retour), 10 livraisons au plus sans batterie, 1,25 verre par livraison.
 */
export function expectedDroneGlasses(eq, slots, bulletin) {
  if (!eq?.drone || !eq.phone || (bulletin?.wind ?? 0) >= DRONE.windy) return 0;
  let n = 0;
  for (let t = DRONE.from; t < DRONE.until; t++) {
    const lam = DRONE.perHour[demandClass(slots[Math.min(slots.length - 1, Math.floor(t / 240))])] * beachAt(t) / 60;
    n += lam / (1 + lam * droneTrip(eq));
  }
  const limit = droneLimit(eq);
  return (limit === null ? n : Math.min(n, limit)) * (1 + DRONE.two);
}

/**
 * Vols du jour d'après la chronologie : [{b, start, back, end, qty, i}] ; un vol ne part pas avant le retour du précédent.
 * until : aucun vol qui se poserait après (fermeture du stand, base rangée : delivery-drone.js), ni les suivants.
 */
export function droneFlights(timeline, until = Infinity) {
  const out = [];
  let prevEnd = -Infinity;
  for (const e of timeline) {
    if (e.type !== 'buy' || e.who !== 'drone') continue;
    const b = Math.max(e.t, prevEnd + LEAD);
    if (b + END > until) break;
    out.push({ b, start: b - LEAD, takeoff: b, deliver: b + OUT - PHASES.deliver, back: b + OUT, end: b + END, qty: e.qty, i: out.length });
    prevEnd = b + END;
  }
  return out;
}

/**
 * État du drone à la minute (tableau de bord) : null sans drone, sinon {phase:'sol'|'vol'|'retour', why:'phone'|'wind'|null,
 * battery:'ok'|'vide', done (livraisons faites), limit, flight (vol en cours ou null)}.
 */
export function droneStatus(state, timeline, minute) {
  if (!state.equipment?.drone) return null;
  const why = droneGrounded(state), limit = droneLimit(state.equipment), flights = droneFlights(timeline);
  const flight = flights.find((f) => minute >= f.takeoff && minute < f.end) ?? null;
  const done = flights.filter((f) => f.deliver + PHASES.deliver <= minute).length;
  const landed = flights.filter((f) => f.end <= minute).length;
  return { phase: !flight ? 'sol' : minute < flight.back ? 'vol' : 'retour', why, done, limit, flight,
    battery: limit !== null && landed >= limit ? 'vide' : 'ok' };
}

/** Rapport du soir : report.drone, électricité dans les coûts, point mort recalculé, argent du soir. */
export function droneReport(state, opts, out) {
  const r = out.report, buys = out.timeline.filter((e) => e.type === 'buy' && e.who === 'drone');
  const glasses = buys.reduce((s, e) => s + e.qty, 0);
  const revenue = round2(buys.reduce((s, e) => s + e.qty * e.price, 0));
  const fees = round2(revenue * 0.02);
  const goods = r.glassesSold > 0 ? round2(r.costs.goods * glasses / r.glassesSold) : 0;
  const electricity = DRONE.electricity;
  const costs = { ...r.costs, drone: electricity, total: round2(r.costs.total + electricity) };
  const shown = (opts.priceSchedule ?? []).at(-1)?.price ?? state.price;
  const unit = isSpecial(state, state.day) ? specialPrice(shown) : shown;
  const drone = { deliveries: buys.length, glasses, revenue, supplement: glasses * DRONE.fee, fees, goods, electricity,
    net: round2(revenue - fees - goods - electricity), grounded: droneGrounded(state), limit: droneLimit(state.equipment) };
  return { ...out, money: round2(out.money - electricity),
    report: { ...r, costs, breakEvenGlasses: Math.ceil(costs.total / unit - 1e-9), drone } };
}

registerDayEffect({
  id: 'drone',
  active: (state) => !!state.equipment?.drone,
  visits: (state, opts, rng) => droneVisits(state, opts, rng),
  after: droneReport,
});
