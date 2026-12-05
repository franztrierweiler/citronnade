// Installation du matin et rangement du soir : Camille n'abandonne pas son matériel sur la digue (remarque de l'oncle).
// Il arrive tôt en tirant une petite remorque chargée (table pliée, caisses, glacière, ardoise), installe le stand en quatre
// allers-retours entre la remorque et la table, et le soir range tout dans la remorque avant de repartir avec.
// Le stand monte par bandes (pieds et sacs au sol, plateau et chaise, dessus de table, auvent et planche du nom) ; chaque
// objet se pose en douceur (il descend de quelques centimètres en prenant sa taille). Pur : les maillages de la remorque
// lisent le moteur 3D global T (src/engine/poly3d.js) seulement au dessin.

export const CART_PARK = [-0.3, 0, 5.0]; // centre de la remorque garée derrière le stand, à droite de Camille
export const HITCH = 1.0;                // distance entre Camille et le centre de la remorque qu'il tire
export const PICK = [-0.95, 4.8];        // où Camille se tient pour prendre (ou poser) un chargement dans la remorque
export const BANDS = 4;                  // étapes de l'installation (et du rangement)
export const INSTALL = 8;                // minutes de jeu pour installer le stand (environ 3,5 s réelles)
export const PACK = 9;                   // minutes de jeu pour le ranger
export const TRIP = 0.45;                // part de chaque étape passée à aller à la remorque et à revenir
const GROW = 0.4;                        // part de sa bande pendant laquelle un objet se pose

const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (u) => { const v = clamp01(u); return v * v * (3 - 2 * v); };

/** Bande d'un maillage du stand, d'après son point le plus bas : 0 au sol (pieds, roues, sacs), 1 plateau et chaise,
 *  2 dessus de table (presse, carafe, gobelets, citrons), 3 en hauteur (auvent, planche du nom, drapeau). */
export function bandOf(mesh) {
  let lo = Infinity;
  for (const v of mesh.verts) if (v[1] < lo) lo = v[1];
  return lo < 0.05 ? 0 : lo < 0.8 ? 1 : lo < 1.5 ? 2 : 3;
}
/** Maillages du stand rangés par bande (ordre de pose), avec leur rang dans la bande. */
export function standPhases(meshes) {
  const by = [[], [], [], []];
  for (const m of meshes) by[bandOf(m)].push(m);
  return by.flatMap((list, band) => list.map((m, j) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, y, z] of m.verts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return {m, band, j, n:list.length, foot:[(x0 + x1) / 2, y0, (z0 + z1) / 2]};
  }));
}
/** Avancement (0 à 1) d'un objet du stand quand l'installation en est à k (0 : rien, 1 : stand complet). */
export function phaseAt(p, k) {
  const kb = clamp01(k * BANDS - p.band), start = p.n > 1 ? (p.j / (p.n - 1)) * (1 - GROW) : 0;
  return smooth((kb - start) / GROW);
}
/** Maillages du stand à l'avancement k : objets posés tels quels, objets en train de se poser réduits autour de leur pied
 *  et un peu plus haut, objets pas encore sortis absents. */
export function standAt(phases, k) {
  if (k >= 1) return phases.map((p) => p.m);
  const out = [];
  for (const p of phases) {
    const e = phaseAt(p, k);
    if (e <= 0) continue;
    if (e >= 1) { out.push(p.m); continue; }
    const s = 0.35 + 0.65 * e, dy = (1 - e) * 0.18, [fx, fy, fz] = p.foot;
    out.push({...p.m, verts:p.m.verts.map(([x, y, z]) => [fx + (x - fx) * s, fy + (y - fy) * s + dy, fz + (z - fz) * s])});
  }
  return out;
}

/**
 * Étape de l'installation à v minutes depuis son début (0 à INSTALL) : {k (avancement du stand), away (0 : à la table,
 * 1 : à la remorque), dir (1 : vers la remorque, -1 : retour), load (chargements encore dans la remorque, de BANDS à 0)}.
 * Chaque étape : il va prendre un chargement dans la remorque et revient (TRIP), puis le pose sur le stand.
 */
export function installStep(v) {
  const w = INSTALL / BANDS, u = Math.max(0, Math.min(INSTALL - 1e-9, v)), b = Math.floor(u / w), f = u / w - b;
  if (v >= INSTALL) return {k:1, away:0, dir:-1, load:0};
  if (v < 0) return {k:0, away:0, dir:1, load:BANDS};
  if (f < TRIP) return {k:b / BANDS, away:Math.sin(Math.PI * f / TRIP), dir:f < TRIP / 2 ? 1 : -1, load:BANDS - b - (f >= TRIP / 2 ? 1 : 0)};
  return {k:(b + (f - TRIP) / (1 - TRIP)) / BANDS, away:0, dir:-1, load:BANDS - b - 1};
}
/** Étape du rangement à v minutes depuis son début (0 à PACK) : mêmes champs ; il enlève les objets d'une bande (du haut
 *  vers le bas), puis va les poser dans la remorque et revient. */
