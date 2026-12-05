// Véhicules en 3D des événements de plage et de sport (events-beach.js) : voitures chargées de vélos et camping-cars des
// grands départs (n° 223), autocar de la colonie (n° 231), course cycliste (n° 245 : coureurs sur leurs vélos, motos
// d'escorte, voiture d'assistance et voiture de fin de course). Maillages de car3d.js, camper3d.js, coach3d.js, bike3d.js,
// moto3d.js ; conducteurs, inscriptions et coureurs peints dans le plan des faces (vehicle-kit.js). Maquette allégée au loin
// ou sur un appareil lent. Repli sur les sprites de events-beach-art.js sans le moteur 3D (api.mesh absent).
import { carPose, carMeshes, carDecals, CAR_STYLES } from './car3d.js';
import { camperPose, camperMeshes, camperDecals } from './camper3d.js';
import { coachPose, coachMeshes, coachDecals, COACH } from './coach3d.js';
import { bikePose, bikeMeshes, bikeWorld, bikeModel, BIKE } from './bike3d.js';
import { motoPose, motoMeshes, motoRiderDecal } from './moto3d.js';
import { farFrom, decal, ellipse, liteModel, posedMeshes } from './vehicle-kit.js';
import { builder } from './mesh-kit.js';
import { addMesh } from './car3d.js';
import * as B from './events-beach-art.js';

