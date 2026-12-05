// Scène de jeu : digue 3D vue par la caméra de jeu, lumière du jour et de la nuit, stand, Camille, clients et promeneurs.
// Les moteurs (src/engine/) sont des scripts classiques : leurs globaux (T, M, V, BEACH_S, SIGN, person, camille…)
// ne sont lus qu'à l'intérieur de createScene, pour que les fonctions pures restent testables sous Node.
import { crowdAt } from '../sim/demand.js';
import { standMeshes, standSprites } from './stands.js';
import { standPhases, standAt } from './setup.js';
import { backingSize } from './dpr.js';
import { seaState } from './sea.js';
import { createSeaLayer } from './sea-layer.js';
import { createFrontLayer, behindFront } from './front-layer.js';
import { shoreNow, tideDay, flyShoreZ, estranMeshes } from './tides.js';
import { rainGear, drawPerson } from './people.js';
import { drawCamille } from './camille.js';
import { rampMeshes } from './truck.js';
import { flightPath, landingPath, mastMeshes, flagMeshes, flagMesh, postMeshes, postFlagTop, beachLife, lifeguardFlag, FLAG_COLOR, POST } from './drone-view.js';
import { replacePlanters, screenBox, plantersOver } from './planter.js';
import { budgetOf, thin, clientsShown, slowStart, nextSlow, crowdBoost, walkerPool, CROWD_DAY, FEST_BEACH } from './density.js';
import { eastDecor } from './east.js';
import { decorRegistered } from './registry.js';
import './modules.js'; // modules du registre : leur décor fixe (decor) est ajouté ici
import { detailDecor, lampMesh, lodHidden } from './decor.js';
import { buildTown, backLand } from './town.js';
import { avenueMeshes } from './streets.js';
import { phraseAt } from './phrases.js';
import { replaceCliffs, farCoast } from './coast.js';
import { havreSprites } from './havre.js';
import { createRenderer, prepared } from './fly-render.js';
import { flyItems, flyCandidates, flySelect, samplePoses, pathKey, candidateJob, stepJob } from './fly-list.js';

import { CAMERA } from './camera.js';
import { BUB, breakAt } from '../lecture.js';
export { CAMERA };
const GAME_MIN_S = 300 / 720;          // secondes réelles par minute de jeu (une heure = 25 s)
export const SPEED = 0.78 * GAME_MIN_S; // 0,78 m/s (pas tranquille de promenade) en mètres par minute de jeu
const STEP = 2.4;                      // durée pour avancer d'une place dans la file (minutes de jeu)
const DUSK_H = 0.75;                   // crépuscule de 45 minutes
const REASONS = {price:'price', stock:'stock', wait:'wait', away:'away'}; // motif de départ -> situation (phrases.js)
const reasonSay = (c) => (REASONS[c.reason] ? phraseAt(REASONS[c.reason], c.id) : null);

// ---------- lumière ----------

// Heure du coucher du soleil (heures décimales) : 22 h le jour 1, 20 h 45 le jour 62, interpolé.
export function sunsetHour(day) { return 22 - 1.25 * (day - 1) / 61; }
const clockOf = (minute) => 9 + minute / 60;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// 0 avant le coucher, 1 à la nuit complète (45 minutes plus tard).
export function nightLevel(day, minute) { return clamp01((clockOf(minute) - sunsetHour(day)) / DUSK_H); }
export function skyKind(slot) { return slot.rain ? 'rain' : slot.temp < 20 ? 'cloud' : 'sun'; }
const slotIndex = (minute) => minute < 240 ? 0 : minute < 480 ? 1 : 2;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mixC = (a, b, k) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * k));
const mixN = (a, b, k) => a + (b - a) * k;
const mixV = (a, b, k) => a.map((v, i) => mixN(v, b[i], k));

// Images clés d'une journée de soleil, par heure d'horloge ; la dernière dépend du coucher.
function sunKeys(day) {
  const noon = ['#3f8fd8', '#6aaee4', '#a8d4f0', '#d4eaf5'];
  return [
    {h:9, sky:['#6f9fd2', '#a9c6e0', '#f3d9b4', '#f7c98a'], amb:0.45, L:[0.85, 0.35, 0.3], sh:-1.4},
    {h:11, sky:['#4b90d6', '#8fc0e8', '#d8e8ef', '#e6e2cf'], amb:0.6, L:[0.4, 0.85, 0.1], sh:-0.5},
    {h:13, sky:noon, amb:0.68, L:[-0.1, 1, -0.1], sh:-0.15},
    {h:16, sky:noon, amb:0.66, L:[-0.35, 0.95, -0.15], sh:0.35},
    {h:Math.max(17.5, sunsetHour(day) - 1), sky:['#5f9ad6', '#8fb6dc', '#d6d4c8', '#f0dcb4'], amb:0.56, L:[-0.8, 0.5, -0.3], sh:1.6},
  ];
}
function keyAt(keys, h) {
  if (h <= keys[0].h) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (h <= b.h) { const k = (h - a.h) / (b.h - a.h); return {sky:a.sky.map((c, j) => mixC(c, b.sky[j], k)), amb:mixN(a.amb, b.amb, k), L:mixV(a.L, b.L, k), sh:mixN(a.sh, b.sh, k)}; }
  }
  return keys[keys.length - 1];
}
const GREY = ['#6d757f', '#7d858f', '#9aa2ab', '#b4bac0'];
const CLOUDY = ['#8fa3b8', '#a9b8c6', '#c4ccd2', '#d2d6d8'];
const BEACH = {9:0.1, 10:0.25, 11:0.5, 12:0.8, 18:0.7, 19:0.4, 20:0.2, 21:0.1};

// Lumière du décor à une minute de jeu (0 = 9 h). Elle est quantifiée : par heure d'horloge le jour,
// une seule pour le crépuscule et une pour la nuit ; `key` change donc au plus une fois par heure environ.
export function lightAt(day, weather, minute) {
  const clock = clockOf(minute), S = sunsetHour(day), slot = weather.slots[slotIndex(minute)], kind = skyKind(slot);
  const phase = clock < S ? 'day' : clock < S + DUSK_H ? 'dusk' : 'night';
  let hq = Math.floor(clock);
  if (hq > 9 && S - hq < DUSK_H) hq--; // dernière heure trop courte avant le coucher : on garde la précédente
  const o = {phase, kind, key:phase + '|' + kind + (phase === 'day' ? '|' + hq : ''), fogFar:1200, sun:null, glitter:false, stars:false, clouds:0, skyH:0.55};
  if (phase === 'day') {
    const k = keyAt(sunKeys(day), hq);
    Object.assign(o, {sky:k.sky, ambient:k.amb, light:k.L, shadow:k.sh, windows:false, lamps:false, walkers:12, clouds:3});
    o.beach = (BEACH[hq] ?? (hq < 12 ? 0.1 : hq > 21 ? 0.05 : 1)) * (slot.temp < 22 ? 0.5 : 1);
    if (hq === 9) o.sun = [0.86, 0.22, 1]; else if (hq === 10) o.sun = [0.9, 0.08, 0.6];
    o.glitter = !!o.sun;
  } else if (phase === 'dusk') {
    Object.assign(o, {sky:['#1e2a5a', '#5a4a7a', '#d8705a', '#f2a65a'], skyH:0.62, ambient:0.34, light:[-0.7, 0.25, -0.4], fog:'#9a7088', fogFar:900, shadow:0, windows:true, lamps:true, walkers:6, beach:0.05});
  } else {
    Object.assign(o, {sky:['#0a1030', '#141d45', '#222c5c', '#2e3768'], skyH:0.6, ambient:0.24, light:[0.1, 0.25, 1], fog:'#1e2444', fogFar:700, shadow:0, windows:true, lamps:true, walkers:3, beach:0, stars:true});
  }
  if (kind === 'rain') {
    o.sky = phase === 'day' ? GREY : o.sky.map((c) => mixC(c, '#3a3f48', 0.6));
    Object.assign(o, {ambient:Math.min(o.ambient, 0.5), light:[-0.1, 1, -0.2], shadow:0, sun:null, glitter:false, stars:false, clouds:0, beach:0, windows:true, walkers:4});
    if (phase === 'day') Object.assign(o, {fogFar:500});
  } else if (kind === 'cloud' && phase === 'day') {
    o.sky = o.sky.map((c, j) => mixC(c, CLOUDY[j], 0.7));
    Object.assign(o, {ambient:Math.min(o.ambient, 0.58), shadow:0, sun:null, glitter:false, clouds:9, beach:o.beach * 0.3, walkers:8});
  }
  o.fog = o.fog || o.sky[o.sky.length - 1];
  return o;
}

