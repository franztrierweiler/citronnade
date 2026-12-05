// V3, A8 : catalogue des passants, sections B (familles et enfants), C (animaux) et D (sport et loisirs), n° 22 à 60 hors ceux de la V1
// (21, 36, 39, 42, 48) et hors n° 28, 41, 55 (marée : voir les marées et l'estran du module de la marée).
// Ambiance, sauf les clients des n° 23, 24, 32, 34 et 35 : ventes réelles planifiées par la simulation (src/sim/groups.js,
// chronologie : événement 'group'), l'animation se place autour de la vente et ne montre que les verres servis.
// N° 60 : clients pour l'image seulement ; n° 38 : le citron volé n'est pas décompté ; n° 56 : pas de concurrence chiffrée.
// Planification pure et testée sous Node : générateur propre (ctx.rng) et tirages par hachage, donc ventes et autres animations inchangées.
// Règles : conditions du catalogue (colonne « Quand »), une même animation ne revient pas avant 3 jours, au plus 4 animations par jour.
import { BUB } from '../lecture.js';
import { createRng } from '../sim/rng.js';
import { truthOf, asDrawn, keepReal } from '../sim/weather.js';
import { dateOfDay, isWeekend } from '../sim/calendar.js';
import { registerAnimations } from './registry.js';
import { PHRASES } from './phrases.js';
import * as L from './catalog-life-art.js';
import { scooterPose, scooterMeshes, pramPose, pramMeshes, babyDecal } from './small3d.js';
import { farFrom } from './vehicle-kit.js';

// trottinette et poussette en 3D (small3d.js) ; sprites de catalog-life-art.js sans le moteur 3D
const lite3d = (api, p) => farFrom(api.scene.camPos, p) || !!api.lite?.();
function scooter3d(api, x, z, dir = 1) {
  const sc = api.scene;
  if (!api.mesh || !sc?.project) { api.sprite(L.scooter([x, 0, z], dir)); return; }
  const p = scooterPose(x, dir, z); for (const m of scooterMeshes(p, sc.sunny, lite3d(api, p))) api.mesh(m);
}
/** Poussette centrée en (x, z), poignée vers −x (dir 1) ou +x (dir −1) ; arms : le bébé tend les bras. */
function pram3d(api, x, z, dir, arms) {
  const sc = api.scene;
  if (!api.mesh || !sc?.project) { api.sprite(L.pram([x, 0, z], arms)); return; }
  const p = pramPose(x, dir, z), lite = lite3d(api, p);
  for (const m of pramMeshes(p, sc.sunny, lite)) api.mesh(m);
  if (!lite) api.sprite(babyDecal(p, sc.project, sc.camF, arms), true);
}
import { groupsFor, servedAt, saleStep, stepsFor, startFor } from './group-sale.js';

export const LIFE_NUMBERS = [22, 23, 24, 25, 26, 27, 29, 30, 31, 32, 33, 34, 35, 37, 38, 40, 43, 44, 45, 46, 47, 49, 50, 51, 52, 53, 54, 56, 57, 58, 59, 60];
export const COOLDOWN = 3, FIRST_DAY = 2, MAX_PER_DAY = 4;
// BUB : durée d'une bulle, facteur de lecture compris (src/lecture.js)

