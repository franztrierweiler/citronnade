// Densité des animations (V3) : nombre de sprites des animations dans le champ plafonné à chaque image, par priorité
// (événements, puis visiteurs du stand, puis ambiance), et réduction sur un appareil lent (stats.slow de scene.js) :
// moins de passants, moins d'ambiance, moins de particules, file plus courte, vol moins fin. Pur : testable sous Node.

/** Priorités : 0 événement, 1 visiteur du stand (ou animation du cœur), 2 ambiance. */
import { eventsOn, EVENTS } from '../sim/events.js';

export const PRIO = {event:0, visitor:1, ambient:2};
// modules du registre dont les items sont des événements (les autres : ambiance, sauf leurs visiteurs du stand)
const EVENT_MODULES = new Set(['bastille', 'paf13', 'tv13', 'navy', 'events-beach', 'events-town', 'incidents', 'delivery-drone', 'tdf']);
// animations du cœur (anims.js) qui ne sont que de l'ambiance : joggeur, enfant, chien, goélands, averse, chaleur, coucher de soleil
const AMBIENT_N = new Set([21, 36, 39, 42, 48, 73, 76, 80]);

/** Priorité d'un item du plan de la journée. */
export function itemPriority(it) {
  if (it.steps) return PRIO.visitor;
  if (it.module) return EVENT_MODULES.has(it.module) ? PRIO.event : PRIO.ambient;
  return AMBIENT_N.has(it.n) ? PRIO.ambient : PRIO.visitor;
}

/** Plafonds par image : sprites des animations dans le champ (total), dont ambiance ; fraction des promeneurs de la scène
 *  et des particules (étincelles, gouttes, poussière) ; clients dessinés dans la file (queue) ; fraction des vacanciers
 *  et clients qui vont et viennent (clients, à moins de 160 minutes de leur passage) ; fraction des vacanciers de la plage
 *  vus du drone (beach) ; résolution du vol (flyRes, fraction du repère 960×540) ; appareil lent : tout réduit. */
export const DENSITY = {
  normal:{total:60, ambient:28, walkers:1, particles:1, queue:16, clients:60, beach:1, flyRes:0.75},
  slow:{total:36, ambient:12, walkers:1 / 3, particles:0.4, queue:8, clients:24, beach:0.5, flyRes:0.6},
};
export const budgetOf = (slow) => (slow ? DENSITY.slow : DENSITY.normal);

/** Foule des grands jours : promeneurs de la digue multipliés selon les événements du jour (crowd et crowdFrom de
 *  src/sim/events.js) : 14 juillet ×60 dès 11 h (minute 120), au point de cacher le stand, jusqu'au feu d'artifice ;
 *  Tour de France (5 juillet) ×15 ; porte-avions Charles de Gaulle ×3 pendant ses 4 jours (jours placés selon la graine).
 *  Sans graine, seuls les événements à date fixe comptent. */
export const CROWD_DAY = 14, CROWD_FROM = 120, CROWD_X = 60;
const crowdEvents = (day, seed) => (Number.isFinite(seed) ? eventsOn(seed, day) : EVENTS.filter((e) => e.fixed && day >= e.day && day < e.day + e.span)).filter((e) => e.crowd);
export function crowdBoost(day, minute, seed) {
  let f = 1;
  for (const e of crowdEvents(day, seed)) if (minute >= (e.crowdFrom ?? 0)) f = Math.max(f, e.crowd);
  return f;
}
/** Vacanciers sur la plage le soir du 14 juillet, pour le feu d'artifice (peints une fois dans le décor de la nuit). */
export const FEST_BEACH = 2000;
/** Promeneurs préparés pour la journée : 20, et 20 × la foule du jour (Tour : 300, porte-avions : 60) ; 1000 le 14 juillet
 *  (base 12 × 1,2 à 14 h × 60 ; plafonné à la pointe de 17 h). */
export function walkerPool(day, seed) {
  const x = Math.max(1, ...crowdEvents(day, seed).map((e) => e.crowd));
  return x >= CROWD_X ? 1000 : Math.round(20 * x);
}

// rang stable d'un client dans [0, 1) (même tirage d'une image à l'autre)
const hash01 = (id) => (((id * 2654435761) >>> 0) % 1000) / 1000;
/** Clients dessinés : list = [{id, state}] à la minute ('walk' en route vers la file, 'queue', 'leave', 'hidden'), dans
 *  l'ordre d'arrivée (ordre de la file) ; b = budgetOf(...). Les b.queue premiers de la file sont dessinés ; au-delà, la file
 *  continue hors de la vue de jeu, et ceux qui la rejoignent ne sont dessinés que si elle a encore de la place. Ceux qui
 *  vont et viennent (en route ou repartis) : au plus b.clients, choisis par un tirage stable (ceux de rang bas d'abord :
 *  un client ne disparaît que si la foule grossit) parmi ceux du champ (inField, absent : dans le champ).
 *  Renvoie un tableau de booléens. */
export function clientsShown(list, b) {
  const inQueue = list.filter((c) => c.state === 'queue').length;
  const moving = list.filter((c) => c.state === 'leave' || (c.state === 'walk' && inQueue < b.queue));
  const seen = moving.filter((c) => c.inField !== false); // hors du champ : laissés au moteur (écartés sans coût)
  const keep = new Set(seen.length <= b.clients ? seen : [...seen].sort((x, y) => hash01(x.id) - hash01(y.id)).slice(0, b.clients));
  for (const c of moving) if (c.inField === false) keep.add(c);
  let rank = 0;
  return list.map((c) => (c.state === 'queue' ? rank++ < b.queue : keep.has(c)));
}

/** Appareil lent, recalculé en continu : moyenne glissante des images par seconde (constante de temps d'une seconde) et
 *  hystérésis : allégé après SLOW.downMs sous SLOW.down images/s, normal après SLOW.upMs au-dessus de SLOW.up.
 *  Intervalle entre deux images (ms) ; au-delà de SLOW.gapMs (onglet caché, pause du navigateur), l'image est ignorée. */
export const SLOW = {down:25, downMs:3000, up:40, upMs:10000, gapMs:500};
export const slowStart = () => ({slow:false, fps:60, below:0, above:0});
export function nextSlow(s, frameMs) {
  if (!(frameMs > 0) || frameMs > SLOW.gapMs) return s;
  const fps = s.fps + (1000 / frameMs - s.fps) * Math.min(1, frameMs / 1000);
  // compteurs qui fuient : un écart bref au-dessus (ou au-dessous) du seuil retarde la bascule sans la remettre à zéro
  const below = fps < SLOW.down ? s.below + frameMs : Math.max(0, s.below - frameMs), above = fps > SLOW.up ? s.above + frameMs : Math.max(0, s.above - frameMs);
  let slow = s.slow;
  if (!slow && below >= SLOW.downMs) slow = true;
  else if (slow && above >= SLOW.upMs) slow = false;
  return {slow, fps, below: slow !== s.slow ? 0 : below, above: slow !== s.slow ? 0 : above};
}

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
