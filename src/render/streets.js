// Rues de Villers-sur-Mer d'après le plan réel (villers-streets.js, © contributeurs OpenStreetMap, ODbL) :
// - index des chaussées (segments, demi-largeur trottoirs compris) pour poser maisons, villas et arbres hors des rues
//   (roadHit, roadDist) ;
// - maillages des rues par carreaux de TILE mètres (streetMeshes) : trottoirs clairs (couche 1), chaussée en bitume
//   (couche 2), raccords ronds aux coudes et aux carrefours, marquages (couche 3) : ligne médiane tiretée des rues
//   principales, passages piétons au débouché sur l'avenue du front de mer ; version de loin (chaussée seule, trottoirs
//   compris) au-delà de STREET_LOD mètres (lodHidden de decor.js) ;
// - avenue du front de mer vue du drone (avenueMeshes, vol seulement : la vue de jeu garde le décor d'origine) : trottoir
//   clair, ligne médiane, passages piétons devant le stand et au débouché des rues.
// Couches (face.layer, fly-render.js) : dessinées après le sol (faces under et seam), avant tout ce qui est posé dessus,
// dans l'ordre des couches. Repère : x vers l'est le long de la digue, z vers la mer, sol de la ville en hillY.
import { STREETS, KIND, PROJ } from './villers-streets.js';

/** Largeur des trottoirs (m), carreaux des maillages (m), distance (m) de la version de loin, longueur (m) des tronçons. */
export const SIDEWALK = 1.6, TILE = 160, STREET_LOD = 260, SPAN = 24;
/** Couleurs : bitume des rues principales et des autres, trottoirs, rue piétonne, marquages. */
export const ROAD_C = {main:'#6c6e72', road:'#7f8186', walk:'#cfcabe', ped:'#c9b9a0', mark:'#f1f0ea'};
const MAIN = new Set(['P', 'S']);
/** Bord côté ville de l'avenue du front de mer (décor d'origine : chaussée de z −14 à −8, trottoir jusqu'à −2,4). */
export const AVENUE = {z0:-14, z1:-8, z2:-2.4, x0:-1000, x1:60};

/** Coordonnées du jeu [x, z] d'un point réel (lat, lon) : projection de tools/villers-streets.js (gameOf). */
export function toGame(lat, lon) {
  const x = (lon - PROJ.lon0) * PROJ.kx, y = (lat - PROJ.lat0) * PROJ.ky, c = Math.cos(PROJ.angle), s = Math.sin(PROJ.angle);
  const u = x * c + y * s, t = -x * s + y * c, [a, b, q] = PROJ.coef;
  return [u + PROJ.X0, PROJ.Z0 + t - (a + b * u + q * u * u)];
}
/** Tracés : [{k (type), name, pts [[x, z]], w (chaussée), hw (demi-largeur trottoirs compris)}]. */
export const WAYS = STREETS.map((r) => {
  const pts = []; for (let i = 2; i < r.length; i += 2) pts.push([r[i], r[i + 1]]);
  const [w, side] = KIND[r[0]];
  return {k:r[0], name:r[1], pts, w, hw:w / 2 + (side ? SIDEWALK : 0)};
});
/** Segments [ax, az, bx, bz, hw] de toutes les rues. */
export const SEGS = WAYS.flatMap((w) => w.pts.slice(1).map((p, i) => [w.pts[i][0], w.pts[i][1], p[0], p[1], w.hw]));