// Voile de couleur posé sur toute l'image, continu (le crépuscule s'assombrit à chaque image) : [r, g, b, alpha].
export function tintAt(day, weather, minute) {
  const clock = clockOf(minute), S = sunsetHour(day), n = nightLevel(day, minute), rain = skyKind(weather.slots[slotIndex(minute)]) === 'rain';
  if (clock >= S) return mixV([200, 90, 80, 0.1], [15, 12, 50, 0.38], n);
  if (rain) return [0, 0, 0, 0];
  const morning = 0.1 * clamp01((11 - clock) / 2), evening = 0.08 * clamp01((clock - (S - 2)) / 2);
  return morning >= evening ? [255, 180, 100, morning] : [255, 150, 80, evening];
}

// ---------- bulles ----------

// Coupure d'une bulle, identique à splitBubble (src/engine/monde3d.js) : au-delà de 26 caractères, deux lignes, coupées à
// l'espace permise (breakAt, src/lecture.js : jamais avant ! ? : ; », ni après «) la plus proche du milieu.
export function bubbleLines(s) {
  if (s.length <= 26) return [s];
  const mid = s.length / 2; let best = -1;
  for (let i = 0; i < s.length; i++) if (breakAt(s, i) && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best < 0 ? [s] : [s.slice(0, best), s.slice(best + 1)];
}
// Place les bulles [{x, y, text}] (pointe en x, y, taille 18) : une bulle qui en chevauche une autre déjà placée
// monte au-dessus d'elle. Renvoie de nouveaux objets avec y corrigé.
export function placeBubbles(list) {
  const placed = [];
  for (const b of list) {
    const lines = bubbleLines(b.text), w = Math.max(...lines.map((l) => l.length)) * 9 + 22, h = lines.length * 22.5 + 22;
    let y = b.y;
    for (let k = 0; k < placed.length; k++) {
      const o = placed[k];
      if (Math.abs(o.x - b.x) < (o.w + w) / 2 && y > o.y - o.h - 4 && y - h - 4 < o.y) { y = o.y - o.h - 4; k = -1; }
    }
    placed.push({...b, y, w, h});
  }
  return placed.map(({x, y, text}) => ({x, y, text}));
}

// ---------- clients ----------

// Une place dans la file : à droite du stand, le long de la promenade (x = 1,5 + 1,1 × rang, z = 3,4).
export const QUEUE_X = 1.5, QUEUE_DX = 1.1, QUEUE_Z = 3.4;
export function queueSlot(rank) { return [QUEUE_X + QUEUE_DX * rank, QUEUE_Z]; }

// Clients tirés de la chronologie (arrivée, puis achat ou départ), triés par arrivée.
export function buildClients(events) {
  const byId = new Map();
  for (const e of events) {
    if (e.type === 'arrive') byId.set(e.clientId, {id:e.clientId, arrive:e.t, end:Infinity, outcome:null, reason:null, foreign:!!e.foreign,
      side:e.clientId % 2 ? -1 : 1, lane:5.2 + ((e.clientId * 37) % 25) / 10, exitLane:5.2 + ((e.clientId * 53) % 25) / 10});
    else if ((e.type === 'buy' || e.type === 'leave') && byId.has(e.clientId)) {
      const c = byId.get(e.clientId); if (c.end !== Infinity) continue;
      c.end = e.t; c.outcome = e.type; c.reason = e.reason || null;
      if (e.say !== undefined) c.say = e.say; // réplique imposée par une animation ('' = muet)
    }
  }
  return [...byId.values()].sort((a, b) => a.arrive - b.arrive || a.id - b.id);
}
// clients encore dans la file devant c à la minute m ; départ le plus récent parmi eux (moins de STEP minutes)
function ahead(cs, c, m) {
  let rank = 0, last = -Infinity;
  for (const d of cs) {
    if (d === c) break;
    if (d.arrive <= m && d.end > m) rank++;
    else if (d.end <= m && d.end > m - STEP && d.end > last) last = d.end;
  }
  return {rank, last};
}
// abscisse dans la file : on avance d'une place en STEP minutes après chaque départ
function queueX(cs, c, m) {
  const {rank, last} = ahead(cs, c, m), x = queueSlot(rank)[0];
  if (last === -Infinity) return x;
  return mixN(queueSlot(rank + 1)[0], x, (m - last) / STEP);
}
// point à la distance d le long d'une ligne brisée ; longueur totale
const lenOf = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
function along(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L && L > 0) return [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L];
    d -= L;
  }
  return pts[pts.length - 1];
}

// Position d'un client à la minute m : {x, z, state:'hidden'|'walk'|'queue'|'leave', cup, bubble, step}.
export function clientPos(cs, c, m) {
  // arrivée le long d'une allée derrière le stand, puis demi-tour vers sa place : on ne traverse jamais le stand
  const target = [queueX(cs, c, c.arrive), QUEUE_Z], pin = [[target[0] + c.side * 40, c.lane], [target[0], c.lane], target];
  const t0 = c.arrive - lenOf(pin) / SPEED;
  const res = (p, state, d) => ({x:p[0], z:p[1], state, cup:state === 'leave' && c.outcome === 'buy',
    bubble:state === 'leave' && (c.outcome === 'leave' || c.say) && m - c.end < BUB ? (c.say !== undefined ? c.say : reasonSay(c)) || null : null, step:Math.floor(d / 0.6) % 2});
  if (m < t0) return res(pin[0], 'hidden', 0);
  if (m < c.arrive) { const d = (m - t0) * SPEED; return res(along(pin, d), 'walk', d); }
  if (m < c.end) return res([queueX(cs, c, m), QUEUE_Z], 'queue', 0);
  const from = [queueX(cs, c, c.end), QUEUE_Z], pout = [from, [from[0], c.exitLane], [from[0] - c.side * 45, c.exitLane]], d = (m - c.end) * SPEED;
  if (d > lenOf(pout)) return res(pout[2], 'hidden', 0);
  return res(along(pout, d), 'leave', d);
}

// ---------- obstacle (camion de M. Ranvel) ----------

const FRONT_LANE = [-1.8, 2.4], FRONT_SPAN = 36, FRONT_SHIFT = -4; // couloir des promeneurs devant le stand (côté ville), les jours de foule : 36 m autour du stand
/** Estran dessiné jusqu'à 125 m au plus (marée basse) : une bande de mer reste toujours visible sur l'horizon, devant
 *  Le Havre ; le rivage réel (tides.js) garde sa place pour les animations de la marée basse. */
export const SEA_VIS = 125;

// ---------- vacanciers qui bronzent : serviette et corps allongé (sprites fixes peints dans le décor de jour) ----------
export const SUNBATHERS = 1100;
const TOWELS = ['#e23b2e', '#3a7bd5', '#f2b21a', '#2e9d5a', '#e87ab0', '#ffffff', '#8a5ad8', '#f28c28', '#1fb5b5'];
const SUITS = ['#1a2a6a', '#d8312f', '#111111', '#2e9d5a', '#e87ab0', '#f2c230', '#3a7bd5'];
const BRONZE = ['#f2c7a5', '#e0ac85', '#c68a5e', '#8d5a3b', '#f6d3b8'];
/** Bronzeur allongé sur sa serviette (dessin en pixels natifs, pieds de l'origine au ras du sable), stable par r. */
function sunbather(r, x, z) {
  const towel = TOWELS[Math.floor(r() * TOWELS.length)], suit = SUITS[Math.floor(r() * SUITS.length)], skin = BRONZE[Math.floor(r() * BRONZE.length)];
  const dir = r() < 0.5 ? 1 : -1, belly = r() < 0.5, hair = ['#2a1a10', '#8a5a2a', '#d8b060', '#1a1a1a'][Math.floor(r() * 4)];
  return {pos:[x, -2.5, z], h:5 * PX, px:5, draw:(g) => {
    g.fillStyle = towel; g.fillRect(-24, -2.2, 48, 2.6); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-24, -2.2, 48, 0.6);
    const hx = dir * 17; // tête, buste, maillot, jambes
    g.fillStyle = skin; g.beginPath(); g.ellipse(hx, -3.4, 3.2, 2.4, 0, 0, 7); g.fill();
    g.fillStyle = hair; g.beginPath(); g.ellipse(hx + dir * 1.2, -3.9, 2.6, 1.8, 0, 0, 7); g.fill();
    g.fillStyle = skin; g.fillRect(Math.min(dir * 13, dir * 2), -4.2, 11, 3.2); g.fillRect(Math.min(dir * 2, dir * -18), -3.4, 20, 2.4);
    g.fillStyle = suit; g.fillRect(Math.min(dir * 4, dir * -2), belly ? -4.4 : -4.0, 6, belly ? 3.4 : 3);
  }};
}

