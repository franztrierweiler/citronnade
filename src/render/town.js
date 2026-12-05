// Ville de Villers-sur-Mer, côté terre : à plat sur PLAIN mètres depuis le front de mer, la colline au fond.
// buildTown(M) retire de M la colline, les arbres et les villas du décor d'origine (src/engine/monde3d.js, repérés par
// leur position derrière la rue) et pose à leur place :
// - le relief en dalles : plaine (PLAIN mètres, presque plate), puis la colline (pente douce puis plus forte, sommet
//   boisé) ; jardins, prés ; à l'ouest, le relief rejoint en pente douce le
//   haut des Vaches Noires (même relief en x0) ; à l'est, il s'abaisse jusqu'à la prairie de la côte est (xEnd) ;
// - le front de mer : villas anglo-normandes, de brique, à damier, Belle Époque (houses.js), face à la mer, chacune dans
//   son jardinet (muret et grille, portail, haies, hortensias) ;
// - les rues réelles de Villers (streets.js, d'après OpenStreetMap) : chaussées, trottoirs, marquages ;
// - sur la plaine : parcelles le long des rues (lots.js), chacune avec sa maison tournée vers la rue (six modèles de
//   houses.js, villas près de la mer, maisons de ville et normandes au fond), pelouse, allée, terrasse, haies ou muret et
//   grille, portail, hortensias, arbres, parfois potager ou piscine ; quelques places et parkings ; arbres des terrains
//   sans maison ; l'église Saint-Martin et sa tour carrée à sa place réelle ;
// - le casino (casino.js) remplace la boîte d'origine posée sur la rue : de l'autre côté de l'avenue, en face du stand,
//   au bord du front de mer (x de CASINO.x0 à CASINO.x1) ; à sa gauche vue de la mer (à l'est), une rue (colonne 40),
//   puis le lot du manoir (STREET_E, MANOR_LOT) ; villas du front de mer hors des rues qui débouchent sur l'avenue.
// Vitres : couleur WIN (= V.win de monde3d.js), que scene.js allume la nuit (winFaces). Tri du peintre (une face entière
// par profondeur moyenne) : façades découpées en carreaux coplanaires qui se touchent sans se recouvrir ; une pièce en
// saillie (vitre, lucarne) est centrée sur le carreau qu'elle recouvre ; chaque objet posé sur une dalle de la colline
// est dans la moitié avant de sa dalle.
// Niveaux de détail (vue drone, lodHidden de decor.js ; la vue de jeu prend toujours la version détaillée, dans M) :
// - villas du front de mer : version détaillée par villa (lodRole 'detail') jusqu'à VILLA_NEAR mètres, puis, par groupe
//   de villas, version simple (une vitre par travée, toit, lucarnes) jusqu'à VILLA_FAR, puis murs et toits ;
// - plaine et colline, par îlots (BLOCK : quelques colonnes sur une bande de rangs) : dalles détaillées jusqu'à TERRAIN_LOD,
//   dalles regroupées au-delà ; maisons et parcelles détaillées jusqu'à HOUSE_LOD (rangs jusqu'au groupe FULL_GROUP),
//   simples (pelouse et haie au sol, un arbre sur deux) jusqu'à HOUSE_FAR, puis murs et toits ; arbres des terrains sans
//   maison écartés au-delà de GARDEN_FAR ; îlots plus lointains en version simple dès le maillage de la vue de jeu.
// Dalles de la colline marquées grow : agrandies d'un pixel en vol (fly-render.js), sans joint clair ; et under : dessinées
// avec le sol, avant tout ce qui est posé dessus (relief sans surplomb vu du drone).
// Les fonctions lisent T (moteur poly3d) seulement à l'appel ; hillY est pure.
import { LOD_FAR } from './decor.js';
import { CLIFF, CAP_Z, cliffPoint, cliffTop, EAST_COAST } from './coast.js';
import { CASINO, casinoMesh, isOldCasino } from './casino.js';
import { MANOR, manorMesh } from './manoir.js';
import { roadHit, roadDist, streetMeshes } from './streets.js';
import { house, spec, palette, stamp, doorOf, toWorld, lotMeshes, VARIANTS } from './houses.js';
import { layoutLots, fillLots, lotIndex, corners, overlaps } from './lots.js';

/** Couleur des vitres : V.win de monde3d.js (allumées la nuit par scene.js). */
export const WIN = '#2f4a62';
/** Emprise : de la falaise (x0) à la fin des maisons (x1, au droit du terre-plein de la pétanque), colline jusqu'à xEnd ;
 *  la colline part du bord de la rue (front, z) sur depth mètres ; xc : milieu de l'amphithéâtre. */
export const TOWN = {x0:-1060, x1:76, xEnd:436, front:-14, depth:1106, xc:-100};
/** Plaine : la ville est à plat sur PLAIN mètres depuis la rue (pente de 0,3 %) ; la colline monte au-delà, jusqu'au
 *  sommet boisé (82 m, à TOWN.depth). */
export const PLAIN = 800;
/** Villas du front de mer regroupées par GROUP pour le niveau de détail. */
export const GROUP = 4;
/** Distances (m) à la caméra du drone : villas détaillées jusqu'à VILLA_NEAR, simples jusqu'à VILLA_FAR (murs et toits
 *  au-delà) ; dalles détaillées jusqu'à TERRAIN_LOD ; maisons et arbres détaillés jusqu'à HOUSE_LOD, simples jusqu'à
 *  HOUSE_FAR, murs et toits au-delà ; arbres des terrains sans maison jusqu'à GARDEN_FAR. */
export const VILLA_NEAR = 70, VILLA_FAR = 180, TERRAIN_LOD = 120, HOUSE_LOD = 70, HOUSE_FAR = 200, GARDEN_FAR = 60;
/** Maisons détaillées dans les groupes de rangs 0 à FULL_GROUP (jusqu'à 290 m de l'avenue environ), simples au-delà. */
export const FULL_GROUP = 1;
/** Maisons regroupées par cases de CHUNK mètres (un maillage par case et par niveau de détail). */
export const CHUNK = 40;
/** Rue qui monte : largeur de la chaussée (m), au milieu de sa colonne de 12 m, bordée de jardins et d'arbres. */
export const LACET_W = 4;

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const pick = (list, h) => list[Math.min(list.length - 1, Math.floor(h * list.length))];

// ---------- relief ----------

// profil selon la distance e à la rue : plaine (0,3 %) sur PLAIN mètres, puis la colline (pente douce de 6 %, plus forte
// jusqu'à 54 %, sommet arrondi 80 m plus haut, 300 m plus loin)
function profile(e) {
  if (e <= PLAIN) return 0.003 * e;
  return 0.003 * PLAIN + slope(e - PLAIN);
}
function slope(e) {
  if (e <= 30) return 0.06 * e;
  if (e <= 170) { const t = (e - 30) / 140; return 1.8 + 0.06 * (e - 30) + 41.6 * Math.pow(t, 1.6); }
  const t = Math.min(1, (e - 170) / 130), p0 = 51.8, p1 = 80, m = 69.6; // Hermite : pente continue, nulle au sommet
  return p0 * (2 * t ** 3 - 3 * t * t + 1) + m * (t ** 3 - 2 * t * t + t) + p1 * (3 * t * t - 2 * t ** 3);
}
/** Raccords : à l'ouest, la colline rejoint le haut des Vaches Noires sur WEST_W mètres ; à l'est, elle s'abaisse de
 *  EAST_T0 à TOWN.xEnd jusqu'à la prairie de la côte est (y = 0). */