// conditions du jour d'après le temps réel (truthOf : vent 1 à 4, mer) et le calendrier
export function dayFacts(w, day) {
  const t = truthOf(w), d = dateOfDay(day), maxT = Math.max(...w.slots.map((s) => s.temp));
  return {day, wind:t.wind, sea:t.sea, maxT, dry:w.slots.every((s) => !s.rain), weekend:isWeekend(day), weekday:d.weekday, month:d.month};
}
// p : probabilité les jours où la condition est remplie ; from..to : minute de début (0 = 9 h) ; dur : minutes de jeu
export const LIFE = {
  22: {p:0.5, from:30, to:560, dur:34, when:(c) => c.wind >= 3},                    // vent fort
  23: {p:0.35, from:240, to:520, visit:true, when:() => true},                      // après-midi
  24: {p:0.4, from:60, to:560, visit:true, when:(c) => c.maxT >= 27},               // chaleur
  25: {p:0.4, from:0, to:150, dur:30, when:() => true},                             // matin
  26: {p:0.3, from:30, to:600, dur:32, when:() => true},                            // aléatoire
  27: {p:0.35, from:20, to:160, dur:48, when:(c) => !c.weekend},                    // semaine, matin
  29: {p:0.3, from:30, to:600, dur:46, when:() => true},
  30: {p:0.25, from:60, to:600, visit:true, when:() => true},
  31: {p:0.4, from:60, to:560, dur:40, when:(c) => c.dry && c.maxT >= 22},          // beau temps
  32: {p:0.4, from:90, to:540, visit:true, when:(c) => c.maxT >= 28},               // chaleur
  33: {p:0.3, from:30, to:640, dur:16, when:() => true},
  34: {p:0.25, from:60, to:600, visit:true, when:() => true},
  35: {p:0.5, from:60, to:600, visit:true, when:() => true, state:(s) => s.price <= 1.2}, // prix bas
  37: {p:0.3, from:30, to:620, dur:34, when:() => true},
  38: {p:0.3, from:60, to:580, dur:14, when:() => true, state:(s) => (s.equipment?.stand ?? 0) < 2}, // stand sans auvent
  40: {p:0.4, from:0, to:60, dur:150, when:(c) => c.wind <= 2 && c.dry},            // matin calme
  43: {p:0.3, from:0, to:50, dur:90, when:(c) => c.dry},                            // matin tôt
  44: {p:0.4, from:60, to:520, dur:40, when:(c) => c.maxT >= 26 && c.wind <= 1},    // chaleur, sans vent
  45: {p:0.1, from:60, to:520, dur:52, when:() => true},                            // rare
  46: {p:0.3, from:30, to:560, dur:44, when:() => true},
  47: {p:0.5, from:60, to:540, dur:26, when:(c) => c.maxT >= 30},                   // forte chaleur
  49: {p:0.5, from:100, to:480, dur:150, when:(c) => c.wind >= 2 && c.wind <= 3 && c.dry}, // vent modéré
  50: {p:0.6, from:200, to:440, dur:122, when:(c) => c.weekend && c.dry},           // après-midi, week-end
  51: {p:0.35, from:10, to:150, dur:46, when:() => true},                           // matin
  52: {p:0.5, from:60, to:500, dur:76, when:(c) => c.wind >= 3},                    // vent soutenu
  53: {p:0.5, from:60, to:420, dur:110, when:(c) => c.sea === 'calme'},             // mer belle
  54: {p:0.3, from:30, to:640, dur:18, when:() => true},
  56: {p:0.35, from:240, to:560, dur:46, when:() => true},                          // après-midi
  57: {p:0.5, from:120, to:520, dur:20, when:(c) => c.weekend},                     // week-end
  58: {p:0.35, from:120, to:420, dur:62, when:(c) => c.month === 8 && c.dry},       // août
  59: {p:0.4, from:20, to:300, dur:164, when:(c) => c.dry},                         // beau temps
  60: {p:0.9, from:120, to:480, dur:72, when:(c) => c.weekday === 6 && c.dry},      // samedi
};
// répliques : listes de phrases.js tirées une fois par jour ; steps : dialogue d'un visiteur au stand
const TEXTS = {22:['cat22a', 'cat22b'], 25:['cat25a', 'cat25b'], 26:['cat26a', 'cat26b'], 27:['cat27a', 'cat27b'], 29:['cat29a', 'cat29b'], 31:['cat31a'],
  33:['cat33a', 'cat33b'], 37:['cat37a'], 38:['cat38a'], 40:['cat40a'], 44:['cat44a'], 45:['cat45a', 'cat45b'], 46:['cat46a'], 47:['cat47a'],
  50:['cat50a', 'cat50b'], 51:['cat51a'], 54:['cat54a', 'cat54b'], 56:['cat56a'], 57:['cat57a'], 58:['cat58a'], 59:['cat59a'], 60:['cat60a', 'cat60b']};
const STEPS = {23:[['k', 'cat23k'], ['v', 'cat23p'], ['c', 'cat0c']], 24:[['k', 'cat24a'], ['v', 'cat24p'], ['c', 'cat0c'], ['k', 'cat24b']],
  30:[['v', 'cat30a'], ['c', 'cat30b'], ['v', 'cat30c']], 32:[['v', 'cat32a'], ['c', 'cat32b']], 34:[['v', 'cat34a'], ['c', 'cat34b']], 35:[['v', 'cat35a'], ['c', 'cat35b']]};

