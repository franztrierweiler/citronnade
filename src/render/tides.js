// Marée et estran (CDC § 5, catalogue n° 150, 216, 217, 218, 235, 244). Module du registre (registry.js).
// - Modèle pur : deux basses mers par jour (période 12 h 25), décalées de 50 minutes d'un jour à l'autre ; coefficient
//   selon le cycle des vives-eaux, au plus haut le jour de la grande marée du calendrier (events.js, n° 235 et 244) ;
//   ligne du rivage shore (z, en mètres depuis le mur de la digue) : loin à marée basse, au bord du sable mouillé à marée
//   haute, au pied de la digue le jour de la marée exceptionnelle.
// - La couche de la mer (sea-layer.js) et le sol du vol (scene.js) suivent shore ; flaques et petites rivières (ESTRAN).
// - Animations d'estran à marée basse : pêcheurs aux filets (217), détecteur de métaux (216), enfants qui pataugent et
//   crabes (218), char à voile (150) ; panneau des horaires de marée (235) ; mer au pied de la digue (244).
// Générateur propre (ctx.rng) : ventes et autres animations inchangées. Ambiance pure (la grande marée est chiffrée dans events.js).
import { readTime } from '../lecture.js';
import { registerAnimations } from './registry.js';
import { summerEvents } from '../sim/events.js';
import { truthOf, asDrawn, NEAR_BASTILLE } from '../sim/weather.js';
import { createRng } from '../sim/rng.js';
import { frameFlight } from './drone-view.js';
import { dropShadow, vgrad, roundRect, waves, label as labelText } from './sign-art.js';

// ---------- modèle de la marée ----------
export const TIDE_PERIOD = 745;      // minutes : 12 h 25
export const LOW0 = 95;              // première basse mer du jour 1 : 10 h 35 (minutes depuis 9 h)
export const SPRING = 14.77;         // jours entre deux vives-eaux
export const WET_Z = 62, SHORE0 = 73; // début du sable mouillé, rivage du décor figé (monde3d.js)
export const DIGUE_Z = 10.55;
const abs = (day, minute) => (day - 1) * 1440 + minute;
const frac = (v) => v - Math.floor(v);

/** Phase de la marée : 0 à la basse mer, 0,5 à la pleine mer (montante avant 0,5). */
export const tidePhase = (day, minute) => frac((abs(day, minute) - LOW0) / TIDE_PERIOD);
/** Hauteur d'eau de 0 (basse mer) à 1 (pleine mer). */
export const tideLevel = (day, minute) => 0.5 - 0.5 * Math.cos(2 * Math.PI * tidePhase(day, minute));
export const rising = (day, minute) => tidePhase(day, minute) < 0.5;

/** Basses mers (k = 0) ou pleines mers (k = 0,5) du jour dont la minute (depuis 9 h) est dans [from, to[. */
export function tideTimes(day, k = 0, from = -540, to = 900) {
  const out = [], a0 = abs(day, 0);
  let n = Math.ceil((a0 + from - LOW0) / TIDE_PERIOD - k);
  for (;; n++) { const m = LOW0 + (n + k) * TIDE_PERIOD - a0; if (m >= to) break; if (m >= from) out.push(Math.round(m)); }
  return out;
}

const bigCache = new Map();
/** Jour de la grande marée du calendrier (n° 235 puis 244), mélangé selon la graine. */
export function bigTideDay(seed) {
  if (!bigCache.has(seed)) bigCache.set(seed, summerEvents(seed).find((e) => e.id === 'maree')?.day ?? 52);
  return bigCache.get(seed);
}
/** Marée exceptionnelle : le jour de la grande marée. */
export const exceptional = (seed, day) => day === bigTideDay(seed);
/** Coefficient de marée (36 à 100, 118 le jour de la grande marée). */
export function tideCoef(seed, day) {
  const p = bigTideDay(seed);
  return day === p ? 118 : Math.round(68 + 32 * Math.cos(2 * Math.PI * (day - p) / SPRING));
}
/** Rivage (z) pour une hauteur d'eau : loin à basse mer (plus loin aux grands coefficients), au bord du sable mouillé
 *  à pleine mer, au pied de la digue (pieds des cabines dans l'eau) le jour de la marée exceptionnelle. */
export function shoreZ(level, coef, exc = false) {
  const low = 113 + 1.6 * coef, high = exc ? 12.8 : 70 - 0.06 * coef;
  return low + (high - low) * level;
}
/** État de la marée : {level, coef, exc, rising, shore}. */
export function tideAt(seed, day, minute) {
  const coef = tideCoef(seed, day), exc = coef > 110, level = tideLevel(day, minute);
  return {level, coef, exc, rising:rising(day, minute), shore:shoreZ(level, coef, exc)};
}

// graine de la partie, retenue au plan du jour : la scène (scene.js) n'a que le jour et la minute
let seedNow = 0;
export const setTideSeed = (s) => { seedNow = s | 0; };
/** Rivage à la minute de jeu (scene.js, sea-layer.js). */
export const shoreNow = (day, minute) => tideAt(seedNow, day, minute).shore;
/** Rivage le plus proche de la digue dans la journée (bande de la couche de la mer) et marée exceptionnelle. */
export function tideDay(day) {
  const exc = exceptional(seedNow, day);
  return {exc, near:exc ? DIGUE_Z : shoreZ(1, tideCoef(seedNow, day)) - 6};
}

