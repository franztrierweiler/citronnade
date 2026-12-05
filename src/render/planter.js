// Jardinières fleuries de la promenade, côté ville : bac en pierre claire appareillée (socle, deux assises de blocs à
// joints décalés, rebord débordant à chanfrein), terre, feuillage en touffes de plusieurs verts et de hauteurs variées,
// feuilles dressées au fond, feuilles qui retombent par-dessus le rebord, fleurs à pétales (corolles en étoile, cœur
// contrasté), dont quelques-unes plus hautes sur leur tige. Elles remplacent les caisses grises à cinq blocs de fleurs
// du décor (src/engine/monde3d.js) : replacePlanters les retire de M et pose les nouvelles.
// replacePlanters et planterMeshes lisent T (moteur poly3d) seulement à l'appel.

/** Emprise au sol de la jardinière posée en x = 0 (celle du premier plan de la vue de jeu). */
export const PLANTER = {x0:0, x1:1.2, z0:-1.8, z1:-1.05};
const OLD = {box:'#7a8a80', flowers:['#d8312f', '#e87ab0']};
export const STONE = {block:['#e6dcc6', '#ded3bb', '#e9e0cc', '#dbcfb6'], joint:'#b3a68e', base:'#c2b59c', coping:'#f0e8d8',
  chamfer:'#d9cfba', shade:'#a3967e', side:'#d8cdb5'};
const SOIL = '#4e3524';
export const LEAF = ['#2c5f27', '#3a7530', '#478a39', '#579944', '#6aa84f', '#33682c'];
// fleurs : [pétales, cœur, nombre de pétales]
export const FLOWER = [['#d8312f', '#f5d33a', 5], ['#f4f1e6', '#f2b51e', 8], ['#f2c230', '#6b3d14', 6], ['#ec7fb5', '#f7e36a', 5],
  ['#8a7fd6', '#f5d33a', 5], ['#f08a2c', '#6b3d14', 6]];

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
const noFaces = (m, drop) => ({...m, faces:m.faces.filter((_, k) => !drop.includes(k))}); // faces de T.box : 0 avant (z0), 2 ouest, 4 dessus, 5 dessous

