// Horloge de jeu : 5 minutes réelles pour 720 minutes de jeu (9 h – 21 h), pas de temps plafonné.
import { sunsetHour } from './render/scene.js';

export const DAY_MS = 300000;   // durée réelle d'une journée de vente
export const DAY_MINUTES = 720;
export const DT_MAX = 100;      // ms : un onglet repris ne fait pas bondir le temps
/** Minutes de jeu (0 = 9 h) : liste du soir, bulletin et soirée, rappel de commande, fin des commandes, fermeture. */
export const TIMES = { checklist: 450, evening: 480, reminder: 525, orderClose: 540, close: 720 };

/** Minute suivante après dt ms réelles, à la vitesse donnée (1, ou 4 en avance rapide). */
export function advance(minute, dt, speed) {
  const ms = Math.min(DT_MAX, Math.max(0, dt) || 0);
  return minute + ms / DAY_MS * DAY_MINUTES * speed;
}

/**
 * Vitesse de l'horloge : 6 la nuit (ou le ralenti slowNight d'un module, le 14 juillet) ; avance rapide ×4, sauf pendant un
 * mini-jeu et pendant un vol d'événement (le drone filme l'événement à vitesse normale, ×4 reprend après).
 */
export function clockSpeed({ night = false, slowNight = null, fast = false, mini = false, eventFlight = false } = {}) {
  const x4 = fast && !eventFlight ? 4 : 1;
  if (night) return slowNight ? slowNight * x4 : 6;
  return (mini ? 1 : x4) * (slowNight ?? 1);
}

/**
 * Un pas d'horloge : clock = {minute, target, speed, paused} ; sans minute visée (target null) ou en pause, rien ne bouge.
 * Renvoie une copie avec reached = minute visée atteinte (jamais dépassée).
 */
export function step(clock, dt) {
  const moving = clock.target !== null && !clock.paused;
  const minute = moving ? Math.min(clock.target, advance(clock.minute, dt, clock.speed)) : clock.minute;
  return { ...clock, minute, reached: clock.target !== null && minute >= clock.target };
}

/**
 * Fin de la soirée affichée : nuit tombée (coucher + 45 min), au plus 23 h, et au moins 40 minutes après la fermeture
 * (n° 100 : stand rangé dans la remorque, Camille parti avec, skate.js departOf) : 21 h 40 d'ordinaire, 23 h 40 le
 * 14 juillet (close = 840, vente jusqu'à 23 h).
 */
export const FOLD_AFTER = 40;
export function nightEnd(day, close = TIMES.close) {
  const dark = Math.round((sunsetHour(day) - 9) * 60) + 45;
  return Math.max(close + FOLD_AFTER, Math.min(840, dark));
}