// ---------- estran : flaques et petites rivières (n° 218), fixes, découvertes quand z < rivage ----------
export const ESTRAN = (() => {
  const r = createRng(218218), puddles = [], rivers = [];
  for (let i = 0; i < 70; i++) {
    const z = 70 + Math.pow(r(), 1.3) * 210, x = -150 + r() * 520;
    puddles.push({x, z, w:2 + r() * 6 + z * 0.02, d:0.8 + r() * 2.2});
  }
  puddles.push({x:62, z:74, w:5, d:2.4}, {x:76, z:79, w:6.5, d:2.6}, {x:52, z:83, w:4, d:1.8}); // près du stand (enfants)
  for (const x0 of [-40, 6, 52, 118, 190, 260]) {
    const pts = []; let x = x0, w = 1.2 + r() * 1.2;
    for (let z = 64; z <= 320; z += 8) { x += (r() - 0.5) * 7 + 1.2; w = Math.min(4.5, w + r() * 0.25); pts.push([x, z, w]); }
    rivers.push(pts);
  }
  return {puddles, rivers};
})();

// ---------- vue drone (scene.js) ----------
/** Rangées du sol du vol (z d'origine : sable 10,55 à 62, sable mouillé à 71,5, écume à 73, mer jusqu'à 430) déplacées
 *  pour un rivage S : interpolation par morceaux, ordre des rangées conservé. */
export function flyShoreZ(z, S) {
  if (!(z > DIGUE_Z && z < 430)) return z;
  const D = Math.min(WET_Z, S - 2), P = [[DIGUE_Z, DIGUE_Z], [WET_Z, D], [71.5, S - 1.5], [SHORE0, S], [430, 430]];
  for (let i = 1; i < P.length; i++) if (z <= P[i][0]) { const [a, A] = P[i - 1], [b, B] = P[i]; return A + (B - A) * (z - a) / (b - a); }
  return z;
}
const estCache = new Map();
/** Flaques et rivières découvertes pour un rivage S (un maillage plat, par paliers de 2 m), ou null. */
export function estranMeshes(S) {
  const q = Math.round(S / 2) * 2;
  if (q < SHORE0 + 2) return null;
  if (!estCache.has(q)) {
    if (estCache.size > 40) estCache.clear();
    const verts = [], faces = [], Y = -2.53;
    for (const p of ESTRAN.puddles) {
      if (p.z + p.d / 2 >= q - 1) continue;
      const k = verts.length;
      for (let a = 0; a < 8; a++) verts.push([p.x + p.w * Math.cos(a * Math.PI / 4), Y, p.z + p.d / 2 * Math.sin(a * Math.PI / 4)]);
      faces.push({i:[0, 1, 2, 3, 4, 5, 6, 7].map((j) => k + j), c:'#9ab4c4'});
    }
    for (const r of ESTRAN.rivers) for (let i = 0; i + 1 < r.length && r[i + 1][1] < q - 0.5; i++) {
      const [x0, z0, w0] = r[i], [x1, z1, w1] = r[i + 1], k = verts.length;
      verts.push([x0 - w0 / 2, Y, z0], [x0 + w0 / 2, Y, z0], [x1 + w1 / 2, Y, z1], [x1 - w1 / 2, Y, z1]);
      faces.push({i:[k, k + 1, k + 2, k + 3], c:'#8fabbd'});
    }
    estCache.set(q, faces.length ? {verts, faces} : null);
  }
  return estCache.get(q);
}