const AV_M = 0.45, AV_RAMP = 2, BENCH_Z = [8.3, 9.2], WALL_Z = 9.9, CURB_Z = -2;
/** Profondeur z d'une personne en x qui contourne la boîte interdite box {x0, x1, z0, z1} (null : aucune) :
 *  par le côté ville (side < 0) ou mer (side > 0 ; derrière les bancs, et côté ville si la boîte touche le muret) ;
 *  côté mer aussi si la boîte touche la bordure côté ville (camion sur la rampe d'accès).
 *  Décalage progressif sur AV_RAMP mètres avant et après la boîte : la trajectoire reste continue. */
export function avoidBox(x, z, box, side) {
  if (!box) return z;
  const w = x < box.x0 - AV_M ? 1 - (box.x0 - AV_M - x) / AV_RAMP : x > box.x1 + AV_M ? 1 - (x - box.x1 - AV_M) / AV_RAMP : 1;
  if (w <= 0) return z;
  let sea = box.z1 + AV_M; if (sea > BENCH_Z[0]) sea = Math.max(sea, BENCH_Z[1]);
  if ((side > 0 || box.z0 - AV_M < CURB_Z) && sea <= WALL_Z) return z + (Math.max(z, sea) - z) * w * (z > box.z0 - AV_M ? 1 : 0);
  return z + (Math.min(z, box.z0 - AV_M) - z) * w * (z < box.z1 + AV_M ? 1 : 0);
}

// ---------- scène ----------

const GROUND = new Set(['#3a80b8', '#3c84bc', '#dcc79c', '#d8c398', '#b9a57c', '#f4f8fa', '#c9b68e']); // mer, sable, sable mouillé, écume
const SUNNY = {slots:[{temp:27, rain:false}, {temp:27, rain:false}, {temp:27, rain:false}]};
export const LAMPS_X = [8, 28], LAMP_Z = 9.5; // réverbères côté mer, dans le champ de la caméra de jeu

