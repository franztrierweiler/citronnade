// Jardinières fleuries de la promenade, côté ville : bac en pierre claire (socle, pilastres, bandeau, rebord débordant),
// terre, touffes de feuillage et petites fleurs rondes (rouge, rose, blanc, jaune). Elles remplacent les caisses grises
// à cinq blocs de fleurs du décor (src/engine/monde3d.js) : replacePlanters les retire de M et pose les nouvelles.
// replacePlanters et planterMeshes lisent T (moteur poly3d) seulement à l'appel.

/** Emprise au sol de la jardinière posée en x = 0 (celle du premier plan de la vue de jeu). */
export const PLANTER = {x0:0, x1:1.2, z0:-1.8, z1:-1.05};
const OLD = {box:'#7a8a80', flowers:['#d8312f', '#e87ab0']};
const STONE = '#e2d8c3', COPING = '#efe7d6', BASE = '#c7bba4', PILLAR = '#d6cbb4', SOIL = '#5a3e2a';
const LEAF = ['#3f7a35', '#4b8a3c', '#356b2e', '#5a9a45'];
const FLOWER = [['#d8312f', '#f2c230'], ['#e87ab0', '#f6e27a'], ['#f6f3ea', '#f2c230'], ['#f2c230', '#8a5a1e']];

const made = []; // jardinières fleuries déjà posées (la scène peut être créée plusieurs fois)
const bounds = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } return {lo, hi}; };

/** Retire de M les caisses grises des jardinières et leurs blocs de fleurs (repérés par couleur et position) et ajoute à M
 *  une jardinière fleurie à la place de chacune ; sans effet si c'est déjà fait (la scène peut être créée plusieurs fois).
 *  Renvoie les maillages des jardinières fleuries posés dans M (aussi à dessiner devant un objet animé qui passe derrière). */
export function replacePlanters(M) {
  const xs = [];
  for (let i = M.length - 1; i >= 0; i--) {
    const m = M[i], c = m.faces[0]?.c;
    if (!c || !m.faces.every((f) => f.c === c)) continue;
    const {lo, hi} = bounds(m);
    const box = c === OLD.box && lo[1] === 0 && hi[1] <= 0.61 && lo[2] >= -1.61 && hi[2] <= -0.79;
    const flower = OLD.flowers.includes(c) && lo[1] >= 0.59 && hi[1] <= 0.86 && lo[2] >= -1.41 && hi[2] <= -0.99;
    if (!box && !flower) continue;
    if (box) xs.push(lo[0]);
    M.splice(i, 1);
  }
  xs.sort((a, b) => a - b);
  for (const x of xs) { const m = planterMeshes(x); m.x = x; made.push(m); M.push(m); }
  return made;
}

