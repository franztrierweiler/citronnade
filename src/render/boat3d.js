// Bateaux en 3D (outils communs, comme vehicle-kit.js pour les véhicules) : coque à bouchain (flancs évasés, bande de
// flottaison, fond en V), étrave qui se relève, pont ou fond de canot, cabine vitrée, mâts, bastingage, moteur hors-bord ;
// pose sur la houle (roulis, tangage, pilonnement), sillage, peintures dans le plan du flanc (nom, immatriculation) et
// pilote derrière la vitre (sprites en perspective, decal de vehicle-kit.js) ; maquette allégée au loin ou sur appareil lent.
// Modèles : canot des sauveteurs (n° 88), bateau de pêche (n° 154, procession du 15 août), vedette du comité de course
// (régate, n° 236), ferry (n° 153), canot et petit bateau de pêche du bout est de la digue (east-art.js, eastBoatMesh).
// Pur : maillages au format du moteur ({verts, faces:[{i, c, ci, e}]}) construits sans les globaux des moteurs.
// Repère local : étrave vers +x (de 0 à LEN), flancs en z = 0 et z = WID (milieu en WID / 2), flottaison en y = 0.
import { builder, box, GLASS } from './mesh-kit.js';
import { prismZ, tube, cylX, decal, faceArea, sideTowards, SANS, ellipse, fillC } from './vehicle-kit.js';

/** Gabarits : longueur, largeur, franc-bord (hauteur du pont au milieu), relevé de l'étrave, tirant (fond sous la
 *  flottaison), début de l'effilement de l'étrave (fraction), largeur du tableau arrière (fraction), distance du détail. */
export const BOATS = {
  rescue:{LEN:7.2, WID:2.6, free:0.75, bow:0.3, draft:0.05, sb:0.55, tw:0.95, near:60},
  fishing:{LEN:12, WID:4.2, free:1.25, bow:0.75, draft:0.05, sb:0.5, tw:0.82, near:90},
  committee:{LEN:10, WID:3.4, free:1.05, bow:0.45, draft:0.05, sb:0.5, tw:0.9, near:90},
  ferry:{LEN:150, WID:24, free:9, bow:3, draft:0.2, sb:0.62, tw:0.92, near:160},
  dinghy:{LEN:4.2, WID:1.7, free:0.62, bow:0.22, draft:0.25, sb:0.5, tw:0.78, near:40},
  smallFishing:{LEN:5.3, WID:2.1, free:0.78, bow:0.3, draft:0.3, sb:0.5, tw:0.8, near:50},
};
export const BOAT_KINDS = Object.keys(BOATS);
const N = 9; // couples de la coque, du tableau arrière (0) à l'étrave (N - 1)
const lerp = (a, b, k) => a + (b - a) * k;

// ---------- coque ----------
/** Couple s (0 : tableau arrière, 1 : étrave) : {x, ys (livet), w (demi-largeur au livet), yc (bouchain), wc, yk (quille)}. */
export function station(S, s) {
  const t = Math.max(0, (s - S.sb) / (1 - S.sb)), aft = Math.min(1, s / 0.25);
  const shape = s < S.sb ? lerp(S.tw, 1, Math.sin(aft * Math.PI / 2)) : Math.pow(Math.cos(t * Math.PI / 2), 0.75);
  const ys = S.free + S.bow * t * t, w = S.WID / 2 * shape;
  const yc0 = S.draft > 0.15 ? S.draft * 0.4 - S.draft : 0.12 * S.free;     // bouchain : au ras de l'eau (à flot) ou plus bas (échoué)
  const yc = lerp(yc0, ys * 0.55, t * t), wc = w * lerp(0.82, 0.5, t);
  const yk = lerp(-S.draft, ys * 0.35, Math.pow(t, 1.6));
  return {x:s * S.LEN, ys, w, yc, wc, yk};
}
/** Coque : bandes du flanc (liston, coque, flottaison) au-dessus du bouchain, fond en V, tableau arrière, pont (ou fond
 *  de canot et pavois intérieurs si open). c : {hull, sheer, boot, bottom, deck, inner}. Renvoie les couples. */
