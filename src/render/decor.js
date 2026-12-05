// Décor détaillé de la digue : bancs, poubelles, lampadaires, mâts, muret et garde-corps, escaliers et cabines de plage.
// detailDecor(M) retire de M les maillages simples du décor (src/engine/monde3d.js, repérés par couleur et position)
// et pose à leur place une version détaillée, un maillage par objet. Le décor de la vue de jeu est rendu une fois par
// changement de lumière : il prend la version détaillée. La vue drone rend tout à chaque image (lodHidden) : version
// détaillée jusqu'à LOD_NEAR mètres de la caméra, version simple (quelques faces) jusqu'à LOD_FAR, maillages d'origine
// au-delà. La version simple et les maillages d'origine sont rangés dans m.lod du maillage détaillé.
// Tri du peintre (une face entière par profondeur moyenne) : les détails d'une surface sont des carreaux coplanaires
// qui se touchent sans se recouvrir ; les rares pièces en saillie sont centrées sur le carreau qu'elles recouvrent.
// Les fonctions lisent T (moteur poly3d) seulement à l'appel.

/** Distances (m) à la caméra du drone : version détaillée en deçà de LOD_NEAR (cabines : LOD_NEAR_CABIN, nombreuses),
 *  simple jusqu'à LOD_FAR, d'origine au-delà. */
export const LOD_NEAR = 15, LOD_NEAR_CABIN = 10, LOD_FAR = 60;

/** Vrai si le maillage ne doit pas être dessiné par une caméra placée en pos, selon son rôle (m.lodRole : 'detail',
 *  'simple' ou 'orig') et la distance au centre de l'objet ; faux pour tout maillage hors de ce système. Un objet sans
 *  version simple garde sa version détaillée jusqu'à LOD_FAR. */
export function lodHidden(m, pos) {
  if (!m.lodC) return false;
  const d = Math.hypot(m.lodC[0] - pos[0], m.lodC[1] - pos[1], m.lodC[2] - pos[2]), far = m.lodFar ?? LOD_FAR; // lodFar : propre à l'objet (falaises)
  if (m.lodRole === 'orig') return d <= far;
  if (m.lodRole === 'simple') return d <= m.lodNear || d > far;
  return d > (m.lodSimple ? m.lodNear : far);
}

// ---------- couleurs ----------

const WOOD = ['#8a5a32', '#94633a', '#7f532e'], IRON = '#2b3a33', IRON2 = '#344740';
const BIN = '#2e5e3e', BIN_LID = '#24492f', BIN_RING = '#5b8768', BAG = '#2f3133', FOOT = '#3a3f3a';
const LOGO = {W:'#f4f4ee', Y:'#f2c230', B:'#1f5ab0'};
const LAMP = '#f2f2f2', LAMP2 = '#ffffff', LAMP_BASE = '#dcdcd8', FRAME = '#3c4448', GLASS = '#ffffff';
const COPING = '#efece4', WALL = '#c9c1b1', WALL_LOW = '#b9b1a1', JOINT = '#bdb5a5', RAIL = '#f6f6f2', RAIL2 = '#ffffff';
const TREAD = '#e6e3da', RISER = '#d4d0c6', NOSE = '#f0ede6', NOSE_UNDER = '#c8c4b9';
const ROPE = '#d6d2c8', BALL = '#d8c890';
// cabines de Villers : toutes blanches (murs, toit, portes), blanc cassé ; détails discrets en gris clair
const CAB_WHITE = ['#f4f2ec', '#e8e5dd'], CAB_DOOR = ['#f4f2ec', '#ece9e2'], CAB_TRIM = '#ffffff';
const ROOF = ['#f8f7f2', '#eceae3'], ROOF_UNDER = '#cfccc4', SOCLE = '#cfcac0', VENT = '#c9c5bc', PLATE = '#dcd9d1', DIGIT = '#9a968e', JOINT_DOOR = '#cfcbc2', HANDLE = '#a8a59e';
/** Couleurs des détails des cabines d'origine (src/engine/monde3d.js, vues de loin en vol) remplacées : tout blanc et gris clair. */
const CAB_ORIG = {'#1f5ab0':PLATE, '#9a978f':VENT, '#8a8a8a':HANDLE};
/** Part de l'ombre des cabines éclaircie par le ciel (f.sky, fly-render.js) : du blanc à l'ombre plutôt que du gris. */
export const CAB_SKY = 0.8;
const skyLit = (m) => { for (const f of m.faces) f.sky = CAB_SKY; };

