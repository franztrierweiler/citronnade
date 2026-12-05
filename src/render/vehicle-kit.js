// Outils communs des véhicules 3D (colibri.js, oldcars.js, moto3d.js, bike3d.js, icecart.js, circus-van.js) : pose et
// placement dans le monde, roues qui tournent, tubes, carreaux de flanc découpés, peintures dans le plan d'une face
// (logos, chauffeur derrière une vitre : sprites en perspective, comme l'inscription du camion de M. Ranvel, truck.js).
// Pur : maillages au format du moteur ({verts, faces:[{i, c, ci, e}]}) construits sans les globaux des moteurs.
// Repère local d'un véhicule : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID, y vers le haut.
import { builder } from './mesh-kit.js';

/** Pose : centre (x, z), sens de marche dir (+1 vers +x, −1 vers −x), angle des roues de rayon wr (roulement sans glisser). */
export function vehiclePose(x, dir, z, wr) {
  return {x, y:0, z, dir: dir < 0 ? -1 : 1, yaw: dir < 0 ? Math.PI : 0, roll: -x * (dir < 0 ? -1 : 1) / wr};
}

/** Placement d'un maillage local à la pose p, autour du pivot (centre du véhicule au sol) ; rz : rotation des roues autour de
 *  c (dans le plan x-y), avant le lacet. Même convention que T.transform. */
export function place(m, p, pivot, rz = 0, c = null) {
  const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), cz = Math.cos(rz), sz = Math.sin(rz);
  return {faces:m.faces, verts:m.verts.map(([x, y, z]) => {
    if (rz && c) { const dx = x - c[0], dy = y - c[1]; x = c[0] + dx * cz - dy * sz; y = c[1] + dx * sz + dy * cz; }
    const a = x - pivot[0], bz = z - pivot[2];
    return [p.x + a * cy + bz * sy, p.y + y, p.z - a * sy + bz * cy];
  })};
}
/** Point local → monde. */
export const placePt = (p, pivot, pt) => place({verts:[pt], faces:[]}, p, pivot).verts[0];
/** Flanc tourné vers la caméra : 'W' (z = WID) ou '0' (z = 0). */
export const sideTowards = (p, camPos) => (Math.sin(p.yaw) * (camPos[0] - p.x) + Math.cos(p.yaw) * (camPos[2] - p.z) > 0 ? 'W' : '0');
/** L'avant regarde-t-il la caméra ? */
export const frontTowards = (p, camPos) => Math.cos(p.yaw) * (camPos[0] - p.x) - Math.sin(p.yaw) * (camPos[2] - p.z) > 0;

/** Polygone (x, y) coupé entre les verticales x = a et x = b (Sutherland-Hodgman). */
export function clipX(pts, a, b) {
  const cut = (P, keep, X) => { const out = [];
    for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length], ip = keep(p[0]), iq = keep(q[0]);
      if (ip) out.push(p);
      if (ip !== iq) { const t = (X - p[0]) / (q[0] - p[0]); out.push([X, p[1] + (q[1] - p[1]) * t]); } }
    return out; };
  return cut(cut(pts, (x) => x >= a, a), (x) => x <= b, b);
}
/** Carreaux coplanaires d'un flanc : le contour pts (x, y) découpé en bandes verticales [a, b, couleur], dans le plan z = zz. */
export function sideTiles(b, pts, cuts, zz, ci) {
  let n = 0;
  for (const [a, c, col] of cuts) { const P = clipX(pts, a, c); if (P.length >= 3) { b.f(P.map(([x, y]) => [x, y, zz]), col, ci); n++; } }
  return n;
}
/** Bandes du dessus d'un contour (x, y) entre z0 et z1 : un quadrilatère par arête ; color(k) donne la couleur de l'arête k
 *  (null : omise). Le dessus d'une carrosserie bombée (capot, toit, malle). */
export function topStrips(b, pts, z0, z1, color, ci) {
  for (let k = 0; k + 1 < pts.length; k++) { const c = color(k); if (!c) continue;
    const [p, q] = [pts[k], pts[k + 1]]; b.f([[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]], c, ci); }
}
/** Prisme d'axe z : contour pts (x, y) quelconque (convexe ou non), de z0 à z1. color(k) : couleur de la bande de l'arête k,
 *  ou liste [[za, zb, c], …] (vitre entre deux montants), ou null (omise). caps : couleur des deux faces planes, ou false.
 *  Chaque face reçoit son propre point intérieur (ci) : la face cachée est bien celle qui tourne le dos à la caméra. */
