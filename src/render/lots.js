// Parcelles de Villers le long des rues réelles (streets.js, d'après OpenStreetMap) : de chaque côté de chaque tronçon,
// des terrains de 12 à 18 m de façade sur 18 à 30 m de fond, alignés sur la rue, hors des chaussées et des trottoirs,
// sans chevauchement (rectangles orientés). La maison de chaque parcelle (town.js) regarde sa rue. Pur : testable.
import { WAYS, roadDist, nearestRoad } from './streets.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Marge (m) entre une parcelle et le bord d'une rue (trottoir compris). */
export const LOT_MARGIN = 0.5;

// rectangle orienté {c, u, n, w, d} : centre, axe le long de la rue, axe vers le fond, largeur, profondeur
export const corners = (L, grow = 0) => {
  const a = L.w / 2 + grow, e = L.d / 2 + grow;
  return [[-a, -e], [a, -e], [a, e], [-a, e]].map(([p, q]) => [L.c[0] + L.u[0] * p + L.n[0] * q, L.c[1] + L.u[1] * p + L.n[1] * q]);
};
/** Vrai si deux rectangles orientés se chevauchent (axes séparateurs). */
export function overlaps(A, B, m = 0) {
  const ca = corners(A, m / 2), cb = corners(B, m / 2);
  for (const ax of [A.u, A.n, B.u, B.n]) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const p of ca) { const t = p[0] * ax[0] + p[1] * ax[1]; a0 = Math.min(a0, t); a1 = Math.max(a1, t); }
    for (const p of cb) { const t = p[0] * ax[0] + p[1] * ax[1]; b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
    if (a1 <= b0 || b1 <= a0) return false;
  }
  return true;
}
/** Vrai si le point (x, z) est dans le rectangle orienté L (agrandi de m). */
export function inside(L, x, z, m = 0) {
  const dx = x - L.c[0], dz = z - L.c[1];
  return Math.abs(dx * L.u[0] + dz * L.u[1]) <= L.w / 2 + m && Math.abs(dx * L.n[0] + dz * L.n[1]) <= L.d / 2 + m;
}
// hors des rues : bords échantillonnés tous les 2 m et centre
function offRoad(L) {
  const cs = corners(L);
  for (let i = 0; i < 4; i++) {
    const [p, q] = [cs[i], cs[(i + 1) % 4]], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2));
    for (let k = 0; k < n; k++) { const t = k / n; if (roadDist(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 6) < LOT_MARGIN) return false; }
  }
  return roadDist(L.c[0], L.c[1], 30) > LOT_MARGIN;
}

/** Index des parcelles par cases de 32 m. */
export function lotIndex(lots) {
  const CELL = 32, g = new Map(), key = (i, j) => i * 100003 + j;
  const add = (L) => { const cs = corners(L); const xs = cs.map((p) => p[0]), zs = cs.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) {
      const k = key(i, j); if (!g.has(k)) g.set(k, []); g.get(k).push(L); } };
  for (const L of lots) add(L);
  const near = (x, z) => g.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
  return {add, near, at:(x, z, m = 0) => near(x, z).find((L) => inside(L, x, z, m)) || null,
    hits:(L, m = 0) => { const cs = corners(L, m + 4); const seen = new Set();
      for (const [x, z] of [...cs, L.c]) for (const o of near(x, z)) { if (seen.has(o)) continue; seen.add(o); if (overlaps(L, o, m)) return true; }
      return false; }};
}

/** Parcelles le long des rues : ok(L) dit si la parcelle est permise (emprise de la ville, église…), size(L, h) donne sa
 *  façade et son fond [w, d] (h : tirage de 0 à 1). Parcourues dans l'ordre du plan (rues principales d'abord). */
export function layoutLots(ok, size) {
  const lots = [], idx = lotIndex([]);
  const ways = WAYS.map((w, i) => ({w, i})).filter(({w}) => w.k !== 'W').sort((a, b) => (a.w.k === 'S' ? 0 : 1) - (b.w.k === 'S' ? 0 : 1));
  for (const {w, i: wi} of ways) for (let s = 0; s < w.pts.length - 1; s++) {
    const a = w.pts[s], b = w.pts[s + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 10) continue;
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (const side of [1, -1]) {
      const n = [-u[1] * side, u[0] * side];
      for (let t = 1; t < l - 6;) {
        const seed = wi * 1013 + s * 37 + (side > 0 ? 0 : 19) + Math.round(t) * 0.37, h = (k) => hash(seed + k * 7.7);
        let [lw, ld] = size({c:a, n, u}, h(1), h(2));
        lw = Math.min(lw, l - t); if (lw < 10) break;
        let placed = null;
        for (const dd of [ld, ld * 0.75, ld * 0.55]) {
          if (dd < 13) break;
          const off = w.hw + LOT_MARGIN + 0.2 + dd / 2, L = {c:[a[0] + u[0] * (t + lw / 2) + n[0] * off, a[1] + u[1] * (t + lw / 2) + n[1] * off], u:side > 0 ? u : [-u[0], -u[1]], n, w:lw, d:dd, seed, way:wi};
          if (ok(L) && !idx.hits(L, 0.1) && offRoad(L)) { placed = L; break; }
        }
        if (placed) { lots.push(placed); idx.add(placed); t += lw; } else t += 3;
      }
    }
  }
  return lots;
}

/** Cœurs d'îlots : parcelles ajoutées sur une grille de step mètres (box [x0, z0, x1, z1]) là où il reste de la place,
 *  tournées vers la rue la plus proche (à moins de 60 m), sinon vers la mer ; marquées inner. */
export function fillLots(lots, ok, size, box, step = 12) {
  const idx = lotIndex(lots), out = [];
  for (let z = box[3] - step / 2; z > box[1]; z -= step) for (let x = box[0] + step / 2; x < box[2]; x += step) {
    const seed = Math.round(x * 3.1) * 7919 + Math.round(z * 1.7), h = (k) => hash(seed + k * 3.3), c = [x + (h(1) - 0.5) * 4, z + (h(2) - 0.5) * 4];
    if (idx.at(c[0], c[1], 5)) continue; // déjà pris
    const r = nearestRoad(c[0], c[1], 60);
    if (r && r.d < 6) continue;
    let n = [0, -1];
    if (r) { const dx = c[0] - r.x, dz = c[1] - r.z, l = Math.hypot(dx, dz); if (l > 1e-6) n = [dx / l, dz / l]; }
    const u = [-n[1], n[0]], [w, d] = size({c, n, u}, h(3), h(4));
    for (const [ww, dd] of [[w, d], [w, d * 0.75], [12, 14]]) {
      const L = {c, u, n, w:ww, d:dd, seed, inner:true};
      if (ok(L) && !idx.hits(L, 0.1) && offRoad(L)) { out.push(L); idx.add(L); break; }
    }
  }
  return out;
}
