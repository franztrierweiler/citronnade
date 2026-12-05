// Registre des modules d'animation (V3). Un module s'ajoute par une seule ligne d'import dans src/render/modules.js ;
// il n'a pas à modifier anims.js, scene.js ni main.js. Pur : testable sous Node.
//
// registerAnimations({id, order?, plan, draw?, idle?, decor?, sounds?, flight?, ui?}) :
// - plan(day, state, ctx) -> item[] : items {n, t, dur, kind?, …} du jour (le registre ajoute item.module = id).
//   ctx : rng (générateur propre, tiré de la graine, du jour et de l'id : le plan des autres animations ne change pas),
//   report, timeline, clients, rainAt(t), reserve(t, dur) -> t (place devant le stand, un visiteur à la fois),
//   peek(t, dur) -> t (minute que donnerait reserve, sans rien réserver), invite ([début, fin] de la partie d'un jour gris :
//   Camille chez les voisins, créneau déjà réservé ; null sinon), visitDur(steps), items (déjà planifiés, en lecture), VISIT, BUB, CLOSE, FOLD.
//   Un item avec steps est un visiteur du stand : pendant un tour en skate, il attend le retour de Camille (hold).
// - draw(item, m, api) : une image, m = minutes depuis item.t, appelé seulement pour 0 <= m < item.dur.
//   api (créé par anims.js) : sprite(s, fixed?), mesh(m), bubble(pos, text, who), overlay((g, project) => …), actor(key, make),
//   art (anims-art.js), camHead(), project(pt), scene, day(), sound(name), once(item, key), rng(item, salt), flying(), pos (repères),
//   obstacle(box) : emprise au sol {x0, x1, z0, z1} d'un véhicule garé, que promeneurs et clients contournent (avoidBox de scene.js ;
//   le camion de M. Ranvel garde la priorité),
//   lite() : appareil lent (moins de particules : thin(n, particles) de density.js, particles()).
// - idle(items, minute, api) : à chaque image, avec les items du module (objets garés, décor qui change dans la journée).
// - decor(T) -> maillages fixes de toute la partie, ajoutés au décor de la scène et du vol (m.lod, m.lodC… comme decor.js).
// - sounds : {nom: (audio) => …} ; joué par api.sound(nom) ; audio.custom donne {ctx, out, noise, tone} (audio.js).
// - flight(item, m, day) -> trajet {kind, duration, at(t)} ou null : vol du drone qui cadre l'événement (une fois par item,
//   seulement quand un vol est permis) ; frameFlight(target) de drone-view.js en fait un simple. Sans effet de bord : il est
//   aussi appelé à l'avance (flightsAhead) ; un trajet qui suit une cible mobile porte follow: true (pas préparé à l’avance),
//   et live: true si son regard dépend de l’état du jeu à chaque image (décor du vol choisi image par image).
// - nightEnd(day) -> minute | null : fin de la soirée affichée prolongée (14 juillet : 23 h) ; main.js garde la plus tardive.
// - nightSpeed(day, minute) -> vitesse | null : horloge de la nuit ralentie (6 sinon) ; main.js garde la plus lente.
// - ui(hooks) : une fois au démarrage (main.js) ; hooks = {root (#ui), ctrl (barre des boutons), scene, audio, anims, phone,
//   game(), today(), minute(), parcours(), gallery() (scène de la galerie en cours), fly(path) -> false si un vol n'est pas permis (panneau, pause, parcours rapide…)}.
//   busy() -> true quand une image plein écran du dessus n'est pas permise (panneau, pause, plan rapproché, mini-jeu, explications,
//   parcours rapide, téléphone, nuit) ; un module y dessine par hooks.scene.overlays.add(f, true) (gros plans : closeups.js).
// Les items avec steps ou HARD (skate.js) écartent les tours en skate ; ctx.reserve décale les visiteurs suivants (fleurs) :
// les modules planifient par order (0 par défaut ; motards : -10, donc toujours avant), puis par id.
// Effets sur la vente : registerDayEffect de src/sim/effects.js (liste dans src/sim/modules.js), pas ici.
import { createRng } from '../sim/rng.js';

const mods = new Map();
let sorted = null;