const hashU = (seed, n, d) => createRng((Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(n, 40503) ^ Math.imul(d, 7919) ^ 0x1c0de) >>> 0)();
const schedules = new WeakMap();
/** Jours où l'animation n a lieu (condition du catalogue, tirage, pas deux fois en moins de 3 jours) : même résultat à chaque appel. */
export function lifeDays(seed, weather, n) {
  let byN = schedules.get(weather);
  if (!byN || byN.seed !== seed) schedules.set(weather, byN = {seed, days:new Map()});
  if (byN.days.has(n)) return byN.days.get(n);
  const spec = LIFE[n], drawn = asDrawn(weather), found = []; // météo tirée (14 juillet fixé) : l'écart reste celui d'avant
  for (let d = FIRST_DAY; d <= weather.length; d++) {
    if (found.length && d - found[found.length - 1] < COOLDOWN) continue;
    if (spec.when(dayFacts(drawn[d - 1], d)) && hashU(seed, n, d) < spec.p) found.push(d);
  }
  const out = keepReal(found, (d) => spec.when(dayFacts(weather[d - 1], d)));
  byN.days.set(n, out);
  return out;
}

/** Un item de l'animation n : minute de début tirée dans sa plage (ou t), répliques tirées avec r. */
export function lifeItem(n, r, VISIT = 12, t = null) {
  const spec = LIFE[n], tx = {};
  for (const k of [...(TEXTS[n] || []), ...(STEPS[n] || []).map((s) => s[1])]) if (!(k in tx)) tx[k] = PHRASES[k][Math.floor(r() * PHRASES[k].length)];
  const it = {n, kind:'life', t:spec.from + Math.floor(r() * (spec.to - spec.from + 1)), tx};
  if (t !== null) it.t = t;
  if (spec.visit) { it.steps = STEPS[n].map(([who, k]) => ({who, text:tx[k]})); it.visit = VISIT; it.dur = 2 * VISIT + it.steps.length * BUB; } else it.dur = spec.dur;
  return it;
}

/** Numéros dont les clients achètent vraiment : planifiés par la simulation (src/sim/groups.js), pas ici. */
export const SOLD = new Set([23, 24, 32, 34, 35]);
/** Items du jour : [{n, kind:'life', t, dur, tx:{clé:réplique}, steps?, visit?, g?}] (au plus MAX_PER_DAY). */
export function planLife(day, state, ctx = {}) {
  const seed = state.seed, rainAt = ctx.rainAt || (() => false), reserve = ctx.reserve || ((t) => t);
  const VISIT = ctx.VISIT ?? 12, r = ctx.rng || createRng((seed * 31 + day) >>> 0);
  // clients qui achètent (src/sim/groups.js) : jour, minute et quantité de la simulation ; la réponse de Camille tombe à la vente
  const out = [];
  for (const g of groupsFor(ctx.timeline, 'catalog-life')) {
    const it = lifeItem(g.n, r, VISIT), sale = saleStep(it.steps);
    it.t = startFor(g, VISIT, sale, BUB); it.steps = stepsFor(g, it.steps, sale); it.g = g;
    out.push(it);
  }
  const today = LIFE_NUMBERS.filter((n) => !SOLD.has(n) && lifeDays(seed, state.weather, n).includes(day) && (!LIFE[n].state || LIFE[n].state(state)));
  today.sort((a, b) => hashU(seed, 1000 + a, day) - hashU(seed, 1000 + b, day));
  const picked = today.slice(0, Math.max(0, MAX_PER_DAY - out.length)).sort((a, b) => a - b);
  for (const n of picked) {
    const it = lifeItem(n, r, VISIT);
    if (it.steps) it.t = reserve(it.t, it.dur); // ctx.reserve : la partie d'un jour gris est réservée (anims.js, ctx.invite)
    if (it.t + it.dur > (ctx.CLOSE ?? 720)) continue;
    if (it.steps && ctx.invite && it.t < ctx.invite[1] && it.t + it.dur > ctx.invite[0]) continue;
    if (rainAt(it.t) || rainAt(it.t + it.dur / 2)) continue;
    out.push(it);
  }
  return out;
}

// ---------- dessin ----------
const KID_HAIR = ['#5e3a1e', '#2a1a10', '#c79a52', '#d8a040', '#8a4a1e'];
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const seg = (m, t0, t1) => Math.max(0, Math.min(1, (m - t0) / (t1 - t0)));
const walkTo = (x0, x1, m, t0, t1) => lerp(x0, x1, seg(m, t0, t1));

