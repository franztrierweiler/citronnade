// Vélo des clients cyclistes (catalog-clients.js : cyclistes du dimanche, Néerlandaise, livreur) en 3D : cadre en tubes à la
// couleur du vélo, fourche, potence et cintre, selle, pédalier et plateau, garde-boue, roues fines à rayons (qui tournent),
// porte-bagages, catadioptre, ombre. Le cycliste le pousse à côté de lui (sprite). Pur (sans les globaux des moteurs).
// Repère local : avant vers +x (de 0 à LEN), plan médian z = WID / 2.
import { builder, box } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, tube, thinWheel, groundShadow } from './vehicle-kit.js';

export const BIKE = {LEN:1.62, WID:0.56, wr:0.34, rx:0.3, fx:1.32};
const {LEN, WID, wr, rx, fx} = BIKE, zc = WID / 2, PIVOT = [LEN / 2, 0, zc];
const FRAME = 'FRAME', DARK = '#1f2124', METAL = '#b8bec4';
const models = new Map();
/** Maquette d'un vélo de couleur color : {body, wheels:[{tyre, rim, cx, cy}], shadow, parts}. */
export function bikeModel(color) {
  if (models.has(color)) return models.get(color);
  const b = builder(), parts = {tubes:0, wheels:0};
  const BB = [0.72, 0.3, zc], SEAT = [0.6, 0.86, zc], HT = [1.16, 0.92, zc], HB = [1.2, 0.76, zc], RA = [rx, wr, zc], FA = [fx, wr, zc];
  const T = (p, q, w = 0.035, c = FRAME) => { tube(b, p, q, w, c); parts.tubes++; };
  T(BB, SEAT); T(SEAT, HT); T(BB, HB); T(HT, HB, 0.045);                                             // cadre
  for (const s of [-1, 1]) { const o = (p) => [p[0], p[1], zc + s * 0.05]; T(o(RA), o(BB), 0.025); T(o(RA), o(SEAT), 0.025); T(o(FA), [HB[0], HB[1], zc + s * 0.04], 0.03, METAL); }
  T([0.58, 0.86, zc], [0.56, 0.98, zc], 0.025, METAL);                                              // tige de selle
  box(b, [0.44, 0.98, zc - 0.06], [0.72, 1.03, zc + 0.06], DARK);                                    // selle
  box(b, [0.66, 0.98, zc - 0.035], [0.76, 1.02, zc + 0.035], DARK);
  T(HT, [1.12, 1.04, zc], 0.03, METAL);                                                              // potence
  T([1.12, 1.04, zc - 0.25], [1.12, 1.04, zc + 0.25], 0.025, METAL);                                 // cintre
  for (const s of [-1, 1]) T([1.12, 1.04, zc + s * 0.21], [1.0, 1.05, zc + s * 0.24], 0.032, DARK);  // poignées
  // pédalier : plateau (disque), manivelles et pédales de chaque côté
  { const n = 10, r = 0.1, z = zc - 0.06, pts = Array.from({length:n}, (_, k) => [BB[0] + r * Math.cos(k * 2 * Math.PI / n), BB[1] + r * Math.sin(k * 2 * Math.PI / n), z]); b.f(pts, '#8a9096'); }
  for (const s of [-1, 1]) { const z = zc + s * 0.08, P = [BB[0] + s * 0.06, BB[1] - s * 0.15, z]; T([BB[0], BB[1], z], P, 0.025, '#2a2d31'); box(b, [P[0] - 0.05, P[1] - 0.012, z + (s > 0 ? 0 : -0.08)], [P[0] + 0.05, P[1] + 0.012, z + (s > 0 ? 0.08 : 0)], DARK); }
  T([RA[0], RA[1], zc - 0.06], [BB[0], BB[1], zc - 0.06], 0.012, '#4a4e54');                         // chaîne
  // porte-bagages au-dessus de la roue arrière, garde-boue
  T([0.12, 0.74, zc - 0.07], [0.56, 0.78, zc - 0.07], 0.02, METAL); T([0.12, 0.74, zc + 0.07], [0.56, 0.78, zc + 0.07], 0.02, METAL);
  b.f([[0.12, 0.745, zc - 0.07], [0.5, 0.775, zc - 0.07], [0.5, 0.775, zc + 0.07], [0.12, 0.745, zc + 0.07]], '#9aa0a6');
  for (const [ax, a0, a1] of [[rx, 30, 175], [fx, 15, 140]]) for (let k = 0; k < 5; k++) {
    const t0 = (a0 + (a1 - a0) * k / 5) * Math.PI / 180, t1 = (a0 + (a1 - a0) * (k + 1) / 5) * Math.PI / 180, R = wr + 0.03, P = (t, z) => [ax + R * Math.cos(t), wr + R * Math.sin(t), z];
    b.f([P(t0, zc - 0.03), P(t1, zc - 0.03), P(t1, zc + 0.03), P(t0, zc + 0.03)], FRAME);
  }
  box(b, [0.1, 0.62, zc - 0.03], [0.12, 0.68, zc + 0.03], '#d8312f');                                // catadioptre
  const wheels = [];
  for (const wx of [rx, fx]) { wheels.push(thinWheel(wx, wr, zc, {n:16, tyreW:0.035, width:0.018, spokes:9, hubR:0.03})); parts.wheels++; }
  const K = {body:{verts:b.verts, faces:b.faces.map((f) => (f.c === FRAME ? {...f, c:color} : f))}, wheels, shadow:groundShadow(0.0, LEN, zc - 0.12, zc + 0.12), parts};
  models.set(color, K);
  return K;
}
/** Pose : centre (x, z), sens de marche dir (+1 vers +x, −1 vers −x). */
export const bikePose = (x, dir, z) => vehiclePose(x, dir, z, wr);
/** Maillages à la pose p (roues qui tournent, ombre si soleil). */
export const bikeMeshes = (color, p, sunny, lite = false) => posedMeshes(bikeModel(color), p, PIVOT, sunny, lite);
export const bikeWorld = (p, pt) => placePt(p, PIVOT, pt);
