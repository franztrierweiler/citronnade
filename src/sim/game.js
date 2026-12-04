// État de la partie.
import { START_STOCK, glassesPossible, glassesPerKg, spoilLemons, breakLuxe, addDelivery } from './stock.js';
import { generateSummer } from './weather.js';
import { createRng, randInt } from './rng.js';
import { supplierPrices, orderCost, SUPPLY_MEAN } from './economy.js';
import { STANDS, PRESSES, ITEMS, ADS, canBuy } from './catalog.js';
import { DAYS } from './calendar.js';
import { deliveryMinute, reputationDelta } from './events.js';

/** @typedef {{temp:number, rain:boolean}} Slot */
/** @typedef {{pressure:'hausse'|'stable'|'baisse', wind:0|1|2|3|4, clouds:'cumulus'|'cirrus'|'stratus'|'cumulonimbus', sea:'calme'|'peu agitée'|'agitée'}} Bulletin */
/** @typedef {{slots:[Slot,Slot,Slot], bulletin:Bulletin}} DayWeather   // bulletin = prévision de CE jour, lue la veille */
/** @typedef {{lemonsKg:number, sugarKg:number, iceKg:number, cups100:number}} Order */
/** @typedef {{lemons:{kg:number, day:number}[], sugarKg:number, iceKg:number, cups:number, luxe:number}} Stock */
/** @typedef {{stand:0|1|2|3|4|5, press:'main'|'manivelle'|'colonne'|'electrique', caisse:boolean, tpe:boolean, phone:boolean, drone?:boolean}} Equipment */
/** @typedef {{type:'tracts100'|'tracts600'|'affiches'|'sandwich'|'voiture'|'avion', day:number, eff:number}} Ad */
/** @typedef {{day:number, revenue:number, glassesSold:number, clientsLost:number, lostReasons:{price:number, stock:number, wait:number},
 *   tips:number, fees:number, costs:{goods:number, ads:number, fees:number, total:number}, breakEvenGlasses:number,
 *   wasted:{glasses:number, lemonsKg:number, iceKg:number, luxe:number}, reputationEnd:number,
 *   remarks:{kind:'compliment'|'reproche', text:string}[], deliveryMinute:number, perHour:number[], away:number, special:boolean,
 *   stockEnd:{lemonsKg:number, sugarKg:number, cups:number, iceKg:number}, middle:{temp:number, demandClass:number}}} DayReport
 *   // away : passants venus stand fermé ; stockEnd : stock du soir avant la nuit ; middle : météo de la tranche 1 */
/** @typedef {{t:number, type:'arrive'|'buy'|'leave'|'press'|'waste'|'delivery'|'tip'|'ask', clientId?:number, foreign?:boolean,
 *   qty?:number, pay?:'cash'|'card'|'phone', price?:number, reason?:'price'|'stock'|'wait'|'away', who?:string}} TimelineEvent   // t = minutes depuis 9 h (0..720) ; price : prix payé ; who : visite */
/** @typedef {{version:2, seed:number, day:number, money:number, reputation:number, price:number, prepareTarget:number, slate:boolean,
 *   stock:Stock, order:Order, equipment:Equipment, pending:string[], ads:Ad[], equipmentValue:number, gifts:number,
 *   weather:DayWeather[], history:DayReport[], messages:{day:number, from:string, text:string}[], over:null|'bankrupt'|'finished',
 *   specialDays:number[], loyal:{who:'scrooble'|'familles'|'morpion', used:boolean}[], invites:{day:number, game:string, accepted:boolean}[]}} GameState */

/** @returns {GameState} */
export function initialState(seed) {
  return {
    version: 2, seed, day: 1, money: 50, reputation: 50, price: 1.5, prepareTarget: 10, slate: false,
    stock: structuredClone(START_STOCK),
    order: { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 },
    equipment: { stand: 0, press: 'main', caisse: false, tpe: false, phone: false },
    pending: [], ads: [], equipmentValue: 0, gifts: 0,
    weather: generateSummer(seed),
    history: [], messages: [], over: null,
    specialDays: [], loyal: [], invites: [],
  };
}

export const ZERO_ORDER = Object.freeze({ lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 });

const round2 = (x) => Math.round(x * 100) / 100;
const round6 = (x) => Math.round(x * 1e6) / 1e6;
const hotDay = (state, day) => state.weather[day - 1]?.bulletin?.pressure === 'hausse';
const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);