/** Dessine l'animation n à la minute m depuis son début. */
export function drawLife(it, m, api) {
  const A = api.art, day = api.day(), P = api.pos, S = it.n;
  const actor = (key, look = {}) => api.actor(`l${S}.${key}`, () => {
    const id = `cl${day}-${S}-${look.same || key}`, young = look.h === 28 && !look.hair; // les enfants n'ont pas les cheveux blancs
    return A.personSprite(young ? {...look, hair:KID_HAIR[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % KID_HAIR.length]} : look, id);
  });
  const put = (s, x, z, walking, y = 0) => { s.pos = [x, y, z]; if (s.o) s.o.walk = !!walking && Math.floor(m * 3) % 2 === 0; api.sprite(s); return [x, s.h + 0.35, z]; };
  const say = (head, text, who) => api.bubble(head, text, who ?? S);
  const camSay = (text) => say(api.camHead(), text, 'camille');
  const KID = A.KID, ADULT = {};
  const at = (m0, m1) => m >= m0 && m < m1;
  switch (S) {
    case 22: { // le ballon s'envole au vent, l'enfant le regarde partir
      const k = actor('kid', KID), col = L.BALLOON_COLORS[it.t % L.BALLOON_COLORS.length], rel = 14;
      const x = m < rel ? walkTo(-12, -2.4, m, 0, rel) : m < 26 ? -2.4 : walkTo(-2.4, 14, m, 26, 34), z = 5;
      const head = put(k, x, z, m < rel || m >= 26);
      if (m < rel) api.sprite(L.balloon([x + 0.3, head[1] + 0.2, z], col));
      else { const u = (m - rel) / 20; api.sprite(L.balloon([-2.1 + u * 5, head[1] + 0.2 + u * 10, z + u * 55], col)); }
      if (at(rel, rel + BUB)) say(head, it.tx.cat22a); else if (at(rel + BUB, rel + 2 * BUB)) say(head, it.tx.cat22b);
      break;
    }
    case 23: case 24: case 30: case 32: case 34: case 35: visitScene(it, m, api, {actor, put, say, camSay, KID}); break;
    case 25: { // deux enfants en trottinette
      const a = actor('a', KID), b = actor('b', KID), xa = -12 + m * 1.5, xb = -12 + m * 1.35;
      const ha = put(a, xa, 4.8, false), hb = put(b, xb, 5.5, false);
      scooter3d(api, xa, 4.8); scooter3d(api, xb, 5.5);
      if (xa > -7 && xa < -1) say(ha, it.tx.cat25a); if (xb > -9 && xb < -3) say(hb, it.tx.cat25b, S + 'b');
      break;
    }
    case 26: { // glissade, chute, l'enfant se relève
      const k = actor('kid', KID), fall = 9;
      let x, s = k;
      if (m < fall) { x = -12 + m * 1.45; scooter3d(api, x, 5.1); }
      else { x = -12 + fall * 1.45 + (m < 20 ? seg(m, fall, fall + 2) * 0.8 : 0); if (m < 14) s = L.lying(k); }
      if (m >= 20) x = walkTo(x, 14, m, 20, 32), scooter3d(api, x - 0.4, 5.1);
      const head = put(s, x, 5.1, m >= 20);
      if (at(fall, fall + BUB)) say(head, it.tx.cat26a); else if (at(14, 14 + BUB)) say(head, it.tx.cat26b);
      break;
    }
    case 27: { // colonie en file indienne derrière l'animatrice
      const lead = actor('lead', {shirt:'#f08a24', pants:'#2b3046', hair:'#5e3a1e'}), x0 = -12 + m * 0.95;
      const hl = put(lead, x0, 5, true);
      let hk = null;
      for (let i = 0; i < 6; i++) { const kid = actor(`k${i}`, KID), h = put(kid, x0 - 1.2 - i * 0.85, 5.15 + (i % 2) * 0.12, true); if (i === 2) hk = h; }
      if (at(10, 10 + BUB) && x0 > -6 && x0 < 4) say(hl, it.tx.cat27a); if (at(10 + BUB, 10 + 2 * BUB)) say(hk, it.tx.cat27b, S + 'k');
      break;
    }
    case 29: { // poussette : le bébé tend les bras vers les citrons
      const mom = actor('mom', {...ADULT, dress:true, long:true}), stop = [14, 26];
      const x = m < stop[0] ? walkTo(-12, -1.8, m, 0, stop[0]) : m < stop[1] ? -1.8 : walkTo(-1.8, 14, m, stop[1], 46), still = at(stop[0], stop[1]);
      const h = put(mom, x, 5, !still); pram3d(api, x + 0.9, 5.05, 1, still);
      if (at(stop[0] + 2, stop[0] + 2 + BUB)) say([x + 0.9, 1.1, 5.05], it.tx.cat29a, S + 'b'); else if (at(stop[0] + 2 + BUB, stop[0] + 2 + 2 * BUB)) say(h, it.tx.cat29b);
      break;
    }
    case 31: { // une petite fille fait des bulles de savon devant le stand
      const g = actor('girl', {...KID, dress:true, long:true}), x = m < 8 ? walkTo(-12, -3.6, m, 0, 8) : m < it.dur - 8 ? -3.6 : walkTo(-3.6, -12, m, it.dur - 8, it.dur);
      const h = put(g, x, 5.2, m < 8 || m >= it.dur - 8);
      if (m >= 8 && m < it.dur - 8) {
        api.sprite(L.wand([x + 0.35, 0.55, 5.1]));
        for (let i = 0; i < 6; i++) { const k = ((m - 8) * 0.07 + i / 6) % 1; api.sprite(L.soap([x + 0.45 + k * 2.4, 0.6 + k * 1.2 + Math.sin(i * 3 + m) * 0.08, 5.2 + Math.sin(i * 5) * 0.3], k)); }
        if (at(10, 10 + BUB)) say(h, it.tx.cat31a);
      }
      break;
    }
    case 33: { // « Lucas, reviens ! » : la mère court après son fils
      const kid = actor('lucas', KID), mom = actor('mom', {...ADULT, dress:true, long:true}), xk = 14 - m * 2.6, xm = xk + 4.2 + Math.sin(m) * 0.2;
      const hk = put(kid, xk, 5.2, true), hm = put(mom, xm, 5.4, true);
      if (xm > -10 && xm < 8) say(hm, it.tx.cat33a); if (xk > -8 && xk < 6 && Math.floor(m / 6) % 2 === 0) say(hk, it.tx.cat33b, S + 'k');
      break;
    }
    case 37: { // le chien s'échappe, fait le tour du stand, le maître court derrière
      const man = actor('man', ADULT), cx = 1, cz = 4.6;
      let xm, zm = 5.4, dog;
      if (m < 8) { xm = 18 - m * 1.1; dog = [xm - 0.9, 5.0]; }
      else if (m < 22) {
        const a = (m - 8) * 0.95; dog = [cx + 3.3 * Math.cos(a + 4), cz + 1.9 * Math.sin(a + 4)];
        const b = a - 1.1; xm = cx + 4.3 * Math.cos(b + 4); zm = cz + 2.3 * Math.sin(b + 4);
      } else { const a = 14 * 0.95; const dx = cx + 3.3 * Math.cos(a + 4), dz = cz + 1.9 * Math.sin(a + 4), mx = cx + 4.3 * Math.cos(a - 1.1 + 4), mz = cz + 2.3 * Math.sin(a - 1.1 + 4);
        dog = [walkTo(dx, -12, m, 22, 34), walkTo(dz, 5.0, m, 22, 34)]; xm = walkTo(mx, -12, m, 22, 34); zm = walkTo(mz, 5.4, m, 22, 34); }
      const h = put(man, xm, zm, true); api.sprite(A.dog([dog[0], 0, dog[1]], m));
      if (at(9, 9 + BUB)) say(h, it.tx.cat37a);
      break;
    }
    case 38: { // un goéland vole un citron sur la table
      const to = [0.4, 1.0, 3.3], k = seg(m, 0, 4), away = seg(m, 8, 14);
      let p, mode;
      if (m < 4) { p = [lerp(10, to[0], k), lerp(6, to[1], k * k), lerp(8, to[2], k)]; mode = Math.floor(m * 4) % 2; }
      else if (m < 8) { p = to; mode = 2; }
      else { p = [lerp(to[0], -14, away), lerp(to[1], 8, away), lerp(to[2], 30, away)]; mode = Math.floor(m * 4) % 2; }
      api.sprite(A.gull(p, mode));
      if (m >= 4 && m < 8) api.sprite(L.lemon([p[0] + 0.1, p[1] + 0.05, p[2] - 0.05])); else if (m >= 8) api.sprite(L.lemon([p[0] + 0.05, p[1] - 0.1, p[2] - 0.05]));
      if (at(5, 5 + BUB)) camSay(it.tx.cat38a);
      break;
    }
    case 40: { // un chat de la villa voisine dort sous la table
      api.sprite(L.cat([-0.4, 0, 3.55], m * 0.5)); api.sprite(L.zzz([-0.1, 0.35 + (m * 0.05) % 0.5, 3.5], (m * 0.07) % 1));
      if (at(40, 40 + BUB)) camSay(it.tx.cat40a);
      break;
    }
    case 43: { // un cheval monté passe sur le sable, au loin
      api.sprite(L.horse([-40 + m * 0.95, -2.5, 27], m));
      break;
    }
    case 44: { // un papillon tourne autour des citrons
      const a = m * 0.8; api.sprite(L.butterfly([0.4 + 0.55 * Math.cos(a), 1.3 + 0.25 * Math.sin(2 * a), 3.3 + 0.3 * Math.sin(a)], m));
      if (at(8, 8 + BUB)) camSay(it.tx.cat44a);
      break;
    }
    case 45: { // une dame promène son perroquet (« Citron ! Citron ! »)
      const lady = actor('lady', {...ADULT, dress:true, long:true, hat:true}), still = at(20, 28);
      const x = m < 20 ? walkTo(-12, -1, m, 0, 20) : m < 28 ? -1 : walkTo(-1, 14, m, 28, 52);
      const h = put(lady, x, 5, !still); api.sprite(L.parrot([x + 0.18, lady.h - 0.12, 5.0]));
      if (at(18, 18 + BUB)) say([x + 0.18, lady.h + 0.3, 5], it.tx.cat45a, S + 'p'); else if (at(26, 26 + BUB)) say(h, it.tx.cat45b);
      break;
    }
    case 46: { // un teckel en gilet de sauvetage suit son maître pêcheur
      const man = actor('man', A.FISHER), x = -12 + m * 0.62;
      const h = put(man, x, 5, true); api.sprite(L.rod([x + 0.3, 0.5, 5.0])); api.sprite(L.dachshund([x - 1.1, 0, 5.1], m));
      if (x > -5 && x < 3 && m % 20 < BUB) say(h, it.tx.cat46a);
      break;
    }
    case 47: { // une guêpe attirée par le sucre ; Camille la chasse avec un éventail
      const a = m * 2.1; api.sprite(L.wasp([0.5 + 0.5 * Math.cos(a) * Math.sin(m * 0.7), 1.3 + 0.25 * Math.sin(a * 1.7), 3.2 + 0.35 * Math.sin(a)], m));
      if (m > 3) api.sprite(A.fan([-0.4 + Math.sin(m * 2.4) * 0.35, 1.3, 3.95], m * 0.6));
      if (at(4, 4 + BUB)) camSay(it.tx.cat47a);
      break;
    }
    case 49: { // des cerfs-volants au-dessus de la plage
      const cols = ['#e23b2e', '#f2b21a', '#2a6fb5'];
      for (let i = 0; i < 3; i++) api.sprite(L.kite([-8 + i * 9 + Math.sin(m * 0.1 + i) * 2.5, 8 + i * 1.6 + Math.sin(m * 0.13 + i * 2) * 0.8, 36 + i * 6], cols[i], m * 0.25 + i));
      break;
    }
    case 50: beachVolley(it, m, api, {actor, put, say, camSay, at}); break;
    case 51: { // marche nordique : un groupe de trois, en cadence
      const x0 = -12 + m * 1.2;
      for (let i = 0; i < 3; i++) {
        const w = actor(`w${i}`, {shirt:['#2e9d5a', '#2a6fb5', '#e87a3a'][i], pants:'#2b3046'}), x = x0 - i * 1.1, h = put(w, x, 5 + i * 0.1, true);
        api.sprite(L.poles([x + 0.28, 0, 4.95 + i * 0.1], m * 3 + i));
        if (i === 0 && x > -6 && x < 0) say(h, it.tx.cat51a);
      }
      break;
    }
    case 52: api.sprite(L.windsurf([-45 + m * 1.45, -2.5, 62], ['#e23b2e', '#f2b21a', '#2a9d8f'][it.t % 3])); break; // véliplanchiste qui file sur la mer
    case 53: api.sprite(L.paddle([-14 + m * 0.38, -2.5, 50])); break; // paddle près du bord
    case 54: { // un skateur fait une figure ; Camille l'encourage
      const k = actor('skater', {shirt:'#222222', pants:'#3a3d42', hair:'#5e3a1e'}), x = -12 + m * 2.4, jump = x > 2 && x < 4.4 ? Math.sin((x - 2) / 2.4 * Math.PI) : 0;
      const h = put(k, x, 5, false, 0.1 + jump * 0.55); api.sprite(L.skateBoard([x, jump * 0.55, 5], -jump * 0.5));
      if (x > -2.5 && x < 2) say(h, it.tx.cat54a); else if (x >= 4.4 && x < 8.5) camSay(it.tx.cat54b);
      break;
    }
    case 56: { // le vendeur de chichis passe en criant
      const v = actor('v', {shirt:'#d8312f', pants:'#2b3046', hat:true}), x = 16 - m * 0.65, h = put(v, x, 5.2, true);
      api.sprite(L.tray([x - 0.32, 0.72, 5.1]));
      if (x > -7 && x < 7 && m % 14 < BUB) say(h, it.tx.cat56a);
      break;
    }
    case 57: { // un club de rollers descend la digue en file
      const x0 = -14 + m * 2.2;
      for (let i = 0; i < 5; i++) { const r = actor(`r${i}`, {shirt:['#2a6fb5', '#e23b2e', '#2e9d5a', '#f2b21a', '#d46ab0'][i], pants:'#222222'}), h = put(r, x0 - i * 1.5, 5 + (i % 2) * 0.25, false); if (i === 0 && x0 > -8 && x0 < 0) say(h, it.tx.cat57a); }
      break;
    }
    case 58: { // course de sacs d'enfants sur la plage, organisée par le club
      const animator = actor('club', {shirt:'#2a9d8f', pants:'#2b3046', hat:true}), ha = put(animator, 11, 16, false, -2.5);
      for (let i = 0; i < 5; i++) {
        const k = actor(`k${i}`, KID), v = 0.17 + 0.03 * ((i * 7 + it.t) % 5), x = -2 + v * m, hop = Math.abs(Math.sin(m * 1.5 + i)) * 0.22, z = 14.6 + i * 0.9;
        put(k, Math.min(x, 9.5), z, false, -2.5 + hop); api.sprite(L.sack([Math.min(x, 9.5), -2.5 + hop, z - 0.03], ['#c79a52', '#a8854a', '#b8935a', '#9a7a42', '#c4a066'][i]));
      }
      if (at(2, 2 + BUB) || at(30, 30 + BUB)) say(ha, it.tx.cat58a);
      break;
    }
    case 59: { // un peintre installe son chevalet et peint la mer
      const p = actor('painter', {shirt:'#e87a3a', pants:'#5a3a2a', hat:true}), x = m < 6 ? walkTo(18, 7.4, m, 0, 6) : m < it.dur - 6 ? 7.4 : walkTo(7.4, 18, m, it.dur - 6, it.dur);
      const h = put(p, x, 7.4, m < 6 || m >= it.dur - 6);
      if (m >= 6 && m < it.dur - 6) api.sprite(L.easel([x + 0.9, 0, 7.5])); if (at(60, 60 + BUB)) say(h, it.tx.cat59a);
      break;
    }
    case 60: { // le photographe de mariage fait poser les mariés devant les cabines
      const bride = actor('bride', {dress:true, long:true, shirt:'#ffffff', h:42}), groom = actor('groom', {shirt:'#1f2a44', pants:'#1f2a44', h:46}), ph = actor('ph', {shirt:'#222222', pants:'#222222'});
      const x = m < 14 ? walkTo(24, 10.2, m, 0, 14) : m < 58 ? 10.2 : walkTo(10.2, 24, m, 58, 72), pose = at(14, 58);
      put(bride, x, 8.3, !pose); put(groom, x + 1, 8.3, !pose);
      const hp = put(ph, 10.6, 6.3, false);
      if (pose) {
        const shots = [20, 30, 41, 50];
        for (const s of shots) if (m >= s && m < s + 1.2) api.sprite(L.flash([10.8, 1.2, 6.2], (m - s) / 1.2));
        if (at(16, 16 + BUB)) say(hp, it.tx.cat60a); else if (at(26, 26 + BUB)) say(hp, PHRASES.cat60a.find((s) => s !== it.tx.cat60a)); else if (at(40, 40 + BUB)) camSay(it.tx.cat60b);
      }
      break;
    }
    default: break;
  }
}

