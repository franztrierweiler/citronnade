// Incidents de l'été (catalogue n° 204, 205, 219, 248, 249, 250). Module du registre (registry.js).
// - Jours du calendrier (events.js, sans annonce) : voilier échoué (219), hélicoptère de secours (204), feu de poubelle (205) ;
//   leur effet sur la demande y est déjà chiffré.
// - Ambiance pure, tirée avec un générateur propre : parachutiste (248, après-midi de beau temps sans vent fort),
//   chevaux au galop (249, matin tôt à marée basse), sauvetage d'un nageur (250, mer agitée). Jamais un jour d'événement.
// Ventes et autres animations inchangées à graine égale.
import { registerAnimations } from './registry.js';
import { eventsOn } from '../sim/events.js';
import { truthOf } from '../sim/weather.js';
import { isGreyDay } from '../sim/grey.js';
import { createRng } from '../sim/rng.js';
import { seaState } from './sea.js';
import { frameFlight } from './drone-view.js';
import { firePose as fireTruckPose, fireMeshes, fireDecals, fireBox } from './firetruck.js';
import { farFrom } from './vehicle-kit.js';
import { headingOf } from './pose3d.js';
import { tractorPose as tractor3dPose, tractorMeshes, tractorDecals, tractorHitch } from './tractor3d.js';
import { sailboatPose, sailboatMeshes, sailboatDecals, liftFor } from './sailboat3d.js';
import { heliPose3d, heliMeshes, heliDecals, heliHub, heliWinch, rotorDisc, HELI } from './heli3d.js';
import { planePose, planeMeshes, planeDecals } from './plane3d.js';
import { buggyPose, buggyMeshes, buggyDecals } from './buggy3d.js';
import { tideAt, tideLevel, setTideSeed } from './tides.js';

export const INC_N = {voilier:219, helico:204, poubelle:205, para:248, chevaux:249, sauvetage:250};
export const INC_TX = {
  boat1:'Tu as vu le voilier sur la plage ?', boat2:'Il s\'est échoué cette nuit, le pauvre.',
  boat3:'La police a fermé la plage.', boat4:'Le tracteur arrive, la mer monte !', boatCheer:'Bravo ! Il flotte !',
  heli1:'Regarde, l\'hélicoptère de la gendarmerie !', heli2:'Un véliplanchiste en difficulté…', heliCheer:'Ouf, il est sauvé ! Bravo !',
  fire1:'Au feu ! La poubelle brûle !', fire2:'Reculez, il y a de la fumée !', fireCheer:'Merci les pompiers !',
  para1:'Oh, un parachutiste !', para2:'Regarde sa voile bleu, blanc, rouge !', paraCheer:'Bravo ! Pile sur le sable !',
  horse1:'Oh, les chevaux !', horse2:'Ils viennent du haras, à côté.',
  swim1:'Au secours !', swim2:'Les sauveteurs arrivent !', swimCheer:'Bravo les sauveteurs !',
};
export const incidentTexts = () => Object.values(INC_TX);

// repères (m) : sable à y = -2,5 ; mer à -2,55 ; muret à z = 10 ; poubelle près du stand (monde3d.js)
const SAND = -2.5, SEA = -2.55;
export const BOAT = [20, SAND, 66.5], BIN = [25, 0, 8.97], LAND = [12, SAND, 34], POST = [-24, SAND, 44];
const CROWD = [[13.6, 9.45], [16.8, 9.5], [18.2, 9.4], [20.6, 9.5], [22.4, 9.45], [24.1, 9.5]];

const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const ease = (k) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
const quietDay = (seed, day) => eventsOn(seed, day).every((e) => e.ambient); // aucun événement (sauf d'ambiance, cirque)
const calEvent = (seed, day, id) => eventsOn(seed, day).some((e) => e.id === id);

// ---------- planification ----------
/** Minute de remise à l'eau du voilier : la marée montante atteint le bateau (rivage ≤ 69 m), sinon 15 h. */
export function towMinute(seed, day) {
  for (let t = 90; t <= 760; t += 5) { const a = tideAt(seed, day, t); if (a.rising && a.shore <= BOAT[2] + 2.5) return t; }
  return 360;
}
/** Jours tirés une ou deux fois dans l'été parmi ceux qui conviennent, à gap jours d'écart au moins. */
function pickDays(seed, salt, ok, n, gap) {
  const r = createRng(((seed | 0) * 2654435 + salt * 7919) >>> 0), pool = [];
  for (let d = 3; d <= 62; d++) if (ok(d)) pool.push(d);
  const out = [];
  for (let k = 0; k < n && pool.length; k++) {
    const d = pool[Math.floor(r() * pool.length)];
    if (out.every((x) => Math.abs(x - d) >= gap)) out.push(d);
    if (r() < 0.35) break;
  }
  return out.sort((a, b) => a - b);
}
const fineAfternoon = (w) => !!w && !isGreyDay(w) && !w.slots[1].rain && !w.slots[2].rain && w.slots[1].temp >= 22;
// jours tirés, par été (tableau de la météo) et graine : calculés une fois
const memo = new WeakMap();
const cached = (key, seed, weather, f) => { let m = memo.get(weather); if (!m) memo.set(weather, m = new Map()); const k = key + seed; if (!m.has(k)) m.set(k, f()); return m.get(k); };
export function paraDays(seed, weather) { return cached('para', seed, weather, () => paraDays_(seed, weather)); }
export function horseDays(seed, weather) { return cached('horse', seed, weather, () => horseDays_(seed, weather)); }
export function swimDays(seed, weather) { return cached('swim', seed, weather, () => swimDays_(seed, weather)); }
function paraDays_(seed, weather) {
  return pickDays(seed, 248, (d) => quietDay(seed, d) && fineAfternoon(weather[d - 1]) && (truthOf(weather[d - 1]).wind || 0) < 3, 2, 10);
}
/** Matin tôt à marée basse (hauteur < 0,3 entre 9 h 10 et 10 h 30), sans pluie. */
export const horseMinute = (day) => { for (let t = 10; t <= 90; t += 5) if (tideLevel(day, t) < 0.3) return t; return -1; };
function horseDays_(seed, weather) {
  return pickDays(seed, 249, (d) => quietDay(seed, d) && !weather[d - 1].slots[0].rain && horseMinute(d) >= 0, 3, 5);
}
/** Mer agitée : nageur en difficulté à un moment où la mer est assez proche (rivage < 110 m), l'après-midi. */
export function swimMinute(seed, day) { for (let t = 240; t <= 520; t += 10) if (tideAt(seed, day, t).shore < 110) return t; return -1; }
function swimDays_(seed, weather) {
  return pickDays(seed, 250, (d) => quietDay(seed, d) && seaState(weather[d - 1]).state === 'agitée' && !weather[d - 1].slots[1].rain && swimMinute(seed, d) >= 0, 2, 7);
}