export function hull(b, S, c, open = false) {
  const st = Array.from({length:N}, (_, k) => station(S, k / (N - 1))), mid = S.WID / 2;
  const ci = b.v([S.LEN * 0.45, (S.free - S.draft) / 2, mid]);
  const Z = (s, w) => mid + s * w;
  const bands = [[0, 0.14, c.sheer], [0.14, 0.82, c.hull], [0.82, 1, c.boot]];
  for (const s of [-1, 1]) {
    for (let k = 0; k + 1 < N; k++) {
      const a = st[k], q = st[k + 1], P = (o, f) => [o.x, lerp(o.ys, o.yc, f), Z(s, lerp(o.w, o.wc, f))];
      for (const [f0, f1, col] of bands) b.faces.push({i:[P(a, f0), P(q, f0), P(q, f1), P(a, f1)].map(b.v), c:col, ci});
      b.faces.push({i:[[a.x, a.yc, Z(s, a.wc)], [q.x, q.yc, Z(s, q.wc)], [q.x, q.yk, mid], [a.x, a.yk, mid]].map(b.v), c:c.bottom, ci});
    }
  }
  const t0 = st[0];
  b.faces.push({i:[[0, t0.ys, Z(-1, t0.w)], [0, t0.yc, Z(-1, t0.wc)], [0, t0.yk, mid], [0, t0.yc, Z(1, t0.wc)], [0, t0.ys, Z(1, t0.w)]].map(b.v), c:c.transom || c.hull, ci});
  const rim = [...st.map((o) => [o.x, o.ys, Z(1, o.w)]), ...st.slice(0, -1).reverse().map((o) => [o.x, o.ys, Z(-1, o.w)])];
  if (!open) { b.faces.push({i:rim.map(b.v), c:c.deck, ci}); return st; }
  // canot ouvert : pavois intérieurs (vus de l'intérieur : ci au-dehors) et fond plat
  const fy = (o) => Math.max(o.yk + 0.12, o.ys - 0.5);
  for (const s of [-1, 1]) for (let k = 0; k + 1 < N - 1; k++) {
    const a = st[k], q = st[k + 1], out = b.v([(a.x + q.x) / 2, a.ys, mid + s * S.WID * 3]);
    b.faces.push({i:[[a.x, a.ys, Z(s, a.w - 0.04)], [q.x, q.ys, Z(s, q.w - 0.04)], [q.x, fy(q), Z(s, q.w * 0.75)], [a.x, fy(a), Z(s, a.w * 0.75)]].map(b.v), c:c.inner, ci:out});
  }
  const aftIn = b.v([-S.LEN, t0.ys, mid]);
  b.faces.push({i:[[0.04, t0.ys, Z(-1, t0.w - 0.04)], [0.04, t0.ys, Z(1, t0.w - 0.04)], [0.04, fy(t0), Z(1, t0.w * 0.75)], [0.04, fy(t0), Z(-1, t0.w * 0.75)]].map(b.v), c:c.inner, ci:aftIn});
  const inner = st.slice(0, -1);
  b.faces.push({i:[...inner.map((o) => [o.x, fy(o), Z(1, o.w * 0.75)]), ...inner.slice().reverse().map((o) => [o.x, fy(o), Z(-1, o.w * 0.75)])].map(b.v), c:c.floor || c.inner, ci:b.v([S.LEN / 2, -5, mid])});
  return st;
}
/** Demi-largeur et hauteur du livet à l'abscisse x (interpolées entre couples). */
export function sheerAt(S, x) { const o = station(S, Math.max(0, Math.min(1, x / S.LEN))); return o; }

/** Cabine : profil (x0..x1, du pont y0 au toit y1, face avant inclinée de slope), de z0 à z1, vitres latérales
 *  [[xa, xb], …] entre yw0 et yw1, pare-brise ; toit d'une autre couleur. */
