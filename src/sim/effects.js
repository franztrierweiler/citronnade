// Effets des modules sur la vente (V3), appelés par simulateDay : fonctions pures, générateur propre à chaque effet.
// registerDayEffect({id, active(state, opts), visits?(state, opts, rng), after?(state, opts, result, rng)}) :
// - active : l'effet joue ce jour-là (drone acheté, vent faible…) ; sans effet actif, la journée est identique au caractère près ;
// - visits -> [{t, qty, who}] : clients en plus (servis comme les visites, payés en espèces, ils consomment le stock) ;
// - after -> result : résultat final {stock, money, reputation, report, timeline} transformé (report.<id>, coûts…).
// Un effet s'ajoute par une ligne d'import dans src/sim/modules.js ; il n'importe pas day.js.
import { createRng } from './rng.js';

const effects = new Map();
let sorted = null;

export function registerDayEffect(fx) {
  if (!fx || typeof fx.id !== 'string' || !fx.id || typeof fx.active !== 'function') throw new Error('registerDayEffect : id ou active manquant');
  effects.set(fx.id, fx); sorted = null;
  return fx;
}
/** Retire un effet (tests). */
export function unregisterDayEffect(id) { effects.delete(id); sorted = null; }

const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; };
/** Effets actifs pour la journée, par id, chacun avec son générateur : [{fx, rng}]. */
export function activeEffects(state, opts) {
  if (!effects.size) return [];
  if (!sorted) sorted = [...effects.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  return sorted.filter((fx) => fx.active(state, opts))
    .map((fx) => ({fx, rng:createRng((Math.imul(state.seed | 0, 0x9e3779b1) ^ Math.imul(state.day | 0, 0x85ebca77) ^ hash(fx.id)) >>> 0)}));
}
