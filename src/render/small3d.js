// Petits véhicules en 3D des scènes de la vie de la digue (catalog-life.js) : trottinette des enfants (n° 25, 26) et
// poussette (n° 23, 29). Trottinette : plateau antidérapant, deux roues pleines (qui tournent), fourche et colonne de
// direction, guidon à poignées rouges, garde-boue frein. Poussette : châssis en tubes, quatre roues à rayons (qui tournent),
// nacelle rose et capote repliable côté poignée, poignée en mousse, panier ; le bébé (tête, bras tendus) peint dans le plan
// médian de la nacelle. Pur (sans les globaux des moteurs). Repère local : avant vers +x, plan médian z = WID / 2.
import { builder, box } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, prismZ, tube, carWheel, groundShadow, decal, ellipse } from './vehicle-kit.js';

export const SCOOTER = {LEN:0.78, WID:0.36, wr:0.065, rx:0.09, fx:0.68};
let scooterK = null;
/** Trottinette : {body, wheels, shadow, parts}. */
export function scooterModel() {
  if (scooterK) return scooterK;
  const {WID, wr, rx, fx} = SCOOTER, zc = WID / 2, b = builder(), parts = {wheels:0, grips:0};
  box(b, [0.1, wr + 0.01, zc - 0.06], [0.6, wr + 0.04, zc + 0.06], {side:'#8a9096', top:'#2a2d31'});       // plateau et antidérapant
  box(b, [0.03, wr + 0.03, zc - 0.04], [0.12, wr + 0.06, zc + 0.04], '#2a2d31');                             // garde-boue frein
  for (const s of [-1, 1]) tube(b, [fx, wr, zc + s * 0.025], [fx - 0.03, wr + 0.12, zc + s * 0.025], 0.018, '#aab0b6'); // fourche
  tube(b, [0.6, wr + 0.03, zc], [fx - 0.03, wr + 0.12, zc], 0.03, '#8a9096');
  tube(b, [fx - 0.03, wr + 0.1, zc], [fx - 0.07, 0.8, zc], 0.028, '#aab0b6');                                 // colonne
  tube(b, [fx - 0.07, 0.8, zc - 0.17], [fx - 0.07, 0.8, zc + 0.17], 0.024, '#aab0b6');                        // guidon
  for (const s of [-1, 1]) { box(b, [fx - 0.09, 0.78, zc + s * 0.17 - 0.05], [fx - 0.05, 0.82, zc + s * 0.17 + 0.05], '#e23b2e'); parts.grips++; }
  const wheels = [];
  for (const wx of [rx, fx]) { wheels.push(carWheel(wx, wr, zc - 0.025, zc + 0.025, {n:10, rimR:wr * 0.6, hubR:wr * 0.25, spokes:3, tyre:'#1a1a1a', rim:'#f2c230', hole:'#d8a820'}),
    (() => { const w = carWheel(wx, wr, zc + 0.025, zc - 0.025, {n:10, rimR:wr * 0.6, hubR:wr * 0.25, spokes:3, tyre:'#1a1a1a', rim:'#f2c230', hole:'#d8a820'}); return {...w, tyre:{verts:w.tyre.verts, faces:w.tyre.faces.filter((_, k) => k % 2)}}; })()); parts.wheels++; }
  scooterK = {body:b.mesh(), wheels, shadow:groundShadow(0.02, SCOOTER.LEN - 0.02, zc - 0.08, zc + 0.08), parts};
  return scooterK;
}
const SP = [SCOOTER.LEN / 2, 0, SCOOTER.WID / 2];
export const scooterPose = (x, dir, z) => vehiclePose(x, dir, z, SCOOTER.wr);
export const scooterMeshes = (p, sunny, lite = false) => posedMeshes(scooterModel(), p, SP, sunny, lite);

