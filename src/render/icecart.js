// Chariot du glacier concurrent (n° 68, events-town.js) en 3D : caisse isotherme blanche à bande rose, couvercle aux quatre
// bacs de glace, deux grandes roues à rayons (qui tournent), béquille, guidon de poussée, parasol rayé rose et blanc,
// « GLACES » peint sur le flanc. Le marchand (sprite) le pousse par le guidon. Pur (sans les globaux des moteurs).
// Repère local : avant vers +x (de 0 à LEN), guidon à l'arrière (x < 0), flancs en z = 0 et z = WID.
import { builder, box, cone } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, sideTowards, prismZ, inner, tube, thinWheel, groundShadow, decal, SANS } from './vehicle-kit.js';

export const ICECART = {LEN:1.5, WID:0.86, wr:0.32, ax:1.0};
const {LEN, WID, wr} = ICECART, PIVOT = [LEN / 2, 0, WID / 2];
const WHITE = '#f6f6f2', PINK = '#f28bb5', PINK_D = '#d8689a', METAL = '#9aa0a6', DARK = '#2a2d31';
let cache = null;
/** Maquette : {body, wheels:[{tyre, rim, cx, cy}], shadow, parts}. */
export function iceCartModel() {
  if (cache) return cache;
  const b = builder(), parts = {flankTiles:0, tubs:0, wheels:0, parasol:0};
  // caisse aux angles arrondis (profil de côté), bande rose, soubassement
  const y0 = 0.42, y1 = 1.08, r = 0.08, prof = [[0, y0 + r], [r * 0.3, y0 + r * 0.3], [r, y0], [LEN - r, y0], [LEN - r * 0.3, y0 + r * 0.3], [LEN, y0 + r],
    [LEN, y1 - r], [LEN - r * 0.3, y1 - r * 0.3], [LEN - r, y1], [r, y1], [r * 0.3, y1 - r * 0.3], [0, y1 - r]];
  prismZ(b, prof, 0, WID, WHITE);
  const flank = [[[r, y0], [LEN - r, y0], [LEN, y0 + r], [LEN, 0.72], [0, 0.72], [0, y0 + r]], WHITE], band = [[[0, 0.72], [LEN, 0.72], [LEN, 0.84], [0, 0.84]], PINK],
    upper = [[[0, 0.84], [LEN, 0.84], [LEN, y1 - r], [LEN - r, y1], [r, y1], [0, y1 - r]], WHITE];
  for (const [zz, dz] of [[0, 0.01], [WID, -0.01]]) { const ci = inner(b, zz, dz);
    for (const [pts, c] of [flank, band, upper]) { b.f(pts.map(([x, y]) => [x, y, zz]), c, ci); parts.flankTiles++; } }
  // bandes avant et arrière (dans les plans x = 0 et x = LEN)
  const cc = b.v([LEN / 2, 0.78, WID / 2]);
  for (const x of [LEN + 0.004, -0.004]) b.f([[x, 0.72, 0.04], [x, 0.72, WID - 0.04], [x, 0.84, WID - 0.04], [x, 0.84, 0.04]], PINK, cc);
  // couvercle et quatre bacs de glace (cylindres bas), cuillère à boule
  box(b, [0.05, y1, 0.05], [LEN - 0.05, y1 + 0.04, WID - 0.05], '#e8e8e2', {bottom:true});
  const tubs = ['#f7e36a', '#f28bb5', '#8a5a32', '#9fe0a0'];
  tubs.forEach((c, k) => { const cx = 0.3 + (k % 2) * 0.42 + (k > 1 ? 0.42 : 0), cz = k % 2 ? WID * 0.68 : WID * 0.32;
    const o = b.verts.length, n = 8, ri = 0.13;
    for (let j = 0; j < n; j++) { const a = j * 2 * Math.PI / n; b.verts.push([cx + Math.cos(a) * ri, y1 + 0.04, cz + Math.sin(a) * ri], [cx + Math.cos(a) * ri, y1 + 0.1, cz + Math.sin(a) * ri]); }
    b.verts.push([cx, y1 + 0.07, cz]);
    for (let j = 0; j < n; j++) { const p = o + 2 * j, q = o + 2 * ((j + 1) % n); b.faces.push({i:[p, q, q + 1, p + 1], c:'#c8ccd0', ci:o + 2 * n}); }
    b.faces.push({i:Array.from({length:n}, (_, j) => o + 2 * j + 1), c, ci:o + 2 * n});
    // dôme de glace
    b.faces.push({i:Array.from({length:n}, (_, j) => b.v([cx + Math.cos(j * 2 * Math.PI / n) * ri * 0.75, y1 + 0.14, cz + Math.sin(j * 2 * Math.PI / n) * ri * 0.75])), c, ci:o + 2 * n});
    parts.tubs++; });
  // béquille arrière, essieu, garde-boue au-dessus des roues
  for (const z of [0.1, WID - 0.1]) tube(b, [0.18, y0, z], [0.12, 0, z], 0.035, METAL);
  tube(b, [0.06, 0.02, 0.1], [0.06, 0.02, WID - 0.1], 0.03, METAL);
  tube(b, [ICECART.ax, wr, -0.06], [ICECART.ax, wr, WID + 0.06], 0.03, METAL);
  for (const z of [-0.08, WID + 0.08]) {
    const arc = Array.from({length:7}, (_, k) => { const a = Math.PI * (0.15 + 0.7 * k / 6); return [ICECART.ax + Math.cos(a) * (wr + 0.05), wr + Math.sin(a) * (wr + 0.05)]; });
    for (let k = 0; k + 1 < arc.length; k++) b.f([[arc[k][0], arc[k][1], z - 0.035], [arc[k + 1][0], arc[k + 1][1], z - 0.035], [arc[k + 1][0], arc[k + 1][1], z + 0.035], [arc[k][0], arc[k][1], z + 0.035]], PINK_D);
  }
  // guidon de poussée (deux montants courbés, poignée gainée)
  for (const z of [0.12, WID - 0.12]) { tube(b, [0, 0.95, z], [-0.32, 1.05, z], 0.035, METAL); tube(b, [-0.32, 1.05, z], [-0.42, 1.12, z], 0.035, METAL); }
  tube(b, [-0.42, 1.12, 0.06], [-0.42, 1.12, WID - 0.06], 0.05, '#2a2a2a');
  // parasol rayé sur son mât
  tube(b, [LEN * 0.5, y1 + 0.04, WID / 2], [LEN * 0.5, 2.25, WID / 2], 0.035, METAL);
  cone(b, LEN * 0.5, WID / 2, 0.95, 2.05, 2.42, 12, [PINK, WHITE]); parts.parasol = 12;
  // dessous du parasol (vu d'en bas seulement : rien) ; frange
  for (let k = 0; k < 12; k++) { const a0 = k * Math.PI / 6, a1 = (k + 1) * Math.PI / 6, P = (a, y) => [LEN * 0.5 + Math.cos(a) * 0.95, y, WID / 2 + Math.sin(a) * 0.95];
    b.f([P(a0, 2.05), P(a1, 2.05), P(a1, 1.98), P(a0, 1.98)], k % 2 ? PINK_D : '#ececE6'); }
  box(b, [LEN * 0.5 - 0.04, 2.42, WID / 2 - 0.04], [LEN * 0.5 + 0.04, 2.5, WID / 2 + 0.04], PINK_D);
  const wheels = [];
  for (const z of [-0.04, WID + 0.04]) { wheels.push(thinWheel(ICECART.ax, wr, z, {tyreW:0.045, width:0.025, spokes:6, rim:'#d8dce0', spoke:'#b8bec4', hubR:0.04})); parts.wheels++; }
  cache = {body:b.mesh(), wheels, shadow:groundShadow(-0.5, LEN + 0.15, -0.15, WID + 0.15), parts};
  return cache;
}
export const iceCartPose = (x, dir, z) => vehiclePose(x, dir, z, wr);
export const iceCartMeshes = (p, sunny, lite = false) => posedMeshes(iceCartModel(), p, PIVOT, sunny, lite);
export const iceCartWorld = (p, pt) => placePt(p, PIVOT, pt);
/** « GLACES » sur le flanc tourné vers la caméra. */
export function iceCartDecals(p, project, camF, camPos) {
  const side = sideTowards(p, camPos), zz = side === 'W' ? WID + 0.012 : -0.012, sgn = side === 'W' ? -1 : 1;
  const d = decal((pt) => iceCartWorld(p, pt), [LEN / 2, 0.66, zz], [sgn, 0, 0], [0, -1, 0], [[-70, -20], [70, -20], [-70, 20], [70, 20]], project, camF, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#d8312f'; g.font = `900 19px ${SANS}`; g.fillText('GLACES', 0, -1, 120);
    g.fillStyle = '#d8689a'; g.font = `700 8px ${SANS}`; g.fillText('artisanales', 0, 13, 120);
  });
  d.text = 'GLACES';
  return [d];
}
