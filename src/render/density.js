// Densité des animations (V3) : nombre de sprites des animations dans le champ plafonné à chaque image, par priorité
// (événements, puis visiteurs du stand, puis ambiance), et réduction sur un appareil lent (stats.slow de scene.js) :
// moins de passants, moins d'ambiance, moins de particules. Pur : testable sous Node.

/** Priorités : 0 événement, 1 visiteur du stand (ou animation du cœur), 2 ambiance. */
export const PRIO = {event:0, visitor:1, ambient:2};
// modules du registre dont les items sont des événements (les autres : ambiance, sauf leurs visiteurs du stand)
const EVENT_MODULES = new Set(['bastille', 'navy', 'events-beach', 'events-town', 'incidents', 'delivery-drone']);
// animations du cœur (anims.js) qui ne sont que de l'ambiance : joggeur, enfant, chien, goélands, averse, chaleur, coucher de soleil
const AMBIENT_N = new Set([21, 36, 39, 42, 48, 73, 76, 80]);

/** Priorité d'un item du plan de la journée. */
export function itemPriority(it) {
  if (it.steps) return PRIO.visitor;
  if (it.module) return EVENT_MODULES.has(it.module) ? PRIO.event : PRIO.ambient;
  return AMBIENT_N.has(it.n) ? PRIO.ambient : PRIO.visitor;
}

/** Plafonds par image : sprites des animations dans le champ (total), dont ambiance ; fraction des promeneurs de la scène
 *  et des particules (étincelles, gouttes, poussière) ; appareil lent : tout réduit. */
export const DENSITY = {
  normal:{total:60, ambient:28, walkers:1, particles:1},
  slow:{total:36, ambient:12, walkers:1 / 3, particles:0.4},
};
export const budgetOf = (slow) => (slow ? DENSITY.slow : DENSITY.normal);

/** Choix de l'image : entries [{key, prio, inField (sprites dans le champ), t, ord?}] (key : n'importe quelle valeur, l'item) ; state (Map, gardée d'une image à l'autre) :
 *  'shown' ou 'hidden' par key dans le champ. Événements et visiteurs sont toujours dessinés ; l'ambiance prend la place
 *  qui reste (au plus b.ambient sprites, total b.total) : celles déjà montrées d'abord (rien ne disparaît sans raison),
 *  puis les nouvelles, puis celles déjà écartées (une animation écartée ne revient que si la place se libère), chaque
 *  groupe par début (t, puis ord). Hors du champ, une animation n'est pas dessinée (sprites écartés) et son état est oublié.
 *  Renvoie l'ensemble des keys à ne pas dessiner. */
export function capFrame(entries, b, state) {
  let used = 0;
  const amb = [], present = new Set();
  for (const e of entries) {
    present.add(e.key);
    if (e.prio < PRIO.ambient) used += e.inField;
    else if (e.inField > 0) amb.push(e);
    else state.delete(e.key);
  }
  for (const k of state.keys()) if (!present.has(k)) state.delete(k);
  let room = Math.min(b.ambient, Math.max(0, b.total - used));
  const was = (e) => { const v = state.get(e.key); return v === 'shown' ? 0 : v === 'hidden' ? 2 : 1; };
  amb.sort((x, y) => was(x) - was(y) || x.t - y.t || (x.ord ?? 0) - (y.ord ?? 0));
  const drop = new Set();
  for (const e of amb) {
    if (e.inField <= room) { room -= e.inField; state.set(e.key, 'shown'); }
    else { state.set(e.key, 'hidden'); drop.add(e.key); }
  }
  return drop;
}

/** Nombre d'éléments gardés (particules, gouttes) sur n selon la fraction du budget ; au moins 1 si n > 0. */
export const thin = (n, fraction) => (n > 0 ? Math.max(1, Math.round(n * fraction)) : 0);