// index par cases de CELL mètres : segments dont la bande touche la case
const CELL = 24, index = new Map();
const key = (i, j) => i * 100003 + j;
for (let s = 0; s < SEGS.length; s++) {
  const [ax, az, bx, bz, hw] = SEGS[s];
  for (let i = Math.floor((Math.min(ax, bx) - hw) / CELL); i <= Math.floor((Math.max(ax, bx) + hw) / CELL); i++)
    for (let j = Math.floor((Math.min(az, bz) - hw) / CELL); j <= Math.floor((Math.max(az, bz) + hw) / CELL); j++) {
      const k = key(i, j); if (!index.has(k)) index.set(k, []); index.get(k).push(s);
    }
}
function near(x0, z0, x1, z1) {
  const out = new Set();
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++)
    for (const s of index.get(key(i, j)) || []) out.add(s);
  return out;
}
// distance du point (x, z) au segment
function segDist(x, z, s) {
  const [ax, az, bx, bz] = SEGS[s], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** Distance (m) du point (x, z) au bord de la rue la plus proche (négative sur une rue), dans un rayon de r mètres
 *  (r si aucune rue plus près). */
export function roadDist(x, z, r = 40) {
  let d = r;
  for (const s of near(x - r, z - r, x + r, z + r)) d = Math.min(d, segDist(x, z, s) - SEGS[s][4]);
  return d;
}
/** Point le plus proche de (x, z) sur l'axe d'une rue, dans un rayon de r mètres : {x, z, d (distance au bord), s
 *  (segment)} ; null si aucune rue. */
export function nearestRoad(x, z, r = 40) {
  let best = null;
  for (const s of near(x - r, z - r, x + r, z + r)) {
    const [ax, az, bx, bz, hw] = SEGS[s], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0, px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz) - hw;
    if (d < r && (!best || d < best.d)) best = {x:px, z:pz, d, s};
  }
  return best;
}
// distance d'un segment à un rectangle (0 s'il le traverse)
function segRect(s, x0, z0, x1, z1) {
  const [ax, az, bx, bz] = SEGS[s];
  const inside = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  if (inside(ax, az) || inside(bx, bz)) return 0;
  const cross = (p, q, r, t) => { // segments pq et rt se coupent
    const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    return o(p, q, r) !== o(p, q, t) && o(r, t, p) !== o(r, t, q);
  };
  const A = [ax, az], B = [bx, bz], C = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  for (let k = 0; k < 4; k++) if (cross(A, B, C[k], C[(k + 1) % 4])) return 0;
  let d = Infinity;
  for (const [x, z] of C) d = Math.min(d, segDist(x, z, s));
  const box = (x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  return Math.min(d, box(ax, az), box(bx, bz));
}
/** Vrai si le rectangle [x0, x1] × [z0, z1] (agrandi de margin mètres) touche une rue, trottoirs compris. */
export function roadHit(x0, z0, x1, z1, margin = 0) {
  if (x0 > x1) [x0, x1] = [x1, x0];
  if (z0 > z1) [z0, z1] = [z1, z0];
  for (const s of near(x0 - margin - 12, z0 - margin - 12, x1 + margin + 12, z1 + margin + 12))
    if (segRect(s, x0, z0, x1, z1) < SEGS[s][4] + margin) return true;
  return false;
}

// ---------- maillages ----------

function quadOf(a, b, hw) { // bande de demi-largeur hw le long du segment ab (sol en y)
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * hw, nz = dx / l * hw;
  return [[a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz], [b[0] - nx, b[1], b[2] - nz], [a[0] - nx, a[1], a[2] - nz]];
}
const disc = (p, r, n) => Array.from({length:n}, (_, k) => [p[0] + Math.cos(k * 2 * Math.PI / n) * r, p[1], p[2] + Math.sin(k * 2 * Math.PI / n) * r]);

/** Maillages des rues ; ground(x, z) : hauteur du sol. Un maillage détaillé par carreau de TILE mètres (lodRole 'detail',
 *  version de loin dans m.lod), centre lodC ; m.town = 'streets'. */
export function streetMeshes(ground) {
  const tiles = new Map(), Y = 0.03;
  const tileOf = (x, z) => { const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    if (!tiles.has(k)) tiles.set(k, {d:{verts:[], faces:[]}, f:{verts:[], faces:[]}}); return tiles.get(k); };
  // chaque sommet posé sur le sol (relief de l'ouest : pente vers les Vaches Noires)
  const put = (m, pts, c, layer) => { const o = m.verts.length; m.verts.push(...pts.map((v) => [v[0], ground(v[0], v[2]) + Y, v[2]])); m.faces.push({i:pts.map((_, k) => o + k), c, layer}); };
  const P = (x, z) => [x, ground(x, z) + Y, z];
  for (const w of WAYS) {
    const main = MAIN.has(w.k), asphalt = w.k === 'W' ? ROAD_C.ped : main ? ROAD_C.main : ROAD_C.road, side = w.hw > w.w / 2;
    w.pts.forEach((p, i) => { // raccords ronds : coudes et bouts (carrefours)
      const t = tileOf(p[0], p[1]), q = P(p[0], p[1]);
      if (side) put(t.d, disc(q, w.hw, 8), ROAD_C.walk, 1);
      put(t.d, disc(q, w.w / 2, 8), asphalt, 2);
      if (i > 0 && i < w.pts.length - 1) put(t.f, disc(q, w.hw, 6), asphalt, 2);
    });
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i], b = w.pts[i + 1], t = tileOf((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let k = 0, n = Math.ceil(l / SPAN); k < n; k++) { // tronçons de SPAN mètres au plus, qui suivent le sol
        const A = P(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n), B = P(a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n);
        if (side) put(t.d, quadOf(A, B, w.hw), ROAD_C.walk, 1);
        put(t.d, quadOf(A, B, w.w / 2), asphalt, 2);
        put(t.f, quadOf(A, B, w.hw), asphalt, 2);
      }
      if (main) for (let s = 2; s + 3 <= l - 2; s += 9) { // ligne médiane tiretée : 3 m de trait, 6 m d'espace
        const u = s / l, v = (s + 3) / l, p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], q = [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
        put(t.d, quadOf(P(p[0], p[1]), P(q[0], q[1]), 0.1), ROAD_C.mark, 3);
      }
    }
    // passage piéton au débouché sur l'avenue du front de mer (bout de la rue au bord de l'avenue)
    for (const [e, f] of [[0, 1], [w.pts.length - 1, w.pts.length - 2]]) {
      const a = w.pts[e], b = w.pts[f];
      if (a[1] < AVENUE.z0 - 0.5 || w.k === 'W') continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 8) continue;
      const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, t = tileOf(a[0], a[1]);
      zebra(t.d, P, [a[0] + ux * 2.2, a[1] + uz * 2.2], [ux, uz], w.w, 3);
    }
  }
  const out = [];
  for (const {d, f} of tiles.values()) {
    if (!d.faces.length) continue;
    const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
    for (const v of d.verts) { lo[0] = Math.min(lo[0], v[0]); hi[0] = Math.max(hi[0], v[0]); lo[1] = Math.min(lo[1], v[2]); hi[1] = Math.max(hi[1], v[2]); }
    const lodC = [(lo[0] + hi[0]) / 2, 0, (lo[1] + hi[1]) / 2];
    Object.assign(f, {town:'streets-far', lodC, lodRole:'simple', lodNear:STREET_LOD, lodFar:Infinity, flyKeep:true});
    out.push(Object.assign(d, {town:'streets', lod:[f], lodC, lodRole:'detail', lodSimple:true, lodNear:STREET_LOD, flyKeep:true}));
  }
  return out;
}
// passage piéton : bandes de 0,5 m parallèles à la rue (direction u), tous les mètres, sur la largeur w, longues de len
function zebra(m, P, c, u, w, len) {
  const nx = -u[1], nz = u[0], n = Math.floor((w - 0.6) / 1.0);
  for (let k = 0; k < n; k++) {
    const o = -((n - 1) * 1.0) / 2 + k * 1.0, x = c[0] + nx * o, z = c[1] + nz * o, h = len / 2, e = 0.25;
    const pts = [[x - u[0] * h - nx * e, z - u[1] * h - nz * e], [x + u[0] * h - nx * e, z + u[1] * h - nz * e], [x + u[0] * h + nx * e, z + u[1] * h + nz * e], [x - u[0] * h + nx * e, z - u[1] * h + nz * e]];
    const o2 = m.verts.length; m.verts.push(...pts.map(([px, pz]) => P(px, pz))); m.faces.push({i:[0, 1, 2, 3].map((j) => o2 + j), c:ROAD_C.mark, layer:3});
  }
}

