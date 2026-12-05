// Voiliers de la baie (module du registre, registry.js) : par beau temps et vent faible à modéré, des voiliers habitables
// au large, et près du bord des dériveurs, des catamarans de plage (type Hobie Cat, voiles à bandes de couleur) et des
// planches à voile, qui tirent des bords lentement et virent de bord au bout de chaque bord ; deux catamarans et deux
// dériveurs posés en haut de la plage, près de la cale (décor fixe, maillages légers).
// Pas sous la pluie (chaque bateau rentre avant l'averse), ni par vent fort (force 4) ; peu le matin tôt et le soir :
// les petits bateaux partent du bord de l'eau devant la cale et y reviennent, les voiliers du large apparaissent et
// s'effacent dans la brume. Jour gris : moins de bateaux. Un vol du drone cadre parfois les voiles et Le Havre au fond.
// Dessin : sprites (idle, à chaque image, hors du plafond des animations) ; appareil lent : un bateau sur deux.
// Aucun effet sur la vente. Pur pour la partie règles (fleet, poses) : testable sous Node.
import { registerAnimations } from './registry.js';
import { truthOf } from '../sim/weather.js';
import { dateOfDay } from '../sim/calendar.js';
import { isGreyDay } from '../sim/grey.js';
import { frameFlight } from './drone-view.js';
import { tideAt } from './tides.js';

export const SAILS_N = 'voiles', SAILS_FLY_N = 'voiles-vol';
export const SEA_Y = -2.55;
export const LAUNCH_X = 48;              // devant la cale, au bord de l'eau : départ et retour des petits bateaux
export const LAST = 640;                 // 19 h 40 : tout le monde est rentré
export const APPROACH = 60;              // minutes pour aller du bord à sa zone (petits bateaux) ; fondu des voiliers du large
const FADE = 8;
// types : zone (x, z), longueur d'un bord (span, m), vitesse (m par minute de jeu : lent à l'écran), nombre de base
// z : distance au rivage du moment pour les petits bateaux (la marée le déplace : tides.js), position au large pour les
// voiliers habitables (toujours à CRUISE_GAP mètres au moins du rivage)
export const KINDS = {
  cruiser:{x:[40, 420], z:[170, 420], span:[40, 90], v:[0.5, 0.9], n:5},
  dinghy:{x:[20, 260], z:[22, 80], span:[18, 35], v:[0.6, 1.1], n:4},
  hobie:{x:[20, 240], z:[16, 65], span:[25, 45], v:[0.9, 1.5], n:4},
  windsurf:{x:[10, 180], z:[8, 40], span:[20, 40], v:[1.0, 1.6], n:3},
};
export const CRUISE_GAP = 80;
export const HOBIE_SAILS = [['#e23b2e', '#f2b21a', '#2a9d8f'], ['#2f6ad0', '#f4f2ec', '#e23b2e'], ['#f2b21a', '#e87ab0', '#7a4ac0'], ['#2a9d8f', '#f2b21a', '#2f6ad0']];

const clamp01 = (k) => Math.max(0, Math.min(1, k));
const lerp = (a, b, k) => a + (b - a) * k;
const sm = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };
const pick = (r, [a, b]) => a + (b - a) * r();

/** Renseignements du jour : vent (force de la veille annoncée, vraie météo), averses par tranche, jour gris, week-end, mois. */
export function sailInfo(state, day) {
  const w = state.weather[day - 1], t = truthOf(w), d = dateOfDay(day);
  return {wind:t.wind, rain:w.slots.map((s) => !!s.rain), grey:isGreyDay(w), weekend:d.weekday === 0 || d.weekday === 6, month:d.month};
}
/** Intervalles secs [début, fin] (minutes) : tranches de 240 minutes sans averse, mises bout à bout. */
export function dryIntervals(rain) {
  const out = [];
  rain.forEach((r, i) => { if (r) return; const a = i * 240, b = (i + 1) * 240, l = out[out.length - 1]; if (l && l[1] === a) l[1] = b; else out.push([a, b]); });
  return out;
}
/** Part de la flotte selon le vent (0 par vent fort) et le temps. */
export function fleetScale(info) {
  if (info.wind >= 4) return 0;
  const base = info.wind <= 1 ? 0.6 : info.wind === 2 ? 1 : 0.9;
  return base * (info.grey ? 0.4 : 1) * (info.weekend ? 1.15 : 1) * (info.month === 8 ? 1.1 : 1);
}

/** Bateaux du jour : [{kind, x0, z0, span, v, phase, from, to, look}] ; from/to : sortie en mer (minutes), dans un
 *  intervalle sec, au plus tard LAST ; départs surtout en fin de matinée et l'après-midi. */