// ---------- peinture de la marée dans la couche de la mer (sea-layer.js, caméra de jeu fixe) ----------
// Au-delà du rivage du décor figé (z = 73) : sable mouillé jusqu'au rivage du moment, flaques et petites rivières qui
// reflètent le ciel ; en deçà : la mer recouvre le sable mouillé (et le sable sec, le jour de la marée exceptionnelle).
// Couleurs éclairées et dans la brume comme le décor (même calcul que fly-render.js), en dégradé selon la profondeur.
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function shadeGround(hex, depth, L) {
  const l = L.light || [-0.4, 0.8, -0.5], ll = Math.hypot(...l) || 1, amb = L.ambient ?? 0.35;
  const k = Math.min(1.25, amb + Math.max(0, l[1] / ll) * (1 - amb)), c = hexRgb(hex).map((v) => v * k);
  if (!L.fog) return c.map(Math.round);
  const q = Math.min(1, depth / (L.fogFar || 1200)), f = hexRgb(L.fog);
  return c.map((v, i) => Math.round(Math.max(0, Math.min(255, v * (1 - q) + f[i] * q))));
}
const mixHex = (a, b, k) => { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

export function createTidePainter(T, cam, RW) {
  const Y = -2.53, ranges = new Map();
  // abscisses visibles d'une ligne z du sol (pas de 5 m, mises en cache)
  function range(z) {
    const k = Math.round(z / 5) * 5;
    if (!ranges.has(k)) {
      let a = Infinity, b = -Infinity;
      for (let x = -600; x <= 1600; x += 4) { const q = T.project([x, Y, k], cam); if (q && q[0] > -40 && q[0] < RW + 40) { a = Math.min(a, x); b = Math.max(b, x); } }
      ranges.set(k, a <= b ? [a - 8, b + 8] : null);
    }
    return ranges.get(k);
  }
  /** Points à l'écran de la ligne z (ondulée de wig mètres), de gauche à droite. */
  function row(z, wig = 0, t = 0) {
    const r = range(z), out = [];
    if (!r) return out;
    const dx = Math.max(2, (r[1] - r[0]) / 60);
    for (let x = r[0]; x <= r[1] + 1e-6; x += dx) { const q = T.project([x, Y, z + (wig ? Math.sin(x * 0.11 + t * 0.2) * wig + Math.sin(x * 0.037) * wig * 2 : 0)], cam); if (q) out.push(q); }
    return out;
  }
  const pud = ESTRAN.puddles.map((p) => {
    const q = T.project([p.x, Y, p.z], cam), a = T.project([p.x, Y, p.z - p.d / 2], cam), b = T.project([p.x, Y, p.z + p.d / 2], cam);
    if (!q || !a || !b || q[0] < -60 || q[0] > RW + 60) return null;
    return {z:p.z + p.d / 2, x:q[0], y:q[1], rx:p.w * cam.f / q[2], ry:Math.max(0.4, Math.abs(a[1] - b[1]) / 2)};
  }).filter(Boolean);
  const riv = ESTRAN.rivers.map((pts) => pts.map(([x, z, w]) => ({z, l:T.project([x - w / 2, Y, z], cam), r:T.project([x + w / 2, Y, z], cam)})).filter((p) => p.l && p.r));
  // profondeur → ordonnée à l'écran, le long de l'axe de la caméra
  const axis = [];
  for (const d of [12, 18, 26, 36, 50, 70, 100, 140, 200, 300, 450, 700]) {
    const q = T.project([cam.pos[0] + d * Math.sin(cam.yaw), Y, cam.pos[2] + d * Math.cos(cam.yaw)], cam);
    if (q) axis.push([q[1], q[2]]);
  }
  axis.sort((a, b) => a[0] - b[0]);
  const y0 = axis[0][0], y1 = axis[axis.length - 1][0];
  function grad(g, hex, L) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    for (const [y, d] of axis) gr.addColorStop((y - y0) / (y1 - y0 || 1), `rgb(${shadeGround(hex, d, L).join(',')})`);
    return gr;
  }
  let C = null;
  /** Couleurs de la lumière L et de la mer du jour (au rendu du décor). */
  function colors(g, L, sea) { C = {wet:grad(g, '#a8956f', L), water:grad(g, sea.colors[0], L), pool:grad(g, mixHex(L.fog || '#c8dce8', '#5a82a6', 0.55), L)}; }
  const poly = (g, top, bot) => { g.beginPath(); top.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]); g.closePath(); };
  /** Peint la marée du rivage shore sur g (repère interne posé) ; alpha : intensité des reflets (nuit, pluie). */
  function paint(g, shore, t, alpha = 1) {
    if (!C || Math.abs(shore - SHORE0) < 0.3) return;
    g.globalAlpha = 1;
    if (shore > SHORE0) { // estran découvert
      const near = row(WET_Z), far = row(shore, 0.5, t); if (near.length < 2 || far.length < 2) return;
      g.fillStyle = C.wet; poly(g, far, near); g.fill();
      g.fillStyle = C.pool; g.globalAlpha = 0.85 * alpha;
      g.beginPath();
      for (const p of pud) if (p.z < shore - 1) { g.moveTo(p.x + p.rx, p.y); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 7); }
      for (const r of riv) {
        let n = 0; while (n < r.length && r[n].z < shore - 0.5) n++;
        if (n < 2) continue;
        r.slice(0, n).forEach((p, i) => (i ? g.lineTo(p.l[0], p.l[1]) : g.moveTo(p.l[0], p.l[1])));
        for (let i = n - 1; i >= 0; i--) g.lineTo(r[i].r[0], r[i].r[1]);
        g.closePath();
      }
      g.fill(); g.globalAlpha = 1;
    } else { // la mer recouvre le sable
      const near = row(shore, 0.4, t), far = row(SHORE0 + 1); if (near.length < 2 || far.length < 2) return;
      g.fillStyle = C.water; poly(g, far, near); g.fill();
    }
  }
  return {range, row, colors, paint};
}

