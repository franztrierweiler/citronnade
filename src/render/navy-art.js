// Aéronavale (navy.js) : Rafale Marine, porte-avions Charles de Gaulle (R91) et hélicoptère NH90 « Caïman » en volumes 3D,
// repris de cdc/maquettes/aeronavale.js, nh90.js et jet3d.js (d'après des photos libres), avec des versions de loin.
// Insignes de l'État permis (CDC § 2) : cocardes, cocarde de l'aéronavale, pavillons, numéro de coque 91, logo de la Marine nationale.
// Repère : mètres ; x vers l'avant, y vers le haut, z vers la droite. T = moteur 3D (CAM.P3), passé en paramètre : testable sous Node.

// ---------- volumes de base (jet3d.js) ----------
export function shadeHex(hex, k) {
  const v = parseInt(hex.slice(1), 16), f = (x) => Math.max(0, Math.min(255, Math.round(x * k)));
  return '#' + [f(v >> 16), f((v >> 8) & 255), f(v & 255)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
/** Fuseau par sections [x, demi-largeur, demi-hauteur, centre y] ; topOnly : demi-fuseau du dessus (verrières).
 *  Fuseau fermé : chaque tronçon a son point intérieur (ci), le moteur n'y dessine que les faces tournées vers la caméra. */
export function ringMesh(stations, sides, colorAt, topOnly) {
  const verts = [], faces = [], n = sides, S = stations.length;
  stations.forEach(([x, hw, hh, yc]) => { for (let k = 0; k < n; k++) { const a = topOnly ? Math.PI * k / (n - 1) : 2 * Math.PI * k / n; verts.push([x, yc + hh * Math.sin(a), hw * Math.cos(a)]); } });
  if (!topOnly) for (let i = 0; i < S - 1; i++) verts.push([(stations[i][0] + stations[i + 1][0]) / 2, (stations[i][3] + stations[i + 1][3]) / 2, 0]);
  for (let i = 0; i < S - 1; i++) for (let k = 0; k < (topOnly ? n - 1 : n); k++) {
    const k2 = (k + 1) % n, f = {i:[i * n + k, i * n + k2, (i + 1) * n + k2, (i + 1) * n + k], c:colorAt(i, k)};
    if (!topOnly) f.ci = S * n + i;
    faces.push(f);
  }
  return {verts, faces};
}
// prisme fermé : point intérieur (moyenne des sommets) pour l'élimination des faces cachées
const closed = (m) => { const n = m.verts.length, c = [0, 0, 0]; for (const v of m.verts) for (let k = 0; k < 3; k++) c[k] += v[k] / n; m.verts.push(c); for (const f of m.faces) f.ci = n; return m; };
/** Plan mince (aile) : contour 3D pts, épaisseur th vers le bas. */
export function slab(pts, th, c) {
  const n = pts.length, verts = pts.map((p) => p.slice()).concat(pts.map(([x, y, z]) => [x, y - th, z]));
  const faces = [{i:pts.map((_, k) => k), c}, {i:pts.map((_, k) => n + k).reverse(), c:shadeHex(c, 0.8)}];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; faces.push({i:[k, k2, n + k2, n + k], c:shadeHex(c, 0.9)}); }
  return closed({verts, faces});
}
/** Plan mince vertical (dérive) : contour (x, y), épaisseur th en z. */
export function finSlab(pts, th, c) {
  const n = pts.length, verts = pts.map(([x, y]) => [x, y, -th / 2]).concat(pts.map(([x, y]) => [x, y, th / 2]));
  const faces = [{i:pts.map((_, k) => k), c}, {i:pts.map((_, k) => n + k).reverse(), c}];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; faces.push({i:[k, k2, n + k2, n + k], c:shadeHex(c, 0.85)}); }
  return closed({verts, faces});
}
export function cyl(x0, x1, y, z, r, c, n) { const m = ringMesh([[x0, r, r, y], [x1, r, r, y]], n || 8, () => c); m.verts.forEach((v) => { v[2] += z; }); return m; }
const shift = (m, dz) => { m.verts.forEach((v) => { v[2] += dz; }); return m; };
const disc = (cx, cy, r, n) => Array.from({length:n}, (_, k) => [cx + Math.cos(k / n * Math.PI * 2) * r, cy + Math.sin(k / n * Math.PI * 2) * r]);

