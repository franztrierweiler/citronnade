// Casino de Villers-sur-Mer, en face du stand de l'autre côté de l'avenue : façade arrondie vers la mer, embellie dans le
// style balnéaire Belle Époque de Villers (brique saumon à bandeaux de pierre blanche, ardoise gris foncé) :
// - rotonde en demi-cercle : socle, arcades vitrées en plein cintre entre piliers de pierre, bandeau, balcon filant à
//   balustres, étage de portes-fenêtres cintrées entre piliers de brique, entablement, corniche, balustrade de toit ;
//   tambour à oculus, dôme d'ardoise à côtes blanches, lanternon et épi doré ;
// - avant-corps d'entrée : grande baie en arc encadrée de pierre, marquise de verre et fer forgé à lambrequin, attique
//   portant l'enseigne « CASINO » (lettres dorées sur fond bleu nuit), fronton blanc et fleuron doré ;
// - ailes cubiques en brique à mansardes et lucarnes blanches, corps arrière ;
// - à l'ouest, accolé, le bâtiment normand blanc à colombages (pignon pointu, lambrequins, épi) : « RESTAURANT »,
//   « CINEMA » ;
// - parvis : massifs de lavande, bornes, trois mâts à drapeaux (France, Europe, Normandie).
// Trois versions (vue drone, niveau de détail de decor.js : lodHidden) : détaillée jusqu'à CASINO.near mètres, simple
// jusqu'à CASINO.far, en blocs au-delà. Repère : x vers l'est, z vers la mer ; vue depuis la mer, l'est est à gauche.
import { builder, box, rect, poly, archPts, balusters, facet, south, west, east, north, at, cone, drum, sign, signCells, GLASS } from './mesh-kit.js';

/** Emprise (x de l'annexe normande à l'aile est), centre et rayon de la rotonde, distances des niveaux de détail. */
export const CASINO = {x0:4.5, x1:40, cx:26, cz:-27, R:10, back:-34, near:90, far:320};
const C = {
  brick:'#d98a62', brick2:'#cf7d55', brickGap:'#a9654a', stone:'#f3eee4', stone2:'#e8e1d2', socle:'#bdb5a6', cornice:'#fbf8f1',
  slate:['#4a505c', '#434955'], slateTop:'#3d434e', zinc:'#b8bcc2', gold:'#d4a72c', navy:'#1f3b5a', iron:'#2b3a33', canopy:'#b9d0dc',
  plaster:'#f6f3ec', timber:'#33363f', lav:['#8e79c2', '#9a86cc'], leaf:'#557f40', mast:'#f4f4f4',
  blue:'#1f4fa0', red:'#d23a32', white:'#ffffff', eu:'#1f3f9a', yellow:'#f2c230',
};
const Y = {socle:0.6, rdc:4.6, band:5.2, etage:9.2, ent:10.6, cor:11.0, par:11.8}; // hauteurs de la rotonde
const PAV = {x0:21.6, x1:30.4, zf:-15.8, zb:-19.5, top:12.6, apex:15.4};               // avant-corps d'entrée
const WING = {w:[12, 16], e:[36, 40], zf:-22, h:9.6, roof:12.2};                       // ailes
const ANNEX = {x0:4.5, x1:12, zf:-17.5, zb:-29, eave:7.0, ridge:13.4};               // bâtiment normand

// ---------- rotonde ----------