// ---------- animations d'estran ----------
export const TIDE_N = {nets:217, detector:216, paddle:218, yacht:150, board:235, surge:244};
export const TIDE_TX = {
  detectCoin:'Une pièce ancienne !', detectCap:'Encore une capsule…', detectRing:'Une bague ! Je la porte à la mairie.',
  kidShell:'J\'ai trouvé un coquillage !', kidCrab:'Regarde, un crabe !', kidSplash:'Elle est froide, l\'eau !',
  netsBack:'Trois kilos de crevettes !', netsBig:'Grande marée : tout le monde est là !',
  surge1:'La mer est au pied de la digue !', surge2:'Les cabines ont les pieds dans l\'eau !',
  surge3:'Je n\'avais jamais vu ça !', yacht:'Regarde le char à voile, il file !',
  crab1:'Regarde, j\'ai attrapé un crabe !', crabC:'Il est magnifique ! Tu le relâches ?',
  shrimp1:'Une belle pêche, ce matin !', shrimpC:'Bravo ! Des crevettes ?',
  dog1:'Pardon ! Il sort de l\'eau…', dogC:'Pas grave, ça rafraîchit !',
};
export const tideTexts = () => Object.values(TIDE_TX);
const BOARD_POS = [12.9, 0, 9.55];      // panneau des horaires de marée, près de l'escalier (x = 15)
const STAIR_FOOT = [48, -2.5, 29];      // retour des pêcheurs par la cale de mise à l'eau (east.js)
const COOLDOWN = 3;                     // une même animation d'ambiance ne revient pas avant 3 jours
const WALK = 1.0;                       // m par minute de jeu sur la plage (pas pressé)
const PROM = new Set([28, 55, 41]), PROM_DUR = 34; // passages devant le stand : 12 min de marche, 10 d'arrêt, 12 de marche

const slotOf = (t) => Math.min(2, Math.floor(t / 240));
const rainy = (w, t) => !!w?.slots?.[slotOf(t)]?.rain;
/** Rivage le plus proche de la digue sur [t0, t1] (pas de 5 minutes). */
export function minShore(seed, day, t0, t1) { let s = Infinity; for (let t = t0; t <= t1; t += 5) s = Math.min(s, tideAt(seed, day, t).shore); return s; }

/** Candidats du jour (sans tirage) : {n, t, dur} si la marée et la météo le permettent. */
function windows(seed, day, w) {
  const lows = tideTimes(day, 0, -150, 900), out = [], wind = truthOf(w).wind || 0;
  for (const L of lows) {
    if (L >= -30 && (L <= 240 || (exceptional(seed, day) && L <= 480))) { const t = Math.max(0, L - 110), dur = 230; out.push({n:217, t, dur}); }
    if ((L >= -60 && L <= 150) || (L >= 480 && L <= 720)) out.push({n:216, t:Math.max(0, L - 50), dur:100});
    if (L >= 120 && L <= 600 && w.slots[slotOf(L)].temp >= 20) out.push({n:218, t:L - 50, dur:100});
    if (L >= 30 && L <= 680 && wind >= 2) out.push({n:150, t:L - 40, dur:80});
    // promenade, devant le stand : l'enfant au crabe (28), le pêcheur à l'épuisette pleine qui rentre (55)
    if (L >= 60 && L <= 600 && w.slots[slotOf(L)].temp >= 20) out.push({n:28, t:L + 20, dur:PROM_DUR});
    if (L >= 0 && L <= 560) out.push({n:55, t:L + 50, dur:PROM_DUR});
  }
  for (const Hh of tideTimes(day, 0.5, 60, 640)) out.push({n:41, t:Hh - 10, dur:PROM_DUR}); // grand chien mouillé (41)
  return out.filter((c) => c.t + c.dur <= 840 && !rainy(w, c.t) && !rainy(w, c.t + c.dur - 1));
}
// zone de chaque animation (z le plus loin qu'elle occupe) : découverte pendant toute l'animation
const REACH = {217:118, 216:82, 218:86, 150:112, 28:-99, 55:-99, 41:-99};
/** Animations d'estran du jour, avant tirage : celles dont la zone reste découverte. */
export function estranCandidates(seed, day, w) {
  return windows(seed, day, w).filter((c) => minShore(seed, day, c.t, c.t + c.dur) > REACH[c.n] + 3);
}
const CHANCE = {217:0.6, 216:0.5, 218:0.6, 150:0.55, 28:0.35, 55:0.35, 41:0.35};

/** Animations d'estran retenues le jour day : tirages rejoués depuis le jour 1 (générateur propre à chaque jour), pour que
 *  la règle des 3 jours tienne d'un jour à l'autre. */
function estranHistory(seed, real, day, rngOf) {
  const last = new Map(), plans = new Map(), weather = asDrawn(real); // météo tirée (14 juillet fixé) : écarts d'avant
  for (let d = 1; d <= day; d++) {
    const r = rngOf(d), got = [];
    for (const c of estranCandidates(seed, d, weather[d - 1])) {
      const big = c.n === 217 && exceptional(seed, d);
      if (got.some((g) => g.n === c.n)) continue;
      if (!big && (r() >= CHANCE[c.n] || (last.has(c.n) && d - last.get(c.n) < COOLDOWN))) continue;
      got.push(c); last.set(c.n, d);
    }
    plans.set(d, got);
  }
  const got = plans.get(day) || [];
  if (!NEAR_BASTILLE.includes(day) || weather === real) return got;
  // autour du 14 juillet : seulement les animations encore possibles avec la vraie météo, à leurs minutes réelles
  const ok = estranCandidates(seed, day, real[day - 1]);
  return got.map((c) => ok.find((x) => x.n === c.n)).filter(Boolean);
}
const dayRng = (seed, d) => createRng(((seed | 0) * 7907 + d * 4241 + 2160) >>> 0);