// ---------- Rafale Marine ----------
// Long nez à radôme, verrière bulle dorée, perche de ravitaillement, entrées d'air en demi-lune, plans canard, aile delta,
// dérive haute, deux tuyères, crosse d'appontage, gris marine, cocardes de l'aéronavale (ancre noire sur la cocarde).
export const RF = {g:'#7d858c', g2:'#8e969c', top:'#737b82', radome:'#6a7176', dk:'#22262a', glass:'#6a6340', frame:'#4a5056', metal:'#4a4f54'};
export const COCARDE = ['#2f5fd0', '#ffffff', '#d8312f'];
/** Rafale M détaillé ; ab : post-combustion allumée ; gear : train et crosse sortis (appontage). */
export function rafaleMesh(T, ab, gear) {
  const P = [];
  const ST = [[8.1, 0.03, 0.03, 0.1], [7.5, 0.16, 0.17, 0.1], [6.6, 0.33, 0.34, 0.12], [5.6, 0.48, 0.47, 0.15], [4.6, 0.58, 0.56, 0.18], [3.6, 0.66, 0.6, 0.2],
    [2.6, 0.95, 0.58, 0.12], [1.2, 1.2, 0.58, 0.06], [-0.6, 1.28, 0.56, 0.04], [-2.6, 1.25, 0.54, 0.04], [-4.6, 1.12, 0.5, 0.04], [-6.3, 0.95, 0.46, 0.04], [-7.2, 0.82, 0.42, 0.04]];
  P.push(ringMesh(ST, 12, (i, k) => (i <= 1 ? RF.radome : k >= 7 && k <= 11 ? RF.g2 : k >= 2 && k <= 4 ? RF.top : RF.g)));
  P.push(ringMesh([[5.7, 0.06, 0.05, 0.62], [5.1, 0.36, 0.32, 0.64], [4.0, 0.46, 0.46, 0.7], [2.8, 0.42, 0.42, 0.72], [1.9, 0.22, 0.2, 0.7], [1.6, 0.05, 0.04, 0.68]], 9, () => RF.glass, true));
  P.push(ringMesh([[5.12, 0.37, 0.33, 0.64], [5.02, 0.37, 0.33, 0.64]], 9, () => RF.frame, true));
  P.push(ringMesh([[1.9, 0.32, 0.22, 0.68], [0.0, 0.4, 0.28, 0.62], [-2.5, 0.32, 0.22, 0.58], [-3.4, 0.12, 0.1, 0.56]], 7, () => RF.top, true));
  P.push(cyl(5.4, 7.2, 0.66, 0.42, 0.045, RF.metal, 5)); // perche de ravitaillement fixe
  for (const s of [-1, 1]) {
    const it = ringMesh([[3.0, 0.06, 0.05, -0.18], [2.75, 0.36, 0.42, -0.18], [1.6, 0.42, 0.46, -0.16], [0.0, 0.4, 0.44, -0.12], [-1.6, 0.3, 0.34, -0.08]], 8, () => RF.g);
    P.push(shift(it, s * 0.92)); P.push(cyl(2.76, 2.8, -0.18, s * 0.92, 0.32, RF.dk, 8));
    P.push(slab([[3.15, 0.28, s * 0.95], [1.95, 0.42, s * 2.35], [1.35, 0.42, s * 2.35], [1.55, 0.28, s * 0.95]], 0.07, RF.g)); // plans canard
    P.push(slab([[1.4, 0.0, s * 1.15], [-3.6, -0.08, s * 5.35], [-4.9, -0.08, s * 5.35], [-6.7, -0.02, s * 1.15]], 0.16, RF.g)); // aile delta
    P.push(cyl(-2.2, -5.0, -0.18, s * 5.45, 0.08, '#e8e8e8', 6)); // missile en bout d'aile
    P.push(cyl(-7.15, -7.75, 0.02, s * 0.4, 0.38, RF.metal, 8)); P.push(cyl(-7.74, -7.78, 0.02, s * 0.4, 0.3, ab ? '#ff9a3a' : RF.dk, 8));
    if (ab) P.push(cyl(-7.78, -8.6, 0.02, s * 0.4, 0.22, '#ffd27a', 8)); // flamme de la post-combustion
    // cocarde de l'aéronavale sur l'entrée d'air : cocarde tricolore et ancre noire
    COCARDE.forEach((c, i) => P.push(shift(finSlab(disc(0.9, -0.05, [0.3, 0.2, 0.1][i], 10), 0.01, c), s * (1.33 + i * 0.006))));
    [[[0.88, 0.2], [0.92, 0.2], [0.92, -0.24], [0.88, -0.24]], [[0.8, 0.14], [1.0, 0.14], [1.0, 0.11], [0.8, 0.11]],
      [[0.72, -0.16], [0.78, -0.22], [0.9, -0.27], [0.9, -0.23], [0.79, -0.18], [0.75, -0.13]],
      [[1.08, -0.16], [1.02, -0.22], [0.9, -0.27], [0.9, -0.23], [1.01, -0.18], [1.05, -0.13]]].forEach((poly) => P.push(shift(finSlab(poly, 0.01, '#151515'), s * 1.352)));
  }
  P.push(finSlab([[-2.9, 0.6], [-3.4, 0.95], [-5.75, 3.55], [-6.75, 3.55], [-7.0, 0.6]], 0.16, RF.g)); // dérive
  P.push(finSlab([[-5.7, 3.55], [-6.9, 3.55], [-6.95, 3.68], [-5.9, 3.68]], 0.2, RF.metal));
  if (gear) {
    P.push(T.box([4.4, -1.55, -0.06], [4.55, -0.5, 0.06], RF.metal)); P.push(cyl(4.6, 4.3, -1.6, 0, 0.22, RF.dk, 8));
    for (const s of [-1, 1]) { P.push(T.box([-1.6, -1.6, s * 1.4 - 0.07], [-1.45, -0.45, s * 1.4 + 0.07], RF.metal)); P.push(cyl(-1.35, -1.75, -1.75, s * 1.48, 0.32, RF.dk, 8)); }
    P.push(slab([[-5.2, -0.45, -0.05], [-7.6, -1.7, -0.05], [-7.6, -1.7, 0.05], [-5.2, -0.45, 0.05]], 0.06, RF.dk)); // crosse baissée
  }
  P.push(cyl(1.4, -1.6, -0.68, 0, 0.3, RF.g2, 8)); // réservoir ventral
  P.push(T.box([-6.6, -0.5, -0.04], [-4.6, -0.42, 0.04], RF.dk)); // crosse rentrée
  const m = T.merge(...P);
  m.verts = m.verts.map(([x, y, z]) => [x * 0.88, y * 1.15, z * (Math.abs(z) < 1.5 ? 1.12 : 1.0)]); // silhouette trapue (maquette)
  return m;
}
/** Rafale de loin (quelques pixels) : fuseau, aile delta, plans canard, dérive ; flamme si ab. */
export function rafaleFar(T, ab) {
  const P = [ringMesh([[7.1, 0.05, 0.05, 0.1], [4.0, 0.6, 0.62, 0.2], [0, 1.25, 0.6, 0.05], [-6.4, 0.9, 0.5, 0.05]], 5, () => RF.g)];
  for (const s of [-1, 1]) {
    P.push(slab([[1.2, 0.0, s * 1.1], [-3.2, -0.08, s * 5.4], [-4.3, -0.08, s * 5.4], [-5.9, -0.02, s * 1.1]], 0.16, RF.g));
    P.push(slab([[2.8, 0.3, s * 0.9], [1.7, 0.44, s * 2.35], [1.2, 0.44, s * 2.35], [1.4, 0.3, s * 0.9]], 0.07, RF.g));
  }
  P.push(finSlab([[-2.6, 0.6], [-5.1, 4.1], [-5.9, 4.1], [-6.2, 0.6]], 0.18, RF.g));
  if (ab) P.push(cyl(-6.6, -7.6, 0.05, 0, 0.35, '#ffb050', 5));
  return T.merge(...P);
}