export function prismZ(b, pts, z0, z1, color, caps = false) {
  let area = 0; for (let k = 0; k < pts.length; k++) { const p = pts[k], q = pts[(k + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }
  const s = area > 0 ? 1 : -1, col = typeof color === 'function' ? color : () => color;
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k], q = pts[(k + 1) % pts.length], c = col(k); if (!c) continue;
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); if (L < 1e-6) continue;
    const nx = s * dy / L, ny = -s * dx / L, mx = (p[0] + q[0]) / 2 - nx * 0.01, my = (p[1] + q[1]) / 2 - ny * 0.01;   // normale extérieure
    for (const [za, zb, cc] of (Array.isArray(c) ? c : [[z0, z1, c]])) {
      const ci = b.v([mx, my, (za + zb) / 2]);
      b.faces.push({i:[[p[0], p[1], za], [q[0], q[1], za], [q[0], q[1], zb], [p[0], p[1], zb]].map(b.v), c:cc, ci});
    }
  }
  if (caps) { const [cx, cy] = pts[0];
    for (const [zz, dz] of [[z0, 0.01], [z1, -0.01]]) { const ci = b.v([cx, cy, zz + dz]); b.faces.push({i:pts.map(([x, y]) => b.v([x, y, zz])), c:caps, ci}); } }
}
/** Point intérieur d'un plan z = zz, côté intérieur dz (pour les carreaux d'un flanc). */
export const inner = (b, zz, dz) => b.v([0, 0.5, zz + dz]);
/** Passage de roue : arc de rayon r autour de l'essieu (ax, wr), du bas de caisse (y = sill) côté avant à l'autre, par le haut
 *  (x décroissant) ; à placer dans le contour d'un flanc parcouru de l'avant vers l'arrière par le bas. */
export function archBottom(ax, wr, r, sill, n = 8) {
  const t0 = Math.asin(Math.max(-1, Math.min(1, (sill - wr) / r))), out = [];
  for (let k = 0; k <= n; k++) { const t = t0 + (Math.PI - 2 * t0) * k / n; out.push([ax + r * Math.cos(t), wr + r * Math.sin(t)]); }
  return out;
}
/** Cylindre d'axe x (phare, pot d'échappement, réservoir) : de x0 à x1, centre (cy, cz), rayon r, n pans ; fond avant. */
export function cylX(b, x0, x1, cy, cz, r, n, c, cap = c, e = false) {
  const o = b.verts.length;
  for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; b.verts.push([x0, cy + Math.cos(a) * r, cz + Math.sin(a) * r], [x1, cy + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  b.verts.push([(x0 + x1) / 2, cy, cz]); const ci = o + 2 * n;
  for (let k = 0; k < n; k++) { const p = o + 2 * k, q = o + 2 * ((k + 1) % n); b.faces.push({i:[p, q, q + 1, p + 1], c, ci}); }
  const f = {i:Array.from({length:n}, (_, k) => o + 2 * k + 1), c:cap, ci}; if (e) f.e = true; b.faces.push(f);
  b.faces.push({i:Array.from({length:n}, (_, k) => o + 2 * (n - 1 - k)), c, ci});
  return ci;
}
/** Tube de section carrée (côté w) entre deux points : cadre de vélo, fourche, guidon, brancard. */
export function tube(b, p0, p1, w, c) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...d) || 1, u = d.map((v) => v / L);
  // deux vecteurs orthogonaux à l'axe
  const ref = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  let a = [u[1] * ref[2] - u[2] * ref[1], u[2] * ref[0] - u[0] * ref[2], u[0] * ref[1] - u[1] * ref[0]];
  const la = Math.hypot(...a); a = a.map((v) => v / la * w / 2);
  const bb = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
  const o = b.verts.length, corner = (s, t) => [a[0] * s + bb[0] * t, a[1] * s + bb[1] * t, a[2] * s + bb[2] * t];
  const cs = [corner(1, 1), corner(-1, 1), corner(-1, -1), corner(1, -1)];
  for (const P of [p0, p1]) for (const q of cs) b.verts.push([P[0] + q[0], P[1] + q[1], P[2] + q[2]]);
  b.verts.push([(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2]);
  for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; b.faces.push({i:[o + k, o + k2, o + 4 + k2, o + 4 + k], c, ci:o + 8}); }
}

