// Enchaînement d'une journée sur l'état de la partie, sans DOM : boucle de jeu (main.js) et parcours rapide.
import { startDay, deliveryMinuteFor, ZERO_ORDER, stepPrice, endDay, checkBankruptcy, newSummer } from './sim/game.js';
import { simulateDay } from './sim/day.js';
import { DAYS } from './sim/calendar.js';
import { liveDay, euros } from './ui/hud.js';
import { priceText, slateText, GROUP_BEFORE } from './render/anims.js';
import { isSpecial } from './sim/special.js';
import { arrivalClosure } from './render/skate.js';
import { TIMES } from './clock.js';
import { previousSnapshot, clearDays } from './save.js';
import { summerEvents, announcementsFor, eventsOn, lateMinute, deliveryByFor, closingMinute } from './sim/events.js';
import { ESTIMATES, categoryOf } from './sim/advisor.js';
import { loyalVisits, markLoyalUsed } from './sim/grey.js';
import { dayPrices, expressCost } from './sim/economy.js';
import { groupsOf, EXPRESS_CLEAR } from './sim/groups.js';

/**
 * Matin : achats livrés, journée simulée d'avance avec la commande de la veille, puis commande remise à zéro
 * (sinon une commande du soir rembourserait la commande déjà livrée). Un beau jour, les clients fidèles
 * gagnés un jour gris viennent en tranche 1 (visites), une seule fois. Stand fermé pendant l'arrivée de Camille
 * (fermeture {hold:true} : les passants arrivés attendent l'ouverture, sans perte de réputation).
 * Renvoie {day:{morning, deliveryMinute, schedule, visits, closed, result}, state} ; morning garde la commande (animations, barre de suivi).
 */
export function openDay(state) {
  const morning = startDay(state);
  const deliveryMinute = deliveryMinuteFor(morning);
  const visits = loyalVisits(morning, morning.day, morning.weather[morning.day - 1].slots);
  const closed = [arrivalClosure(morning.weather[morning.day - 1])]; // arrivée de Camille : stand ouvert vers 9 h 25
  const result = simulateDay(morning, { deliveryMinute, visits, closed });
  return { day: { morning, deliveryMinute, schedule: [], visits, closed, result },
    state: { ...markLoyalUsed(morning, visits), order: ZERO_ORDER } };
}


// Options de simulateDay d'une journée : tous les changements déjà faits (prix, visites, stand fermé, livraison express).
const dayOptions = (day) => ({ deliveryMinute: day.deliveryMinute, priceSchedule: day.schedule,
  visits: day.visits ?? [], closed: day.closed ?? [], deliveries: day.deliveries ?? [] });

/**
 * Changement en cours de journée, à la minute donnée : change = {price} (nouveau prix affiché), {visits:[{t, qty, who}]}
 * (acheteurs sûrs), {closed:[{from, to}]} (stand fermé) ou {delivery: commande} (livraison express, au stock
 * EXPRESS_DELAY minutes plus tard). En vigueur à la minute entière suivante, jamais avant ;
 * journée resimulée depuis l'état du matin avec tous les changements déjà faits (identique avant ce moment).
 * Renvoie {day, state} ; day inchangé (même objet) si rien ne change. Le prix reste dans state.price pour le lendemain.
 */