// ---------- porte-avions Charles de Gaulle (R91) ----------
// 261 m, pont d'envol oblique côté bâbord, îlot à tribord, étrave évasée, coque grise, pont gris foncé, marquages blancs et jaunes.
export const CG = {hull:'#8f969b', hull2:'#7a8186', deck:'#484c50', island:'#a3a9ae', line:'#e8e8e8', yel:'#e8c020', dk:'#2b2f33', red:'#5a2a24'};
const DECK = [[133, 16, -7], [133, 16, 8], [60, 16, 21], [-132, 16, 21], [-132, 16, -14], [-40, 16, -33], [25, 16, -31], [80, 16, -15]];
export const DECK_Y = 16.06;          // hauteur du pont d'envol dans le repère du navire
const SEG = {a:[0, 1, 1, 1], b:[1, 0.5, 1, 1], c:[1, 0, 1, 0.5], d:[0, 0, 1, 0], e:[0, 0, 0, 0.5], f:[0, 0.5, 0, 1], g:[0, 0.5, 1, 0.5]};
const DIG = {'9':'abcdfg', '1':'bc'};
const tricolor = (P, pts, z) => COCARDE.forEach((c, i) => { const [[x0, y0], [x1, y1]] = pts, w = (x1 - x0) / 3;
  P.push({verts:[[x0 + i * w, y0, z + i * 0.01], [x0 + (i + 1) * w, y0, z + i * 0.01], [x0 + (i + 1) * w, y1, z + i * 0.01], [x0 + i * w, y1, z + i * 0.01]], faces:[{i:[0, 1, 2, 3], c}]}); });