/** Incidents du jour : items {n, kind, t, dur, …}. */
export function planIncidents(day, state, ctx = {}) {
  const seed = state.seed, w = state.weather, r = ctx.rng || createRng(((seed | 0) * 31 + day * 977 + 5) >>> 0), out = [];
  if (calEvent(seed, day, 'voilier')) { const tow = towMinute(seed, day); out.push({n:219, kind:'voilier', t:0, dur:Math.min(840, tow + 45), tow}); }
  if (calEvent(seed, day, 'helico')) { const t = 300 + Math.floor(r() * 120); out.push({n:204, kind:'helico', t, dur:42, wz:Math.max(88, tideAt(seed, day, t).shore + 25)}); }
  if (calEvent(seed, day, 'poubelle')) out.push({n:205, kind:'poubelle', t:180 + Math.floor(r() * 300), dur:50});
  if (paraDays(seed, w).includes(day)) out.push({n:248, kind:'para', t:300 + Math.floor(r() * 150), dur:38, turn:r() < 0.5 ? 1 : -1});
  if (horseDays(seed, w).includes(day)) {
    const t = horseMinute(day), shore = tideAt(seed, day, t).shore;
    out.push({n:249, kind:'chevaux', t, dur:22, count:3 + Math.floor(r() * 3), z:Math.min(80, shore - 8), coats:[0, 1, 2, 3, 4].map(() => Math.floor(r() * 4))});
  }
  if (swimDays(seed, w).includes(day)) { const t = swimMinute(seed, day); out.push({n:250, kind:'sauvetage', t, dur:42, sz:tideAt(seed, day, t).shore + 12}); }
  return out;
}

