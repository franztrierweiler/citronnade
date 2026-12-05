// V3, tâche A10 : catalogue « plage et mer » (section K), « Villers-sur-Mer et ses repères » (section L) et vues spéciales (H).
// Module du registre (registry.js) : générateur propre (ventes et autres animations inchangées), aucun effet sur la demande :
// les effets du catalogue (demande +/−) sont de l'ambiance pure, pour ne pas toucher à l'équilibre (voir cdc/animations-passants.md).
// Fréquence : chaque animation d'ambiance a ses jours, tirés une fois d'après la graine (jamais deux jours de suite à moins de
// 3 jours d'écart) ; au plus MAX_PER_DAY animations de ce module par jour.
// Minute 0 = 9 h ; tranches de 240 minutes (9–13, 13–17, 17–21).
import { BUB as READ_BUB } from '../lecture.js';
import { createRng } from '../sim/rng.js';
import { registerAnimations, strHash } from './registry.js';
import { groupsFor, servedAt, stepsFor, startFor } from './group-sale.js';
import { truthOf, asDrawn, keepReal } from '../sim/weather.js';
import { dateOfDay } from '../sim/calendar.js';
import { isGreyDay } from '../sim/grey.js';
import { hillY } from './town.js';
import { frameFlight } from './drone-view.js';
import { groundY, RAMP, SWEEP, SWEEP_V, sweepDur } from './east.js';
import { eastMeshes } from './east-art.js';
import { drawBoat, flankText, cabinPilot, BOATS } from './boat3d.js';
import { WEDDING_CARS, weddingPose, weddingMeshes, weddingDecals } from './wedding.js';
import { sweeperPose as sweeper3dPose, sweeperMeshes, sweeperDecals } from './sweeper3d.js';
import { farFrom } from './vehicle-kit.js';

export const SAND = -2.5;
export const MIN_GAP = 3, MAX_PER_DAY = 4, BUB = READ_BUB; // BUB : src/lecture.js
export const MERIDIAN_X = 18, SIGN_AT = [-6, 8.4], KIOSK_AT = [34, 3.6];

// répliques (aussi dans PHRASES.plage de phrases.js : test/catalog-beach.test.js vérifie l'identité)
export const TX = {
  seal:['Un phoque ! Là, au large !', 'Regarde, il nous regarde !', 'Maman, c\'est un chien de mer ?'],
  jelly:['Elle bouge encore, la méduse ?', 'Ne la touche pas avec les doigts !'],
  club:['On a nos bracelets, regarde !', 'En rang par deux, les enfants !'],
  castle:['Le jury passe à la tour de gauche !', 'Ce château a de vraies douves !', 'Mon château a même un pont-levis !', 'Je donne un dix sur dix à celui-là.'],
  swimmer:['Brrr… Elle est glacée, cette eau !', 'Vite, une citronnade bien fraîche !', 'Tiens, enroule-toi dans ta serviette !'],
  tooth:['Regarde ! Une dent de crocodile fossile !', 'Elle a des millions d\'années, non ?'],
  line:['C\'est quoi, la ligne par terre ?', 'C\'est le méridien de Greenwich !', 'Il passe aussi sous mon lit !'],
  tourists:['Un sourire, la mer derrière !', 'Villers-sur-Mer, on y est enfin !'],
  meridian:['Ici, c\'est le méridien zéro, tu sais.', 'Arrête, tu inventes encore !', 'Si, regarde la ligne par terre !',
    'Hop ! Je saute à l\'hémisphère ouest !', 'Et hop, retour à l\'est !'],
  market:['Un panier de tomates, deux melons…', 'Les cerises du marché sont superbes !'],
  gardener:['Bonjour Camille ! Ça pousse bien !', 'Bonjour ! Elles sont magnifiques !'],
  sweeper:['Pardon, je soulève mes sacs !'],
  dog:['Rapporte, Biscotte ! Rapporte !'],
  cabin:['Où est la glacière ?', 'Les chaises, les enfants !'],
  plagiste:['Les parasols sont prêts, bonne journée !'],
  kite:['Il vole ! Mon poisson vole !'],
  photo:['Encore une minute, la lumière est belle.'],
  swim:['Allez, tout le monde à l\'eau !'],
  duck:['Ma bouée ! Rattrapez ma bouée !'],
  vendor:['Chauds, les beignets ! Chauds !', 'Beignets tout frais, un euro !'],
  life:['Maman, regarde mon trou !', 'À toi le frisbee !', 'Elle est bonne, l\'eau !', 'Je creuse jusqu\'en Chine !'],
  tractor:['Le tracteur ramasse les cailloux.'],
};
export const catalogTexts = () => Object.values(TX).flat();

// ---------- outils ----------
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const lerp = (a, b, k) => a + (b - a) * clamp01(k);
const sm = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };
const spr = (pos, px, h, draw, bias) => ({pos, px, h, draw, bias});
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Point à la fraction k du chemin (liste de [x, z]) ; renvoie aussi le sens de marche en x. */
export function pathAt(pts, k) {
  const L = []; let tot = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
  let d = clamp01(k) * tot;
  for (let i = 0; i < L.length; i++) {
    if (d <= L[i] || i === L.length - 1) { const u = L[i] ? d / L[i] : 0; return {x:lerp(pts[i][0], pts[i + 1][0], u), z:lerp(pts[i][1], pts[i + 1][1], u), dir:Math.sign(pts[i + 1][0] - pts[i][0])}; }
    d -= L[i];
  }
  return {x:pts[0][0], z:pts[0][1], dir:1};
}
const person = (api, key, look, x, y, z, walk = false) => {
  const s = api.actor(key, () => api.art.personSprite(look, key));
  s.pos = [x, y, z]; s.o.walk = walk; api.sprite(s); return s;
};
const say = (api, s, text, who) => { if (s) api.bubble([s.pos[0], s.pos[1] + s.h + 0.35, s.pos[2]], text, who); };
const KID = {h:28}, ADULT = {};
// moteur poly3d : T est une constante globale de monde3d.js (pas une propriété de globalThis dans le navigateur)
const engineT = () => (typeof T === 'undefined' ? null : T);