export function sailFleet(info, r) {
  const k = fleetScale(info), dry = dryIntervals(info.rain), out = [];
  if (!k || !dry.length) return out;
  for (const [kind, K] of Object.entries(KINDS)) {
    const n = Math.round(K.n * k * (kind === 'windsurf' && info.wind <= 1 ? 0.3 : 1));
    for (let i = 0; i < n; i++) {
      const from = Math.round(15 + 300 * r() ** 0.85), stay = 150 + 250 * r();
      const b = {kind, x0:pick(r, K.x), z0:pick(r, K.z), span:pick(r, K.span), v:pick(r, K.v), phase:r(), from, to:Math.round(from + stay), look:Math.floor(r() * 1000)};
      const iv = dry.find(([a, e]) => from >= a && from < e);
      if (!iv) continue;
      b.to = Math.min(b.to, iv[1] - (iv[1] < 720 ? 10 : 0), LAST);
      if (b.to - b.from >= 60) out.push(b);
    }
  }
  return out;
}
/** Bateaux en mer à la minute m. */
export const sailingAt = (fleet, m) => fleet.filter((b) => m >= b.from && m < b.to);

// position sur la zone : bords de span mètres le long de la côte (x), virement au bout de chaque bord
function lane(b, m, shore) {
  const s = (m - b.from) * b.v + b.phase * 2 * b.span, u = (s % (2 * b.span)) / b.span, along = u < 1 ? u : 2 - u;
  const turn = Math.min(u, Math.abs(1 - u), 2 - u) * b.span; // mètres jusqu'au virement le plus proche
  const z0 = b.kind === 'cruiser' ? Math.max(b.z0, shore + CRUISE_GAP) : shore + b.z0;
  return {x:b.x0 + (along - 0.5) * b.span, z:z0 + 2 * Math.sin((m - b.from) * 0.05 + b.phase * 6), dir:u < 1 ? 1 : -1, tack:clamp01(1 - turn / 2.5)};
}
/** Pose à la minute m, ou null hors de la sortie : {x, z, dir (+1 vers l'est), tack (0 à 1 : virement de bord en cours),
 *  alpha (fondu des voiliers du large)} ; shore : rivage du moment (z, marée). Petits bateaux : du bord de l'eau devant
 *  la cale à leur zone, et retour. */
export function boatPose(b, m, shore = 73) {
  if (m < b.from || m >= b.to) return null;
  const L = lane(b, m, shore);
  if (b.kind === 'cruiser') return {...L, alpha:clamp01(Math.min(m - b.from, b.to - m) / FADE)};
  const k = sm(Math.min(m - b.from, b.to - m) / APPROACH);
  if (k >= 1) return {...L, alpha:1};
  const at = (t) => { const q = lane(b, t, shore), kk = sm(Math.min(t - b.from, b.to - t) / APPROACH); return [lerp(LAUNCH_X, q.x, kk), lerp(shore + 1.5, q.z, kk)]; };
  const [x, z] = at(m), [x2] = at(m + 0.3);
  return {x, z, dir:Math.abs(x2 - x) > 1e-4 ? Math.sign(x2 - x) : L.dir, tack:0, alpha:1};
}

/** Plan du jour : un item de décor (flotte, dessinée par idle) et, certains jours de belle flotte, un vol du drone. */
export function planSails(day, state, ctx) {
  const info = sailInfo(state, day), r = ctx.rng, fleet = sailFleet(info, r), out = [];
  if (!fleet.length) return out;
  out.push({n:SAILS_N, kind:'decor', t:0, dur:LAST, fleet, seed:state.seed, day});
  const roll = r(), t = 150 + Math.floor(r() * 240);
  if (fleet.length >= 8 && roll < 0.3 && sailingAt(fleet, t).length >= 6) out.push({n:SAILS_FLY_N, kind:'decor', t, dur:20});
  return out;
}