export const WEST_W = 420, EAST_T0 = 100;
// haut de la falaise en x0 (src/render/coast.js) : profil [z, y] du bord de la falaise au plateau
let edge = null;
function cliffY(z) {
  edge ||= [5, 6, 7].map((j) => cliffPoint(CLIFF.x0, j, true)).map((p) => [p[2], p[1]]);
  if (z >= edge[0][0]) return edge[0][1];
  for (let i = 1; i < edge.length; i++) if (z >= edge[i][0]) { const [za, ya] = edge[i - 1], [zb, yb] = edge[i]; return ya + (yb - ya) * (z - za) / (zb - za); }
  return edge[edge.length - 1][1];
}
/** Hauteur du sol de la ville en (x, z) : 0 au bord de la rue (z = −14), croît en s'éloignant de la mer ; en x0, de CAP_Z
 *  au sommet, égale au haut des Vaches Noires (devant, le flanc est de la falaise ferme le relief) ; nulle en TOWN.xEnd. */
export function hillY(x, z) {
  const d = TOWN.front - z;
  if (d <= 0) return 0;
  const h = d - PLAIN; // ondulations sur la pente seulement : la plaine reste à plat
  let y = profile(d) + 1.2 * Math.sin(x / 41) * Math.sin(z / 29) * smooth((h - 20) / 40) * (1 - smooth((h - 200) / 60));
  const w = 1 - smooth((x - TOWN.x0) / WEST_W);
  if (w > 0) y = y * (1 - w) + w * cliffY(z) * smooth(d / (TOWN.front - CAP_Z));
  return y * (1 - smooth((x - EAST_T0) / (TOWN.xEnd - EAST_T0)));
}

// rangs de la ville (distance à la rue) : front de mer, puis rues et rangs de maisons sur la plaine (de moins en moins
// serrés : 14 m, puis 16 m, puis 36 m jusqu'au pied de la colline, en PLAIN), puis bois sur la colline
export const ROWS = (() => {
  const r = [{d0:0, d1:20, kind:'front'}, {d0:20, d1:24, kind:'street'}];
  let d = 24;
  for (let k = 0; d < PLAIN - 1; k++) {
    const h = k < 9 ? 14 - k * 0.7 : k < 17 ? 16 : PLAIN - 4 - d < 54 ? PLAIN - 4 - d : 36; // dernier rang : jusqu'au pied de la colline
    r.push({d0:d, d1:d + h, kind:'houses', k}); d += h;
    const s = Math.min(k < 9 ? 3.6 - k * 0.1 : 4, PLAIN - d); r.push({d0:d, d1:d + s, kind:'street', k}); d += s;
  }
  for (const e of [840, 880, 930, 990, 1050, TOWN.depth]) { r.push({d0:d, d1:e, kind:'woods'}); d = e; }
  return r;
})();
/** Rang de maisons dont la taille règle celle des maisons et des arbres : les rangs lointains de la plaine gardent la taille du
 *  dernier rang serré. */
const sizeK = (k) => Math.min(k, 8);
const steps = (a, b, s) => { const r = []; for (let v = a; v < b - 1e-6; v += s) r.push(v); r.push(b); return r; };
const TOWN_X0 = -440;
// colonnes : larges à l'ouest et à l'est (prés et bois), 12 m dans la ville (un terrain par colonne)
export const COLS = [TOWN.x0, ...steps(-1040, TOWN_X0, 40), ...steps(TOWN_X0 + 12, TOWN.x1, 12), ...steps(TOWN.x1 + 40, TOWN.xEnd, 40)];
// rues en lacets de la grille d'origine (colonnes a et b en alternance) : aucune depuis le plan réel des rues (streets.js)
export const LACETS = [];
/** Rue à l'est du casino (colonne 40 ; rue réelle : place du Lieutenant Fernand Fanneau, streets.js) ; lot du manoir
 *  normand, au-delà. */
export const STREET_E = 40, MANOR_LOT = {x0:52, x1:TOWN.x1};
function climbing(x0, k) { // k : rang de maisons (−1 : front de mer)
  for (const l of LACETS) { const c = k < l.from ? l.a : (k - l.from) % 2 === 0 ? l.a : l.b; if (Math.abs(x0 - c) < 1e-6) return true; }
  return false;
}
const lacetCol = (x0) => LACETS.some((l) => Math.abs(x0 - l.a) < 1e-6 || Math.abs(x0 - l.b) < 1e-6);
/** Église Saint-Martin à sa place réelle (OpenStreetMap, centre en x −480, z −270), décalée hors des rues : emprise
 *  de x0 à x1, façade en z = front − d. */
export const CHURCH = {x0:-498, x1:-462, d:250};
/** Emprise au sol de l'église [x0, z0, x1, z1] (nef et tour, avec le parvis). */
export const CHURCH_BOX = [CHURCH.x0 + 1, TOWN.front - CHURCH.d - 13, CHURCH.x1 - 1, TOWN.front - CHURCH.d + 2];
// îlots : groupes de colonnes (4 dans la ville, 2 ailleurs) et tiers de la pente (bas de la ville, haut de la ville, bois)
const rowGroup = (row) => (row.kind === 'woods' ? 4 : row.k >= 17 ? 3 : row.k >= 9 ? 2 : row.k >= 3 ? 1 : 0);
const GROUPS = 5, FAR_GROUP = 3; // îlots des groupes FAR_GROUP et suivants : fond de la plaine et colline
export const BLOCK = {town:6, wide:2};

// ---------- couleurs ----------

const C = {
  render:['#f1e9d8', '#ece0c6', '#f4eee2', '#eadbc0', '#efe0cf'], brick:['#c46a47', '#cf7a54', '#b95f3f', '#d4835c'],
  stone:['#e3d6bb', '#d8c9a8', '#e8dcc4'], timber:['#5a3a22', '#4a2f1c', '#6b4428'], plaster:'#f3ecdd',
  slate:['#46505f', '#4d5768', '#414a58', '#535d6e'], tile:['#a0503a', '#9a4a36', '#ab5a40'],
  shutter:['#2f6f8f', '#4f7d5a', '#b5473a', '#6d8fb0', '#e9e4d6', '#7a9a6a', '#3d5f8a'],
  frame:'#f7f5ef', white:'#fbfaf6', socle:['#b9b2a4', '#aaa395'], cornice:'#ece6da',
  garden:['#7aa35a', '#73a055', '#80a95f', '#6f9a50'], road:['#8e8b85', '#96938c'], woods:['#3f6c37', '#44733b', '#3a6534'],
  meadow:['#86ad5e', '#8fb466', '#7ea457', '#9bb86a'], hedge:['#4c7a3e', '#557f43'],
  leaf:[['#6a9a4c', '#557f40'], ['#5c8a45', '#4a7338'], ['#78a552', '#5f8a44']], pine:['#2f5a35', '#36633a', '#2b5230'],
  church:'#d6cbb1', pave:'#d9d2c3', clock:'#f4f1e8', louvre:'#3a3530',
};

// ---------- constructeur de maillage ----------