// ---------- dessins (sprites 2D ; P, ell, poly, rrect : moteurs globaux, lus seulement à l'appel) ----------
const parasolSpr = (pos, col, open) => spr(pos, 26, 2.2, (g) => {
  P(g, -0.4, -22, 0.8, 22, '#e8e2d2');
  if (open) { poly(g, [[-13, -17], [0, -26], [13, -17]], col); poly(g, [[-4.5, -17], [0, -26], [4.5, -17]], '#ffffff'); P(g, -13, -17.4, 26, 0.8, '#00000022'); }
  else poly(g, [[-1.6, -20], [0, -26], [1.6, -20]], col);
}, 0.3);
const deckSpr = (pos, col) => spr(pos, 8, 0.7, (g) => { poly(g, [[-6, -1], [4, -1], [6, -5], [4.5, -7], [3, -3.5], [-6, -3]], col); P(g, -6, -1, 1, 1, '#888'); }, 0.2);
const castleSpr = (pos, k) => spr(pos, 14, 0.55 * k, (g) => {
  P(g, -6, -4, 12, 4, '#d8bf8a'); P(g, -4, -8, 8, 4, '#d1b57d'); P(g, -5, -10, 2, 2, '#d1b57d'); P(g, -1, -11, 2, 3, '#d1b57d'); P(g, 3, -10, 2, 2, '#d1b57d');
  P(g, 0, -15, 0.6, 5, '#6b5a3a'); poly(g, [[0.6, -15], [3.2, -14], [0.6, -13]], '#d8312f');
}, 0.4);
const jellySpr = (pos) => spr(pos, 6, 0.16, (g) => { ell(g, 0, -2, 3, 2, '#c6d9ee'); ell(g, 0, -2.5, 1.8, 1, '#e6f0fa'); P(g, -1.5, -0.4, 0.5, 0.5, '#a9bfd6'); P(g, 1, -0.4, 0.5, 0.5, '#a9bfd6'); }, 0.1);
const sealSpr = (pos, up) => spr(pos, 9, 0.55, (g) => {
  ell(g, 0, -1.2, 4.2, 1.2, '#5a6a78');
  if (up > 0) { ell(g, 0, -4 * up - 1, 2.4, 2.2, '#6b7a86'); ell(g, 1.6, -4 * up - 0.7, 1.1, 0.9, '#8a96a0'); P(g, 1.8, -4 * up - 1.4, 0.7, 0.7, '#111'); P(g, 2.4, -4 * up - 0.4, 2, 0.4, '#dddddd'); }
}, 0.3);
const duckSpr = (pos, roll) => spr(pos, 12, 0.7, (g) => {
  g.save(); g.translate(0, -6); g.rotate(roll); ell(g, 0, 0, 5, 4.5, '#f6d22a'); ell(g, 3, -4, 2.6, 2.4, '#f6d22a'); P(g, 5, -4, 2.2, 1, '#e8872a'); P(g, 3.6, -5, 0.8, 0.8, '#111'); ell(g, 0, 0.5, 5.2, 1.4, '#ffffff66'); g.restore();
}, 0.3);
const fishKiteSpr = (pos, wag) => spr(pos, 24, 1.6, (g) => {
  g.save(); g.rotate(Math.sin(wag) * 0.18); ell(g, 0, -12, 8, 4.2, '#2fa0d8'); poly(g, [[-7, -12], [-13, -17], [-13, -7]], '#e8872a'); P(g, 3, -13.5, 1, 1, '#fff'); P(g, -1, -15, 4, 1, '#f2c81a'); P(g, -3, -9, 6, 1, '#ffffff'); g.restore();
}, 0.1);
const ferrySpr = (pos) => spr(pos, 60, 22, (g) => {
  poly(g, [[-30, -6], [30, -6], [27, 0], [-27, 0]], '#1f3a6e'); P(g, -30, -9, 60, 3, '#f4f2ec'); P(g, -22, -16, 42, 7, '#f4f2ec');
  for (let x = -20; x < 18; x += 5) P(g, x, -14, 3, 2, '#3a5a7a'); P(g, 6, -22, 6, 6, '#d8312f'); P(g, 6, -19, 6, 1.5, '#f4f2ec');
}, 0.1);
const fishingBoatSpr = (pos) => spr(pos, 34, 7, (g) => {
  poly(g, [[-16, -5], [16, -5], [12, 0], [-12, 0]], '#2a5ea0'); P(g, -16, -6, 32, 1.2, '#f4f2ec'); P(g, -4, -13, 8, 7, '#f4f2ec'); P(g, -3, -12, 3, 2, '#3a5a7a');
  P(g, 7, -20, 0.8, 15, '#6b5a3a'); P(g, -10, -18, 0.8, 13, '#6b5a3a');
}, 0.1);
const kiteSurfSpr = (pos, lift) => spr(pos, 30, 5, (g) => {
  g.save(); g.translate(0, -8 - 14 * lift); g.rotate(0.2); poly(g, [[-12, 0], [0, -6], [12, 0], [0, -2]], '#e8352f'); poly(g, [[-12, 0], [0, -2], [12, 0], [0, -1]], '#f2c81a'); g.restore();
  g.strokeStyle = '#ffffff'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, -8 - 14 * lift); g.lineTo(0, -5 - 5 * lift); g.stroke();
  P(g, -1, -5 - 5 * lift, 2, 3.5, '#2b3046'); ell(g, 0, -6.5 - 5 * lift, 1.2, 1.2, '#e0ac85'); P(g, -4, -1.5 - 4 * lift, 8, 0.8, '#d8312f');
}, 0.3);
const tripodSpr = (pos) => spr(pos, 16, 1.4, (g) => {
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -11); g.lineTo(-4, 0); g.moveTo(0, -11); g.lineTo(4, 0); g.moveTo(0, -11); g.lineTo(0, 0); g.stroke();
  P(g, -2.2, -14, 4.4, 3, '#222222'); P(g, 1, -13.4, 2.6, 1.6, '#556677'); }, 0.2);
const stickSpr = (pos) => spr(pos, 8, 0.45, (g) => { g.strokeStyle = '#7a5a3a'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-3, -1); g.lineTo(3, -6); g.stroke(); }, 0.2);
const wateringSpr = (pos) => spr(pos, 8, 0.3, (g) => { P(g, -3, -5, 5, 4, '#2e9d5a'); P(g, 2, -6, 3, 0.8, '#2e9d5a'); P(g, -3.5, -7, 6, 0.6, '#2e9d5a'); P(g, 5, -6, 0.8, 1.5, '#7ac8f0'); }, 0.2);
const carSpr = (pos, flip, col, ribbons) => spr(pos, 44, 1.5, (g) => {
  if (flip) g.scale(-1, 1);
  rrect(g, -20, -10, 40, 6, 2, col); rrect(g, -11, -17, 22, 8, 3, col); P(g, -9, -16, 8, 6, '#9ec4e0'); P(g, 1, -16, 8, 6, '#9ec4e0');
  for (const wx of [-12, 12]) { ell(g, wx, -4, 4.2, 4.2, '#1d1d1d'); ell(g, wx, -4, 2, 2, '#bbbbbb'); }
  if (ribbons) { P(g, -20, -12, 40, 0.8, '#ffffff'); for (let x = -18; x < 18; x += 6) { P(g, x, -13, 1, 3, '#e87ab0'); } }
}, 0.4);
const sweeperSpr = (pos, spray) => spr(pos, 52, 2.6, (g) => {
  rrect(g, -24, -18, 34, 12, 2, '#f08a1c'); rrect(g, 10, -14, 14, 8, 2, '#d8d8d8'); P(g, 14, -13, 7, 4, '#9ec4e0'); P(g, -24, -8, 48, 1.2, '#444');
  for (const wx of [-14, 0, 17]) { ell(g, wx, -4, 4, 4, '#1d1d1d'); ell(g, wx, -4, 1.8, 1.8, '#bbb'); }
  P(g, -6, -22, 10, 4, '#f2c81a'); if (spray) for (let i = 0; i < 6; i++) P(g, 24 + i * 1.5, -3 + (i % 2), 1, 1, '#9ad2f0');
}, 0.4);
const musicNote = (g, x, y, c) => { ell(g, x, y, 1.1, 0.8, c); P(g, x + 0.9, y - 4, 0.5, 4, c); P(g, x + 0.9, y - 4, 2, 0.6, c); };

// ---------- animations ----------
// ok(info) : le jour convient ; p : chance par jour convenable ; win : début possible (minutes) ; dur : durée ; params(r, info) : tirages du plan
const fineDay = (i) => i.fine;
const DEFS = [
  {n:142, ok:() => true, p:1, win:[0, 1], dur:40, params:() => ({})}, // tracteur cribleur, chaque matin (coordonné avec east.js au plan)
  {n:'plage', ok:() => true, p:1, win:[0, 0], dur:840, params:(r, i) => lifeParams(r, i)},
  {n:99, ok:(i) => i.stand >= 4 && !i.grey, p:0.5, win:[240, 400], dur:30, params:(r) => ({side:r() < 0.5 ? -1 : 1})},
  {n:146, ok:(i) => i.month === 8 && i.weekend && i.fine, p:0.7, win:[270, 330], dur:100, params:(r) => ({x0:8 + Math.floor(r() * 6)})},
  {n:147, ok:fineDay, p:0.07, win:[60, 420], dur:28, params:(r) => ({x:10 + r() * 30, z:108 + r() * 14})},
  {n:148, ok:(i) => i.prevWind >= 3 && !i.rainy, p:0.8, win:[0, 60], dur:90, params:(r) => ({x:6 + r() * 24})},
  {n:149, ok:(i) => i.wind >= 2 && fineDay(i), p:0.4, win:[120, 400], dur:44, params:(r) => ({x0:-30 + r() * 20, z:118 + r() * 25})},
  {n:151, ok:fineDay, p:0.3, win:[5, 60], dur:30, params:(r) => ({x:4 + r() * 18})},
  {n:153, ok:(i) => !i.rainy, p:0.18, win:[40, 400], dur:130, params:(r) => ({z:210 + r() * 30, dir:r() < 0.5 ? 1 : -1})},
  {n:154, ok:(i) => !i.rainy, p:0.3, win:[150, 190], dur:70, params:(r) => ({z:120 + r() * 20, x:-10 + r() * 40})},
  {n:155, ok:(i) => i.wind >= 2 && i.wind <= 3 && fineDay(i), p:0.35, win:[90, 380], dur:70, params:(r) => ({x:14 + r() * 14, z:34 + r() * 10})},
  {n:156, ok:(i) => !i.slots[2].rain, p:0.3, win:[600, 660], dur:50, params:(r) => ({x:10 + r() * 10})},
  {n:157, ok:(i) => i.maxTemp >= 22 && fineDay(i), p:0.3, win:[90, 330], dur:44, params:() => ({})},
  {n:158, ok:(i) => !i.slots[1].rain && i.slots[1].temp > 32, p:1, win:[250, 252], dur:180, params:() => ({})},
  {n:159, ok:(i) => i.wind >= 3, p:0.5, win:[60, 500], dur:30, params:(r) => ({x:6 + r() * 8, dir:r() < 0.5 ? 1 : -1})},
  {n:160, ok:(i) => !i.slots[0].rain, p:0.3, win:[10, 120], dur:50, params:(r) => ({x:8 + r() * 24})},
  {n:161, ok:(i) => !i.slots[0].rain, p:0.35, win:[5, 45], dur:40, params:(r, i) => ({cab:Math.floor(r() * 7) * 2 + 2, col:Math.floor(r() * 4)})},
  {n:163, ok:(i) => !i.slots[0].rain, p:0.25, win:[10, 100], dur:70, params:() => ({})},
  {n:164, ok:(i) => !i.rainy, p:0.08, win:[40, 500], dur:0, params:() => ({})},
  {n:276, ok:(i) => !i.rainy, p:0.1, win:[40, 500], dur:0, params:() => ({})},
  {n:165, ok:(i) => (i.weekday === 2 || i.weekday === 6) && !i.slots[0].rain, p:1, win:[10, 90], dur:75, params:(r) => ({k:Math.floor(r() * 3)})},
  {n:166, ok:(i) => !i.slots[1].rain && !i.slots[2].rain, p:0.3, win:[450, 510], dur:60, params:() => ({})},
  {n:167, ok:(i) => i.month === 8 && !i.slots[2].rain && !i.grey, p:0.4, win:[700, 740], dur:100, params:() => ({})},
  {n:168, ok:(i) => !i.slots[0].rain, p:0.3, win:[20, 90], dur:55, params:() => ({})},
  {n:169, ok:(i) => i.weekday === 6 && !i.slots[1].rain, p:0.6, win:[60, 400], dur:30, params:(r) => ({dir:r() < 0.5 ? 1 : -1})},
  {n:175, ok:(i) => !i.rainy, p:0.3, win:[60, 460], dur:34, params:() => ({})},
  {n:176, ok:(i) => !i.rainy, p:0.25, win:[40, 500], dur:26, params:() => ({})},
  {n:177, ok:(i) => !i.rainy, p:0.25, win:[40, 500], dur:34, params:() => ({})},
  {n:179, ok:(i) => !i.slots[0].rain, p:0.3, win:[5, 60], dur:40, params:() => ({})},
  {n:180, ok:(i) => !i.slots[0].rain, p:0.3, win:[0, 12], dur:28, params:() => ({})},
  {n:215, ok:(i) => !i.slots[0].rain, p:1, win:[0, 1], dur:700, params:(r) => ({col:Math.floor(r() * 3)})},
];
export const CATALOG_N = DEFS.map((d) => d.n).filter((n) => typeof n === 'number');