export function packStep(v) {
  if (v < 0) return {k:1, away:0, dir:1, load:0};
  if (v >= PACK) return {k:0, away:0, dir:-1, load:BANDS};
  const w = PACK / BANDS, b = Math.floor(v / w), f = v / w - b, take = 1 - TRIP;
  if (f < take) return {k:(BANDS - b - f / take) / BANDS, away:0, dir:1, load:b};
  const g = (f - take) / TRIP;
  return {k:(BANDS - b - 1) / BANDS, away:Math.sin(Math.PI * g), dir:g < 0.5 ? 1 : -1, load:b + (g >= 0.5 ? 1 : 0)};
}
/** Position de Camille pendant une étape : entre sa place derrière la table (cam) et la remorque. */
export const stepPos = (cam, away) => [cam[0] + (PICK[0] - cam[0]) * away, cam[2] + (PICK[1] - cam[2]) * away];

// ---------- remorque ----------
// Remorque à quatre petites roues, ridelles, timon : chargements empilés (table pliée, deux caisses de citrons,
// glacière, ardoise) ; garée, son timon repose au sol vers la gauche.
const L = 0.46, W = 0.28, BED = 0.2;
const LOADS = [
  [[-0.4, 0, -0.24], [0.4, 0.07, 0.24], '#d8cfb8'],        // table pliée
  [[-0.38, 0.07, -0.22], [-0.02, 0.27, 0.2], '#c79a52'],   // caisse de citrons
  [[0.02, 0.07, -0.2], [0.36, 0.25, 0.2], '#3a8fd8'],      // glacière
  [[-0.3, 0.27, -0.16], [0.3, 0.32, 0.16], '#2b2f33'],     // ardoise et sacs, posés à plat
];
function cartModel(load) {
  const B = (a, b, c) => T.box(a, b, c), out = [];
  out.push(B([-L, BED - 0.05, -W], [L, BED, W], '#6b7a86'));                          // plateau
  out.push(B([-L, BED, -W], [L, BED + 0.12, -W + 0.03], '#e0533a'), B([-L, BED, W - 0.03], [L, BED + 0.12, W], '#e0533a')); // ridelles
  out.push(B([-L, BED, -W], [-L + 0.03, BED + 0.12, W], '#e0533a'), B([L - 0.03, BED, -W], [L, BED + 0.12, W], '#e0533a'));
  for (const x of [-0.3, 0.3]) for (const z of [-W - 0.04, W]) out.push(B([x - 0.08, 0, z], [x + 0.08, 0.16, z + 0.04], '#1c1c22'));
  for (let k = 0; k < Math.min(load, LOADS.length); k++) {
    const [a, b, c] = LOADS[k];
    out.push(B([a[0], BED + a[1], a[2]], [b[0], BED + b[1], b[2]], c));
    if (k === 1) for (let i = 0; i < 3; i++) out.push(B([-0.33 + i * 0.11, BED + 0.27, -0.1], [-0.26 + i * 0.11, BED + 0.31, -0.03], '#f5d614')); // citrons
    if (k === 2) out.push(B([0.02, BED + 0.25, -0.2], [0.36, BED + 0.28, 0.2], '#f4f4f4')); // couvercle blanc
  }
  return out;
}
const models = new Map();
/** Cap de la remorque (rotation ry du moteur) pour que son avant (x local) pointe vers (dx, dz). */
export const yawTo = (dx, dz) => Math.atan2(-dz, dx);
/**
 * Maillages de la remorque à la pose {x, z, yaw, load, hand:[x, y, z]|null} : hand = main de Camille qui tient le timon
 * (null : remorque garée, timon au sol vers l'avant).
 */
export function cartMeshes(pose) {
  const load = Math.max(0, Math.min(BANDS, Math.round(pose.load)));
  let model = models.get(load); if (!model) models.set(load, model = cartModel(load));
  const out = model.map((m) => T.transform(m, {ry:pose.yaw, t:[pose.x, 0, pose.z]}));
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw), front = [pose.x + L * c, 0.17, pose.z - L * s];
  const tip = pose.hand ? pose.hand : [pose.x + (L + 0.55) * c, 0.03, pose.z - (L + 0.55) * s];
  out.push(bar(front, tip, 0.025, '#3a3a3a'));
  return out;
}
// barre de section carrée (demi-côté r) entre deux points
function bar(a, b, r, col) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || 1;
  const yaw = Math.atan2(-d[2], d[0]), pitch = Math.asin(Math.max(-1, Math.min(1, d[1] / len)));
  return T.transform(T.box([0, -r, -r], [len, r, r], col), {rz:pitch, ry:yaw, t:a});
}