export function cabin(b, {x0, x1, y0, y1, z0, z1, slope = 0.2, wall = '#f4f2ec', roof = '#e2ded2', wins = [], yw0, yw1, back = false}) {
  const pts = [[x0, y0], [x1, y0], [x1 - slope, y1], [x0, y1]], g3 = [[z0, z0 + 0.1, wall], [z0 + 0.1, z1 - 0.1, GLASS], [z1 - 0.1, z1, wall]];
  const fy0 = y0 + (y1 - y0) * 0.45;
  // face avant : bas plein, haut vitré
  prismZ(b, pts, z0, z1, (k) => (k === 0 ? null : k === 1 ? null : k === 2 ? roof : back ? g3 : wall), wall);
  const ciF = b.v([x1 - 0.3, (y0 + y1) / 2, (z0 + z1) / 2]), fx = (y) => x1 - slope * (y - y0) / (y1 - y0);
  b.faces.push({i:[[x1, y0, z0], [x1, y0, z1], [fx(fy0), fy0, z1], [fx(fy0), fy0, z0]].map(b.v), c:wall, ci:ciF});
  b.faces.push({i:[[fx(fy0), fy0, z0], [fx(fy0), fy0, z0 + 0.1], [x1 - slope, y1, z0 + 0.1], [x1 - slope, y1, z0]].map(b.v), c:wall, ci:ciF});
  b.faces.push({i:[[fx(fy0), fy0, z1 - 0.1], [fx(fy0), fy0, z1], [x1 - slope, y1, z1], [x1 - slope, y1, z1 - 0.1]].map(b.v), c:wall, ci:ciF});
  b.faces.push({i:[[fx(fy0), fy0, z0 + 0.1], [fx(fy0), fy0, z1 - 0.1], [x1 - slope, y1, z1 - 0.1], [x1 - slope, y1, z0 + 0.1]].map(b.v), c:GLASS, ci:ciF});
  // vitres latérales, un peu devant les parois
  for (const [zz, dz] of [[z0 - 0.012, 0.3], [z1 + 0.012, -0.3]]) for (const [xa, xb] of wins) {
    const ci = b.v([(xa + xb) / 2, (yw0 + yw1) / 2, zz + dz]);
    b.faces.push({i:[[xa, yw0, zz], [xb, yw0, zz], [xb, yw1, zz], [xa, yw1, zz]].map(b.v), c:GLASS, ci});
  }
  // auvent du toit
  box(b, [x0 - 0.06, y1, z0 - 0.06], [x1 - slope + 0.12, y1 + 0.07, z1 + 0.06], roof, {bottom:true});
  return {fy0};
}
/** Bastingage : main courante à h au-dessus du livet, chandeliers tous les ~step m, de x0 à x1, des deux bords. */
export function rail(b, S, x0, x1, h = 0.55, step = 1.2, c = '#c9ced3', w = 0.045) {
  const n = Math.max(2, Math.round((x1 - x0) / step)), mid = S.WID / 2;
  for (const s of [-1, 1]) {
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const x = lerp(x0, x1, k / n), o = sheerAt(S, x), p = [x, o.ys + h, mid + s * (o.w - 0.06)];
      tube(b, [x, o.ys, p[2]], p, w, c);
      if (prev) tube(b, prev, p, w, c);
      prev = p;
    }
  }
}
/** Moteur hors-bord au tableau arrière : capot, embase. */
export function outboard(b, S, c = '#22262b') {
  const o = station(S, 0), mid = S.WID / 2, s = S.LEN / 7;
  box(b, [-0.42 * s, o.ys - 0.05, mid - 0.2 * s], [0.02, o.ys + 0.45 * s, mid + 0.2 * s], c);
  box(b, [-0.3 * s, Math.max(-0.5 * s, -S.draft), mid - 0.07 * s], [-0.12 * s, o.ys - 0.05, mid + 0.07 * s], '#3a3f45');
  box(b, [-0.44 * s, o.ys + 0.3 * s, mid - 0.21 * s], [-0.1 * s, o.ys + 0.38 * s, mid + 0.21 * s], '#d8dcdf', {bottom:true});
}
/** Pavillon plat (double face) au point p (local), largeur w, hauteur h, couleurs en bandes horizontales. */
export function flag(b, p, w, h, cols, wave = 0) {
  const n = cols.length;
  cols.forEach((c, k) => {
    const y0 = p[1] - h * k / n, y1 = p[1] - h * (k + 1) / n;
    b.f([[p[0], y0, p[2]], [p[0] - w, y0 + wave, p[2] + wave * 0.5], [p[0] - w, y1 + wave, p[2] + wave * 0.5], [p[0], y1, p[2]]], c);
  });
}

