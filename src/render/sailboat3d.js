// Voilier de croisière de 8 m (voilier échoué n° 219, incidents.js) en 3D : coque à bouchains (liston bleu, œuvres mortes
// blanches, antifouling rouge), pont, roof à hublots, cockpit, quille et safran (échoué), mât, bôme et grand-voile ferlée,
// haubans et étai, filières ; nom peint sur le flanc. Couché sur le flanc à marée basse (gîte), remis droit et à flot par
// le tracteur. Pur. Repère local : avant vers +x (de 0 à LEN), plan de symétrie z = 0, fond de coque en y = 0.
// Pose (pose3d.js) : {x, y, z, yaw, bank (gîte : bank > 0 couche le mât vers z > 0)}.
import { builder, box } from './mesh-kit.js';
import { prismZ, tube, decal, SANS } from './vehicle-kit.js';
import { placeMesh, placePoint, placeVert, sideFacing, readableU } from './pose3d.js';

export const SAILBOAT = {LEN:8.0, BEAM:2.7, MAST:11.5, chine:0.42};
const {LEN, MAST} = SAILBOAT, PIVOT = [LEN / 2, 0, 0];
const WHITE = '#f4f6f8', BLUE = '#1f3a6e', RED = '#8a2a24', DECK = '#e6dfcc', DARK = '#3b3b3b', SPAR = '#d8dade', SAIL = '#e8e0cc';
// sections : [x, demi-largeur au pont, hauteur du pont, demi-largeur au bouchain, hauteur du bouchain, fond]
const ST = [[0.0, 1.05, 1.15, 0.92, 0.5, 0.36], [1.0, 1.25, 1.16, 1.12, 0.45, 0.16], [2.5, 1.35, 1.2, 1.24, 0.42, 0.03], [4.0, 1.35, 1.25, 1.24, 0.42, 0.0],
  [5.5, 1.2, 1.31, 1.05, 0.45, 0.06], [6.8, 0.82, 1.41, 0.62, 0.62, 0.32], [8.0, 0.03, 1.56, 0.02, 1.15, 1.0]];
const cache = new Map();
/** Maquette (afloat : sans quille ni safran ni fond, posée sur l'eau ; lite : sans filières, balcon ni barres de flèche,
 *  pour le lointain) : {body, parts}. */