// Commande du soir pour le lendemain ; une seule par soirée, remplaçable (l'ancienne est remboursée).
export function placeOrder(state, order) {
  const valid = ['lemonsKg', 'sugarKg', 'iceKg', 'cups100'].every((k) => Number.isInteger(order[k]) && order[k] >= 0);
  if (!valid) return { state, ok: false, reason: 'quantite' };
  const prices = supplierPrices(state.seed, state.day + 1, hotDay(state, state.day + 1));
  const available = round2(state.money + orderCost(state.order, prices));
  const cost = orderCost(order, prices);
  if (cost > available) return { state, ok: false, reason: 'argent' };
  return { state: { ...state, money: round2(available - cost), order: { ...order } }, ok: true };
}

/** Prix d'un équipement du catalogue. */
export function itemCost(item) {
  if (/^stand[1-5]$/.test(item)) return STANDS[Number(item.slice(5))].cost;
  if (Object.hasOwn(PRESSES, item)) return PRESSES[item].cost;
  return ITEMS[item].cost;
}

// Achat d'équipement : payé le soir, livré au matin suivant (startDay) ; les achats en attente comptent.
export function buy(state, item) {
  const check = canBuy({ ...state, equipment: startDay(state).equipment }, item);
  if (!check.ok) return { state, ok: false, reason: check.reason };
  const cost = itemCost(item);
  return {
    state: { ...state, money: round2(state.money - cost), pending: [...state.pending, item], equipmentValue: round2(state.equipmentValue + cost) },
    ok: true,
  };
}

// Publicité pour le lendemain ; chaque exemplaire de plus du même type rend 0,7 fois moins.
export function buyAd(state, type) {
  const cost = ADS[type].cost;
  if (state.money < cost) return { state, ok: false, reason: 'argent' };
  const day = state.day + 1;
  const rank = state.ads.filter((a) => a.type === type && a.day === day).length;
  return { state: { ...state, money: round2(state.money - cost), ads: [...state.ads, { type, day, eff: 0.7 ** rank }] }, ok: true };
}

// Prix de l'ardoise, en centimes entiers : pas de 10, de 50 à 600.
export function stepPrice(state, delta) {
  const base = Number.isFinite(state.price) ? Math.round(state.price * 100) : 150;
  const step = Math.sign(delta) || 0; // NaN -> 0
  const cents = Math.min(600, Math.max(50, base + 10 * step));
  return { ...state, price: cents / 100 };
}

// Retard du camion : 5 % des jours, entre 10 h et 12 h ; jour de dépannage (n° 209) : 9 h 30 à 10 h 30, plus le retard.
export function deliveryMinuteFor(state) {
  return deliveryMinute(state.seed, state.day);
}

/**
 * Matin : installe les achats de la veille. La commande reste dans state.order pour simulateDay ;
 * la boucle de jeu la remet à ZERO_ORDER juste après la simulation du matin.
 */
export function startDay(state) {
  const equipment = { ...state.equipment };
  let stock = state.stock;
  for (const item of state.pending) {
    if (item.startsWith('stand')) equipment.stand = Number(item.slice(5));
    else if (Object.hasOwn(PRESSES, item)) equipment.press = item;
    else if (item === 'luxe') stock = { ...stock, luxe: stock.luxe + ITEMS.luxe.qty };
    else equipment[item] = true;
  }
  return { ...state, equipment, stock, pending: [] };
}

// Dons de l'été, tirés une fois par graine : jour -> {from, amount}.
function giftPlan(seed) {
  const rng = createRng(seed * 7919);
  const count = randInt(rng, 4, 6);
  const days = new Set();
  while (days.size < count) days.add(randInt(rng, 2, DAYS - 1));
  const givers = ['Mamie', 'Papi', 'Oncle Franz'];
  const plan = new Map();
  [...days].sort((a, b) => a - b).forEach((day, i) => plan.set(day, { from: givers[i % 3], amount: 5 * randInt(rng, 2, 6) }));
  return plan;
}

/**
 * Soir, après la vente : applique le résultat de simulateDay. L'argent part de state.money
 * (dépenses de la soirée déjà débitées) ; state.order (commande du lendemain) est conservée.
 */
export function endDay(state, result) {
  // bought : achats d'équipement du soir (installés le lendemain), repère de la Business Intelligence
  const report = { ...result.report, wasted: { ...result.report.wasted }, bought: [...state.pending] };
  const spoiled = spoilLemons(result.stock, state.day + 1);
  const broken = breakLuxe(spoiled.stock);
  report.wasted.lemonsKg = round6(report.wasted.lemonsKg + spoiled.lostKg);
  report.wasted.iceKg = round6(report.wasted.iceKg + broken.stock.iceKg); // glace perdue le soir
  report.wasted.luxe += broken.lost;
  // électricité du drone de livraison (report.costs.drone, src/sim/drone.js) : payée le soir
  let money = round2(state.money + report.revenue + report.tips - report.fees - (report.costs?.drone ?? 0));
  let gifts = state.gifts;
  const messages = [...state.messages];
  const gift = giftPlan(state.seed).get(state.day);
  if (gift) {
    money = round2(money + gift.amount);
    gifts += gift.amount;
    messages.push({ day: state.day, from: gift.from, text: `Voilà ${gift.amount} € pour ta cagnotte !` });
  }
  const last = state.day >= DAYS;
  // événements : visite du maire le jour même, article du reportage le lendemain
  const reputation = Math.min(100, Math.max(0, result.reputation + reputationDelta(state.seed, state.day)));
  report.reputationEnd = reputation;
  return {
    ...state,
    stock: { ...broken.stock, iceKg: 0 },
    money, gifts, messages,
    reputation,
    slate: true,
    history: [...state.history, report],
    day: last ? state.day : state.day + 1,
    over: last ? 'finished' : state.over,
  };
}

