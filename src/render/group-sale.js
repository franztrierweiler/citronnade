// Ventes des visites de groupe vues par les animations (src/sim/groups.js) : la simulation fixe la minute de la commande,
// le groupe et la quantité ; l'animation se place autour (commande dite à la minute de la vente) et ne montre que les
// verres servis. Pur : testé sous Node.
import { groupsOf, GROUPS } from '../sim/groups.js';

/** Groupes du module (son id du registre) venus aujourd'hui, d'après la chronologie : [{id, n, t, qty, served, sales, clientId}]. */
export function groupsFor(timeline, module) {
  const ids = new Set(GROUPS.filter((g) => g.module === module).map((g) => g.id));
  return groupsOf(timeline).filter((g) => ids.has(g.id));
}
/** Ids des groupes d'un module. */
export const groupIds = (module) => new Set(GROUPS.filter((g) => g.module === module).map((g) => g.id));

/** Verres servis au groupe jusqu'à la minute (comprise). */
export const servedAt = (g, minute) => (g ? g.sales.reduce((s, x) => s + (x.t <= minute ? x.qty : 0), 0) : 0);

/** Personnes du groupe (sur n) qui tiennent un verre à la minute : servis répartis dans l'ordre (le premier d'abord). */
export function cupsAt(g, minute, n) {
  const s = servedAt(g, minute);
  if (s <= 0) return 0;
  return s >= g.qty ? n : Math.max(1, Math.min(n, Math.floor(n * s / g.qty)));
}

const NUM = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
/** Nombre en lettres (0 à 12), majuscule initiale si cap. */
export const numWord = (k, cap = false) => { const w = NUM[k] ?? String(k); return cap ? w[0].toUpperCase() + w.slice(1) : w; };

/** Réplique de Camille quand la commande n'est servie qu'en partie (stock épuisé ou attente trop longue) ; null si tout est servi. */
export function shortReply(g) {
  if (!g || g.served >= g.qty) return null;
  if (g.served === 0) return 'Désolé, je n\'ai plus rien à servir !';
  return g.served === 1 ? 'Désolé, il ne m\'en reste plus qu\'un !' : `Désolé, je n'en ai plus que ${numWord(g.served)} !`;
}

/** Prix d'un verre en euros, à la française (1,50 €). */
export const priceWord = (p) => `${p.toFixed(2).replace('.', ',')} €`;

/**
 * Minute de début d'une visite de groupe : la vente (g.t) tombe au début de la réplique d'indice sale.
 * lead : minutes depuis le début de l'item jusqu'à la première réplique (marche, décalage des suivants).
 */
export const startFor = (g, lead, sale, bub) => g.t - lead - sale * bub;

/** Indice de la réplique de vente : première réplique de Camille à partir de la commande (indice order). */
export const saleStep = (steps, order = 0) => { const k = steps.findIndex((s, i) => i >= order && (s.who === 'c' || s[0] === 'c')); return k < 0 ? order : k; };

/** Répliques d'un groupe : celle de vente remplacée quand la commande n'est servie qu'en partie. */
export function stepsFor(g, steps, sale, key = 'text') {
  const short = shortReply(g);
  if (!short) return steps;
  return steps.map((s, i) => (i !== sale ? s : Array.isArray(s) ? [s[0], short] : {...s, [key]:short}));
}

/** Minute (absolue) où la personne i (sur n) reçoit son verre ; Infinity si elle n'est pas servie. */
export function cupTime(g, i, n) {
  for (const s of g?.sales ?? []) if (cupsAt(g, s.t, n) > i) return s.t;
  return Infinity;
}
