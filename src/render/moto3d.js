// Moto des motards (n° 268, bikers.js) en 3D, sans marque : roues à jantes à bâtons (qui tournent), garde-boue, fourche
// chromée, guidon et rétroviseurs, phare rond, réservoir galbé à la couleur de la moto, selle, moteur à ailettes, pot
// d'échappement, bras oscillant, feu arrière, ombre. Le motard en selle (dessin de anims-art.js, motoRider) est peint dans
// le plan médian de la moto (vehicle-kit.js). Pur (sans les globaux des moteurs, sauf au dessin du motard).
// Repère local : avant vers +x (de 0 à LEN), plan médian z = WID / 2.
import { builder, box } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, prismZ, cylX, tube, carWheel, groundShadow, decal } from './vehicle-kit.js';

export const MOTO = {LEN:2.1, WID:0.8, wr:0.31, rx:0.36, fx:1.76};
const {LEN, WID, wr, rx, fx} = MOTO, zc = WID / 2, PIVOT = [LEN / 2, 0, zc];
const BODY = 'BODY', CHROME = '#d2d6da', DARK = '#1c1d21', ENGINE = '#5a5f66', FIN = '#7d838a', LAMP = '#fff3b0';
const models = new Map();
/** Maquette d'une moto de couleur color : {body, wheels:[{tyre, rim, cx, cy}], shadow, parts}. */
export function motoModel(color) {
  if (models.has(color)) return models.get(color);
  const b = builder(), parts = {wheels:0, fork:0, headlights:0, mirrors:0, fins:0};
  // moteur à ailettes, carter, bras oscillant, pot d'échappement chromé
  box(b, [0.78, 0.3, zc - 0.15], [1.28, 0.62, zc + 0.15], ENGINE);
  for (let y = 0.4; y < 0.62; y += 0.055) { box(b, [0.76, y, zc - 0.17], [1.3, y + 0.02, zc + 0.17], FIN, {bottom:true}); parts.fins++; }
  box(b, [0.86, 0.62, zc - 0.1], [1.22, 0.72, zc + 0.1], '#3a3d42');
  for (const z of [zc - 0.1, zc + 0.1]) tube(b, [rx, wr, z], [0.84, 0.42, z], 0.045, '#3a3d42');
  cylX(b, 0.05, 0.85, 0.34, zc - 0.2, 0.05, 8, CHROME, '#2a2a2a');
  tube(b, [0.85, 0.34, zc - 0.2], [1.05, 0.42, zc - 0.14], 0.05, CHROME);
  // réservoir galbé, selle, coque arrière et feu
  prismZ(b, [[0.98, 0.8], [1.58, 0.86], [1.62, 0.95], [1.5, 1.04], [1.2, 1.07], [1.0, 1.0]], zc - 0.15, zc + 0.15, BODY, BODY);
  prismZ(b, [[0.3, 0.84], [1.0, 0.82], [1.02, 0.92], [0.85, 0.95], [0.45, 0.94], [0.32, 0.92]], zc - 0.14, zc + 0.14, '#1a1a1a', '#1a1a1a');
  prismZ(b, [[0.12, 0.78], [0.5, 0.74], [0.5, 0.84], [0.2, 0.88], [0.1, 0.84]], zc - 0.11, zc + 0.11, BODY, BODY);
  box(b, [0.07, 0.8, zc - 0.07], [0.11, 0.85, zc + 0.07], '#d8312f');
  box(b, [0.06, 0.62, zc - 0.1], [0.09, 0.74, zc + 0.1], '#eeeee8');                                    // plaque
  // cadre : épine dorsale, berceau du moteur
  tube(b, [1.55, 1.0, zc], [0.95, 0.84, zc], 0.06, '#2a2d31'); tube(b, [1.55, 0.98, zc], [1.28, 0.42, zc], 0.06, '#2a2d31');
  // garde-boue avant et arrière (arcs à la couleur de la moto)
  const fender = (ax, a0, a1, r) => { for (let k = 0; k < 6; k++) { const t0 = (a0 + (a1 - a0) * k / 6) * Math.PI / 180, t1 = (a0 + (a1 - a0) * (k + 1) / 6) * Math.PI / 180;
    const P = (t, z) => [ax + r * Math.cos(t), wr + r * Math.sin(t), z];
    b.f([P(t0, zc - 0.08), P(t1, zc - 0.08), P(t1, zc + 0.08), P(t0, zc + 0.08)], BODY, b.v([ax, wr, zc])); } };
  fender(rx, 40, 170, wr + 0.06); fender(fx, 20, 135, wr + 0.05);
  // fourche chromée, tés, guidon, poignées, rétroviseurs, phare
  for (const z of [zc - 0.1, zc + 0.1]) { tube(b, [fx, wr, z], [1.56, 1.08, z], 0.045, CHROME); parts.fork++; }
  box(b, [1.53, 1.06, zc - 0.13], [1.62, 1.1, zc + 0.13], '#3a3d42');
  tube(b, [1.5, 1.16, zc - 0.36], [1.5, 1.16, zc + 0.36], 0.03, '#2a2a2a');
  for (const z of [zc - 0.12, zc + 0.12]) tube(b, [1.56, 1.09, z], [1.5, 1.16, z * 1.6 - zc * 0.6], 0.03, '#2a2a2a');
  for (const z of [zc - 0.38, zc + 0.3]) box(b, [1.47, 1.14, z], [1.53, 1.18, z + 0.08], DARK);
  for (const s of [-1, 1]) { const z = zc + s * 0.27; tube(b, [1.5, 1.16, z], [1.47, 1.34, z + s * 0.05], 0.015, DARK); box(b, [1.44, 1.32, z + s * 0.03 - 0.05], [1.48, 1.4, z + s * 0.03 + 0.05], DARK); parts.mirrors++; }
  cylX(b, 1.62, 1.76, 0.98, zc, 0.09, 10, CHROME, LAMP, true); parts.headlights++;
  // béquille latérale (côté z = 0)
  tube(b, [0.95, 0.32, zc - 0.12], [0.85, 0.02, zc - 0.3], 0.025, '#2a2d31');
  const wheels = [];
  const WO = {n:14, rimR:0.21, hubR:0.05, spokes:3, rim:'#aab0b6', hole:'#2b2e33', hub:'#d8dce0'};
  for (const wx of [rx, fx]) { // pneu et jante vus des deux côtés
    const w2 = carWheel(wx, wr, zc + 0.07, zc - 0.07, WO);
    wheels.push(carWheel(wx, wr, zc - 0.07, zc + 0.07, WO), {...w2, tyre:{verts:w2.tyre.verts, faces:w2.tyre.faces.filter((_, k) => k % 2)}}); parts.wheels++; }
  const K = {body:{verts:b.verts, faces:b.faces.map((f) => (f.c === BODY ? {...f, c:color} : f))}, wheels, shadow:groundShadow(0.05, LEN - 0.1, zc - 0.25, zc + 0.25), parts};
  models.set(color, K);
  return K;
}
/** Pose : centre (x, z), sens de marche dir. */
export const motoPose = (x, dir, z) => vehiclePose(x, dir, z, wr);
export const motoMeshes = (color, p, sunny, lite = false) => posedMeshes(motoModel(color), p, PIVOT, sunny, lite);
export const motoWorld = (p, pt) => placePt(p, PIVOT, pt);
/** Motard en selle, peint dans le plan médian (paint(g) dessine dans le repère du sprite de moto, pixels de 5 cm ici). */
export function motoRiderDecal(p, project, camF, paint) {
  return decal((pt) => motoWorld(p, pt), [LEN / 2, 0, zc], [1, 0, 0], [0, -1, 0], [[-70, -180], [90, -180], [-70, 0], [90, 0]], project, camF, (g) => { g.scale(5, 5); paint(g); });
}
