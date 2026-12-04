// Côte vue de loin : falaises des Vaches Noires à l'ouest (à la place de la masse simple de src/engine/monde3d.js) et,
// à l'est, la côte jusqu'à Deauville et Trouville en silhouettes simples (mont Canisy, villas, casino, port).
// Vaches Noires : falaises d'argile et de marne sombres, découpées en ravines, strates grises et ocre, éboulis au pied,
// sommet vert ; gros blocs noirs sur la plage (les « vaches noires »). Version détaillée (colonnes de 6 m, blocs) et
// version simple (colonnes de 30 m) pour le vol du drone au loin (niveau de détail de decor.js : lodC, lodRole).
// Pur : T (moteur poly3d) est passé en paramètre.

const hash = (n) => { const s = Math.sin(n * 91.7 + 47.1) * 43758.5453; return s - Math.floor(s); };
const smooth = (u) => u * u * (3 - 2 * u);

/** Falaises : bout est (pied de la digue), fin des segments détaillés, bout ouest (Houlgate). */
export const CLIFF = {x0:-1060, xDetail:-2500, x1:-7000, seg:60, farSeg:300};
/** Flanc est de la falaise (en x0) fermé du pied jusqu'à z = CAP_Z ; au-delà, la colline de la ville (town.js) épouse le
 *  haut de la falaise. */
export const CAP_Z = -44;
/** Distance (m) au-delà de laquelle le vol du drone prend la version simple d'un segment de falaise. */
export const CLIFF_LOD = 350;

/** Hauteur du sommet des falaises en x (60 à 105 m, ondulée). */
export const cliffHeight = (x) => 80 + 14 * Math.sin(x / 410) + 9 * Math.sin(x / 137 + 1) + 4 * Math.sin(x / 53 + 2);
/** Hauteur réelle : les falaises s'abaissent sur 340 m vers la digue (pente verte au bout de Villers). */
export const cliffTop = (x) => cliffHeight(x) * (0.15 + 0.85 * smooth(Math.max(0, Math.min(1, (CLIFF.x0 - x) / 340))));
/** Ravine en x : 0 (éperon) à 1 (fond de ravine), une tous les 35 à 45 m environ. */
export const ravine = (x) => Math.pow(Math.max(0, Math.sin(x / 6.4 + 1.3 * Math.sin(x / 53))), 3);

// profil de la falaise du pied des éboulis au plateau : [z, part de la hauteur] ; ravines : recul (m) et creux par rang
const PROF = [[50, 0], [40, 0.12], [33, 0.38], [24, 0.52], [12, 0.78], [0, 0.96], [-30, 1], [-300, 1.08]];
const RECESS = [0, 5, 11, 14, 12, 7, 0, 0], DIP = [0, 0, 0.03, 0.05, 0.08, 0.1, 0.04, 0];
// couleurs par bande, deux teintes alternées : éboulis gris-brun, argile sombre, marne ocre, strates grises, sables
// ocre du sommet, lisière verte, plateau
const BANDS = [['#5e574d', '#676053'], ['#3b3733', '#34312d'], ['#7d6b4c', '#88744f'], ['#5d5850', '#54504a'], ['#9a7f4e', '#8d7447'],
  ['#4f7a3a', '#5b8a43'], ['#557f40', '#4f7a3a']];
const SPOT = '#2c2a27'; // blocs sombres dans les éboulis

/** Sommet du profil de rang j en x (détaillé : petit désordre de blocs). */
export function cliffPoint(x, j, detail) {
  const h = cliffTop(x), r = ravine(x), [z, k] = PROF[j], y = j === 0 ? -2.5 : -2.5 + (k - DIP[j] * r) * (h + 2.5);
  const jit = detail && j > 0 && j < 5 ? (hash(Math.round(x * 10) + j * 977) - 0.5) * 2.4 : 0;
  return [x, y, z - RECESS[j] * r + jit];
}

/** Segment de falaise de xa à xb (xa < xb), colonnes de step mètres ; blocs noirs sur la plage si rocks ; face d'extrémité
 *  côté est si endCap. */