// ---------- modèles ----------
const C = {white:'#f4f2ec', off:'#e2ded2', red:'#c0392b', antifoul:'#7a2a22', black:'#22262b', grey:'#8a9096', steel:'#c9ced3', deck:'#c9c2b0'};
const BUILD = {
  rescue(b, S, parts) {
    const st = hull(b, S, {hull:'#e8741a', sheer:'#d2601a', boot:'#3a3f45', bottom:'#4a4f56', deck:'#4a4f56', inner:'#5a5f66', floor:'#6a6f76'}, true);
    // boudins : bourrelet orange tout autour (tubes épais le long du livet)
    for (const s of [-1, 1]) for (let k = 0; k + 1 < N; k++) { const a = st[k], q = st[k + 1]; tube(b, [a.x, a.ys, S.WID / 2 + s * a.w], [q.x, q.ys, S.WID / 2 + s * q.w], 0.34, '#ef7d22'); parts.tubes++; }
    // console de pilotage et son pare-brise, siège, arceau radar avec gyrophare (dessiné à part : clignote)
    box(b, [3.6, 0.3, 0.95], [4.4, 1.25, 1.65], C.white); parts.console = 1;
    b.faces.push({i:[[4.4, 1.25, 0.95], [4.4, 1.25, 1.65], [4.25, 1.6, 1.65], [4.25, 1.6, 0.95]].map(b.v), c:GLASS, ci:b.v([3.9, 1.0, 1.3])});
    box(b, [2.7, 0.3, 1.0], [3.2, 0.95, 1.6], '#2a2d31');
    for (const z of [0.55, 2.05]) { tube(b, [2.2, 0.5, z], [2.6, 2.2, z], 0.06, C.steel); tube(b, [3.1, 0.5, z], [2.7, 2.2, z], 0.06, C.steel); }
    tube(b, [2.6, 2.2, 0.55], [2.6, 2.2, 2.05], 0.06, C.steel); tube(b, [2.7, 2.2, 0.55], [2.7, 2.2, 2.05], 0.06, C.steel);
    box(b, [2.45, 2.22, 0.9], [2.85, 2.3, 1.7], '#d8dcdf');
    outboard(b, S); parts.motor = 1;
  },
  fishing(b, S, parts, o = {}) {
    hull(b, S, {hull:o.hull || '#2a5ea0', sheer:o.sheer || C.white, boot:o.boot || C.red, bottom:C.antifoul, deck:C.deck});
    rail(b, S, 0.4, S.LEN * 0.86, 0.6, 1.4); parts.rail = 1;
    const y0 = S.free + 0.02;
    cabin(b, {x0:6.2, x1:8.6, y0, y1:y0 + 2.1, z0:1.15, z1:S.WID - 1.15, slope:0.25, wins:[[6.5, 7.3], [7.5, 8.2]], yw0:y0 + 1.15, yw1:y0 + 1.75}); parts.cabin = 1;
    tube(b, [9.6, sheerAt(S, 9.6).ys, S.WID / 2], [9.6, y0 + 5.4, S.WID / 2], 0.16, C.white); parts.masts++;      // mât avant
    tube(b, [9.6, y0 + 4.2, S.WID / 2], [7.2, y0 + 2.2, S.WID / 2], 0.06, C.steel);                              // étai
    tube(b, [7.3, y0 + 2.15, S.WID / 2], [7.3, y0 + 3.4, S.WID / 2], 0.08, '#3a3f45');                            // antenne
    box(b, [7.0, y0 + 2.2, 1.75], [7.6, y0 + 2.35, S.WID - 1.75], '#d8312f');                                    // feu de toit
    // portique arrière et enrouleur de filet
    for (const z of [0.55, S.WID - 0.55]) tube(b, [0.7, y0, z], [0.9, y0 + 3.4, z], 0.16, '#e8a23a');
    tube(b, [0.9, y0 + 3.4, 0.55], [0.9, y0 + 3.4, S.WID - 0.55], 0.16, '#e8a23a'); parts.masts++;
    cylX(b, 2.2, 3.2, y0 + 0.55, S.WID / 2, 0.5, 8, '#3a6a3a', '#5a5f66');
    for (const z of [1.0, S.WID - 1.3]) box(b, [4.2, y0, z], [5.2, y0 + 0.4, z + 0.3], '#5a8ac0');               // caisses à poisson
  },
  committee(b, S, parts) {
    hull(b, S, {hull:C.white, sheer:'#1f3a6e', boot:'#1f3a6e', bottom:C.antifoul, deck:'#d8cdb4'});
    rail(b, S, 4.6, S.LEN * 0.88, 0.5, 1.2); parts.rail = 1;
    const y0 = S.free + 0.02;
    cabin(b, {x0:2.2, x1:6.4, y0, y1:y0 + 1.6, z0:0.6, z1:S.WID - 0.6, slope:0.45, wins:[[2.6, 3.4], [3.6, 4.4], [4.6, 5.5]], yw0:y0 + 0.75, yw1:y0 + 1.25}); parts.cabin = 1;
    tube(b, [1.2, y0, S.WID / 2], [1.2, y0 + 5.2, S.WID / 2], 0.1, '#cfcfcf'); parts.masts++;
    tube(b, [1.2, y0 + 4.6, S.WID / 2 - 0.9], [1.2, y0 + 4.6, S.WID / 2 + 0.9], 0.06, '#cfcfcf');                // vergue des pavillons
    box(b, [0.1, y0, 0.5], [1.0, y0 + 0.45, S.WID - 0.5], '#b5aa92');                                            // banc arrière
  },
  ferry(b, S, parts) {
    hull(b, S, {hull:'#1f3a6e', sheer:C.white, boot:C.red, bottom:C.antifoul, deck:'#b8bcc0'});
    const y0 = S.free, W = S.WID, ci = (x0, x1, y, z0, z1) => b.v([(x0 + x1) / 2, y, (z0 + z1) / 2]);
    // ponts superposés : chacun une boîte blanche et une bande de hublots sombres sur les flancs
    const tiers = [[8, 112, 6, 1.4], [16, 104, 5, 2.6], [30, 96, 4.2, 4.2]];
    let y = y0;
    for (const [x0, x1, h, inset] of tiers) {
      box(b, [x0, y, inset], [x1, y + h, W - inset], C.white, {bottom:true}); parts.decks++;
      for (const [zz, dz] of [[inset - 0.05, 1], [W - inset + 0.05, -1]]) {
        const c0 = ci(x0, x1, y + h / 2, zz + dz, zz + dz);
        b.faces.push({i:[[x0 + 2, y + h * 0.42, zz], [x1 - 2, y + h * 0.42, zz], [x1 - 2, y + h * 0.72, zz], [x0 + 2, y + h * 0.72, zz]].map(b.v), c:'#2a3b4f', ci:c0});
      }
      b.faces.push({i:[[x1 + 0.05, y + h * 0.4, inset + 1], [x1 + 0.05, y + h * 0.4, W - inset - 1], [x1 + 0.05, y + h * 0.75, W - inset - 1], [x1 + 0.05, y + h * 0.75, inset + 1]].map(b.v), c:'#2a3b4f', ci:ci(x1 - 2, x1 - 2, y + h / 2, W / 2, W / 2)});
      y += h;
    }
    // passerelle (aileron de pont), cheminée rouge à bande blanche, mâts radar, canots de sauvetage
    box(b, [88, y - 4.2, 1.0], [96, y - 0.6, W - 1.0], C.white, {bottom:true});
    for (const [y1, y2, c] of [[y, y + 4, '#d8312f'], [y + 4, y + 5, C.white], [y + 5, y + 7, '#d8312f']]) box(b, [30, y1, W / 2 - 2.6], [40, y2, W / 2 + 2.6], c, {bottom:true});
    box(b, [30.4, y + 7, W / 2 - 2.2], [39.6, y + 7.4, W / 2 + 2.2], '#22262b', {bottom:true}); parts.funnel = 1;
    tube(b, [90, y, W / 2], [90, y + 9, W / 2], 0.6, C.white); parts.masts++;
    for (let x = 34; x < 100; x += 13) for (const z of [1.3, W - 3.3]) box(b, [x, y0 + 7.2, z], [x + 6, y0 + 9.0, z + 2], '#f28a1c');
  },
  dinghy(b, S, parts, o = {}) {
    hull(b, S, {hull:o.hull || '#f2f2f2', sheer:'#a07850', boot:'#2a6fb5', bottom:'#7a2a22', inner:'#b89a6a', floor:'#a8885a'}, true);
    box(b, [1.6, 0.28, 0.25], [1.9, 0.36, S.WID - 0.25], '#a07850'); parts.bench = 1;
    outboard(b, S); parts.motor = 1;
  },
  smallFishing(b, S, parts) {
    hull(b, S, {hull:'#2a5f9e', sheer:C.white, boot:C.red, bottom:'#7a2a22', deck:'#e4ddcc'});
    const y0 = S.free + 0.02;
    cabin(b, {x0:1.8, x1:3.0, y0, y1:y0 + 1.15, z0:0.55, z1:S.WID - 0.55, slope:0.15, roof:'#c0392b', wins:[[2.05, 2.7]], yw0:y0 + 0.55, yw1:y0 + 0.9}); parts.cabin = 1;
    tube(b, [3.7, y0, S.WID / 2], [3.7, y0 + 2.4, S.WID / 2], 0.08, '#e8e8e8'); parts.masts++;
  },
};
const models = new Map();
/** Maquette : {body, lite, parts}. o : options du modèle (hull : couleur de coque). */
export function boatModel(kind, o = {}) {
  const key = kind + JSON.stringify(o);
  if (models.has(key)) return models.get(key);
  const S = BOATS[kind], b = builder(), parts = {tubes:0, masts:0, decks:0};
  BUILD[kind](b, S, parts, o);
  const body = b.mesh(), min = 0.012 * Math.max(1, (S.LEN / 6) ** 2);
  const K = {body, lite:{verts:body.verts, faces:body.faces.filter((f) => f.e || faceArea(body, f) >= min)}, parts, S};
  models.set(key, K);
  return K;
}

