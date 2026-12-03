// Profils de joueurs automatiques (outil d'équilibrage, parcours rapide) : purs, déterministes pour une graine.
import {
  initialState, startDay, deliveryMinuteFor, ZERO_ORDER, placeOrder, buy, buyAd, stepPrice, endDay, checkBankruptcy,
} from './game.js';
import { simulateDay } from './day.js';
import { adviseOrder, ESTIMATES, phi } from './advisor.js';
import { potentialPerHour, referencePrice } from './demand.js';
import { supplierPrices } from './economy.js';
import { glassesPerKg, icePerGlass, glassesPossible, addDelivery } from './stock.js';
import { STANDS, PRESSES, ITEMS, ADS } from './catalog.js';
import { createRng, gauss } from './rng.js';
import { DAYS, dateOfDay } from './calendar.js';

export const EXPERT_PURCHASES = ['phone', 'stand1', 'luxe', 'manivelle', 'stand2', 'tpe', 'caisse',
  'stand3', 'colonne', 'stand4', 'stand5', 'electrique'];
const ALL_ITEMS = ['phone', 'stand1', 'stand2', 'stand3', 'stand4', 'stand5', 'manivelle', 'colonne', 'electrique',
  'luxe', 'caisse', 'tpe'];
const CATEGORIES = ['chaud', 'doux', 'frais', 'pluie'];
// Bulletins types, lus par adviseOrder
const BULLETINS = {
  chaud: { pressure: 'hausse', wind: 1, clouds: 'cumulus', sea: 'calme' },
  doux: { pressure: 'stable', wind: 2, clouds: 'cumulus', sea: 'peu agitée' },
  frais: { pressure: 'baisse', wind: 3, clouds: 'cirrus', sea: 'peu agitée' },
  pluie: { pressure: 'baisse', wind: 4, clouds: 'stratus', sea: 'agitée' },
};

// Catégorie du bulletin de demain ; accepte les clés françaises (weather.js) et anglaises.
function categoryOf(b) {
  if (!b) return 'doux';
  const p = b.pressure ?? b.pression;
  const w = b.wind ?? b.vent;
  if (p === 'hausse') return 'chaud';
  if (p === 'stable') return 'doux';
  return w === 4 ? 'pluie' : 'frais';
}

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

const pBuy = (price, ref) => 1 - phi(Math.log(price / ref) / 0.25);

// Prix qui maximise la marge attendue sur la tranche de midi estimée, arrondi à 0,10 €.
function bestPrice(s, cat) {
  const slot = ESTIMATES[cat][1];
  const ref = referencePrice(slot, s);
  const c = unitCost(s, cat);
  let best = 1.5, gain = -Infinity;
  for (let cents = 50; cents <= 600; cents += 10) {
    const p = cents / 100;
    const g = (p - c) * pBuy(p, ref);
    if (g > gain + 1e-12) { gain = g; best = p; }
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

function expert(s) {
  const cat = categoryOf(s.weather[s.day]?.bulletin);
  let out = setPrice(s, bestPrice(s, cat));
  out = order(out, adviseOrder(withBulletin(out, cat)).order);
  out = buyInOrder(out, EXPERT_PURCHASES, 80);
  return expertAds(out, cat, 80);
}

function applique(s, rng) {
  let cat = categoryOf(s.weather[s.day]?.bulletin);
  if (rng() < 0.3) { // bulletin mal lu : catégorie voisine
    const i = CATEGORIES.indexOf(cat);
    const near = [CATEGORIES[i - 1], CATEGORIES[i + 1]].filter(Boolean);
    cat = near[Math.floor(rng() * near.length)];
  }
  let out = setPrice(s, 1.5 + 0.2 * s.equipment.stand + (cat === 'chaud' ? 0.5 : 0));
  const advice = adviseOrder(withBulletin(out, cat)).order;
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
  const cat = categoryOf(s.weather[s.day]?.bulletin);
  let out = setPrice(s, 1.5 + 0.2 * s.equipment.stand + (cat === 'chaud' ? 0.5 : 0));
  out = order(out, adviseOrder(withBulletin(out, cat)).order);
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

/** Décisions du soir : (état après la vente, commande remise à zéro, rng) → état. */
export const PROFILES = { expert, applique, negligent, depensier };

/**
 * Joue un été complet avec un profil.
 * @returns {{state:import('./game.js').GameState, bankrupt:boolean, triporteurDay:number|null, minMoney:number,
 *   purchases:{day:number, item:string}[]}}
 */
export function playSummer(seed, profile) {
  const decide = PROFILES[profile];
  const rng = createRng(seed * 104729 + 17);
  let s = initialState(seed);
  let triporteurDay = null, minMoney = s.money;
  const purchases = [];
  for (;;) {
    s = startDay(s);
    if (triporteurDay === null && s.equipment.stand === 5) triporteurDay = s.day;
    const result = simulateDay(s, { deliveryMinute: deliveryMinuteFor(s) });
    s = { ...s, order: ZERO_ORDER };
    if (s.day < DAYS) {
      const before = s.pending.length;
      s = decide(s, rng);
      for (const item of s.pending.slice(before)) purchases.push({ day: s.day, item });
    }
    minMoney = Math.min(minMoney, s.money);
    s = endDay(s, result);
    minMoney = Math.min(minMoney, s.money);
    if (s.over === 'finished') return { state: s, bankrupt: false, triporteurDay, minMoney, purchases };
    if (checkBankruptcy(s).bankrupt) return { state: { ...s, over: 'bankrupt' }, bankrupt: true, triporteurDay, minMoney, purchases };
  }
}