function builder() {
  const verts = [], faces = [];
  const v = (p) => { verts.push(p); return verts.length - 1; };
  return {verts, faces, v,
    /** polygone (sommets propres) ; ci : centre du volume (face cachée quand elle ne regarde pas la caméra) */
    f(pts, c, ci) { const i = pts.map(v); faces.push(ci === undefined ? {i, c} : {i, c, ci}); },
    mesh() { return {verts, faces}; },
    get empty() { return faces.length === 0; }};
}
// plan vertical : origine o, axe horizontal u, normale n ; point (a, b, saillie)
const P = (F, a, b, off = 0) => [F.o[0] + F.u[0] * a + F.n[0] * off, b, F.o[2] + F.u[2] * a + F.n[2] * off];
const front = (z) => ({o:[0, 0, z], u:[1, 0, 0], n:[0, 0, 1]});           // façade vers la mer : a = x
function rect(b, F, a0, a1, b0, b1, c, ci, off = 0) {
  if (a1 - a0 < 1e-3 || b1 - b0 < 1e-3) return;
  b.f([P(F, a0, b0, off), P(F, a1, b0, off), P(F, a1, b1, off), P(F, a0, b1, off)], c, ci);
}
const poly = (b, F, pts, c, ci, off = 0) => b.f(pts.map(([a, y]) => P(F, a, y, off)), c, ci);
// pavé à sommets partagés ; skip : faces omises (front +z, back −z, left −x, right +x, top, bottom)
function box(b, lo, hi, c, skip = {}) {
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi, o = b.verts.length;
  b.verts.push([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  const col = (k) => (typeof c === 'string' ? c : c[k] || c.side);
  for (const [k, i] of [['back', [0, 1, 2, 3]], ['front', [5, 4, 7, 6]], ['left', [4, 0, 3, 7]], ['right', [1, 5, 6, 2]], ['top', [3, 2, 6, 7]], ['bottom', [4, 5, 1, 0]]])
    if (!skip[k]) b.faces.push({i:i.map((j) => j + o), c:col(k), ci:o + 8});
  return o + 8;
}
// pyramide à base rectangulaire (toit de tourelle, clocheton, flèche)
function pyramid(b, x0, z0, x1, z1, yb, yt, c) {
  const o = b.verts.length, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.verts.push([x0, yb, z0], [x1, yb, z0], [x1, yb, z1], [x0, yb, z1], [cx, yt, cz], [cx, yb + (yt - yb) / 4, cz]);
  for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 0]]) b.faces.push({i:[o + p, o + q, o + 4], c, ci:o + 5});
}
// épi de faîtage : tige et pointe
function finial(b, x, y, z, s = 1) {
  box(b, [x - 0.05 * s, y, z - 0.05 * s], [x + 0.05 * s, y + 0.9 * s, z + 0.05 * s], '#3a3f45', {bottom:1});
  pyramid(b, x - 0.13 * s, z - 0.13 * s, x + 0.13 * s, z + 0.13 * s, y + 0.9 * s, y + 1.3 * s, '#3a3f45');
}

// ---------- façades ----------

// bande de mur à côté d'une fenêtre ; colombage : écharpe en diagonale (dir +1 : monte vers la droite)
function strip(b, F, a0, a1, b0, b1, st, ci, dir) {
  const w = a1 - a0, t = 0.2;
  if (!st.brace || w < 0.45) { rect(b, F, a0, a1, b0, b1, st.wall, ci); return; }
  const [l, r] = dir > 0 ? [a0, a1] : [a1, a0], s = dir > 0 ? 1 : -1;
  poly(b, F, [[l, b0], [l + s * t, b0], [r, b1], [r - s * t, b1]], st.brace, ci);
  poly(b, F, [[l + s * t, b0], [r, b0], [r, b1]], st.wall, ci);
  poly(b, F, [[l, b0], [r - s * t, b1], [l, b1]], st.wall, ci);
}
// carreau de façade avec sa fenêtre centrée : vitre (g, saillie 4 cm) ; en détail, encadrement blanc, volets, linteau
function windowCell(b, g, F, a0, a1, b0, b1, st, detail, ci, gci, tall) {
  const cx = (a0 + a1) / 2, cy = (b0 + b1) / 2, ww = Math.min(1.3, (a1 - a0) * 0.48), wh = Math.min(tall ? 3.6 : 1.8, (b1 - b0) * (tall ? 0.7 : 0.6));
  const wa0 = cx - ww / 2, wa1 = cx + ww / 2, wb0 = cy - wh / 2, wb1 = cy + wh / 2;
  if (g) rect(g, F, wa0 + 0.12, wa1 - 0.12, wb0 + 0.12, wb1 - 0.12, WIN, gci, 0.04);
  if (!detail) { rect(b, F, a0, a1, b0, b1, st.wall, ci); return; }
  const sw = st.shutter && ww * 0.5 < wa0 - a0 - 0.1 ? ww * 0.5 : 0;
  strip(b, F, a0, wa0 - sw, b0, b1, st, ci, 1);
  strip(b, F, wa1 + sw, a1, b0, b1, st, ci, -1);
  for (const [s0, s1] of sw ? [[wa0 - sw, wa0], [wa1, wa1 + sw]] : []) {
    rect(b, F, s0, s1, b0, wb0, st.wall, ci); rect(b, F, s0, s1, wb0, wb1, st.shutter, ci); rect(b, F, s0, s1, wb1, b1, st.wall, ci);
  }
  rect(b, F, wa0, wa1, b0, wb0, st.wall, ci);
  rect(b, F, wa0, wa1, wb0, wb1, C.frame, ci);
  const lt = st.lintel ? Math.min(0.3, b1 - wb1) : 0;
  rect(b, F, wa0, wa1, wb1, wb1 + lt, st.lintel, ci); rect(b, F, wa0, wa1, wb1 + lt, b1, st.wall, ci);
}
/** Façade en carreaux : floors [{b0, b1, st, win}] de bas en haut, bays travées ; skip(f, k) : carreau plein. */
function facade(b, g, F, a0, a1, floors, bays, detail, ci, gci, skip) {
  floors.forEach((fl, f) => {
    let y0 = fl.b0; const st = fl.st;
    if (st.band && fl.win) { rect(b, F, a0, a1, y0, y0 + 0.22, st.band, ci); y0 += 0.22; }
    if (!fl.win) { rect(b, F, a0, a1, y0, fl.b1, st.wall, ci); return; }
    const bw = (a1 - a0) / bays, pw = st.post === 'all' ? 0.24 : 0.34;
    for (let k = 0; k < bays; k++) {
      let c0 = a0 + k * bw, c1 = c0 + bw;
      const pl = st.post === 'all' || (st.post && k === 0), pr = st.post && k === bays - 1;
      if (pl) { rect(b, F, c0, c0 + pw, y0, fl.b1, st.postC, ci); c0 += pw; }
      if (pr) { rect(b, F, c1 - pw, c1, y0, fl.b1, st.postC, ci); c1 -= pw; }
      if (skip && skip(f, k)) rect(b, F, c0, c1, y0, fl.b1, st.wall, ci);
      else windowCell(b, g, F, c0, c1, y0, fl.b1, st, detail, ci, gci, fl.tall);
    }
  });
}
// ---------- toits ----------