const hash = (n) => { const s = Math.sin(n * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };

// ---------- construction d'un maillage ----------

// Sommets partagés (une projection par sommet) ; ci : point intérieur qui oriente la face (élimination des faces cachées).
function builder() {
  const verts = [], faces = [], index = new Map();
  let o = null; // clé numérique au millimètre, relative au premier sommet (objet de moins de 30 m)
  const pt = (p) => { o ||= p; const k = ((Math.round((p[0] - o[0]) * 1e3) + 3e4) * 6e4 + Math.round((p[1] - o[1]) * 1e3) + 3e4) * 6e4 + Math.round((p[2] - o[2]) * 1e3) + 3e4;
    let i = index.get(k);
    if (i === undefined) { i = verts.length; verts.push(p); index.set(k, i); } return i; };
  const b = {
    pt,
    face(pts, c, ci) { const f = {i:pts.map(pt), c}; if (ci !== undefined) f.ci = ci; faces.push(f); },
    // maillage du moteur (T.box, T.prism) sans les faces de drop
    add(m, drop) { const map = m.verts.map(pt);
      m.faces.forEach((f, k) => { if (drop && drop.includes(k)) return; const g = {i:f.i.map((j) => map[j]), c:f.c}; if (f.ci !== undefined) g.ci = map[f.ci]; faces.push(g); }); },
    mesh() { return {verts, faces}; },
  };
  return b;
}
// faces de T.box : 0 côté z0, 1 côté z1, 2 côté x0, 3 côté x1, 4 dessus, 5 dessous
const box = (b, a, c, col, drop) => b.add(T.box(a, c, col), drop);
const add3 = (p, u, a, v, c) => [p[0] + u[0] * a + v[0] * c, p[1] + u[1] * a + v[1] * c, p[2] + u[2] * a + v[2] * c];
/** Carreaux coplanaires : rects [a0, b0, a1, b1, couleur] en mètres le long de u et v depuis o. */
function tiles(b, o, u, v, rects, ci) {
  for (const [a0, b0, a1, b1, c] of rects) b.face([add3(o, u, a0, v, b0), add3(o, u, a1, v, b0), add3(o, u, a1, v, b1), add3(o, u, a0, v, b1)], c, ci);
}
/** Image en carreaux (lignes de haut en bas, une lettre par cellule, pal : lettre -> couleur), fusionnés par plages. */
function bitmap(b, o, u, v, cell, rows, pal, ci) {
  const H = rows.length, rects = [];
  rows.forEach((row, r) => { for (let i = 0; i < row.length;) { let j = i; while (j < row.length && row[j] === row[i]) j++;
    rects.push([i * cell, (H - 1 - r) * cell, j * cell, (H - r) * cell, pal[row[i]]]); i = j; } });
  tiles(b, o, u, v, rects, ci);
}
/** Profil (z, y) extrudé de x0 à x1 ; bandes sautées (skip), faces d'extrémité si ends. */
function prismX(b, prof, x0, x1, col, o = {}) {
  const n = prof.length, ci = o.ci ? b.pt(o.ci) : undefined, C = typeof col === 'function' ? col : () => col;
  if (o.ends) { b.face(prof.map(([z, y]) => [x0, y, z]), C(-1), ci); b.face(prof.map(([z, y]) => [x1, y, z]), C(-1), ci); }
  for (let k = 0; k < (o.open ? n - 1 : n); k++) { if (o.skip && o.skip.includes(k)) continue; const [za, ya] = prof[k], [zb, yb] = prof[(k + 1) % n];
    b.face([[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], C(k), ci); }
}
/** Profil 2D centré (u, v) balayé le long du segment p -> q (axes u et v perpendiculaires au segment). */
function sweep(b, p, q, prof, u, v, col, ends) {
  const n = prof.length, cu = prof.reduce((s, [a]) => s + a, 0) / n, cv = prof.reduce((s, [, c]) => s + c, 0) / n;
  const ci = b.pt(add3([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], u, cu, v, cv));
  const A = prof.map(([a, c]) => add3(p, u, a, v, c)), B = prof.map(([a, c]) => add3(q, u, a, v, c));
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; b.face([A[k], A[k2], B[k2], B[k]], col, ci); }
  if (ends) { b.face(A, col, ci); b.face(B, col, ci); }
}
const tubeProf = (r, n) => Array.from({length:n}, (_, k) => [Math.cos((k + 0.5) / n * Math.PI * 2) * r, Math.sin((k + 0.5) / n * Math.PI * 2) * r]);
/** Tube de section polygonale (rayon r, n pans) de p à q. */
function tube(b, p, q, r, n, col, ends) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), t = d.map((x) => x / l);
  const ref = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]; const ul = Math.hypot(...u); u = u.map((x) => x / ul);
  const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
  sweep(b, p, q, tubeProf(r, n), u, v, col, ends);
}
/** Volume de révolution d'axe vertical en (cx, cz) : profil (r, y) parcouru de bas en haut par l'extérieur, n pans,
 *  premier pan centré sur l'angle a0 ; split(j) découpe les pans de la bande j en lamelles [[fraction, couleur], ...]. */
function lathe(b, cx, cz, prof, n, col, a0 = 0, split) {
  const C = typeof col === 'function' ? col : () => col, da = Math.PI * 2 / n, A = (k) => a0 - da / 2 + k * da;
  for (let j = 0; j < prof.length - 1; j++) {
    const [r0, y0] = prof[j], [r1, y1] = prof[j + 1];
    if ((r0 === 0 && r1 === 0) || (r0 === r1 && y0 === y1)) continue;
    const l = Math.hypot(y1 - y0, r1 - r0), nr = (y1 - y0) / l, ny = -(r1 - r0) / l, rm = (r0 + r1) / 2 * Math.cos(da / 2);
    const s = 0.05 + (nr < 0 ? 2 * rm * -nr / Math.max(ny * ny, 1e-4) : 0); // point de l'axe derrière la bande
    const ci = b.pt([cx, (y0 + y1) / 2 - ny * s, cz]), c = C(j), parts = split && split(j);
    const P = (r, y, a) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    for (let k = 0; k < n; k++) {
      const a = A(k), a2 = A(k + 1);
      if (r0 === 0) { b.face([P(0, y0, 0), P(r1, y1, a), P(r1, y1, a2)], c, ci); continue; }
      if (r1 === 0) { b.face([P(r0, y0, a), P(r0, y0, a2), P(0, y1, 0)], c, ci); continue; }
      if (!parts) { b.face([P(r0, y0, a), P(r0, y0, a2), P(r1, y1, a2), P(r1, y1, a)], c, ci); continue; }
      // lamelles le long de l'arête (droites : interpolation entre les coins du pan)
      const lp = (p, q, f) => p.map((x, i) => x + (q[i] - x) * f), c00 = P(r0, y0, a), c01 = P(r0, y0, a2), c10 = P(r1, y1, a), c11 = P(r1, y1, a2);
      let f0 = 0;
      for (const [f1, pc] of parts) { b.face([lp(c00, c01, f0), lp(c00, c01, f1), lp(c10, c11, f1), lp(c10, c11, f0)], pc, ci); f0 = f1; }
    }
  }
}

// ---------- objets ----------