// ---------- poses (pures, testées) ----------
/** Voilier : {boat:[x, y, z], heel, float, tractor:[x, y, z]|null, tape, police, cheer, say}. */
export function voilierPose(it, m) {
  const tow = it.tow, arrive = tow - 25;
  let boat = BOAT, heel = 0.38, float = false, tractor = null;
  if (m >= arrive && m < tow + 30) {
    const from = [48, SAND, 28], hitch = [BOAT[0] + 7, SAND, BOAT[2] - 3];
    tractor = m < tow ? lerp3(from, hitch, (m - arrive) / 15) : m < tow + 12 ? lerp3(hitch, [hitch[0] + 3, SAND, hitch[2] + 9], (m - tow) / 12)
      : lerp3([hitch[0] + 3, SAND, hitch[2] + 9], from, (m - tow - 14) / 16);
  }
  if (m >= tow) {
    const k = (m - tow) / 12;
    boat = lerp3(BOAT, [BOAT[0] + 3, SEA, BOAT[2] + 9], k); heel = lerp(0.38, 0, k * 1.3); float = k >= 0.75;
    if (m >= tow + 12) { const k2 = (m - tow - 12) / 30; boat = lerp3([BOAT[0] + 3, SEA, BOAT[2] + 9], [BOAT[0] + 40, SEA, BOAT[2] + 120], ease(k2)); }
  }
  const cheer = m >= tow + 10 && m < tow + 22;
  const say = cheer ? INC_TX.boatCheer : m >= arrive && m < tow ? INC_TX.boat4 : m > 15 && m < tow - 30 ? [INC_TX.boat1, INC_TX.boat2, INC_TX.boat3][Math.floor(m / 14) % 3] : null;
  return {boat, heel, float, tractor, tape:m < tow + 6, police:m < tow + 20, cheer, say};
}
/** Hélicoptère : {heli:[x, y, z], person:[x, y, z]|null (treuillé), surfer (encore dans l'eau), cable, say}. */
export function heliPose(it, m) {
  const W = [Math.round(it.wz * 0.8), SEA, it.wz], hover = [W[0], 16, W[2]];
  let heli;
  if (m < 8) heli = lerp3([-160, 45, it.wz + 40], hover, ease(m / 8));
  else if (m < 30) heli = [hover[0] + Math.sin(m * 1.3) * 0.3, hover[1], hover[2]];
  else heli = lerp3(hover, [260, 60, it.wz + 60], ease((m - 30) / 12));
  let cable = 0, person = null, surfer = m < 16;
  if (m >= 10 && m < 30) {
    const len = hover[1] - SEA;
    cable = m < 14 ? len * (m - 10) / 4 : m < 16 ? len : len * (1 - (m - 16) / 10);
    if (m >= 16) person = [heli[0], heli[1] - Math.max(1.5, cable), heli[2]];
  }
  const say = m >= 2 && m < 12 ? INC_TX.heli1 : m >= 12 && m < 22 ? INC_TX.heli2 : m >= 28 && m < 40 ? INC_TX.heliCheer : null;
  return {heli, person, surfer, cable:Math.max(0, cable), say, W};
}
/** Feu de poubelle : {fire (0..1), smoke (0..1), white (fumée blanchie), truck:[x, z]|null, firemen:[[x, z, spray]], siren, say}. */
export function firePose(it, m) {
  const fire = m < 19 ? Math.min(1, m / 4) : Math.max(0, 1 - (m - 19) / 4);
  const smoke = m < 30 ? Math.min(1, m / 5) : Math.max(0, 1 - (m - 30) / 6), white = m >= 19;
  let truck = null; const firemen = [];
  if (m >= 8 && m < 46) truck = m < 14 ? [lerp(62, 30, ease((m - 8) / 6)), 6.4] : m < 38 ? [30, 6.4] : [lerp(30, 62, ease((m - 38) / 8)), 6.4];
  for (let i = 0; i < 2; i++) {
    if (m < 14 || m >= 37) continue;
    const at = [BIN[0] + 2.2 + i * 1.1, BIN[2] - 1.4 - i * 0.5], home = [29.5 - i, 6.6];
    const k = m < 17 ? (m - 14) / 3 : m < 34 ? 1 : 1 - (m - 34) / 3;
    firemen.push([lerp(home[0], at[0], k), lerp(home[1], at[1], k), m >= 17 && m < 30 && i === 0]);
  }
  const say = m >= 1 && m < 7 ? INC_TX.fire1 : m >= 7 && m < 14 ? INC_TX.fire2 : m >= 32 && m < 42 ? INC_TX.fireCheer : null;
  return {fire, smoke, white, truck, firemen, siren:m >= 8 && m < 16, say};
}
/** Parachutiste : {plane:[x, y, z]|null, jumper:[x, y, z]|null, open (voile ouverte), folded (voile pliée au sol), say}. */
export function paraPose(it, m) {
  const plane = m < 10 ? [lerp(-260, 300, m / 10), 160, 190] : null;
  let jumper = null, open = false, folded = false;
  if (m >= 4 && m < 7) jumper = [lerp(-36, -30, (m - 4) / 3), lerp(160, 110, ((m - 4) / 3) ** 2), 190];
  else if (m >= 7 && m < 27) { // spirale au-dessus de la mer, puis approche vers la plage
    const k = (m - 7) / 20, a = k * Math.PI * 4 * it.turn, rad = 30 * (1 - k);
    const c = lerp3([-30, 110, 190], [LAND[0], SAND, LAND[2]], ease(k));
    jumper = [c[0] + Math.cos(a) * rad, Math.max(SAND, lerp(110, SAND, k ** 0.8)), c[2] + Math.sin(a) * rad * 0.6]; open = true;
  } else if (m >= 27) { jumper = [...LAND]; folded = m >= 31; open = m < 31; }
  const say = m >= 12 && m < 20 ? INC_TX.para1 : m >= 20 && m < 26 ? INC_TX.para2 : m >= 27 && m < 36 ? INC_TX.paraCheer : null;
  return {plane, jumper, open, folded, say};
}
/** Chevaux : [{x, z, k (foulée)}] ; ils galopent d'ouest en est sur le sable mouillé. */
export function horsePose(it, m) {
  const out = [];
  for (let i = 0; i < it.count; i++) { const x = -40 + (m - i * 0.9) * 12; if (x < -40 || x > 220) continue; out.push({i, x, z:it.z + (i % 2) * 2.2 - i * 0.4, k:m * 9 + i}); }
  return out;
}
/** Sauvetage : {swimmer:[x, y, z], wave, buggy:[x, z]|null, guards:[[x, y, z]], blanket, say}. */
export function swimPose(it, m) {
  const sx = Math.round(it.sz * 0.6), S = [sx, SEA, it.sz], edge = [sx, SAND, it.sz - 13], park = [sx - 3, edge[2] - 3];
  let buggy = null; const guards = []; let swimmer = S, blanket = false;
  if (m >= 3 && m < 40) buggy = m < 9 ? [lerp(-30, park[0], ease((m - 3) / 6)), lerp(POST[2], park[1], ease((m - 3) / 6))] : m < 32 ? park : [lerp(park[0], -40, ease((m - 32) / 8)), lerp(park[1], POST[2], (m - 32) / 8)];
  if (m >= 9 && m < 32) for (let i = 0; i < 2; i++) {
    const p0 = [park[0] + 1 + i, SAND, park[1] + 1], k1 = (m - 9) / 3, k2 = (m - 12) / 4, k3 = (m - 16) / 6;
    const p = m < 12 ? lerp3(p0, [edge[0] + i, SAND, edge[2]], k1) : m < 16 ? lerp3([edge[0] + i, SEA, edge[2] + 1], [S[0] + i * 0.8, SEA, S[2] - 0.5], k2)
      : m < 22 ? lerp3([S[0] + i * 0.8, SEA, S[2] - 0.5], [edge[0] + i * 0.8, SAND, edge[2] - 1], k3) : [edge[0] + 1.6 + i * 1.2, SAND, edge[2] - 2];
    guards.push(p);
  }
  if (m >= 16 && m < 22) swimmer = lerp3(S, [edge[0] + 0.4, SAND, edge[2] - 1], (m - 16) / 6);
  else if (m >= 22) { swimmer = [edge[0] + 0.8, SAND, edge[2] - 2.2]; blanket = true; }
  const say = m < 8 ? INC_TX.swim1 : m >= 8 && m < 16 ? INC_TX.swim2 : m >= 24 && m < 34 ? INC_TX.swimCheer : null;
  return {swimmer, wave:m < 16, inWater:m < 20, buggy, guards, blanket, say};
}

// ---------- poses des véhicules 3D (pures, testées) ----------
const angLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * Math.max(0, Math.min(1, k)); };
/** Tracteur du voilier : pose 3D (tractor3d.js) ou null. Arrive en marche avant, recule vers la mer en poussant le bateau
 *  (attelage côté bateau), repart en marche avant ; s : distance parcourue (roues). */