export const PRAM = {LEN:0.9, WID:0.56, wr:0.11, rx:0.14, fx:0.72};
const PINK = '#d46ab0', PINK_D = '#b4558f', FRAME = '#555a62';
let pramK = null;
/** Poussette (poignée côté x = 0) : {body, wheels, shadow, parts}. */
export function pramModel() {
  if (pramK) return pramK;
  const {WID, wr, rx, fx} = PRAM, b = builder(), parts = {wheels:0, hood:0};
  // châssis : longerons de chaque côté (de l'essieu arrière à l'avant), montants vers la nacelle, poignée
  for (const z of [0.04, WID - 0.04]) {
    tube(b, [rx, wr, z], [0.42, 0.42, z], 0.025, FRAME); tube(b, [fx, wr, z], [0.42, 0.42, z], 0.025, FRAME);
    tube(b, [0.42, 0.42, z], [0.02, 1.0, z], 0.025, FRAME);
  }
  tube(b, [0.02, 1.0, 0.0], [0.02, 1.0, WID], 0.04, '#2a2d31');                                               // poignée en mousse
  tube(b, [rx, wr, 0.04], [rx, wr, WID - 0.04], 0.02, FRAME); tube(b, [fx, wr, 0.04], [fx, wr, WID - 0.04], 0.02, FRAME);
  box(b, [0.25, 0.2, 0.1], [0.62, 0.3, WID - 0.1], '#3a3d42', {top:false});                                   // panier
  // nacelle bombée, rebord, capote repliable côté poignée (quatre arceaux)
  prismZ(b, [[0.2, 0.42], [0.74, 0.42], [0.84, 0.5], [0.84, 0.66], [0.2, 0.66], [0.14, 0.56]], 0.07, WID - 0.07, (k) => (k === 4 ? '#f6e6f0' : PINK), PINK);
  box(b, [0.2, 0.66, 0.06], [0.84, 0.69, WID - 0.06], PINK_D, {bottom:true});
  const hood = [], n = 5, cx = 0.2, cy = 0.66, R = 0.32;
  for (let k = 0; k <= n; k++) { const a = Math.PI * (0.5 + 0.5 * k / n); hood.push([cx + 0.22 + R * Math.cos(a) * 0.8, cy + R * Math.sin(a)]); }
  hood.push([cx + 0.22, cy]);
  prismZ(b, [...hood].reverse(), 0.06, WID - 0.06, PINK_D, PINK_D); parts.hood = n;
  const wheels = [], WO = {n:10, rimR:wr * 0.7, hubR:wr * 0.25, spokes:4, tyre:'#222222', rim:'#d8dce0', hole:'#555a62'};
  for (const wx of [rx, fx]) for (const [zo, zi] of [[-0.01, 0.04], [WID + 0.01, WID - 0.04]]) { wheels.push(carWheel(wx, wr, zo, zi, WO)); parts.wheels++; }
  pramK = {body:b.mesh(), wheels, shadow:groundShadow(0.02, PRAM.LEN, 0.0, WID), parts};
  return pramK;
}
const PP = [PRAM.LEN / 2, 0, PRAM.WID / 2];
export const pramPose = (x, dir, z) => vehiclePose(x, dir, z, PRAM.wr);
export const pramMeshes = (p, sunny, lite = false) => posedMeshes(pramModel(), p, PP, sunny, lite);
/** Bébé dans la nacelle, peint dans le plan médian : tête (et bras tendus vers les citrons si arms). */
export function babyDecal(p, project, camF, arms) {
  return decal((pt) => placePt(p, PP, pt), [0.5, 0.66, PRAM.WID / 2], [1, 0, 0], [0, -1, 0], [[-20, -30], [30, -30], [-20, 5], [30, 5]], project, camF, (g) => {
    ellipse(g, 2, -6, 7, 7, 0, '#f2c7a5'); ellipse(g, 0, -11, 6, 3.5, 0, '#e8b88a');
    if (arms) { g.strokeStyle = '#f2c7a5'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(6, -4); g.lineTo(14, -20); g.moveTo(3, -3); g.lineTo(9, -22); g.stroke(); }
  });
}