/** Banc face à la mer, de x à x + 2 : lattes séparées, flasques en fonte moulurés, accoudoirs. */
export function benchMesh(x) {
  const b = builder();
  for (const lx of [x + 0.15, x + 1.75]) {
    const xa = lx + 0.015, xb = lx + 0.085;
    // pied avant mouluré (patin, galbe, chapiteau), pied arrière prolongé en montant de dossier, traverse, accoudoir
    prismX(b, [[8.86, 0], [9.0, 0], [9.0, 0.03], [8.965, 0.06], [8.95, 0.17], [8.975, 0.3], [8.975, 0.37], [8.9, 0.37], [8.9, 0.3], [8.92, 0.17], [8.895, 0.06], [8.86, 0.03]], xa, xb, IRON, {ends:true});
    prismX(b, [[8.5, 0], [8.63, 0], [8.63, 0.03], [8.595, 0.06], [8.575, 0.37], [8.555, 0.42], [8.475, 0.95], [8.415, 0.95], [8.49, 0.42], [8.525, 0.06], [8.5, 0.03]], xa, xb, IRON, {ends:true});
    prismX(b, [[8.53, 0.37], [8.99, 0.37], [8.99, 0.42], [8.53, 0.42]], xa, xb, IRON2, {ends:true});
    prismX(b, [[8.905, 0.455], [8.955, 0.455], [8.965, 0.54], [8.95, 0.62], [8.905, 0.62], [8.92, 0.54]], xa, xb, IRON, {ends:true});
    prismX(b, [[8.47, 0.62], [8.98, 0.62], [9.025, 0.64], [9.01, 0.672], [8.97, 0.675], [8.47, 0.67]], lx - 0.005, lx + 0.105, IRON2, {ends:true});
  }
  for (let k = 0; k < 5; k++) { const z = 8.535 + k * 0.09; box(b, [x, 0.42, z], [x + 2, 0.455, z + 0.075], WOOD[k % 3], [5]); }
  // lattes du dossier, inclinées comme les montants (de (8,51 ; 0,45) à (8,43 ; 0,95))
  const dz = -0.16, n = [0.987, 0.158];
  for (let k = 0; k < 3; k++) {
    const yc = 0.56 + k * 0.13, zc = 8.51 + (yc - 0.45) * dz + 0.035, h = 0.045, t = [dz / Math.hypot(dz, 1), 1 / Math.hypot(dz, 1)];
    const p = (s, o) => [zc + t[0] * s + n[0] * o, yc + t[1] * s + n[1] * o];
    prismX(b, [p(-h, 0), p(h, 0), p(h, 0.03), p(-h, 0.03)], x - 0.02, x + 2.02, WOOD[(k + 1) % 3], {ends:true, ci:[x + 1, yc, zc + 0.015]});
  }
  return b.mesh();
}

/** Poubelle verte sur pied, centrée en (cx, cz) : couvercle bombé, cerclages, sac qui dépasse, logo de la ville. */
export function binMesh(cx, cz) {
  const b = builder(), N = 12, a0 = -Math.PI / 2; // un pan tourné vers la promenade (−z)
  box(b, [cx - 0.12, 0, cz - 0.12], [cx + 0.12, 0.03, cz + 0.12], FOOT, [5]);
  box(b, [cx - 0.035, 0.03, cz - 0.035], [cx + 0.035, 0.15, cz + 0.035], FOOT, [4, 5]);
  const prof = [[0, 0.14], [0.2, 0.14], [0.215, 0.16], [0.222, 0.26], [0.232, 0.26], [0.232, 0.3], [0.224, 0.3], [0.236, 0.66], [0.246, 0.66], [0.246, 0.7],
    [0.238, 0.7], [0.242, 0.8], [0.254, 0.8], [0.257, 0.835], [0.27, 0.835], [0.27, 0.865], [0.24, 0.9], [0.17, 0.94], [0.08, 0.955], [0, 0.96]];
  const colors = ['#24492f', BIN, BIN, BIN_RING, BIN_RING, BIN_RING, BIN, BIN_RING, BIN_RING, BIN_RING, BIN, BAG, BAG, BIN_LID, BIN_LID, BIN_LID, BIN_LID, BIN_LID, BIN_LID];
  lathe(b, cx, cz, prof, N, (j) => colors[j], a0);
  box(b, [cx - 0.025, 0.955, cz - 0.025], [cx + 0.025, 0.985, cz + 0.025], BIN_LID, [5]); // bouton du couvercle
  // pli du sac qui pend sur le devant, sous le couvercle
  b.face([[cx - 0.06, 0.835, cz - 0.262], [cx + 0.05, 0.835, cz - 0.262], [cx + 0.03, 0.775, cz - 0.255], [cx - 0.035, 0.765, cz - 0.255]], BAG);
  // plaque au logo de Villers (inventé : soleil sur la mer), centrée sur le pan avant entre les cerclages
  const ap = 0.23 * Math.cos(Math.PI / N), zf = cz - ap - 0.012, ci = b.pt([cx, 0.48, cz]);
  box(b, [cx - 0.07, 0.41, zf], [cx + 0.07, 0.55, cz - ap + 0.005], LOGO.W, [0, 5]);
  bitmap(b, [cx - 0.07, 0.41, zf], [1, 0, 0], [0, 1, 0], 0.14 / 6, ['WWWWWW', 'WWWYYW', 'WWWYYW', 'BWBWBW', 'BBBBBB', 'WWWWWW'], LOGO, ci);
  return b.mesh();
}

/** Lampadaire blanc à deux bras en (x, z) : base moulurée, fût conique, bras courbés, lanternes vitrées.
 *  Renvoie {mesh, glass : vitres des deux lanternes (un maillage chacune), heads : centres des lanternes}. */