/** Renseignements du jour pour les conditions. */
export function dayInfo(state, day) {
  const w = state.weather[day - 1], d = dateOfDay(day), t = truthOf(w), prev = day > 1 ? truthOf(state.weather[day - 2]) : null;
  const rainy = w.slots.some((s) => s.rain), grey = isGreyDay(w);
  return {day, month:d.month, weekday:d.weekday, weekend:d.weekday === 0 || d.weekday === 6, slots:w.slots, rainy, grey, fine:!rainy && !grey,
    wind:t.wind, sea:t.sea, prevWind:prev ? prev.wind : 0, maxTemp:Math.max(...w.slots.map((s) => s.temp)), stand:state.equipment?.stand ?? 0};
}
/** Jours d'une animation : tirés une fois par partie (graine), au moins MIN_GAP jours entre deux, sauf pour celles qui reviennent chaque jour convenable. */
export function catalogDays(def, state) {
  const r = createRng((Math.imul(state.seed | 0, 0x9e3779b1) ^ strHash('catalog-beach') ^ Math.imul(def.n, 0x85ebca77)) >>> 0), out = [];
  const drawn = {...state, weather:asDrawn(state.weather)}; // météo tirée (14 juillet fixé) : l'écart entre deux jours reste celui d'avant
  for (let d = 1; d <= state.weather.length; d++) {
    const roll = r(); // tirage consommé chaque jour : indépendant des conditions des autres jours
    if (!def.ok(dayInfo(drawn, d)) || roll >= def.p) continue;
    if (def.p < 1 && out.length && d - out[out.length - 1] < MIN_GAP) continue;
    out.push(d);
  }
  return keepReal(out, (d) => def.ok(dayInfo(state, d)));
}
const daysCache = new WeakMap();
function daysOf(def, state) {
  let m = daysCache.get(state.weather); if (!m) daysCache.set(state.weather, m = new Map());
  const key = `${state.seed}:${def.n}:${state.equipment?.stand ?? 0}`;
  if (!m.has(key)) m.set(key, new Set(catalogDays(def, state)));
  return m.get(key);
}

/** Animations de ce module un jour donné : [{n, kind:'catalog', t, dur, …}] (tirage de ctx.rng, une fois par jour). */
export function planCatalog(day, state, ctx) {
  const info = dayInfo(state, day), r = ctx.rng, got = [];
  for (const def of DEFS) {
    if (def.n === 157 || !daysOf(def, state).has(day)) continue; // n° 157 : vente planifiée par la simulation (plus bas)
    const t = def.win[0] + Math.floor(r() * (def.win[1] - def.win[0] + 1)), it = {n:def.n, kind:'catalog', t, dur:def.dur, ...def.params(r, info)};
    got.push(it);
  }
  // trop d'animations : on garde les chaque-jour (parasols du plagiste, marché), puis les premières tirées
  const daily = got.filter((it) => [215, 165, 158, 142, 'plage'].includes(it.n)), others = got.filter((it) => !daily.includes(it));
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const kept = [...daily, ...others.slice(0, Math.max(0, MAX_PER_DAY - daily.length))];
  const tr = kept.find((it) => it.n === 142);
  // le tracteur du matin passe chaque jour à 9 h ; le bout est (east.js) attend son retour pour prendre la cale (SWEEP_END)
  if (tr) { tr.dur = Math.ceil(tractorDur()); tr.t = 0; }
  const [ia, ib] = ctx.invite ?? [0, 0]; // partie d'un jour gris (anims.js) : créneau réservé, Camille absente
  const gone = new Set();
  for (const it of kept) { // une visite au stand : un visiteur à la fois, place réservée ; pas après la fermeture ni pendant la partie
    if (it.n === 164 || it.n === 157 || it.n === 276) { it.steps = it.n === 164 ? [{who:'v', text:TX.tooth[0]}, {who:'c', text:TX.tooth[1]}]
        : it.n === 276 ? [{who:'v', text:TX.line[0]}, {who:'c', text:TX.line[1]}, {who:'c', text:TX.line[2]}] : [{who:'v', text:TX.swimmer[1]}, {who:'c', text:TX.swimmer[2]}];
      const walk = it.n === 157 ? 22 : 0; it.visit = ctx.visitDur(it.steps); it.walk = walk; it.dur = walk + it.visit + 10; it.t = ctx.reserve(it.t, it.dur);
      if (it.t + it.dur > (ctx.CLOSE ?? 720) - 10 || (it.t < ib && it.t + it.dur > ia)) gone.add(it); }
  }
  const res = gone.size ? kept.filter((it) => !gone.has(it)) : kept;
  // n° 157 : le nageur achète vraiment (src/sim/groups.js) ; jour, minute et quantité de la simulation, la réponse de
  // Camille tombe à la vente ; place au stand réservée d'avance (anims.js)
  for (const g of groupsFor(ctx.timeline, 'catalog-beach')) {
    const steps = stepsFor(g, [{who:'v', text:TX.swimmer[1]}, {who:'c', text:TX.swimmer[2]}], 1), walk = 22, visit = ctx.visitDur ? ctx.visitDur(steps) : 2 * 12 + 2 * BUB;
    res.push({n:157, kind:'catalog', t:startFor(g, walk, 1, BUB), dur:walk + visit + 10, steps, visit, walk, g});
  }
  return res;
}

// ---------- poses ----------
const DRAW = {};
const seed = (it) => it.t * 3 + (it.n | 0);

