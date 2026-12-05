// Pose libre d'un véhicule 3D (tractor3d.js, buggy3d.js, plane3d.js, heli3d.js, sailboat3d.js) : hauteur, cap quelconque,
// tangage, gîte ; roues, hélice ou rotor qui tournent autour de leur propre axe. Complète vehicle-kit.js (cap 0 ou π, au sol).
// Pur. Repère local : avant vers +x, y vers le haut, flancs en z ; p = {x, y, z, yaw, pitch, bank, s (distance parcourue)}.
// yaw : l'avant regarde (cos yaw, 0, −sin yaw) (même convention que vehicle-kit.place) ; pitch > 0 : nez levé ;
// bank > 0 : flanc z = WID abaissé (gîte, virage).

/** Cap d'un déplacement (dx, dz) dans le monde. */
export const headingOf = (dx, dz) => Math.atan2(-dz, dx);

/** Point local → monde, après une rotation propre (rot autour de c, axe 'z' : roue, 'x' : hélice, 'y' : rotor). */
export function placeVert(pt, p, pivot, rot = 0, c = null, axis = 'z') {
  let [x, y, z] = pt;
  if (rot && c) {
    const cr = Math.cos(rot), sr = Math.sin(rot);
    if (axis === 'z') { const dx = x - c[0], dy = y - c[1]; x = c[0] + dx * cr - dy * sr; y = c[1] + dx * sr + dy * cr; }
    else if (axis === 'x') { const dy = y - c[1], dz = z - c[2]; y = c[1] + dy * cr - dz * sr; z = c[2] + dy * sr + dz * cr; }
    else { const dx = x - c[0], dz = z - c[2]; x = c[0] + dx * cr - dz * sr; z = c[2] + dx * sr + dz * cr; }
  }
  x -= pivot[0]; y -= pivot[1]; z -= pivot[2];
  if (p.bank) { const cb = Math.cos(p.bank), sb = Math.sin(p.bank), y1 = y * cb - z * sb; z = y * sb + z * cb; y = y1; }
  if (p.pitch) { const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), x1 = x * cp - y * sp; y = x * sp + y * cp; x = x1; }
  const cy = Math.cos(p.yaw || 0), sy = Math.sin(p.yaw || 0);
  return [p.x + x * cy + z * sy, (p.y || 0) + y + pivot[1], p.z - x * sy + z * cy];
}
/** Maillage local posé. */
export function placeMesh(m, p, pivot, rot = 0, c = null, axis = 'z') {
  return {faces:m.faces, verts:m.verts.map((v) => placeVert(v, p, pivot, rot, c, axis))};
}
export const placePoint = (p, pivot, pt) => placeVert(pt, p, pivot);
/** Direction locale → monde (sans translation). */
export function placeDir(p, d) { const o = placeVert([0, 0, 0], p, [0, 0, 0]), q = placeVert(d, p, [0, 0, 0]); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; }
/** Flanc tourné vers la caméra : 'W' (z = WID) ou '0'. */
export function sideFacing(p, camPos) { const n = placeDir(p, [0, 0, 1]); return !camPos || n[0] * (camPos[0] - p.x) + n[2] * (camPos[2] - p.z) > 0 ? 'W' : '0'; }
/** L'avant regarde-t-il la caméra ? */
export function frontFacing(p, camPos) { const n = placeDir(p, [1, 0, 0]); return !!camPos && n[0] * (camPos[0] - p.x) + n[2] * (camPos[2] - p.z) > 0; }

/** Maillages posés d'une maquette {body, wheels:[{tyre, rim, cx, cy}], spin:[{mesh, c, axis, rate}], shadow} : chaque roue
 *  tourne de −s / rayon (roulement sans glisser), chaque pièce de spin de t × rate (hélice, rotor). Garés : mis en cache. */
export function posedAll(K, p, pivot, sunny, t = 0) {
  const still = !K.spin?.length, key = still ? `${p.x}|${p.y}|${p.z}|${p.yaw}|${p.pitch}|${p.bank}|${p.s}|${!!sunny}` : null;
  const cache = K.poses || (K.poses = new Map());
  if (key && cache.has(key)) return cache.get(key);
  const out = [placeMesh(K.body, p, pivot)];
  for (const w of K.wheels || []) out.push(placeMesh(w.tyre, p, pivot), placeMesh(w.rim, p, pivot, -(p.s || 0) / w.cy, [w.cx, w.cy]));
  for (const s of K.spin || []) out.push(placeMesh(s.mesh, p, pivot, t * s.rate, s.c, s.axis));
  if (sunny && K.shadow) {
    // ombre au sol (y du sol = p.ground, sinon p.y) : empreinte locale projetée à plat
    const g = p.ground ?? p.y ?? 0;
    out.push({faces:K.shadow.faces, verts:K.shadow.verts.map((v) => { const w = placeVert(v, {...p, pitch:0, bank:0}, pivot); return [w[0], g + 0.012, w[2]]; })});
  }
  if (key) { if (cache.size >= 8) cache.delete(cache.keys().next().value); cache.set(key, out); }
  return out;
}
/** Emprise au sol d'une boîte locale [x0, x1] × [z0, z1] posée : {x0, x1, z0, z1} dans le monde. */
export function boxOf(p, pivot, x0, x1, z0, z1) {
  const pts = [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]].map((q) => placeVert(q, {...p, pitch:0, bank:0}, pivot));
  return {x0:Math.min(...pts.map((q) => q[0])), x1:Math.max(...pts.map((q) => q[0])), z0:Math.min(...pts.map((q) => q[2])), z1:Math.max(...pts.map((q) => q[2]))};
}
/** Axe U d'une peinture plane retourné si besoin pour que le texte se lise de gauche à droite à l'écran. */
export function readableU(world, O, U, project) {
  const a = project(world(O)), b = project(world([O[0] + U[0], O[1] + U[1], O[2] + U[2]]));
  return a && b && b[0] < a[0] ? [-U[0], -U[1], -U[2]] : U;
}