export function lampMesh(x, z) {
  const b = builder();
  lathe(b, x, z, [[0, 0], [0.2, 0], [0.2, 0.12], [0.17, 0.15], [0.17, 0.32], [0.14, 0.36], [0.13, 0.58], [0.15, 0.6], [0.15, 0.67], [0.11, 0.71],
    [0.075, 6.9], [0.09, 6.9], [0.09, 6.98], [0.06, 7.02], [0.05, 7.22], [0.07, 7.22], [0.07, 7.27], [0.03, 7.33], [0, 7.37]], 8,
  (j) => j < 6 ? LAMP_BASE : j === 6 || j === 7 || (j >= 10 && j <= 12) || j >= 14 ? LAMP2 : LAMP, Math.PI / 8);
  const glass = [], heads = [];
  for (const s of [-1, 1]) {
    // bras en col de cygne (quart d'ellipse), console courbe en dessous
    let prev = [x + s * 0.05, 6.95, z];
    for (let k = 1; k <= 6; k++) { const a = k / 6 * Math.PI / 2, p = [x + s * (1.0 - 0.95 * Math.cos(a)), 6.95 + 0.5 * Math.sin(a), z]; tube(b, prev, p, 0.035, 4, LAMP); prev = p; }
    tube(b, prev, [x + s * 1.1, 7.45, z], 0.035, 4, LAMP, true);
    prev = [x + s * 0.05, 6.5, z];
    for (let k = 1; k <= 3; k++) { const u = k / 3, p = [x + s * (0.05 + 0.278 * u), 6.5 + 0.8 * Math.sqrt(u), z]; tube(b, prev, p, 0.018, 4, LAMP); prev = p; }
    // lanterne hexagonale suspendue au bout du bras : culot, cadre, vitres, chapeau
    const hx = x + s * 1.05, g = builder();
    box(b, [hx - 0.015, 7.4, z - 0.015], [hx + 0.015, 7.43, z + 0.015], FRAME, [5]);
    const prof = [[0, 6.92], [0.03, 6.98], [0.09, 7.03], [0.105, 7.03], [0.105, 7.06], [0.14, 7.3], [0.165, 7.3], [0.165, 7.33], [0.175, 7.34], [0.07, 7.4], [0, 7.41]];
    lathe(b, hx, z, prof, 6, (j) => j >= 8 ? LAMP2 : FRAME, 0, (j) => j === 4 ? [[0.14, FRAME], [0.86, null], [1, FRAME]] : null);
    lathe(g, hx, z, prof.slice(4, 6), 6, GLASS, 0, () => [[0.14, null], [0.86, GLASS], [1, null]]);
    const gm = g.mesh(); gm.faces = gm.faces.filter((f) => f.c); glass.push(gm);
    heads.push([hx, 7.18, z]);
  }
  const mesh = b.mesh(); mesh.faces = mesh.faces.filter((f) => f.c);
  return {mesh, glass, heads};
}

/** Mât à drapeau en (mx, mz), haut de 8 m : socle mouluré, fût effilé, boule en tête, drisse et taquet. */
export function mastMesh(mx, mz) {
  const b = builder();
  lathe(b, mx, mz, [[0, 0], [0.16, 0], [0.16, 0.08], [0.12, 0.12], [0.12, 0.28], [0.08, 0.32], [0.06, 0.36], [0.045, 0.36], [0.03, 7.98],
    [0.04, 8.02], [0.065, 8.06], [0.07, 8.1], [0.06, 8.14], [0.035, 8.17], [0, 8.18]], 8, (j) => j < 6 ? '#e4e4e0' : j < 8 ? '#f0f0f0' : BALL);
  const dx = mx + 0.055, dz = mz - 0.04;
  box(b, [dx - 0.006, 1.2, dz - 0.006], [dx + 0.006, 7.96, dz + 0.006], ROPE, [4, 5]); // drisse
  box(b, [mx + 0.025, 1.12, dz - 0.015], [mx + 0.07, 1.16, dz + 0.015], '#8a8a8a'); // taquet
  box(b, [mx + 0.02, 7.93, dz - 0.012], [mx + 0.06, 7.99, dz + 0.012], '#8a8a8a'); // poulie
  for (const y of [7.88, 7.12]) box(b, [dx, y - 0.006, dz - 0.004], [mx + 0.085, y + 0.006, mz + 0.004], ROPE); // attaches du drapeau
  return b.mesh();
}

/** Tronçon de muret (x0 à x1) : couronnement blanc arrondi, mur côté plage, poteau mouluré, deux lisses et main courante.
 *  endL / endR : extrémité contre un escalier (faces d'about). */
export function wallMesh(x0, x1, endL, endR) {
  const b = builder();
  // mur côté plage : parement, soubassement taché par la mer, joint de dilatation
  tiles(b, [x0, -2.5, 10.55], [1, 0, 0], [0, 1, 0], [[0, 0, 0.025, 2.5, JOINT], [0.025, 0, x1 - x0, 0.32, WALL_LOW], [0.025, 0.32, x1 - x0, 2.5, WALL]], b.pt([(x0 + x1) / 2, -1.2, 10.3]));
  for (const [x, e] of [[x0, endL], [x1, endR]]) if (e) b.face([[x, 0, 10], [x, 0, 10.55], [x, -2.5, 10.55], [x, -2.5, 10]], WALL);
  const cop = [[10.55, 0], [10.0, 0], [10.0, 0.13], [10.03, 0.2], [10.1, 0.245], [10.2, 0.26], [10.38, 0.26], [10.47, 0.245], [10.53, 0.2], [10.57, 0.13], [10.57, 0.06], [10.55, 0.03]];
  prismX(b, cop, x0, x1, COPING, {skip:[0], ci:[(x0 + x1) / 2, 0.12, 10.3]});
  if (endL || endR) for (const [x, e] of [[x0, endL], [x1, endR]]) if (e) b.face(cop.map(([z, y]) => [x, y, z]), COPING);
  const px = x0 + 0.12, zc = 10.27;
  box(b, [px - 0.08, 0.26, zc - 0.08], [px + 0.08, 0.34, zc + 0.08], RAIL, [5]);
  box(b, [px - 0.05, 0.34, zc - 0.05], [px + 0.05, 0.95, zc + 0.05], RAIL, [4, 5]);
  box(b, [px - 0.07, 0.95, zc - 0.07], [px + 0.07, 0.995, zc + 0.07], RAIL2, [4]);
  const re = endR ? x1 : x1 + 0.07;
  for (const y of [0.5, 0.74]) box(b, [px + 0.05, y, zc - 0.015], [re, y + 0.035, zc + 0.015], RAIL, [2, 3]);
  prismX(b, tubeProf(0.04, 6).map(([u, v]) => [zc + u, 1.035 + v * 0.9]), x0, x1, RAIL2, {ci:[(x0 + x1) / 2, 1.035, zc], ends:endL || endR});
  return b.mesh();
}