export function tractorPath(it, m) {
  const p = voilierPose(it, m).tractor; if (!p) return null;
  const tow = it.tow, from = [48, SAND, 28], hitch = [BOAT[0] + 7, SAND, BOAT[2] - 3], sea = [hitch[0] + 3, SAND, hitch[2] + 9];
  const L1 = Math.hypot(hitch[0] - from[0], hitch[2] - from[2]), L2 = Math.hypot(sea[0] - hitch[0], sea[2] - hitch[2]);
  const h1 = headingOf(hitch[0] - from[0], hitch[2] - from[2]), hBack = headingOf(hitch[0] - sea[0], hitch[2] - sea[2]), h3 = headingOf(from[0] - sea[0], from[2] - sea[2]);
  let yaw, s;
  if (m < tow) { const k = Math.min(1, (m - (tow - 25)) / 15); s = L1 * k; yaw = angLerp(h1, hBack, (k - 0.8) / 0.2); }
  else if (m < tow + 14) { const k = Math.min(1, (m - tow) / 12); s = L1 - L2 * k; yaw = hBack; }
  else { const k = Math.max(0, Math.min(1, (m - tow - 14) / 16)); s = L1 - L2 + Math.hypot(from[0] - sea[0], from[2] - sea[2]) * k; yaw = angLerp(hBack, h3, k / 0.15); }
  return tractor3dPose(p[0], p[1], p[2], yaw, s);
}
/** Voilier : pose 3D (sailboat3d.js), échoué gîté (couché plus franchement que le dessin à plat) puis à flot, l'étrave
 *  tournée vers le large une fois remorqué. */
export function boatPath(it, m) {
  const p = voilierPose(it, m), heel = p.heel * 1.6, off = Math.max(0, Math.min(1, (m - it.tow - 12) / 8));
  const yaw = angLerp(0, headingOf(40, 120), off * off * (3 - 2 * off));
  const q = sailboatPose(p.boat, yaw, heel);
  if (!p.float) q.y += liftFor(heel) * Math.min(1, heel / (0.38 * 1.6));
  return {pose:q, afloat:p.float};
}
/** Buggy des sauveteurs : {pose 3D (buggy3d.js), driving (conducteur à bord)} ou null. */
export function buggyPath(it, m) {
  if (m < 3 || m >= 40) return null;
  const sx = Math.round(it.sz * 0.6), park = [sx - 3, it.sz - 13 - 3], a = [-30, POST[2]], z = [-40, POST[2]];
  const L1 = Math.hypot(park[0] - a[0], park[1] - a[1]), h1 = headingOf(park[0] - a[0], park[1] - a[1]), h3 = headingOf(z[0] - park[0], z[1] - park[1]);
  const b = swimPose(it, m).buggy;
  if (m < 9) { const k = ease((m - 3) / 6); return {pose:buggyPose(b[0], SAND, b[1], h1, L1 * k), driving:true}; }
  if (m < 32) return {pose:buggyPose(park[0], SAND, park[1], h1, L1), driving:false};
  const k = Math.hypot(b[0] - park[0], b[1] - park[1]);
  return {pose:buggyPose(b[0], SAND, b[1], angLerp(h1, h3, (m - 32) / 1.2), L1 + k), driving:true};
}
/** Hélicoptère : pose 3D (heli3d.js), cap vers l'est, nez baissé en accélération, relevé à l'arrivée en vol stationnaire. */
export function heliPath(it, m) {
  const p = heliPose(it, m), pitch = m < 8 ? 0.1 * Math.sin(Math.PI * m / 8) : m >= 30 ? -0.12 * Math.sin(Math.PI * Math.min(1, (m - 30) / 12)) : 0;
  return heliPose3d(p.heli, 0, pitch, 0);
}