// ---------- pose et placement ----------
/** Pose sur la houle : centre (x, z), flottaison y, sens dir (+1 étrave vers +x), temps t (s), houle swell (0 calme à 1
 *  agitée), phase propre au bateau. */
export function boatPose(x, y, z, dir, t = 0, swell = 0.4, phase = 0) {
  return {x, y, z, dir:dir < 0 ? -1 : 1, yaw:dir < 0 ? Math.PI : 0,
    roll:swell * 0.07 * Math.sin(t * 1.1 + phase), pitch:swell * 0.035 * Math.sin(t * 0.83 + phase * 1.7), heave:swell * 0.12 * Math.sin(t * 0.97 + phase * 0.6)};
}
/** Maillage local → monde à la pose p : roulis (autour de l'axe x), tangage, lacet, pilonnement ; pivot au milieu. */
export function placeBoat(m, p, S, swayed = true) {
  const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), r = swayed ? p.roll || 0 : 0, q = swayed ? p.pitch || 0 : 0, h = swayed ? p.heave || 0 : 0;
  const cr = Math.cos(r), sr = Math.sin(r), cq = Math.cos(q), sq = Math.sin(q), px = S.LEN / 2, pz = S.WID / 2;
  return {faces:m.faces, verts:m.verts.map(([x, y, z]) => {
    let a = x - px, bz = z - pz;
    const y1 = y * cr - bz * sr; bz = y * sr + bz * cr;
    const a2 = a * cq - y1 * sq, y2 = a * sq + y1 * cq; a = a2;
    return [p.x + a * cy + bz * sy, p.y + h + y2, p.z - a * sy + bz * cy];
  })};
}
export const boatWorld = (kind, p, pt) => placeBoat({verts:[pt], faces:[]}, p, BOATS[kind]).verts[0];
/** Loin de la caméra (au-delà de la distance de détail du modèle) ? */
export const boatFar = (kind, camPos, p) => !camPos || Math.hypot(p.x - camPos[0], p.z - camPos[2]) > BOATS[kind].near;
/** Sillage (local, à plat sur l'eau) : V depuis le tableau arrière et moustaches d'étrave ; k : vitesse (0 à 1). */
export function wakeMesh(S, k) {
  const L = S.LEN * (0.6 + 1.6 * k), Wd = S.WID * (0.5 + 0.9 * k), y = 0.04, mid = S.WID / 2, o = station(S, 0), b = builder();
  for (const s of [-1, 1]) {
    b.f([[0, y, mid + s * o.w * 0.9], [0, y, mid + s * o.w * 0.5], [-L, y, mid + s * (Wd + o.w * 0.2)], [-L, y, mid + s * (Wd + o.w * 0.9)]], '#dfeef3');
    const bx = S.LEN * 0.92;
    b.f([[bx, y, mid + s * S.WID * 0.12], [bx - S.LEN * 0.3, y, mid + s * S.WID * 0.62], [bx - S.LEN * 0.36, y, mid + s * S.WID * 0.55]], '#eaf4f7');
  }
  b.f([[0.1, y, mid - o.w * 0.45], [0.1, y, mid + o.w * 0.45], [-L * 0.55, y, mid + o.w * 0.2], [-L * 0.55, y, mid - o.w * 0.2]], '#f2f8fa');
  return b.mesh();
}
const wakes = new Map();
/** Maillages à la pose p : coque et superstructures (allégées si lite), sillage si speed > 0 (0 à 1), extra : maillages
 *  locaux propres à l'image (gyrophare, pavillons qui battent). */