/** Escalier vers la plage centré en xs (largeur 2,4 m, 12 marches de 10 à 13,84 m) : marches à nez, joues à couronnement,
 *  rampes à main courante. */
export function stairMesh(xs) {
  const b = builder(), SW = 1.2, prof = [[10, 0]], col = [];
  for (let i = 0; i < 12; i++) {
    const z = 10 + i * 0.32, z2 = z + 0.32, y = -0.2 * (i + 1);
    prof.push([z, y]); col.push(RISER);
    if (i < 11) { prof.push([z2 + 0.025, y], [z2 + 0.025, y - 0.035], [z2, y - 0.035]); col.push(TREAD, NOSE, NOSE_UNDER); }
    else { prof.push([z2, y], [z2, -2.5]); col.push(TREAD, RISER); }
  }
  prismX(b, prof, xs - SW, xs + SW, (k) => col[k], {open:true});
  for (const x of [xs - SW - 0.2, xs + SW]) {
    const cx = x + 0.1, top = (z) => 0.2 + (z - 10) * (-2.54 / 3.84);
    prismX(b, [[10, 0.2], [10, -2.5], [13.84, -2.5], [13.84, -2.34]], x, x + 0.2, WALL, {ends:true, skip:[3], ci:[cx, -1.5, 11.5]});
    // couronnement arrondi le long de la pente
    const s = Math.hypot(3.84, 2.54), v = [0, 3.84 / s, 2.54 / s];
    sweep(b, [cx, 0.2, 10], [cx, -2.34, 13.84], [[-0.13, 0], [0.13, 0], [0.13, 0.03], [0.09, 0.065], [-0.09, 0.065], [-0.13, 0.03]], [1, 0, 0], v, COPING, true);
    // rampe : poteaux, lisse et main courante parallèles à la pente des marches
    const hand = (z) => 1.03 + (z - 10) * -0.625, rx = x + 0.1;
    for (const z of [10.15, 11.35, 12.55, 13.7]) box(b, [rx - 0.025, top(z) + 0.05, z - 0.025], [rx + 0.025, hand(z), z + 0.025], RAIL, [5]);
    tube(b, [rx, hand(10.0), 10.0], [rx, hand(13.84), 13.84], 0.035, 6, RAIL2, true);
    tube(b, [rx, hand(10.1) - 0.42, 10.1], [rx, hand(13.75) - 0.42, 13.75], 0.016, 4, RAIL, true);
  }
  return b.mesh();
}

// chiffres 3 × 5
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
function numberRows(n) {
  const ds = String(n % 1000).split('').map(Number), pad = 'B'.repeat((3 - ds.length) * 2), rows = ['B'.repeat(13)];
  for (let r = 0; r < 5; r++) rows.push(pad + 'B' + ds.map((d) => DIGITS[d].slice(r * 3, r * 3 + 3).replace(/1/g, 'W').replace(/0/g, 'B')).join('B') + 'B' + pad);
  rows.push('B'.repeat(13));
  return rows; // 13 × 7 cellules, chiffres centrés
}
/** Couleurs d'une cabine (n : numéro) : toutes blanches, comme à Villers ; la porte varie à peine (blanc cassé). */
export function cabinStyle(n) {
  return {wall:CAB_WHITE[0], wall2:CAB_WHITE[1], door:CAB_DOOR[hash(n + 0.5) < 0.5 ? 0 : 1], trim:CAB_TRIM};
}
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

/** Cabine de plage n en x (dos à la digue, porte côté mer) : bardage en planches, toit à deux pentes avec rives et épis,
 *  ouïes dans les pignons, porte à deux battants avec encadrement et poignées, plaque numérotée, socle. */
