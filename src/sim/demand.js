// Demande potentielle, prix de référence et décision d'achat.
import { gauss } from './rng.js';
import { calendarFactor, seasonFactor } from './calendar.js';
import { demandClass } from './weather.js';
import { equipmentBonus, refBonus, adMultiplier } from './catalog.js';
import { eventFactor } from './events.js';

export const CLASS_FACTOR = [0, 1, 2, 3];
export const BASE_POTENTIAL_PER_HOUR = 6.8; // Calée en Task 12 (tools/simulate-summer.js)

// Clients potentiels par heure, sans aléa.
export function potentialPerHour(slot, day, slotIndex, state) {
  const eq = state.equipment;
  const awning = eq.stand >= 2 && slot.temp > 26 ? 0.10 : 0;
  return BASE_POTENTIAL_PER_HOUR * CLASS_FACTOR[demandClass(slot)]
    * calendarFactor(day) * seasonFactor(day)
    * (1 + equipmentBonus(eq) + awning)
    * adMultiplier(state.ads ?? [], day, slotIndex)
    * (0.8 + 0.4 * state.reputation / 100)
    * eventFactor(state.seed, day, slotIndex);
}

export function heatBonus(t) {
  if (t <= 26) return 0;
  if (t <= 29) return 0.40;
  if (t <= 32) return 0.70;
  return 1.00;
}

export function referencePrice(slot, state) {
  return 1.50 + heatBonus(slot.temp) + refBonus(state.equipment, state.stock?.luxe ?? 0)
    + (state.reputation - 50) / 50 * 0.30;
}

// Tirage d'un client : étranger, prix maximal, quantité (dans cet ordre).
export function drawClient(rng, ref, month) {
  const pForeign = month === 7 ? 0.15 : month === 8 ? 0.25 : 0;
  const foreign = rng() < pForeign;
  const maxPrice = ref * Math.exp(0.25 * gauss(rng)) * (foreign ? 1.2 : 1);
  const qty = foreign && rng() < 0.2 ? 2 : 1;
  return { maxPrice, foreign, qty };
}

export function buys(client, price, iced) {
  return price <= client.maxPrice * (iced ? 1 : 0.7) + 1e-9;
}