// pans de la rotonde : angles de 0 (est) à π (ouest), avant (z = cz + R) en π/2 ; pans cachés par l'avant-corps omis
function facets(n, R = CASINO.R) {
  const {cx, cz} = CASINO, P = (a, r) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r], out = [];
  for (let k = 0; k < n; k++) {
    const a0 = k * Math.PI / n, a1 = (k + 1) * Math.PI / n, p0 = P(a1, R), p1 = P(a0, R); // de l'ouest vers l'est : a croît vers la droite vue de face
    const hidden = Math.max(Math.abs(p0[0] - cx), Math.abs(p1[0] - cx)) < (PAV.x1 - PAV.x0) / 2 && n > 6;
    out.push({a0, a1, F:facet(p0, p1), hidden, P});
  }
  return out;
}
function rotunda(b, lvl) {
  const {cx, cz, R} = CASINO, n = lvl === 2 ? 14 : lvl === 1 ? 8 : 6, ci = b.v([cx, 5, cz]);
  for (const {F, hidden, a0, a1, P} of facets(n)) {
    const w = F.w;
    // corniche, balustrade de toit et terrasse : sur tous les pans (l'avant-corps passe devant)
    if (lvl === 2) {
      const pts = (r, y) => [[...P(a1, r)], [...P(a0, r)]].map((p) => [p[0], y, p[1]]);
      const [o0, o1] = pts(R + 0.35, Y.cor), [i0, i1] = pts(R, Y.cor);
      b.f([i0, i1, o1, o0], C.cornice, b.v([cx, Y.cor - 1, cz]));                                     // dessus de la corniche
      const Fc = facet(P(a1, R + 0.35), P(a0, R + 0.35)); rect(b, Fc, 0, Fc.w, Y.ent, Y.cor, C.cornice, ci);
      const Fp = facet(P(a1, R + 0.1), P(a0, R + 0.1));
      balusters(b, Fp, 0, Fp.w, Y.cor, Y.par - 0.12, C.stone, C.stone2, ci, 0, 0.3, 0.14, 0.2);
      rect(b, Fp, 0, Fp.w, Y.par - 0.12, Y.par, C.cornice, ci);
    } else rect(b, F, 0, w, Y.ent, lvl ? Y.par : Y.cor, C.stone, ci);
    // terrasse du toit, du tambour à la balustrade
    { const r0 = 5.4, pts = [[...P(a1, r0)], [...P(a0, r0)], [...P(a0, R)], [...P(a1, R)]].map((p) => [p[0], lvl === 2 ? Y.cor : lvl ? Y.par : Y.cor, p[1]]);
      b.f(pts, C.zinc, b.v([cx, 6, cz])); }
    if (hidden) continue;
    if (lvl === 0) { // en bloc : mur de brique, une bande de vitres
      rect(b, F, 0, w, 0, Y.ent, C.brick, ci); rect(b, F, w * 0.12, w * 0.88, 1.2, 8.4, GLASS, ci, 0.05); continue;
    }
    if (lvl === 1) { // simple : socle, arcades, bandeau, étage, entablement ; une vitre par niveau
      rect(b, F, 0, w, 0, Y.socle, C.socle, ci); rect(b, F, 0, w, Y.socle, Y.rdc, C.stone, ci); rect(b, F, 0, w, Y.rdc, Y.band, C.stone2, ci);
      rect(b, F, 0, w, Y.band, Y.etage, C.brick, ci); rect(b, F, 0, w, Y.etage, Y.ent, C.stone, ci);
      rect(b, F, w * 0.2, w * 0.8, 0.9, 4.2, GLASS, ci, 0.04); rect(b, F, w * 0.24, w * 0.76, 5.6, 8.6, GLASS, ci, 0.04);
      continue;
    }
    // détaillé
    const p = 0.42;
    rect(b, F, 0, w, 0, Y.socle, C.socle, ci);
    rect(b, F, 0, p, Y.socle, Y.rdc, C.stone, ci); rect(b, F, w - p, w, Y.socle, Y.rdc, C.stone, ci); rect(b, F, p, w - p, Y.socle, Y.rdc, C.stone2, ci);
    poly(b, F, archPts(p + 0.08, w - p - 0.08, Y.socle + 0.15, Y.rdc - 0.25, 6), GLASS, ci, 0.03);    // arcade vitrée
    rect(b, F, 0, w, Y.rdc, Y.band, C.stone, ci);                                                      // bandeau
    for (const [y0, y1, c] of [[Y.band, 7.1, C.brick], [7.1, 7.35, C.stone], [7.35, Y.etage, C.brick]]) { rect(b, F, 0, p, y0, y1, c, ci); rect(b, F, w - p, w, y0, y1, c, ci); }
    const kw = 0.22, km = w / 2;
    rect(b, F, p, w - p, Y.band, 8.85, C.brick2, ci); rect(b, F, p, km - kw / 2, 8.85, Y.etage, C.brick2, ci);
    rect(b, F, km - kw / 2, km + kw / 2, 8.85, Y.etage, C.stone, ci); rect(b, F, km + kw / 2, w - p, 8.85, Y.etage, C.brick2, ci); // clé de l'arc
    poly(b, F, archPts(p + 0.14, w - p - 0.14, Y.band + 0.05, 8.8, 6), GLASS, ci, 0.03);               // porte-fenêtre cintrée
    rect(b, F, 0, w, Y.etage, Y.etage + 0.25, C.stone2, ci); rect(b, F, 0, w, Y.etage + 0.25, Y.ent, C.stone, ci); // entablement
    // balcon filant : dalle, balustrade
    const pts = (r, y) => [[...P(a1, r)], [...P(a0, r)]].map((q) => [q[0], y, q[1]]);
    const [o0, o1] = pts(R + 0.9, Y.band), [i0, i1] = pts(R, Y.band);
    b.f([i0, i1, o1, o0], C.stone, b.v([cx, Y.band - 1, cz]));
    const Fb = facet(P(a1, R + 0.9), P(a0, R + 0.9));
    rect(b, Fb, 0, Fb.w, Y.band - 0.22, Y.band, C.stone, ci);
    balusters(b, Fb, 0, Fb.w, Y.band, Y.band + 0.82, C.stone, C.brickGap, ci, 0.0, 0.22, 0.1, 0.16);
    rect(b, Fb, 0, Fb.w, Y.band + 0.82, Y.band + 0.95, C.cornice, ci);
  }
  // tambour, dôme d'ardoise à côtes, lanternon, épi
  const nd = lvl === 2 ? 16 : lvl === 1 ? 8 : 6, ytop = lvl === 2 ? Y.cor : lvl ? Y.par : Y.cor;
  const dci = drum(b, cx, cz, 5.6, ytop, 13.6, nd, C.stone, Math.PI / nd);
  if (lvl === 2) for (let k = 0; k < nd; k++) { // oculus sur les pans tournés vers la mer
    const a = (k + 0.5) * 2 * Math.PI / nd + Math.PI / nd; if (Math.sin(a) < 0.2) continue;
    const r = 5.6 * Math.cos(Math.PI / nd), Fo = facet([cx + Math.cos(a - 0.15) * r, cz + Math.sin(a - 0.15) * r], [cx + Math.cos(a + 0.15) * r, cz + Math.sin(a + 0.15) * r], -1);
    const m = Fo.w / 2, pts = []; for (let j = 0; j < 8; j++) { const t = j * Math.PI / 4 + Math.PI / 8; pts.push([m + Math.cos(t) * 0.45, 12.3 + Math.sin(t) * 0.45]); }
    poly(b, Fo, pts, GLASS, dci, 0.04);
  }
  if (lvl) { const k0 = b.verts.length, cc = drum(b, cx, cz, 6.1, 13.6, 13.9, nd, C.cornice, Math.PI / nd); b.f(Array.from({length:nd}, (_, k) => b.verts[k0 + 2 * k + 1]), C.cornice, cc); } // corniche du tambour
  const rings = (lvl === 2 ? [0, 22, 44, 64, 80] : lvl ? [0, 40, 75] : [0, 70]).map((d) => d * Math.PI / 180);
  const o = b.verts.length, Rd = 5.9, yb = 13.9, Hd = 5.4;
  for (const ph of rings) for (let k = 0; k < nd; k++) { const a = (k + 0.5) * 2 * Math.PI / nd; b.verts.push([cx + Math.cos(a) * Rd * Math.cos(ph), yb + Hd * Math.sin(ph), cz + Math.sin(a) * Rd * Math.cos(ph)]); }
  const dc = b.v([cx, yb + 0.5, cz]);
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < nd; k++) {
    const p = o + j * nd + k, q = o + j * nd + (k + 1) % nd;
    b.faces.push({i:[p, q, q + nd, p + nd], c:C.slate[(k + j) % 2], ci:dc});
  }
  const top = o + (rings.length - 1) * nd, ytopD = yb + Hd * Math.sin(rings[rings.length - 1]), rTop = Rd * Math.cos(rings[rings.length - 1]);
  if (lvl === 2) { // côtes de pierre blanche sur le dôme (pièces centrées sur les joints des pans, légèrement en saillie)
    for (let k = 0; k < nd; k += 2) for (let j = 0; j < rings.length - 1; j++) {
      const a = (k + 1) * 2 * Math.PI / nd, d = 0.13, pt = (ph, s) => { const r = Rd * Math.cos(ph) + 0.05; return [cx + Math.cos(a + s / Math.max(r, 0.5)) * r, yb + Hd * Math.sin(ph) + 0.02, cz + Math.sin(a + s / Math.max(r, 0.5)) * r]; };
      b.f([pt(rings[j], -d), pt(rings[j], d), pt(rings[j + 1], d), pt(rings[j + 1], -d)], C.cornice, dc);
    }
  }
  // haut du dôme, lanternon, toit et épi doré
  const lr = Math.min(rTop * 0.9, 1.1);
  b.f(Array.from({length:nd}, (_, k) => b.verts[top + k]).reverse(), C.slateTop, dc);
  if (lvl === 0) { cone(b, cx, cz, lr, ytopD, ytopD + 2.4, 4, C.stone); return; }
  const lci = drum(b, cx, cz, lr, ytopD, ytopD + 1.8, 8, lvl === 2 ? [C.stone, GLASS] : C.stone, Math.PI / 8);
  void lci;
  cone(b, cx, cz, lr + 0.25, ytopD + 1.8, ytopD + 3.6, 8, C.slate, Math.PI / 8);
  box(b, [cx - 0.22, ytopD + 3.6, cz - 0.22], [cx + 0.22, ytopD + 4.05, cz + 0.22], C.gold, {bottom:1});
  if (lvl === 2) box(b, [cx - 0.05, ytopD + 4.05, cz - 0.05], [cx + 0.05, ytopD + 5.1, cz + 0.05], C.gold, {bottom:1});
}