const LOOKS = ['#2b4a8a', '#c0392b', '#e2a72e', '#2e7d4f', '#5a3a24', '#3b4a5a'];
/** Plan du jour : panneau (235), animations d'estran, mer au pied de la digue (244). */
export function planTides(day, state, ctx = {}) {
  const seed = state.seed, w = state.weather[day - 1], r = ctx.rng || dayRng(seed, day * 3);
  const coef = tideCoef(seed, day), big = exceptional(seed, day);
  const items = [{n:235, kind:'board', t:0, dur:1, coef, big, low:tideTimes(day, 0, -540, 900), high:tideTimes(day, 0.5, -540, 900)}];
  for (const c of estranHistory(seed, state.weather, day, (d) => dayRng(seed, d))) {
    const it = {...c, kind:{217:'nets', 216:'detector', 218:'paddle', 150:'yacht', 28:'crabkid', 55:'shrimper', 41:'wetdog'}[c.n], ph:r()};
    if (PROM.has(c.n)) { // devant le stand : pas pendant la visite d'un visiteur (items avec steps), sinon un peu plus tard, ou pas
      const busy = (t) => (ctx.items || []).some((x) => x.steps && t < x.t + x.dur && t + it.dur > x.t) || items.some((x) => PROM.has(x.n) && t < x.t + x.dur && t + it.dur > x.t);
      let t = it.t; while (busy(t) && t < it.t + 60) t += 5;
      if (busy(t) || t + it.dur > 840) continue;
      it.t = t; it.front = true; // anims.js (rideAdjust) : une visite décalée ne vient pas sur ce passage
    }
    if (c.n === 217) {
      const count = big ? 9 + Math.floor(r() * 4) : 2 + Math.floor(r() * 2);
      it.fishers = Array.from({length:count}, (_, i) => ({x:8 - r() * 14 - i * 3, nx:58 + i * 4.2 + r() * 2, nz:100 + r() * 12, shirt:LOOKS[Math.floor(r() * LOOKS.length)], d:r() * 20}));
      it.big = big;
    }
    if (c.n === 216) it.finds = [0.3 + r() * 0.15, 0.65 + r() * 0.15].map((k, i) => ({k, text:i ? (r() < 0.3 ? TIDE_TX.detectRing : TIDE_TX.detectCap) : TIDE_TX.detectCoin}));
    if (c.n === 218) it.kids = 2 + Math.floor(r() * 2);
    items.push(it);
  }
  if (big) { // n° 244 : spectateurs sur la digue à la pleine mer de l'après-midi
    const hi = tideTimes(day, 0.5, 30, 810).at(-1); // la dernière pleine mer du jour (certains jours, aucune entre 10 h et 22 h)
    if (hi !== undefined) items.push({n:244, kind:'surge', t:Math.max(0, hi - 30), dur:60});
  }
  return items;
}

// ---------- dessins ----------
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const vspr = (pos, h, px, draw, bias) => ({pos, h, px, draw, bias});
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ellipse = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const hhmm = (m) => { const t = Math.round(m), h = (9 + Math.floor(t / 60) + 48) % 24, mm = ((t % 60) + 60) % 60; return `${h}h${String(mm).padStart(2, '0')}`; };

/** Panneau des horaires de marée (n° 235) : basse et pleine mer du jour, coefficient ; GRANDE MARÉE le grand jour.
 *  Plaque émaillée blanche à bord bleu sur un poteau (0,9 × 1 m, haut à 1,55 m) ; 1 unité = 2,5 cm. */