// toit à deux pans, faîtage parallèle à la mer ; pan avant en bandes (une par travée) qui portent les lucarnes
function roofLong(b, g, x0, x1, zf, zb, yb, r, bays, dormers, st, roofC, detail, ci, gci) {
  const zm = (zf + zb) / 2, kz = r / (zf - zm), E = 0.45, ys = (z) => yb + (zf - z) * kz;
  const xs = dormers ? [x0 - E, ...Array.from({length:bays + 1}, (_, i) => x0 + (x1 - x0) * i / bays), x1 + E] : [x0 - E, x1 + E];
  for (let i = 0; i < xs.length - 1; i++) b.f([[xs[i], yb - E * kz, zf + E], [xs[i + 1], yb - E * kz, zf + E], [xs[i + 1], yb + r, zm], [xs[i], yb + r, zm]], roofC, ci);
  b.f([[x0 - E, yb - E * kz, zb - E], [x1 + E, yb - E * kz, zb - E], [x1 + E, yb + r, zm], [x0 - E, yb + r, zm]], roofC, ci);
  b.f([[x1, yb, zf], [x1, yb, zb], [x1, yb + r, zm]], st.wall, ci);
  b.f([[x0, yb, zf], [x0, yb, zb], [x0, yb + r, zm]], st.wall, ci);
  if (!dormers) return;
  const bw = (x1 - x0) / bays, dw = Math.min(1.4, bw * 0.5), dh = Math.min(1.5, r * 0.45);
  for (let i = 0; i < bays; i++) {
    const cx = x0 + bw * (i + 0.5), zd = zf - (zf - zm) * 0.25, yd = ys(zd), zt = zf - (yd + dh - yb) / kz, rr = dw * 0.55;
    const zr = Math.max(zm, zf - (yd + dh + rr - yb) / kz);
    const Fd = front(zd), dc = detail ? C.white : st.wall;
    rect(b, Fd, cx - dw / 2, cx + dw / 2, yd, yd + dh, dc, undefined);
    if (g) rect(g, Fd, cx - dw / 2 + 0.18, cx + dw / 2 - 0.18, yd + 0.15, yd + dh - 0.15, WIN, undefined, 0.04);
    if (detail) for (const sx of [-1, 1]) b.f([[cx + sx * dw / 2, yd, zd], [cx + sx * dw / 2, yd + dh, zd], [cx + sx * dw / 2, yd + dh, zt]], st.wall);
    b.f([[cx - dw / 2, yd + dh, zd + 0.01], [cx + dw / 2, yd + dh, zd + 0.01], [cx, yd + dh + rr, zd + 0.01]], dc);
    for (const sx of [-1, 1]) b.f([[cx + sx * (dw / 2 + 0.15), yd + dh - 0.1, zd + 0.2], [cx, yd + dh + rr, zd + 0.2], [cx, yd + dh + rr, zr], [cx + sx * (dw / 2 + 0.15), yd + dh - 0.1, zt + 0.1]], roofC);
    if (detail) finial(b, cx, yd + dh + rr, zd + 0.15, 0.6);
  }
}
// ---------- maisons de la pente, arbres, église ----------

// bosquet rond (dessus clair, dessous foncé) : n pans ; 6 pans et plus : couronne arrondie en trois bandes (de près)
function roundTree(b, x, y, z, r, hgt, cols, n = 5) {
  const o = b.verts.length, ym = y + hgt * 0.5, a0 = x;
  b.verts.push([x, ym, z], [x, y + hgt, z], [x, y + 0.2, z]);
  const ring = (rr, yy) => { const k0 = b.verts.length; for (let k = 0; k < n; k++) { const a = a0 + k * 2 * Math.PI / n; b.verts.push([x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr]); } return k0; };
  if (n < 6) {
    const p0 = ring(r, ym + hgt * 0.05);
    for (let k = 0; k < n; k++) { const p = p0 + k, q = p0 + (k + 1) % n; b.faces.push({i:[p, q, o + 1], c:cols[0], ci:o}, {i:[q, p, o + 2], c:cols[1], ci:o}); }
    return;
  }
  const lo = ring(r * 0.9, y + hgt * 0.32), hi = ring(r * 0.86, y + hgt * 0.68);
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    b.faces.push({i:[lo + k1, lo + k, o + 2], c:cols[1], ci:o}, {i:[lo + k, lo + k1, hi + k1, hi + k], c:cols[0], ci:o}, {i:[hi + k, hi + k1, o + 1], c:cols[0], ci:o});
  }
}
// pin : cônes superposés (un seul de loin)
function pine(b, x, y, z, r, hgt, c, n = 5, tiers = 2) {
  for (const [yb, rr, yt] of [[y + 0.6, r, y + hgt * 0.72], [y + hgt * 0.42, r * 0.66, y + hgt]].slice(0, tiers)) {
    const o = b.verts.length; b.verts.push([x, yb + (yt - yb) * 0.25, z], [x, yt, z]);
    for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n + z; b.verts.push([x + Math.cos(a) * rr, yb, z + Math.sin(a) * rr]); }
    for (let k = 0; k < n; k++) b.faces.push({i:[o + 2 + k, o + 2 + (k + 1) % n, o + 1], c, ci:o});
  }
}
/** Arbre posé sur la colline : lvl 'detail' (de près), 'far' (de loin : moins de pans). */
function tree(b, seed, x, z, scale = 1, lvl = 'detail') {
  const h = (n) => hash(seed * 7 + n), y = hillY(x, z) - 0.3, far = lvl === 'far';
  if (h(1) < 0.3) pine(b, x, y, z, (1.8 + h(2)) * scale, (7 + h(3) * 4) * scale, pick(C.pine, h(4)), far ? 4 : 5, far ? 1 : 2);
  else roundTree(b, x, y, z, (2.2 + h(2) * 1.6) * scale, (5 + h(3) * 3) * scale, pick(C.leaf, h(4)), far ? 4 : 7);
}
// église Saint-Martin : nef sous ardoise, tour carrée massive en pierre (horloge, abat-sons, corniche), flèche courte
function church(b, zf) {
  const x0 = CHURCH.x0 + 9, x1 = CHURCH.x1 - 1, zb = zf - 12, y0 = hillY((x0 + x1) / 2, zf), st = {wall:C.church}, yb = y0 + 8.5;
  const ci = box(b, [x0, y0 - 2, zb], [x1, yb, zf], C.church, {front:1, top:1, bottom:1, left:1});
  facade(b, b, front(zf), x0, x1, [{b0:y0 - 2, b1:y0 + 0.6, st:{wall:'#c4b99f'}, win:false}, {b0:y0 + 0.6, b1:yb, st, win:true, tall:true}], 4, false, ci, ci);
  roofLong(b, null, x0, x1, zf, zb, yb, 6, 1, false, st, C.slate[2], false, ci);
  const tx0 = CHURCH.x0 + 1, tx1 = x0, tzf = zf - 1, tzb = tzf - 8, ty = y0 + 26;
  const tci = box(b, [tx0, y0 - 2, tzb], [tx1, ty, tzf], C.church, {front:1, bottom:1});
  const F = front(tzf), ac = (tx0 + tx1) / 2;
  rect(b, F, tx0, tx1, y0 - 2, y0 + 15, C.church, tci); rect(b, F, tx0, tx1, y0 + 15, y0 + 19, C.church, tci); rect(b, F, tx0, tx1, y0 + 19, ty, C.church, tci);
  rect(b, F, ac - 1.1, ac + 1.1, y0 + 0.2, y0 + 4.2, '#5a4632', tci, 0.03);           // portail
  rect(b, F, ac - 1.4, ac + 1.4, y0 + 15.6, y0 + 18.4, C.clock, tci, 0.04);          // horloge
  rect(b, F, ac - 1.3, ac + 1.3, y0 + 20.2, y0 + 24.4, C.louvre, tci, 0.04);         // abat-sons
  box(b, [tx0 - 0.35, ty, tzb - 0.35], [tx1 + 0.35, ty + 0.6, tzf + 0.35], '#c9bd9f', {bottom:1}); // corniche
  const o = b.verts.length, R = (tx1 - tx0) / 2 - 0.3, cz = (tzf + tzb) / 2;
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; b.verts.push([ac + Math.cos(a) * R, ty + 0.6, cz + Math.sin(a) * R]); }
  b.verts.push([ac, ty + 9, cz], [ac, ty + 2.5, cz]);
  for (let k = 0; k < 8; k++) b.faces.push({i:[o + k, o + (k + 1) % 8, o + 8], c:C.slate[k % 2], ci:o + 9});
  box(b, [ac - 0.08, ty + 9, cz - 0.08], [ac + 0.08, ty + 11.2, cz + 0.08], '#3a3f45', {bottom:1});
  box(b, [ac - 0.65, ty + 10.2, cz - 0.08], [ac + 0.65, ty + 10.4, cz + 0.08], '#3a3f45', {bottom:1});
}