export function boatMeshes(kind, p, {lite = false, speed = 0, extra = [], o = {}} = {}) {
  const K = boatModel(kind, o), S = K.S, out = [placeBoat(lite ? K.lite : K.body, p, S)];
  for (const e of extra) out.push(placeBoat(e, p, S));
  if (speed > 0.02) {
    const key = kind + Math.round(speed * 10);
    if (!wakes.has(key)) wakes.set(key, wakeMesh(S, Math.round(speed * 10) / 10));
    out.unshift(placeBoat(wakes.get(key), p, S, false));
  }
  return out;
}

/** Pavois de fête (bateau de la procession) : guirlandes de petits pavillons de l'étrave au mât et du mât au portique,
 *  couronne de fleurs posée sur le pont à l'avant (local, modèle fishing). */
let festive = null;
export function festoonMesh() {
  if (festive) return festive;
  const S = BOATS.fishing, b = builder(), mid = S.WID / 2, y0 = S.free + 0.02, cols = ['#d8312f', '#f2c230', '#1f5ab0', '#ffffff', '#2e9d5a'];
  const line = (a, c, n, k0) => { for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, sag = Math.sin(t * Math.PI) * 0.35, p = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag, mid];
    b.f([[p[0] - 0.18, p[1], p[2]], [p[0] + 0.18, p[1], p[2]], [p[0], p[1] - 0.42, p[2]]], cols[(k + k0) % cols.length]); } };
  const stem = [S.LEN + 0.05, sheerAt(S, S.LEN).ys + 0.3], mast = [9.6, y0 + 5.3], gantry = [0.9, y0 + 3.4];
  line(stem, mast, 6, 0); line(mast, gantry, 14, 2);
  for (const [a, c] of [[stem, mast], [mast, gantry]]) { const n = 10; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, P = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.35];
    const p = P(t0), q = P(t1); b.f([[p[0], p[1], mid - 0.012], [q[0], q[1], mid - 0.012], [q[0], q[1] + 0.03, mid + 0.012], [p[0], p[1] + 0.03, mid + 0.012]], '#3a3f45'); } }
  // couronne : anneau vert et fleurs, posée à plat sur le pont avant
  const cx = 10.4, cy = sheerAt(S, cx).ys + 0.05, R = 0.55, n = 12;
  for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n, a1 = (k + 1) * 2 * Math.PI / n, P = (r, t) => [cx + Math.cos(t) * r, cy, mid + Math.sin(t) * r];
    b.f([P(R, a), P(R, a1), P(R - 0.2, a1), P(R - 0.2, a)], '#3f8f3a');
    const f = P(R - 0.1, a); b.f([[f[0] - 0.07, cy + 0.02, f[2] - 0.07], [f[0] + 0.07, cy + 0.02, f[2] - 0.07], [f[0] + 0.07, cy + 0.1, f[2] + 0.07], [f[0] - 0.07, cy + 0.1, f[2] + 0.07]], cols[k % 4]); }
  festive = b.mesh();
  return festive;
}
/** Bateau dessiné par un module (api du registre) : maillages (allégés au loin ou sur appareil lent), sillage, peintures
 *  decals(p, scene) si assez près. Rien derrière la caméra. Renvoie la pose. */