// ---------- dessins (sprites vus de côté, repère : pieds en 0, y vers le haut négatif) ----------
const vspr = (pos, h, px, draw, bias) => ({pos, h, px, draw, bias});
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const line = (g, pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

// voilier couché sur le flanc (heel) ou droit, coque blanche, mât et voile ferlée ; 8 m de long
function boatSprite(pos, heel, float, t) {
  return vspr(pos, 11, 110, (g) => {
    g.save(); if (float) g.translate(0, Math.sin(t * 2) * 1.2); g.rotate(heel);
    poly(g, [[-40, -14], [42, -14], [34, -2], [-32, -2]], '#f4f6f8'); rect(g, -38, -14, 78, 2.4, '#1f3a6e');
    poly(g, [[-30, -2], [32, -2], [24, 4], [-22, 4]], '#8a2a24'); rect(g, -6, 4, 6, 6, '#3b3b3b');
    rect(g, -2, -104, 2.2, 90, '#d8dade'); rect(g, -2, -24, 36, 2, '#c8ccd0'); ell(g, 14, -25, 16, 2.6, '#e8e0cc');
    rect(g, -16, -20, 18, 6, '#e8ecf0'); rect(g, -13, -19, 4, 3, '#5d7890'); rect(g, -6, -19, 4, 3, '#5d7890');
    g.restore();
  }, 1.5);
}
// rubalise rouge et blanche entre quatre piquets autour du bateau
function tapeSprites(add) {
  const [x0, z0, x1, z1] = [BOAT[0] - 8, BOAT[2] - 6, BOAT[0] + 7, BOAT[2] - 6];
  for (const [x, z] of [[x0, z0], [x1, z1], [x0, z0 + 9], [x1, z1 + 9]]) add(vspr([x, SAND, z], 1, 20, (g) => rect(g, -0.6, -20, 1.2, 20, '#e8e8e8')));
  add(vspr([BOAT[0], SAND, z0], 1, 20, (g) => { const w = 15 / 0.05; for (let k = 0; k < 20; k++) rect(g, -w / 2 + k * w / 20, -17, w / 20, 1.6, k % 2 ? '#ffffff' : '#d8312f'); }, -0.5));
}
// tracteur rouge vu de côté (sans marque), grande roue arrière ; dir : 1 vers la droite de l'écran
function tractorSprite(pos, dir, roll) {
  return vspr(pos, 2.6, 52, (g) => {
    g.save(); g.scale(dir, 1);
    rect(g, -18, -26, 34, 12, '#c0392b'); rect(g, -20, -46, 18, 22, '#c0392b'); rect(g, -18, -44, 14, 12, '#b9d4e6'); rect(g, 8, -32, 2, 8, '#333');
    for (const [x, r] of [[-12, 13], [12, 8]]) { circ(g, x, -r, r, '#222'); circ(g, x, -r, r * 0.5, '#e2a72e'); line(g, [[x, -r], [x + Math.cos(roll) * r * 0.5, -r + Math.sin(roll) * r * 0.5]], '#222', 1.2); }
    g.restore();
  });
}
// hélicoptère de la gendarmerie (bleu, bande blanche, sans marque commerciale), rotor qui tourne
function heliSprite(pos, t) {
  return vspr(pos, 3.6, 72, (g) => {
    ell(g, 0, -36, 24, 13, '#1f3a6e'); rect(g, 14, -42, 42, 6, '#1f3a6e'); poly(g, [[52, -50], [60, -50], [58, -36], [52, -38]], '#1f3a6e');
    rect(g, -22, -38, 40, 3, '#ffffff'); ell(g, -12, -40, 9, 7, '#b9d4e6');
    rect(g, -16, -20, 34, 2, '#333'); rect(g, -10, -24, 2, 5, '#333'); rect(g, 10, -24, 2, 5, '#333');
    rect(g, -2, -54, 4, 6, '#333'); const w = 70 * Math.abs(Math.cos(t * 30)); rect(g, -w, -56, 2 * w, 2, 'rgba(40,40,40,0.75)');
    const tw = 9 * Math.abs(Math.sin(t * 34)); rect(g, 56 - 1, -46 - tw, 2, 2 * tw, 'rgba(40,40,40,0.7)');
    if (Math.floor(t * 3) % 2) circ(g, 0, -22, 2, '#4aa0ff');
  });
}
// véliplanchiste dans l'eau, voile couchée
function surferSprite(pos, t) {
  return vspr(pos, 1.2, 24, (g) => {
    ell(g, 0, 0, 16, 3, 'rgba(255,255,255,0.7)'); rect(g, -10, -1.5, 20, 2, '#f2f2f2');
    poly(g, [[-2, -1], [14, -6], [16, -1]], '#2e9d5a'); circ(g, -4, -4 + Math.sin(t * 4), 2.6, '#e0b48a'); line(g, [[-4, -6], [-8, -14 - Math.sin(t * 6) * 2]], '#e0b48a', 1.4);
  });
}
// camion de pompiers rouge, gyrophares bleus, échelle ; 7 m
function fireTruckSprite(pos, dir, t, siren) {
  return vspr(pos, 3.1, 62, (g) => {
    g.save(); g.scale(dir, 1);
    rect(g, -70, -50, 106, 40, '#d32f2f'); poly(g, [[36, -50], [56, -50], [68, -34], [68, -10], [36, -10]], '#d32f2f');
    rect(g, 42, -46, 14, 12, '#b9d4e6'); rect(g, -70, -26, 138, 3, '#f2f2f2'); rect(g, -66, -56, 96, 3, '#c8ccd0');
    for (let k = 0; k < 9; k++) rect(g, -62 + k * 10, -58, 1.5, 6, '#c8ccd0');
    for (const x of [-48, -24, 46]) { circ(g, x, -9, 9, '#222'); circ(g, x, -9, 4, '#888'); }
    const on = siren && Math.floor(t * 6) % 2;
    circ(g, 42, -54, 3.4, on ? '#4aa0ff' : '#1f4a8a'); circ(g, 54, -54, 3.4, on ? '#1f4a8a' : '#4aa0ff');
    g.restore();
  });
}
// petit avion du club de parachutisme
function planeSprite(pos) {
  return vspr(pos, 3, 30, (g) => {
    ell(g, 0, -15, 34, 6, '#f2f2f2'); rect(g, -6, -18, 16, 3, '#e23b2e'); poly(g, [[-34, -15], [-40, -28], [-30, -17]], '#e23b2e');
    rect(g, -12, -22, 30, 3, '#d0d4d8'); circ(g, 34, -15, 2, '#333');
  });
}
// parachutiste sous sa voile tricolore (open), en chute (corps), ou voile pliée au sol
function paraSprite(pos, open, folded, t) {
  return vspr(pos, 6, 60, (g) => {
    if (open) {
      const sw = Math.sin(t * 1.4) * 2;
      ['#1f5ab0', '#ffffff', '#d8312f'].forEach((c, k) => poly(g, [[-30 + k * 20 + sw, -60], [-10 + k * 20 + sw, -60], [-12 + k * 20 + sw, -50], [-28 + k * 20 + sw, -50]], c));
      line(g, [[-28 + sw, -50], [0, -16], [28 + sw, -50]], '#555', 0.5); line(g, [[-8 + sw, -50], [0, -16], [8 + sw, -50]], '#555', 0.5);
    }
    if (folded) { ell(g, 9, -2, 8, 3, '#1f5ab0'); ell(g, 13, -3, 5, 2.4, '#d8312f'); }
    rect(g, -2.2, -16, 4.4, 9, '#2b3046'); circ(g, 0, -18.5, 2.6, '#e0b48a'); rect(g, -2.4, -21.2, 4.8, 2, '#f2b21a');
    rect(g, -2, -7, 1.6, 7, '#2b3046'); rect(g, 0.4, -7, 1.6, 7, '#2b3046');
    if (folded) line(g, [[2, -14], [7, -24]], '#2b3046', 1.6); // salue la foule
  });
}
const COATS = ['#5a3a24', '#3b2a1e', '#8a5a32', '#d8d0c0'];
// cheval au galop et son cavalier, jambes qui alternent ; sable soulevé
function horseSprite(pos, k, coat) {
  return vspr(pos, 2.4, 48, (g) => {
    const s = Math.sin(k), c = Math.cos(k);
    ell(g, -20, 0, 12, 2, 'rgba(210,190,150,0.5)');
    line(g, [[-10, -22], [-14 + s * 7, -10], [-16 + s * 9, 0]], coat, 2.6); line(g, [[-8, -22], [-6 - s * 7, -10], [-4 - s * 9, 0]], coat, 2.6);
    line(g, [[10, -22], [12 + c * 7, -10], [14 + c * 9, 0]], coat, 2.6); line(g, [[12, -22], [10 - c * 7, -10], [8 - c * 9, 0]], coat, 2.6);
    ell(g, 0, -27, 16, 7, coat); poly(g, [[12, -30], [22, -42], [28, -40], [18, -26]], coat); ell(g, 26, -40, 5, 3, coat, 0.4);
    poly(g, [[-15, -31], [-26, -24 + s * 2], [-22, -22]], '#2a1a10'); poly(g, [[14, -32], [20, -42], [17, -42]], '#2a1a10');
    rect(g, -3, -46, 6, 12, '#f2f2f2'); circ(g, 0, -48.5, 3, '#e0b48a'); ell(g, 0, -50.5, 3.4, 2, '#1a1a1a'); line(g, [[2, -40], [16, -36]], '#1a1a1a', 0.8);
    rect(g, -2, -36, 2, 8, '#3b4a5a');
  });
}
// buggy des sauveteurs (jaune, drapeau)
function buggySprite(pos, dir) {
  return vspr(pos, 1.8, 36, (g) => {
    g.save(); g.scale(dir, 1);
    rect(g, -22, -16, 44, 8, '#f2c81a'); line(g, [[-14, -16], [-8, -32], [10, -32], [16, -16]], '#333', 1.6);
    circ(g, -14, -6, 6, '#222'); circ(g, 14, -6, 6, '#222'); rect(g, -18, -36, 1.4, 22, '#888'); rect(g, -16.6, -36, 8, 5, '#d8312f');
    g.restore();
  });
}
// nageur qui fait signe (bras levé), ou dans les bras des sauveteurs
function swimmerSprite(pos, wave, t) {
  return vspr(pos, 1, 20, (g) => {
    ell(g, 0, 0, 10, 2.4, 'rgba(255,255,255,0.75)'); circ(g, 0, -3, 2.6, '#e0b48a'); rect(g, -2.6, -6, 5.2, 2, '#3a2a1e');
    if (wave) line(g, [[1.5, -3], [4 + Math.sin(t * 8) * 2, -12]], '#e0b48a', 1.4);
  });
}
function smokeSprites(add, base, k, white, t) {
  for (let i = 0; i < 9; i++) {
    const u = ((t * 0.25 + i / 9) % 1), y = base[1] + 0.9 + u * 7 * k, x = base[0] + u * 2.2 + Math.sin(u * 6 + i) * 0.4, a = (1 - u) * 0.7 * k;
    if (a < 0.03) continue;
    add(vspr([x, y, base[2] + 0.1], 0.5 + u * 1.6, 20, (g) => ell(g, 0, -10, 10, 9, white ? `rgba(225,228,232,${a})` : `rgba(35,35,38,${a})`), -0.3));
  }
}
function flameSprite(pos, k, t) {
  return vspr(pos, 0.9 * k + 0.05, 20, (g) => {
    for (let i = 0; i < 4; i++) { const f = Math.sin(t * 12 + i * 2) * 1.5; poly(g, [[-6 + i * 4, 0], [-4 + i * 4 + f, -14 - (i % 2) * 5], [-1 + i * 4, 0]], i % 2 ? '#ffb020' : '#ff5a1a'); }
  }, -0.5);
}
function waterJet(g, a, b, t) {
  if (!a || !b) return;
  g.save(); g.strokeStyle = 'rgba(200,225,250,0.8)'; g.lineWidth = 2; g.setLineDash([4, 3]); g.lineDashOffset = -t * 40;
  g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 14, b[0], b[1]); g.stroke(); g.restore();
}