// ---------- colline : dalles, maisons, arbres, par îlots ----------

const zOf = (d) => TOWN.front - d;
const isTown = (x0) => x0 >= TOWN_X0 - 1e-6 && x0 < TOWN.x1 - 1e-6;
// couleur d'une dalle de la colonne x0 ; road : chaussée possible (bande du milieu d'une rue qui monte)
function cellColor(x0, row, ci, road = true) {
  const town = isTown(x0), hh = hash(ci * 7.3 + row.d0 * 1.7), west = smooth((-640 - x0) / 400);
  if (row.kind === 'front' && x0 >= CASINO.x0 - 1 && x0 < CASINO.x1 - 1e-6) return C.pave; // parvis et emprise du casino
  if (row.kind === 'front') return town && road && climbing(x0, -1) ? pick(C.road, hh) : pick(C.garden, hh);
  if (row.kind === 'street') return town ? pick(C.garden, hh) : pick(C.meadow, hh); // rues : tracés réels (streets.js)
  if (row.kind === 'houses' && town) return road && climbing(x0, row.k) ? pick(C.road, hh) : pick(C.garden, hh);
  if (row.kind === 'woods' || hh < 0.3 + 0.4 * west) return pick(C.woods, hh * 3 % 1);
  return pick(C.meadow, hh);
}
const colSeed = (x0) => Math.round(x0 / 7) + 500;
/** Bandes d'une colonne de la colline [x0, x1, chaussée possible] : une rue qui monte n'occupe que LACET_W mètres au
 *  milieu de sa colonne, entre deux bandes de jardin. */
export function colStrips(x0, x1) {
  if (!lacetCol(x0)) return [[x0, x1, true]];
  const m = (x0 + x1) / 2;
  return [[x0, m - LACET_W / 2, false], [m - LACET_W / 2, m + LACET_W / 2, true], [m + LACET_W / 2, x1, false]];
}
// dalles d'un îlot : sommets partagés sur la grille xs × ds, une face par dalle (agrandie en vol : grow ; dessinée en vol
// avec le sol, avant les maisons : under, fly-render.js — sinon, vue d'en haut et de côté, une dalle dont le centre est plus
// près de la caméra recouvre la maison posée dessus)
function grid(xs, ds, color) {
  const b = builder(), nx = xs.length;
  for (const d of ds) for (const x of xs) b.v([x, hillY(x, zOf(d)), zOf(d)]);
  for (let j = 0; j < ds.length - 1; j++) for (let c = 0; c < nx - 1; c++) {
    const p = j * nx + c;
    b.faces.push({i:[p, p + 1, p + nx + 1, p + nx], c:color(c, j), grow:true, under:true});
  }
  return b.mesh();
}
function terrainDetail(c0, c1, rows) {
  const strips = []; for (let c = c0; c < c1; c++) for (const s of colStrips(COLS[c], COLS[c + 1])) strips.push({x0:COLS[c], ...s});
  const xs = [...strips.map((s) => s[0]), COLS[c1]], ds = [...rows.map(({row}) => row.d0), rows[rows.length - 1].row.d1];
  return grid(xs, ds, (c, j) => cellColor(strips[c].x0, rows[j].row, colSeed(strips[c].x0), strips[c][2]));
}
// dalles regroupées (vue de loin) : deux colonnes de la ville (une ailleurs) ; une rue avec le rang de maisons qui la précède,
// bois par grandes bandes ; couleur de la première colonne, sans chaussée
function terrainSimple(c0, c1, rows) {
  const step = isTown(COLS[c0]) ? 3 : 1, xi = []; for (let c = c0; c < c1; c += step) xi.push(c);
  const merged = [];
  for (const {row} of rows) {
    const last = merged[merged.length - 1];
    if (last && (row.kind === 'street' || (row.kind === 'woods' && last.row.kind === 'woods' && row.d1 - last.d0 <= 100))) last.d1 = row.d1;
    else merged.push({row, d0:row.d0, d1:row.d1});
  }
  const xs = [...xi.map((c) => COLS[c]), COLS[c1]], ds = [...merged.map((r) => r.d0), merged[merged.length - 1].d1];
  return grid(xs, ds, (c, j) => cellColor(COLS[xi[c]], merged[j].row, colSeed(COLS[xi[c]]), false));
}
const overlap = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m; // [x0, z0, x1, z1]
/** Vrai si une maison d'emprise [x0, x1, zb, zf] touche une rue (à 0,6 m près) ou l'église. */
export const houseBlocked = ([x0, x1, zb, zf]) => roadHit(x0, zb, x1, zf, 0.6) || overlap([x0, zb, x1, zf], CHURCH_BOX, 1);
// arbre en (x, z) de taille scale : feuillage (3,8 m de rayon au plus à la taille 1) hors des rues et de l'église
const treeOk = (x, z, scale = 1) => roadDist(x, z, 3.8 * scale + 1) > 3.8 * scale && !overlap([x, z, x, z], CHURCH_BOX, 3.8 * scale);
// arbres d'un îlot : de près (D), de loin (S : un arbre des bois sur deux environ, moins facetté), de très loin (F : un
// arbre des bois sur trois), arbres des terrains sans maison (G, de près seulement) ; far : îlot du fond de la plaine et
// de la colline, jamais vu de près (D en version de loin). Aucun arbre sur une parcelle (ses arbres sont posés avec elle).
function populate(c0, c1, rows, D, S, F, G, far = false) {
  const idx = townLots().index;
  for (let c = c0; c < c1; c++) {
    const x0 = COLS[c], x1 = COLS[c + 1], xc = (x0 + x1) / 2, town = isTown(x0);
    let firstWoods = true;
    const free = (x, z, scale) => treeOk(x, z, scale) && !idx.at(x, z, 3.8 * scale);
    const wood = (seed, x, z, scale) => { if (!free(x, z, scale)) return; tree(D, seed, x, z, scale, far ? 'far' : 'detail'); const t = hash(seed + 0.77); if (t < 0.55) tree(S, seed, x, z, scale, 'far'); if (t < (far ? 0.15 : 0.3)) tree(F, seed, x, z, scale, 'far'); };
    for (const {row, j} of rows) {
      const seed = c * 101 + j, hh = hash(seed), zf = zOf(row.d0), zb = zOf(row.d1);
      if (row.kind === 'houses') {
        const k = row.k, t = hash(seed + 0.3);
        if (town ? t < (k >= 17 ? 0.4 : 0.6) : t < 0.25) { // arbres des terrains sans maison
          const tx = x0 + (x1 - x0) * (0.25 + 0.5 * hash(seed + 0.4)), tz = zf - (zf - zb) * (0.2 + 0.6 * hash(seed + 0.2)), sc = 1 - sizeK(k) * 0.04;
          if (town && k < 9) { if (free(tx, tz, sc)) tree(G, seed * 3, tx, tz, sc); } else wood(seed * 3, tx, tz, sc);
        }
      } else if (row.kind === 'woods') { // lisière, puis arbres épars ; le bois est surtout la couleur des dalles
        if (firstWoods || hh < (town ? 0.45 : 0.3)) wood(seed * 5, x0 + (x1 - x0) * (0.2 + 0.6 * hash(seed + 0.37)), zf - (zf - zb) * (0.15 + 0.3 * hash(seed + 0.53)), firstWoods ? 1.2 : 1.5);
        firstWoods = false;
      } else if (row.kind === 'front' && !town && hh < 0.2) wood(seed * 9, xc, zOf(row.d0 + 15), 1);
      else if (row.kind === 'front' && town && hh < 0.5 && (x1 <= CASINO.x0 || x0 >= MANOR_LOT.x1)) // arbres entre les villas, derrière elles
        wood(seed * 9, x0 + (x1 - x0) * (0.25 + 0.5 * hash(seed + 0.61)), zOf(row.d0 + 17.5), 0.95);
    }
  }
}