/** Roue de voiture : pneu (bande de roulement et flanc, fixes) et jante à branches (qui tourne autour de [wx, wr]).
 *  zo : face extérieure, zi : face intérieure. o : {n, tyre, side, rimR, hubR, rim, hole, hub, spokes, white (flanc blanc)}. */
export function carWheel(wx, wr, zo, zi, o = {}) {
  const n = o.n ?? 12, rimR = o.rimR ?? wr * 0.64, hubR = o.hubR ?? wr * 0.22, spokes = o.spokes ?? 5;
  const t = builder(), c = t.v([wx, wr, (zo + zi) / 2]), ring = (r, k, z) => [wx + r * Math.cos(k / n * 2 * Math.PI), wr + r * Math.sin(k / n * 2 * Math.PI), z];
  for (let k = 0; k < n; k++) {
    t.f([ring(wr, k, zo), ring(wr, k + 1, zo), ring(wr, k + 1, zi), ring(wr, k, zi)], o.tyre ?? '#1b1c20', c);
    if (o.white) { const rw = (wr + rimR) / 2;
      t.f([ring(wr, k, zo), ring(wr, k + 1, zo), ring(rw + 0.02, k + 1, zo), ring(rw + 0.02, k, zo)], o.side ?? '#25262b', c);
      t.f([ring(rw + 0.02, k, zo), ring(rw + 0.02, k + 1, zo), ring(rimR, k + 1, zo), ring(rimR, k, zo)], '#ecebe4', c);
    } else t.f([ring(wr, k, zo), ring(wr, k + 1, zo), ring(rimR, k + 1, zo), ring(rimR, k, zo)], o.side ?? '#25262b', c);
  }
  const r = builder(), rc = r.v([wx, wr, (zo + zi) / 2]), m = spokes * 2, pt = (rad, k) => [wx + rad * Math.cos(k / m * 2 * Math.PI), wr + rad * Math.sin(k / m * 2 * Math.PI), zo];
  for (let k = 0; k < m; k++) {
    r.f([pt(rimR * 0.86, k), pt(rimR * 0.86, k + 1), pt(rimR, k + 1), pt(rimR, k)], o.rim ?? '#d2d6da', rc);
    r.f([pt(hubR, k), pt(hubR, k + 1), pt(rimR * 0.86, k + 1), pt(rimR * 0.86, k)], k % 2 ? (o.hole ?? '#3c4147') : (o.rim ?? '#d2d6da'), rc);
  }
  r.f(Array.from({length:m}, (_, k) => pt(hubR, k)), o.hub ?? '#8a9096', rc);
  return {tyre:t.mesh(), rim:r.mesh(), cx:wx, cy:wr, lite:() => carWheel(wx, wr, zo, zi, {...o, n:8, spokes:Math.min(spokes, 2), white:false})};
}
/** Roue fine de deux-roues dans le plan z = zc : pneu (anneau vu des deux côtés, fixe), jante et rayons qui tournent. */
export function thinWheel(wx, wr, zc, o = {}) {
  const n = o.n ?? 14, tw = o.tyreW ?? 0.04, half = o.width ?? 0.03, ring = (r, k, z) => [wx + r * Math.cos(k / n * 2 * Math.PI), wr + r * Math.sin(k / n * 2 * Math.PI), z];
  const t = builder(), c = t.v([wx, wr, zc]);
  for (let k = 0; k < n; k++) {
    t.f([ring(wr, k, zc - half), ring(wr, k + 1, zc - half), ring(wr, k + 1, zc + half), ring(wr, k, zc + half)], o.tyre ?? '#1d1d20', c); // roulement
    for (const z of [zc - half, zc + half]) t.f([ring(wr, k, z), ring(wr, k + 1, z), ring(wr - tw, k + 1, z), ring(wr - tw, k, z)], o.tyre ?? '#1d1d20'); // flancs
  }
  const r = builder(), rr = wr - tw, sp = o.spokes ?? 8, sw = o.spokeW ?? 0.012;
  for (let k = 0; k < n; k++) for (const z of [zc - half * 0.6, zc + half * 0.6])
    r.f([ring(rr, k, z), ring(rr, k + 1, z), ring(rr - 0.025, k + 1, z), ring(rr - 0.025, k, z)], o.rim ?? '#b8bec4');      // jante
  for (let k = 0; k < sp; k++) { const a = k * Math.PI / sp, ca = Math.cos(a), sa = Math.sin(a), R = rr - 0.02;
    r.f([[wx - R * ca - sw * sa, wr - R * sa + sw * ca, zc], [wx + R * ca - sw * sa, wr + R * sa + sw * ca, zc],
      [wx + R * ca + sw * sa, wr + R * sa - sw * ca, zc], [wx - R * ca + sw * sa, wr - R * sa - sw * ca, zc]], o.spoke ?? '#9aa1a8'); } // rayons
  if (o.hubR) { const m = 8; r.f(Array.from({length:m}, (_, k) => [wx + o.hubR * Math.cos(k / m * 2 * Math.PI), wr + o.hubR * Math.sin(k / m * 2 * Math.PI), zc + half * 0.7]), o.hub ?? '#5a5f66'); }
  return {tyre:t.mesh(), rim:r.mesh(), cx:wx, cy:wr, lite:() => thinWheel(wx, wr, zc, {...o, n:8, spokes:3})};
}