// coque, pont et îlot : commun à toutes les versions
function cdgBase(T, P, detail) {
  P.push(T.box([-128, -8, -15.5], [105, 10, 15.5], CG.hull)); P.push(T.box([-128, -8, -15.6], [105, -6.5, 15.6], CG.red)); // coque, antifouling
  P.push(slab([[105, 10, -15.5], [132, 10, -2.5], [132, 10, 2.5], [105, 10, 15.5]], 18, CG.hull)); // étrave
  P.push(slab(DECK, 6, CG.hull2)); P.push(slab(DECK.map(([x, , z]) => [x, 16.02, z]), 0.01, CG.deck)); // pont d'envol
  P.push(T.box([0, 16, 13], [38, 25, 21], CG.island)); P.push(T.box([6, 25, 14], [32, 31, 20.5], CG.island)); P.push(T.box([10, 31, 15], [26, 35, 20], CG.island)); // îlot
  P.push(T.box([17, 35, 17], [18.5, 52, 18.5], CG.dk)); // mât
  if (!detail) return;
  for (let k = 0; k < 15; k++) { const t = k / 15, x = -125 + t * 190, z = -9 - t * 14; P.push(T.box([x, 16.03, z - 0.25], [x + 6, 16.05, z + 0.25], CG.line)); } // axe de la piste oblique
  for (const z of [-2, 4]) P.push(T.box([30, 16.03, z - 0.2], [130, 16.05, z + 0.2], CG.yel)); // catapultes avant
  P.push(T.box([-131, 16.03, -14], [-125, 16.05, 21], CG.line));
  P.push(T.box([13, 46, 16], [22, 47, 19.5], CG.dk)); P.push(cyl(16, 20, 40, 17.7, 1.6, '#e8e8e8', 8)); P.push(T.box([28, 35, 16], [30, 42, 19], CG.dk));
  P.push(T.box([4, 28, 12.95], [30, 29.6, 13.05], '#1c2a36')); P.push(T.box([10, 33, 14.95], [24, 34.2, 15.05], '#1c2a36')); // passerelles vitrées
  // numéro de coque 91 en grand sur l'avant du pont
  const h = 18, w = h * 0.55, th = 2.2;
  [...'91'].forEach((ch, i) => { const oz = 9 - i * w * 1.5;
    for (const sn of DIG[ch]) { const [x1, y1, x2, y2] = SEG[sn], az = oz - x1 * w, bz = oz - x2 * w, ax = 100 + y1 * h, bx = 100 + y2 * h;
      P.push(T.box([Math.min(ax, bx) - th / 2, 16.04, Math.min(az, bz) - th / 2], [Math.max(ax, bx) + th / 2, 16.09, Math.max(az, bz) + th / 2], '#f2f2f2')); } });
  // pavillon tricolore en tête de mât et pavillon national à la poupe
  P.push(T.box([18.2, 52, 17.6], [18.6, 56, 18], CG.dk)); tricolor(P, [[18.6, 55.6], [23.6, 54.4]], 17.8);
  P.push(T.box([-129, 10, -0.15], [-128.7, 18, 0.15], CG.dk));
  COCARDE.forEach((c, i) => P.push({verts:[[-129 - i * 1.6, 17.8, 0], [-129 - (i + 1) * 1.6, 17.8, 0], [-129 - (i + 1) * 1.6, 15.8, 0], [-129 - i * 1.6, 15.8, 0]], faces:[{i:[0, 1, 2, 3], c}]}));
}
// numéro de coque 91 peint sur les deux bords de l'étrave (avec ombre noire)
function hullNumber(T, P) {
  const digitsSide = (str, x0, y0, h, z, dirX) => { const w = h * 0.55, th = h * 0.13; [...str].forEach((ch, i) => { const ox = x0 + dirX * i * (w * 1.45);
    for (const sn of DIG[ch]) { const [x1, y1, x2, y2] = SEG[sn], ax = ox + dirX * x1 * w, bx = ox + dirX * x2 * w, ay = y0 + y1 * h, by = y0 + y2 * h;
      const xa = Math.min(ax, bx) - th / 2, xb = Math.max(ax, bx) + th / 2, ya = Math.min(ay, by) - th / 2, yb = Math.max(ay, by) + th / 2;
      P.push(T.box([xa + 0.25 * dirX, ya - 0.25, z - 0.06], [xb + 0.25 * dirX, yb - 0.25, z + 0.06], '#1a1a1a'));
      P.push(T.box([xa, ya, z + (z > 0 ? 0.07 : -0.19)], [xb, yb, z + (z > 0 ? 0.19 : -0.07)], '#f2f2f2')); } }); };
  digitsSide('91', 106, -1, 7, 15.55, -1); digitsSide('91', 92, -1, 7, -15.55, 1);
}
const PARKED = [[-60, 16], [-75, 16], [-90, 16], [-105, 16], [-60, 4], [-80, 4]];
/** Porte-avions de loin : coque, pont, îlot et mât (une cinquantaine de faces). */
export function cdgFar(T) { const P = []; cdgBase(T, P, false); return T.merge(...P); }
/** Porte-avions à moyenne distance (jumelles, vol du drone au loin) : marquages, numéro sur le pont, pavillons, avions parqués simplifiés. */
export function cdgMid(T) {
  const P = []; cdgBase(T, P, true);
  const far = rafaleFar(T, false); for (const [x, z] of PARKED.slice(0, 4)) P.push(T.transform(far, {ry:Math.PI * 0.75, t:[x, 16.6, z]}));
  return T.merge(...P);
}
/** Porte-avions détaillé (maquette) : hublots, ascenseurs, filets, radars, avion de guet E-2 et Rafale parqués. */
export function cdgMesh(T) {
  const P = []; cdgBase(T, P, true); hullNumber(T, P);
  const q = (x, y0, y1, z) => ({verts:[[x, y0, z], [x + 1, y0, z], [x + 1, y1, z], [x, y1, z]], faces:[{i:[0, 1, 2, 3], c:CG.dk}]}); // hublots (faces simples)
  for (let x = -120; x < 100; x += 5) { P.push(q(x, 5, 5.8, 15.58)); P.push(q(x, 5, 5.8, -15.58)); }
  for (const [a, b] of [[-25, -10], [45, 60]]) { P.push(T.box([a, 15.9, 20.9], [b, 16.12, 30], CG.hull2)); P.push(T.box([a, 16.1, 20.95], [b, 16.14, 30], CG.deck)); P.push(T.box([a, 16.14, 29.6], [b, 16.18, 30], CG.yel)); }
  P.push(T.box([-130, 15.2, 21], [130, 15.5, 22.2], '#3a3f44')); // filets de sécurité au bord du pont
  for (let k = 0; k < 6; k++) P.push(T.box([2 + k * 6, 22, 12.95], [5 + k * 6, 23.4, 13.05], CG.dk));
  P.push(T.box([12, 49, 16.6], [24, 49.8, 18.8], '#e8e8e8')); P.push(cyl(26, 28, 44, 17.5, 1.2, '#e8e8e8', 8));
  { const x = -30, z = 10; // avion de guet E-2 parqué (radôme sur pylônes)
    P.push(cyl(x + 8, x - 8, 17.8, z, 0.9, '#a9b0b5', 8)); P.push(slab([[x + 1, 19.2, z - 12], [x + 1, 19.2, z + 12], [x - 1.5, 19.2, z + 12], [x - 1.5, 19.2, z - 12]], 0.2, '#a9b0b5'));
    P.push(T.box([x - 1, 18.6, z - 0.2], [x + 0.5, 20.6, z + 0.2], '#a9b0b5'));
    P.push(shift(ringMesh([[x + 0.6, 0.05, 0.05, 21.2], [x + 0.4, 3.6, 0.35, 21.2], [x - 1.4, 3.6, 0.35, 21.2], [x - 1.6, 0.05, 0.05, 21.2]], 12, () => '#e8e8e8'), z));
    for (const dz of [-3.2, -1.1, 1.1, 3.2]) P.push(shift(finSlab([[x - 6.5, 18], [x - 7.8, 21], [x - 8.6, 21], [x - 8.3, 18]], 0.12, '#a9b0b5'), z + dz));
    P.push(slab([[x - 6.5, 19.5, z - 3.6], [x - 6.5, 19.5, z + 3.6], [x - 8.6, 19.5, z + 3.6], [x - 8.6, 19.5, z - 3.6]], 0.12, '#a9b0b5')); }
  const far = rafaleFar(T, false); // Rafale parqués simplifiés : les avions qui appontent sont détaillés
  for (const [x, z] of PARKED) P.push(T.transform(far, {ry:Math.PI * 0.75, t:[x, 16.6, z]}));
  return T.merge(...P);
}
/** Logo de la Marine nationale peint sur l'îlot (sprite tourné vers la caméra) : ancre bleue, bandes tricolores, inscription. */
export function marineLogo(g) {
  g.save(); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-30, -46, 60, 44, 4); g.fill();
  g.strokeStyle = '#1f3a7a'; g.lineWidth = 2.2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-8, -40); g.lineTo(-8, -18); g.moveTo(-15, -34); g.lineTo(-1, -34); g.stroke();
  g.beginPath(); g.arc(-8, -24, 9, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke(); g.beginPath(); g.arc(-8, -42, 2.2, 0, 7); g.stroke();
  [['#1f3a7a', 4], ['#ffffff', 10], ['#d8312f', 16]].forEach(([c, x]) => { g.fillStyle = c; g.fillRect(x, -40, 6, 22); });
  g.strokeStyle = '#999'; g.lineWidth = 0.4; g.strokeRect(4, -40, 18, 22);
  g.fillStyle = '#1f3a7a'; g.font = 'bold 6px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('MARINE', 0, -10); g.fillText('NATIONALE', 0, -4); g.restore();
}
/** Points du logo sur l'îlot (repère du navire), des deux côtés. */
export const LOGO_AT = [[18, 24, 21.4], [18, 24, 12.6]];