// ---------- parcelles et maisons (lots.js, houses.js) ----------

/** Modèles de la plaine selon la distance d (m) à l'avenue : villas près de la mer, maisons de ville et normandes au fond. */
const MIX = [[160, {anglo:0.2, brique:0.2, damier:0.12, belle:0.1, ville:0.22, normande:0.16}],
  [400, {anglo:0.12, brique:0.12, damier:0.06, belle:0.05, ville:0.35, normande:0.3}], [Infinity, {brique:0.1, ville:0.45, normande:0.45}]];
const kindAt = (d, h) => { const mix = MIX.find(([lim]) => d < lim)[1]; let s = 0; for (const [k, p] of Object.entries(mix)) { s += p; if (h < s) return k; } return 'ville'; };
// maison du modèle kind posée sur la parcelle L (façade à front mètres du bord côté rue, tournée vers la rue) : position,
// échelle (ajustée au terrain), porte, entrée, fond de la maison ; false si le terrain est trop petit
function seat(L, kind, v, front, scMax, villa = false) {
  const sp = spec(kind, v, villa), bx = house(kind, v, 'full', villa).box;
  const sc = Math.min(scMax, (L.w - 3) / (bx[2] - bx[0]), (L.d - front - 2.5) / (bx[3] - bx[1]));
  if (sc < 0.7) return false;
  const fx = -L.n[0], fz = -L.n[1], slack = Math.max(0, (L.w - 3 - (bx[2] - bx[0]) * sc) / 2), a = (hash(L.seed + 0.61) - 0.5) * slack;
  const e0 = front + bx[3] * sc, X = L.c[0] + L.u[0] * a + L.n[0] * (e0 - L.d / 2), Z = L.c[1] + L.u[1] * a + L.n[1] * (e0 - L.d / 2);
  const door = toWorld(...doorOf(sp), X, Z, fx, fz, sc);
  const gate = Math.max(-L.w / 2 + 1.5, Math.min(L.w / 2 - 1.5, (door[0] - L.c[0]) * L.u[0] + (door[1] - L.c[1]) * L.u[1]));
  return Object.assign(L, {kind, v, sc, X, Z, fx, fz, front, back:e0 - bx[1] * sc, gate, door, villa});
}
/** Parcelles de la plaine et leurs maisons (calculées une fois) : {lots [{c, u, n, w, d, seed, kind, v, sc, X, Z, fx, fz,
 *  front, back, gate, door, plaza}], index (recherche par point, lots.js)}. */