// visiteur au stand : arrive par l'allée, parle au bout de la table, repart (dialogue it.steps : v visiteur, k second personnage, c Camille)
function visitScene(it, m, api, h) {
  const S = it.n, A = api.art, P = api.pos, hold = it.hold || 0, VISIT = it.visit;
  const path = [[P.LEFT, P.LANE], [P.SPOT[0], P.LANE], P.SPOT], len = Math.hypot(path[1][0] - path[0][0], path[1][1] - path[0][1]) + Math.hypot(path[2][0] - path[1][0], path[2][1] - path[1][1]);
  const talk = it.steps.length * BUB, along = (d) => { const l1 = path[1][0] - path[0][0]; return d <= l1 ? [path[0][0] + d, P.LANE] : [P.SPOT[0], P.LANE + (P.SPOT[1] - P.LANE) * Math.min(1, (d - l1) / (len - l1))]; };
  let d, walking = true, stepIdx = -1;
  if (m < VISIT) d = len * m / VISIT;
  else if (m < VISIT + hold + talk) { d = len; walking = false; if (m >= VISIT + hold) stepIdx = Math.min(it.steps.length - 1, Math.floor((m - VISIT - hold) / BUB)); }
  else d = len * Math.max(0, 1 - (m - VISIT - hold - talk) / VISIT);
  const p = along(d), twin = {same:'twin'};
  const done = it.g ? servedAt(it.g, it.t + m) > 0 : stepIdx >= (S === 24 ? 2 : 1) || m >= VISIT + hold + talk; // vente réelle : verre servi
  const look = S === 23 || S === 24 ? {} : S === 32 ? {...h.KID, shirt:'#e87a3a', pants:'#e87a3a'} : S === 34 ? {...h.KID, ...twin, shirt:'#2a9d8f'} : h.KID;
  const v = h.actor('v', look), vh = h.put(v, p[0], p[1], walking);
  if (S === 24 || S === 32 || S === 34 || S === 35 || S === 30) v.o.cup = S === 30 || (S === 35 && !it.g) ? false : done;
  let kh = null;
  if (S === 23 || S === 24 || S === 34) {
    const k = h.actor('k', S === 34 ? {...h.KID, ...twin, shirt:'#2a9d8f'} : h.KID), kx = p[0] + 0.8, kz = p[1] + 0.25;
    kh = h.put(k, kx, kz, walking); if (S === 34 || S === 24) k.o.cup = done;
  }
  if (S === 23) pram3d(api, p[0] - 0.9, p[1] + 0.05, -1, !walking);
  if (S === 32) api.sprite(A.puddle([P.SPOT[0] + 0.1, 0, P.SPOT[1] - 0.15], 6));
  if (S === 35 && stepIdx >= 0) { const n = stepIdx > 0 ? 5 : Math.floor(((m - VISIT - hold) % BUB) / BUB * 5) + 1; for (let i = 0; i < n; i++) api.sprite(A.coin([0.1 + i * 0.16, P.TABLE_Y, 3.3])); }
  if (S === 30 && stepIdx >= 0) api.sprite(L.card([P.SPOT[0] + 0.3, 0.55, P.SPOT[1] - 0.1]));
  const st = it.steps[stepIdx];
  if (st) { if (st.who === 'c') h.camSay(st.text); else if (st.who === 'k' && kh) h.say(kh, st.text, S + 'k'); else h.say(vh, st.text); }
}