const has3d = (api) => !!api.mesh && !!api.scene?.project;
const liteOf = (api, p) => farFrom(api.scene.camPos, p) || !!api.lite?.();
const add = (api, ms) => { for (const m of ms) api.mesh(m); };
const decals = (api, ds) => { for (const s of ds) api.sprite(s, true); };
/** Petit hachage stable d'un entier (choix du modèle d'une voiture). */
const h = (n) => { const x = Math.sin(n * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
const BIKES = [['#2a6fb5', '#d8312f'], ['#2e9d5a', '#f2c230'], ['#1a1a1a', '#e8e4da'], ['#e87ab0', '#3a7bd5']];

/** Véhicule des grands départs ou de la course : kind 'auto' | 'campingcar' | 'car' (autocar) | 'suiveuse' | 'fin' ;
 *  centre pos (x, 0, z), sens dir ; bikes : vélos chargés ; k : numéro (modèle, porte-vélos, conducteur). */
export function drawVehicle3d(api, pos, kind, color, dir, bikes, k = 0) {
  const sc = api.scene;
  if (!has3d(api)) { api.sprite(B.vehicle(pos, kind === 'fin' ? 'auto' : kind, color, dir, bikes, -pos[0] / 0.3), true); return; }
  if (kind === 'campingcar') {
    const p = camperPose(pos[0], dir, pos[2]), lite = liteOf(api, p);
    add(api, camperMeshes(color, p, sc.sunny, lite, bikes));
    if (!lite) decals(api, camperDecals(color, p, sc.project, sc.camF, sc.camPos));
    return;
  }
  if (kind === 'car') {
    const p = coachPose(pos[0], dir, pos[2]), lite = liteOf(api, p);
    add(api, coachMeshes(color, p, sc.sunny, lite));
    if (!lite) decals(api, coachDecals(p, sc.project, sc.camF, sc.camPos));
    return;
  }
  let style = CAR_STYLES[h(k) < 0.5 ? 0 : 1], o = {}, label = null;
  if (kind === 'suiveuse') { style = 'break'; o = {bikes:'roof', bikeColors:['#f2c230', '#f2c230'], beacon:true}; label = {text:'ASSISTANCE', color:'#d8312f'}; }
  else if (kind === 'fin') { style = 'citadine'; o = {beacon:true}; label = {text:'FIN DE COURSE', color:'#1f3a6e'}; }
  else if (bikes) o = {bikes:h(k + 7) < 0.5 ? 'roof' : 'back', bikeColors:BIKES[Math.floor(h(k + 3) * BIKES.length)]};
  const p = carPose(style, pos[0], dir, pos[2]), lite = liteOf(api, p);
  add(api, carMeshes(style, color, p, sc.sunny, lite, o));
  if (!lite || label) decals(api, carDecals(style, p, sc.project, sc.camF, sc.camPos, k, label));
}

/** Autocar de la colonie garé (centre pos, sens dir). */
export function drawCoach3d(api, pos, color, dir) {
  if (!has3d(api)) { api.sprite(B.vehicle(pos, 'car', color, dir, false), true); return; }
  drawVehicle3d(api, [pos[0], 0, pos[2]], 'car', color, dir, false);
}
export { COACH };

// ---------- course cycliste ----------
/** Coureur en danseuse ou assis sur son vélo, peint dans le plan médian du vélo (1 unité = 1 cm, origine au milieu du vélo
 *  au sol, avant vers +u) : maillot, cuissard, casque ; jambes qui pédalent (phase ph). */
export function paintRider(g, jersey, helmet, ph) {
  const BBx = -9, BBy = -30, hip = [-24, -104], sh = [16, -138], grip = [27, -104], skin = '#e0ac85';
  const limb = (a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  const knee = (P, s) => { // jambe à deux segments de 46 cm, genou vers l'avant
    const dx = P[0] - hip[0], dy = P[1] - hip[1], d = Math.min(91, Math.hypot(dx, dy)), a = Math.atan2(dy, dx), t = Math.acos(d / 92);
    return [hip[0] + 46 * Math.cos(a - t * s), hip[1] + 46 * Math.sin(a - t * s)]; };
  for (const [k, shade] of [[Math.PI, 0.7], [0, 1]]) { // jambe du fond d'abord
    const P = [BBx + 17 * Math.cos(ph + k), BBy + 17 * Math.sin(ph + k)], K = knee(P, 1);
    g.globalAlpha = shade; limb(hip, K, 13, '#1a1a1a'); limb(K, P, 9, skin); limb([P[0] - 2, P[1] + 2], [P[0] + 10, P[1] + 2], 6, '#f2f2f2'); g.globalAlpha = 1;
  }
  g.fillStyle = jersey; g.beginPath(); g.moveTo(hip[0] - 8, hip[1] + 6); g.lineTo(hip[0] + 6, hip[1] + 8); g.lineTo(sh[0] + 6, sh[1] + 10); g.lineTo(sh[0] - 4, sh[1] - 6); g.closePath(); g.fill();
  limb(sh, [24, -122], 9, jersey); limb([24, -122], grip, 7, skin);
  ellipse(g, sh[0] + 13, sh[1] - 12, 9, 10, 0, skin);
  g.fillStyle = helmet; g.beginPath(); g.ellipse(sh[0] + 11, sh[1] - 17, 12, 8, -0.3, Math.PI, Math.PI * 2); g.fill();
  g.fillStyle = '#1a1a1a'; g.fillRect(sh[0] + 17, sh[1] - 14, 7, 3);                                   // lunettes
}
// vélo du peloton au loin : cadre allégé et roues réduites à leur bande de roulement (immobiles), en un seul maillage
const packs = new Map();
function packModel(color) {
  if (packs.has(color)) return packs.get(color);
  const L = liteModel(bikeModel(color)), b = builder();
  addMesh(b, L.body);
  for (const w of bikeModel(color).wheels) { // pneu : anneau plat vu des deux côtés
    const n = 10, r = BIKE.wr, z = BIKE.WID / 2, P = (a, rr) => [w.cx + rr * Math.cos(a), w.cy + rr * Math.sin(a), z];
    for (let k = 0; k < n; k++) { const a0 = k / n * 2 * Math.PI, a1 = (k + 1) / n * 2 * Math.PI; b.f([P(a0, r), P(a1, r), P(a1, r - 0.05), P(a0, r - 0.05)], '#1d1d20'); }
  }
  const K = {body:b.mesh(), wheels:[], shadow:null};
  packs.set(color, K);
  return K;
}
// coureur peint une fois par maillot et par phase de pédalage (8 phases) dans une petite image, recopiée ensuite
const RIDER_PH = 8, riders = new Map();
function riderImage(jersey, helmet, k) {
  if (typeof document === 'undefined') return null;
  const key = jersey + helmet + k;
  let c = riders.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = 120; c.height = 170; const g = c.getContext('2d'); g.translate(60, 170);
    paintRider(g, jersey, helmet, k / RIDER_PH * 2 * Math.PI); riders.set(key, c); }
  return c;
}
/** Coureur et son vélo (3D) en (x, z), vers +x ou −x ; ph : phase de pédalage ; lite : vélo du peloton au loin. */
export function drawCyclist3d(api, x, z, dir, jersey, helmet, ph, lite = null) {
  const sc = api.scene;
  if (!has3d(api)) { api.sprite(B.cyclist([x, 0, z], jersey, helmet, dir, ph), true); return; }
  const p = bikePose(x, dir, z), far = lite ?? liteOf(api, p);
  if (far) add(api, posedMeshes(packModel(jersey), p, [BIKE.LEN / 2, 0, BIKE.WID / 2], false));
  else add(api, bikeMeshes(jersey, p, sc.sunny, false));
  const k = ((Math.floor(ph / (2 * Math.PI) * RIDER_PH) % RIDER_PH) + RIDER_PH) % RIDER_PH;
  api.sprite(decal((pt) => bikeWorld(p, pt), [BIKE.LEN / 2, 0, BIKE.WID / 2], [1, 0, 0], [0, -1, 0], [[-60, -170], [60, -170], [-60, 0], [60, 0]], sc.project, sc.camF,
    (g) => { const img = riderImage(jersey, helmet, k); if (img) g.drawImage(img, -60, -170); else paintRider(g, jersey, helmet, k / RIDER_PH * 2 * Math.PI); }), true);
}
export const PELOTON_FULL = 5; // coureurs les plus proches de la caméra dessinés en détail ; les autres, vélo allégé
/** Peloton : [{x, z, dir, jersey, helmet, ph}] ; les PELOTON_FULL plus proches de la caméra en détail (aucun sur un appareil lent). */
export function drawPeloton(api, riders) {
  const c = api.scene?.camPos, d = (r) => (c ? Math.hypot(r.x - c[0], r.z - c[2]) : 0), slow = !!api.lite?.();
  const order = riders.map((r, i) => [d(r), i]).sort((a, b) => a[0] - b[0]), full = new Set(slow ? [] : order.slice(0, PELOTON_FULL).map(([, i]) => i));
  riders.forEach((r, i) => drawCyclist3d(api, r.x, r.z, r.dir, r.jersey, r.helmet, r.ph, full.has(i) ? liteOf(api, bikePose(r.x, r.dir, r.z)) : true));
}
/** Moto d'escorte (3D) et son motard. */
export function drawEscort3d(api, x, z, dir, look) {
  const sc = api.scene;
  if (!has3d(api)) { api.sprite(api.art.moto([x, 0, z], '#e8e4da', look, x * 3, dir < 0), true); return; }
  const p = motoPose(x, dir, z);
  add(api, motoMeshes('#e8e4da', p, sc.sunny, liteOf(api, p)));
  if (api.art?.motoRider) api.sprite(motoRiderDecal(p, sc.project, sc.camF, (g) => api.art.motoRider(g, look)), true);
}
