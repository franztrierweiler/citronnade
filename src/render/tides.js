// Marée et estran (CDC § 5, catalogue n° 150, 216, 217, 218, 235, 244). Module du registre (registry.js).
// - Modèle pur : deux basses mers par jour (période 12 h 25), décalées de 50 minutes d'un jour à l'autre ; coefficient
//   selon le cycle des vives-eaux, au plus haut le jour de la grande marée du calendrier (events.js, n° 235 et 244) ;
//   ligne du rivage shore (z, en mètres depuis le mur de la digue) : loin à marée basse, au bord du sable mouillé à marée
//   haute, au pied de la digue le jour de la marée exceptionnelle.
// - La couche de la mer (sea-layer.js) et le sol du vol (scene.js) suivent shore ; flaques et petites rivières (ESTRAN).
// - Animations d'estran à marée basse : pêcheurs aux filets (217), détecteur de métaux (216), enfants qui pataugent et
//   crabes (218), char à voile (150) ; panneau des horaires de marée (235) ; mer au pied de la digue (244).
// Générateur propre (ctx.rng) : ventes et autres animations inchangées. Ambiance pure (la grande marée est chiffrée dans events.js).
import { registerAnimations } from './registry.js';
import { summerEvents } from '../sim/events.js';
import { truthOf } from '../sim/weather.js';
import { createRng } from '../sim/rng.js';
import { frameFlight } from './drone-view.js';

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
  puddles.push({x:28, z:74, w:5, d:2.4}, {x:40, z:79, w:6.5, d:2.6}, {x:16, z:83, w:4, d:1.8}); // près du stand (enfants)
  for (const x0 of [-40, 6, 52, 118, 190, 260]) {
    const pts = []; let x = x0, w = 1.2 + r() * 1.2;
    for (let z = 64; z <= 320; z += 8) { x += (r() - 0.5) * 7 + 1.2; w = Math.min(4.5, w + r() * 0.25); pts.push([x, z, w]); }
    rivers.push(pts);
  }
  return {puddles, rivers};
})();

// ---------- animations d'estran ----------
export const TIDE_N = {nets:217, detector:216, paddle:218, yacht:150, board:235, surge:244};
export const TIDE_TX = {
  detectCoin:'Une pièce ancienne !', detectCap:'Encore une capsule…', detectRing:'Une bague ! Je la porte à la mairie.',
  kidShell:'J\'ai trouvé un coquillage !', kidCrab:'Regarde, un crabe !', kidSplash:'Elle est froide, l\'eau !',
  netsBack:'Trois kilos de crevettes !', netsBig:'Grande marée : tout le monde est là !',
  surge1:'La mer est au pied de la digue !', surge2:'Les cabines ont les pieds dans l\'eau !',
  surge3:'Je n\'avais jamais vu ça !', yacht:'Regarde le char à voile, il file !',
};
export const tideTexts = () => Object.values(TIDE_TX);
const BOARD_POS = [12.9, 0, 9.55];      // panneau des horaires de marée, près de l'escalier (x = 15)
const STAIR_FOOT = [15, -2.5, 26];      // retour des pêcheurs vers l'escalier
const COOLDOWN = 3;                     // une même animation d'ambiance ne revient pas avant 3 jours
const WALK = 0.8;                       // m par minute de jeu sur la plage (pas pressé)

const slotOf = (t) => Math.min(2, Math.floor(t / 240));
const rainy = (w, t) => !!w?.slots?.[slotOf(t)]?.rain;
/** Rivage le plus proche de la digue sur [t0, t1] (pas de 5 minutes). */
export function minShore(seed, day, t0, t1) { let s = Infinity; for (let t = t0; t <= t1; t += 5) s = Math.min(s, tideAt(seed, day, t).shore); return s; }

/** Candidats du jour (sans tirage) : {n, t, dur} si la marée et la météo le permettent. */
function windows(seed, day, w) {
  const lows = tideTimes(day, 0, -150, 900), out = [], wind = truthOf(w).wind || 0;
  for (const L of lows) {
    if (L >= -30 && L <= 240) { const t = Math.max(0, L - 110), dur = 230; out.push({n:217, t, dur}); }
    if ((L >= -60 && L <= 150) || (L >= 480 && L <= 720)) out.push({n:216, t:Math.max(0, L - 50), dur:100});
    if (L >= 120 && L <= 600 && w.slots[slotOf(L)].temp >= 20) out.push({n:218, t:L - 50, dur:100});
    if (L >= 30 && L <= 680 && wind >= 2) out.push({n:150, t:L - 40, dur:80});
  }
  return out.filter((c) => c.t + c.dur <= 840 && !rainy(w, c.t) && !rainy(w, c.t + c.dur - 1));
}
// zone de chaque animation (z le plus loin qu'elle occupe) : découverte pendant toute l'animation
const REACH = {217:118, 216:82, 218:86, 150:112};
/** Animations d'estran du jour, avant tirage : celles dont la zone reste découverte. */
export function estranCandidates(seed, day, w) {
  return windows(seed, day, w).filter((c) => minShore(seed, day, c.t, c.t + c.dur) > REACH[c.n] + 3);
}
const CHANCE = {217:0.6, 216:0.5, 218:0.6, 150:0.55};

/** Animations d'estran retenues le jour day : tirages rejoués depuis le jour 1 (générateur propre à chaque jour), pour que
 *  la règle des 3 jours tienne d'un jour à l'autre. */