// curieux sur la digue, accoudés au muret, de dos (ils regardent la plage) ; bulles tour à tour
function crowd(api, it, n, say, clap) {
  const A = api.art, day = api.day();
  for (let i = 0; i < n; i++) {
    const [x, z] = CROWD[i], s = api.actor(`crowd${i}`, () => A.personSprite({}, `inc${it.n}-${day}-${i}`));
    s.pos = [x, 0, z]; s.o.back = !clap; s.o.walk = clap && Math.floor(performance.now() / 180 + i) % 2 === 0; api.sprite(s);
  }
  if (say) { const i = Math.abs(Math.floor(it.t + say.length)) % n; api.bubble([CROWD[i][0], 2.1, CROWD[i][1]], say, `crowd${i}`); }
}

function drawIncident(it, m, api) {
  const A = api.art, t = performance.now() / 1000, add = (s) => api.sprite(s, true);
  if (it.kind === 'voilier') {
    const p = voilierPose(it, m);
    const sc = api.scene, solid = api.mesh && sc?.project;
    if (solid) { // voilier en 3D (sailboat3d.js)
      const b = boatPath(it, m);
      if (b.afloat) b.pose.y += Math.sin(t * 2) * 0.05;
      const far = !sc.camPos || Math.hypot(b.pose.x - sc.camPos[0], b.pose.z - sc.camPos[2]) > 45; // filières et balcon : de près seulement
      for (const mesh of sailboatMeshes(b.pose, b.afloat, far || api.lite?.())) api.mesh(mesh);
      for (const s of sailboatDecals(b.pose, sc.project, sc.camF, sc.camPos)) add(s);
    } else add(boatSprite(p.boat, p.heel, p.float, t));
    if (p.tape) tapeSprites(add);
    if (p.police) { const s = api.actor('police', () => A.personSprite(A.POLICE, 'police219')); s.pos = [BOAT[0] - 9, SAND, BOAT[2] - 7]; add(s); }
    const tp = solid && tractorPath(it, m);
    if (tp) { // tracteur en 3D (tractor3d.js) ; pas d'ombre sur la plage (sable mouillé, mer montante)
      for (const mesh of tractorMeshes(tp, false, farFrom(sc.camPos, tp) || api.lite?.())) api.mesh(mesh);
      for (const s of tractorDecals(tp, sc.project, sc.camF, sc.camPos)) add(s);
    } else if (p.tractor) add(tractorSprite(p.tractor, m < it.tow ? -1 : m < it.tow + 12 ? 1 : 1, m * 3));
    if (p.tractor && m >= it.tow - 2 && m < it.tow + 12) api.overlay((g, project) => {
      const a = project(tp ? tractorHitch(tp) : [p.tractor[0] - 1.2, SAND + 0.8, p.tractor[2]]), b = project([p.boat[0] + 3, p.boat[1] + 0.5, p.boat[2]]); if (a && b) line(g, [a, b], '#333', 1); });
    crowd(api, it, 5, p.say, p.cheer);
    if (p.cheer && api.once(it, 'cheer')) api.sound('cheer');
  } else if (it.kind === 'helico') {
    const p = heliPose(it, m);
    const sc = api.scene, T = globalThis.CAM?.P3;
    let winch = p.heli;
    if (api.mesh && sc?.project && T) { // hélicoptère de la gendarmerie en 3D (heli3d.js), rotors qui tournent
      const hp = heliPath(it, m); winch = heliWinch(hp);
      for (const mesh of heliMeshes(T, hp, t)) api.mesh(mesh);
      for (const s of heliDecals(hp, sc.project, sc.camF, sc.camPos)) add(s);
      const hub = heliHub(hp); api.overlay((g, project) => rotorDisc(g, project, [hub[0], hub[1] + 0.05, hub[2]], HELI.radius, 0.14));
    } else add(heliSprite(p.heli, t));
    if (p.surfer) add(surferSprite(p.W, t));
    if (p.cable > 0) api.overlay((g, project) => { const a = project(winch), b = project([winch[0], p.heli[1] - p.cable, winch[2]]); if (a && b) line(g, [a, b], '#e8e8e8', 1); });
    if (p.person) { const s = api.actor('rescued', () => A.personSprite({shirt:'#111111', pants:'#111111'}, 'rescued204')); s.pos = [winch[0], p.person[1], winch[2]]; add(s); }
    crowd(api, it, 6, p.say, m >= 28 && m < 40);
    if (api.once(it, 'rotor')) api.sound('rotor');
    if (m >= 30 && api.once(it, 'cheer')) api.sound('cheer');
  } else if (it.kind === 'poubelle') {
    const p = firePose(it, m);
    if (p.fire > 0.02) add(flameSprite([BIN[0], 0.93, BIN[2] - 0.3], p.fire, t));
    if (p.smoke > 0.02) smokeSprites(add, BIN, p.smoke, p.white, t);
    if (p.truck && api.mesh && api.scene?.project) { // camion de pompiers en 3D (firetruck.js), gyrophares qui clignotent
      const sc = api.scene, pose = fireTruckPose(p.truck[0], m < 38 ? -1 : 1, p.truck[1]), flash = p.siren ? 1 + (Math.floor(t * 6) % 2) : 0;
      for (const mesh of fireMeshes(pose, flash, sc.sunny, farFrom(sc.camPos, pose) || api.lite?.())) api.mesh(mesh);
      for (const s of fireDecals(pose, sc.project, sc.camF, sc.camPos, true)) add(s);
      if (m >= 14 && m < 38) api.obstacle?.(fireBox(pose));
    } else if (p.truck) add(fireTruckSprite([p.truck[0], 0, p.truck[1]], m < 38 ? -1 : 1, t, p.siren));
    p.firemen.forEach(([x, z, spray], i) => {
      const s = api.actor(`pompier${i}`, () => A.personSprite({hat:false, glasses:false, long:false, dress:false, shirt:'#1f2a44', pants:'#1f2a44', helmet:'#e8e8e8', extra:'biker'}, `pompier${i}`));
      s.pos = [x, 0, z]; s.o.walk = !spray && Math.floor(m * 3 + i) % 2 === 0; add(s);
      if (spray) api.overlay((g, project) => waterJet(g, project([x - 0.4, 1.1, z]), project([BIN[0], 0.9, BIN[2]]), t));
    });
    // passants qui s'écartent : deux curieux reculent puis regardent
    for (let i = 0; i < 2; i++) { const s = api.actor(`fan${i}`, () => A.personSprite({}, `fire${i}`)), k = Math.min(1, m / 5); s.pos = [BIN[0] - 2 - i * 1.5 - k * 3, 0, 7.2 + i * 0.6]; s.o.walk = m < 5 && Math.floor(m * 4) % 2 === 0; add(s);
      if (p.say && i === (m < 7 ? 0 : 1)) api.bubble([s.pos[0], s.h + 0.35, s.pos[2]], p.say, `fan${i}`); }
    if (p.siren && api.once(it, 'siren')) api.sound('siren');
  } else if (it.kind === 'para') {
    const p = paraPose(it, m);
    const sc = api.scene;
    if (p.plane && api.mesh && sc?.project) { // avion des parachutistes en 3D (plane3d.js), porte de largage ouverte, hélice qui tourne
      const pp = planePose(p.plane[0], p.plane[1], p.plane[2], 0);
      for (const mesh of planeMeshes(pp, t, {door:true})) api.mesh(mesh);
      for (const s of planeDecals(pp, sc.project, sc.camF, sc.camPos, 'F-HPAR')) add(s);
    } else if (p.plane) add(planeSprite(p.plane));
    if (p.jumper) add(paraSprite(p.jumper, p.open, p.folded, t));
    crowd(api, it, 4, p.say, m >= 27 && m < 36);
    if (api.once(it, 'plane')) api.sound('plane');
    if (m >= 27 && api.once(it, 'cheer')) api.sound('cheer');
  } else if (it.kind === 'chevaux') {
    for (const h of horsePose(it, m)) {
      add(horseSprite([h.x, SAND, h.z], h.k, COATS[it.coats[h.i] ?? 0]));
      if (Math.floor(h.k / Math.PI) % 3 === 0) add(A.splash([h.x - 0.8, SAND, h.z], (h.k % Math.PI) / Math.PI));
    }
    crowd(api, it, 3, m >= 3 && m < 10 ? INC_TX.horse1 : m >= 10 && m < 17 ? INC_TX.horse2 : null, false);
  } else if (it.kind === 'sauvetage') {
    const p = swimPose(it, m);
    if (p.inWater) add(swimmerSprite(p.swimmer, p.wave, t));
    else { const s = api.actor('swimmer', () => A.personSprite({shirt:'#d8312f', pants:'#d8312f'}, 'swim250')); s.pos = p.swimmer; add(s);
      if (p.blanket) add(vspr([p.swimmer[0], SAND, p.swimmer[2] - 0.05], 1.2, 24, (g) => { poly(g, [[-6, -20], [6, -20], [7, -6], [-7, -6]], '#e2b44a'); rect(g, -6, -20, 12, 1.4, '#f4d27a'); })); }
    const sc = api.scene, bq = api.mesh && sc?.project ? buggyPath(it, m) : null;
    if (bq) { // buggy des sauveteurs en 3D (buggy3d.js), garé sur le sable (pas d'emprise sur la digue)
      for (const mesh of buggyMeshes(bq.pose, false, farFrom(sc.camPos, bq.pose) || api.lite?.())) api.mesh(mesh);
      for (const s of buggyDecals(bq.pose, sc.project, sc.camF, sc.camPos, bq.driving)) add(s);
    } else if (p.buggy) add(buggySprite([p.buggy[0], SAND, p.buggy[1]], m < 32 ? 1 : -1));
    p.guards.forEach((q, i) => { const s = api.actor(`guard${i}`, () => A.personSprite({hat:false, glasses:false, long:false, dress:false, shirt:'#d8312f', pants:'#f2c81a'}, `guard${i}`)); s.pos = q; s.o.walk = Math.floor(m * 3 + i) % 2 === 0; add(s); });
    if (p.say === INC_TX.swim1) api.bubble([p.swimmer[0], SEA + 1.2, p.swimmer[2]], p.say, 'swimmer');
    else crowd(api, it, 4, p.say, m >= 24 && m < 34);
    if (m >= 9 && api.once(it, 'whistle')) api.sound('whistle');
  }
}