// ---------- avant-corps d'entrée ----------

function pavilion(b, lvl) {
  const {x0, x1, zf, zb, top, apex} = PAV, xm = (x0 + x1) / 2, F = south(zf);
  const ci = box(b, [x0, 0, zb], [x1, top, zf], C.brick, {front:1, bottom:1, back:1});
  if (lvl === 0) { rect(b, F, x0, x1, 0, top, C.brick, ci); rect(b, F, xm - 2.2, xm + 2.2, 0.6, 9.4, GLASS, ci, 0.05); }
  else {
    const fx0 = xm - 2.8, fx1 = xm + 2.8; // cadre de pierre de la baie
    rect(b, F, x0, fx0, 0, Y.socle, C.socle, ci); rect(b, F, fx1, x1, 0, Y.socle, C.socle, ci);
    if (lvl === 2) { // brique à chaînes d'angle de pierre (harpes)
      for (const [a0, a1] of [[x0, fx0], [fx1, x1]]) {
        const edge = a0 === x0 ? [a0, a0 + 0.55] : [a1 - 0.55, a1], inner = a0 === x0 ? [a0 + 0.55, a1] : [a0, a1 - 0.55];
        for (let k = 0, y = Y.socle; y < 10.6 - 1e-6; k++) { const y1 = Math.min(10.6, y + 0.6); rect(b, F, edge[0], edge[1], y, y1, k % 2 ? C.stone2 : C.stone, ci); y = y1; }
        rect(b, F, inner[0], inner[1], Y.socle, Y.rdc, C.brick, ci); rect(b, F, inner[0], inner[1], Y.rdc, Y.band, C.stone, ci); rect(b, F, inner[0], inner[1], Y.band, 10.6, C.brick, ci);
      }
    } else { rect(b, F, x0, fx0, Y.socle, 10.6, C.brick, ci); rect(b, F, fx1, x1, Y.socle, 10.6, C.brick, ci); }
    rect(b, F, fx0, fx1, 0, 10.6, C.stone, ci);
    poly(b, F, archPts(fx0 + 0.45, fx1 - 0.45, 0.05, 10.0, lvl === 2 ? 8 : 4), GLASS, ci, 0.03);       // grande baie en arc
    // attique et enseigne « CASINO »
    const cell = 0.18, sw = signCells('CASINO') * cell, sa = xm - sw / 2;
    rect(b, F, x0, sa, 10.6, top, C.stone, ci); rect(b, F, sa + sw, x1, 10.6, top, C.stone, ci);
    rect(b, F, sa, sa + sw, 10.6, 10.8, C.stone, ci);
    if (lvl === 2) { const s = sign(b, F, 'CASINO', sa, 10.8, cell, C.navy, C.gold, ci); rect(b, F, sa, sa + sw, 10.8 + s.h, top, C.stone, ci); }
    else { rect(b, F, sa, sa + sw, 10.8, 12.42, C.navy, ci); rect(b, F, sa, sa + sw, 12.42, top, C.stone, ci); }
  }
  // fronton, toit en bâtière derrière, fleuron doré
  const ex = 0.25, L = [x0 - ex, top], Rr = [x1 + ex, top], A = [xm, apex];
  if (lvl) box(b, [x0 - ex, top - 0.3, zf - 0.05], [x1 + ex, top, zf + 0.3], C.cornice, {bottom:1, back:1});
  const pci = b.v([xm, top + 1, (zf + zb) / 2]);
  b.f([[L[0], top, zf], [Rr[0], top, zf], [A[0], apex, zf]], C.stone, pci);
  b.f([[L[0], top, zb], [A[0], apex, zb], [Rr[0], top, zb]], C.stone, pci);
  b.f([[L[0], top, zf], [A[0], apex, zf], [A[0], apex, zb], [L[0], top, zb]], C.slate[0], pci);
  b.f([[Rr[0], top, zf], [Rr[0], top, zb], [A[0], apex, zb], [A[0], apex, zf]], C.slate[1], pci);
  if (lvl === 2) {
    const Fp = south(zf), pts = []; for (let j = 0; j < 8; j++) { const t = j * Math.PI / 4; pts.push([xm + Math.cos(t) * 0.55, top + 1.05 + Math.sin(t) * 0.55]); }
    poly(b, Fp, pts, C.gold, pci, 0.03);                                                                  // médaillon doré du tympan
    box(b, [xm - 0.3, apex - 0.1, zf - 0.3], [xm + 0.3, apex + 0.5, zf + 0.1], C.gold, {bottom:1});        // fleuron
    box(b, [xm - 0.12, apex + 0.5, zf - 0.18], [xm + 0.12, apex + 1.2, zf - 0.02], C.gold, {bottom:1});
    // marquise de verre et fer forgé : verrière, rive à lambrequin, consoles ; marches
    const mx0 = xm - 3.1, mx1 = xm + 3.1, mz = -14.3, y0 = 4.25, y1 = 3.95;
    b.f([[mx0, y0, zf], [mx1, y0, zf], [mx1, y1, mz], [mx0, y1, mz]], C.canopy, b.v([xm, 0, zf + 0.5]));
    const Fm = south(mz), teeth = 10, tw = (mx1 - mx0) / teeth, pts2 = [[mx0, y1 + 0.08], [mx1, y1 + 0.08]];
    for (let k = teeth; k >= 0; k--) { pts2.push([mx0 + k * tw, y1 - 0.32]); if (k) pts2.push([mx0 + (k - 0.5) * tw, y1 - 0.18]); }
    poly(b, Fm, [[mx0, y1 + 0.08], [mx1, y1 + 0.08], ...pts2.slice(2)], C.iron);
    for (const x of [mx0 + 0.15, mx1 - 0.15]) b.f([[x, y0 - 1.3, zf], [x, y0, zf], [x, y1, mz]], C.iron);
    for (let k = 0; k < 3; k++) box(b, [xm - 2.6 + k * 0.15, 0, zf], [xm + 2.6 - k * 0.15, 0.17 * (3 - k), zf + 0.9 - k * 0.3], C.stone, {bottom:1, back:1});
  }
}