function boardSprite(it) {
  const lo = it.low.filter((m) => m >= -180 && m < 900).slice(0, 2), hi = it.high.filter((m) => m >= -180 && m < 900).slice(0, 2);
  return vspr(BOARD_POS, 1.55, 62, (g) => {
    g.save();
    g.fillStyle = vgrad(g, -26, 0, '#8a9098', '#6a7078'); g.fillRect(-1.1, -26, 2.2, 26);  // poteau
    dropShadow(g, -18, -62, 36, 40, 2.2, 0.9, 0.2);
    g.fillStyle = '#1f4f8f'; roundRect(g, -18, -62, 36, 40, 2.2); g.fill();          // bord bleu
    g.fillStyle = vgrad(g, -53, -23, '#ffffff', '#eceae2'); roundRect(g, -16.6, -53, 33.2, 29.6, 1); g.fill();
    labelText(g, 'MARÉES', 0, -55.6, {size:6, weight:800, color:'#ffffff', maxW:30});
    waves(g, -16.6, -27.6, 33.2, 4.2, '#2f7fc1', '#9ccfee');
    const row = (y, up, name, times) => {                                            // flèche, nom, heures
      g.fillStyle = up ? '#2f7fc1' : '#7a8a98'; g.beginPath();
      if (up) { g.moveTo(-13.6, y - 1.6); g.lineTo(-11.2, y - 5.4); g.lineTo(-8.8, y - 1.6); } else { g.moveTo(-13.6, y - 5.4); g.lineTo(-11.2, y - 1.6); g.lineTo(-8.8, y - 5.4); }
      g.closePath(); g.fill();
      labelText(g, name, -7.4, y - 4.6, {size:3.2, weight:600, color:'#5a6672', maxW:22, align:'left'});
      labelText(g, times.map(hhmm).join(' · ') || '–', -7.4, y, {size:4.6, weight:800, color:'#1f2a44', maxW:22.6, align:'left'});
    };
    row(-43.4, false, 'Basse mer', lo); row(-35.2, true, 'Pleine mer', hi);
    if (it.big) { g.fillStyle = '#d8312f'; g.fillRect(-16.6, -32.2, 33.2, 5.6); labelText(g, 'GRANDE MARÉE', 0, -28.1, {size:4.2, weight:800, color:'#ffffff', maxW:30}); }
    else labelText(g, 'Coefficient ' + it.coef, 0, -28.6, {size:3.6, weight:700, color:'#1f4f8f', maxW:30});
    g.restore();
  }, 0.3);
}
// filets fixes : rangée de piquets et filet tendu (8 m)
function netSprite(x, z) {
  return vspr([x, -2.5, z], 1.3, 26, (g) => {
    g.strokeStyle = 'rgba(60,60,60,0.7)'; g.lineWidth = 0.5;
    for (let k = 0; k < 6; k++) { const px = -80 + k * 32; rect(g, px - 0.8, -26, 1.6, 26, '#6b4a2a'); }
    g.beginPath(); for (let y = -22; y <= -4; y += 4) { g.moveTo(-80, y); g.lineTo(80, y); } for (let px = -80; px <= 80; px += 8) { g.moveTo(px, -22); g.lineTo(px, -4); } g.stroke();
  });
}
function bucket(g, x, y, full) { rect(g, x - 2, y - 4, 4, 4, '#d8312f'); if (full) rect(g, x - 1.8, y - 4.6, 3.6, 0.8, '#e8a0a0'); g.strokeStyle = '#555'; g.lineWidth = 0.4; g.beginPath(); g.arc(x, y - 4, 2, Math.PI, 0); g.stroke(); }
function crab(g, k) {
  ellipse(g, 0, -1.2, 2.4, 1.4, '#c0502a'); g.strokeStyle = '#a03a1a'; g.lineWidth = 0.5; g.beginPath();
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.moveTo(s * 1.6, -1); g.lineTo(s * (3 + Math.sin(k + i) * 0.4), 0.2 - i * 0.4); }
  g.stroke(); circ(g, -2.8, -2.4, 0.8, '#c0502a'); circ(g, 2.8, -2.4, 0.8, '#c0502a');
}
// char à voile vu de côté : trois roues, voile triangulaire, pilote allongé
function yachtSprite(pos, dir) {
  return vspr(pos, 5, 50, (g) => {
    g.save(); g.scale(dir, 1);
    rect(g, -20, -5, 34, 1.6, '#3b4a5a'); circ(g, -16, -2, 2.2, '#222'); circ(g, 12, -2, 2.2, '#222');
    rect(g, -1, -48, 1.2, 44, '#c8ccd0');
    g.fillStyle = '#e23b2e'; g.beginPath(); g.moveTo(0, -47); g.lineTo(0, -8); g.lineTo(-20, -8); g.closePath(); g.fill();
    g.fillStyle = '#f2b21a'; g.beginPath(); g.moveTo(0, -30); g.lineTo(0, -8); g.lineTo(-13, -8); g.closePath(); g.fill();
    ellipse(g, 5, -7, 6, 2, '#2a6fb5'); circ(g, 10, -8.5, 1.8, '#e0b48a');
    g.restore();
  });
}

/** Pose des pêcheurs aux filets à la minute m : [{x, z, walk, full}] ; filets visibles. */
export function netsPose(it, m) {
  return it.fishers.map((f) => {
    const out = Math.hypot(f.nx - f.x, f.nz - 100) / WALK, back = Math.hypot(f.nx - STAIR_FOOT[0], f.nz - STAIR_FOOT[2]) / WALK, t = m - f.d * 0.5;
    const tWork = it.dur - back - 4 - f.d * 0.5;
    if (t < 0) return null;
    if (t < out) { const k = t / out; return {x:lerp(f.x, f.nx, k), z:lerp(100, f.nz, k), walk:true, full:false}; }
    if (m < tWork) return {x:f.nx + Math.sin(m * 0.3 + f.d) * 0.6, z:f.nz - 0.6, walk:false, bend:Math.floor(m / 3 + f.d) % 2 === 0, full:false};
    const k = (m - tWork) / back;
    if (k >= 1) return null;
    return {x:lerp(f.nx, STAIR_FOOT[0], k), z:lerp(f.nz, STAIR_FOOT[2], k), walk:true, full:true};
  });
}