/** Ombre au sol (rectangle sombre). */
export const groundShadow = (x0, x1, z0, z1, c = '#6a3a34') => ({verts:[[x0, 0.012, z0], [x1, 0.012, z0], [x1, 0.012, z1], [x0, 0.012, z1]], faces:[{i:[0, 1, 2, 3], c}]});

/** Aire d'une face (polygone plan). */
export function faceArea(m, f) {
  let x = 0, y = 0, z = 0; const P = f.i.map((k) => m.verts[k]);
  for (let k = 1; k + 1 < P.length; k++) { const a = P[0], b = P[k], c = P[k + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    x += u[1] * v[2] - u[2] * v[1]; y += u[2] * v[0] - u[0] * v[2]; z += u[0] * v[1] - u[1] * v[0]; }
  return Math.hypot(x, y, z) / 2;
}
const thin = (m, min) => ({verts:m.verts, faces:m.faces.filter((f) => f.e || faceArea(m, f) >= min)});
/** Maquette allégée pour le lointain (niveau de détail) : faces de moins de min m² retirées (phares gardés). */
export function liteModel(K, min = LITE_AREA) {
  return K.lite || (K.lite = {body:thin(K.body, min), wheels:K.wheels.map((w) => (w.lite ? w.lite() : w)), shadow:K.shadow});
}
export const LITE_AREA = 0.01;
/** Au-delà de LITE_DEPTH mètres de la caméra (ou sur un appareil lent), les véhicules passent en maquette allégée. */
export const LITE_DEPTH = 22;
export const farFrom = (camPos, p) => !camPos || Math.hypot(p.x - camPos[0], p.z - camPos[2]) > LITE_DEPTH;
/** Maillages posés d'une maquette {body, wheels:[{tyre, rim, cx, cy}], shadow} : roues tournées de p.roll ; lite : allégée. */
// Un véhicule garé garde ses maillages d'une image à l'autre (mêmes objets : préparation du rendu en cache, fly-render.js).
const POSE_CACHE = 12;
export function posedMeshes(K, p, pivot, sunny, lite = false) {
  if (lite) K = liteModel(K);
  const key = `${p.x}|${p.y}|${p.z}|${p.yaw}|${p.roll}|${!!sunny}`, cache = K.poses || (K.poses = new Map());
  const hit = cache.get(key);
  if (hit) return hit;
  const out = [place(K.body, p, pivot)];
  for (const w of K.wheels) out.push(place(w.tyre, p, pivot), place(w.rim, p, pivot, p.roll, [w.cx, w.cy]));
  if (sunny && K.shadow) out.push(place(K.shadow, p, pivot));
  if (cache.size >= POSE_CACHE) cache.delete(cache.keys().next().value);
  cache.set(key, out);
  return out;
}

/** Peinture dans un plan : origine O (locale), axes U (1 m = 100 unités du dessin) et V (vers le bas du dessin) ; ext : coins
 *  de la zone peinte (unités du dessin) ; world : point local → monde. Sprite trié avec les faces (décalage bias : la
 *  peinture passe devant les carreaux qu'elle recouvre). */
export function decal(world, O, U, V, ext, project, camF, paint) {
  const at = (u, v) => world([O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v, O[2] + U[2] * u + V[2] * v]);
  const o = at(0, 0), u1 = at(1, 0), v1 = at(0, 1), dm = project(o);
  const ds = ext.map(([u, v]) => project(at(u / 100, v / 100))).filter(Boolean).map((q) => q[2]);
  const bias = dm && ds.length ? Math.max(0.3, dm[2] - Math.min(...ds) + 0.1) : 0.3;
  return {pos:o, h:1, px:1, bias, draw:(g) => {
    const q = project(o), a = q, b = project(u1), c = project(v1);
    if (!q || !b || !c) return;
    const k = camF / q[2];
    g.save(); g.scale(1 / k, 1 / k); g.translate(-q[0], -q[1]);
    g.transform((b[0] - a[0]) / 100, (b[1] - a[1]) / 100, (c[0] - a[0]) / 100, (c[1] - a[1]) / 100, a[0], a[1]);
    paint(g);
    g.restore();
  }};
}

// ---------- petits dessins communs ----------
export const SANS = '"Segoe UI", "Trebuchet MS", Arial, sans-serif';
export const fillC = (g, c) => { g.fillStyle = c; g.fill(); };
export const ellipse = (g, x, y, rx, ry, rot, c) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); fillC(g, c); };
/** Conducteur de profil tourné vers +u (1 unité = 1 cm), épaules au niveau y0, tête au-dessus : {shirt, skin, hair, cap?}.
 *  Pour une vitre de portière ou un cabriolet. */
