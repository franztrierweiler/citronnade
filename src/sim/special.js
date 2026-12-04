// Jour spécial : citronnades bradées à −30 %, décidé la veille ; bonus de passants une fois par semaine.
import { dateOfDay } from './calendar.js';

export const SPECIAL_RATE = 0.7; // prix payé = prix affiché × 0,7
export const SPECIAL_BONUS = 1.40; // passants en plus, grâce à la banderole (calé en V2 : promotion sincère un peu gagnante)
export const SPECIAL_REPUTATION = 2; // réputation en plus le soir
const TEMP_GAP = 3; // écart de température d'un jour comparable (tranche 1)

const round2 = (x) => Math.round(x * 100) / 100;

/** Lundi de la semaine du jour (semaine du lundi au dimanche). */
const mondayOf = (day) => day - (dateOfDay(day).weekday + 6) % 7;

export const isSpecial = (state, day) => (state.specialDays ?? []).includes(day);

/** Prix payé un jour spécial, au centime. */
export const specialPrice = (price) => round2(price * SPECIAL_RATE);

/** Bonus de passants du Jour spécial `day` : aucun autre Jour spécial avant lui dans sa semaine. */
export function hasBonus(state, day) {
  return isSpecial(state, day) && !(state.specialDays ?? []).some((d) => d < day && d >= mondayOf(day));
}

/** Jour spécial pour demain : toujours autorisé ; bonus si la semaine de demain n'en a pas déjà un. */
export function canPlanSpecial(state) {
  const day = state.day + 1;
  const monday = mondayOf(day);
  return { ok: true, bonus: !(state.specialDays ?? []).some((d) => d !== day && d >= monday && d < monday + 7) };
}

/** Choisit (on) ou retire le Jour spécial de demain. */
export function planSpecial(state, on) {
  const day = state.day + 1;
  const others = (state.specialDays ?? []).filter((d) => d !== day);
  return { ...state, specialDays: on ? [...others, day].sort((a, b) => a - b) : others };
}

// bénéfice du jour comme au bilan : recette et pourboires, moins les coûts
const profit = (r) => round2(r.revenue + (r.tips ?? 0) - r.costs.total);

/**
 * Bénéfice du Jour spécial `day` comparé à celui du jour non spécial le plus proche, de même classe de demande
 * et de température à ±3 °C (tranche 1) ; à distance égale, le jour d'avant. null si rien à comparer.
 */
export function specialComparison(history, day) {
  const today = history.find((r) => r.day === day);
  if (!today?.special || !today.middle) return null;
  let best = null;
  for (const r of history) {
    if (r.special || !r.middle || r.middle.demandClass !== today.middle.demandClass) continue;
    if (Math.abs(r.middle.temp - today.middle.temp) > TEMP_GAP) continue;
    const dist = Math.abs(r.day - day);
    if (!best || dist < Math.abs(best.day - day) || (dist === Math.abs(best.day - day) && r.day < best.day)) best = r;
  }
  if (!best) return null;
  const special = profit(today), reference = profit(best);
  return { special, reference, delta: round2(special - reference), referenceDay: best.day };
}