export function cabinMesh(x, n) {
  const b = builder(), st = cabinStyle(n), z0 = 10.75, z1 = 12.95, y0 = -2.5, ys = y0 + 0.25, yw = 0.25, yr = 1.1, w = 1.6, xm = x + w / 2;
  const ci = b.pt([xm, -1, (z0 + z1) / 2]), half = w / 2 + 0.12, yRoof = (px) => yw + (yr - yw) * (1 - Math.abs(px - xm) / half), yg = (px) => yRoof(px) - 0.05;
  const door = st.door, door2 = shade(door, 0.92), W = [st.wall, st.wall2];
  box(b, [x - 0.05, y0, z0 - 0.05], [x + w + 0.05, ys, z1 + 0.05], SOCLE, [5]);
  // pignon en planches verticales (8 de 20 cm) jusqu'au toit, ouïe dans les deux planches du milieu
  const gable = (z, yFrom) => {
    for (let k = 0; k < 8; k++) {
      const xa = x + k * 0.2, xb = xa + 0.2, c = W[k % 2], from = typeof yFrom === 'function' ? yFrom(k) : yFrom;
      const piece = (ya, yb, cc) => b.face([[xa, ya, z], [xb, ya, z], [xb, Math.min(yb, yg(xb)), z], [xa, Math.min(yb, yg(xa)), z]], cc, ci);
      if (k === 3 || k === 4) { piece(from, 0.42, c); for (let s = 0; s < 4; s++) piece(0.42 + s * 0.06, 0.48 + s * 0.06, s % 2 ? '#e3e0d8' : VENT); piece(0.66, 2, c); }
      else piece(from, 2, c);
    }
  };
  gable(z0, ys);
  gable(z1, yw);
  // façade côté mer : montants, encadrement, battants en trois planches, joint, poignées, plaque
  const dt = -0.05, db = ys + 0.05, U = [0, 1, 0];
  tiles(b, [x, 0, z1], [1, 0, 0], U, [[0, ys, 0.15, yw, W[1]], [w - 0.15, ys, w, yw, W[1]], [0.15, ys, 0.22, dt + 0.07, st.trim], [w - 0.22, ys, w - 0.15, dt + 0.07, st.trim],
    [0.22, dt, w - 0.22, dt + 0.07, st.trim], [0.22, ys, w - 0.22, db, st.trim], [0.15, dt + 0.07, 0.4, yw, W[0]], [w - 0.4, dt + 0.07, w - 0.15, yw, W[0]],
    [0.4, dt + 0.07, w - 0.4, 0.065, W[0]], [0.4, 0.205, w - 0.4, yw, W[0]], [0.4, 0.065, 0.67, 0.205, W[0]], [w - 0.67, 0.065, w - 0.4, 0.205, W[0]]], ci);
  const leaf = 0.57, pl = leaf / 3;
  for (let k = 0; k < 3; k++) tiles(b, [x + 0.22, 0, z1], [1, 0, 0], U, [[k * pl, db, (k + 1) * pl, dt, k % 2 ? door2 : door], [w - 0.44 - (k + 1) * pl, db, w - 0.44 - k * pl, dt, k % 2 ? door2 : door]], ci);
  tiles(b, [xm - 0.01, 0, z1], [1, 0, 0], U, [[0, db, 0.02, dt, JOINT_DOOR]], ci);
  for (const hx of [xm - 0.01 - pl / 2, xm + 0.01 + pl / 2]) box(b, [hx - 0.02, (db + dt) / 2 - 0.07, z1], [hx + 0.02, (db + dt) / 2 + 0.07, z1 + 0.04], HANDLE, [0]);
  const rows = numberRows(n), cell = 0.02, pw = 13 * cell, ph = 7 * cell;
  box(b, [xm - pw / 2, 0.135 - ph / 2, z1], [xm + pw / 2, 0.135 + ph / 2, z1 + 0.02], PLATE, [0, 1]);
  // vu de la mer, la lecture va vers les x décroissants
  bitmap(b, [xm + pw / 2, 0.135 - ph / 2, z1 + 0.02], [-1, 0, 0], U, cell, rows, {B:PLATE, W:DIGIT}, b.pt([xm, 0.135, z1]));
  // côtés : planches verticales et cornières
  for (const sx of [x, x + w]) {
    const r = [[0, ys, 0.06, yw, W[1]]];
    for (let k = 0; k < 10; k++) r.push([0.06 + k * 0.208, ys, 0.06 + (k + 1) * 0.208, yw, W[k % 2]]);
    r.push([2.14, ys, 2.2, yw, W[1]]);
    tiles(b, [sx, 0, z0], [0, 0, 1], U, r, ci);
  }
  // toit : pentes en quatre lés, sous-face, bandeaux d'égout, faîtage, rives et épis aux deux pignons
  const zb = z0 - 0.13, zf = z1 + 0.2, top = b.pt([xm, yr + 1, (z0 + z1) / 2]);
  for (const s of [-1, 1]) {
    const ex = xm + s * half, P = (f, z, dy = 0) => [ex + (xm - ex) * f, yw + (yr - yw) * f + dy, z];
    for (let k = 0; k < 4; k++) b.face([P(k / 4, zb), P(k / 4, zf), P((k + 1) / 4, zf), P((k + 1) / 4, zb)], ROOF[k % 2], ci);
    b.face([P(0, zb, -0.05), P(0, zf, -0.05), P(1, zf, -0.05), P(1, zb, -0.05)], ROOF_UNDER, top);
    b.face([P(0, zb), P(0, zf), P(0, zf, -0.05), P(0, zb, -0.05)], st.trim, ci);
  }
  b.add(T.prism([[xm - 0.08, yr - 0.069], [xm + 0.08, yr - 0.069], [xm, yr + 0.04]], zb - 0.02, zf + 0.02, st.trim), [0, 1]);
  const L0 = xm - half - 0.04, R0 = xm + half + 0.04, yO = (px) => yRoof(px) + 0.03, yI = (px) => yRoof(px) - 0.1;
  const rive = [[L0, yO(L0)], [xm, yO(xm)], [R0, yO(R0)], [R0, yI(R0)], [xm, yI(xm)], [L0, yI(L0)]];
  for (const [za, zz] of [[zb - 0.03, zb], [zf, zf + 0.03]]) {
    b.add(T.prism(rive, za, zz, st.trim));
    box(b, [xm - 0.02, yO(xm) - 0.02, za - 0.01], [xm + 0.02, yO(xm) + 0.12, zz + 0.01], st.trim, [5]);
  }
  return b.mesh();
}

// ---------- versions simples (vol du drone, de LOD_NEAR à LOD_FAR) ----------

