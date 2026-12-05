// Petit outillage de maillages pour les bâtiments remarquables (casino.js, manoir.js) : sommets et faces au format du
// moteur ({verts, faces:[{i, c, ci}]}), sans dépendance au moteur. ci : indice d'un point intérieur du volume ; la face est
// cachée quand elle ne regarde pas la caméra (côté opposé à ci). Tri du peintre (une face entière par profondeur moyenne) :
// une façade est découpée en carreaux coplanaires qui se touchent sans se recouvrir ; une pièce en saillie (vitre,
// colombage) est centrée sur le carreau qu'elle recouvre, à quelques centimètres devant.

/** Couleur des vitres : V.win de monde3d.js (= WIN de town.js), allumées la nuit par scene.js. */
export const GLASS = '#2f4a62';

export function builder() {
  const verts = [], faces = [];
  const v = (p) => { verts.push(p); return verts.length - 1; };
  return {verts, faces, v,
    /** polygone (sommets propres) ; ci : indice du point intérieur, ou undefined (face vue des deux côtés) */
    f(pts, c, ci) { const i = pts.map(v); faces.push(ci === undefined ? {i, c} : {i, c, ci}); },
    mesh() { return {verts, faces}; },
    get empty() { return faces.length === 0; }};
}

/** Plan vertical : origine o, axe horizontal unitaire u, normale n (vers l'extérieur) ; point (a le long de u, hauteur y,
 *  saillie off). */
export const plane = (o, u, n) => ({o, u, n});
export const at = (F, a, y, off = 0) => [F.o[0] + F.u[0] * a + F.n[0] * off, y, F.o[2] + F.u[2] * a + F.n[2] * off];
/** Façades usuelles : vers la mer (+z, a = x), vers l'ouest (−x, a = z), vers l'est (+x, a = −z), vers la ville (−z, a = −x). */
export const south = (z) => plane([0, 0, z], [1, 0, 0], [0, 0, 1]);
export const west = (x) => plane([x, 0, 0], [0, 0, 1], [-1, 0, 0]);
export const east = (x) => plane([x, 0, 0], [0, 0, -1], [1, 0, 0]);
export const north = (z) => plane([0, 0, z], [-1, 0, 0], [0, 0, -1]);
/** Plan d'un pan de mur entre deux points (x, z), normale à droite du sens p0 -> p1 tournée selon out (+1 ou −1). */
export function facet(p0, p1, out = 1) {
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1], w = Math.hypot(dx, dz), u = [dx / w, 0, dz / w];
  return {...plane([p0[0], 0, p0[1]], u, [-u[2] * out, 0, u[0] * out]), w};
}

