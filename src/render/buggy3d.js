// Buggy des sauveteurs (n° 250, incidents.js) en 3D : baquet jaune, arceaux tubulaires, deux sièges, rampe de feux orange,
// phares, planche de sauvetage et bouée tube sur le porte-bagages, mât et drapeau rouge, quatre roues à crampons (qui
// tournent) ; « SAUVETAGE », croix et conducteur peints dans le plan des faces. Pur. Repère local : avant vers +x
// (de 0 à LEN), flancs en z = 0 et z = WID. Pose (pose3d.js) : {x, y, z, yaw, s}.
import { builder, box } from './mesh-kit.js';
import { prismZ, tube, groundShadow, decal, driverSide, liteModel, SANS } from './vehicle-kit.js';
import { posedAll, placePoint, boxOf, sideFacing, readableU, headingOf } from './pose3d.js';
import { lugWheel } from './tractor3d.js';

export const BUGGY = {LEN:3.2, WID:1.7, wr:0.36, rx:0.62, fx:2.58};
const {LEN, WID, wr, rx, fx} = BUGGY, PIVOT = [LEN / 2, 0, WID / 2];
const YEL = '#f2c81a', YEL_D = '#c9a210', CAGE = '#3a3f45', SEAT = '#1d1f23', LAMP = '#fff6d2';
let cache = null;
/** Maquette : {body, wheels, shadow, parts}. */
export function buggyModel() {
  if (cache) return cache;
  const b = builder(), parts = {wheels:0, tubes:0, seats:0, headlights:0, flag:0};
  // baquet : capot plongeant devant, flancs échancrés au-dessus des roues (passages sombres)
  const tub = [[0.12, 0.34], [3.0, 0.34], [3.2, 0.6], [3.05, 0.72], [2.25, 0.86], [0.95, 0.86], [0.12, 0.8]];
  prismZ(b, tub, 0.18, WID - 0.18, (k) => (k === 0 ? '#2a2d31' : k === 3 ? YEL_D : YEL), YEL);
  for (const zz of [0.18 - 0.006, WID - 0.18 + 0.006]) for (const ax of [rx, fx]) {
    const ci = b.v([ax, 0.5, WID / 2]), r = wr + 0.06, pts = [];
    for (let k = 0; k <= 6; k++) { const t = Math.PI * k / 6; pts.push([ax + r * Math.cos(t), Math.max(0.34, wr + r * Math.sin(t) * 0.75), zz]); }
    b.f(pts, '#1d1f23', ci);
  }
  // sièges baquets, volant
  for (const z of [0.42, WID - 0.92]) { box(b, [1.0, 0.86, z], [1.5, 0.98, z + 0.5], SEAT); box(b, [0.92, 0.86, z], [1.04, 1.5, z + 0.5], SEAT); parts.seats++; }
  tube(b, [2.0, 0.95, 0.67], [1.75, 1.22, 0.67], 0.04, SEAT);
  { const n = 8, c = [1.72, 1.24, 0.67]; for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI, a2 = (k + 1) / n * 2 * Math.PI, r = 0.17;
    tube(b, [c[0] + Math.sin(a) * r * 0.4, c[1] + Math.cos(a) * r, c[2] + Math.sin(a) * r], [c[0] + Math.sin(a2) * r * 0.4, c[1] + Math.cos(a2) * r, c[2] + Math.sin(a2) * r], 0.025, SEAT); } }
  // arceaux : arceau arrière, montants de pare-brise, longerons du toit, renforts
  const T = (p0, p1, w = 0.06) => { tube(b, p0, p1, w, CAGE); parts.tubes++; };
  for (const z of [0.3, WID - 0.3]) {
    T([0.85, 0.86, z], [0.85, 1.85, z]); T([2.2, 0.86, z], [1.95, 1.75, z]); T([0.85, 1.85, z], [1.95, 1.75, z]);
    T([0.85, 1.3, z], [0.2, 0.82, z]);                                                                   // jambe de force arrière
  }
  T([0.85, 1.85, 0.3], [0.85, 1.85, WID - 0.3]); T([1.95, 1.75, 0.3], [1.95, 1.75, WID - 0.3]); T([0.85, 1.4, 0.3], [0.85, 1.4, WID - 0.3]);
  // rampe de feux orange sur l'arceau avant, phares
  box(b, [1.9, 1.78, 0.45], [2.02, 1.86, WID - 0.45], '#2a2d31');
  for (const z of [0.5, WID - 0.75]) { const ci = b.v([1.96, 1.9, z + 0.12]); b.faces.push({i:[[1.9, 1.86, z], [2.02, 1.86, z], [2.02, 1.96, z], [1.9, 1.96, z]].map(b.v), c:'#f39a2a', ci, e:true}, {i:[[1.9, 1.86, z + 0.25], [2.02, 1.86, z + 0.25], [2.02, 1.96, z + 0.25], [1.9, 1.96, z + 0.25]].map(b.v), c:'#f39a2a', ci, e:true}, {i:[[1.9, 1.96, z], [2.02, 1.96, z], [2.02, 1.96, z + 0.25], [1.9, 1.96, z + 0.25]].map(b.v), c:'#ffb54a', ci, e:true}); }
  for (const z of [0.35, WID - 0.55]) { b.faces.push({i:[[3.21, 0.5, z], [3.21, 0.5, z + 0.2], [3.12, 0.66, z + 0.2], [3.12, 0.66, z]].map(b.v), c:LAMP, ci:b.v([2.8, 0.5, WID / 2]), e:true}); parts.headlights++; }
  // pare-chocs tubulaire avant
  T([3.18, 0.42, 0.25], [3.18, 0.42, WID - 0.25], 0.07);
  // porte-bagages : planche de sauvetage rouge et jaune, bouée tube orange
  box(b, [0.1, 0.86, 0.3], [0.85, 0.9, WID - 0.3], CAGE);
  box(b, [0.02, 0.9, 0.38], [0.95, 0.98, WID - 0.38], '#d8312f'); box(b, [0.02, 0.98, 0.7], [0.95, 0.99, WID - 0.7], YEL, {bottom:true});
  box(b, [0.15, 0.98, 0.45], [0.75, 1.1, 0.6], '#ff7a1a');
  // mât et drapeau rouge (baignade surveillée)
  tube(b, [0.2, 0.9, 0.3], [0.2, 2.8, 0.3], 0.035, '#9aa0a8');
  b.f([[0.2, 2.78, 0.3], [-0.45, 2.7, 0.3], [-0.45, 2.38, 0.3], [0.2, 2.42, 0.3]], '#d8312f'); parts.flag++;
  const wheels = [];
  for (const wx of [rx, fx]) for (const [zo, zi] of [[0, 0.3], [WID, WID - 0.3]]) { wheels.push(lugWheel(wx, wr, zo, zi, {lugs:12, rim:'#e8e8e8', rimK:0.6})); parts.wheels++; }
  cache = {body:b.mesh(), wheels, shadow:groundShadow(-0.1, LEN + 0.1, -0.08, WID + 0.08), parts};
  return cache;
}
/** Pose : position (x, y, z), cap yaw, distance parcourue s. */
export const buggyPose = (x, y, z, yaw, s = 0) => ({x, y, z, yaw, pitch:0, bank:0, s});
/** Pose sur un trajet de a vers b ([x, z]) au sol y, à la fraction k (cap du trajet ; trajet nul : cap yaw0). */
export function buggyAlong(a, b, k, y, yaw0 = 0, s0 = 0) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), c = Math.max(0, Math.min(1, k));
  return buggyPose(a[0] + dx * c, y, a[1] + dz * c, L > 1e-6 ? headingOf(dx, dz) : yaw0, s0 + L * c);
}
export function buggyMeshes(p, sunny, lite = false) { return posedAll(lite ? liteModel(buggyModel()) : buggyModel(), p, PIVOT, sunny); }
export const buggyWorld = (p, pt) => placePoint(p, PIVOT, pt);
export const buggyBox = (p) => boxOf(p, PIVOT, -0.45, LEN + 0.05, -0.05, WID + 0.05);
const LOOK = {shirt:'#d8312f', skin:'#d9a07a', hair:'#4a3020'};
/** « SAUVETAGE » et croix sur le flanc tourné vers la caméra ; conducteur assis (driver). */
export function buggyDecals(p, project, camF, camPos, driver = false) {
  const W = sideFacing(p, camPos) === 'W', zz = W ? WID - 0.18 + 0.012 : 0.18 - 0.012, world = (pt) => buggyWorld(p, pt), out = [];
  const O = [1.6, 0.62, zz], U = readableU(world, O, [1, 0, 0], project);
  const d = decal(world, O, U, [0, -1, 0], [[-75, -20], [75, -20], [-75, 20], [75, 20]], project, camF, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d8312f'; g.font = `900 17px ${SANS}`; g.fillText('SAUVETAGE', 8, 2, 120);
    g.fillStyle = '#ffffff'; g.fillRect(-68, -9, 18, 18); g.fillStyle = '#d8312f'; g.fillRect(-62, -7, 6, 14); g.fillRect(-66, -3, 14, 6);
  });
  d.text = 'SAUVETAGE'; out.push(d);
  if (driver) out.push(decal(world, [1.25, 0.98, 0.67], [1, 0, 0], [0, -1, 0], [[-40, -90], [40, -90], [-40, 10], [40, 10]], project, camF, (g) => driverSide(g, -2, -44, LOOK)));
  return out;
}