// ---------- dessin (sprites ; P, poly, ell, rrect : moteur, globaux lus seulement à l'appel) ----------
// 1 unité de dessin = 0,2 m (h = px × 0,2)
const U = 0.2;
const spr = (pos, px, draw) => ({pos, px, h:px * U, draw, bias:0.2});
function wake(g, w, dir) { g.fillStyle = 'rgba(240,248,252,0.75)'; g.fillRect(dir > 0 ? -w * 2.2 : w * 0.6, -0.6, w * 1.6, 0.8); }
function sailTri(g, top, foot, aft, col) { poly(g, [[0.6, -top], [0.6, -foot], [aft, -foot]], col); }
const ART = {
  cruiser(g, b, p) { // voilier habitable : coque, grand-voile et génois blancs
    const hull = b.look % 3 === 0 ? '#1f3a6e' : '#f4f2ec';
    wake(g, 22, p.dir); g.scale(p.dir * (0.35 + 0.65 * (1 - p.tack)), 1); g.rotate(-0.06);
    poly(g, [[-25, -6], [27, -6], [22, 0], [-21, 0]], hull); P(g, -25, -6.8, 52, 1, hull === '#f4f2ec' ? '#2a4a7a' : '#f4f2ec'); P(g, -8, -9, 12, 3, '#e8e6e0');
    P(g, -0.6, -66, 1.2, 60, '#7a7f86');
    const aft = -22 * (1 - p.tack); sailTri(g, 64, 9, aft, '#fbfbf8'); poly(g, [[1.2, -60], [24 * (1 - p.tack) + 2, -7], [2, -7]], '#eeeeea');
  },
  dinghy(g, b, p) { // dériveur (type Laser) : coque blanche, voile blanche ou rouge, barreur au rappel
    const sail = b.look % 4 === 1 ? '#e8463a' : '#fbfbf8';
    wake(g, 10, p.dir); g.scale(p.dir * (0.35 + 0.65 * (1 - p.tack)), 1); g.rotate(-0.12 * (1 - p.tack));
    poly(g, [[-11, -2.6], [11, -2.6], [9, 0], [-9, 0]], '#f4f2ec'); P(g, -11, -3, 22, 0.6, '#2a6fb5');
    P(g, -0.4, -34, 0.8, 31, '#8a8f96'); sailTri(g, 33, 5, -13 * (1 - p.tack), sail);
    if (b.look % 4 === 1) P(g, -5, -20, 3, 2, '#ffffff'); else ell(g, -4, -19, 1.6, 1.2, '#e23b2e');
    ell(g, 7, -5.2, 1.6, 2.2, '#2b3046'); ell(g, 8, -8, 1.3, 1.3, '#e0ac85'); // barreur
  },
  hobie(g, b, p) { // catamaran de plage : deux coques, trampoline, grand-voile à bandes de couleur et foc
    const cols = HOBIE_SAILS[b.look % HOBIE_SAILS.length], fly = (b.look % 5 === 0) && !p.tack ? 0.14 : 0; // une coque en l'air
    wake(g, 13, p.dir); g.scale(p.dir * (0.35 + 0.65 * (1 - p.tack)), 1); g.rotate(-0.05 - fly);
    poly(g, [[-13, -3], [13, -3.4], [11, 0], [-12, 0]], '#f4f2ec'); P(g, -12, -4.4, 24, 1.2, '#3a3f48');
    P(g, -0.4, -44, 0.8, 41, '#9aa0a6');
    const aft = -14 * (1 - p.tack);
    for (let i = 0; i < 3; i++) { const t0 = 43 - i * 12.5, t1 = t0 - 12.5, k0 = (43 - t0) / 38, k1 = (43 - t1) / 38;
      poly(g, [[0.6, -t0], [0.6, -t1], [aft * k1, -t1], [aft * k0, -t0]], cols[i]); }
    poly(g, [[1.4, -36], [13 * (1 - p.tack) + 1.5, -5], [1.6, -5]], cols[(b.look >> 2) % 3]);
    ell(g, -6, -6.5, 1.4, 2, '#2b3046'); ell(g, -6, -9, 1.2, 1.2, '#e0ac85');
  },
  windsurf(g, b, p) { // planche à voile : planche, mât, voile colorée, véliplanchiste
    const col = ['#e23b2e', '#f2b21a', '#2a9d8f', '#7a4ac0'][b.look % 4];
    wake(g, 6, p.dir); g.scale(p.dir * (0.35 + 0.65 * (1 - p.tack)), 1); g.rotate(-0.1);
    rrect(g, -7, -1.4, 14, 1.6, 0.8, '#f2f2f2');
    poly(g, [[0.5, -24], [0.5, -2], [-8 * (1 - p.tack) - 0.8, -4]], col); poly(g, [[0.5, -24], [0.5, -15], [-3, -15.5]], '#ffffffaa');
    P(g, -0.3, -24, 0.6, 22, '#555a62'); ell(g, 2.4, -8, 1.1, 2.4, '#2a6fb5'); ell(g, 2.6, -11.4, 1.2, 1.2, '#f2c7a5');
  },
};
const PX = {cruiser:70, dinghy:36, hobie:46, windsurf:26};
/** Sprite d'un bateau à sa pose. */
export function boatSprite(b, p) {
  const f = ART[b.kind];
  return spr([p.x, SEA_Y, p.z], PX[b.kind], (g) => { if (p.alpha < 1) g.globalAlpha *= p.alpha; f(g, b, p); });
}
function idleSails(items, minute, api) {
  const it = items.find((x) => x.n === SAILS_N); if (!it || minute >= it.t + it.dur) return;
  const lite = api.lite?.();
  const shore = tideAt(it.seed, it.day, minute).shore;
  it.fleet.forEach((b, i) => { if (lite && i % 2) return; const p = boatPose(b, minute, shore); if (p) api.sprite(boatSprite(b, p)); });
}