// Valeur d'achat moyenne des pertes d'une journée.
function wastedValue(r) {
  const glass = SUPPLY_MEAN.lemonsKg / 40 + 0.01 * SUPPLY_MEAN.sugarKg + SUPPLY_MEAN.cups100 / 100;
  return r.wasted.glasses * glass + r.wasted.lemonsKg * SUPPLY_MEAN.lemonsKg
    + r.wasted.iceKg * SUPPLY_MEAN.iceKg + r.wasted.luxe * ITEMS.luxe.cost / ITEMS.luxe.qty;
}

// Causes de la faillite, 3 au plus, tirées de l'historique.
function bankruptcyReasons(state) {
  const h = state.history;
  const l3 = h.slice(-3);
  const l5 = h.slice(-5);
  const reasons = [];
  if (l3.length > 0 && sum(l3, wastedValue) > sum(l3, (r) => r.revenue) / 2) {
    reasons.push('Du stock perdu : verres pas frais, citrons abîmés, glace fondue');
  }
  if (h.length >= 2 && h.slice(-2).every((r) => r.glassesSold < r.breakEvenGlasses)) {
    reasons.push("Prix trop bas : le point mort n'était pas atteint");
  }
  const arrivals = sum(l3, (r) => r.glassesSold + r.clientsLost); // estimation : verres vendus + clients perdus
  if (arrivals > 0 && sum(l3, (r) => r.lostReasons.price) > 0.4 * arrivals) {
    reasons.push('Prix trop élevé : beaucoup de clients sont repartis');
  }
  const adCost = sum(l5, (r) => r.costs.ads);
  if (adCost > 0 && adCost > 0.5 * sum(l5, (r) => r.revenue)) reasons.push('Publicité pas rentable');
  if (state.equipmentValue > sum(h, (r) => r.revenue)) reasons.push('Achats trop tôt');
  return reasons.length > 0 ? reasons.slice(0, 3) : ['La caisse est vide'];
}

/** Après endDay : state.day est le jour à venir ; state.order est la commande déjà payée. */
export function checkBankruptcy(state) {
  if (state.over === 'finished') return { bankrupt: false, reasons: [] };
  const delivered = addDelivery(state.stock, state.order, state.day);
  const luxe = state.pending.filter((i) => i === 'luxe').length * ITEMS.luxe.qty;
  const stock = { ...delivered, luxe: delivered.luxe + luxe };
  if (glassesPossible(stock, state.equipment.press) >= 1) return { bankrupt: false, reasons: [] };
  const prices = supplierPrices(state.seed, state.day, hotDay(state, state.day));
  // Seuls les éléments manquants pour un verre sont à racheter
  const lemonsKg = sum(stock.lemons, (l) => l.kg);
  const restock = orderCost({
    lemonsKg: lemonsKg * glassesPerKg(state.equipment.press) < 1 ? 1 : 0,
    sugarKg: stock.sugarKg < 0.01 ? 1 : 0,
    iceKg: 0,
    cups100: stock.cups < 1 && stock.luxe < 1 ? 1 : 0,
  }, prices);
  if (state.money >= restock) return { bankrupt: false, reasons: [] };
  return { bankrupt: true, reasons: bankruptcyReasons(state) };
}

// Bilan de l'été pour le magazine.
export function finalScore(state) {
  const revenue = round2(sum(state.history, (r) => r.revenue + (r.tips ?? 0)));
  const profit = round2(state.money + 0.5 * state.equipmentValue - 50 - state.gifts);
  const profitability = revenue > 0 ? profit / revenue : 0;
  let title = 'Le roi de la citronnade normande';
  if (profit < 2000) title = 'Jeune pousse de la digue';
  else if (profit < 3700) title = 'Commerçant prometteur';
  else if (profit < 5000) title = "Entrepreneur de l'été";
  return { revenue, profit, profitability, title };
}

// Rejouer l'été : nouvelle graine.
export function newSummer(previous) {
  return initialState(previous.seed + 1);
}
