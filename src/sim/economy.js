import { createRng } from './rng.js';
import { dateOfDay } from './calendar.js';
import { lemonPriceFactor } from './events.js';

// Prix moyens du primeur : kg de citrons, kg de sucre, kg de glace, paquet de 100 gobelets.
export const SUPPLY_MEAN = { lemonsKg: 3, sugarKg: 1.5, iceKg: 1, cups100: 5 };

const ITEMS = ['lemonsKg', 'sugarKg', 'iceKg', 'cups100']; // ordre tiré fixe
const round2 = (x) => Math.round(x * 100) / 100;

// Prix du jour : ±20 % (tirage dépendant de seed, jour, article), +5 % en août, +5 % si chaud ;
// citrons +30 % le surlendemain de l'annonce d'une hausse (n° 228).
export function supplierPrices(seed, day, hot) {
  const rng = createRng(seed * 1000 + day);
  const august = dateOfDay(day).month === 8 ? 1.05 : 1;
  const heat = hot ? 1.05 : 1;
  const prices = {};
  for (const item of ITEMS) {
    const noise = 1 + (rng() * 0.4 - 0.2);
    const hike = item === 'lemonsKg' ? lemonPriceFactor(seed, day) : 1;
    prices[item] = round2(SUPPLY_MEAN[item] * noise * august * heat * hike);
  }
  return prices;
}

// Coût d'une commande, arrondi au centime (cups100 = nombre de paquets de 100).
export function orderCost(order, prices) {
  let total = 0;
  for (const item of ITEMS) total += (order[item] ?? 0) * prices[item];
  return round2(total);
}