export function cliffSegment(T, xa, xb, step, rocks = false, endCap = false) {
  const n = Math.max(1, Math.round((xb - xa) / step)), detail = step < 20, verts = [], faces = [], rows = PROF.length;
  for (let i = 0; i <= n; i++) { const x = xa + (xb - xa) * i / n; for (let j = 0; j < rows; j++) verts.push(cliffPoint(x, j, detail)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < rows - 1; j++) {
    const a = i * rows + j, b = (i + 1) * rows + j, xm = xa + (xb - xa) * (i + 0.5) / n, hsh = hash(Math.round(xm) * 13 + j * 7);
    const c = j === 0 && detail && hsh < 0.18 ? SPOT : BANDS[j][(i + (hsh < 0.5 ? 1 : 0)) % 2];
    faces.push({i:[a, b, b + 1, a + 1], c});
  }
  if (endCap) { // flanc est, fermé du pied jusqu'à CAP_Z (la colline de la ville prend le relais)
    const k = n * rows, cut = []; let j = 0;
    for (; j < rows && verts[k + j][2] >= CAP_Z; j++) cut.push(k + j);
    if (j < rows) { const p = verts[k + j - 1], q = verts[k + j], t = (CAP_Z - p[2]) / (q[2] - p[2]); verts.push([xb, p[1] + (q[1] - p[1]) * t, CAP_Z]); cut.push(verts.length - 1); }
    verts.push([xb, -2.5, CAP_Z]); cut.push(verts.length - 1);
    faces.push({i:cut, c:'#5a7f47'});
  }

  for (const f of faces) f.grow = true; // vol du drone : faces agrandies d'un pixel, sans joint clair (fly-render.js)
  const parts = [{verts, faces}];
  if (rocks) for (let k = 0, cnt = Math.round((xb - xa) / 7); k < cnt; k++) { // « vaches noires » : blocs sombres couverts d'algues
    const u = hash(Math.round(xa) * 31 + k * 3), v = hash(Math.round(xa) * 17 + k * 5 + 1), s = 1 + hash(k * 11 + Math.round(xa)) * 3.2;
    const x = xa + u * (xb - xa), z = 48 + v * 16 + s * 0.3, m = T.box([x - s / 2, -2.5 - s * 0.15, z - s / 2], [x + s / 2, -2.5 + s * 0.62, z + s / 2], k % 3 ? '#211f1c' : '#2b3328');
    m.verts = m.verts.map((p, q) => (q < 8 ? [p[0] + (hash(q * 7 + k) - 0.5) * s * 0.35, p[1] + (q % 4 > 1 ? (hash(q + k) - 0.5) * s * 0.3 : 0), p[2] + (hash(q * 3 + k + 9) - 0.5) * s * 0.35] : p));
    parts.push(m);
  }
  return parts.length > 1 ? T.merge(...parts) : parts[0];
}

/** Maillage des falaises d'origine (monde3d.js) : profilé, lisière verte ou bloc au pied, à l'ouest de x = -1000. */
export function isOldCliff(m) {
  const c = m.faces[0]?.c;
  if (!c || !m.faces.every((f) => f.c === c) || !['#3f3b37', '#47423c', '#4f7a3a', '#2f2c29'].includes(c)) return false;
  return m.verts.every((v) => v[0] <= CLIFF.x0 + 1e-6);
}

const bounds = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } return {lo, hi}; };

/** Remplace dans M les falaises d'origine par les Vaches Noires (détaillées près de la digue, avec leur version simple
 *  en lod pour le vol du drone ; simples au-delà de CLIFF.xDetail). Sans effet si c'est déjà fait. Renvoie les segments. */
export function replaceCliffs(M, T) {
  if (M.some((m) => m.cliff)) return M.filter((m) => m.cliff);
  let j = 0; for (const m of M) if (!isOldCliff(m)) M[j++] = m; M.length = j;
  const made = [];
  for (let xb = CLIFF.x0; xb > CLIFF.xDetail + 1e-6; xb -= CLIFF.seg) {
    const xa = xb - CLIFF.seg, d = cliffSegment(T, xa, xb, 6, true, xb === CLIFF.x0), s = cliffSegment(T, xa, xb, 30, false, xb === CLIFF.x0);
    const {lo, hi} = bounds(d), lodC = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    Object.assign(d, {cliff:'detail', lod:[s], lodC, lodRole:'detail', lodSimple:true, lodNear:CLIFF_LOD, lodFar:Infinity});
    Object.assign(s, {cliff:'simple', lodC, lodRole:'simple', lodNear:CLIFF_LOD, lodFar:Infinity});
    made.push(d);
  }
  for (let xb = CLIFF.xDetail; xb > CLIFF.x1 + 1e-6; xb -= CLIFF.farSeg) { const m = cliffSegment(T, xb - CLIFF.farSeg, xb, 50); m.cliff = 'far'; made.push(m); }
  M.push(...made);
  return made;
}