function estranHistory(seed, weather, day, rngOf) {
  const last = new Map(), plans = new Map();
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
  return plans.get(day) || [];
}
const dayRng = (seed, d) => createRng(((seed | 0) * 7907 + d * 4241 + 2160) >>> 0);

const LOOKS = ['#2b4a8a', '#c0392b', '#e2a72e', '#2e7d4f', '#5a3a24', '#3b4a5a'];
/** Plan du jour : panneau (235), animations d'estran, mer au pied de la digue (244). */
export function planTides(day, state, ctx = {}) {
  const seed = state.seed, w = state.weather[day - 1], r = ctx.rng || dayRng(seed, day * 3);
  const coef = tideCoef(seed, day), big = exceptional(seed, day);
  const items = [{n:235, kind:'board', t:0, dur:1, coef, big, low:tideTimes(day, 0, -540, 900), high:tideTimes(day, 0.5, -540, 900)}];
  for (const c of estranHistory(seed, state.weather, day, (d) => dayRng(seed, d))) {
    const it = {...c, kind:{217:'nets', 216:'detector', 218:'paddle', 150:'yacht'}[c.n], ph:r()};
    if (c.n === 217) {
      const count = big ? 9 + Math.floor(r() * 4) : 2 + Math.floor(r() * 2);
      it.fishers = Array.from({length:count}, (_, i) => ({x:-20 - r() * 30 - i * 6, nx:22 + i * 4.2 + r() * 2, nz:100 + r() * 12, shirt:LOOKS[Math.floor(r() * LOOKS.length)], d:r() * 20}));
      it.big = big;
    }
    if (c.n === 216) it.finds = [0.3 + r() * 0.15, 0.65 + r() * 0.15].map((k, i) => ({k, text:i ? (r() < 0.3 ? TIDE_TX.detectRing : TIDE_TX.detectCap) : TIDE_TX.detectCoin}));
    if (c.n === 218) it.kids = 2 + Math.floor(r() * 2);
    items.push(it);
  }
  if (big) { // n° 244 : spectateurs sur la digue à la pleine mer de l'après-midi
    const hi = tideTimes(day, 0.5, 60, 780)[0];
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
const hhmm = (m) => { const h = Math.floor(9 + m / 60 + 24) % 24, mm = Math.round(((m % 60) + 60) % 60); return `${h} h ${String(mm).padStart(2, '0')}`; };

/** Panneau des horaires de marée (n° 235) : basse et pleine mer du jour, coefficient ; GRANDE MARÉE le grand jour. */
function boardSprite(it) {
  const lo = it.low.filter((m) => m >= -180 && m < 900).slice(0, 2), hi = it.high.filter((m) => m >= -180 && m < 900).slice(0, 2);
  return vspr(BOARD_POS, 1.55, 62, (g) => {
    rect(g, -1, -26, 2, 26, '#7a7f86');
    g.fillStyle = '#1f3a6e'; g.beginPath(); g.roundRect(-17, -62, 34, 38, 2); g.fill();
    rect(g, -15.5, -60.5, 31, 35, '#f4f2ec');
    g.fillStyle = '#1f3a6e'; g.font = '700 5px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MARÉES', 0, -56.5);
    g.font = '4px sans-serif'; g.fillStyle = '#26303a';
    g.fillText('Basse mer ' + lo.map(hhmm).join(' · '), 0, -50);
    g.fillText('Pleine mer ' + hi.map(hhmm).join(' · '), 0, -44);
    g.font = '700 4.4px sans-serif'; g.fillText('Coefficient ' + it.coef, 0, -37.5);
    if (it.big) { rect(g, -15.5, -33, 31, 7, '#d8312f'); g.fillStyle = '#ffffff'; g.font = '700 4.2px sans-serif'; g.fillText('GRANDE MARÉE', 0, -29.4); }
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
    const k = m / it.dur, x = 18 + k * 26 + Math.sin(m * 0.2) * 0.4, z = 70 + Math.sin(it.ph * 6) * 3;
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
  } else if (it.kind === 'surge') {
    const who = [[18.4, 9.45], [20.1, 9.5], [22.6, 9.4]];
    who.forEach(([x, z], i) => { const s = api.actor(`surge${i}`, () => A.personSprite({}, `surge${day}-${i}`)); s.pos = [x, 0, z]; s.o.back = true; api.sprite(s); });
    const say = m < 20 ? TIDE_TX.surge1 : m < 40 ? TIDE_TX.surge2 : TIDE_TX.surge3, i = m < 20 ? 0 : m < 40 ? 1 : 2;
    api.bubble([who[i][0], 2.2, who[i][1]], say, `surge${i}`);
  }
}

registerAnimations({
  id:'tides',
  plan(day, state, ctx) { setTideSeed(state.seed); return planTides(day, state, ctx); },
  draw:drawTides,
  idle(items, minute, api) { const b = items.find((it) => it.kind === 'board'); if (b) api.sprite(boardSprite(b), true); },
  flight(it, m) {
    if (it.kind === 'nets' && it.big && m > 20) return frameFlight([30, -2.5, 100], {dist:50, height:28, hold:5});
    if (it.kind === 'yacht' && m > 5 && m < 25) return frameFlight([60, -2.5, 100], {dist:45, height:20, hold:4});
    return null;
  },
});