/** Banc simple : assise, dossier, deux flasques pleins. */
export function benchSimple(x) {
  const b = builder();
  box(b, [x, 0.42, 8.535], [x + 2, 0.455, 8.975], WOOD[0], [5]);
  prismX(b, [[8.515, 0.5], [8.545, 0.5], [8.465, 0.93], [8.435, 0.93]], x - 0.02, x + 2.02, WOOD[1], {ends:true, ci:[x + 1, 0.7, 8.49]});
  for (const lx of [x + 0.15, x + 1.75]) prismX(b, [[8.5, 0], [9.0, 0], [8.97, 0.42], [8.53, 0.42]], lx + 0.015, lx + 0.085, IRON, {ends:true, ci:[lx + 0.05, 0.2, 8.75]});
  return b.mesh();
}
/** Poubelle simple : corps et couvercle hexagonaux, pied. */
export function binSimple(cx, cz) {
  const b = builder();
  box(b, [cx - 0.04, 0, cz - 0.04], [cx + 0.04, 0.14, cz + 0.04], FOOT, [4, 5]);
  lathe(b, cx, cz, [[0, 0.14], [0.22, 0.14], [0.24, 0.8], [0.27, 0.86], [0, 0.96]], 6, (j) => j < 2 ? BIN : BIN_LID, -Math.PI / 2);
  return b.mesh();
}
/** Tronçon de muret simple : parement, couronnement à trois pans, poteau, lisses et main courante carrées. */
export function wallSimple(x0, x1) {
  const b = builder();
  b.face([[x0, -2.5, 10.55], [x1, -2.5, 10.55], [x1, 0, 10.55], [x0, 0, 10.55]], WALL, b.pt([(x0 + x1) / 2, -1.2, 10.3]));
  prismX(b, [[10.55, 0], [10.0, 0], [10.0, 0.16], [10.15, 0.26], [10.43, 0.26], [10.57, 0.16], [10.57, 0.03]], x0, x1, COPING, {skip:[0], ci:[(x0 + x1) / 2, 0.12, 10.3]});
  const px = x0 + 0.12, zc = 10.27;
  box(b, [px - 0.05, 0.26, zc - 0.05], [px + 0.05, 1.0, zc + 0.05], RAIL, [4, 5]);
  for (const y of [0.5, 0.74]) box(b, [px + 0.05, y, zc - 0.015], [x1 + 0.07, y + 0.035, zc + 0.015], RAIL, [2, 3]);
  box(b, [x0, 1.0, zc - 0.035], [x1, 1.07, zc + 0.035], RAIL2, [2, 3]);
  return b.mesh();
}
/** Cabine simple : caisse, toit à deux pentes, rives, porte. */
export function cabinSimple(x, n) {
  const b = builder(), st = cabinStyle(n), z0 = 10.75, z1 = 12.95, y0 = -2.5, yw = 0.25, yr = 1.1, w = 1.6, xm = x + w / 2;
  box(b, [x, y0, z0], [x + w, yw, z1], st.wall, [5]);
  b.add(T.prism([[x - 0.12, yw], [xm, yr], [x + w + 0.12, yw]], z0 - 0.13, z1 + 0.2, ROOF[0], (k) => k === 2 ? ROOF_UNDER : ROOF[0]));
  // porte : même centre que la face avant (tri du peintre)
  const ci = b.pt([xm, -1, (z0 + z1) / 2]);
  b.face([[x + 0.22, -2.2, z1 + 0.01], [x + w - 0.22, -2.2, z1 + 0.01], [x + w - 0.22, -0.05, z1 + 0.01], [x + 0.22, -0.05, z1 + 0.01]], st.door, ci);
  for (const z of [z0 - 0.15, z1 + 0.22]) b.face([[x - 0.16, yw - 0.07, z], [xm, yr + 0.03, z], [x + w + 0.16, yw - 0.07, z], [xm, yr - 0.1, z]], st.trim);
  return b.mesh();
}

// ---------- repérage des maillages d'origine (src/engine/monde3d.js) ----------

const bounds = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { if (v[k] < lo[k]) lo[k] = v[k]; if (v[k] > hi[k]) hi[k] = v[k]; } return {lo, hi}; };
const E = 1e-3, within = (v, a, b) => v >= a - E && v <= b + E, near = (a, b) => Math.abs(a - b) < E;
const inBox = ({lo, hi}, x0, x1, y0, y1, z0, z1) => within(lo[0], x0, x1) && within(hi[0], x0, x1) && within(lo[1], y0, y1) && within(hi[1], y0, y1) && within(lo[2], z0, z1) && within(hi[2], z0, z1);
const has = (list, c) => list.includes(c);
const CABIN_C = ['#f4f2ec', '#e3e0d8', '#f8f7f2', '#cfcac0', '#d9d6ce', '#9a978f', '#8a8a8a', '#1f5ab0'];

// type et clé de l'objet auquel appartient un maillage d'origine (null : autre chose)
function classify(m, bb, c) {
  const {lo, hi} = bb;
  // muret : profilé du parapet (10 sommets), poteau, chapeau, lisses ; clé = début du tronçon
  if (c === WALL && m.verts.length === 10 && near(lo[2], 10) && near(hi[2], 10.55) && near(lo[1], -2.5) && near(hi[1], 0.15)) return ['wall', lo[0], hi[0]];
  if (c === RAIL && near(lo[2], 10.15) && near(hi[2], 10.39) && near(lo[1], 0.15) && near(hi[1], 1.05)) return ['wallPart', lo[0]];
  if (c === '#ffffff' && near(lo[2], 10.17) && near(hi[2], 10.37) && near(lo[1], 1.05) && near(hi[1], 1.09)) return ['wallPart', lo[0] - 0.02];
  if (c === RAIL && near(lo[2], 10.24) && near(hi[2], 10.3) && (near(lo[1], 0.55) || near(lo[1], 0.95))) return ['wallPart', lo[0] - 0.24];
  // escaliers : marches, joues, rampes et poteaux ; clé = axe de l'escalier (marches)
  if (has(['#dedbd2', '#e6e3da'], c) && near(hi[0] - lo[0], 2.4) && lo[2] >= 10 - E && hi[2] <= 13.84 + E && near(lo[1], -2.5)) return ['stair', lo[0] + 1.2];
  if (has([WALL, RAIL], c) && lo[2] >= 10 - E && hi[2] <= 13.84 + E && hi[1] <= 1.06 && lo[1] >= -2.5 - E && hi[0] - lo[0] < 0.25 && hi[2] - lo[2] < 3.9 && !(near(lo[2], 10) && near(hi[2], 10.55))) return ['stairPart', (lo[0] + hi[0]) / 2];
  // bancs : lattes (clé = x du banc) et flasques
  if (c === '#8a5a32' && inBox(bb, -1e9, 1e9, 0.4, 0.95, 8.44, 8.99)) { if (near(hi[0] - lo[0], 2)) return ['bench', lo[0]]; }
  if (c === IRON && inBox(bb, -1e9, 1e9, 0, 0.95, 8.44, 8.99) && near(hi[0] - lo[0], 0.1)) return ['benchPart', lo[0]];
  // poubelles : corps, couvercle, pied, étiquette ; clé = centre en x
  if (has([BIN, BIN_LID, '#555', '#555555', '#e8e8e8'], c) && inBox(bb, -1e9, 1e9, 0, 0.94, 8.7, 9.25)) return [c === BIN ? 'bin' : 'binPart', (lo[0] + hi[0]) / 2];
  // lampadaires côté ville : fût et bras, lanternes ; clé = x du fût
  if (has([LAMP, '#ffffff'], c) && inBox(bb, -1e9, 1e9, 0, 7.51, 0.44, 0.71)) return near(hi[0] - lo[0], 0.16) && near(lo[1], 0) ? ['lamp', (lo[0] + hi[0]) / 2] : ['lampPart', (lo[0] + hi[0]) / 2];
  // mâts (le drapeau est gardé)
  if (c === '#dddddd' && near(lo[2], 9.2) && near(hi[2], 9.28) && near(lo[1], 0) && near(hi[1], 8)) return ['mast', lo[0]];
  // cabines détaillées : corps (clé = x) et pièces dans son enveloppe
  if (c === '#f4f2ec' && near(lo[1], -2.5) && near(hi[1], 0.25) && near(lo[2], 10.75) && near(hi[2], 12.95) && near(hi[0] - lo[0], 1.6)) return ['cabin', lo[0]];
  if (has(CABIN_C, c) && lo[2] >= 10.55 - E && hi[2] <= 13.2 && lo[1] >= -2.5 - E && hi[1] <= 1.16) return ['cabinPart', lo[0]];
  return null;
}

