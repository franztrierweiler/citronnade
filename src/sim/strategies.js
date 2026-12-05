// Profils de joueurs automatiques (outil d'équilibrage, parcours rapide) : purs, déterministes pour une graine.
import {
  initialState, startDay, deliveryMinuteFor, ZERO_ORDER, placeOrder, buy, buyAd, stepPrice, endDay, checkBankruptcy,
} from './game.js';
import { simulateDay, FEE_RATE } from './day.js';
import { adviseOrder, categoryOf, ESTIMATES, phi } from './advisor.js';
import { expectedDroneGlasses, equipmentTomorrow } from './drone.js';
import { potentialPerHour, referencePrice } from './demand.js';
import { supplierPrices } from './economy.js';
import { arrivalClosure } from '../render/skate.js';
import { glassesPerKg, icePerGlass, glassesPossible, addDelivery } from './stock.js';
import { STANDS, PRESSES, ITEMS, ADS } from './catalog.js';
import { createRng, gauss } from './rng.js';
import { DAYS, dateOfDay } from './calendar.js';
import { canPlanSpecial, planSpecial, specialPrice, SPECIAL_BONUS } from './special.js';

// Achats de l'appliqué (et de l'expert, sans le drone)
export const EXPERT_PURCHASES = ['phone', 'stand1', 'luxe', 'manivelle', 'stand2', 'tpe', 'caisse',
  'stand3', 'colonne', 'stand4', 'stand5', 'electrique'];
// L'expert achète en plus le drone de livraison après la table de luxe (batterie d'appoint, CDC § 14 ; calage B1).
export const EXPERT_DRONE_AFTER = 'stand3';
export const EXPERT_LIST = EXPERT_PURCHASES.flatMap((it) => (it === EXPERT_DRONE_AFTER ? [it, 'drone'] : [it]));
// Dernier jour où l'expert achète encore le drone : avec la batterie (environ 48 € nets par jour), il lui faut une
// trentaine de jours pour le rembourser ; plus tard, il garde l'argent pour le triporteur (calage B1).
export const EXPERT_DRONE_UNTIL = 32;
const ALL_ITEMS = ['phone', 'stand1', 'stand2', 'stand3', 'stand4', 'stand5', 'manivelle', 'colonne', 'electrique',
  'luxe', 'caisse', 'tpe'];
const CATEGORIES = ['chaud', 'doux', 'frais', 'pluie'];
// Bulletins types, pour une lecture erronée de l'appliqué
const BULLETINS = {
  chaud: { pressure: 'hausse', wind: 1, clouds: 'cumulus', sea: 'calme' },
  doux: { pressure: 'stable', wind: 2, clouds: 'cumulus', sea: 'peu agitée' },
  frais: { pressure: 'baisse', wind: 3, clouds: 'cirrus', sea: 'peu agitée' },
  pluie: { pressure: 'baisse', wind: 4, clouds: 'stratus', sea: 'agitée' },
};

// Catégorie du bulletin de demain (bulletin par défaut d'adviseOrder après le dernier jour).
const tomorrow = (s) => categoryOf(s.weather[s.day]?.bulletin ?? BULLETINS.doux);

// Copie de l'état où le bulletin de demain est celui de la catégorie donnée.
function withBulletin(s, cat) {
  const weather = s.weather.slice();
  weather[s.day] = { ...weather[s.day], bulletin: BULLETINS[cat] };
  return { ...s, weather };
}

// Déjà possédé, achats en attente compris.
const hasItem = (s, item) => {
  const { equipment: eq, stock } = startDay(s);
  if (item.startsWith('stand')) return eq.stand >= Number(item.slice(5));
  if (Object.hasOwn(PRESSES, item)) return Object.keys(PRESSES).indexOf(eq.press) >= Object.keys(PRESSES).indexOf(item);
  if (item === 'luxe') return stock.luxe >= 1;
  return eq[item];
};
const costOf = (item) => (item.startsWith('stand') ? STANDS[Number(item.slice(5))].cost
  : Object.hasOwn(PRESSES, item) ? PRESSES[item].cost : ITEMS[item].cost);