/** Maillage d'une jardinière dont le coin ouest est en x (un seul maillage : écarté d'un bloc hors champ). */
export function planterMeshes(x) {
  const {z0, z1} = PLANTER, w = PLANTER.x1 - PLANTER.x0, X1 = x + w, H = 0.5, parts = [], r = rand(Math.round(x * 10) + 7);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const box = (a, b, c, drop = []) => parts.push(noFaces(T.box(a, b, c), drop));
  const face = (verts, c) => parts.push({verts, faces:[{i:verts.map((_, k) => k), c}]});

  // bac : corps (flancs est et nord unis, avant et ouest appareillés), socle débordant
  box([x, 0, z0], [X1, H, z1], STONE.side, [0, 2, 4, 5]);
  box([x - 0.03, 0, z0 - 0.03], [X1 + 0.03, 0.08, z1 + 0.03], STONE.base, [4, 5]);
  // blocs de pierre : chaque bloc est posé sur son fond couleur joint, un peu en retrait (joints nets au tri du peintre)
  const J = 0.012, courses = [[0.08, 0.28], [0.28, 0.465]];
  const front = (a, b, ya, yb, c) => { face([[a, ya, z0 - 0.002], [b, ya, z0 - 0.002], [b, yb, z0 - 0.002], [a, yb, z0 - 0.002]], STONE.joint);
    face([[a + J, ya + J, z0 - 0.006], [b - J, ya + J, z0 - 0.006], [b - J, yb - J, z0 - 0.006], [a + J, yb - J, z0 - 0.006]], c); };
  const west = (a, b, ya, yb, c) => { face([[x - 0.002, ya, a], [x - 0.002, ya, b], [x - 0.002, yb, b], [x - 0.002, yb, a]], STONE.joint);
    face([[x - 0.006, ya + J, a + J], [x - 0.006, ya + J, b - J], [x - 0.006, yb - J, b - J], [x - 0.006, yb - J, a + J]], c); };
  courses.forEach(([ya, yb], k) => {
    const fx = k ? [0, 0.2, 0.6, 1, 1.2] : [0, 0.4, 0.8, 1.2];                // joints décalés d'une assise à l'autre
    for (let i = 0; i + 1 < fx.length; i++) front(x + fx[i], x + fx[i + 1], ya, yb, pick(STONE.block));
    const fz = k ? [0, 0.38, 0.75] : [0, 0.2, 0.55, 0.75];
    for (let i = 0; i + 1 < fz.length; i++) west(z0 + fz[i], z0 + fz[i + 1], ya, yb, pick(STONE.block));
  });
  // ombre portée du rebord, en haut des flancs appareillés
  face([[x, 0.465, z0 - 0.003], [X1, 0.465, z0 - 0.003], [X1, H, z0 - 0.003], [x, H, z0 - 0.003]], STONE.shade);
  face([[x - 0.003, 0.465, z0], [x - 0.003, 0.465, z1], [x - 0.003, H, z1], [x - 0.003, H, z0]], STONE.shade);
  // rebord débordant en pièces courtes (tri du peintre avec les touffes), chanfrein sur le bord extérieur avant et ouest
  const o = 0.05, t = 0.09, y0 = H, y1 = H + 0.075, zm = (z0 + z1) / 2, ch = 0.025;
  for (let k = 0; k < 3; k++) { const a = x + t + k * (w + o - t) / 3, b = a + (w + o - t) / 3;
    box([a, y0, z0 - o + ch], [b, y1, z0 + t], STONE.coping, [0, 5]);
    face([[a, y0, z0 - o], [b, y0, z0 - o], [b, y1 - ch, z0 - o], [a, y1 - ch, z0 - o]], STONE.chamfer);
    face([[a, y1 - ch, z0 - o], [b, y1 - ch, z0 - o], [b, y1, z0 - o + ch], [a, y1, z0 - o + ch]], STONE.coping);
    const c = x - o + k * (w + 2 * o) / 3; box([c, y0, z1 - t], [c + (w + 2 * o) / 3, y1, z1 + o], STONE.coping, [5]); }
  box([x - o, y0, z0 - o], [x + t, y1 + 0.012, z0 + t], STONE.coping, [5]);                 // dé d'angle, un peu plus haut
  for (const [a, b] of [[z0 + t, zm], [zm, z1 - t]]) {
    box([x - o + ch, y0, a], [x + t, y1, b], STONE.coping, [2, 5]);
    face([[x - o, y0, a], [x - o, y0, b], [x - o, y1 - ch, b], [x - o, y1 - ch, a]], STONE.chamfer);
    face([[x - o, y1 - ch, a], [x - o, y1 - ch, b], [x - o + ch, y1, b], [x - o + ch, y1, a]], STONE.coping);
    box([X1 - t, y0, a], [X1 + o, y1, b], STONE.coping, [5]); }
  // terre, en six carreaux (tri du peintre avec les touffes)
  const ys = H + 0.04;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const xa = x + t + i * (w - 2 * t) / 3, xb = xa + (w - 2 * t) / 3, za = z0 + t + j * (z1 - z0 - 2 * t) / 2, zb = za + (z1 - z0 - 2 * t) / 2;
    face([[xa, ys, za], [xb, ys, za], [xb, ys, zb], [xa, ys, zb]], SOIL);
  }

  // feuilles dressées au fond (rangée nord) : éventails de trois feuilles étroites
  for (let i = 0; i < 4; i++) {
    const cx = x + 0.18 + i * 0.28 + (r() - 0.5) * 0.06, cz = z1 - 0.13, c = pick([LEAF[0], LEAF[1], LEAF[5]]), hh = 0.26 + r() * 0.12;
    for (const lean of [-0.09, 0, 0.09]) face([[cx - 0.025, ys, cz], [cx + 0.025, ys, cz], [cx + lean * 1.2 + 0.012, ys + hh * (lean ? 0.8 : 1), cz + 0.03], [cx + lean * 1.2 - 0.012, ys + hh * (lean ? 0.8 : 1), cz + 0.03]], c);
  }
  // touffes : dômes à six pans au contour irrégulier, quatre rangées décalées, plus basses vers l'avant
  const tops = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 7 - (j % 2); i++) {
    const cx = x + 0.1 + (i + (j % 2) * 0.5) * 0.165 + (r() - 0.5) * 0.05, cz = z0 + 0.12 + j * 0.17 + (r() - 0.5) * 0.04;
    const rad = 0.085 + r() * 0.04, h = (0.1 + r() * 0.1) * (0.75 + j * 0.12), a0 = r() * Math.PI / 3;
    const dark = pick(LEAF.slice(0, 3)), light = LEAF[2 + Math.floor(r() * 3)];
    const jit = Array.from({length:6}, () => 0.82 + r() * 0.36);
    const ring = (k, rr, y) => { const a = a0 + k * Math.PI / 3; return [cx + Math.cos(a) * rr * jit[k], y, cz + Math.sin(a) * rr * jit[k]]; };
    const verts = [];
    for (const [rr, y] of [[rad * 0.7, ys], [rad, ys + h * 0.45], [rad * 0.5, ys + h]]) for (let k = 0; k < 6; k++) verts.push(ring(k, rr, y));
    verts.push([cx, ys + h * 0.45, cz]);
    const faces = [{i:[12, 13, 14, 15, 16, 17], c:light, ci:18}];
    for (let k = 0; k < 6; k++) { const k2 = (k + 1) % 6; faces.push({i:[k, k2, 6 + k2, 6 + k], c:dark, ci:18}, {i:[6 + k, 6 + k2, 12 + k2, 12 + k], c:k % 2 ? light : dark, ci:18}); }
    parts.push({verts, faces});
    tops.push([cx, ys + h, cz, rad, h]);
  }
  // feuilles qui retombent par-dessus le rebord, côté promenade (avant) et côté ouest : une partie posée sur le rebord,
  // une partie pendante
  const droop = (bx, bz, dx, dz, c) => { const px = -dz, pz = dx, wd = 0.03, lift = y1 + 0.025, L = 0.09 + r() * 0.05;
    const p0 = [bx, lift + 0.03, bz], p1 = [bx + dx * 0.1, lift, bz + dz * 0.1];
    const pt = (side, down, out) => [p1[0] + px * side + dx * out, p1[1] - down, p1[2] + pz * side + dz * out];
    face([p0, pt(wd, 0, 0), p1, pt(-wd, 0, 0)], c);
    face([pt(wd, 0, 0), pt(wd * 1.35, L * 0.4, 0.025), pt(wd * 0.7, L * 0.8, 0.035), pt(0, L, 0.03), pt(-wd * 0.7, L * 0.8, 0.035), pt(-wd * 1.35, L * 0.4, 0.025), pt(-wd, 0, 0)], c); };
  for (let i = 0; i < 8; i++) droop(x + 0.08 + i * 0.148 + (r() - 0.5) * 0.06, z0 + 0.02, 0, -1, pick(LEAF.slice(1, 5)));
  for (let i = 0; i < 3; i++) droop(x + 0.02, z0 + 0.15 + i * 0.22 + (r() - 0.5) * 0.06, -1, 0, pick(LEAF.slice(1, 5)));

  // fleurs : corolles en étoile tournées vers le haut et la promenade, cœur contrasté
  const n = [-0.45, 0.78, -0.45], nl = Math.hypot(...n), N = n.map((v) => v / nl), U = [Math.SQRT1_2, 0, -Math.SQRT1_2];
  const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
  const at = (p, cu, sv) => [0, 1, 2].map((d) => p[d] + U[d] * cu + V[d] * sv);
  const flower = (p, s, [pc, cc, np]) => {
    const a0 = r() * Math.PI, pts = [];
    for (let k = 0; k < np; k++) { const a = a0 + k / np * Math.PI * 2, wd = Math.PI / np * 0.55;
      for (const [da, rr] of [[-wd, 0.82], [0, 1], [wd, 0.82], [Math.PI / np, 0.32]]) pts.push(at(p, Math.cos(a + da) * s * rr, Math.sin(a + da) * s * rr)); }
    face(pts, pc);
    const q = p.map((v, i) => v + N[i] * 0.006);
    face(Array.from({length:6}, (_, k) => at(q, Math.cos(k / 6 * Math.PI * 2) * s * 0.34, Math.sin(k / 6 * Math.PI * 2) * s * 0.34)), cc);
  };
  for (const [cx, ty, cz, rad, h] of tops) for (let k = 0, nf = r() < 0.4 ? 3 : 2; k < nf; k++) {
    const a = r() * Math.PI * 2, d = rad * (0.1 + r() * 0.7);
    const y = d < rad * 0.5 ? ty : ty - h * 0.55 * (d - rad * 0.5) / (rad * 0.5); // sur le dessus ou le haut du ventre
    const p = [cx + Math.cos(a) * d, y + 0.012, cz + Math.sin(a) * d].map((v, i) => v + N[i] * 0.014);
    flower(p, 0.03 + r() * 0.025, pick(FLOWER));
  }
  // fleurs plus hautes sur leur tige, au milieu et au fond
  for (let i = 0; i < 5; i++) {
    const cx = x + 0.15 + i * 0.22 + (r() - 0.5) * 0.06, cz = z0 + 0.38 + r() * 0.22, top = ys + 0.3 + r() * 0.12;
    face([[cx - 0.007, ys + 0.1, cz], [cx + 0.007, ys + 0.1, cz], [cx + 0.007, top, cz], [cx - 0.007, top, cz]], LEAF[1]);
    face([[cx, top - 0.16, cz], [cx + 0.045, top - 0.14, cz - 0.005], [cx + 0.09, top - 0.08, cz - 0.01], [cx + 0.025, top - 0.1, cz - 0.005]], LEAF[3]);   // feuille de tige
    flower([cx, top, cz].map((v, k) => v + N[k] * 0.01), 0.05 + r() * 0.015, pick(FLOWER));
  }
  return T.merge(...parts);
}