/** Passage devant le stand (28, 55, 41) : {x, z, walk, say (0 : le passant, 1 : Camille, null)}. */
export function promPose(m) {
  const z = 5.8, stop = 3.6;
  if (m < 12) return {x:lerp(-12, stop, m / 12), z, walk:true, say:null};
  const s0 = 12 + readTime(5), s1 = s0 + readTime(5); // deux bulles (18,5 ; 25), puis il repart un peu plus vite
  if (m < s1) return {x:stop, z, walk:false, say:m < s0 ? 0 : 1};
  return {x:lerp(stop, 22, (m - s1) / (34 - s1)), z, walk:true, say:null};
}
// grand chien mouillé, poils en mèches ; il s'ébroue (shake)
function wetDog(g, m, walk, shake) {
  const c = '#4a3424', st = walk ? Math.floor(m * 6) % 2 : 0, w = shake ? Math.sin(m * 40) * 1.5 : 0;
  g.save(); g.translate(w, 0);
  ellipse(g, 0, -9, 8, 3.6, c); ellipse(g, 8, -12, 3.4, 2.8, c); ellipse(g, 11, -11.4, 2, 1.3, c); circ(g, 8.6, -13, 0.6, '#111');
  rect(g, 6.4, -14.6, 1.6, 3.5, '#3a2618');
  for (const k of [-6, -3 + st, 3 - st, 6]) rect(g, k - 0.8, -7, 1.6, 7, c);
  g.strokeStyle = c; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-7.5, -10); g.lineTo(-11, -14 + (shake ? Math.sin(m * 30) * 2 : 0)); g.stroke();
  if (shake) { g.strokeStyle = 'rgba(170,205,235,0.8)'; g.lineWidth = 0.6; g.beginPath(); for (let k = -6; k <= 6; k += 3) { g.moveTo(k, -13); g.lineTo(k + 1, -15); } g.stroke(); }
  g.restore();
}