/** Remplace dans M les objets simples du décor de la digue par leur version détaillée (un maillage par objet, avec ses
 *  maillages d'origine en lod) ; sans effet si c'est déjà fait. Renvoie les maillages détaillés présents dans M. */
export function detailDecor(M) {
  const anchors = {wall:[], stair:[], bench:[], bin:[], lamp:[], mast:[], cabin:[]}, parts = [], byKey = new Map();
  const singleColor = (m) => { const c = m.faces[0]?.c; return c && m.faces.every((f) => f.c === c) ? c : null; };
  M.forEach((m, i) => {
    if (m.decor || m.lodC) return;
    const c = singleColor(m); if (!c) return;
    const bb = bounds(m), r = classify(m, bb, c); if (!r) return;
    const [type, key] = r;
    if (type === 'cabin' || type === 'cabinPart') skyLit(m); // versions d'origine comprises (vol, au loin)
    if (type === 'cabin' && key <= -220) return; // cabines lointaines, déjà simples
    if (!anchors[type]) { parts.push({type, key, bb, m}); return; }
    const id = type + Math.round(key * 100), same = byKey.get(id); // lattes du dossier d'un banc : même clé que celles de l'assise
    if (same) same.pieces.push(m); else { const a = {key, end:r[2], pieces:[m]}; anchors[type].push(a); byKey.set(id, a); }
  });
  // pièce rattachée à l'objet de même famille dont la clé est la plus proche (en deçà de tol)
  for (const list of Object.values(anchors)) list.sort((a, b) => a.key - b.key);
  const attach = (list, key, tol, below) => { // recherche dichotomique de la dernière clé ≤ key + E, puis sa voisine
    let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].key <= key + E) lo = m + 1; else hi = m; }
    let best = null, bd = Infinity;
    for (const a of [list[lo - 1], below ? null : list[lo]]) { if (!a) continue; const d = Math.abs(key - a.key); if (d < bd && d <= tol) { bd = d; best = a; } }
    return best; };
  const removed = new Set();
  for (const p of parts) {
    const fam = {wallPart:'wall', stairPart:'stair', benchPart:'bench', binPart:'bin', lampPart:'lamp', cabinPart:'cabin'}[p.type];
    const tol = {wall:0.01, stair:1.45, bench:1.8, bin:0.01, lamp:1.2, cabin:1.75}[fam], below = fam === 'bench' || fam === 'cabin' || fam === 'wall';
    const key = fam === 'cabin' ? p.key + 0.12 : p.key, a = attach(anchors[fam], key, tol, below);
    if (fam === 'cabin' && a && !(p.bb.hi[0] <= a.key + 1.73)) continue;
    if (a) a.pieces.push(p.m);
  }
  const STAIRS = anchors.stair.map((a) => a.key), nearStair = (x) => STAIRS.some((xs) => Math.abs(x - xs) < 1.45);
  const made = [];
  // maillage détaillé dans M ; version simple et maillages d'origine dans son lod, pour la vue drone
  const put = (type, a, mesh, simple) => {
    const {lo, hi} = bounds(mesh), lodC = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    const lodNear = type === 'cabin' ? LOD_NEAR_CABIN : LOD_NEAR;
    Object.assign(mesh, {decor:type, lod:simple ? [simple, ...a.pieces] : a.pieces, lodC, lodRole:'detail', lodSimple:!!simple, lodNear});
    if (simple) Object.assign(simple, {lodC, lodRole:'simple', lodNear});
    for (const p of a.pieces) { p.lodC = lodC; p.lodRole = 'orig'; removed.add(p);
      if (type === 'cabin') for (const f of p.faces) if (CAB_ORIG[f.c]) { f.c = CAB_ORIG[f.c]; f._rgb = undefined; } }
    made.push(mesh);
  };
  for (const a of anchors.wall) put('wall', a, wallMesh(a.key, a.end, nearStair(a.key - 0.2), nearStair(a.end + 0.2)), wallSimple(a.key, a.end));
  for (const a of anchors.stair) put('stair', a, stairMesh(a.key));
  for (const a of anchors.bench) put('bench', a, benchMesh(a.key), benchSimple(a.key));
  for (const a of anchors.bin) put('bin', a, binMesh(a.key, 8.975), binSimple(a.key, 8.975));
  for (const a of anchors.lamp) { const l = lampMesh(a.key, 0.58); put('lamp', a, T.merge(l.mesh, ...l.glass)); }
  for (const a of anchors.mast) put('mast', a, mastMesh(a.key + 0.04, 9.24));
  for (const a of anchors.cabin) { const n = Math.round((a.key + 980) / 1.9) + 1, d = cabinMesh(a.key, n), s = cabinSimple(a.key, n); skyLit(d); skyLit(s); put('cabin', a, d, s); }
  if (removed.size) { let j = 0; for (const m of M) if (!removed.has(m)) M[j++] = m; M.length = j; M.push(...made); }
  return M.filter((m) => m.decor);
}