// n° 50 : beach-volley sur le sable ; le ballon atterrit sur la digue, un joueur vient le chercher
function beachVolley(it, m, api, h) {
  const A = api.art, SY = -2.5, NETZ = 20, tFly = 62, tFetch = tFly + 4, ballAt = [5.2, 6.4];
  api.sprite(L.net([4, SY, NETZ], 6));
  const pl = [[2.6, 17.4], [5.8, 17.4], [2.6, 22.6], [5.8, 22.6]];
  const hop = (i) => (m < tFly ? Math.max(0, Math.sin(m * 1.3 + i * 1.7)) * 0.35 : 0);
  pl.forEach(([x, z], i) => { const a = h.actor(`p${i}`, {shirt:['#e23b2e', '#2a6fb5', '#f2b21a', '#2e9d5a'][i], pants:'#e8d3a0'}); h.put(a, x, z, false, SY + hop(i)); });
  let bp; // ballon
  if (m < tFly) { const per = 6, k = (m % per) / per, j = Math.floor(m / per), from = pl[(j % 2) * 2 + (j >> 1) % 2], to = pl[(1 - (j % 2)) * 2 + ((j + 1) >> 1) % 2];
    bp = [lerp(from[0], to[0], k), SY + 1.4 + Math.sin(Math.PI * k) * 2.6, lerp(from[1], to[1], k)]; }
  else if (m < tFetch) { const k = (m - tFly) / 4; bp = [lerp(5.8, ballAt[0], k), SY + 1.4 + Math.sin(Math.PI * k) * 5.5 + (0 - SY - 1.4) * k,lerp(17.4, ballAt[1], k)]; }
  else bp = [ballAt[0], 0, ballAt[1]];
  const tIn = 22, tTalk = tFetch + tIn, tBack = tTalk + 12;
  const fx = m < tFetch ? null : m < tTalk ? walkTo(-12, ballAt[0] - 0.7, m, tFetch, tTalk) : m < tBack ? ballAt[0] - 0.7 : walkTo(ballAt[0] - 0.7, -12, m, tBack, it.dur);
  if (fx !== null) {
    const f = h.actor('fetch', {shirt:'#2a9d8f', pants:'#e8d3a0'}), got = m >= tTalk + 2, fh = h.put(f, fx, 6.4, m < tTalk || m >= tBack);
    if (got) bp = [fx + 0.3, 0.8, 6.3];
    if (h.at(tTalk, tTalk + BUB)) h.say(fh, it.tx.cat50a); else if (h.at(tTalk + BUB, tTalk + 2 * BUB)) h.camSay(it.tx.cat50b);
  }
  api.sprite(A.ball(bp));
}

registerAnimations({id:'catalog-life', plan:(day, state, ctx) => planLife(day, state, ctx), draw:drawLife});