export function resimulate(day, state, minute, change) {
  const t = Math.min(closingMinute(state.seed, state.day), Math.floor(minute) + 1); // 21 h, 23 h le 14 juillet
  let next = day, s = state;
  if (change.price !== undefined) {
    if (change.price === state.price) return { day, state };
    next = { ...day, schedule: [...day.schedule.filter((p) => p.t < t), { t, price: change.price }] };
    s = { ...state, price: change.price };
  } else if (change.visits) {
    if (!change.visits.length) return { day, state };
    next = { ...day, visits: [...(day.visits ?? []), ...change.visits.map((v) => ({ ...v, t: Math.max(t, v.t) }))] };
  } else if (change.closed) {
    // une fermeture de même début remplace l'ancienne (retour plus tôt) ; le passé ne change pas
    let closed = [...(day.closed ?? [])], changed = false;
    for (const c of [].concat(change.closed)) {
      const k = closed.findIndex((x) => x.from === c.from);
      if (k >= 0) { const to = Math.max(t, c.to); if (to !== closed[k].to) { closed[k] = { ...closed[k], to }; changed = true; } }
      else { const span = { ...c, from: Math.max(t, c.from), to: c.to }; if (span.to > span.from) { closed.push(span); changed = true; } }
    }
    if (!changed) return { day, state };
    next = { ...day, closed: closed.sort((a, b) => a.from - b.from) };
  } else if (change.delivery) {
    // le camion du matin doit être reparti (trajet, arrêt et départ : 1 h 30 environ)
    const arrival = expressArrival(day, minute);
    next = { ...day, deliveries: [...(day.deliveries ?? []), { t: arrival, order: { ...change.delivery } }] };
  } else return { day, state };
  return { day: { ...next, result: simulateDay(day.morning, dayOptions(next)) }, state: s };
}

// ---------- livraison express : M. Ranvel repasse en journée, 10 € de plus ----------
export const EXPRESS_FROM = 30;    // 9 h 30
export const EXPRESS_UNTIL = TIMES.orderClose; // 18 h (exclu)
export const EXPRESS_DELAY = 60;   // minutes de jeu entre la commande et l'arrivée du camion
export const EXPRESS_AFTER_MORNING = 120; // livraison express au plus tôt 2 h après celle du matin (un seul camion sur la digue)
const DAY_END = TIMES.close;
const ORDER_KEYS = ['lemonsKg', 'sugarKg', 'iceKg', 'cups100'];

/**
 * Minute d'arrivée d'une express commandée à la minute donnée ; le camion du matin doit être reparti (1 h 30 environ),
 * et un groupe déjà en route vers le stand (src/sim/groups.js) aussi : le camion arrive EXPRESS_CLEAR minutes après sa commande.
 */
export function expressArrival(day, minute) {
  let t = Math.max(Math.floor(minute) + EXPRESS_DELAY, (day.deliveryMinute ?? 0) + EXPRESS_AFTER_MORNING);
  for (const g of groupsOf(day.result?.timeline)) if (g.t - GROUP_BEFORE <= minute + 1 && Math.abs(g.t - t) < EXPRESS_CLEAR) t = g.t + EXPRESS_CLEAR;
  return Math.min(DAY_END - 1, t);
}

/** Camion express pas encore reparti à la minute : arrivé à d.t, reparti `after` minutes plus tard. */
export const expressOnRoad = (day, minute, after) => (day.deliveries ?? []).some((d) => minute < d.t + after);

/** Message de refus de l'express pendant un mini-jeu (invitation en cours, partie, aller ou retour de Camille). */
export const EXPRESS_BUSY = 'Camille est en pleine partie : pas de livraison express maintenant.';

/**
 * Formulaire express à la minute : {open, why, prices, money, arrival} ; why = raison du refus (null si ouvert).
 * opts.busy : mini-jeu en cours, express refusée.
 */
export function expressInfo(day, state, minute, { busy = false } = {}) {
  const prices = dayPrices(state, state.day);
  const money = liveView(day, state, minute).state.money; // caisse du moment, recette du jour comprise
  let why = null;
  if ((day.deliveries ?? []).length) why = 'M. Ranvel est déjà repassé aujourd’hui : une seule livraison express par jour.';
  else if (minute < EXPRESS_FROM) why = 'La livraison express ouvre à 9 h 30.';
  else if (minute >= EXPRESS_UNTIL) why = 'Trop tard : pas de livraison express après 18 h.';
  else if (minute < day.deliveryMinute) why = 'M. Ranvel n’est pas encore passé ce matin.';
  else if (busy) why = EXPRESS_BUSY;
  return { open: why === null, why, prices, money, arrival: expressArrival(day, minute) };
}

/**
 * Livraison express commandée à la minute : refus {ok:false, why} (heure, déjà commandée, quantité vide, argent),
 * sinon argent débité tout de suite et journée resimulée avec la livraison : {ok:true, day, state, cost, t}.
 */