export function drawBoat(api, kind, x, y, z, dir, {speed = 0, swell = 0.4, phase = 0, extra = [], o = {}, decals = null, t} = {}) {
  const sc = api.scene;
  if (kind !== 'ferry' && api.project?.([x, y + 1, z]) === null) return null;
  const time = t ?? (typeof performance !== 'undefined' ? performance.now() / 1000 : 0), p = boatPose(x, y, z, dir, time, swell, phase);
  const far = boatFar(kind, sc?.camPos, p), lite = far || !!api.lite?.();
  for (const m of boatMeshes(kind, p, {lite, speed, extra, o})) api.mesh(m);
  if (decals && !far && sc?.project && sc.camPos) for (const s of decals(p, sc)) api.sprite(s, true);
  return p;
}

// ---------- peintures dans le plan des faces ----------
/** Plan du flanc au couple x (côté W : z = WID) : origine (à mi-hauteur entre livet et bouchain, un peu devant), axe U
 *  (sens de lecture pour le spectateur) et V (vers le bas le long du flanc évasé). */
function flankPlane(S, x, W, f = 0.45) {
  const o = sheerAt(S, x), s = W ? 1 : -1, dy = o.yc - o.ys, dz = s * (o.wc - o.w), L = Math.hypot(dy, dz);
  const y = lerp(o.ys, o.yc, f), w = lerp(o.w, o.wc, f), ny = s * dz / L, nz = -s * dy / L; // normale extérieure (flanc évasé : vers le bas)
  return {O:[x, y + ny * 0.025, S.WID / 2 + s * w + nz * 0.025], U:[W ? -1 : 1, 0, 0], V:[0, dy / L, dz / L], h:L};
}
/** Inscriptions du flanc tourné vers la caméra : texte (nom) à l'abscisse x, en blanc ou couleur, taille en cm. */
export function flankText(kind, p, project, camF, camPos, items) {
  const S = BOATS[kind], W = sideTowards(p, camPos) === 'W', world = (pt) => boatWorld(kind, p, pt), out = [];
  for (const it of items) {
    const P = flankPlane(S, it.x, W, it.f ?? 0.45), half = it.w * 50, hh = it.size * 0.8;
    const d = decal(world, P.O, P.U, P.V, [[-half, -hh], [half, -hh], [-half, hh], [half, hh]], project, camF, (g) => {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = it.color || '#ffffff';
      g.font = `${it.weight || 800} ${it.size}px ${it.font || SANS}`; g.fillText(it.text, 0, 0, it.w * 100);
    });
    d.text = it.text; out.push(d);
  }
  return out;
}
/** Personnage peint de profil (tourné vers +u), debout, pieds en y0 (1 unité = 1 cm) : gilet, casque ou bonnet. */
export function paintCrew(g, x, y0, look = {}) {
  const {coat = '#e8741a', skin = '#e0ac85', pants = '#2b3046', hat = '#f2f2f2'} = look;
  g.fillStyle = pants; g.fillRect(x - 7, y0 - 80, 14, 80);
  g.beginPath(); g.moveTo(x - 11, y0 - 78); g.lineTo(x + 10, y0 - 78); g.lineTo(x + 9, y0 - 140); g.quadraticCurveTo(x, y0 - 148, x - 10, y0 - 140); g.closePath(); fillC(g, coat);
  g.strokeStyle = coat; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 2, y0 - 134); g.lineTo(x + 18, y0 - 112); g.lineTo(x + 26, y0 - 118); g.stroke();
  ellipse(g, x + 1, y0 - 158, 10, 11, 0, skin); ellipse(g, x + 10, y0 - 157, 2.5, 3, 0, skin);
  g.beginPath(); g.ellipse(x, y0 - 163, 11.5, 8, 0, Math.PI, Math.PI * 2); fillC(g, hat);
}
/** Pilote derrière la vitre latérale de la cabine (xa..xb, yw0..yw1, parois z0/z1) : reflet et silhouette. */
export function cabinPilot(kind, p, project, camF, camPos, win, look) {
  const W = sideTowards(p, camPos) === 'W', zz = W ? win.z1 + 0.02 : win.z0 - 0.02, world = (pt) => boatWorld(kind, p, pt);
  const cx = (win.xa + win.xb) / 2, hw = (win.xb - win.xa) * 50, hh = (win.yw1 - win.yw0) * 50;
  return decal(world, [cx, (win.yw0 + win.yw1) / 2, zz], [1, 0, 0], [0, -1, 0], [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]], project, camF, (g) => {
    g.save(); g.beginPath(); g.rect(-hw, -hh, 2 * hw, 2 * hh); g.clip();
    const gr = g.createLinearGradient(0, -hh, 0, hh); gr.addColorStop(0, '#5f84a0'); gr.addColorStop(1, '#22384c'); g.fillStyle = gr; g.fillRect(-hw, -hh, 2 * hw, 2 * hh);
    g.globalAlpha = 0.9; paintCrew(g, -hw * 0.1, hh + 120, look); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(-hw + 6, -hh); g.lineTo(-hw + 22, -hh); g.lineTo(-hw + 2, hh); g.lineTo(-hw - 14, hh); g.closePath(); g.fill();
    g.restore();
  });
}

