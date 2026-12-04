// Enchaînement d'une journée sur l'état de la partie, sans DOM : boucle de jeu (main.js) et parcours rapide.
import { startDay, deliveryMinuteFor, ZERO_ORDER, stepPrice, endDay, checkBankruptcy } from './sim/game.js';
import { simulateDay } from './sim/day.js';
import { liveDay } from './ui/hud.js';

/**
 * Matin : achats livrés, journée simulée d'avance avec la commande de la veille, puis commande remise à zéro
 * (sinon une commande du soir rembourserait la commande déjà livrée).
 * Renvoie {day:{morning, deliveryMinute, schedule, result}, state} ; morning garde la commande (animations, barre de suivi).
 */
export function openDay(state) {
  const morning = startDay(state);
  const deliveryMinute = deliveryMinuteFor(morning);
  const result = simulateDay(morning, { deliveryMinute });
  return { day: { morning, deliveryMinute, schedule: [], result }, state: { ...morning, order: ZERO_ORDER } };
}

/**
 * Prix de l'ardoise changé à la minute donnée : en vigueur à la minute entière suivante (les ventes déjà
 * affichées restent) ; journée resimulée depuis le matin, identique avant ce moment par déterminisme.
 * Le nouveau prix reste dans state.price pour le lendemain.
 */
export function repriceDay(day, state, delta, minute) {
  const next = stepPrice(state, delta);
  if (next.price === state.price) return { day, state };
  const t = Math.min(720, Math.floor(minute) + 1);
  const schedule = [...day.schedule.filter((p) => p.t < t), { t, price: next.price }];
  const result = simulateDay(day.morning, { deliveryMinute: day.deliveryMinute, priceSchedule: schedule });
  return { day: { ...day, schedule, result }, state: next };
}

/** État vu par les animations : celui du matin (commande livrée), avec le prix affiché. */
export const planState = (day, state) => ({ ...day.morning, price: state.price });

/** Barre de suivi à la minute : {state, report} ; argent du soir (dépenses déjà débitées) + ventes du jour. */
export function liveView(day, state, minute) {
  const l = liveDay({ ...day.morning, price: state.price, money: state.money }, day.result.report, day.result.timeline, minute);
  return { state: { ...state, stock: l.stock, money: l.money }, report: l.report };
}

/** Soir : bilan appliqué, puis faillite éventuelle (état marqué « bankrupt »). */
export function closeDay(state, result) {
  const s = endDay(state, result);
  const b = checkBankruptcy(s);
  return { state: b.bankrupt ? { ...s, over: 'bankrupt' } : s, bankrupt: b.bankrupt, reasons: b.reasons };
}