/** Enregistre un module ; renvoie sa description. Un id déjà pris remplace l'ancien module (rechargement des tests). */
export function registerAnimations(mod) {
  if (!mod || typeof mod.id !== 'string' || !mod.id) throw new Error('registerAnimations : id manquant');
  if (typeof mod.plan !== 'function') throw new Error(`registerAnimations(${mod.id}) : plan manquant`);
  mods.set(mod.id, mod); sorted = null;
  return mod;
}
/** Retire un module (tests). */
export function unregisterAnimations(id) { mods.delete(id); sorted = null; }
/** Modules enregistrés, par order (0 par défaut) puis id : l'ordre des imports ne compte pas. */
export function registered() {
  if (!sorted) sorted = [...mods.values()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return sorted;
}
export const moduleOf = (id) => mods.get(id);

/** Empreinte d'une chaîne (FNV-1a 32 bits). */
export function strHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
/** Générateur propre à un module, pour une graine, un jour et un sel donnés. */
export function moduleRng(seed, day, id, salt = 0) {
  return createRng((Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(day | 0, 0x85ebca77) ^ strHash(id) ^ Math.imul(salt | 0, 0xc2b2ae3d)) >>> 0);
}

const reserveNone = (t) => t;
/** Items du jour de tous les modules, triés par minute de début (tri stable). */
export function planRegistered(day, state, ctx = {}) {
  const out = [];
  for (const m of registered()) {
    // ctx.items : items du cœur, plus ceux des modules déjà planifiés (un module voit les visites des précédents)
    const got = m.plan(day, state, {reserve:reserveNone, ...ctx, items:[...(ctx.items || []), ...out], rng:moduleRng(state.seed, day, m.id)});
    for (const it of got == null ? [] : Array.isArray(got) ? got : [got]) {
      if (!it || !Number.isFinite(it.t) || !Number.isFinite(it.dur) || it.n === undefined) throw new Error(`module ${m.id} : item sans n, t ou dur`);
      it.module = m.id;
      out.push(it);
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Dessin d'un item de module à la minute m depuis son début ; false si ce n'est pas un item de module ou hors de sa fenêtre. */
export function drawRegistered(item, m, api) {
  const mod = item && mods.get(item.module);
  if (!mod?.draw || !(m >= 0 && m < item.dur)) return false;
  mod.draw(item, m, api);
  return true;
}
/** Dessins permanents (idle) : chaque module reçoit ses propres items. */
export function idleRegistered(items, minute, api) {
  for (const mod of registered()) if (mod.idle) mod.idle(items.filter((it) => it.module === mod.id), minute, api);
}
/** Maillages fixes des modules (décor de la scène et du vol). */
export function decorRegistered(T) { return registered().flatMap((m) => m.decor?.(T) ?? []); }
/** Bruitage d'un module, ou null. */
export function soundRegistered(name) {
  for (const m of registered()) if (m.sounds && typeof m.sounds[name] === 'function') return m.sounds[name];
  return null;
}
const flown = new WeakSet();
/** Premier vol demandé par un item actif pas encore filmé, ou null ; l'appeler seulement quand un vol peut partir. */
export function flightRegistered(items, minute, day) {
  for (const it of items) {
    const mod = it.module && mods.get(it.module);
    if (!mod?.flight || flown.has(it) || minute < it.t || minute >= it.t + it.dur) continue;
    const path = mod.flight(it, minute - it.t, day);
    if (path) { flown.add(it); return path; }
  }
  return null;
}
/** Minute de jeu du prochain vol qu'un item demandera dans les ahead minutes à venir (vols qui suivent une cible compris),
 *  ou null ; sans effet de bord (l'item n'est pas marqué filmé). Sert à réserver la place d'un vol d'événement : pas de vol
 *  automatique juste avant, et un vol automatique en cours s'efface quand il commence (main.js). */
export function nextFlightAt(items, minute, day, ahead = 20, step = 0.5) {
  let best = null;
  for (const it of items) {
    const mod = it.module && mods.get(it.module);
    if (!mod?.flight || flown.has(it) || it.t > minute + ahead || it.t + it.dur <= minute) continue;
    for (let m = Math.max(minute, it.t), end = Math.min(minute + ahead, it.t + it.dur); m < end && (best === null || m < best); m += step)
      if (mod.flight(it, m - it.t, day)) { best = m; break; }
  }
  return best;
}
/** Vols que les items demanderont dans les ahead minutes de jeu à venir (au plus un par item, pas encore filmé) :
 *  la scène en prépare la liste des maillages à l'avance (scene.prefly). flight doit être sans effet de bord. */
export function flightsAhead(items, minute, day, ahead = 4) {
  const out = [];
  for (const it of items) {
    const mod = it.module && mods.get(it.module);
    if (!mod?.flight || flown.has(it) || it.t > minute + ahead || it.t + it.dur <= minute) continue;
    for (let m = Math.max(minute, it.t), end = Math.min(minute + ahead, it.t + it.dur); m < end; m += 0.5) {
      const p = mod.flight(it, m - it.t, day);
      if (p) { if (!p.follow) out.push(p); break; }
    }
  }
  return out;
}
/** Éléments d'interface des modules : ui(hooks), une fois au démarrage. */
export function uiRegistered(hooks) { for (const m of registered()) m.ui?.(hooks); }
/** Fin de la soirée : la plus tardive de base et des nightEnd(day) des modules. */
export function nightEndRegistered(day, base) {
  let end = base;
  for (const m of registered()) { const v = m.nightEnd?.(day); if (Number.isFinite(v) && v > end) end = v; }
  return end;
}
/** Vitesse de l'horloge la nuit demandée par les modules (la plus lente), ou null : vitesse habituelle. */
export function nightSpeedRegistered(day, minute) {
  let s = null;
  for (const m of registered()) { const v = m.nightSpeed?.(day, minute); if (Number.isFinite(v) && v > 0 && (s === null || v < s)) s = v; }
  return s;
}