// ---------- NH90 Caïman ----------
// Fuselage trapu, nez bombé à tourelle optronique, grandes vitres, porte coulissante, sponsons, capots moteurs, poutre de queue
// qui remonte, dérive et rotor anticouple, camouflage vert et brun, cocardes. Le rotor principal est à part (nh90Rotor).
export const NH = {g1:'#4b5534', g2:'#3b4429', br:'#5a4a32', dk:'#22261c', glass:'#2c3a44', metal:'#5a5f58', black:'#141614'};
const camo = (i, k) => { const n = (i * 7 + k * 13) % 9; return n < 4 ? NH.g1 : n < 7 ? NH.g2 : NH.br; };
export const NH_HUB = [1.3, 4.2, 0], NH_DOOR = [2.3, 1.0, -1.3], NH_RADIUS = 8.15;
export function nh90Body(T) {
  const P = [];
  const ST = [[8.1, 0.2, 0.25, 1.25], [7.7, 0.72, 0.72, 1.35], [7.1, 1.0, 0.98, 1.48], [6.1, 1.18, 1.12, 1.6], [4.6, 1.26, 1.22, 1.66], [2.4, 1.27, 1.26, 1.7], [0.4, 1.27, 1.26, 1.72],
    [-1.4, 1.2, 1.2, 1.78], [-3.0, 0.88, 0.84, 2.02], [-5.0, 0.55, 0.55, 2.32], [-7.0, 0.36, 0.4, 2.58], [-8.3, 0.28, 0.32, 2.72]];
  P.push(ringMesh(ST, 12, (i, k) => ((i >= 1 && i <= 2 && (k <= 4 || k >= 11)) || (i === 3 && (k === 1 || k === 5)) ? NH.glass : camo(i, k))));
  P.push(cyl(7.75, 7.2, 0.72, 0, 0.28, NH.dk, 8)); P.push(cyl(7.78, 7.74, 0.72, 0, 0.2, NH.glass, 8)); // tourelle optronique
  for (const s of [-1, 1]) {
    for (const wx of [3.8, 2.4, 1.0, -0.4]) P.push(T.box([wx - 0.32, 2.0, s * 1.24 - 0.04], [wx + 0.32, 2.55, s * 1.24 + 0.04], NH.glass));
    P.push(T.box([1.2, 0.95, s * 1.26 - 0.03], [3.3, 2.75, s * 1.26 + 0.03], NH.dk)); // porte coulissante (ouverte : vide sombre)
    P.push(shift(ringMesh([[3.4, 0.15, 0.2, 0.85], [3.0, 0.42, 0.38, 0.85], [1.0, 0.46, 0.42, 0.85], [-0.6, 0.4, 0.36, 0.88], [-1.0, 0.12, 0.15, 0.9]], 8, (i, k) => camo(i + 3, k)), s * 1.35)); // sponsons
    P.push(cyl(0.6, 0.2, 0.32, s * 1.35, 0.32, NH.black, 8));
    P.push(cyl(-0.9, -2.0, 3.25, s * 0.55, 0.22, NH.dk, 8)); // tuyères
    COCARDE.forEach((c, i) => P.push(shift(finSlab(disc(-4.6, 2.32, [0.32, 0.21, 0.1][i], 10), 0.01, c), s * (0.59 + i * 0.006)))); // cocardes
  }
  P.push(T.box([6.4, 0.18, -0.08], [6.6, 0.62, 0.08], NH.metal)); P.push(cyl(6.6, 6.3, 0.2, 0, 0.2, NH.black, 8)); // train avant
  P.push(ringMesh([[3.4, 0.35, 0.2, 2.95], [2.8, 0.85, 0.5, 3.0], [0.4, 0.9, 0.55, 3.05], [-1.4, 0.75, 0.45, 3.05], [-2.2, 0.25, 0.2, 2.95]], 10, (i, k) => camo(i + 5, k))); // capots
  P.push(T.box([1.0, 3.3, -0.25], [1.6, 3.9, 0.25], NH.metal)); P.push(cyl(1.0, 1.6, 3.95, 0, 0.42, NH.dk, 8)); P.push(T.box([1.15, 3.95, -0.12], [1.45, 4.25, 0.12], NH.metal));
  P.push(finSlab([[-7.2, 2.6], [-8.4, 4.7], [-9.1, 4.7], [-8.6, 2.6]], 0.18, NH.g2)); // dérive
  P.push(slab([[-8.0, 3.3, 0.15], [-8.6, 3.3, 1.9], [-9.1, 3.3, 1.9], [-8.9, 3.3, 0.15]], 0.08, NH.g1)); // stabilisateur
  return T.merge(...P);
}
/** Pales : rotor principal à 4 pales (angle a) et rotor anticouple. */
export function nh90Rotor(T, a) {
  const P = [];
  for (let b = 0; b < 4; b++) {
    const an = a + b * Math.PI / 2, ca = Math.cos(an), sa = Math.sin(an), px = -sa * 0.3, pz = ca * 0.3, [cx, cy, cz] = NH_HUB;
    P.push(slab([[cx + ca * 0.3 + px, cy, cz + sa * 0.3 + pz], [cx + ca * NH_RADIUS + px, cy, cz + sa * NH_RADIUS + pz], [cx + ca * NH_RADIUS - px, cy, cz + sa * NH_RADIUS - pz], [cx + ca * 0.3 - px, cy, cz + sa * 0.3 - pz]], 0.06, NH.black));
    const t = a * 2.3 + b * Math.PI / 2, ct = Math.cos(t), st = Math.sin(t), x0 = -8.65, y0 = 3.85;
    P.push(shift(finSlab([[x0 + ct * 0.15 - st * 0.1, y0 + st * 0.15 + ct * 0.1], [x0 + ct * 1.6 - st * 0.1, y0 + st * 1.6 + ct * 0.1], [x0 + ct * 1.6 + st * 0.1, y0 + st * 1.6 - ct * 0.1], [x0 + ct * 0.15 + st * 0.1, y0 + st * 0.15 - ct * 0.1]], 0.04, NH.black), -0.27));
  }
  return T.merge(...P);
}