export function orderExpress(day, state, minute, order, opts = {}) {
  const info = expressInfo(day, state, minute, opts);
  if (!info.open) return { ok: false, why: info.why };
  const valid = ORDER_KEYS.every((k) => Number.isInteger(order[k]) && order[k] >= 0);
  if (!valid || ORDER_KEYS.every((k) => order[k] === 0)) return { ok: false, why: 'Choisis d’abord ce qu’il te faut.' };
  const cost = expressCost(order, info.prices);
  if (cost > info.money + 1e-9) return { ok: false, why: `Pas assez d’argent : il faut ${euros(cost)} et tu as ${euros(info.money)}.` };
  const r = resimulate(day, state, minute, { delivery: order });
  const t = r.day.deliveries[r.day.deliveries.length - 1].t;
  return { ok: true, day: r.day, state: { ...r.state, money: Math.round((r.state.money - cost) * 100) / 100 }, cost, t };
}

/**
 * Prix de l'ardoise changé à la minute donnée : en vigueur à la minute entière suivante (les ventes déjà
 * affichées restent) ; journée resimulée depuis le matin (resimulate).
 */
export function repriceDay(day, state, delta, minute) {
  return resimulate(day, state, minute, { price: stepPrice(state, delta).price });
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
  if (r.day !== day) zoomer.request(slateNow(r.state)); // Jour spécial : prix barré et prix bradé
  return r;
}

/** Texte actuel de l'ardoise : prix, ou prix barré et prix bradé un Jour spécial. */
export const slateNow = (state) => slateText(state.price, isSpecial(state, state.day) ? 'special' : null);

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
  const l = liveDay({ ...day.morning, price: state.price, money: state.money }, day.result.report, day.result.timeline, minute, day.closed);
  return { state: { ...state, stock: l.stock, money: l.money }, report: l.report };
}

/** Soir : bilan appliqué, puis faillite éventuelle (état marqué « bankrupt »). */
export function closeDay(state, result) {
  const s = endDay(state, result);
  const b = checkBankruptcy(s);
  return { state: b.bankrupt ? { ...s, over: 'bankrupt' } : s, bankrupt: b.bankrupt, reasons: b.reasons };
}

/**
 * Annonces du soir de `day` pour demain (CDC § 9) : messages du téléphone (radio, journal, primeur, oncle Franz)
 * et rappel d'une ligne au-dessus de la commande (« Demain : … »), vide sans annonce.
 */
export function eveningNews(seed, day) {
  const messages = announcementsFor(seed, day);
  if (!messages.length) return { messages: [], line: '' };
  const next = day + 1;
  const labels = summerEvents(seed).filter((e) => e.announce && e.day === next).map((e) => e.label);
  if (lateMinute(seed, next) > 0 && deliveryByFor({ seed, day: next }) === 'ranvel') labels.push('livraison en retard');
  return { messages, line: labels.length ? `Demain : ${labels.join(' · ')}` : '' };
}

const OPEN = 9 * 60; // nextSuggestion compte les minutes depuis minuit ; la journée, depuis 9 h
/** Contexte de nextSuggestion (src/sim/suggest.js) à la minute de jeu (0 = 9 h) : vue du moment et d'il y a une heure, prévision du bulletin. */
export function suggestionContext(day, state, minute, lastMinute) {
  const slot = Math.min(2, Math.floor(minute / 240));
  const w = state.weather[state.day - 1];
  const cat = w.bulletin ? categoryOf(w.bulletin) : 'doux';
  return {
    minute: OPEN + minute, lastMinute: lastMinute == null ? null : OPEN + lastMinute, day: state.day, state,
    view: liveView(day, state, minute), hourAgo: minute >= 60 ? liveView(day, state, minute - 60) : null,
    forecastTemp: ESTIMATES[cat][slot].temp, temp: w.slots[slot].temp, events: eventsOn(state.seed, state.day),
  };
}

/** Touchers + ou − de l'ardoise (10 centimes chacun) pour un changement de prix suggéré. */
export const suggestionSteps = (delta) => Array(Math.round(Math.abs(delta) * 10)).fill(Math.sign(delta));