export function rect(b, F, a0, a1, y0, y1, c, ci, off = 0) {
  if (a1 - a0 < 1e-4 || y1 - y0 < 1e-4) return;
  b.f([at(F, a0, y0, off), at(F, a1, y0, off), at(F, a1, y1, off), at(F, a0, y1, off)], c, ci);
}
export const poly = (b, F, pts, c, ci, off = 0) => b.f(pts.map(([a, y]) => at(F, a, y, off)), c, ci);
/** Contour d'une baie cintrée (plein cintre) : de a0 à a1, du bas y0 au sommet y1 ; n segments pour l'arc. */
export function archPts(a0, a1, y0, y1, n = 6) {
  const r = (a1 - a0) / 2, cy = y1 - r, cx = a0 + r, pts = [[a0, y0], [a1, y0]];
  for (let k = 0; k <= n; k++) { const t = k * Math.PI / n; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
  return pts;
}
/** Carreaux coplanaires alternés le long de a (balustre, vide, balustre…) : posts aux deux bouts, motif au milieu. */
export function balusters(b, F, a0, a1, y0, y1, cPost, cGap, ci, off = 0, post = 0.22, bal = 0.09, gap = 0.12) {
  rect(b, F, a0, a0 + post, y0, y1, cPost, ci, off); rect(b, F, a1 - post, a1, y0, y1, cPost, ci, off);
  const L = a1 - a0 - 2 * post, n = Math.max(1, Math.round((L - gap) / (bal + gap))), g = (L - n * bal) / (n + 1);
  let a = a0 + post;
  for (let k = 0; k < n; k++) { rect(b, F, a, a + g, y0, y1, cGap, ci, off); a += g; rect(b, F, a, a + bal, y0, y1, cPost, ci, off); a += bal; }
  rect(b, F, a, a1 - post, y0, y1, cGap, ci, off);
}

/** Pavé : sommets partagés ; skip : faces omises (front +z, back −z, left −x, right +x, top, bottom). Renvoie ci. */
export function box(b, lo, hi, c, skip = {}) {
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi, o = b.verts.length;
  b.verts.push([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  const col = (k) => (typeof c === 'string' ? c : c[k] || c.side);
  for (const [k, i] of [['back', [0, 1, 2, 3]], ['front', [5, 4, 7, 6]], ['left', [4, 0, 3, 7]], ['right', [1, 5, 6, 2]], ['top', [3, 2, 6, 7]], ['bottom', [4, 5, 1, 0]]])
    if (!skip[k]) b.faces.push({i:i.map((j) => j + o), c:col(k), ci:o + 8});
  return o + 8;
}
/** Cône ou pyramide à n pans (base en yb, rayon r, pointe en yt) ; rot : angle du premier sommet. */
export function cone(b, cx, cz, r, yb, yt, n, c, rot = 0) {
  const o = b.verts.length;
  for (let k = 0; k < n; k++) { const a = rot + k * 2 * Math.PI / n; b.verts.push([cx + Math.cos(a) * r, yb, cz + Math.sin(a) * r]); }
  b.verts.push([cx, yt, cz], [cx, yb + (yt - yb) * 0.2, cz]);
  for (let k = 0; k < n; k++) b.faces.push({i:[o + k, o + (k + 1) % n, o + n], c:typeof c === 'string' ? c : c[k % c.length], ci:o + n + 1});
}
/** Prisme vertical à n pans (tour, tambour) de yb à yt ; renvoie l'indice du centre. skipBack : pans tournés vers −z omis. */
export function drum(b, cx, cz, r, yb, yt, n, c, rot = 0) {
  const o = b.verts.length;
  for (let k = 0; k < n; k++) { const a = rot + k * 2 * Math.PI / n; b.verts.push([cx + Math.cos(a) * r, yb, cz + Math.sin(a) * r], [cx + Math.cos(a) * r, yt, cz + Math.sin(a) * r]); }
  b.verts.push([cx, (yb + yt) / 2, cz]);
  for (let k = 0; k < n; k++) { const p = o + 2 * k, q = o + 2 * ((k + 1) % n); b.faces.push({i:[p, q, q + 1, p + 1], c:typeof c === 'string' ? c : c[k % c.length], ci:o + 2 * n}); }
  return o + 2 * n;
}

// police 5 × 7 des enseignes (lettres majuscules utiles)
const FONT = {
  A:[' ### ', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'], C:[' ### ', '#   #', '#    ', '#    ', '#    ', '#   #', ' ### '],
  E:['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#####'], I:[' ### ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  M:['#   #', '## ##', '# # #', '# # #', '#   #', '#   #', '#   #'], N:['#   #', '##  #', '# # #', '#  ##', '#   #', '#   #', '#   #'],
  O:[' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '], R:['#### ', '#   #', '#   #', '#### ', '# #  ', '#  # ', '#   #'],
  S:[' ####', '#    ', '#    ', ' ### ', '    #', '    #', '#### '], T:['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  '],
  U:['#   #', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '], V:['#   #', '#   #', '#   #', '#   #', '#   #', ' # # ', '  #  '],
  L:['#    ', '#    ', '#    ', '#    ', '#    ', '#    ', '#####'], ' ':['     ', '     ', '     ', '     ', '     ', '     ', '     '],
};
/** Largeur (en cellules) d'une enseigne : marges d'une cellule. */
export const signCells = (s) => s.length * 6 + 1;
/** Enseigne en carreaux coplanaires (fond et lettres, fusionnés par plages ; rangées identiques réunies) : de a0 à
 *  a0 + largeur, bas en y0, cellule cell. Lue de gauche à droite par qui regarde la façade (le moteur montre +x à gauche
 *  quand on regarde vers −z : sur une façade dont u va vers la gauche du spectateur, le texte est retourné). Des traits
 *  posés devant un fond seraient mal triés par le peintre (profondeur moyenne de chaque face). */
export function sign(b, F, s, a0, y0, cell, cBg, cInk, ci, off = 0) {
  const W = signCells(s), H = 9, flip = F.u[0] * -F.n[2] + F.u[2] * F.n[0] < 0, rows = [' '.repeat(W)];
  for (let r = 0; r < 7; r++) rows.push(' ' + [...s].map((ch) => (FONT[ch] || FONT[' '])[r]).join(' ') + ' ');
  rows.push(' '.repeat(W));
  for (let r = 0; r < H;) {
    let e = r + 1; while (e < H && rows[e] === rows[r]) e++;
    const row = rows[r], y1 = y0 + (H - r) * cell, yb = y0 + (H - e) * cell;
    for (let i = 0; i < W;) { let j = i; while (j < W && (row[j] === '#') === (row[i] === '#')) j++;
      const [p, q] = flip ? [W - j, W - i] : [i, j];
      rect(b, F, a0 + p * cell, a0 + q * cell, yb, y1, row[i] === '#' ? cInk : cBg, ci, off); i = j; }
    r = e;
  }
  return {w:W * cell, h:H * cell};
}