function setPrice(s, price) {
  let out = s;
  const steps = Math.round((price - s.price) * 10);
  for (let i = 0; i < Math.abs(steps); i++) out = stepPrice(out, Math.sign(steps));
  return out;
}

// Commande ; si l'argent manque, quantités divisées par deux jusqu'à passer.
function order(s, o) {
  let q = { ...o };
  for (;;) {
    const r = placeOrder(s, q);
    if (r.ok) return r.state;
    if (Object.values(q).every((v) => v === 0)) return s;
    q = Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Math.floor(v / 2)]));
  }
}

// Achats dans l'ordre de la liste, en gardant une réserve ; s'arrête au premier achat trop cher.
function buyInOrder(s, list, reserve) {
  let out = s;
  for (const item of list) {
    if (hasItem(out, item)) continue;
    if (out.money - costOf(item) < reserve) break;
    const r = buy(out, item);
    if (!r.ok) break;
    out = r.state;
  }
  return out;
}

// Coût d'un verre demain (citrons, sucre, gobelet, glace).
function unitCost(s, cat) {
  const p = supplierPrices(s.seed, s.day + 1, cat === 'chaud');
  return p.lemonsKg / glassesPerKg(s.equipment.press) + 0.01 * p.sugarKg
    + (s.stock.luxe >= 1 ? 0 : p.cups100 / 100) + icePerGlass(s.equipment.stand === 5) * p.iceKg;
}

const PRESS_SHARE = 0.85; // part de la presse utile sur une tranche (affluence inégale selon l'heure)
const pBuy = (price, ref) => 1 - phi(Math.log(price / ref) / 0.25);

// Prix affiché qui maximise la marge attendue de demain, presse comprise (pas de file d'attente qu'elle ne suit pas),
// arrondi à 0,10 € ; un Jour spécial, la marge porte sur le prix bradé et les passants de la banderole comptent,
// sauf promotion sincère (sincere) : prix d'un jour normal, bradé de 30 % le lendemain.
function bestPrice(s, cat, sincere = false) {
  const special = !sincere && s.specialDays.includes(s.day + 1);
  const c = unitCost(s, cat);
  const cap = PRESS_SHARE * PRESSES[s.equipment.press].perHour * 4;
  const slots = ESTIMATES[cat].map((slot, k) => ({
    ref: referencePrice(slot, s),
    n: 4 * potentialPerHour(slot, s.day + 1, k, s) * (special ? SPECIAL_BONUS : 1),
  }));
  let best = 1.5, gain = -Infinity;
  for (let cents = 50; cents <= 600; cents += 10) {
    const paid = special ? specialPrice(cents / 100) : cents / 100;
    let g = 0;
    for (const { ref, n } of slots) g += (paid - c) * Math.min(cap, n * pBuy(paid, ref));
    if (g > gain + 1e-9) { gain = g; best = cents / 100; }
  }
  return best;
}

// Ventes attendues demain selon le bulletin, plafonnées par la presse et le stock.
function expectedSales(s, cat, ads) {
  const view = { ...s, ads };
  const press = PRESSES[s.equipment.press].perHour * 4;
  let e = 0;
  ESTIMATES[cat].forEach((slot, k) => {
    e += Math.min(press, 4 * potentialPerHour(slot, s.day + 1, k, view) * pBuy(s.price, referencePrice(slot, s)));
  });
  return Math.min(e, glassesPossible(addDelivery(s.stock, s.order, s.day + 1), s.equipment.press));
}

// Publicité de l'expert : la plus rentable tant que le gain attendu dépasse le coût.
function expertAds(s, cat, reserve) {
  let out = s;
  const margin = s.price - unitCost(s, cat);
  for (;;) {
    const base = expectedSales(out, cat, out.ads);
    let pick = null, net = 0;
    for (const [type, def] of Object.entries(ADS)) {
      if (out.money - def.cost < reserve) continue;
      const rank = out.ads.filter((a) => a.type === type && a.day === out.day + 1).length;
      const extra = expectedSales(out, cat, [...out.ads, { type, day: out.day + 1, eff: 0.7 ** rank }]) - base;
      const days = def.boost.reduce((a, b) => a + b, 0) / def.boost[0]; // affiches : plusieurs jours
      const n = margin * extra * days - def.cost;
      if (n > net) { net = n; pick = type; }
    }
    if (!pick) return out;
    out = buyAd(out, pick).state;
  }
}