DRAW[99] = (it, m, api) => { // vue depuis la mer : rien à dessiner, le vol cadre le stand (flight)
  void it; void m; void api;
};
DRAW[146] = (it, m, api) => { // concours de châteaux de sable, jury en chapeaux
  const x0 = it.x0, zs = [22, 27, 32], sizes = [1.2, 1.5, 1];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) api.sprite(castleSpr([x0 + i * 6 + j * 2.2, SAND, zs[i] + j * 5], sizes[(i + j) % 3] * (0.7 + 0.3 * sm(m / 30))));
  const k = m / it.dur, J = [[x0 - 2, 26], [x0 + 6, 27], [x0 + 13, 26]];
  for (let q = 0; q < 3; q++) { // trois jurés qui passent d'un château à l'autre
    const u = (k * 3 + q * 0.33) % 1, a = J[(Math.floor(k * 3) + q) % 3], b = J[(Math.floor(k * 3) + q + 1) % 3];
    const s = person(api, `146-j${q}`, {hat:true, h:44, shirt:['#e8d3a0', '#ffffff', '#e87ab0'][q]}, lerp(a[0], b[0], sm(u * 2)), SAND, lerp(a[1], b[1], sm(u * 2)), u < 0.5);
    if (q === 0 && Math.floor(m / BUB) % 2 === 0 && m < it.dur - BUB) say(api, s, TX.castle[0], '146j');
  }
  const kidT = [[x0 + 2, 33, 1], [x0 + 9, 34, 2]];
  for (const [x, z, q] of kidT) { const s = person(api, `146-k${q}`, KID, x, SAND, z); if (Math.floor(m / (BUB * 1.5) + q) % 3 === 0) say(api, s, TX.castle[q + 1], `146k${q}`); }
};
DRAW[147] = (it, m, api) => { // phoque : la tête sort, plonge, ressort ; deux promeneurs le montrent du doigt
  const up = Math.max(0, Math.sin(m * 0.55)) ;
  api.sprite(sealSpr([it.x + Math.sin(m * 0.1) * 1.5, -2.6, it.z], up));
  const a = person(api, '147-a', ADULT, it.x - 18, SAND, 60), b = person(api, '147-b', KID, it.x - 16, SAND, 61);
  if (m > 2 && m < 2 + BUB) say(api, a, TX.seal[0], '147a'); else if (m > 10 && m < 10 + BUB) say(api, b, TX.seal[1], '147b'); else if (m > 17 && m < 17 + BUB) say(api, b, TX.seal[2], '147b');
};
DRAW[148] = (it, m, api) => { // méduses échouées, un enfant les observe avec un bâton
  for (let i = 0; i < 6; i++) api.sprite(jellySpr([it.x - 3 + hash(seed(it) + i) * 8, SAND, 52 + hash(seed(it) + i + 9) * 6]));
  const kid = person(api, '148-k', KID, it.x + 1, SAND, 50, false); api.sprite(stickSpr([it.x + 2.3, SAND, 50.2 + Math.sin(m * 1.5) * 0.15]));
  const ad = person(api, '148-a', ADULT, it.x + 4.5, SAND, 47);
  if (Math.floor(m / 15) % 2 === 0 && m % 15 < BUB) say(api, kid, TX.jelly[0], '148k'); else if (m % 15 < BUB) say(api, ad, TX.jelly[1], '148a');
};
DRAW[149] = (it, m, api) => { // kitesurfeur : va-et-vient, saut spectaculaire
  const k = (m / it.dur) % 1, x = it.x0 + sm(Math.abs(Math.sin(k * Math.PI * 1.2))) * 70, jump = Math.max(0, Math.sin(m * 0.5)) ** 4;
  api.sprite(kiteSurfSpr([x, -2.6 + 3.2 * jump, it.z], jump));
};
DRAW[151] = (it, m, api) => { // club de natation, bonnets rouges : on court dans l'eau
  const k = clamp01(m / 20);
  for (let i = 0; i < 6; i++) {
    const kk = clamp01(k * 1.25 - i * 0.06), z = lerp(30, 72, kk), s = person(api, `151-${i}`, {h:40, shirt:'#2b6ad0', pants:'#2b6ad0', hair:'#d8312f', hat:false}, it.x + i * 1.1, kk < 1 ? SAND : -2.55, z, kk > 0 && kk < 1);
    if (i === 0 && m < BUB) say(api, s, TX.club[1], '151c'); if (i === 3 && m >= BUB && m < 2 * BUB) say(api, s, TX.swim[0], '151s');
  }
  if (m > 20) for (let i = 0; i < 6; i++) person(api, `151-${i}`, {}, it.x + i * 1.1 + Math.sin(m + i) * 0.3, -2.7 + Math.sin(m * 2 + i) * 0.05, 72 + (i % 2) * 2, false);
};
const SEA_Y = -2.55;
// ferry : nom peint vers la poupe ; bateau de pêche : immatriculation à l'étrave, nom à la poupe, patron dans la timonerie
const FERRY_TEXT = [{x:118, text:'BAIE DE SEINE', size:300, w:34, f:0.3}, {x:24, text:'LE HAVRE', size:160, w:12, f:0.3}];
const FISH_TEXT = [{x:10.2, text:'CN 154', size:42, w:1.8}, {x:2.4, text:'MARIE-LOUISE', size:26, w:2.6, f:0.35}];
const FISH_WIN = (S) => ({xa:7.5, xb:8.2, yw0:S.free + 1.17, yw1:S.free + 1.77, z0:1.15, z1:S.WID - 1.15});
DRAW[153] = (it, m, api) => { // ferry vers Le Havre, à l'horizon (3D, boat3d.js)
  const k = m / it.dur, x = it.dir > 0 ? lerp(-90, 130, k) : lerp(130, -90, k);
  if (!api.mesh) { api.sprite(ferrySpr([x, -2.8, it.z])); return; }
  drawBoat(api, 'ferry', x, SEA_Y, it.z, it.dir, {speed:0.5, swell:0.1, decals:(p, sc) => flankText('ferry', p, sc.project, sc.camF, sc.camPos, FERRY_TEXT)});
};
DRAW[154] = (it, m, api) => { // bateau de pêche qui rentre, goélands à sa suite (3D, boat3d.js)
  const k = m / it.dur, x = lerp(it.x + 60, it.x - 20, k);
  if (!api.mesh) api.sprite(fishingBoatSpr([x, -2.8, it.z + Math.sin(m * 0.3) * 0.4]));
  else drawBoat(api, 'fishing', x, SEA_Y, it.z, -1, {speed:0.35, swell:0.5, phase:1.3, decals:(p, sc) => [
    ...flankText('fishing', p, sc.project, sc.camF, sc.camPos, FISH_TEXT), cabinPilot('fishing', p, sc.project, sc.camF, sc.camPos, FISH_WIN(BOATS.fishing), {coat:'#f2c230', hat:'#2a3b4f'})]});
  for (let i = 0; i < 4; i++) api.sprite(api.art.gull([x + 4 + i * 2.2 + Math.sin(m * 1.3 + i) * 1.5, 3 + (i % 2) * 1.4 + Math.sin(m * 2 + i), it.z - 3 + i * 1.5], Math.floor(m * 3 + i) % 2));
};
DRAW[155] = (it, m, api) => { // cerf-volant géant en forme de poisson
  const kid1 = person(api, '155-a', KID, it.x, SAND, it.z), kid2 = person(api, '155-b', KID, it.x + 1.2, SAND, it.z + 0.5, true);
  const kx = it.x + 3 + Math.sin(m * 0.4) * 2.5, kz = it.z + 8, ky = 9 + Math.sin(m * 0.7) * 1.6;
  api.sprite(fishKiteSpr([kx, ky, kz], m * 2));
  api.overlay((g, project) => { const a = project([it.x + 0.4, SAND + 1.1, it.z]), b = project([kx, ky - 0.4, kz]); if (!a || !b) return; g.strokeStyle = '#ffffffaa'; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
  if (m > 3 && m < 3 + BUB) say(api, kid1, TX.kite[0], '155a'); void kid2;
};
DRAW[156] = (it, m, api) => { // photographe, trépied, coucher de soleil
  api.sprite(tripodSpr([it.x, SAND, 18]));
  const s = person(api, '156-p', {h:44, shirt:'#3a3a3a'}, it.x + 1.3, SAND, 18.4);
  if (m > 4 && m < 4 + BUB) say(api, s, TX.photo[0], '156p');
};
DRAW[157] = (it, m, api) => { // nageur qui sort de l'eau en grelottant et court acheter un verre
  const L = it.walk, k = clamp01(m / L), path = [[16, 70], [15.2, 28], [15, 10.3], [15, 6.4], [8, 6], [0.55, 3.15]];
  if (m < L) {
    const p = pathAt(path, k), y = p.z > 11 ? SAND : p.z > 10 ? lerp(-2.5, 0, (11 - p.z)) : 0, sh = Math.sin(m * 14) * 0.08;
    const s = person(api, '157-n', {h:42, shirt:'#d8312f', pants:'#d8312f', hat:false}, p.x + sh, y, p.z, true);
    if (m > 3 && m < 3 + BUB) say(api, s, TX.swimmer[0], '157n');
    return;
  }
  const t = m - L, s = person(api, '157-n', {h:42, shirt:'#d8312f', pants:'#d8312f', hat:false}, 0.55, 0, 3.15);
  s.o.cup = servedAt(it.g, it.t + m) > 0; // verre servi (vente réelle)
  if (t < BUB) say(api, s, it.steps[0].text, '157n'); else if (t < 2 * BUB) api.bubble(api.camHead(), it.steps[1].text, 'camille');
  if (t > 2 * BUB) { const k2 = clamp01((t - 2 * BUB) / 8), p = pathAt([[0.55, 3.15], [8, 5.8], [-12, 5.8]], k2); person(api, '157-n', {h:42, shirt:'#d8312f', pants:'#d8312f', hat:false}, p.x, 0, p.z, true); }
};
DRAW[158] = (it, m, api) => { // grosse chaleur : la plage se couvre de parasols en quelques minutes
  const n = Math.round(24 * sm(m / 14)), cols = ['#e8352f', '#2f7ac0', '#f2c81a', '#2e9d5a', '#e87ab0', '#f08a1c'];
  for (let i = 0; i < n; i++) api.sprite(parasolSpr([-4 + (i % 8) * 6.5 + hash(i) * 2, SAND, 16 + Math.floor(i / 8) * 9 + hash(i + 40) * 3], cols[i % 6], true));
};
DRAW[159] = (it, m, api) => { // une bouée canard s'envole et roule sur le sable
  const k = m / it.dur, x = it.x + it.dir * k * 38, h = Math.max(0, Math.sin(k * Math.PI * 5)) * 1.6;
  api.sprite(duckSpr([x, SAND + h, 24 + Math.sin(k * 6) * 2], k * 18 * it.dir));
  const s = person(api, '159-o', ADULT, it.x - it.dir * 2, SAND, 23, k > 0.15);
  if (m > 3 && m < 3 + BUB) say(api, s, TX.duck[0], '159o');
};
DRAW[160] = (it, m, api) => { // chien qui rapporte un bâton dans les vagues
  const owner = person(api, '160-o', ADULT, it.x, SAND, 63), cyc = (m % 14) / 14, d = cyc < 0.45 ? cyc / 0.45 : 1 - (cyc - 0.45) / 0.55, z = 63 + 9 * clamp01(d) * (cyc < 0.45 ? 1 : 1);
  api.sprite(api.art.dog([it.x + 1.5 + 2 * d, d > 0.7 ? -2.6 : SAND, z], m));
  if (cyc > 0.45 && cyc < 0.6) api.sprite(stickSpr([it.x + 1.5 + 2 * d, SAND + 0.3, z]));
  if (Math.floor(m / 14) === 0 && m > 1 && m < 1 + BUB) say(api, owner, TX.dog[0], '160o');
};
DRAW[161] = (it, m, api) => { // une famille ouvre sa cabine et sort chaises et glacière
  // la porte donne sur la mer, cachée par les cabines vue de la digue : la famille s'installe assez loin pour être vue
  const cx = api.art.CABINS?.[it.cab] ?? 4 + it.cab * 1.9, k = clamp01(m / 14), cols = ['#e23b2e', '#2e6bd0', '#f2c230', '#2e9d5a'];
  const f = [[0, 20.4, ADULT], [1.2, 20.6, ADULT], [2.3, 20.4, KID], [3, 20.7, KID]];
  f.forEach(([dx, z, look], i) => { const kk = clamp01(k * 1.4 - i * 0.1); const s = person(api, `161-${i}`, look, cx + dx * kk + 0.8, SAND, 13.4 + (z - 13.4) * kk + 0.4 + (i % 2) * 0.6, kk > 0 && kk < 1);
    if (i === 0 && m > 4 && m < 4 + BUB) say(api, s, TX.cabin[0], '161a'); if (i === 2 && m > 11 && m < 11 + BUB) say(api, s, TX.cabin[1], '161k'); });
  if (k > 0.6) { api.sprite(deckSpr([cx + 0.2, SAND, 21.6], cols[it.col])); api.sprite(deckSpr([cx + 2.4, SAND, 21.9], cols[(it.col + 1) % 4])); }
  if (k > 0.8) api.sprite(api.art.cooler([cx + 4, SAND, 21.2], m));
};
DRAW[163] = (it, m, api) => { // sortie géologique guidée : file en route vers les falaises
  const k = m / it.dur;
  for (let i = 0; i < 9; i++) {
    const kk = clamp01(k * 1.15 - i * 0.025), p = pathAt([[34, 20], [-6, 24], [-120, 30]], kk);
    const s = person(api, `163-${i}`, i === 0 ? {h:46, hat:true, shirt:'#e8d3a0'} : i % 3 === 0 ? KID : ADULT, p.x - i * 0.2, SAND, p.z + (i % 2) * 0.5, kk > 0 && kk < 1);
    void s;
  }
};
DRAW[164] = (it, m, api) => { // enfant montre une dent de crocodile fossile (visite du stand)
  const S = {who:'v', text:it.steps[0].text}, path = [[-12, 5.8], [0.55, 5.8], [0.55, 3.15]], V = it.visit - 0;
  const walkIn = 4, talk = it.steps.length * BUB, s = api.actor('164-k', () => api.art.personSprite(KID, '164-k'));
  let p, walking = true;
  if (m < walkIn) p = pathAt(path, m / walkIn);
  else if (m < walkIn + talk) { p = {x:0.55, z:3.15}; walking = false; }
  else p = pathAt([...path].reverse(), (m - walkIn - talk) / walkIn);
  s.pos = [p.x, 0, p.z]; s.o.walk = walking && Math.floor(m * 3) % 2 === 0; api.sprite(s);
  const idx = Math.floor((m - walkIn) / BUB);
  if (idx >= 0 && idx < it.steps.length) { const st = it.steps[idx]; if (st.who === 'c') api.bubble(api.camHead(), st.text, 'camille'); else say(api, s, st.text, '164k'); }
  void S; void V;
};
DRAW[276] = (it, m, api) => { // un petit enfant arrive du méridien et demande ce qu'est la ligne par terre (visite du stand)
  const path = [[MERIDIAN_X, 5.8], [0.55, 5.8], [0.55, 3.15]], walkIn = 5, talk = it.steps.length * BUB;
  const s = api.actor('276-k', () => api.art.personSprite({...KID, h:24, shirt:'#3a8ad8'}, '276-k'));
  let p, walking = true;
  if (m < walkIn) p = pathAt(path, m / walkIn);
  else if (m < walkIn + talk) { p = {x:0.55, z:3.15}; walking = false; }
  else p = pathAt([...path].reverse(), (m - walkIn - talk) / walkIn);
  s.pos = [p.x, 0, p.z]; s.o.walk = walking && Math.floor(m * 3) % 2 === 0; api.sprite(s);
  const idx = Math.floor((m - walkIn) / BUB);
  if (idx >= 0 && idx < it.steps.length) { const st = it.steps[idx]; if (st.who === 'c') api.bubble(api.camHead(), st.text, 'camille'); else say(api, s, st.text, '276k'); }
};
DRAW[165] = (it, m, api) => { // jour de marché : passants qui reviennent avec des paniers pleins
  const N = 5;
  for (let i = 0; i < N; i++) {
    const kk = clamp01((m - i * 11) / 34); if (kk <= 0 || kk >= 1) continue;
    const dir = i % 2 ? -1 : 1, p = pathAt(dir > 0 ? [[-14, 7.4 + (i % 3) * 0.5], [22, 7.4 + (i % 3) * 0.5]] : [[22, 8.1 - (i % 2) * 0.4], [-14, 8.1 - (i % 2) * 0.4]], kk);
    const s = person(api, `165-${i}`, i % 2 ? api.art.MAMIE : {extra:'basket', h:44}, p.x, 0, p.z, true);
    if (i === 1 && kk > 0.35 && kk < 0.5) say(api, s, TX.market[0], '165a'); if (i === 3 && kk > 0.4 && kk < 0.55) say(api, s, TX.market[1], '165b');
  }
};
DRAW[166] = (it, m, api) => { // la fanfare répète au kiosque
  const [kx, kz] = KIOSK_AT, cols = ['#2a3f6e', '#2a3f6e', '#8a2a2a', '#2a3f6e', '#8a2a2a', '#2a3f6e'];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, s = person(api, `166-${i}`, {h:44, shirt:cols[i], pants:'#222', hat:true}, kx + Math.cos(a) * 1.5, 0.45, kz + Math.sin(a) * 1.3, false);
    void s;
  }
  api.overlay((g, project) => { for (let i = 0; i < 3; i++) { const u = ((m * 0.5 + i * 0.33) % 1), p = project([kx + (i - 1) * 0.9, 3 + u * 2.5, kz]); if (!p) continue; g.globalAlpha = 1 - u; musicNote(g, p[0], p[1], '#f2c81a'); g.globalAlpha = 1; } });
};
DRAW[167] = (it, m, api) => { // cinéma en plein air sur la plage
  const T = engineT(), w = 8, x = 8, z = 34, glow = sm(m / 10);
  if (!T) return;
  api.mesh(T.box([x, SAND, z], [x + w, SAND + 4.4, z + 0.3], '#33363c'));
  api.mesh(T.box([x + 0.4, SAND + 0.8, z - 0.02], [x + w - 0.4, SAND + 4.0, z - 0.01], glow > 0.5 ? '#f4f0dc' : '#d8d8d0'));
  for (let i = 0; i < 12; i++) person(api, `167-${i}`, i % 4 === 0 ? KID : ADULT, x + 0.6 + (i % 6) * 1.25, SAND, z - 2.6 - Math.floor(i / 6) * 1.4);
  for (let i = 0; i < 8; i++) api.sprite(deckSpr([x + 0.4 + i * 1, SAND, z - 5.4], ['#e23b2e', '#2e6bd0', '#f2c230', '#2e9d5a'][i % 4]));
};
DRAW[168] = (it, m, api) => { // enfants du club de plage qui défilent avec leurs bracelets
  const k = m / it.dur, cols = ['#e23b2e', '#2e6bd0', '#f2c230', '#2e9d5a', '#e87ab0', '#f08a1c'];
  for (let i = 0; i < 7; i++) {
    const kk = clamp01(k * 1.2 - i * 0.03), p = pathAt([[-14, 8.2], [24, 8.2], [46, 12]], kk), s = person(api, `168-${i}`, i === 0 ? {h:46, shirt:'#2f7ac0'} : {h:27 + (i % 3) * 2, shirt:cols[i % 6]}, p.x, 0, p.z, kk > 0 && kk < 1);
    if (i === 0 && m > 3 && m < 3 + BUB) say(api, s, TX.club[1], '168g'); if (i === 3 && m > 14 && m < 14 + BUB) say(api, s, TX.club[0], '168k');
  }
};
DRAW[169] = (it, m, api) => { // cortège de mariage derrière la digue, en klaxonnant
  const cols = ['#f4f2ec', '#cfd3d8', '#7a1f2b'];
  for (let i = 0; i < 3; i++) {
    const kk = clamp01((m - i * 1.6) / 20); if (kk <= 0 || kk >= 1) continue;
    const x = it.dir > 0 ? lerp(-70, 70, kk) : lerp(70, -70, kk), z = -6.5 + (it.dir > 0 ? 0 : 2.2);
    if (!api.mesh) { api.sprite(carSpr([x, 0, z], it.dir < 0, cols[i], true)); continue; }
    // voitures anciennes en 3D (wedding.js) : rubans, boîtes de conserve, « Just married », mariés derrière la vitre
    if (api.project?.([x, 0.8, z]) === null) continue;
    const pose = weddingPose(i, x, it.dir, z), sc = api.scene, far = farFrom(sc?.camPos, pose);
    for (const mesh of weddingMeshes(i, pose, sc?.sunny, far || api.lite?.(), performance.now() / 1000)) api.mesh(mesh);
    if (sc?.project && sc.camPos && !far) for (const s of weddingDecals(i, pose, sc.project, sc.camF, sc.camPos)) api.sprite(s, true);
  }
  void WEDDING_CARS;
  if (api.once(it, 'horn')) api.sound('klaxon');
};
DRAW[175] = (it, m, api) => { // touristes qui posent pour une photo, la mer derrière eux
  const [sx, sz] = SIGN_AT, cam = person(api, '175-ph', {h:44, shirt:'#7a8a30'}, sx + 0.4, 0, sz - 4.4, false);
  for (let i = 0; i < 4; i++) person(api, `175-${i}`, i === 3 ? KID : ADULT, sx - 1.3 + i * 0.85, 0, sz - 0.9 + (i % 2) * 0.3);
  if (m > 3 && m < 3 + BUB) say(api, cam, TX.tourists[0], '175p'); else if (m > 15 && m < 15 + BUB) say(api, cam, TX.tourists[1], '175p');
};
DRAW[176] = (it, m, api) => { // un enfant saute d'un hémisphère à l'autre
  const cyc = (m % 8) / 8, x = MERIDIAN_X + (cyc < 0.5 ? -0.9 : 0.9) + (cyc < 0.5 ? 1 : -1) * 0, jump = cyc % 0.5 < 0.2 ? Math.sin(((cyc % 0.5) / 0.2) * Math.PI) * 0.6 : 0;
  const side = Math.floor(m / 4) % 2 === 0, xs = side ? MERIDIAN_X - 0.9 : MERIDIAN_X + 0.9, k = clamp01((m % 4) / 1.2);
  const s = person(api, '176-k', KID, side ? lerp(xs - 1.8 * 0, xs + 1.8, k) : lerp(xs, xs - 1.8, k), jump, 6.6);
  void x;
  if (m % 4 > 1.2 && m % 4 < 1.2 + BUB) say(api, s, side ? TX.meridian[3] : TX.meridian[4], '176k');
  person(api, '176-p', ADULT, MERIDIAN_X + 3.4, 0, 8);
};
DRAW[177] = (it, m, api) => { // un passant explique le méridien 0° ; son ami ne le croit pas
  const a = person(api, '177-a', ADULT, MERIDIAN_X - 0.8, 0, 6.8), b = person(api, '177-b', {h:42, shirt:'#7a2a6e'}, MERIDIAN_X + 1.1, 0, 6.9);
  const q = Math.floor(m / BUB);
  if (q === 0 || q === 2) say(api, a, q === 0 ? TX.meridian[0] : TX.meridian[2], '177a'); else if (q === 1) say(api, b, TX.meridian[1], '177b');
};
DRAW[179] = (it, m, api) => { // jardinier municipal qui arrose les jardinières
  const k = clamp01(m / 32), p = pathAt([[-12, -0.8], [14, -0.8]], k), s = person(api, '179-j', {h:45, shirt:'#2e9d5a', pants:'#2b3046', hat:true}, p.x, 0, p.z, k > 0 && k < 1);
  api.sprite(wateringSpr([p.x + 0.7, 0.6, p.z + 0.1]));
  if (m > 10 && m < 10 + BUB) say(api, s, TX.gardener[0], '179j'); else if (m > 17 && m < 17 + BUB) api.bubble(api.camHead(), TX.gardener[1], 'camille');
};
DRAW[180] = (it, m, api) => { // la balayeuse de la ville passe ; Camille soulève ses sacs
  const k = clamp01(m / 24), x = lerp(-60, 70, k);
  if (!api.mesh) api.sprite(sweeperSpr([x, 0, -5.2], true));
  else if (api.project?.([x, 1, -5.2]) !== null) { // balayeuse en 3D (sweeper3d.js) : brosses qui tournent, gyrophare qui clignote
    const pose = sweeper3dPose(x, 1, -5.2), sc = api.scene, far = farFrom(sc?.camPos, pose), t = performance.now() / 1000;
    for (const mesh of sweeperMeshes(pose, t * 7, Math.floor(t * 3) % 2 === 0, sc?.sunny, far || api.lite?.())) api.mesh(mesh);
    if (sc?.project && sc.camPos && !far) for (const s of sweeperDecals(pose, sc.project, sc.camF, sc.camPos)) api.sprite(s, true);
    if (!far) for (let i = 0; i < 5; i++) api.sprite(spr([x + 2.2 + i * 0.18, 0.05, -5.2 + (i % 2 ? -1.05 : 1.05)], 4, 0.08, (g) => { ell(g, 0, -1, 2, 1, '#9ad2f0'); }, 0.2)); // eau des brosses
  }
  if (m > 8 && m < 8 + BUB) api.bubble(api.camHead(), TX.sweeper[0], 'camille');
};
DRAW[215] = (it, m, api) => { // le plagiste installe les parasols de la zone de location, un à un, et les transats
  const cols = ['#e8352f', '#2f7ac0', '#f2c81a'], N = 10, zone = [22, 38], rows = 2;
  for (let i = 0; i < N; i++) {
    const open = m > 6 + i * 2.6, x = zone[0] + (i % 5) * 3.6, z = 24 + Math.floor(i / 5) * 4.2;
    api.sprite(parasolSpr([x, SAND, z], cols[(i + it.col) % 3], open));
    if (m > 6 + N * 2.6 + i) api.sprite(deckSpr([x - 0.9, SAND, z + 1.4], cols[(i + it.col) % 3])), api.sprite(deckSpr([x + 0.9, SAND, z + 1.4], cols[(i + it.col) % 3]));
  }
  void rows;
  if (m < 40) {
    const k = clamp01(m / 38), p = pathAt([[zone[0] - 3, 21], [zone[1] + 2, 21], [zone[0] - 2, 28]], k), s = person(api, '215-p', {h:45, shirt:'#2f7ac0', pants:'#f4f2ec', hat:true}, p.x, SAND, p.z, k > 0 && k < 1);
    if (m > 1 && m < 1 + BUB) say(api, s, TX.plagiste[0], '215p');
  }
};

// ---------- n° 142 : le tracteur cribleur de chaque matin ----------
// trajet et vitesse dans east.js (SWEEP) : planEast laisse la cale libre jusqu'au retour du tracteur
export { SWEEP, SWEEP_V };
export const tractorDur = sweepDur;
/** Pose du tracteur et de sa herse à la minute m : {tr, rake, onSand} (cap yaw, y suivant le terrain). */
export function sweeperPose(m) {
  const s = Math.max(0, Math.min(SWEEP.len, m * SWEEP_V)), place = (sa, sb, lift) => {
    const a = SWEEP.at(sa), b = SWEEP.at(sb), ya = groundY(a.x, a.z), yb = groundY(b.x, b.z), L = Math.hypot(a.x - b.x, a.z - b.z) || 1;
    return {x:(a.x + b.x) / 2, z:(a.z + b.z) / 2, y:(ya + yb) / 2 + lift, yaw:Math.atan2(a.x - b.x, a.z - b.z), pitch:-Math.atan2(ya - yb, L)};
  }, c = SWEEP.at(s), onSand = c.z > RAMP.z1 + 1;
  return {tr:place(s + 1.7, s - 1.7, 0), rake:place(s - 2.6, s - 3.8, onSand ? 0 : 0.4), onSand};
}
DRAW[142] = (it, m, api) => {
  const T = engineT(); if (!T) return;
  const p = sweeperPose(m), K = eastMeshes(), put = (mesh, q) => T.transform(mesh, {rx:q.pitch || 0, ry:q.yaw || 0, t:[q.x, q.y, q.z]});
  api.mesh(put(K.tractor, p.tr)); api.mesh(put(K.rake, p.rake));
  const s = api.actor('142-d', () => { const q = api.art.personSprite({h:44, shirt:'#3a5a3a', pants:'#2b3046', hat:true}, '142-d'), d = q.draw;
    q.draw = (g) => { g.save(); g.beginPath(); g.rect(-12, -q.o.h - 6, 24, q.o.h * 0.62 + 6); g.clip(); d(g); g.restore(); }; return q; });
  s.pos = [p.tr.x, p.tr.y + 0.55, p.tr.z]; api.sprite(s);
  if (p.onSand && api.once(it, 'say')) api.bubble([p.tr.x, p.tr.y + 3.2, p.tr.z], TX.tractor[0], '142d');
};

// ---------- la vie de la plage, tout le jour (item « plage ») ----------
const NGROUP = 14, CELL_X = [-50, 62], CELL_Z = [16, 62], COLS = 7, ROWS = 4;
const TOWELS = ['#e8352f', '#2f7ac0', '#f2c81a', '#2e9d5a', '#e87ab0', '#f08a1c', '#7a4ac0'];
const SKIN = ['#e0ac85', '#c98c62', '#f2c7a5', '#8d5a3a'];
/** Paramètres de la journée de plage d'après la météo : nombre de groupes, baigneurs, chaleur. */
function lifeParams(r, i) {
  const t = i.maxTemp, rainy = i.slots.map((s) => s.rain);
  const base = rainy.filter(Boolean).length >= 2 ? 0 : Math.max(0, Math.min(1, (t - 14) / 14)) * (i.grey ? 0.5 : 1);
  const groups = Math.round(NGROUP * base * (i.weekend ? 1 : 0.85)), swim = t >= 21 && !rainy[1] ? Math.min(6, 2 + Math.floor((t - 21) / 2)) : 0;
  return {groups, swim, rain:rainy, hot:t >= 28, wind:i.wind, temp:t, digs:groups > 3 ? 3 : groups, vend:t >= 18 && !rainy[1] && !rainy[0], salt:Math.floor(r() * 1000)};
}
const cellOf = (i) => { const c = (i * 11 + 5) % (COLS * ROWS); return [CELL_X[0] + ((c % COLS) + 0.5 + (hash(c + 3) - 0.5) * 0.6) * ((CELL_X[1] - CELL_X[0]) / COLS), CELL_Z[0] + (Math.floor(c / COLS) + 0.5 + (hash(c + 9) - 0.5) * 0.5) * ((CELL_Z[1] - CELL_Z[0]) / ROWS)]; };
const lyingSpr = (pos, skin, suit) => spr(pos, 14, 0.3, (g) => {
  P(g, -6, -2.2, 9, 2.2, suit); ell(g, 4, -1.8, 2, 1.6, skin); P(g, -8.5, -1.6, 3, 1.1, skin); P(g, -6, -3.2, 4, 1.2, skin);
}, 0.1);
const towelSpr = (pos, col) => spr(pos, 16, 0.02, (g) => { poly(g, [[-8, 0], [8, 0], [6, -3], [-6, -3]], col); P(g, -7, -1.5, 14, 0.6, '#ffffff99'); }, 0.05);
const holeSpr = (pos, k) => spr(pos, 12, 0.12, (g) => { ell(g, 0, -1, 5 * k, 1.6 * k, '#8a7048'); ell(g, 0.5, -1.3, 3.2 * k, 1 * k, '#5a4730'); ell(g, 6.5 * k, -1, 2.4 * k, 1.1, '#d8bf8a'); }, 0.04);
const discSpr = (pos) => spr(pos, 6, 0.1, (g) => { ell(g, 0, -2, 2.2, 0.8, '#e8352f'); ell(g, 0, -2.2, 1.2, 0.4, '#fff'); }, 0.05);
const ballSpr2 = (pos) => spr(pos, 8, 0.4, (g) => { ell(g, 0, -4, 3.5, 3.5, '#f4f2ec'); P(g, -3.5, -4.5, 7, 1.2, '#2f7ac0'); P(g, -1, -7.5, 2, 7, '#e8352f'); }, 0.1);
const smallKite = (pos, col, ph) => spr(pos, 10, 0.9, (g) => { g.save(); g.rotate(Math.sin(ph) * 0.2); poly(g, [[0, -9], [4, -5], [0, 0], [-4, -5]], col); P(g, -0.3, -5, 0.6, 5, '#ffffff88'); g.restore(); }, 0.1);

DRAW.plage = (it, m, api) => {
  const fly = api.flying(), xmin = fly ? -80 : -8, N = it.groups, K = (x) => x >= xmin;
  // groupes installés : arrivée par l'escalier, serviette, parasol, un ou deux baigneurs allongés, départ le soir
  for (let i = 0; i < N; i++) {
    const [x, z] = cellOf(i); if (!K(x)) continue;
    const arr = 25 + (i * 53 + it.salt) % 210, leave = arr + 200 + (i * 37) % 160, walk = 5;
    if (m < arr - walk || m > leave + walk) continue;
    const col = TOWELS[i % TOWELS.length], skin = SKIN[i % 4];
    if (m < arr || m > leave) { // en marche entre l'escalier et la serviette
      const k = m < arr ? (m - (arr - walk)) / walk : 1 - (m - leave) / walk, stairs = x < 0 ? -15 : 15, p = pathAt([[stairs, 11.5], [x, z]], k);
      if (fly || i < 8) person(api, `life-w${i}`, i % 3 === 0 ? KID : ADULT, p.x, SAND, p.z, true);
      continue;
    }
    api.sprite(towelSpr([x, SAND, z], col));
    api.sprite(lyingSpr([x - 0.1, SAND + 0.02, z - 0.1], skin, TOWELS[(i + 3) % 7]));
    if (i % 2 === 0) api.sprite(lyingSpr([x + 1.2, SAND + 0.02, z + 0.4], SKIN[(i + 1) % 4], TOWELS[(i + 5) % 7]));
    if (it.temp >= 20 && i % 3 !== 2) api.sprite(parasolSpr([x + 0.9, SAND, z - 0.9], TOWELS[(i * 2) % 7], true));
  }
  // enfants qui creusent, un trou chacun
  for (let i = 0; i < it.digs; i++) {
    const [x, z] = cellOf(i + 3); if (!K(x + 4)) continue;
    const t0 = 60 + i * 70 + (it.salt % 20), k = clamp01((m - t0) / 25);
    if (m < t0 || m > t0 + 120) continue;
    api.sprite(holeSpr([x + 4, SAND, z + 2.5], 0.3 + 0.7 * k));
    const kid = person(api, `life-d${i}`, KID, x + 3.2, SAND + Math.max(0, Math.sin(m * 3 + i)) * 0.06, z + 2.4, false);
    if (i === 0 && m > t0 + 4 && m < t0 + 4 + BUB) say(api, kid, TX.life[0], 'life-d0'); else if (i === 1 && m > t0 + 9 && m < t0 + 9 + BUB) say(api, kid, TX.life[3], 'life-d1');
  }
  if (it.rain.every((r) => !r) && it.groups >= 3 && m > 60 && m < 560) {
    // frisbee et ballon : arcs réguliers entre deux joueurs
    const a = [22, 44], b = [31, 47], u = (m * 0.55) % 2, kk = u < 1 ? u : 2 - u;
    const p1 = person(api, 'life-f1', {h:44, shirt:'#2f7ac0'}, a[0], SAND, a[1], false); person(api, 'life-f2', {h:40, shirt:'#e87ab0'}, b[0], SAND, b[1], false);
    api.sprite(discSpr([lerp(a[0], b[0], kk), SAND + 1.4 + 1.3 * Math.sin(Math.PI * (u % 1)), lerp(a[1], b[1], kk)])); if (m > 90 && m < 90 + BUB) say(api, p1, TX.life[1], 'life-f1');
    const c = [8, 40], d = [13, 42], v = (m * 0.8) % 2, k2 = v < 1 ? v : 2 - v;
    person(api, 'life-b1', KID, c[0], SAND, c[1], false); person(api, 'life-b2', KID, d[0], SAND, d[1], false);
    api.sprite(ballSpr2([lerp(c[0], d[0], k2), SAND + 0.5 + 1.8 * Math.sin(Math.PI * (v % 1)), lerp(c[1], d[1], k2)]));
  }
  // baigneurs qui entrent dans l'eau, nagent, ressortent : un cycle de 44 minutes chacun
  if (m >= 90 && m <= 520) for (let i = 0; i < it.swim; i++) {
    const cyc = 44, ph = (m + i * 13 + it.salt % 7 - 90) % cyc, x = 2 + i * 6 + hash(i + it.salt) * 3;
    if (!K(x)) continue;
    const kIn = clamp01(ph / 8), kOut = clamp01((ph - 34) / 8), z = ph < 34 ? lerp(30, 71.5, kIn) : lerp(71.5, 30, kOut), swimming = ph > 8 && ph < 34;
    const y = z > 70.5 ? -2.58 + (swimming ? Math.sin(m * 2 + i) * 0.04 : 0) : SAND, zz = swimming ? 73 + (i % 3) * 1.8 + Math.sin(m * 0.4 + i) * 0.7 : z;
    const s = person(api, `life-s${i}`, {h:swimming ? 38 : 42, shirt:'#d8312f', pants:'#2b6ad0', hat:false}, x + (swimming ? Math.sin(m * 0.3 + i) * 1.5 : 0), y, zz, !swimming);
    if (i === 0 && ph > 6 && ph < 6 + BUB) say(api, s, TX.life[2], 'life-s0');
  }
  // chiens qui courent autour de leurs maîtres
  for (let i = 0; i < Math.min(2, N); i++) { const [x, z] = cellOf(i + 6); if (K(x + 2)) api.sprite(api.art.dog([x + 2 + Math.sin(m * 0.7 + i * 2) * 3, SAND, z + 1 + Math.cos(m * 0.9 + i) * 2], m + i * 3)); }
  // marchand de beignets le long de la plage
  if (it.vend && m > 90 && m < 500) {
    const ph = ((m - 90) % 120) / 120, p = pathAt([[44, 19], [-26, 21], [44, 19]], ph), stop = Math.abs(((m - 90) % 40) - 20) < 4;
    if (K(p.x)) { const v = person(api, 'life-v', {h:45, shirt:'#f4f2ec', pants:'#2b3046', hat:true, extra:'basket'}, p.x, SAND, p.z, !stop);
      if (stop && Math.floor((m - 90) / 40) % 2 === 0) say(api, v, TX.vendor[Math.floor((m - 90) / 80) % 2], 'life-v'); }
  }
  // cerf-volant de plage dès qu'il y a un peu de vent
  if (it.wind >= 2 && it.rain.every((r) => !r) && m > 100 && m < 450) {
    const kx = 36 + Math.sin(m * 0.2) * 3, kz = 50, ky = 8 + Math.sin(m * 0.5) * 1.2;
    api.sprite(smallKite([kx, ky, kz], '#e8352f', m * 2)); person(api, 'life-k', KID, kx - 2, SAND, kz - 3, false);
  }
};

/** Dessin d'un item (registre) : une fonction par numéro. */
export function drawCatalog(it, m, api) {
  const f = DRAW[it.n]; if (!f) return;
  const far = it.n === 147 || it.n === 149 || it.n === 153 || it.n === 154; // loin au large : vues de jeu et de drone
  void far;
  f(it, m, api);
}

// ---------- repères de Villers : décor fixe ----------
const col = {white:'#f4f2ec', brass:'#c9a227', blue:'#2a4a7a', red:'#c0392b', stone:'#d8cfb8', slate:'#3a4250', wood:'#8a6a4a', glass:'#4a6a88'};
/** Maillages fixes : ligne du méridien de Greenwich, kiosque à musique, Paléospace. */
export function catalogDecor(T) {
  const out = [];
  // méridien de Greenwich : bande en laiton en travers de la promenade, stèle, bornes
  out.push(T.box([MERIDIAN_X - 0.1, 0, -2], [MERIDIAN_X + 0.1, 0.035, 10], col.brass));
  out.push(T.box([MERIDIAN_X - 0.45, 0, 9.0], [MERIDIAN_X + 0.45, 1.1, 9.5], col.stone), T.box([MERIDIAN_X - 0.4, 1.1, 9.05], [MERIDIAN_X + 0.4, 1.2, 9.45], '#b8ad94'), T.box([MERIDIAN_X - 0.05, 1.2, 9.05], [MERIDIAN_X + 0.05, 1.6, 9.45], col.brass));
  for (let k = 1; k <= 3; k++) out.push(T.box([MERIDIAN_X - 0.1 + k * 0.7, 0, -1.9], [MERIDIAN_X + 0.1 + k * 0.7, 0.03, 9.9], '#d8d2c4'), T.box([MERIDIAN_X - 0.1 - k * 0.7, 0, -1.9], [MERIDIAN_X + 0.1 - k * 0.7, 0.03, 9.9], '#d8d2c4'));
  // kiosque à musique : socle, huit poteaux (quatre en boîtes), toit pointu
  const [kx, kz] = KIOSK_AT;
  out.push(T.box([kx - 2.2, 0, kz - 2.2], [kx + 2.2, 0.45, kz + 2.2], col.stone));
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, -2], [0, 2], [-2, 0], [2, 0]]) out.push(T.box([kx + dx - 0.07, 0.45, kz + dz - 0.07], [kx + dx + 0.07, 3.2, kz + dz + 0.07], col.white));
  out.push(T.box([kx - 2.3, 3.2, kz - 2.3], [kx + 2.3, 3.35, kz + 2.3], '#c9c3b3'));
  out.push(T.prism([[kx - 2.6, 3.35], [kx, 5.4], [kx + 2.6, 3.35]], kz - 2.6, kz + 2.6, '#4a6a88'));
  out.push(T.box([kx - 0.04, 5.4, kz - 0.04], [kx + 0.04, 6.1, kz + 0.04], col.brass));
  // Paléospace : musée blanc à toit courbe sur la prairie de l'est (hors de la ville dense)
  const px = 170, pz = -40, y0 = hillY(px, pz) - 0.4, big = [];
  big.push(T.box([px - 18, y0, pz - 9], [px + 18, y0 + 7, pz + 9], col.white), T.box([px - 18, y0 + 7, pz - 9], [px + 18, y0 + 7.4, pz + 9], '#d8d4ca'));
  big.push(T.prism([[px - 12, y0 + 7.4], [px, y0 + 12], [px + 12, y0 + 7.4]], pz - 7, pz + 7, '#3a5a7a'));
  big.push(T.box([px - 16, y0 + 1.2, pz + 9], [px + 16, y0 + 4.2, pz + 9.15], col.glass));
  big.push(T.box([px - 3, y0, pz + 9], [px + 3, y0 + 3.6, pz + 9.4], '#2f4a62'));
  big.push(T.box([px - 9, y0 + 7.4, pz + 8.8], [px - 2, y0 + 9.6, pz + 9.0], '#a8743f'));
  out.push(...big);
  return out;
}

// ---------- vue depuis la mer (n° 99) : vol qui cadre le stand ----------
function flightOf(it) {
  if (it.n !== 99) return null;
  return frameFlight([0, 2.2, 6], {from:[it.side * 14, 4.5, 62], hold:5, fov:50, kind:'mer'});
}

export const sounds = {
  klaxon:({ctx, tone}) => { const t = ctx.currentTime; for (let i = 0; i < 3; i++) { tone(420, t + i * 0.35, 0.22, 'square', 0.06); tone(520, t + i * 0.35, 0.22, 'square', 0.05); } },
};

registerAnimations({id:'catalog-beach', plan:planCatalog, draw:drawCatalog, decor:catalogDecor, sounds, flight:(it) => flightOf(it)});