/** Équipage debout sur le pont, peint dans le plan médian du bateau (z = WID / 2) : [{x, y (pieds), look}]. */
export function deckCrew(kind, p, project, camF, crew) {
  const S = BOATS[kind], world = (pt) => boatWorld(kind, p, pt);
  return crew.map((c) => decal(world, [c.x, c.y, S.WID / 2], [1, 0, 0], [0, -1, 0], [[-30, -175], [30, -175], [-30, 0], [30, 0]], project, camF, (g) => paintCrew(g, 0, 0, c.look)));
}
/** Gyrophare du canot des sauveteurs sur l'arceau (local) : phase 0 bleu, 1 rouge. */
const RESCUE_LIGHT = [0, 1].map((ph) => { const b = builder();
  box(b, [2.5, 2.3, 1.05], [2.8, 2.46, 1.25], ph ? '#2a4a7a' : '#4aa0ff'); box(b, [2.5, 2.3, 1.35], [2.8, 2.46, 1.55], ph ? '#ff4a3a' : '#7a2420');
  for (const f of b.faces) if (f.c === '#4aa0ff' || f.c === '#ff4a3a') f.e = true; return b.mesh(); });
export const rescueLight = (ph) => RESCUE_LIGHT[ph ? 1 : 0];

/** Pavillons de course du comité (local) : pavillon P bleu à carré blanc (hissé : up), et pavillon jaune et rouge ; t (s)
 *  : ils battent au vent. */
export function committeeFlags(up, t = 0) {
  const S = BOATS.committee, b = builder(), y = S.free + 0.02 + 4.6, mid = S.WID / 2, w = Math.sin(t * 5) * 0.05;
  flag(b, [1.15, y - 0.05, mid + 0.8], 0.9, 0.6, ['#f2c230', '#d8312f'], w);
  if (up) { flag(b, [1.15, y - 0.05, mid - 0.8], 0.9, 0.6, ['#2a6fb5'], w); flag(b, [0.85, y - 0.25, mid - 0.79], 0.3, 0.2, ['#ffffff'], w); }
  return b.mesh();
}

// ---------- canot et petit bateau de pêche du bout est de la digue (east-art.js) ----------
/** Maillage d'un bateau dans le repère d'east-art.js : étrave vers +z, quille en y = 0, centre en x = z = 0. */
export function eastBoatMesh(kind, color) {
  const K = boatModel(kind, color ? {hull:color} : {}), S = K.S, yk = -S.draft;
  return {faces:K.body.faces, verts:K.body.verts.map(([x, y, z]) => [-(z - S.WID / 2), y - yk, x - S.LEN / 2])};
}