export function sailboatModel(afloat = false, lite = false) {
  const key = `${afloat}|${lite}`;
  if (cache.has(key)) return cache.get(key);
  const b = builder(), parts = {stations:ST.length, keel:0, shrouds:0, ports:0};
  // coque : par tronçon et par bord, liston bleu, œuvres mortes, antifouling ; pont ; tableau arrière
  for (let i = 0; i + 1 < ST.length; i++) {
    const A = ST[i], B = ST[i + 1], ci = b.v([(A[0] + B[0]) / 2, 0.7, 0]);
    for (const s of [-1, 1]) {
      const P = (S) => ({deck:[S[0], S[2], s * S[1]], strip:[S[0], S[2] - 0.15, s * S[1] * 0.995], chine:[S[0], S[4], s * S[3]], keel:[S[0], S[5], 0]});
      const a = P(A), c = P(B), q = (k0, k1, col) => b.f(s > 0 ? [a[k0], c[k0], c[k1], a[k1]] : [a[k1], c[k1], c[k0], a[k0]], col, ci);
      q('deck', 'strip', BLUE); q('strip', 'chine', WHITE);
      if (!afloat) q('chine', 'keel', RED);
    }
    const cockpit = A[0] >= 0.4 && B[0] <= 2.6;
    b.f([[A[0], A[2], -A[1]], [B[0], B[2], -B[1]], [B[0], B[2], B[1]], [A[0], A[2], A[1]]], cockpit ? '#c9bfa6' : DECK, ci);
  }
  const t = ST[0], tci = b.v([0.3, 0.7, 0]);
  b.f([[0, t[2], t[1]], [0, t[2] - 0.15, t[1]], [0, t[4], t[3]], ...(afloat ? [] : [[0, t[5], 0]]), [0, t[4], -t[3]], [0, t[2] - 0.15, -t[1]], [0, t[2], -t[1]]], WHITE, tci);
  // liston de pont (bordé) : fine lisse blanche au-dessus du pont
  // roof : profil incliné, hublots sombres sur les côtés ; capot de descente
  const roof = [[2.3, 1.2], [5.2, 1.3], [4.85, 1.78], [2.45, 1.78]];
  prismZ(b, roof, -0.82, 0.82, (k) => (k === 0 ? null : '#eef0f2'), '#eef0f2');
  for (const z of [-0.826, 0.826]) { const ci = b.v([3.6, 1.5, 0]); for (const x0 of [2.75, 3.35, 3.95]) { b.f([[x0, 1.47, z], [x0 + 0.42, 1.47, z], [x0 + 0.42, 1.62, z], [x0, 1.62, z]], '#2c3a44', ci); parts.ports++; } }
  box(b, [2.5, 1.78, -0.32], [3.2, 1.86, 0.32], '#d8d2c0');
  // quille et safran (échoué seulement)
  if (!afloat) {
    prismZ(b, [[3.35, 0.04], [4.55, 0.04], [4.3, -1.05], [3.65, -1.05]], -0.08, 0.08, DARK, DARK);
    prismZ(b, [[3.5, -0.9], [4.6, -0.9], [4.55, -1.15], [3.45, -1.15]], -0.16, 0.16, '#2c2c2c', '#2c2c2c'); parts.keel = 2;
    prismZ(b, [[0.35, 0.36], [0.85, 0.3], [0.75, -0.7], [0.45, -0.7]], -0.04, 0.04, RED, RED);
  }
  // mât, bôme et grand-voile ferlée, haubans, étai, pataras ; balcon avant, filières
  tube(b, [4.6, 1.78, 0], [4.6, MAST, 0], 0.13, SPAR);
  tube(b, [4.6, 2.55, 0], [1.1, 2.45, 0], 0.09, SPAR);
  tube(b, [4.45, 2.72, 0], [1.25, 2.6, 0], 0.24, SAIL);
  if (!lite) { tube(b, [4.6, 6.5, -0.05], [4.6, 6.5, -0.7], 0.04, SPAR); tube(b, [4.6, 6.5, 0.05], [4.6, 6.5, 0.7], 0.04, SPAR); } // barres de flèche
  for (const s of [-1, 1]) { tube(b, [4.6, MAST - 0.3, 0], [4.6, 6.5, s * 0.7], 0.025, '#9aa0a8'); tube(b, [4.6, 6.5, s * 0.7], [4.4, 1.27, s * 1.33], 0.025, '#9aa0a8'); parts.shrouds += 2; }
  tube(b, [4.6, MAST - 0.2, 0], [7.95, 1.56, 0], 0.025, '#9aa0a8'); tube(b, [4.6, MAST - 0.2, 0], [0.05, 1.16, 0], 0.025, '#9aa0a8');
  if (!lite) for (const s of [-1, 1]) {
    const pts = ST.slice(0, 6).map((S) => [S[0] + 0.05, S[2] + 0.6, s * (S[1] - 0.05)]);
    for (let k = 0; k + 1 < pts.length; k++) tube(b, pts[k], pts[k + 1], 0.025, '#c8ccd0');
    for (const p of pts) tube(b, [p[0], p[1] - 0.6, p[2]], p, 0.03, '#c8ccd0');
  }
  if (!lite) { tube(b, [6.8, 2.0, -0.7], [7.9, 2.15, 0], 0.03, '#c8ccd0'); tube(b, [6.8, 2.0, 0.7], [7.9, 2.15, 0], 0.03, '#c8ccd0'); }
  const K = {body:b.mesh(), parts};
  cache.set(key, K);
  return K;
}
/** Hauteur dont il faut lever la coque échouée gîtée de bank : la coque ne s'enfonce pas sous le sol, la quille et le safran
 *  s'y enfoncent d'au plus SINK m (ensablés). */
export const SINK = 0.55;
export function liftFor(bank) {
  const K = sailboatModel(false), p = {x:0, y:0, z:0, yaw:0, bank};
  let hull = 0, all = 0;
  for (const v of K.body.verts) { const y = placeVert(v, p, PIVOT)[1]; if (y < all) all = y; if (v[1] >= 0 && y < hull) hull = y; }
  return Math.max(-hull, -all - SINK);
}
/** Pose : position du fond de coque (x, y, z), cap yaw, gîte heel (> 0 : mât vers z > 0, le large quand yaw = 0 :
 *  la coque, l'antifouling et la quille se voient de la digue). */
export const sailboatPose = (pos, yaw, heel) => ({x:pos[0], y:pos[1], z:pos[2], yaw, pitch:0, bank:heel});
/** Maillages : échoué (quille et safran, levé pour reposer sur le sable) ou à flot (bouchain au ras de l'eau) ; lite : au loin. */
export function sailboatMeshes(p, afloat, lite = false) {
  const q = afloat ? {...p, y:p.y - SAILBOAT.chine} : p;
  return [placeMesh(sailboatModel(afloat, lite).body, q, PIVOT)];
}
export const sailboatWorld = (p, pt) => placePoint(p, PIVOT, pt);
/** Nom peint à l'avant du flanc tourné vers la caméra. */
export function sailboatDecals(p, project, camF, camPos, name = 'ALIZÉ') {
  const W = sideFacing(p, camPos) === 'W', s = W ? 1 : -1, world = (pt) => sailboatWorld(p, pt);
  const O = [5.6, 1.0, s * 1.2], U = readableU(world, O, [1, 0, 0], project);
  const d = decal(world, O, U, [0, -1, 0], [[-70, -14], [70, -14], [-70, 14], [70, 14]], project, camF, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = BLUE; g.font = `italic 800 22px ${SANS}`; g.fillText(name, 0, 0, 130);
  });
  d.text = name;
  return [d];
}