// ---------- côte est : jusqu'à Deauville et Trouville ----------

/** Repères de la côte est (x en m ; distances raccourcies pour rester dans la portée du brouillard). */
export const EAST_COAST = {x0:200, canisy:[900, 1550], deauville:[1700, 2250], port:2290, trouville:[2340, 2800], x1:3000};

const quad = (a, b, c, d, col) => ({verts:[a, b, c, d], faces:[{i:[0, 1, 2, 3], c:col}]});
function grid(xs, zs, y, col) {
  const verts = [], faces = [];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const k = verts.length, yy = typeof y === 'function' ? y : () => y;
    verts.push([xs[i], yy(xs[i], zs[j]), zs[j]], [xs[i + 1], yy(xs[i + 1], zs[j]), zs[j]], [xs[i + 1], yy(xs[i + 1], zs[j + 1]), zs[j + 1]], [xs[i], yy(xs[i], zs[j + 1]), zs[j + 1]]);
    faces.push({i:[k, k + 1, k + 2, k + 3], c:col(i, j)});
  }
  return {verts, faces};
}
const steps = (a, b, s) => { const r = []; for (let v = a; v < b - 1e-9; v += s) r.push(v); r.push(b); return r; };
const alt = (a, b) => (i, j) => ((i + j) % 2 ? a : b);

/** Mont Canisy : hauteur du relief en (x, z) (0 hors du mont). */
export function canisyY(x, z) {
  const [a, b] = EAST_COAST.canisy; if (x <= a || x >= b) return 0;
  const u = Math.sin(Math.PI * (x - a) / (b - a)), w = z >= -20 ? 0 : z <= -260 ? 0 : Math.sin(Math.PI * (-20 - z) / 240);
  return 95 * Math.pow(u, 1.3) * Math.pow(w, 0.8);
}

/** Côte au-delà du décor : plage et mer au pied des falaises, à l'ouest ; à l'est, plage, mer, prairie, relief, villes en
 *  silhouettes. Maillages groupés par zone (peu d'objets). */
