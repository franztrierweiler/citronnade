// Camionnette du cirque Ringer (n° 211, inventé : events-town.js) en 3D : fourgon de colibri.js repeint en rouge, bande
// jaune, deux pavillons de haut-parleur et une galerie sur le toit ; étoiles, nom du cirque et clown peints sur le flanc ;
// chauffeur au volant (peint derrière la vitre et le pare-brise). Roues qui tournent. Pur (sans les globaux des moteurs).
import { builder, box } from './mesh-kit.js';
import { colibriModel, colibriPose, colibriWorld, colibriDecals, COLIBRI } from './colibri.js';
import { posedMeshes, SANS, ellipse } from './vehicle-kit.js';

const RED = '#d8312f', RED_D = '#b92622', YELLOW = '#f2c230', HORN = '#d8dce0', POLE = '#555a60';
const TINT = {'#f3f4f1':RED, '#f7f8f5':RED_D, '#e8741a':YELLOW};
const PIVOT = [COLIBRI.LEN / 2, 0, COLIBRI.WID / 2];
let cache = null;
/** Maquette locale : {body (caisse repeinte et équipement du toit), wheels:[{tyre, rim, cx, cy}], shadow, parts}. */
export function circusModel() {
  if (cache) return cache;
  const K = colibriModel(), H = COLIBRI.H, W = COLIBRI.WID, b = builder(), parts = {horns:0, rack:0};
  // galerie : deux longerons et cinq traverses
  for (const z of [0.25, W - 0.3]) box(b, [0.4, H + 0.12, z], [3.2, H + 0.17, z + 0.05], POLE);
  for (let x = 0.5; x < 3.2; x += 0.6) { box(b, [x, H, 0.25], [x + 0.05, H + 0.17, W - 0.25], POLE); parts.rack++; }
  // mât et deux pavillons de haut-parleur tournés vers l'avant et l'arrière (pyramides tronquées ouvertes)
  box(b, [1.75, H + 0.17, W / 2 - 0.04], [1.83, H + 0.75, W / 2 + 0.04], POLE);
  for (const s of [1, -1]) {
    const x0 = 1.79 + s * 0.08, x1 = 1.79 + s * 0.62, y = H + 0.68, zc = W / 2, r0 = 0.06, r1 = 0.22;
    const sq = (x, r) => [[x, y - r, zc - r], [x, y - r, zc + r], [x, y + r, zc + r], [x, y + r, zc - r]];
    const a = sq(x0, r0), c = sq(x1, r1);
    for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; b.f([a[k], a[k2], c[k2], c[k]], k % 2 ? HORN : '#c4c9ce'); }
    b.f(c, '#3a3f45'); parts.horns++;                                                                      // bouche sombre
  }
  // fanions entre le mât et les coins avant et arrière du toit
  for (const [x, z] of [[0.45, 0.3], [3.15, W - 0.3]]) b.f([[1.79, H + 0.8, W / 2], [1.79, H + 0.74, W / 2], [x, H + 0.2, z], [x, H + 0.24, z]], '#f6f1dc');
  const recolor = (m) => ({verts:m.verts, faces:m.faces.map((f) => (TINT[f.c] ? {...f, c:TINT[f.c]} : f))});
  const body = recolor(K.body), roof = b.mesh(), n = body.verts.length; // caisse et toit en un seul maillage
  const merged = {verts:[...body.verts, ...roof.verts], faces:[...body.faces, ...roof.faces.map((f) => ({...f, i:f.i.map((k) => k + n), ...(f.ci !== undefined ? {ci:f.ci + n} : {})}))]};
  cache = {body:merged, wheels:K.wheels.map((t, k) => ({tyre:t, rim:K.rims[k].mesh, cx:K.rims[k].cx, cy:COLIBRI.wheel})), shadow:K.shadow, parts};
  return cache;
}
export const circusPose = (x, dir, z) => colibriPose(x, dir, z);
/** Maillages à la pose p (roues qui tournent, ombre si soleil ; lite : maquette allégée du lointain). */
export const circusMeshes = (p, sunny, lite = false) => posedMeshes(circusModel(), p, PIVOT, sunny, lite);
const star = (g, x, y, r, c) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); g.fillStyle = c; g.fill(); };
/** Flanc : étoiles, « CIRQUE RINGER », clown, accroche « Ce soir sous le chapiteau ». */
export const circusLogo = (sgn) => (g) => {
  const ux = (x) => (x - 1.75) * 100 * sgn;
  for (const [x, y, r] of [[0.35, -52, 11], [1.05, -60, 8], [2.0, -55, 10], [2.7, -62, 7], [3.35, -50, 9]]) star(g, ux(x), y, r, YELLOW);
  g.save(); g.translate(ux(2.95), -12);                                                                 // clown
  ellipse(g, 0, 0, 24, 26, 0, '#f6e6d6'); ellipse(g, -10, -4, 4, 5, 0, '#1f2a44'); ellipse(g, 10, -4, 4, 5, 0, '#1f2a44');
  ellipse(g, 0, 6, 7, 7, 0, '#e23b2e');
  g.strokeStyle = '#e23b2e'; g.lineWidth = 3.5; g.beginPath(); g.arc(0, 8, 13, 0.25, Math.PI - 0.25); g.stroke();
  for (const s of [-1, 1]) ellipse(g, s * 24, -10, 10, 12, 0, '#2e9d5a');                              // cheveux verts
  g.beginPath(); g.moveTo(-16, -22); g.lineTo(0, -58); g.lineTo(16, -22); g.closePath(); g.fillStyle = '#1f5ab0'; g.fill(); // chapeau pointu
  ellipse(g, 0, -58, 5, 5, 0, YELLOW);
  g.restore();
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = YELLOW; g.font = `900 46px ${SANS}`; g.fillText('CIRQUE', ux(1.25), -4, 230);
  g.fillStyle = '#ffffff'; g.font = `900 40px ${SANS}`; g.fillText('RINGER', ux(1.25), 36, 230);
  g.fillStyle = '#1f2a44'; g.font = `700 15px ${SANS}`; g.fillText('Ce soir sous le chapiteau !', ux(1.6), 70, 240);
};
/** Peintures tournées vers la caméra (logo du flanc, chauffeur derrière la vitre et le pare-brise). */
export function circusDecals(p, project, camF, camPos) { const d = colibriDecals(p, project, camF, camPos, true, circusLogo); d[0].text = 'CIRQUE RINGER'; return d; }
export { colibriWorld as circusWorld };