// ---------- ailes, corps arrière ----------

function wing(b, [x0, x1], lvl, outer) {
  const {zf, h, roof} = WING, zb = CASINO.back, ci = box(b, [x0, 0, zb], [x1, h, zf], C.brick, lvl === 2 ? {front:1, bottom:1, top:1, [outer]:1} : {bottom:1, top:1});
  if (lvl === 2) {
    const faces = [[south(zf), x0, x1, 1], [outer === 'left' ? west(x0) : east(x1), outer === 'left' ? zb : -zf, outer === 'left' ? zf : -zb, 4]];
    for (const [F, a0, a1, bays] of faces) {
      rect(b, F, a0, a1, 0, Y.socle, C.socle, ci);
      for (const [y0, y1, c] of [[Y.socle, 4.6, C.brick], [4.6, 5.0, C.stone], [5.0, 9.0, C.brick], [9.0, h, C.stone]]) {
        const bw = (a1 - a0) / bays;
        for (let k = 0; k < bays; k++) {
          const b0 = a0 + k * bw, b1 = b0 + bw;
          if (c !== C.brick) { rect(b, F, b0, b1, y0, y1, c, ci); continue; }
          const m = (b0 + b1) / 2, ww = Math.min(1.5, bw * 0.45);
          rect(b, F, b0, m - ww / 2 - 0.15, y0, y1, c, ci); rect(b, F, m + ww / 2 + 0.15, b1, y0, y1, c, ci);
          rect(b, F, m - ww / 2 - 0.15, m + ww / 2 + 0.15, y0, y1, C.stone, ci);                     // encadrement de pierre
          poly(b, F, archPts(m - ww / 2, m + ww / 2, y0 + 0.5, y1 - 0.45, 4), GLASS, ci, 0.03);
        }
      }
    }
    box(b, [x0 - 0.3, h - 0.25, zb], [x1 + 0.3, h + 0.05, zf + 0.3], C.cornice, {bottom:1, back:1});
  } else if (lvl === 1) { const F = south(zf); rect(b, F, x0 + 0.6, x1 - 0.6, 1.2, 8.4, GLASS, ci, 0.04); }
  // brisis d'ardoise (mansarde), terrasson, lucarnes
  const e = 0.25, d = 0.9, Lx0 = x0 - e, Lx1 = x1 + e, Lz0 = zb, Lz1 = zf + e, rci = b.v([(x0 + x1) / 2, h, (zf + zb) / 2]);
  const lo = [[Lx0, Lz1], [Lx1, Lz1], [Lx1, Lz0], [Lx0, Lz0]], hi = [[Lx0 + d, Lz1 - d], [Lx1 - d, Lz1 - d], [Lx1 - d, Lz0], [Lx0 + d, Lz0]];
  for (let k = 0; k < 4; k++) { const a = lo[k], bb = lo[(k + 1) % 4], c2 = hi[(k + 1) % 4], dd = hi[k]; b.f([[a[0], h, a[1]], [bb[0], h, bb[1]], [c2[0], roof, c2[1]], [dd[0], roof, dd[1]]], C.slate[k % 2], rci); }
  b.f(hi.map(([x, z]) => [x, roof, z]), C.slateTop, rci);
  if (lvl === 2) {
    const dorm = (F, a, ci2) => { // lucarne blanche à fronton
      const w = 0.95, y0 = h + 0.25, y1 = h + 1.45;
      const lo2 = at(F, a - w / 2, y0, 0.05), hi2 = at(F, a + w / 2, y1, -0.75);
      const dc = box(b, [Math.min(lo2[0], hi2[0]), y0, Math.min(lo2[2], hi2[2])], [Math.max(lo2[0], hi2[0]), y1, Math.max(lo2[2], hi2[2])], C.cornice, {bottom:1});
      rect(b, F, a - w / 2 + 0.18, a + w / 2 - 0.18, y0 + 0.15, y1 - 0.12, GLASS, dc, 0.07);
      b.f([at(F, a - w / 2 - 0.05, y1, 0.07), at(F, a + w / 2 + 0.05, y1, 0.07), at(F, a, y1 + 0.5, 0.07)], C.cornice, ci2);
      void ci2;
    };
    dorm(south(zf + e), (x0 + x1) / 2, rci);
    const Fo = outer === 'left' ? west(x0 - e) : east(x1 + e);
    for (let k = 0; k < 3; k++) { const z = zb + 2.5 + k * 3.6; dorm(Fo, outer === 'left' ? z : -z, rci); }
  }
}
function backBody(b, lvl) {
  const x0 = WING.w[1], x1 = WING.e[0], z0 = CASINO.back, z1 = CASINO.cz, h = lvl === 2 ? Y.cor : lvl ? Y.par : Y.cor;
  const ci = box(b, [x0, 0, z0], [x1, h, z1], C.brick, {front:1, top:1, bottom:1, left:1, right:1});
  for (let k = 0; k < 4; k++) b.f([[x0 + k * 5, h, z1], [x0 + (k + 1) * 5, h, z1], [x0 + (k + 1) * 5, h, z0], [x0 + k * 5, h, z0]], C.zinc, ci); // toit en quatre carreaux
  if (lvl === 2) { const F = north(z0); for (let k = 0; k < 6; k++) rect(b, F, -x1 + 1 + k * 3.2, -x1 + 2.6 + k * 3.2, 5.6, 8.4, GLASS, ci, 0.03); }
}