export function createScene(canvas) {
  const g = canvas.getContext('2d');
  // décor pré-rendu affiché (bg) et décor suivant en préparation (nb), échangés quand il est prêt
  let bg = document.createElement('canvas'), bgg = bg.getContext('2d'), nb = document.createElement('canvas'), nbg = nb.getContext('2d');
  bg.width = RW; bg.height = RH;
  // netteté : canevas (et décor hors écran) à la densité réelle de l'écran, repère interne 960×540
  let scale = 1;
  function resize(cssWidth, dpr) {
    const s = backingSize(cssWidth, dpr);
    if (s.scale === scale && canvas.width === s.width) return;
    scale = s.scale; canvas.width = bg.width = s.width; canvas.height = bg.height = s.height; bgKey = null; bgJobKey = null;
  }
  const cam = T.camera(CAMERA.pos, CAMERA.target, CAMERA.fov);
  let view = cam; // caméra courante : celle du jeu, ou celle du drone pendant un vol
  buildTown(M); // Villers sur sa colline : villas du front de mer, maisons étagées, arbres, église (avant winFaces)
  replaceCliffs(M, T); M.push(...farCoast(T)); // Vaches Noires détaillées, côte jusqu'à Deauville et Trouville
  const winFaces = [], seaFaces = []; // versions de loin (m.lod) comprises : vitres allumées la nuit en vol aussi
  M.forEach((m) => [m, ...(m.lod || [])].forEach((q) => q.faces.forEach((f) => { if (f.c === V.win) winFaces.push(f); if (f.c === '#3a80b8' || f.c === '#3c84bc') seaFaces.push([f, f.c === '#3a80b8' ? 0 : 1]); })));
  const PAVE = new Set(['#9c4f46', '#984b43', '#a05349', '#7b7f86', '#777b82']);
  const isPavement = (m) => m.faces.length > 1 && m.verts.every((v) => v[1] === 0) && m.faces.every((f) => PAVE.has(f.c));
  const isGround = (m) => m.verts.every((v) => v[1] <= -2.49) && m.faces.every((f) => GROUND.has(f.c));
  const planters = replacePlanters(M); // jardinières fleuries à la place des caisses grises du décor
  const planterBox = planters.map((m) => screenBox(m, cam, T.project)); // emprises à l'écran (caméra de jeu fixe)
  detailDecor(M); // bancs, poubelles, lampadaires, mâts, muret, escaliers et cabines détaillés (version simple au loin en vol)
  const ramp = rampMeshes(); // posée à plat sur les grandes dalles du sol : dessinée après le décor
  const east = eastDecor(T); // bout est de la digue : cale de mise à l'eau, terre-plein, terrain de pétanque (east.js)
  const modDecor = decorRegistered(T); // décor fixe des modules du registre (registry.js), versions de loin dans m.lod
  const seaLayer = createSeaLayer({T, cam, M, RW, RH, rng}); // vagues, moutons, ressac et reflets animés
  const frontLayer = createFrontLayer({T, cam, RW, RH}); // muret, cabines… recollés sur les objets animés de la plage
  const lampHeads = [], lampMeshes = [];
  for (const x of LAMPS_X) { // vitres des lanternes allumées la nuit
    const l = lampMesh(x, LAMP_Z + 0.08); lampMeshes.push(l.mesh, ...l.glass); l.glass.forEach((mesh, i) => lampHeads.push({mesh, pos:l.heads[i]}));
  }
  const extern = new Set(), overlays = new Set(), tops = new Set(), said = [], camille_ = {pos:[-1.3, 0, 4.3], h:31 * PX, px:31, draw:(gg) => drawCamille(gg, 'ready')};
  const meshes = new Set(); // maillages des animations (camion de M. Ranvel)
  let quiet = false; // bulles de la scène masquées pendant une question de Camille (bulle cliquable)
  let weather = SUNNY, level = 0, day = 1, seed, clients = [], people = new Map(), walkers = [], festBeach = [], sunBeach = [], stand = [], standSpr = [], standBox = null, standK = 1, phases = null, standCut = null;
  let bgKey = null, paintKey = null, flight = null, shadowOn = false, rainNow = false, obstacle = null; // obstacle : boîte interdite aux passants (avoidBox)
  let shore = 73; // rivage du moment (marée, tides.js)
  const stats = {fps:0, drawMs:0, bgMs:0, bgFrame:0, slow:false, sea:seaLayer.stats, flyMs:0, flyMax:0, flyKind:null};
  let slowSt = slowStart(), lastDraw = 0, tFps = 0, fpsFrames = 0, drawAcc = 0;

  // silhouette d'une personne (rndPerson), avec ombre au sol par beau temps
  // sous la pluie : ciré, bottes pour une partie, quelques parapluies (rainGear, stable par personne)
  const personSprite_ = (o, id) => { const gear = rainGear(id); return {pos:[0, 0, 0], h:o.h * PX, px:o.h, o, draw:(gg) => {
    if (shadowOn && !flight) { gg.fillStyle = 'rgba(40,20,10,0.28)'; gg.beginPath(); gg.ellipse(0, -0.3, 5, 1.2, 0, 0, Math.PI * 2); gg.fill(); }
    drawPerson(gg, o, rainNow ? gear : null);
  }}; };

  const standView = {project:(pt) => T.project(pt, view), get camF() { return view.f; }}; // texte du stand en perspective (stands.js)
  // gear : niveau du stand, ou matériel du jour (state.equipment et {luxe}, voir standGear de stands.js)
  function setDay(w, gear, d, sd) {
    const eq = gear && typeof gear === 'object' ? gear : {stand:gear | 0};
    weather = w || SUNNY; level = eq.stand | 0; day = d || 1; seed = sd; bgKey = null; bgJobKey = null;
    stand = standMeshes(level, eq); standSpr = standSprites(level, standView); standK = 1; phases = null; standCut = null;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const m of stand) for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
    standBox = {lo, hi};
    const r = rng(day * 7 + 1);
    walkers = []; // jour de foule (14 juillet, Tour de France, porte-avions) : au-delà des 20 premiers, trois promeneurs sur quatre passent devant le stand, côté ville
    for (let i = 0, n = walkerPool(day, seed); i < n; i++) walkers.push({x0:-45 + r() * 90, dir:r() < 0.5 ? -1 : 1, lane:i >= 20 && i % 4 ? FRONT_LANE[0] + r() * (FRONT_LANE[1] - FRONT_LANE[0]) : 4.9 + r() * 3.3, span:i >= 20 && i % 4 ? FRONT_SPAN : 90, v:SPEED * (0.8 + r() * 0.4), spr:personSprite_(rndPerson(r, {}), day * 100 + i)});
    // soir du 14 juillet : plage pleine pour le feu d'artifice (sprites fixes, peints dans le décor de la nuit)
    festBeach = day === CROWD_DAY ? Array.from({length:FEST_BEACH}, (_, i) => { const s = personSprite_(rndPerson(r, {walk:false}), day * 1000 + i); s.pos = [-80 + r() * 105, -2.5, 11.5 + r() * r() * 55]; return s; }) : [];
    if (!sunBeach.length) { const rs = rng(4242); sunBeach = Array.from({length:SUNBATHERS}, () => sunbather(rs, -85 + rs() * 110, 13 + rs() * rs() * 40)); }
    people = new Map();
  }
  // stand en cours d'installation ou de rangement (setup.js) : 'open' (complet), 'build' (avancement k de 0 à 1), 'empty'
  // (rien sur la digue : Camille a tout emporté dans sa remorque)
  function setStandMode(mode, k = 1) {
    const v = mode === 'open' ? 1 : mode === 'empty' ? 0 : Math.max(0, Math.min(1, Number(k) || 0));
    if (v !== standK) { standK = v; standCut = null; }
  }
  function standNow() {
    if (standK >= 1) return stand;
    if (!standCut) { phases = phases || standPhases(stand); standCut = standAt(phases, standK); }
    return standCut;
  }
  // ombre du stand (beau temps), dessinée avec lui : elle grandit pendant l'installation
  function standShadow(dx) {
    if (!standBox || standK <= 0) return null;
    const {lo, hi} = standBox, h = Math.min(hi[1], 2.2) * Math.min(1, standK * 1.25), y = 0.012, pro = '#6e3a33';
    return {verts:[[lo[0], y, lo[2]], [lo[0] + dx * h, y, lo[2]], [hi[0] + dx * h, y, hi[2]], [hi[0], y, hi[2]]], faces:[{i:[0, 1, 2, 3], c:pro}]};
  }
  function setTimeline(events) { clients = buildClients(events || []); people = new Map(); }

  // ombres portées au sol (beau temps) : décor proche et stand ; dx = décalage par mètre de hauteur
  function shadows(dx) {
    const S = [], pro = '#6e3a33', sand = '#b49a72', q = (x0, z0, x1, z1, h, y, c) => ({verts:[[x0, y, z0], [x0 + dx * h, y, z0], [x1 + dx * h, y, z1], [x1, y, z1]], faces:[{i:[0, 1, 2, 3], c}]});
    for (let x = -60; x < 36; x += 1.9) { if (STAIRS.some((xs) => Math.abs(x + 0.8 - xs) < 2.2)) continue; S.push(q(x + 1.6, 10.75, x + 1.6, 12.95, 2, -2.49, sand)); }
    for (let x = -60; x < 36; x += 10) { if (STAIRS.some((xs) => Math.abs(x + 1 - xs) < 3)) continue; S.push(q(x, 8.45, x + 2, 8.98, 0.95, 0.01, pro)); }
    for (let x = -60; x < 40; x += 2) S.push(q(x, 10.0, x, 10.4, 1.05, 0.01, pro));
    for (const x of LAMPS_X) S.push(q(x, LAMP_Z, x, LAMP_Z + 0.16, 7.5, 0.01, pro));
    return S;
  }

  // marée exceptionnelle (tides.js) : dalles de sable du décor sous la mer, par paliers de 6 m (clé du décor, draw)
  const sandFaces = [];
  for (const m of M) if (isGround(m)) for (const f of m.faces) if (f.c !== '#3a80b8' && f.c !== '#3c84bc') sandFaces.push([f, f.c, Math.min(...f.i.map((k) => m.verts[k][2]))]);
  let flooded = false;
  function flood(sea) {
    const lim = shore < 64 ? 6 * Math.round(shore / 6) : -1;
    if (lim < 0 && !flooded) return;
    flooded = lim >= 0;
    for (const [f, c0, z] of sandFaces) { f.c = lim >= 0 && z >= lim - 1 ? sea.colors[0] : c0; f._rgb = undefined; } // dalle côté mer du rivage
  }
  // couleurs du décor selon la lumière : fenêtres et réverbères allumés, mer du jour (sea.js), grise sous la pluie
  function paintDecor(L) {
    const rw = rng(day * 13 + 3);
    const groups = new Map(); // carreaux d'une même fenêtre (f.wg, houses.js) : allumés ensemble
    for (const f of winFaces) {
      let c = f.wg === undefined ? undefined : groups.get(f.wg);
      if (c === undefined) { c = L.windows && rw() < 0.75 ? (rw() < 0.5 ? '#ffd77a' : '#ffc65a') : V.win; if (f.wg !== undefined) groups.set(f.wg, c); }
      f.c = c; f.e = c !== V.win || undefined; f._rgb = undefined;
    }
    for (const h of lampHeads) for (const f of h.mesh.faces) { f.c = L.lamps ? '#fff3c0' : '#ffffff'; f.e = L.lamps || undefined; f._rgb = undefined; }
    shadowOn = L.shadow !== 0;
    const sea = seaState(weather, L.kind === 'rain');
    for (const [f, k] of seaFaces) { f.c = sea.colors[k]; f._rgb = undefined; }
    flood(sea);
    paintKey = L.key + '|' + day;
    return sea;
  }

  // Décor de la lumière L rendu dans nb en plusieurs morceaux (générateur : une étape de quelques millisecondes à la fois),
  // masque de la mer compris, puis échangé avec le décor affiché ; jusque-là, l'ancien décor reste à l'écran.
  const bgR = createRenderer(RW, RH), gr = createRenderer(RW, RH), cached = () => true; // décor ; image de jeu
  // cached : préparation de chaque maillage gardée sur l'objet (fly-render.js, refaite si ses sommets changent) ; les objets
  // des animations rebâtis à chaque image ne coûtent pas plus, ceux qui sont gardés d'une image à l'autre coûtent moins
  function* backgroundSteps(L) {
    let t = performance.now(), ms = 0;
    const pause = function* () { ms += performance.now() - t; yield; t = performance.now(); }; // temps de travail seul
    if (nb.width !== bg.width || nb.height !== bg.height) { nb.width = bg.width; nb.height = bg.height; }
    const c = nbg, r = rng(day * 31 + 7);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    const sk = c.createLinearGradient(0, 0, 0, RH * L.skyH); L.sky.forEach((c, i) => sk.addColorStop(i / (L.sky.length - 1), c));
    c.fillStyle = sk; c.fillRect(0, 0, RW, RH);
    if (L.stars) for (let i = 0; i < 140; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; c.fillRect(r() * RW, r() * RH * 0.3, 2, 2); }
    if (L.sun) { const [sx, sy, a] = [L.sun[0] * RW, L.sun[1] * RH, L.sun[2]]; c.save();
      c.globalAlpha = 0.35 * a; c.fillStyle = '#fff0c0'; c.beginPath(); c.arc(sx, sy, 90, 0, 7); c.fill();
      c.globalAlpha = 0.6 * a; c.beginPath(); c.arc(sx, sy, 40, 0, 7); c.fill();
      c.globalAlpha = a; c.fillStyle = '#fff8e0'; c.beginPath(); c.arc(sx, sy, 18, 0, 7); c.fill(); c.restore(); }
    for (let i = 0; i < L.clouds; i++) { // nuages : grappes d'ellipses claires
      const cx = r() * RW, cy = 25 + r() * 95, s = 0.6 + r() * 0.8, col = L.kind === 'cloud' ? 'rgba(236,240,244,0.85)' : 'rgba(255,255,255,0.8)';
      c.fillStyle = col; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(cx + (k - 2) * 26 * s, cy - (k % 2) * 10 * s, 34 * s, 16 * s, 0, 0, 7); c.fill(); }
    }
    // fenêtres, réverbères, couleur de la mer ; vagues, moutons, ressac et reflets dans la couche animée
    const sea = paintDecor(L);
    const fixed = M.length + lampMeshes.length + east.length + modDecor.length, all = M.concat(lampMeshes, east, modDecor, shadowOn ? shadows(L.shadow) : []);
    // marée exceptionnelle (tides.js) : pas de vacanciers dans l'eau
    // de jour : bronzeurs selon l'affluence de la plage (rien sous la pluie) ; le soir du 14 juillet : plage pleine
    const beach = BEACH_S.slice(0, Math.round(L.beach * BEACH_S.length)).concat(L.phase === 'day' ? sunBeach.slice(0, Math.round(L.beach * SUNBATHERS)) : festBeach).filter((s) => s.pos[2] < shore - 1.5), o = {ambient:L.ambient, light:L.light, fog:L.fog, fogFar:L.fogFar, clip:false};
    yield* pause(); // même rendu que T.render (fly-render.js), découpé : maillages, tri, puis tracés par tranches
    bgR.begin(cam, o);
    for (let i = 0; i < all.length; i++) { bgR.add(all[i], i < fixed); if (i % 300 === 299) yield* pause(); }
    bgR.sprites(beach); bgR.sprites(havreSprites(L)); bgR.sort(); yield* pause(); // Le Havre à l'horizon (havre.js)
    for (let i = 0; i < bgR.count;) { i = bgR.draw(c, i, Math.min(i + 600, bgR.count)); yield* pause(); }
    bgR.render(c, ramp, cam, o, () => true);
    ms += performance.now() - t;
    // marée exceptionnelle : bande de la couche de la mer élargie par paliers, seulement quand la mer approche de la digue
    // (au-delà de z = 40, la mer sur le sable est peinte dans le décor : flood, ci-dessous)
    const td = tideDay(day); if (td.exc) td.near = shore < 64 ? Math.max(40, 6 * Math.round(shore / 6) - 12) : 58;
    yield* seaLayer.rebuildSteps(scale, L, sea, all, beach, day, td);
    yield* frontLayer.rebuildSteps(scale, nb, all.slice(0, fixed)); // en dernier : couche prête en même temps que le décor
    [bg, nb] = [nb, bg]; [bgg, nbg] = [nbg, bgg]; // le nouveau décor s'affiche avec son masque de mer
    stats.bgMs = ms + seaLayer.stats.maskMs;
  }
  let bgJob = null, bgJobKey = null;
  // décor de la lumière L : d'un coup s'il n'y a encore rien à montrer (début, nouvelle journée, taille du canevas),
  // sinon par étapes pendant budget millisecondes au plus par image (une étape commencée va jusqu'au bout)
  function background(L, budget) {
    if (L.key !== bgKey && L.key !== bgJobKey) { bgJob = backgroundSteps(L); bgJobKey = L.key; stats.bgFrame = 0; }
    if (!bgJob) return;
    const t0 = performance.now(), sync = bgKey === null;
    try {
      while (sync || performance.now() - t0 < budget) if (bgJob.next().done) { bgKey = bgJobKey; bgJob = null; bgJobKey = null; return; }
    } finally { if (!sync) stats.bgFrame = Math.max(stats.bgFrame, performance.now() - t0); } // plus long morceau d'une image
  }

  // gouttes de pluie : positions fixes qui défilent avec le temps réel (moins sur un appareil lent)
  const drops = []; { const r = rng(99); for (let i = 0; i < 420; i++) drops.push([r() * RW, r() * RH, 0.7 + r() * 0.6]); }
  function rain(now) {
    g.save(); g.strokeStyle = 'rgba(220,228,236,0.55)'; g.lineWidth = 1.2; g.beginPath();
    for (let i = 0, n = thin(drops.length, budgetOf(stats.slow).particles); i < n; i++) { const [x0, y0, v] = drops[i], fall = now * 0.6 * v, y = (y0 + fall) % (RH + 12) - 12, x = ((x0 - fall * 0.25) % RW + RW) % RW; g.moveTo(x, y); g.lineTo(x - 3, y + 12); }
    g.stroke(); g.restore();
  }
  function glows() {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const h of lampHeads) {
      const p = T.project(h.pos, view); if (!p) continue; const R = 1.6 * view.f / p[2];
      const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); gr.addColorStop(0, 'rgba(255,230,150,0.75)'); gr.addColorStop(0.25, 'rgba(255,210,110,0.3)'); gr.addColorStop(1, 'rgba(255,200,90,0)');
      g.fillStyle = gr; g.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R);
      const f = T.project([h.pos[0], 0, h.pos[2] - 0.8], view); if (!f) continue; const rx = 2.2 * view.f / f[2]; // halo au sol
      g.fillStyle = 'rgba(255,210,120,0.1)'; g.beginPath(); g.ellipse(f[0], f[1], rx, rx * 0.3, 0, 0, 7); g.fill();
    }
    g.restore();
  }

  // Camille, stand, promeneurs, clients et sprites des animations à la minute de jeu ; bulles des clients
  function people_(minute, L) {
    // la plaque SIGN du moteur (coupée au bord bas gauche de l'image) n'est plus dessinée (plaque du réverbère : town-sign.js)
    const spr = [camille_, ...(standK >= 1 ? standSpr : [])];
    // promeneurs d'ambiance (un tiers sur un appareil lent : density.js)
    const boost = crowdBoost(day, minute, seed), wanted = day === CROWD_DAY && boost > 1 && L.phase !== 'day' ? walkers.length : Math.round((L.phase === 'day' ? L.walkers * crowdAt(minute) : L.walkers) * boost); // affluence de l'heure (crowdAt), foule des grands jours (14 juillet, Tour de France, porte-avions) ; soir du 14 juillet : tous les promeneurs
    const b = budgetOf(stats.slow), nW = Math.min(walkers.length, thin(wanted, b.walkers));
    for (let i = 0; i < nW; i++) {
      const w = walkers[i], d = w.v * minute, h = w.span / 2, x = ((w.x0 * w.span / 90 + w.dir * d + h) % w.span + w.span) % w.span - h + (w.span < 90 ? FRONT_SHIFT : 0);
      w.spr.pos = [x, 0, avoidBox(x, w.lane, obstacle, w.lane < 7 ? -1 : 1)]; w.spr.o.walk = Math.floor(d / 0.6) % 2 === 0; spr.push(w.spr);
    }
    stats.walkersDrawn = nW;
    // clients de la chronologie (file et foule plafonnées : clientsShown de density.js)
    const bubbles = [], near = [];
    for (const c of clients) {
      if (minute < c.arrive - 160 || minute > c.end + 160) continue; // trajets de 50 m au plus
      const p = clientPos(clients, c, minute); if (p.state === 'hidden') continue;
      const q = T.project([p.x, 0.8, p.z], view);
      near.push({id:c.id, state:p.state, inField:!!q && q[0] > -40 && q[0] < RW + 40 && q[1] > -80 && q[1] < RH + 80, c, p});
    }
    const shown = clientsShown(near, b);
    stats.queueDrawn = 0; stats.clientsDrawn = 0;
    for (let i = 0; i < near.length; i++) {
      if (!shown[i]) continue;
      const {c, p} = near[i];
      if (p.state === 'queue') stats.queueDrawn++;
      if (near[i].inField) stats.clientsDrawn++;
      if (p.state !== 'queue') p.z = avoidBox(p.x, p.z, obstacle, -1); // les clients contournent le camion côté file
      let s = people.get(c.id); if (!s) { s = personSprite_(rndPerson(rng(c.id * 101 + day), {}), c.id * 7 + day); people.set(c.id, s); }
      s.pos = [p.x, 0, p.z]; s.o.walk = p.state !== 'queue' && p.step === 0; s.o.cup = p.cup;
      spr.push(s); if (p.bubble) bubbles.push([p, s.h, p.bubble]);
    }
    for (const s of extern) spr.push(s);
    return {spr, bubbles};
  }

  function draw(minute) {
    const now = performance.now();
    const L = lightAt(day, weather, minute);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    rainNow = L.kind === 'rain';
    shore = shoreNow(day, minute); // marée (tides.js) ; sur le sable sec, décor refait par paliers (vacanciers hors de l'eau)
    if (shore < 64) L.key += '|marée' + Math.round(shore / 6);
    if (flight && drawFlight(minute, L, now)) return;
    if (bgKey === null || L.key !== bgKey || bgJob) background(L, 9);
    g.drawImage(bg, 0, 0, RW, RH);
    seaLayer.draw(g, now, Math.min(shore, SEA_VIS)); // mer animée, sous le stand et les personnages ; estran dessiné jusqu'à SEA_VIS
    const {spr, bubbles} = people_(minute, L);
    // jardinières redessinées seulement devant un objet animé qui passe derrière elles (le décor est sous tous les objets
    // animés) ; moteur rapide (fly-render.js) : maillages fixes préparés une fois, sprites hors champ écartés
    const scn = standNow().slice();
    const sh = shadowOn && L.shadow ? standShadow(L.shadow) : null; if (sh) scn.unshift(sh);
    if (meshes.size) {
      const boxes = []; for (const m of meshes) { scn.push(m); boxes.push(screenBox(m, cam, T.project)); }
      for (const i of plantersOver(planterBox, boxes)) scn.push(planters[i]);
    }
    // objets animés sur la plage derrière les cabines : dessinés d'abord, puis recouverts par le premier plan de la digue
    const o = {ambient:L.ambient, light:L.light, fog:L.fog, fogFar:L.fogFar, clip:false}, part = (list) => {
      const p = [[], []]; for (const x of list) p[behindFront(x) ? 0 : 1].push(x); return p; };
    const [back, fore] = part(spr), [backM, foreM] = part(scn);
    let nS = 0, nF = 0;
    if (frontLayer.ok && (back.length || backM.length)) {
      gr.render(g, backM, cam, {...o, sprites:back}, cached); nS = gr.spriteCount; nF = gr.count - nS;
      frontLayer.draw(g);
      gr.render(g, foreM, cam, {...o, sprites:fore}, cached);
    } else gr.render(g, scn, cam, {...o, sprites:spr}, cached);
    stats.sprites = nS + gr.spriteCount; stats.faces = nF + gr.count - gr.spriteCount;
    finish(minute, L, now);
    // calques externes sous les bulles, puis toutes les bulles (clients et animations) placées ensemble, puis calques du dessus
    const project = (pt) => T.project(pt, view);
    for (const f of overlays) f(g, project);
    const list = [];
    for (const [p, h, text] of bubbles) { const q = project([p.x, h + 0.35, p.z]); if (q) list.push({x:q[0], y:q[1], text}); }
    for (const [pt, text] of said) { const q = project(pt); if (q) list.push({x:q[0], y:q[1], text}); }
    said.length = 0;
    if (!quiet) for (const b of placeBubbles(list)) bubbleHD(g, b.x, b.y, b.text, 18);
    for (const f of tops) f(g, project);
    measure(now);
    if (!bgJob && performance.now() - now < 12) idle(4); // préparation du vol par morceaux
  }
  // voile de couleur de l'heure, halos des réverbères, pluie
  function finish(minute, L, now) {
    const tint = tintAt(day, weather, minute);
    if (tint[3] > 0) { g.fillStyle = 'rgba(' + tint.slice(0, 3).map(Math.round).join(',') + ',' + tint[3].toFixed(3) + ')'; g.fillRect(0, 0, RW, RH); }
    if (L.lamps) glows();
    if (L.kind === 'rain') rain(now);
  }
  // mesure : images par seconde ; appareil lent recalculé en continu, avec hystérésis (nextSlow de density.js)
  function measure(now) {
    const dt = performance.now() - now; drawAcc += dt; fpsFrames++;
    if (!tFps) tFps = now;
    if (now - tFps >= 1000) { stats.fps = fpsFrames * 1000 / (now - tFps); stats.drawMs = drawAcc / fpsFrames; fpsFrames = 0; drawAcc = 0; tFps = now; }
    if (lastDraw) { slowSt = nextSlow(slowSt, now - lastDraw); stats.slow = slowSt.slow; }
    lastDraw = now;
  }

  // ---------- vue drone ----------
  // Pendant le vol, la caméra bouge : le décor pré-rendu et la couche animée de la mer (caméra fixe) sont laissés de côté,
  // et tout est rendu à chaque image par le moteur rapide (fly-render.js) à la résolution FLY_RES (mise à l'échelle),
  // sans ombres ni masque de mer.
  // Au retour, le décor pré-rendu sert tel quel ; il n'est re-rendu (une fois) que si la lumière a changé pendant le vol.
  const fl = document.createElement('canvas');
  const flg = fl.getContext('2d');
  let post = null, flyStatic = null;
  // décor du vol : longs profilés (colline, falaises) recoupés en tranches de 20 m (seules les tranches dans le champ sont
  // dessinées) ; arbres de la colline posés sur la pente (vus d'en haut, ceux du haut flottaient) ; puis par maillage
  // son centre, son rayon et son épaisseur moyenne (deuxième dimension de la boîte)
  const hillTop = (z) => z >= -14 ? 0 : z >= -40 ? 4 + (-14 - z) * 22 / 26 : 26 + Math.min(50, -40 - z) * 8 / 50;
  const TREES = new Set(['#4f7a3a', '#456c34']);
  // profilé d'extrudeX (monde3d.js) : n sommets en x0, n en x1, deux faces d'extrémité puis n faces de côté
  function sliceX(m) {
    if (m.verts.length % 2 || m.verts.length < 6) return [m];
    const n = m.verts.length / 2, x0 = m.verts[0][0], x1 = m.verts[n][0];
    if (m.faces.length !== n + 2 || Math.abs(x1 - x0) <= 40 || m.verts.some((v, k) => v[0] !== (k < n ? x0 : x1))) return [m];
    const cuts = Math.ceil(Math.abs(x1 - x0) / 20), prof = m.verts.slice(0, n), out = [];
    for (let k = 0; k < cuts; k++) {
      const xa = x0 + (x1 - x0) * k / cuts, xb = x0 + (x1 - x0) * (k + 1) / cuts;
      out.push({verts:[...prof.map((v) => [xa, v[1], v[2]]), ...prof.map((v) => [xb, v[1], v[2]])], faces:m.faces.filter((f, j) => j > 1 || (j === 0 && k === 0) || (j === 1 && k === cuts - 1))});
    }
    return out;
  }
  // sol du vol : dalles de sable et de mer plus grandes que celles du décor (moins de faces), dessinées avant tout le reste
  // et sans joint clair (seam, fly-render.js) ; la mer prend la couleur du jour (seaFaces)
  function flyGround() {
    const verts = [], faces = [], grid = (x0, x1, dx, zs, y, col, sea) => {
      for (let x = x0, i = 0; x < x1; x += dx, i++) zs.slice(1).forEach((z, j) => {
        const k = verts.length, xb = Math.min(x + dx, x1), c = col(i, j);
        verts.push([x, y, zs[j]], [xb, y, zs[j]], [xb, y, z], [x, y, z]);
        const f = {i:[k, k + 1, k + 2, k + 3], c, seam:true}; faces.push(f); if (sea) seaFaces.push([f, (i + j) % 2 ? 0 : 1]);
      });
    };
    const alt = (a, b) => (i, j) => ((i + j) % 2 ? a : b);
    // promenade (dalles d'origine de 2 m gardées dans le champ de la caméra de jeu, x ≥ -40) et rue, à plat en y = 0
    const pro = ['#9c4f46', '#984b43', '#a05349'];
    grid(-1000, -40, 10, [-2, 4, 10], 0, (i, j) => pro[(i * 2 + j) % 3]);
    grid(-1000, 60, 40, [-14, -8, -2.4], 0, alt('#7b7f86', '#777b82'));
    grid(-1600, 300, 40, [10.55, 36, 62], -2.5, alt('#dcc79c', '#d8c398'));
    grid(-7000, -1600, 300, [10.55, 40, 62], -2.5, alt('#dcc79c', '#d8c398'));
    grid(300, 3300, 150, [10.55, 36, 62], -2.5, alt('#dcc79c', '#d8c398'));
    grid(-7000, 3300, 100, [62, 71.5], -2.5, () => '#b9a57c');
    grid(-7000, 3300, 100, [71.5, 73], -2.52, () => '#c9b68e');
    // mer : dalles de même taille sur 5 km (le brouillard, calculé par face, ne fait pas de marche entre deux tailles)
    grid(-7000, -2000, 250, [73, 145, 250, 430], -2.55, alt('#3a80b8', '#3c84bc'), true);
    grid(-2000, 3000, 80, [73, 100, 145, 210, 300, 430], -2.55, alt('#3a80b8', '#3c84bc'), true);
    grid(3000, 5000, 250, [73, 145, 250, 430], -2.55, alt('#3a80b8', '#3c84bc'), true);
    for (const [a, b, dx] of [[-7000, -2000, 500], [-2000, 3000, 125], [3000, 5000, 500]]) grid(a, b, dx, [430, 560, 720, 950, 1300, 2000, 4000], -2.55, alt('#3a80b8', '#3c84bc'), true);
    paintKey = null; // couleur de la mer du jour à la prochaine image
    flyGnd = {verts, faces}; flyZ0 = verts.map((v) => (v[1] < -2 ? v[2] : NaN)); flyShore = 73;
    return flyGnd; // un seul maillage : jamais écarté par sa taille
  }
  // marée (tides.js) : rangées du sable et de la mer déplacées jusqu'au rivage du moment (nouveau tableau de sommets :
  // préparation du moteur refaite, fly-render.js) ; flaques et rivières de l'estran découvert
  let flyGnd = null, flyZ0 = null, flyShore = 73;
  function flyTide(S) {
    const q = Math.round(S);
    if (!flyGnd || q === flyShore) return;
    flyShore = q; flyGnd.verts = flyGnd.verts.map((v, i) => (flyZ0[i] === flyZ0[i] ? [v[0], v[1], flyShoreZ(flyZ0[i], q)] : v));
  }
  const tree = (m) => {
    if (m.verts.length !== 9 || !m.faces.every((f) => TREES.has(f.c)) || m.verts.some((v) => v[2] > -14)) return m;
    const bottom = Math.min(...m.verts.map((v) => v[1])), dy = hillTop(m.verts[8][2]) - 1 - bottom;
    return Math.abs(dy) < 0.5 ? m : {verts:m.verts.map((v) => [v[0], v[1] + dy, v[2]]), faces:m.faces};
  };
  // maillages vus du drone (fly-list.js) : candidats calculés une fois par type de trajet, puis filtrés à chaque image sans
  // allocation (petits objets au loin et objets de moins de FLY.px pixels écartés, niveau de détail selon la distance : lodHidden)
  const focal = (fov) => (RW / 2) / Math.tan(fov * Math.PI / 360), flySel = [], candCache = new Map();
  let cands = null, candPath = null;
  // préparation du vol par petits morceaux pendant les images de jeu (idle) : décor du vol, données de rendu des
  // maillages, candidats des trois trajets ; terminée d'un coup si un vol part avant
  function* flyPrep() {
    post = postMeshes(T);
    const src = M.filter((m) => !isGround(m) && !isPavement(m)), list = [];
    // dalles fines de la promenade près du stand, au sol comme les autres
    for (const m of M) if (isPavement(m)) { const faces = m.faces.filter((f) => f.i.every((k) => m.verts[k][0] >= -40 - 1e-6)).map((f) => ({...f, seam:true}));
      if (faces.length) list.push({verts:m.verts, faces}); }
    for (let i = 0; i < src.length; i++) { const m = src[i]; for (const p of m.lod ? [m, ...m.lod] : sliceX(m)) list.push(tree(p)); if (i % 400 === 399) yield; }
    list.push(flyGround(), backLand(), ...lampMeshes, ...ramp, ...east, ...mastMeshes(T), ...post); // backLand : arrière-pays (vue à 100 m)
    list.push(...avenueMeshes()); // avenue du front de mer vue du drone : trottoir clair, ligne médiane, passages piétons
    for (const m of modDecor) list.push(...(m.lod ? [m, ...m.lod] : [m])); // modules : niveaux de détail comme decor.js (lodHidden)
    const items = [];
    for (let i = 0; i < list.length; i += 500) { items.push(...flyItems(list.slice(i, i + 500))); yield; }
    for (let i = 0; i < items.length; i++) { prepared(items[i].m); if (i % 300 === 299) yield; }
    flyStatic = items;
    for (const kind of ['survol', 'est', 'camille', 'zenith']) {
      const ps = samplePoses(flightPath(kind, day), focal), c = [];
      for (let i = 0; i < items.length; i += 1500) { c.push(...flyCandidates(items.slice(i, i + 1500), ps)); yield; }
      candCache.set(kind, c);
    }
    // préchauffage (première image du vol sans à-coup) : image du vol allouée, tampons du moteur à leur taille, code du
    // moteur compilé, sur la première pose des survols
    fl.width = Math.round(RW * FLY_RES); fl.height = Math.round(RH * FLY_RES); flg.fillStyle = '#000'; flg.fillRect(0, 0, 1, 1);
    for (const kind of ['survol', 'est']) {
      const q = flightPath(kind, day).at(0), v = T.camera(q.pos, q.target, q.fov);
      fr.begin(v, {minArea:1}); for (const m of flySelect(candCache.get(kind), v, flySel, lodHidden)) fr.add(m, true); fr.sort(); yield;
    }
  }
  let prepJob = flyPrep();
  // vols des modules (et plan rapproché d'un visiteur) : candidats calculés par morceaux (fly-list.js), à l'avance quand le
  // vol est prévisible (prefly, appelé par anims.js quelques minutes de jeu avant), sinon au départ du vol ; en attendant,
  // choix image par image parmi tout le décor du vol (pas d'image de 70 à 120 ms au premier vol d'un nouveau type)
  const pathCands = new Map(), pathJobs = new Map(); // clé du trajet (pathKey) -> candidats ; -> {path, job} à calculer
  let flyJob = null, flyKey = null, candLive = false; // calcul en cours pendant le vol ; choix image par image (trajet live)
  const PATH_KEEP = 12;
  function prefly(path) {
    const key = pathKey(path);
    if (key && !pathCands.has(key) && !pathJobs.has(key)) pathJobs.set(key, {path, job:null});
  }
  const keep = (key, c) => { pathCands.set(key, c); if (pathCands.size > PATH_KEEP) pathCands.delete(pathCands.keys().next().value); };
  function idle(budget) { // travail de préparation tant qu'il reste du temps dans l'image
    const t0 = performance.now();
    if (prepJob) {
      while (performance.now() - t0 < budget) if (prepJob.next().done) { prepJob = null; break; }
      if (prepJob) return;
    }
    for (const [key, e] of pathJobs) {
      const left = budget - (performance.now() - t0); if (left <= 0) return;
      e.job ||= candidateJob(flyStatic, samplePoses(e.path, focal));
      if (stepJob(e.job, left, () => performance.now())) { keep(key, e.job.out); pathJobs.delete(key); }
    }
  }
  function flyMeshes(v) {
    if (prepJob) { while (!prepJob.next().done); prepJob = null; }
    const p = flight.path;
    if (candPath !== p) { // vol abrégé : candidats du trajet en cours ; plan rapproché qui suit Camille : calculés pour ce vol
      // trajet qui dépend de l'état du jeu à chaque image (live : regard qui suit le Rafale) : pas de liste préparée, choix
      // image par image dans tout le décor (une liste tirée des poses du départ laisserait la vue vide quand le regard
      // tourne) ; un vol abrégé garde ce choix, comme celui d'un vol dont la liste n'était pas encore prête
      const retour = p.kind === 'retour';
      candLive = !!p.live || (retour && (candLive || !!flyJob));
      candPath = p; flyJob = null; stats.flyJob = 0; stats.flyJobMs = 0; stats.flyItems = flyStatic.length;
      if (candLive) { /* choix image par image */ }
      else if (retour && cands) { /* mêmes candidats */ }
      else if (candCache.has(p.kind) && !p.follow && !('bubbles' in p)) cands = candCache.get(p.kind);
      else {
        flyKey = pathKey(p);
        if (flyKey && pathCands.has(flyKey)) cands = pathCands.get(flyKey);
        else { flyJob = pathJobs.get(flyKey)?.job || candidateJob(flyStatic, samplePoses(p, focal)); pathJobs.delete(flyKey); }
      }
    }
    if (candLive) return flySelect(flyStatic, v, flySel, lodHidden);
    if (flyJob) { // calcul par morceaux de 3 ms pendant les premières images du vol
      const t0 = performance.now(), done = stepJob(flyJob, 3, () => performance.now());
      stats.flyJob = (stats.flyJob || 0) + 1; stats.flyJobMs = (stats.flyJobMs || 0) + performance.now() - t0; // mesures
      if (!done) return flySelect(flyStatic, v, flySel, lodHidden);
      cands = flyJob.out; if (flyKey) keep(flyKey, cands); flyJob = null;
    }
    return flySelect(cands, v, flySel, lodHidden);
  }
  const fr = createRenderer(RW, RH), FLY_RES = budgetOf(false).flyRes; // moteur rapide du vol ; résolution du vol (fraction du repère 960×540 ; appareil lent : density.js)
  const players = new Map();
  const swimmer = (b) => ({pos:b.pos, h:0.55, px:12, draw:(gg) => { // tête, bras qui nagent, rides dans l'eau
    gg.strokeStyle = 'rgba(255,255,255,0.75)'; gg.lineWidth = 1; gg.beginPath(); gg.ellipse(0, 0, 7, 2, 0, 0, 7); gg.stroke();
    gg.fillStyle = '#e0b48a'; gg.beginPath(); gg.arc(0, -3, 2.6, 0, 7); gg.fill();
    gg.fillStyle = b.id % 3 ? '#3a2a1e' : '#d8312f'; gg.beginPath(); gg.arc(0, -4, 2.6, Math.PI, 0); gg.fill();
    gg.strokeStyle = '#e0b48a'; gg.lineWidth = 1.6; gg.beginPath(); const s = b.stroke ? 1 : -1; gg.moveTo(-2, -2); gg.lineTo(-4 * s - 1, -6); gg.moveTo(2, -2); gg.lineTo(4 * s + 1, -1); gg.stroke();
  }});
  const ball = (b) => ({pos:b.pos, h:0.35, px:7, draw:(gg) => {
    ['#e23b2e', '#ffffff', '#3a7bd5', '#f2b21a'].forEach((c, k) => { gg.fillStyle = c; gg.beginPath(); gg.moveTo(0, -3.5); gg.arc(0, -3.5, 3.5, k * Math.PI / 2, (k + 1) * Math.PI / 2); gg.fill(); });
  }});
  function beachSprites(L, sea, t) {
    const out = [];
    for (const b of beachLife(sea, L.beach, t)) {
      if (b.kind === 'swimmer') { b.pos[2] += Math.max(0, shore - 73); out.push(swimmer(b)); } // nageurs au-delà du rivage (marée)
      else if (b.pos[2] >= shore - 1.5) continue; // joueurs de ballon : pas dans l'eau (marée exceptionnelle)
      else if (b.kind === 'ball') out.push(ball(b));
      else { let s = players.get(b.id); if (!s) { s = personSprite_(rndPerson(rng(500 + b.id), {}), 500 + b.id); players.set(b.id, s); } s.pos = b.pos; out.push(s); }
    }
    return out;
  }
  // repère « VUE DRONE » ; plan rapproché : cadre de caméra et voyant REC (maquettes/digue3d.html, vue 5)
  function droneHud(kind, now) {
    g.save(); g.font = '700 15px "Segoe UI", "Trebuchet MS", Arial, sans-serif'; g.textBaseline = 'middle';
    if (kind === 'camille') {
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; const m = 24, l = 50;
      for (const [x, y, sx, sy] of [[m, m, 1, 1], [RW - m, m, -1, 1], [m, RH - m, 1, -1], [RW - m, RH - m, -1, -1]]) { g.beginPath(); g.moveTo(x, y + sy * l); g.lineTo(x, y); g.lineTo(x + sx * l, y); g.stroke(); }
    }
    // au milieu, sous les bandeaux du haut (l'ardoise occupe le coin en bas à gauche)
    const label = kind === 'camille' ? 'REC' : 'VUE DRONE', w = g.measureText(label).width + (kind === 'camille' ? 46 : 28), x = RW / 2 - w / 2;
    g.fillStyle = 'rgba(20,22,30,0.6)'; g.beginPath(); g.roundRect(x, 58, w, 28, 8); g.fill();
    if (kind === 'camille' && Math.floor(now / 500) % 2) { g.fillStyle = '#e23b2e'; g.beginPath(); g.arc(x + 17, 72, 7, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff'; g.fillText(label, x + (kind === 'camille' ? 32 : 14), 72);
    g.restore();
  }
  // image du vol ; false quand le vol est fini (l'image de jeu est dessinée normalement)
  const havreFly = {key:null, list:[]};
  function drawFlight(minute, L, now) {
    const t = (now - flight.t0) / 1000;
    if (t >= flight.path.duration) { const r = flight.resolve; flight = null; view = cam; r(); return false; }
    const pose = flight.path.at(t);
    view = T.camera(pose.pos, pose.target, pose.fov);
    const sea = paintKey === L.key + '|' + day ? seaState(weather, L.kind === 'rain') : paintDecor(L);
    const res = budgetOf(stats.slow).flyRes; // appareil lent : vol moins fin (density.js)
    if (fl.width !== Math.round(RW * res)) { fl.width = Math.round(RW * res); fl.height = Math.round(RH * res); }
    flg.setTransform(res, 0, 0, res, 0, 0);
    const sk = flg.createLinearGradient(0, 0, 0, RH * L.skyH); L.sky.forEach((c, i) => sk.addColorStop(i / (L.sky.length - 1), c));
    flg.fillStyle = sk; flg.fillRect(0, 0, RW, RH);
    const ts = now / 1000;
    // faces de moins d'un pixel réel écartées
    fr.begin(view, {ambient:L.ambient, light:L.light, fog:L.fog, fogFar:L.fogFar * 2.5, minArea:1 / (res * res), seam:1.5 / res, lod:true}); // lod : personnes lointaines en silhouette (fly-render.js) // dalles du sol agrandies : pas de joint clair
    const fm = flyMeshes(view); flyTide(Math.min(shore = shoreNow(day, minute), SEA_VIS)); // marée : sol du vol au rivage du moment
    for (const m of fm) fr.add(m, true);
    const est = estranMeshes(Math.min(shore, SEA_VIS)); if (est) fr.add(est, true);
    for (const m of standNow()) fr.add(m, true);
    for (const m of meshes) fr.add(m, true); // préparation en cache sur le maillage (refaite si ses sommets changent)
    if (Math.hypot(view.pos[0] + 79, view.pos[2] - 10) < 330) for (const m of flagMeshes(T, sea.wind, ts)) fr.add(m);
    if (Math.hypot(view.pos[0] - POST.x, view.pos[2] - POST.z) < 330) fr.add(flagMesh(T, () => FLAG_COLOR[lifeguardFlag(sea)], ...postFlagTop(), sea.wind, ts, {len:1.1, hgt:0.7, cols:4, rows:2}));
    const {spr} = people_(minute, L), nb = Math.round(L.beach * BEACH_S.length * budgetOf(stats.slow).beach); // appareil lent : moins de vacanciers
    for (let i = 0; i < nb; i++) if (BEACH_S[i].pos[2] < shore - 1.5) spr.push(BEACH_S[i]);
    for (const s of beachSprites(L, sea, ts)) spr.push(s);
    if (havreFly.key !== L.key) { havreFly.key = L.key; havreFly.list = havreSprites(L); }
    for (const s of havreFly.list) { const q = T.project(s.pos, view); if (q && q[0] > -300 && q[0] < RW + 300) spr.push(s); } // Le Havre à l'horizon (havre.js), s'il est dans le champ
    fr.sprites(spr); fr.sort(); fr.draw(flg);
    stats.flyFaces = fr.count; stats.flyFills = fr.fills; stats.flySprites = fr.spriteCount;
    g.imageSmoothingEnabled = true; g.drawImage(fl, 0, 0, RW, RH);
    finish(minute, L, now);
    const project = (pt) => T.project(pt, view);
    for (const f of overlays) f(g, project);
    if (flight.path.bubbles) { // plan rapproché pendant un tour en skate : on lit la discussion
      const list = []; for (const [pt, text] of said) { const q = project(pt); if (q) list.push({x:q[0], y:Math.max(q[1], 150), text}); } // sous les bandeaux du haut
      if (!quiet) for (const b of placeBubbles(list)) bubbleHD(g, b.x, b.y, b.text, 18);
    }
    said.length = 0; // sinon, pas de bulles vues du drone
    droneHud(flight.path.kind, now);
    for (const f of tops) f(g, project);
    const dt = performance.now() - now;
    stats.flyMs = stats.flyMs ? stats.flyMs * 0.9 + dt * 0.1 : dt; stats.flyMax = Math.max(stats.flyMax, dt);
    measure(now);
    return true;
  }
  /** Vol de la caméra (trajet de flightPath) ; la promesse se résout au retour à la vue de jeu. */
  function fly(path) {
    if (flight) return flight.promise;
    let resolve; const promise = new Promise((r) => { resolve = r; });
    flight = {path, t0:performance.now(), resolve, promise}; stats.flyKind = path.kind; // vérification : type du dernier vol
    return promise;
  }
  /** Vol abrégé (un toucher) : retour en douceur à la vue de jeu. */
  function land() {
    if (!flight || flight.path.kind === 'retour') return;
    const now = performance.now(), pose = flight.path.at(Math.min((now - flight.t0) / 1000, flight.path.duration));
    flight.path = landingPath(pose); flight.t0 = now;
  }

  setDay(SUNNY, 0, 1);
  return {setDay, setTimeline, draw, resize, project:(pt) => T.project(pt, view), get camF() { return view.f; }, get camPos() { return view.pos; },
    fly, land, prefly, get flying() { return !!flight; }, get raining() { return rainNow; }, get sunny() { return shadowOn; },
    meshes:{add:(m) => meshes.add(m), remove:(m) => meshes.delete(m)}, sprites:{add:(s) => extern.add(s), remove:(s) => extern.delete(s)},
    overlays:{add:(f, top) => (top ? tops : overlays).add(f), remove:(f) => { overlays.delete(f); tops.delete(f); }},
    bubbles:{add:(pt, text) => said.push([pt, text])}, setQuiet:(on) => { quiet = !!on; }, setStandMode, setObstacle:(box) => { obstacle = box || null; }, camille:camille_, stats};
}
