// Avion de transport militaire quadrimoteur à hélices, gris (type A400M, sans marque), pour le 14 juillet (bastille.js) :
// fuselage épais à queue relevée, aile haute légèrement en flèche, quatre turbopropulseurs et leurs hélices à huit pales
// (qui tournent : maillage par pas d'angle), empennage en T, cocardes. Repère : x vers l'avant, y vers le haut ;
// longueur ~45 m, envergure ~42 m. Maillages construits avec le moteur T passé en paramètre (pur, testable sous Node).
import { ringMesh, slab, finSlab, cyl, shadeHex, COCARDE } from './navy-art.js';

const G = {body:'#8b9299', top:'#959ca3', belly:'#7a8188', wing:'#868d94', dark:'#2a2d31', glass:'#2c3a46', nac:'#80878e', spin:'#5d6369'};
export const A400 = {len:45, span:42, props:[[-14.5, 2.15], [-7.4, 2.25], [7.4, 2.25], [14.5, 2.15]], propX:5.1, propR:2.6, blades:8};
export const PROP_STEPS = 6; // pas d'angle des hélices (période d'une pale : 45°)

let body = null, far = null;
const props = new Map();
/** Cellule détaillée sans les hélices. */
export function a400Body(T) {
  if (body) return body;
  const P = [];
  const ST = [[22.6, 0.25, 0.25, 0.6], [21.8, 1.3, 1.45, 0.4], [20.4, 2.15, 2.3, 0.2], [18.2, 2.65, 2.8, 0], [12, 2.8, 2.9, 0], [-4, 2.8, 2.9, 0],
    [-9, 2.55, 2.6, 0.5], [-14, 1.9, 1.9, 1.5], [-19, 1.1, 1.1, 2.7], [-22.6, 0.35, 0.45, 3.5]];
  P.push(ringMesh(ST, 14, (i, k) => {
    if (i === 1 && k >= 3 && k <= 10) return G.glass; // vitres du poste de pilotage
    if (i === 0) return G.dark;
    return k >= 2 && k <= 11 ? (k >= 4 && k <= 9 ? G.top : G.body) : G.belly;
  }));
  P.push(cyl(-5, 7, -2.75, 0, 0.9, G.belly, 10)); // carénages du train
  [-1, 1].forEach((s) => {
    P.push(slab([[3.2, 3.05, 0.4 * s], [0.1, 2.75, 21 * s], [-2.2, 2.75, 21 * s], [-4.6, 3.05, 0.4 * s]], 0.42, G.wing)); // aile haute
    P.push(slab([[-20.3, 13.3, 0.2 * s], [-22.2, 13.3, 9.6 * s], [-24.2, 13.3, 9.6 * s], [-24.6, 13.3, 0.2 * s]], 0.22, G.wing)); // empennage en T
    for (const [z, y] of A400.props.filter(([z]) => Math.sign(z) === s)) {
      const nac = ringMesh([[A400.propX - 0.2, 0.55, 0.6, y], [3.6, 0.95, 1.05, y - 0.1], [0.5, 0.95, 1.1, y - 0.1], [-2.6, 0.5, 0.5, y + 0.2]], 10,
        (i, k) => (k < 5 ? G.nac : shadeHex(G.nac, 0.85))); // nacelle du moteur
      nac.verts.forEach((v) => { v[2] += z; }); P.push(nac);
      P.push(cyl(A400.propX - 0.2, A400.propX + 0.7, y, z, 0.42, G.spin, 8)); // cône d'hélice
    }
    // cocarde sur le flanc arrière
    const cz = 2.62 * s, rr = [0.9, 0.6, 0.3];
    rr.forEach((r, i) => { const n = 10, verts = [], fi = []; for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n; verts.push([-6 + Math.cos(a) * r, 0.6 + Math.sin(a) * r, cz + s * (0.06 + i * 0.01)]); fi.push(s > 0 ? k : n - 1 - k); }
      P.push({verts, faces:[{i:fi, c:COCARDE[i]}]}); });
  });
  P.push(finSlab([[-14.5, 3.0], [-20.6, 13.4], [-24.4, 13.4], [-22.9, 3.0]], 0.35, G.wing)); // dérive
  return (body = T.merge(...P));
}
/** Hélices des quatre moteurs, au pas d'angle step (0 à PROP_STEPS − 1). */
export function a400Props(T, step) {
  const key = step % PROP_STEPS;
  if (props.has(key)) return props.get(key);
  const verts = [], faces = [], R = A400.propR, x = A400.propX + 0.4;
  for (const [z, y] of A400.props) for (let b = 0; b < A400.blades; b++) {
    const th = (2 * Math.PI * b) / A400.blades + key * (Math.PI / 4) / PROP_STEPS, c = Math.cos(th), s = Math.sin(th), pc = -s, ps = c, o = verts.length;
    const w0 = 0.12, w1 = 0.2; // pale élargie au milieu, en sabre
    verts.push([x, y + c * 0.4 + pc * w0, z + s * 0.4 + ps * w0], [x - 0.05, y + c * R * 0.6 + pc * w1, z + s * R * 0.6 + ps * w1], [x - 0.1, y + c * R + pc * 0.05, z + s * R + ps * 0.05],
      [x - 0.1, y + c * R - pc * 0.08, z + s * R - ps * 0.08], [x - 0.05, y + c * R * 0.6 - pc * w1, z + s * R * 0.6 - ps * w1], [x, y + c * 0.4 - pc * w0, z + s * 0.4 - ps * w0]);
    faces.push({i:[o, o + 1, o + 2, o + 3, o + 4, o + 5], c:G.dark});
  }
  const m = {verts, faces}; props.set(key, m); return m;
}
/** Modèle de loin : fuselage en losange, aile, dérive (une vingtaine de faces). */
export function a400Far(T) {
  if (far) return far;
  const P = [ringMesh([[22.6, 0.3, 0.3, 0.5], [18, 2.7, 2.8, 0], [-6, 2.8, 2.9, 0], [-22.6, 0.4, 0.5, 3.5]], 4, () => G.body)];
  [-1, 1].forEach((s) => P.push({verts:[[3.2, 3, 0.4 * s], [0.1, 2.75, 21 * s], [-2.2, 2.75, 21 * s], [-4.6, 3, 0.4 * s]], faces:[{i:[0, 1, 2, 3], c:G.wing}]}));
  P.push({verts:[[-14.5, 3, 0], [-20.6, 13.4, 0], [-24.4, 13.4, 0], [-22.9, 3, 0]], faces:[{i:[0, 1, 2, 3], c:G.wing}]});
  P.push({verts:[[-20.3, 13.3, -9.6], [-20.3, 13.3, 9.6], [-24.4, 13.3, 9.6], [-24.4, 13.3, -9.6]], faces:[{i:[0, 1, 2, 3], c:G.wing}]});
  return (far = T.merge(...P));
}