let LOTS = null;
export function townLots() {
  if (LOTS) return LOTS;
  const church = {c:[(CHURCH_BOX[0] + CHURCH_BOX[2]) / 2, (CHURCH_BOX[1] + CHURCH_BOX[3]) / 2], u:[1, 0], n:[0, 1], w:CHURCH_BOX[2] - CHURCH_BOX[0], d:CHURCH_BOX[3] - CHURCH_BOX[1]};
  const ok = (L) => {
    const cs = corners(L), d = TOWN.front - L.c[1];
    if (cs.some(([x, z]) => x < TOWN.x0 + 60 || x > TOWN.x1 - 1 || z > TOWN.front - VILLA_D - 3 || TOWN.front - z > PLAIN - 4)) return false;
    if (cs.some(([x, z]) => z > -40 && x > CASINO.x0 - 2 && x < MANOR_LOT.x1 + 2)) return false; // casino, manoir
    if (overlaps(L, church, 4)) return false;
    const x = L.c[0], keep = x < -640 ? 0.25 : x < TOWN_X0 ? 0.5 : d > 450 ? 0.75 : 1; // moins de maisons à l'ouest et au fond
    return hash(L.seed + 0.91) < keep;
  };
  const size = (L, h1, h2) => { const d = TOWN.front - L.c[1]; return d < 200 ? [14 + h1 * 4, 22 + h2 * 8] : [12 + h1 * 4, 19 + h2 * 7]; };
  const lots = layoutLots(ok, size);
  // cœurs d'îlots : quelques maisons de plus, plus rares au fond (jardins entre elles)
  lots.push(...fillLots(lots, (L) => ok(L) && hash(L.seed + 0.37) < (TOWN.front - L.c[1] < 300 ? 0.8 : 0.5), size, [TOWN.x0 + 60, TOWN.front - PLAIN, TOWN.x1, TOWN.front - VILLA_D - 3]));
  let plazas = 0;
  for (const L of lots) {
    const d = TOWN.front - L.c[1], h = (k) => hash(L.seed * 1.31 + k);
    if (plazas < 6 && d > 40 && d < 360 && L.w >= 14 && L.d >= 18 && h(1) < 0.035) { L.plaza = plazas++ % 2 ? 'parking' : 'place'; continue; }
    const front = 3.5 + h(4) * 2.5, scMax = 1.02 - 0.15 * h(5);
    if (!seat(L, kindAt(d, h(2)), Math.floor(h(3) * VARIANTS), front, scMax)) seat(L, 'ville', 0, front, scMax); // terrain trop petit : jardin
  }
  LOTS = {lots, index:lotIndex(lots)};
  return LOTS;
}
/** Villa du front de mer sur le lot de 14 m d'abscisse xl : jardinet de l'avenue (z = −14) au fond du lot, face à la mer. */
export function villaLot(xl) {
  const i = Math.round((xl + 990) / 14), h = (k) => hash(i * 17 + k);
  const L = {c:[xl + 7, TOWN.front - VILLA_D / 2 - 0.2], u:[1, 0], n:[0, -1], w:13.6, d:VILLA_D - 0.4, seed:i * 7 + 3, wall:true};
  const kind = pick(['anglo', 'brique', 'damier', 'belle'], h(1));
  return seat(L, kind, Math.floor(h(2) * VARIANTS), 2.6 + h(3) * 0.8, 1, true) || seat(L, 'ville', 0, 2.6, 1);
}
// arbre d'une parcelle : hors des rues et de l'église
const lotClear = (x, z, r) => roadDist(x, z, r + 1) > r && !overlap([x, z, x, z], CHURCH_BOX, r);
let WG = 0; // numéros des fenêtres (carreaux d'une fenêtre allumés ensemble la nuit)
// maison et parcelle L : de près (D, version lvl0 du modèle), de loin (S, version lvl1), de très loin (F : murs et toit)
function putLot(L, D, S, F, lvl0, lvl1) {
  const near = lvl0 === 'full', trash = builder(), lot = L.kind || L.plaza ? L : {...L, door:L.c, gate:0, front:4, back:4}, pal = palette(L.kind || 'ville', L.seed);
  if (L.kind) {
    const Y = hillY(L.X, L.Z), wg = WG; WG += 64;
    stamp(D, house(L.kind, L.v, lvl0, L.villa), L.X, Y, L.Z, L.fx, L.fz, L.sc, pal, wg);
    if (S) stamp(S, house(L.kind, L.v, lvl1, L.villa), L.X, Y, L.Z, L.fx, L.fz, L.sc, pal, wg);
    stamp(F, house(L.kind, L.v, 'block', L.villa), L.X, Y, L.Z, L.fx, L.fz, L.sc, pal, wg);
  }
  lotMeshes(lot, hillY, near ? D : trash, near ? S : D, lotClear, pal);
}
/** Clé 'îlot|groupe de rangs' (BLOCKS, rowGroup) d'un point. */
function blockOf(x, z) {
  let c = 0; while (c < COLS.length - 2 && COLS[c + 1] <= x) c++;
  const bi = BLOCKS.findIndex(([c0, c1]) => c >= c0 && c < c1), d = TOWN.front - z;
  let g = 0;
  for (const row of ROWS) if (d < row.d1) { g = row.kind === 'street' ? (row.k === undefined ? 0 : rowGroup({kind:'houses', k:row.k})) : rowGroup(row); break; }
  return bi + '|' + g;
}

// ---------- remplacement dans M ----------

const bounds = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { if (v[k] < lo[k]) lo[k] = v[k]; if (v[k] > hi[k]) hi[k] = v[k]; } return {lo, hi}; };
const center = (m) => { const {lo, hi} = bounds(m); return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]; };
/** Maillage d'origine de la ville (colline, arbres, villas) : derrière la rue, entre la falaise et le casino. */
export function isOldTown(m) {
  if (m.town) return false;
  const {lo, hi} = bounds(m);
  return lo[0] >= -1000.5 && hi[0] <= 60.5 && hi[2] <= -13.3;
}
/** Profondeur (m) du front de mer occupée par une villa et son jardinet, depuis le bord de l'avenue. */
export const VILLA_D = 16;
// lots de villas du front de mer (bord ouest, 14 m), hors des rues qui débouchent sur l'avenue (streets.js)
export const VILLA_LOTS = (() => {
  const out = [];
  for (let x = -990; x + 14 <= TOWN.x1 - 4; x += 14) {
    const blocked = roadHit(x, TOWN.front - VILLA_D, x + 14, TOWN.front, 0.2) || (x + 14 > CASINO.x0 - 1 && x < MANOR_LOT.x1); // rue, casino, manoir
    if (!blocked) out.push(x);
  }
  return out;
})();
/** Îlots de la colline : [c0, c1] (colonnes COLS[c0] à COLS[c1]), BLOCK.town colonnes dans la ville, BLOCK.wide ailleurs. */
export const BLOCKS = (() => {
  const out = [];
  for (let c = 0; c < COLS.length - 1;) {
    const t = isTown(COLS[c]), n = t ? BLOCK.town : BLOCK.wide; let e = c + 1;
    while (e < COLS.length - 1 && e - c < n && isTown(COLS[e]) === t) e++;
    out.push([c, e]); c = e;
  }
  return out;
})();

const built = new WeakMap(); // M -> maillages posés (la scène peut être créée plusieurs fois)

/** Remplace dans M la ville d'origine par la ville sur sa colline (voir l'en-tête) ; sans effet si c'est déjà fait.
 *  Renvoie les maillages posés dans M ; m.town : 'terrain', 'houses', 'gardens' (par îlot), 'villa' (détaillée) ;
 *  versions de loin dans m.lod : 'terrain-far', 'houses-far' et 'houses-row' (îlot), 'villas-far' et 'villas-block'
 *  (première villa de chaque groupe). */