// bruitages ponctuels (audio.custom) : rotor, sirène deux tons, avion, sifflet
const SOUNDS = {
  rotor({ctx, out, noise}) {
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createGain(), lfo = ctx.createOscillator(), d = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; lfo.frequency.value = 17; d.gain.value = 0.5; am.gain.value = 0.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    lfo.connect(d).connect(am.gain); s.connect(f).connect(am).connect(g).connect(out); s.start(t); lfo.start(t); s.stop(t + 4.1); lfo.stop(t + 4.1);
  },
  siren({ctx, tone}) { const t = ctx.currentTime + 0.02; for (let i = 0; i < 4; i++) { tone(435, t + i * 0.9, 0.42, 'square', 0.035); tone(580, t + i * 0.9 + 0.45, 0.42, 'square', 0.035); } },
  plane({ctx, tone}) { const t = ctx.currentTime + 0.02; tone(95, t, 3, 'sawtooth', 0.03, 120); tone(190, t, 3, 'triangle', 0.02, 230); },
  whistle({ctx, tone}) { const t = ctx.currentTime + 0.02; tone(2600, t, 0.25, 'sine', 0.08); tone(2600, t + 0.35, 0.5, 'sine', 0.08, 2500); },
};

registerAnimations({
  id:'incidents',
  plan(day, state, ctx) { setTideSeed(state.seed); return planIncidents(day, state, ctx); },
  draw:drawIncident,
  sounds:SOUNDS,
  flight(it, m) {
    if (it.kind === 'voilier' && m > 20 && m < it.tow - 30) return frameFlight([BOAT[0], SAND, BOAT[2]], {dist:36, height:16, hold:5});
    if (it.kind === 'voilier' && m > it.tow + 2 && m < it.tow + 10) return frameFlight([BOAT[0] + 3, SAND, BOAT[2] + 6], {dist:34, height:14, hold:5});
    if (it.kind === 'helico' && m > 9 && m < 18) return frameFlight([Math.round(it.wz * 0.8), 8, it.wz], {dist:60, height:12, hold:6});
    if (it.kind === 'poubelle' && m > 15 && m < 24) return frameFlight([BIN[0] + 2, 0.5, BIN[2] - 1], {dist:22, height:9, hold:5});
    if (it.kind === 'para' && m > 9 && m < 16) return frameFlight([LAND[0] - 10, 30, LAND[2] + 40], {dist:70, height:10, hold:6});
    if (it.kind === 'chevaux' && m > 1 && m < 5) return frameFlight([40, SAND, it.z], {dist:40, height:12, hold:5});
    if (it.kind === 'sauvetage' && m > 8 && m < 14) return frameFlight([Math.round(it.sz * 0.6), SAND, it.sz - 8], {dist:36, height:14, hold:6});
    return null;
  },
});