/** Emprise à l'écran d'un maillage vu par la caméra cam (project(pt, cam) -> [x, y, profondeur] ou null) :
 *  {x0, y0, x1, y1, z0, z1} d'après les huit coins de sa boîte ; un coin derrière la caméra : tout l'écran. */
export function screenBox(m, cam, project) {
  const {lo, hi} = bounds(m), b = {x0:Infinity, y0:Infinity, x1:-Infinity, y1:-Infinity, z0:Infinity, z1:-Infinity};
  for (let k = 0; k < 8; k++) {
    const q = project([k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]], cam);
    if (!q) return {x0:-Infinity, y0:-Infinity, x1:Infinity, y1:Infinity, z0:0, z1:Infinity};
    b.x0 = Math.min(b.x0, q[0]); b.x1 = Math.max(b.x1, q[0]); b.y0 = Math.min(b.y0, q[1]); b.y1 = Math.max(b.y1, q[1]);
    b.z0 = Math.min(b.z0, q[2]); b.z1 = Math.max(b.z1, q[2]);
  }
  return b;
}
/** Jardinières à redessiner par-dessus des objets animés (le décor pré-rendu est sous eux) : indices des emprises pb
 *  qui recouvrent à l'écran l'emprise d'un objet de mb et sont plus près de la caméra que le fond de cet objet. */
export function plantersOver(pb, mb) {
  const out = [];
  for (let i = 0; i < pb.length; i++) {
    const p = pb[i];
    if (mb.some((o) => p.x0 < o.x1 && p.x1 > o.x0 && p.y0 < o.y1 && p.y1 > o.y0 && p.z0 < o.z1)) out.push(i);
  }
  return out;
}
