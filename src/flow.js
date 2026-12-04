// Enchaînement d'une journée sur l'état de la partie, sans DOM : boucle de jeu (main.js) et parcours rapide.
import { startDay, deliveryMinuteFor, ZERO_ORDER, stepPrice, endDay, checkBankruptcy, newSummer } from './sim/game.js';
import { simulateDay } from './sim/day.js';
import { DAYS } from './sim/calendar.js';
import { liveDay } from './ui/hud.js';
import { priceText } from './render/anims.js';
import { TIMES } from './clock.js';
import { previousSnapshot, clearDays } from './save.js';
import { loyalVisits, markLoyalUsed } from './sim/grey.js';

/**
 * Matin : achats livrés, journée simulée d'avance avec la commande de la veille, puis commande remise à zéro
 * (sinon une commande du soir rembourserait la commande déjà livrée). Un beau jour, les clients fidèles
 * gagnés un jour gris viennent en tranche 1 (visites), une seule fois.
 * Renvoie {day:{morning, deliveryMinute, schedule, visits, closed, result}, state} ; morning garde la commande (animations, barre de suivi).
 */
export function openDay(state) {
  const morning = startDay(state);
  const deliveryMinute = deliveryMinuteFor(morning);
  const visits = loyalVisits(morning, morning.day, morning.weather[morning.day - 1].slots);
  const result = simulateDay(morning, { deliveryMinute, visits });
  return { day: { morning, deliveryMinute, schedule: [], visits, closed: [], result },
    state: { ...markLoyalUsed(morning, visits), order: ZERO_ORDER } };
}

/**
 * Changement en cours de journée à la minute donnée, journée resimulée depuis l'état du matin en cumulant
 * les changements déjà faits (identique avant ce moment, par déterminisme). change vaut :
 * - {price} : prix de l'ardoise, en vigueur à la minute entière suivante, gardé dans state.price pour le lendemain ;
 * - {visits} : visites {t, qty, who}[] ajoutées ;
 * - {closed} : fermeture {from, to} (ou liste) ; une fermeture de même début remplace l'ancienne (retour plus tôt).
 */
export function resimulate(day, state, minute, change) {
  let schedule = day.schedule ?? [], visits = day.visits ?? [], closed = day.closed ?? [], next = state;
  if (change.price !== undefined) {
    const t = Math.min(720, Math.floor(minute) + 1);
    schedule = [...schedule.filter((p) => p.t < t), { t, price: change.price }];
    next = { ...state, price: change.price };
  }
  if (change.visits) visits = [...visits, ...change.visits];
  if (change.closed) {
    const add = [].concat(change.closed);
    closed = [...closed.filter((c) => !add.some((a) => a.from === c.from)), ...add].sort((a, b) => a.from - b.from);
  }
  const result = simulateDay(day.morning, { deliveryMinute: day.deliveryMinute, priceSchedule: schedule, visits, closed });
  return { day: { ...day, schedule, visits, closed, result }, state: next };
}

/**
 * Prix de l'ardoise changé à la minute donnée : en vigueur à la minute entière suivante (les ventes déjà
 * affichées restent) ; journée resimulée depuis le matin (resimulate).
 */
export function repriceDay(day, state, delta, minute) {
  const next = stepPrice(state, delta);
  if (next.price === state.price) return { day, state };
  return resimulate(day, state, minute, { price: next.price });
}

/**
 * Plan rapproché de l'ardoise (n° 110) après un changement de prix : un seul, une fois les touchers finis
 * (delay ms sans toucher) ou à la fermeture de l'ardoise (flush). zoom(texte) lance le plan rapproché.
 */
export function slateZoomer(zoom, { delay = 1000, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let timer = null, text = null;
  const flush = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
    if (text === null) return;
    const t = text; text = null; zoom(t);
  };
  return {
    request(t) { text = t; if (timer !== null) clearTimer(timer); timer = setTimer(flush, delay); },
    flush,
    cancel() { if (timer !== null) clearTimer(timer); timer = null; text = null; },
  };
}

/** Toucher + ou − de l'ardoise : journée resimulée (repriceDay) et plan rapproché demandé si le prix a changé. */
export function priceStep(day, state, delta, minute, zoomer) {
  const r = repriceDay(day, state, delta, minute);
  if (r.day !== day) zoomer.request(priceText(r.state.price));
  return r;
}

/** Ardoise réglable : dès le jour 2, ou le jour 1 une fois fini le plan rapproché du maire (n° 256). */
export function slateOpen(state, items, minute, zooming) {
  if (state.slate) return true;
  return state.day === 1 && !zooming && items.some((it) => it.n === 256 && it.zoom && minute >= it.zoomAt);
}

/**
 * Bouton « Reprendre ces quantités » d'un conseil reçu le soir de adviceDay : null s'il s'applique,
 * sinon la raison du refus (conseil d'un autre jour, dernier jour, hors soirée, après 18 h).
 */
export function adviceRefusal(state, adviceDay, minute) {
  if (state.day >= DAYS) return 'Plus de commande : c’est le dernier jour';
  if (adviceDay !== state.day || minute < TIMES.evening) return 'Ce conseil n’est plus valable';
  if (minute >= TIMES.orderClose) return 'Trop tard : le primeur ne prend plus de commande après 18 h';
  return null;
}

/**
 * Après une faillite : choice = 'reload' (instantané quelques jours plus tôt) ou 'restart' (nouvel été,
 * instantanés effacés). Renvoie {state, notice} ; notice signale un repli faute d'instantané.
 */
export function afterBankruptcy(choice, state, storage) {
  const back = choice === 'reload' ? previousSnapshot(storage, state) : null;
  if (back) return { state: back, notice: null };
  clearDays(storage);
  return { state: newSummer(state), notice: choice === 'reload' ? 'Aucune journée sauvegardée à reprendre : nouvel été.' : null };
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