// Jour spécial de l'expert : un par semaine, le premier jour annoncé chaud, sinon le dimanche (ou le dernier jour).
function expertSpecial(s, cat) {
  if (!canPlanSpecial(s).bonus) return s;
  const last = dateOfDay(s.day + 1).weekday === 0 || s.day + 1 === DAYS;
  return cat === 'chaud' || last ? planSpecial(s, true) : s;
}

// Ventes prévues par l'expert (publicité, Jour spécial et prix bradé compris), plafonnées par la presse.
function expertDemand(s, cat) {
  const special = s.specialDays.includes(s.day + 1);
  const paid = special ? specialPrice(s.price) : s.price;
  const press = PRESSES[s.equipment.press].perHour * 4;
  let e = 0;
  ESTIMATES[cat].forEach((slot, k) => {
    const n = 4 * potentialPerHour(slot, s.day + 1, k, s) * (special ? SPECIAL_BONUS : 1);
    e += Math.min(press, n * pBuy(paid, referencePrice(slot, s)));
  });
  return e;
}

// Commande de l'expert : marge de 30 % (glace : 50 %, même sous la pluie), jamais moins que la moitié d'un jour doux (bulletin trompeur).
function expertOrder(s, cat) {
  const drone = expectedDroneGlasses(equipmentTomorrow(s), ESTIMATES[cat], s.weather[s.day]?.bulletin); // livraisons du drone
  const e = 1.4 * (Math.max(expertDemand(s, cat), expertDemand(s, 'doux')) + drone);
  const press = s.equipment.press;
  const usable = s.stock.lemons.filter((l) => l.day >= s.day - 1).reduce((sum, l) => sum + l.kg, 0);
  return {
    lemonsKg: Math.max(0, Math.ceil(e / glassesPerKg(press) - usable)),
    sugarKg: Math.max(0, Math.ceil(e * 0.01 - s.stock.sugarKg)),
    iceKg: Math.ceil(e * icePerGlass(s.equipment.stand === 5) * 1.5), // un verre tiède coûte de la réputation
    cups100: s.stock.luxe >= 1 ? 0 : Math.max(0, Math.ceil((e - s.stock.cups) / 100)),
  };
}

function expert(s, rng, sincere = false) {
  const cat = tomorrow(s);
  let out = expertSpecial(s, cat);
  out = setPrice(out, bestPrice(out, cat, sincere));
  out = order(out, expertOrder(out, cat));
  out = buyInOrder(out, out.day <= EXPERT_DRONE_UNTIL ? EXPERT_LIST : EXPERT_PURCHASES, 80);
  out = expertAds(out, cat, 80);
  out = setPrice(out, bestPrice(out, cat, sincere)); // prix et commande revus avec la publicité
  return order(out, expertOrder(out, cat));
}

// Expert à la promotion sincère : les Jours spéciaux, prix affiché d'un jour normal (pas relevé avant le −30 %).
const sincere = (s, rng) => expert(s, rng, true);

function applique(s, rng) {
  let cat = tomorrow(s);
  let view = s;
  if (rng() < 0.3) { // bulletin mal lu : catégorie voisine
    const i = CATEGORIES.indexOf(cat);
    const near = [CATEGORIES[i - 1], CATEGORIES[i + 1]].filter(Boolean);
    cat = near[Math.floor(rng() * near.length)];
    view = withBulletin(s, cat);
  }
  let out = setPrice(s, 1.5 + 0.2 * s.equipment.stand + (cat === 'chaud' ? 0.5 : 0));
  const advice = adviseOrder({ ...view, price: out.price }).order;
  const noisy = Object.fromEntries(Object.entries(advice).map(([k, v]) => [k, Math.max(0, Math.round(v * (1 + 0.25 * gauss(rng))))]));
  out = order(out, noisy);
  out = buyInOrder(out, EXPERT_PURCHASES, 40);
  if (dateOfDay(out.day + 1).weekday === 6 && out.money - ADS.tracts100.cost >= 40) out = buyAd(out, 'tracts100').state;
  return out;
}

