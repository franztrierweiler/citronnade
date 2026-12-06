// Demande potentielle, prix de référence et décision d'achat.
import { gauss } from './rng.js';
import { calendarFactor, seasonFactor } from './calendar.js';
import { demandClass } from './weather.js';
import { equipmentBonus, refBonus, adMultiplier } from './catalog.js';
import { eventFactor, eventMinClass } from './events.js';

export const CLASS_FACTOR = [0, 1, 2, 3];
// Affluence selon l'heure (9 h à 21 h, moyenne 1) : peu de monde le matin, de plus en plus vers midi, digue chargée
// l'après-midi, et la plus grosse affluence vers 17 h, quand tout le monde quitte la plage.
export const HOUR_CROWD = [0.3, 0.45, 0.65, 0.85, 1.05, 1.2, 1.35, 1.45, 1.65, 1.2, 1.0, 0.85];
/** Facteur d'affluence à la minute t (0 = 9 h), interpolé entre les milieux d'heure ; après 21 h (14 juillet), celui de 20 h. */
export function crowdAt(t) {
  const h = Math.min(HOUR_CROWD.length - 1, Math.max(0, t / 60 - 0.5));
  const i = Math.floor(h), f = h - i, j = Math.min(HOUR_CROWD.length - 1, i + 1);
  return HOUR_CROWD[i] * (1 - f) + HOUR_CROWD[j] * f;
}
export const BASE_POTENTIAL_PER_HOUR = 2.25; // Calée en V2 (tools/simulate-summer.js) : 2,35 avant la banderole à +40 % et la réputation pondérée ; 6,8 en V1

// Clients potentiels par heure, sans aléa.
export function potentialPerHour(slot, day, slotIndex, state) {
  const eq = state.equipment;
  const awning = eq.stand >= 2 && slot.temp > 26 ? 0.10 : 0;
  return BASE_POTENTIAL_PER_HOUR * CLASS_FACTOR[Math.max(demandClass(slot), eventMinClass(state.seed, day))] // Tour : foule même par temps frais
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