// ---------- bâtiment normand ----------

function annex(b, lvl) {
  const {x0, x1, zf, zb, eave, ridge} = ANNEX, xm = (x0 + x1) / 2, F = south(zf);
  const ci = box(b, [x0, 0, zb], [x1, eave, zf], C.plaster, lvl ? {front:1, bottom:1, top:1, right:1, left:1} : {front:1, bottom:1, top:1, right:1});
  const gci = b.v([xm, eave + 1, (zf + zb) / 2]);
  const gable = (FF, z) => [[x0 - 0.3, eave, z], [x1 + 0.3, eave, z], [xm, ridge, z]];
  if (lvl === 0) { rect(b, F, x0, x1, 0, eave, C.plaster, ci); rect(b, F, x0 + 0.8, x1 - 0.8, 1.0, 5.8, GLASS, ci, 0.05); b.f(gable(F, zf), C.plaster, gci); }
  else {
    const posts = [x0, x0 + 2.2, x1 - 2.2, x1], pw = 0.24;
    rect(b, F, x0, x1, 0, 0.5, C.socle, ci);
    // rez-de-chaussée : poteaux sombres, vitrines ; enseigne « RESTAURANT »
    for (let k = 0; k < 3; k++) {
      const a0 = posts[k] + (k ? pw / 2 : pw), a1 = posts[k + 1] - (k < 2 ? pw / 2 : pw);
      rect(b, F, a0, a1, 0.5, 3.0, C.plaster, ci);
      if (k === 1) rect(b, F, a0 + 0.3, a1 - 0.3, 0.5, 2.6, GLASS, ci, 0.03); else rect(b, F, a0 + 0.3, a1 - 0.3, 0.9, 2.6, GLASS, ci, 0.03);
    }
    posts.forEach((p, k) => rect(b, F, k ? (k === 3 ? p - pw : p - pw / 2) : p, k === 3 ? p : k ? p + pw / 2 : p + pw, 0.5, 3.0, C.timber, ci));
    const cell = lvl === 2 ? 0.1 : 0, sw = signCells('RESTAURANT') * 0.1;
    if (lvl === 2) { rect(b, F, x0, xm - sw / 2, 3.0, 3.9, C.timber, ci); rect(b, F, xm + sw / 2, x1, 3.0, 3.9, C.timber, ci); sign(b, F, 'RESTAURANT', xm - sw / 2, 3.0, cell, C.timber, C.white, ci); }
    else rect(b, F, x0, x1, 3.0, 3.9, C.timber, ci);
    // étage à pans de bois : sablière, poteaux, croix de Saint-André, deux fenêtres
    rect(b, F, x0, x1, 3.9, 4.1, C.timber, ci); rect(b, F, x0, x1, 6.8, eave, C.timber, ci);
    for (let k = 0; k < 3; k++) {
      const a0 = posts[k] + (k ? pw / 2 : pw), a1 = posts[k + 1] - (k < 2 ? pw / 2 : pw);
      rect(b, F, a0, a1, 4.1, 6.8, C.plaster, ci);
      if (lvl < 2) continue;
      if (k === 1) { rect(b, F, a0 + 0.4, a1 - 0.4, 4.6, 6.4, GLASS, ci, 0.03); continue; }
      const t = 0.14; // croix de Saint-André
      poly(b, F, [[a0, 4.1], [a0 + t, 4.1], [a1, 6.8 - t], [a1, 6.8], [a1 - t, 6.8], [a0, 4.1 + t]], C.timber, ci, 0.02);
      poly(b, F, [[a1 - t, 4.1], [a1, 4.1], [a1, 4.1 + t], [a0 + t, 6.8], [a0, 6.8], [a0, 6.8 - t]], C.timber, ci, 0.025);
    }
    posts.forEach((p, k) => rect(b, F, k ? (k === 3 ? p - pw : p - pw / 2) : p, k === 3 ? p : k ? p + pw / 2 : p + pw, 4.1, 6.8, C.timber, ci));
    // pignon : enduit, poinçon, entrait, « CINEMA », lambrequins, épi
    if (lvl === 2) {
      const cw = 0.12, sw2 = signCells('CINEMA') * cw, ys = 7.5, half = (y) => (x1 + 0.3 - xm) * (1 - (y - eave) / (ridge - eave));
      poly(b, F, [[xm - half(eave), eave], [xm + half(eave), eave], [xm + half(ys), ys], [xm - half(ys), ys]], C.plaster, gci);
      const s = sign(b, F, 'CINEMA', xm - sw2 / 2, ys, cw, C.plaster, C.timber, gci), yt = ys + s.h;
      poly(b, F, [[xm - half(ys), ys], [xm - sw2 / 2, ys], [xm - sw2 / 2, yt], [xm - half(yt), yt]], C.plaster, gci);
      poly(b, F, [[xm + sw2 / 2, ys], [xm + half(ys), ys], [xm + half(yt), yt], [xm + sw2 / 2, yt]], C.plaster, gci);
      poly(b, F, [[xm - half(yt), yt], [xm + half(yt), yt], [xm, ridge]], C.plaster, gci);
      rect(b, F, xm - half(10.0) + 0.3, xm + half(10.0) - 0.3, 9.9, 10.1, C.timber, gci, 0.02);          // entrait
      rect(b, F, xm - 0.1, xm + 0.1, 10.1, ridge - 0.4, C.timber, gci, 0.02);                              // poinçon
      for (const s2 of [-1, 1]) poly(b, F, [[xm + s2 * 0.1, 10.9], [xm + s2 * 0.1, 11.1], [xm + s2 * 1.4, 10.1], [xm + s2 * 1.15, 10.1]], C.timber, gci, 0.02);
      const pts = []; for (let j = 0; j < 8; j++) { const t = j * Math.PI / 4; pts.push([xm + Math.cos(t) * 0.35, 11.6 + Math.sin(t) * 0.35]); }
      poly(b, F, pts, GLASS, gci, 0.03);
      for (const s2 of [-1, 1]) { // lambrequins : planche de rive dentelée
        const n = 9, P0 = [xm + s2 * (x1 + 0.4 - xm), eave - 0.05], P1 = [xm, ridge + 0.1], pts2 = [P0, P1];
        const along = (t, dy) => [P1[0] + (P0[0] - P1[0]) * t, P1[1] + (P0[1] - P1[1]) * t - dy];
        for (let k = 0; k <= n; k++) { pts2.push(along(k / n, 0.45)); if (k < n) pts2.push(along((k + 0.5) / n, 0.22)); }
        poly(b, F, pts2, C.timber, undefined, 0.12);
      }
      box(b, [xm - 0.06, ridge, zf - 0.1], [xm + 0.06, ridge + 1.2, zf + 0.02], C.timber, {bottom:1});
      cone(b, xm, zf - 0.04, 0.16, ridge + 0.9, ridge + 1.5, 4, C.timber);
    } else b.f(gable(F, zf), C.plaster, gci);
    // pignon ouest (côté rue) : poteaux sombres
    // pignon ouest (côté rue) en carreaux : poteaux sombres, panneaux d'enduit, fenêtres centrées sur leur panneau
    const Fw = west(x0), nP = 4, pw2 = 0.24, step = (zf - zb) / nP;
    rect(b, Fw, zb, zf, 0, 0.5, C.socle, ci);
    for (let k = 0; k <= nP; k++) { const z = zb + k * step; rect(b, Fw, Math.max(zb, z - pw2 / 2), Math.min(zf, z + pw2 / 2), 0.5, eave, C.timber, ci); }
    for (let k = 0; k < nP; k++) {
      const z0 = zb + k * step + pw2 / 2, z1 = zb + (k + 1) * step - pw2 / 2, zm = (z0 + z1) / 2;
      for (const [y0, y1] of [[0.5, 3.9], [3.9, eave]]) { rect(b, Fw, z0, z1, y0, y1, C.plaster, ci); if (lvl === 2) rect(b, Fw, zm - 0.6, zm + 0.6, (y0 + y1) / 2 - 0.85, (y0 + y1) / 2 + 0.85, GLASS, ci, 0.03); }
    }
  }
  b.f([[x0 - 0.3, eave, zb], [xm, ridge, zb], [x1 + 0.3, eave, zb]], C.plaster, gci);
  b.f([[x0 - 0.3, eave, zf + 0.3], [xm, ridge, zf + 0.3], [xm, ridge, zb - 0.3], [x0 - 0.3, eave, zb - 0.3]], C.slate[0], gci);
  b.f([[x1 + 0.3, eave, zf + 0.3], [x1 + 0.3, eave, zb - 0.3], [xm, ridge, zb - 0.3], [xm, ridge, zf + 0.3]], C.slate[1], gci);
}