// ---------- couleurs « cuites » pour les objets lointains ----------
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/**
 * Version d'un maillage aux couleurs déjà éclairées et voilées par la brume (faces émissives e : le moteur ne les éclaire plus,
 * ne les voile plus et ne les écarte pas au-delà de son brouillard, qui s'arrête à 1,2 km). eye : point de vue pour orienter
 * les normales ; o = {light, ambient, fog, haze (part de brume, 0 à 1)}.
 */
export function bake(m, eye, o) {
  const L = o.light, ll = Math.hypot(...L) || 1, l = [L[0] / ll, L[1] / ll, L[2] / ll], amb = o.ambient ?? 0.5, F = rgb(o.fog), q = o.haze;
  const faces = m.faces.map((f) => {
    const a = m.verts[f.i[0]], b = m.verts[f.i[1]], c = m.verts[f.i[2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    if (nx * (eye[0] - a[0]) + ny * (eye[1] - a[1]) + nz * (eye[2] - a[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const k = Math.min(1.25, amb + Math.max(0, nx * l[0] + ny * l[1] + nz * l[2]) * (1 - amb)), B = rgb(f.c);
    // nouvelle face (pas de copie : le moteur garde en cache la couleur d'origine sur la face, _rgb)
    return {i:f.i, ci:f.ci, c:hex(B[0] * k * (1 - q) + F[0] * q, B[1] * k * (1 - q) + F[1] * q, B[2] * k * (1 - q) + F[2] * q), e:true};
  });
  return {verts:m.verts, faces};
}