// ---------- bateaux posés en haut de la plage (décor fixe) ----------
export const BEACHED = [
  {kind:'hobie', x:39.4, z:27.5, cols:HOBIE_SAILS[0]}, {kind:'hobie', x:42.8, z:28.2, cols:HOBIE_SAILS[1]},
  {kind:'dinghy', x:45.4, z:27.0, col:'#f4f2ec'}, {kind:'dinghy', x:38.6, z:33.6, col:'#2a6fb5'},
];
const tri = (a, b, c, col) => ({verts:[a, b, c], faces:[{i:[0, 1, 2], c:col}]});
/** Maillages des bateaux posés sur le sable, étrave vers la mer (z) : catamarans (deux coques, trampoline, mât, voile
 *  ferlée à bandes), dériveurs (coque, mât, voile roulée). */
export function beachedMeshes(T) {
  const y = -2.5, out = [];
  const hull = (x, z0, z1, w, h, col) => T.prism([[x - w / 2, y + h], [x, y + 0.04], [x + w / 2, y + h]], z0, z1, col);
  for (const b of BEACHED) {
    if (b.kind === 'hobie') {
      out.push(hull(b.x - 1.05, b.z, b.z + 5, 0.42, 0.5, '#f4f2ec'), hull(b.x + 1.05, b.z, b.z + 5, 0.42, 0.5, '#f4f2ec'));
      out.push(T.box([b.x - 1.05, y + 0.5, b.z + 1.2], [b.x + 1.05, y + 0.56, b.z + 3.6], '#3a3f48'));
      out.push(T.box([b.x - 0.05, y + 0.56, b.z + 3.2], [b.x + 0.05, y + 8.4, b.z + 3.3], '#9aa0a6'));
      const y0 = y + 1.0, y1 = y + 8.2, zm = b.z + 3.32, aft = (t) => zm - 2.6 * (1 - (t - y0) / (y1 - y0)); // grand-voile hissée, trois bandes
      b.cols.forEach((c, i) => { const ta = y0 + (y1 - y0) * i / 3, tb = y0 + (y1 - y0) * (i + 1) / 3;
        out.push(i < 2 ? {verts:[[b.x, ta, zm], [b.x, tb, zm], [b.x, tb, aft(tb)], [b.x, ta, aft(ta)]], faces:[{i:[0, 1, 2, 3], c}]} : tri([b.x, ta, zm], [b.x, tb, zm], [b.x, ta, aft(ta)], c)); });
      out.push(T.box([b.x - 0.04, y + 0.9, b.z + 1.0], [b.x + 0.04, y + 1.0, b.z + 3.3], '#9aa0a6'));
    } else {
      out.push(hull(b.x, b.z, b.z + 4.2, 1.3, 0.45, b.col), T.box([b.x - 0.6, y + 0.45, b.z + 0.2], [b.x + 0.6, y + 0.5, b.z + 4.0], '#e8e6e0'));
      out.push(T.box([b.x - 0.05, y + 0.5, b.z + 2.9], [b.x + 0.05, y + 6.3, b.z + 3.0], '#8a8f96'), T.box([b.x - 0.12, y + 1.0, b.z + 2.82], [b.x + 0.12, y + 5.6, b.z + 3.08], '#fbfbf8'));
    }
  }
  return out;
}

/** Vol du drone : depuis la plage, regard vers le nord-nord-est (Le Havre), les voiles au premier plan. */
export function sailsFlight(it) {
  if (it.n !== SAILS_FLY_N) return null;
  return frameFlight([124, 4, 162], {from:[2, 13, 44], hold:6, fov:46, kind:'voiles'}); // regard vers Le Havre dessiné (cap ≈ 46°, havre.js HAVRE_TURN)
}

registerAnimations({id:'sails', plan:planSails, idle:idleSails, decor:beachedMeshes, flight:sailsFlight});