function negligent(s) {
  let out = setPrice(s, 1.5);
  out = order(out, { lemonsKg: Math.ceil(60 / glassesPerKg(s.equipment.press)), sugarKg: 1, iceKg: 3, cups100: 1 });
  return buyInOrder(out, ['stand1', 'stand2'], 0);
}

function depensier(s) {
  const cat = tomorrow(s);
  let out = setPrice(s, 1.5 + 0.2 * s.equipment.stand + (cat === 'chaud' ? 0.5 : 0));
  out = order(out, adviseOrder(out).order);
  // Tout ce qui est achetable, sans réserve
  for (const item of ALL_ITEMS) {
    if (hasItem(out, item)) continue;
    const r = buy(out, item);
    if (r.ok) out = r.state;
  }
  for (const type of ['avion', 'sandwich']) {
    const r = buyAd(out, type);
    if (r.ok) return r.state;
  }
  return out;
}

const EVENING = 480; // 17 h : la soirée s'ouvre (TIMES.evening, src/clock.js)
const round2 = (x) => Math.round(x * 100) / 100;

// Recette, pourboires et frais encaissés jusqu'à la minute t.
function tillAt(timeline, t) {
  let m = 0;
  for (const e of timeline) {
    if (e.t > t) continue;
    if (e.type === 'buy') m += e.qty * e.price * (1 - FEE_RATE[e.pay]);
    else if (e.type === 'tip') m += e.qty;
  }
  return m;
}

/**
 * Décisions du soir d'un profil, vues comme dans le jeu : stock du soir et caisse de 17 h (result = simulateDay du jour).
 * Renvoie l'état à passer à endDay (qui ajoute ensuite toute la recette du jour) et l'argent au plus bas de la soirée.
 */
export function decideEvening(s, result, profile, rng) {
  const till = tillAt(result.timeline, EVENING);
  const out = PROFILES[profile]({ ...s, order: ZERO_ORDER, stock: result.stock, money: round2(s.money + till) }, rng);
  return { state: { ...out, money: round2(out.money - till) }, low: out.money };
}

/** Décisions du soir : (état après la vente, commande remise à zéro, rng) → état. */
export const PROFILES = { expert, applique, negligent, depensier, sincere };

/**
 * Joue un été complet avec un profil ; onDay(s, opts, result), facultatif, voit chaque journée avant le soir.
 * @returns {{state:import('./game.js').GameState, bankrupt:boolean, triporteurDay:number|null, minMoney:number,
 *   purchases:{day:number, item:string}[]}}
 */
export function playSummer(seed, profile, onDay = null) {
  const rng = createRng(seed * 104729 + 17);
  let s = initialState(seed);
  let triporteurDay = null, minMoney = s.money;
  const purchases = [];
  for (;;) {
    s = startDay(s);
    if (triporteurDay === null && s.equipment.stand === 5) triporteurDay = s.day;
    const opts = { deliveryMinute: deliveryMinuteFor(s), closed: [arrivalClosure(s.weather[s.day - 1])] }; // arrivée de Camille (flow.js)
    const result = simulateDay(s, opts);
    onDay?.(s, opts, result);
    s = { ...s, order: ZERO_ORDER };
    if (s.day < DAYS) {
      const before = s.pending.length;
      const e = decideEvening(s, result, profile, rng);
      s = e.state;
      minMoney = Math.min(minMoney, e.low);
      for (const item of s.pending.slice(before)) purchases.push({ day: s.day, item });
    }
    s = endDay(s, result);
    minMoney = Math.min(minMoney, s.money);
    if (s.over === 'finished') return { state: s, bankrupt: false, triporteurDay, minMoney, purchases };
    if (checkBankruptcy(s).bankrupt) return { state: { ...s, over: 'bankrupt' }, bankrupt: true, triporteurDay, minMoney, purchases };
  }
}