export function buildTown(M) {
  if (built.has(M)) return built.get(M);
  let j = 0; for (const m of M) if (!isOldTown(m) && !isOldCasino(m)) M[j++] = m; M.length = j;
  const made = [];
  const put = (mesh, kind, o) => { Object.assign(mesh, {town:kind}, o); made.push(mesh); return mesh; };
  // casino : détaillé, simple, en blocs ; gardé au loin en vol (flyKeep)
  { const [d, s, f] = [2, 1, 0].map(casinoMesh), lodC = [CASINO.cx, 8, CASINO.cz + 4];
    Object.assign(s, {town:'casino-far', lodC, lodRole:'simple', lodNear:CASINO.near, lodFar:CASINO.far, flyKeep:true});
    Object.assign(f, {town:'casino-block', lodC, lodRole:'orig', lodFar:CASINO.far, flyKeep:true});
    put(d, 'casino', {lod:[s, f], lodC, lodRole:'detail', lodSimple:true, lodNear:CASINO.near, flyKeep:true}); }
  // manoir normand, après la rue à l'est du casino : mêmes trois versions
  { const [d, s, f] = [2, 1, 0].map(manorMesh), lodC = [64, 7, -24];
    Object.assign(s, {town:'manor-far', lodC, lodRole:'simple', lodNear:MANOR.near, lodFar:MANOR.far, flyKeep:true});
    Object.assign(f, {town:'manor-block', lodC, lodRole:'orig', lodFar:MANOR.far, flyKeep:true});
    put(d, 'manor', {lod:[s, f], lodC, lodRole:'detail', lodSimple:true, lodNear:MANOR.near, flyKeep:true}); }
  // rues réelles (streets.js) : chaussées, trottoirs et marquages, version de loin dans m.lod
  for (const m of streetMeshes(hillY)) { made.push(m); }
  // église Saint-Martin, à sa place réelle sur la plaine
  { const b = builder(); church(b, zOf(CHURCH.d)); put(b.mesh(), 'church', {flyKeep:true}); }
  // plaine par îlots : dalles détaillées de près, regroupées au loin ; parcelles et maisons détaillées (groupes de rangs
  // jusqu'à FULL_GROUP), simples, puis murs et toits ; arbres des terrains sans maison de près
  const byBlock = new Map();
  for (const L of townLots().lots) { const k = blockOf(L.c[0], L.c[1]); if (!byBlock.has(k)) byBlock.set(k, []); byBlock.get(k).push(L); }
  BLOCKS.forEach(([c0, c1], bi) => { for (let g = 0; g < GROUPS; g++) {
    const rows = ROWS.map((row, j) => ({row, j})).filter(({row}) => rowGroup(row) === g);
    const far = g >= FAR_GROUP, ts = terrainSimple(c0, c1, rows), lots = byBlock.get(bi + '|' + g) || [];
    const D = builder(), S = builder(), F = builder(), G = builder();
    populate(c0, c1, rows, D, S, F, G, far);
    let lodC;
    if (far) { lodC = center(ts); put(ts, 'terrain', {lodC, lodRole:'detail', lodSimple:false, lodFar:Infinity, plain:true}); }
    else { const td = terrainDetail(c0, c1, rows); lodC = center(td);
      Object.assign(ts, {town:'terrain-far', lodC, lodRole:'simple', lodNear:TERRAIN_LOD, lodFar:Infinity});
      put(td, 'terrain', {lod:[ts], lodC, lodRole:'detail', lodSimple:true, lodNear:TERRAIN_LOD, lodFar:Infinity}); }
    // maisons par paquets de parcelles voisines (cases de CHUNK mètres) : niveau de détail et sphère englobante serrés ;
    // arbres de l'îlot à part
    const emit = (D, S, F, c, simpleOnly) => {
      if (D.empty) return;
      if (simpleOnly) { // vu de loin seulement : version simple, puis murs et toits
        const f = Object.assign(F.mesh(), {town:'houses-row', lodC:c, lodRole:'orig', lodFar:HOUSE_FAR, flyKeep:true});
        put(D.mesh(), 'houses', {lod:[f].filter((m) => m.faces.length), lodC:c, lodRole:'detail', lodSimple:true, lodNear:HOUSE_FAR, flyKeep:true, plain:far});
        return;
      } // flyKeep : même un paquet d'une seule maison reste dessiné au loin (fly-list.js)
      const s = Object.assign(S.mesh(), {town:'houses-far', lodC:c, lodRole:'simple', lodNear:HOUSE_LOD, lodFar:HOUSE_FAR, flyKeep:true});
      const f = Object.assign(F.mesh(), {town:'houses-row', lodC:c, lodRole:'orig', lodFar:HOUSE_FAR, flyKeep:true});
      put(D.mesh(), 'houses', {lod:[s, f].filter((m) => m.faces.length), lodC:c, lodRole:'detail', lodSimple:true, lodNear:HOUSE_LOD, flyKeep:true});
    };
    emit(D, S, F, lodC, far);
    const chunks = new Map();
    for (const L of lots) { const k = Math.floor(L.c[0] / CHUNK) + ',' + Math.floor(L.c[1] / CHUNK); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(L); }
    for (const ch of chunks.values()) {
      const D2 = builder(), S2 = builder(), F2 = builder(), simpleOnly = g > FULL_GROUP;
      for (const L of ch) if (simpleOnly) putLot(L, D2, null, F2, 'simple'); else putLot(L, D2, S2, F2, 'full', 'simple');
      const cx = ch.reduce((s, L) => s + L.c[0], 0) / ch.length, cz = ch.reduce((s, L) => s + L.c[1], 0) / ch.length;
      emit(D2, S2, F2, [cx, hillY(cx, cz) + 4, cz], simpleOnly);
    }
    if (!far && !G.empty) put(G.mesh(), 'gardens', {lodC, lodRole:'detail', lodSimple:false, lodFar:GARDEN_FAR});
  } });
  // villas du front de mer, face à la mer, par groupes : détaillées (une par villa, jardinet compris), simples, murs et toits
  for (let a = 0; a < VILLA_LOTS.length; a += GROUP) {
    const far = builder(), block = builder(), dets = [];
    for (const xl of VILLA_LOTS.slice(a, a + GROUP)) { const d = builder(); putLot(villaLot(xl), d, far, block, 'full', 'simple'); dets.push(put(d.mesh(), 'villa')); }
    const farM = far.mesh(), lodC = center(farM);
    Object.assign(farM, {town:'villas-far', lodC, lodRole:'simple', lodNear:VILLA_NEAR, lodFar:VILLA_FAR});
    const blockM = Object.assign(block.mesh(), {town:'villas-block', lodC, lodRole:'orig', lodFar:VILLA_FAR});
    for (const d of dets) Object.assign(d, {lodC, lodRole:'detail', lodSimple:true, lodNear:VILLA_NEAR});
    dets[0].lod = [farM, blockM];
  }
  M.push(...made);
  built.set(M, made);
  return made;
}
/** Arrière-pays vu du drone (vue à 100 m, drone-view.js) : prés en grandes dalles derrière les terres du décor, qui
 *  s'arrêtent au bord du plateau des Vaches Noires (z = -300, à l'ouest de TOWN.x0), au sommet de la colline (derrière la
 *  ville) et au fond de la prairie de la côte est (z = -300) ; chaque colonne garde la hauteur du bord qu'elle prolonge,
 *  jusqu'à z = BACK_Z. Faces seam : dessinées avec le sol, avant tout le reste (fly-render.js) ; dans le brouillard au loin. */
export const BACK_Z = -5000;
export function backLand() {
  const verts = [], faces = [], E = EAST_COAST, top = TOWN.front - TOWN.depth;
  const west = (x) => -2.5 + 1.08 * (cliffTop(x) + 2.5); // plateau des falaises (dernier rang du profil de coast.js)
  const east = (x) => (x < E.trouville[0] ? 0 : 60 * Math.min(1, (x - E.trouville[0]) / 60)); // prairie, coteau de Trouville
  const xs = [];
  for (let x = CLIFF.x1; x < -1600; x += 600) xs.push(x);
  for (let x = -1600; x < TOWN.x0; x += 180) xs.push(x);
  for (let x = TOWN.x0; x < TOWN.xEnd; x += 100) xs.push(x);
  for (let x = TOWN.xEnd; x < E.x1 + 2000; x += 400) xs.push(x);
  xs.push(E.x1 + 2000);
  for (let i = 0; i < xs.length - 1; i++) {
    const xa = xs[i], xb = xs[i + 1], xm = (xa + xb) / 2;
    const [z0, y] = xm < TOWN.x0 ? [-300, west] : xm < TOWN.xEnd ? [top, (x) => hillY(x, top)] : [-300, east];
    const zs = [z0, z0 - 200, z0 - 600, z0 - 1500, BACK_Z];
    for (let j = 0; j < zs.length - 1; j++) {
      const k = verts.length;
      verts.push([xa, y(xa), zs[j]], [xb, y(xb), zs[j]], [xb, y(xb), zs[j + 1]], [xa, y(xa), zs[j + 1]]);
      faces.push({i:[k, k + 1, k + 2, k + 3], c:(i + j) % 2 ? '#5b8344' : '#557d40', seam:true});
    }
  }
  return {verts, faces};
}
/** Distance (m) à la caméra du drone au-delà de laquelle les villas passent en version simple. */
export const TOWN_LOD = LOD_FAR;