// générateur pseudo-aléatoire déterministe (une jardinière identique à chaque chargement)
function rand(seed) { let s = (seed * 9301 + 49297) % 233280; if (s < 0) s += 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
const noFaces = (m, drop) => ({...m, faces:m.faces.filter((_, k) => !drop.includes(k))}); // faces de T.box : 4 dessus, 5 dessous

/** Maillage d'une jardinière dont le coin ouest est en x (un seul maillage : écarté d'un bloc hors champ). */
export function planterMeshes(x) {
  const {z0, z1} = PLANTER, w = PLANTER.x1 - PLANTER.x0, X1 = x + w, H = 0.5, parts = [], r = rand(Math.round(x * 10) + 7);
  const box = (a, b, c, drop = []) => parts.push(noFaces(T.box(a, b, c), drop));
  const face = (verts, c) => parts.push({verts, faces:[{i:verts.map((_, k) => k), c}]});
  // bac : corps sans dessus, socle, bandeau, pilastres d'angle (face avant et flanc ouest, côté caméra), rebord en quatre pièces
  box([x, 0, z0], [X1, H, z1], STONE, [4, 5]);
  box([x - 0.03, 0, z0 - 0.03], [X1 + 0.03, 0.07, z1 + 0.03], BASE, [4, 5]);
  box([x - 0.012, 0.38, z0 - 0.012], [X1 + 0.012, 0.42, z1 + 0.012], PILLAR, [4, 5]);
  for (const px of [x + 0.02, X1 - 0.1]) box([px, 0.07, z0 - 0.02], [px + 0.08, H, z0], PILLAR, [5]);
  for (const pz of [z0 + 0.02, z1 - 0.1]) box([x - 0.02, 0.07, pz], [x, H, pz + 0.08], PILLAR, [5]);
  // rebord en pièces courtes (tri du peintre avec les touffes voisines)
  const o = 0.05, t = 0.08, y0 = H, y1 = H + 0.07, zm = (z0 + z1) / 2;
  for (let k = 0; k < 3; k++) { const a = x - o + k * (w + 2 * o) / 3, b = a + (w + 2 * o) / 3;
    box([a, y0, z0 - o], [b, y1, z0 + t], COPING, [5]); box([a, y0, z1 - t], [b, y1, z1 + o], COPING, [5]); }
  for (const [a, b] of [[z0 + t, zm], [zm, z1 - t]]) { box([x - o, y0, a], [x + t, y1, b], COPING, [5]); box([X1 - t, y0, a], [X1 + o, y1, b], COPING, [5]); }
  // terre, en six carreaux (tri du peintre avec les touffes)
  const ys = H + 0.03;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const xa = x + t + i * (w - 2 * t) / 3, xb = xa + (w - 2 * t) / 3, za = z0 + t + j * (z1 - z0 - 2 * t) / 2, zb = za + (z1 - z0 - 2 * t) / 2;
    face([[xa, ys, za], [xb, ys, za], [xb, ys, zb], [xa, ys, zb]], SOIL);
  }
  // touffes de feuillage : dômes à six pans (base, ventre, dessus aplati), tournés au hasard, en trois rangées décalées
  const tops = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - (j % 2); i++) {
    const cx = x + 0.12 + (i + (j % 2) * 0.5) * 0.19 + (r() - 0.5) * 0.05, cz = z0 + 0.14 + j * 0.235 + (r() - 0.5) * 0.05;
    const rad = 0.11 + r() * 0.04, h = 0.15 + r() * 0.08, a0 = r() * Math.PI / 3, c = LEAF[Math.floor(r() * LEAF.length)];
    const ring = (k, rr, y) => { const a = a0 + k * Math.PI / 3; return [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]; };
    const verts = [];
    for (const [rr, y] of [[rad * 0.75, ys], [rad, ys + h * 0.5], [rad * 0.55, ys + h]]) for (let k = 0; k < 6; k++) verts.push(ring(k, rr, y));
    verts.push([cx, ys + h * 0.5, cz]);
    const faces = [{i:[12, 13, 14, 15, 16, 17], c, ci:18}];
    for (let k = 0; k < 6; k++) { const k2 = (k + 1) % 6; faces.push({i:[k, k2, 6 + k2, 6 + k], c, ci:18}, {i:[6 + k, 6 + k2, 12 + k2, 12 + k], c, ci:18}); }
    parts.push({verts, faces});
    tops.push([cx, ys + h, cz, rad, h]);
  }
  // fleurs rondes : petits disques à six pans tournés vers le haut et la promenade, cœur d'une autre couleur
  const n = [-0.45, 0.78, -0.45], nl = Math.hypot(...n), N = n.map((v) => v / nl), U = [Math.SQRT1_2, 0, -Math.SQRT1_2];
  const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
  const disc = (p, rad, sides, c) => face(Array.from({length:sides}, (_, k) => { const a = k / sides * Math.PI * 2, cu = Math.cos(a) * rad, sv = Math.sin(a) * rad;
    return [0, 1, 2].map((d) => p[d] + U[d] * cu + V[d] * sv); }), c);
  for (const [cx, ty, cz, rad, h] of tops) for (let k = 0; k < 4; k++) {
    const a = r() * Math.PI * 2, d = rad * (0.1 + r() * 0.75), [pc, cc] = FLOWER[Math.floor(r() * FLOWER.length)];
    const y = d < rad * 0.55 ? ty : ty - h * 0.5 * (d - rad * 0.55) / (rad * 0.45); // sur le dessus ou le haut du ventre
    const p = [cx + Math.cos(a) * d, y + 0.012, cz + Math.sin(a) * d].map((v, i) => v + N[i] * 0.012), s = 0.03 + r() * 0.015;
    disc(p, s, 6, pc); disc(p.map((v, i) => v + N[i] * 0.005), s * 0.38, 4, cc);
  }
  return T.merge(...parts);
}