/** Avenue du front de mer vue du drone : trottoir côté digue éclairci, ligne médiane tiretée, passages piétons devant le
 *  stand (standX) et au débouché de chaque rue ; par tronçons de TILE mètres (même niveau de détail que les rues). */
export function avenueMeshes(standX = 0) {
  const out = [], Y = 0.02, zc = (AVENUE.z0 + AVENUE.z1) / 2;
  const mouths = new Set([standX]);
  for (const w of WAYS) for (const p of [w.pts[0], w.pts[w.pts.length - 1]]) if (p[1] >= AVENUE.z0 - 0.5 && w.k !== 'W') mouths.add(Math.round(p[0]));
  for (let x0 = AVENUE.x0; x0 < AVENUE.x1; x0 += TILE) {
    const x1 = Math.min(AVENUE.x1, x0 + TILE), m = {verts:[], faces:[]};
    const put = (pts, c, layer) => { const o = m.verts.length; m.verts.push(...pts); m.faces.push({i:pts.map((_, k) => o + k), c, layer}); };
    put([[x0, Y, AVENUE.z1], [x1, Y, AVENUE.z1], [x1, Y, AVENUE.z2], [x0, Y, AVENUE.z2]], ROAD_C.walk, 1);
    for (let x = x0 + 2; x + 3 <= x1; x += 9) {
      if ([...mouths].some((c) => Math.abs(x + 1.5 - c) < 6)) continue;
      put([[x, Y, zc - 0.1], [x + 3, Y, zc - 0.1], [x + 3, Y, zc + 0.1], [x, Y, zc + 0.1]], ROAD_C.mark, 3);
    }
    for (const c of mouths) if (c >= x0 && c < x1) zebra(m, (x, z) => [x, Y, z], [c, zc], [1, 0], AVENUE.z1 - AVENUE.z0, 4);
    const lodC = [(x0 + x1) / 2, 0, zc];
    out.push(Object.assign(m, {town:'avenue', lodC, lodRole:'detail', lodSimple:false, lodFar:STREET_LOD + 200, flyKeep:true}));
  }
  return out;
}