function drawTides(it, m, api) {
  const A = api.art, day = api.day(), shore = shoreNow(day, it.t + m); // filets dessinés seulement découverts
  if (it.kind === 'nets') {
    const seen = new Set();
    for (const f of it.fishers) { const k = Math.round(f.nx / 9); if (!seen.has(k) && f.nz < shore - 2) { seen.add(k); api.sprite(netSprite(k * 9 + 4, f.nz + 1.5), true); } }
    netsPose(it, m).forEach((p, i) => {
      if (!p) return;
      const f = it.fishers[i], s = api.actor(`fisher${i}`, () => A.personSprite({...A.FISHER, shirt:f.shirt}, `fisher${day}-${i}`));
      s.pos = [p.x, -2.5, p.z]; s.o.walk = p.walk && Math.floor(m * 2 + i) % 2 === 0; api.sprite(s, true);
      api.sprite(vspr([p.x + 0.35, -2.5, p.z - 0.05], 0.3, 6, (g) => bucket(g, 0, 0, p.full)), true);
      if (i === 0 && p.full && p.z < 60 && p.z > 40) api.bubble([p.x, -2.5 + s.h + 0.35, p.z], it.big ? TIDE_TX.netsBig : TIDE_TX.netsBack, 'fisher0');
    });
  } else if (it.kind === 'detector') {
    const k = m / it.dur, x = 46 + k * 26 + Math.sin(m * 0.2) * 0.4, z = 70 + Math.sin(it.ph * 6) * 3;
    const find = it.finds.find((f) => Math.abs(k - f.k) < 0.06), dig = !!find;
    const s = api.actor('detector', () => A.personSprite({hat:true, glasses:false, long:false, dress:false, shirt:'#7a8a5a', pants:'#3b4a5a'}, `det${day}`));
    const px = dig ? x : x + (Math.floor(m * 3) % 2 ? 0.2 : 0);
    s.pos = [px, -2.5, z]; s.o.walk = !dig && Math.floor(m * 2) % 2 === 0; api.sprite(s, true);
    const sw = dig ? 0 : Math.sin(m * 1.6) * 8; // détecteur balancé devant lui, casque sur les oreilles
    api.sprite(vspr([px + 0.5, -2.5, z - 0.1], 1.1, 22, (g) => { g.strokeStyle = '#555'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-4, -16); g.lineTo(sw, -1); g.stroke(); ellipse(g, sw, -0.8, 3.5, 1, '#2a2a2a'); }), true);
    if (find && Math.abs(k - find.k) < 0.03) api.bubble([px, -2.5 + s.h + 0.35, z], find.text, 'detector');
  } else if (it.kind === 'paddle') {
    const P = ESTRAN.puddles.slice(-3);
    for (let i = 0; i < it.kids; i++) {
      const p = P[i % 3], jump = Math.max(0, Math.sin(m * 2.2 + i * 1.7)), x = p.x + Math.sin(m * 0.15 + i) * p.w * 0.4, z = p.z + (i - 1) * 0.6;
      const s = api.actor(`kid${i}`, () => A.personSprite({...A.KID, shirt:LOOKS[(i * 2 + 1) % LOOKS.length]}, `paddle${day}-${i}`));
      s.pos = [x, -2.5 + jump * 0.35, z]; s.o.walk = jump > 0.2; api.sprite(s, true);
      if (jump < 0.15) api.sprite(A.splash([x, -2.5, z], 0.5 + 0.5 * Math.sin(m * 3 + i)), true);
      if (i === 0 && m > 20 && m < 34) api.bubble([x, -2.5 + s.h + 0.35, z], TIDE_TX.kidShell, 'kid0');
      if (i === 1 && m > 55 && m < 69) api.bubble([x, -2.5 + s.h + 0.35, z], TIDE_TX.kidCrab, 'kid1');
    }
    for (let c = 0; c < 4; c++) { // crabes qui filent de côté
      const p = P[c % 3], x = p.x + p.w * 0.8 + Math.sin(m * 0.4 + c * 2) * 1.5, z = p.z + 1 + c * 0.4;
      api.sprite(vspr([x, -2.5, z], 0.12, 4, (g) => crab(g, m * 6 + c)), true);
    }
  } else if (it.kind === 'yacht') {
    const pass = 30, u = (m % (2 * pass)) / pass, dir = u < 1 ? 1 : -1, k = u < 1 ? u : 2 - u, z = 96 + Math.sin(it.ph * 5) * 6 + (dir < 0 ? 8 : 0);
    api.sprite(yachtSprite([lerp(-30, 170, k), -2.5, z], dir), true);
    if (m > 8 && m < 20) api.bubble([10, 1.8, 9.4], TIDE_TX.yacht, 'yachtfan');
  } else if (PROM.has(it.n)) { // 28, 55, 41 : passage devant le stand, arrêt, deux répliques
    const p = promPose(m), lines = {28:[TIDE_TX.crab1, TIDE_TX.crabC], 55:[TIDE_TX.shrimp1, TIDE_TX.shrimpC], 41:[TIDE_TX.dog1, TIDE_TX.dogC]}[it.n];
    const look = it.n === 28 ? {...A.KID, shirt:'#2e9d5a'} : it.n === 55 ? {...A.FISHER, shirt:'#2b4a8a'} : {};
    const s = api.actor('prom', () => A.personSprite(look, `prom${it.n}-${day}`));
    s.pos = [p.x, 0, p.z]; s.o.walk = p.walk && Math.floor(m * 3) % 2 === 0; api.sprite(s);
    if (it.n === 28) { api.sprite(vspr([p.x + 0.3, 0, p.z - 0.05], 0.3, 6, (g) => bucket(g, 0, -4, true))); if (!p.walk) api.sprite(vspr([p.x + 0.25, 0.75, p.z - 0.1], 0.12, 4, (g) => crab(g, m * 4))); }
    if (it.n === 55) { api.sprite(vspr([p.x + 0.45, 0, p.z - 0.05], 1.9, 38, (g) => { g.strokeStyle = '#6b4a2a'; g.lineWidth = 1; g.beginPath(); g.moveTo(-6, -14); g.lineTo(4, -34); g.stroke();
      ellipse(g, 6, -34, 5, 3.4, 'rgba(240,240,230,0.85)'); ellipse(g, 6, -33, 3.4, 2, '#e89a8a'); })); api.sprite(vspr([p.x - 0.35, 0, p.z - 0.05], 0.3, 6, (g) => bucket(g, 0, -6, true))); }
    if (it.n === 41) {
      const dx = p.walk ? -0.9 : -0.8, shake = !p.walk && m < 19;
      api.sprite(vspr([p.x + dx, 0, p.z - 0.5], 0.8, 16, (g) => wetDog(g, m, p.walk, shake)));
      if (shake) for (let k = 0; k < 8; k++) { const a = k * 0.8 + m * 9, r = 0.35 + (m * 3 + k) % 1 * 0.4; api.sprite(vspr([p.x + dx + Math.cos(a) * r, 0.45 + Math.sin(a) * 0.25, p.z - 0.5], 0.06, 2, (g) => circ(g, 0, -1, 1, 'rgba(170,205,235,0.9)'))); }
    }
    if (p.say === 0) api.bubble([p.x, s.h + 0.35, p.z], lines[0], `prom${it.n}`);
    if (p.say === 1) api.bubble(api.camHead(), lines[1], 'camille');
  } else if (it.kind === 'surge') {
    const who = [[18.4, 9.45], [20.1, 9.5], [22.6, 9.4]];
    who.forEach(([x, z], i) => { const s = api.actor(`surge${i}`, () => A.personSprite({}, `surge${day}-${i}`)); s.pos = [x, 0, z]; s.o.back = true; api.sprite(s); });
    const say = m < 20 ? TIDE_TX.surge1 : m < 40 ? TIDE_TX.surge2 : TIDE_TX.surge3, i = m < 20 ? 0 : m < 40 ? 1 : 2;
    api.bubble([who[i][0], 2.2, who[i][1]], say, `surge${i}`);
  }
}

registerAnimations({
  id:'tides', order:20, // après les modules de visiteurs : ses passages devant le stand les évitent
  plan(day, state, ctx) { setTideSeed(state.seed); return planTides(day, state, ctx); },
  draw:drawTides,
  idle(items, minute, api) { const b = items.find((it) => it.kind === 'board'); if (b) api.sprite(boardSprite(b), true); },
  flight(it, m) {
    if (it.kind === 'nets' && it.big && m > 20) return frameFlight([30, -2.5, 100], {dist:50, height:28, hold:5});
    if (it.kind === 'yacht' && m > 5 && m < 25) return frameFlight([60, -2.5, 100], {dist:45, height:20, hold:4});
    return null;
  },
});