// ---------- parvis ----------

function forecourt(b) {
  // massifs de lavande (bas, bordés de pierre), bornes
  for (const [a0, a1] of [[5, 10.5], [13, 21], [31, 34.5], [37.2, 39.8]]) {
    box(b, [a0, 0, -15.6], [a1, 0.3, -14.5], C.stone2, {bottom:1});
    for (let x = a0 + 0.2, k = 0; x < a1 - 0.3; x += 1.4, k++) box(b, [x, 0.3, -15.4], [Math.min(a1 - 0.2, x + 1.3), 0.75, -14.7], C.lav[k % 2], {bottom:1, back:1});
  }
  for (let x = 4.8; x < 40; x += 2.4) if (x < PAV.x0 - 2.5 || x > PAV.x1 + 2.5) box(b, [x - 0.1, 0, -14.25], [x + 0.1, 0.8, -14.05], C.stone, {bottom:1});
  // trois mâts et leurs drapeaux (France, Europe, Normandie), à l'est de l'entrée, flottant vers l'ouest au-dessus du parvis
  [[33, 'fr'], [35.85, 'eu'], [38.6, 'no']].forEach(([x, kind]) => {
    box(b, [x - 0.08, 0, -15.1], [x + 0.08, 11, -14.94], C.mast, {bottom:1});
    box(b, [x - 0.14, 11, -15.16], [x + 0.14, 11.28, -14.88], C.gold, {bottom:1});
    const z = -15.02, y1 = 10.7, y0 = 9.1, L = 2.4, xa = x - 0.1 - L, q = (u0, u1, v0, v1, c) => b.f([[xa + u0, v0, z], [xa + u1, v0, z], [xa + u1, v1, z], [xa + u0, v1, z]], c);
    if (kind === 'fr') { q(2 * L / 3, L, y0, y1, C.blue); q(L / 3, 2 * L / 3, y0, y1, C.white); q(0, L / 3, y0, y1, C.red); } // bleu à la hampe
    else if (kind === 'eu') { q(0, L, y0, y1, C.eu); for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4, cx = L / 2 + Math.cos(t) * 0.48, cy = (y0 + y1) / 2 + Math.sin(t) * 0.48; b.f([[xa + cx - 0.06, cy - 0.06, z + 0.01], [xa + cx + 0.06, cy - 0.06, z + 0.01], [xa + cx + 0.06, cy + 0.06, z + 0.01], [xa + cx - 0.06, cy + 0.06, z + 0.01]], C.yellow); } }
    else { q(0, L, y0, y1, C.red); for (const [u, v] of [[0.7, 10.25], [1.5, 9.55]]) b.f([[xa + u - 0.35, v - 0.14, z + 0.01], [xa + u + 0.35, v - 0.14, z + 0.01], [xa + u + 0.35, v + 0.14, z + 0.01], [xa + u - 0.35, v + 0.14, z + 0.01]], C.yellow); }
  });
}

/** Maillages du casino : détaillé (lvl 2), simple (1), en blocs (0). */
export function casinoMesh(lvl) {
  const b = builder();
  rotunda(b, lvl); pavilion(b, lvl); backBody(b, lvl);
  wing(b, WING.w, lvl, 'left'); wing(b, WING.e, lvl, 'right');
  annex(b, lvl);
  if (lvl === 2) forecourt(b);
  else for (const x of [33, 35.85, 38.6]) box(b, [x - 0.1, 0, -15.12], [x + 0.1, 11, -14.92], C.mast, {bottom:1});
  return b.mesh();
}
/** Ancien casino du décor d'origine (src/engine/monde3d.js : boîte sur la rue, x de 8 à 40, façade en z = −3,5). */
export function isOldCasino(m) {
  if (m.casino || m.town) return false;
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
  return lo[0] >= 7.9 && hi[0] <= 40.1 && lo[2] >= -13.1 && hi[2] <= -3.4 && lo[1] >= -0.01 && m.faces.every((f) => ['#f2f0ea', '#d8d4ca', '#4a6a88', '#1f3b5a'].includes(f.c));
}