export function farCoast(T) {
  const E = EAST_COAST, out = [];
  out.push(grid(steps(CLIFF.x1, -1600, 300), [10.55, 40, 62], -2.5, alt('#dcc79c', '#d8c398')));
  out.push(grid(steps(CLIFF.x1, -1600, 300), [62, 71.5], -2.5, () => '#b9a57c'), grid(steps(CLIFF.x1, -1600, 300), [71.5, 73], -2.52, () => '#f4f8fa'));
  out.push(grid(steps(CLIFF.x1, -1600, 300), [73, 145, 250, 430], -2.55, alt('#3a80b8', '#3c84bc')));
  out.push(grid(steps(CLIFF.x1, -3000, 400), [430, 1200, 4000], -2.55, alt('#3a80b8', '#3c84bc')));
  // plage, sable mouillé, écume et mer au-delà du décor (mêmes couleurs que monde3d.js : mer repeinte chaque jour)
  out.push(grid(steps(300, E.x1, 150), [10.55, 36, 62], -2.5, alt('#dcc79c', '#d8c398')));
  out.push(grid(steps(300, E.x1, 300), [62, 71.5], -2.5, () => '#b9a57c'), grid(steps(300, E.x1, 300), [71.5, 73], -2.52, () => '#f4f8fa'));
  out.push(grid(steps(600, 5000, 200), [73, 145, 250, 430], -2.55, alt('#3a80b8', '#3c84bc')));
  out.push(grid(steps(3000, 5000, 200), [430, 1200, 4000], -2.55, alt('#3a80b8', '#3c84bc')));
  // terrain (sol du vol, seam : dessiné avant les maisons) : front de dune, prairie, mont Canisy en grandes facettes,
  // coteau de Trouville, estuaire de la Touques entre Deauville et Trouville
  const land = [], slope = (x, z) => (z >= 0 ? 0 : Math.min(60, -z * 0.28)) * Math.min(1, (x - E.trouville[0]) / 60);
  for (const [a, b] of [[200, E.port - 20], [E.port + 20, E.x1]]) {
    const xs = steps(a, b, 100), dune = {verts:[], faces:[]};
    for (let i = 0; i < xs.length - 1; i++) { const k = dune.verts.length; dune.verts.push([xs[i], -2.5, 10.55], [xs[i + 1], -2.5, 10.55], [xs[i + 1], 0, 10.55], [xs[i], 0, 10.55]); dune.faces.push({i:[k, k + 1, k + 2, k + 3], c:'#c2b38f'}); }
    land.push(dune, grid(xs, [b > E.port ? 0 : -20, 10.55], 0, alt('#8aa05e', '#86995a')));
  }
  for (const [a, b] of [[200, E.canisy[0]], [E.canisy[1], E.port - 20]]) land.push(grid(steps(a, b, 100), [-300, -20], 0, alt('#8aa05e', '#86995a')));
  land.push(grid(steps(E.canisy[0], E.canisy[1], 50), [-20, -60, -100, -140, -180, -220, -260, -300], canisyY, (i, j) => (j > 1 && j < 5 ? (i % 2 ? '#46663a' : '#4a6c3d') : '#5a7f47')));
  land.push(grid(steps(E.trouville[0], E.x1, 60), [0, -60, -120, -200, -300], (x, z) => slope(Math.min(x, E.trouville[1]), z), (i, j) => (j > 1 ? (i % 2 ? '#4a6c3d' : '#46663a') : '#7f9a5a')));
  land.push(quad([E.port - 20, -2.55, 73], [E.port + 20, -2.55, 73], [E.port + 20, -2.55, -300], [E.port - 20, -2.55, -300], '#3b7fb4'));
  for (const m of land) for (const f of m.faces) f.seam = true;
  out.push(...land);
  const town = [], r = (k) => hash(k * 7.3 + 11);
  const house = (x, z, w, d, h, y0, k) => {
    const wall = ['#efe9dc', '#e8dcc0', '#b8643f', '#f2ece0', '#d9cbb0'][Math.floor(r(k) * 5)];
    town.push(T.box([x, y0, z - d], [x + w, y0 + h, z], wall));
    town.push(T.prism([[x - 0.5, y0 + h], [x + w / 2, y0 + h + w * 0.35], [x + w + 0.5, y0 + h]], z - d - 0.5, z + 0.5, r(k + 1) < 0.7 ? '#3e4450' : '#9a4a34'));
  };
  // villas de Bénerville au pied du mont, puis Deauville : deux rangs face à la mer, grands hôtels, casino
  for (let k = 0, x = E.canisy[1] + 20; x < E.deauville[0] - 15; k++, x += 24 + r(k) * 14) house(x, -4 - r(k + 3) * 20, 10 + r(k + 2) * 6, 10, 6 + r(k + 4) * 4, 0, k);
  for (let k = 0, x = E.deauville[0]; x < E.deauville[1]; k++, x += 18 + r(k + 40) * 10) {
    house(x, -2, 14 + r(k + 41) * 12, 14, 12 + r(k + 42) * 12, 0, k + 40);
    house(x + 6, -34, 16 + r(k + 43) * 10, 16, 16 + r(k + 44) * 12, 0, k + 60);
  }
  town.push(T.box([E.deauville[0] + 230, 0, -14], [E.deauville[0] + 310, 18, 6], '#f4f1ea'), T.box([E.deauville[0] + 258, 18, -8], [E.deauville[0] + 282, 26, 0], '#f4f1ea')); // casino
  for (const x of [E.deauville[0] + 90, E.deauville[0] + 380]) town.push(T.box([x, 0, -40], [x + 60, 30, -22], '#efe6d2')); // grands hôtels
  town.push(T.box([E.port - 24, -2.5, 10], [E.port - 20, 0.5, 190], '#a9a294'), T.box([E.port - 25, 0.5, 186], [E.port - 19, 9, 192], '#f4f4f4'), T.box([E.port - 25, 9, 186], [E.port - 19, 11, 192], '#c0392b'));
  for (let k = 0; k < 14; k++) { const x = E.port - 14 + (k % 7) * 4, z = -30 - Math.floor(k / 7) * 40; town.push(T.box([x, -2.5, z], [x + 0.25, 8 + r(k + 90) * 3, z + 0.25], '#f2f2f2')); } // mâts du port
  // Trouville : maisons étagées sur le coteau
  for (let k = 0, x = E.trouville[0] + 10; x < E.trouville[1] - 15; k++, x += 20 + r(k + 120) * 12)
    for (const z of [-4, -40, -80]) if (r(k * 3 + z) < 0.8) house(x + r(k + z) * 6, z, 10 + r(k + 121) * 6, 10, 7 + r(k + 122) * 5, slope(x, z - 5), k * 5 - z);
  // une poignée de maillages groupés par zone
  for (let i = 0; i < town.length; i += 40) out.push(T.merge(...town.slice(i, i + 40)));
  return out;
}