export function driverSide(g, x, y0, look) {
  const {shirt = '#2b4a7a', skin = '#e0ac85', hair = '#3a2a1a', cap = null, scarf = null} = look;
  g.beginPath(); g.moveTo(x - 18, y0 + 34); g.quadraticCurveTo(x - 17, y0 + 2, x - 4, y0); g.lineTo(x + 8, y0 + 2);
  g.quadraticCurveTo(x + 16, y0 + 18, x + 16, y0 + 34); g.closePath(); fillC(g, shirt);                    // épaules
  g.strokeStyle = shirt; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + 6, y0 + 8); g.lineTo(x + 20, y0 + 20); g.lineTo(x + 32, y0 + 12); g.stroke();  // bras vers le volant
  if (scarf) { g.fillStyle = scarf; g.fillRect(x - 6, y0 - 4, 14, 6); }
  ellipse(g, x + 2, y0 - 14, 10, 11, 0, skin);                                                              // tête
  ellipse(g, x + 11, y0 - 14, 2.5, 3, 0, skin);                                                             // nez
  if (cap) { g.beginPath(); g.ellipse(x + 1, y0 - 21, 12, 6, 0, Math.PI, Math.PI * 2); fillC(g, cap); g.fillStyle = cap; g.fillRect(x + 4, y0 - 23, 14, 3); }
  else { g.beginPath(); g.ellipse(x, y0 - 19, 11, 7, 0, Math.PI, Math.PI * 2); fillC(g, hair); }
}
/** Conducteur vu de face (pare-brise) : épaules, tête, volant. */
export function driverFront(g, x, y0, look) {
  const {shirt = '#2b4a7a', skin = '#e0ac85', hair = '#3a2a1a', cap = null} = look;
  g.beginPath(); g.moveTo(x - 28, y0 + 40); g.quadraticCurveTo(x - 26, y0 + 2, x, y0); g.quadraticCurveTo(x + 26, y0 + 2, x + 28, y0 + 40); g.closePath(); fillC(g, shirt);
  ellipse(g, x, y0 - 16, 10, 12, 0, skin);
  g.beginPath(); g.ellipse(x, y0 - 22, 11, 7, 0, Math.PI, Math.PI * 2); fillC(g, cap || hair);
  g.strokeStyle = '#1a1d21'; g.lineWidth = 3.2; g.beginPath(); g.ellipse(x, y0 + 30, 17, 7, 0, 0, Math.PI * 2); g.stroke();
}
