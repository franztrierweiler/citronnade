// Manoir normand du front de mer, à gauche du casino vue depuis la mer (à l'est, après la rue de la colonne 40) : grande
// villa typique de Villers, brique rouge au rez-de-chaussée, étage à pans de bois bleu nuit sur enduit blanc (croix de
// Saint-André, losanges, chevrons), toits pentus de tuiles plates rouge-orangé ; avant-corps à pignon sur la mer (oculus
// trilobé, lambrequins, aisseliers, épi de faîtage), tourelle d'angle en encorbellement à toit en poivrière très pointu,
// lucarne à pignon, haute cheminée de brique couronnée de créneaux blancs avec mitrons, fenêtres à petits bois,
// jardinières de géraniums ; jardin, haie, arbres, muret et grille en fer forgé, portail.
// Trois versions (vue drone, lodHidden de decor.js) : détaillée jusqu'à MANOR.near mètres, simple jusqu'à MANOR.far, en
// blocs au-delà. Même découpage que casino.js (mesh-kit.js : carreaux coplanaires, pièces en saillie centrées).
import { builder, box, rect, poly, archPts, south, west, east, at, cone, drum, GLASS } from './mesh-kit.js';

/** Lot (x de 52 au bout des maisons), corps principal, avant-corps, tourelle ; distances des niveaux de détail. */
export const MANOR = {x0:52, x1:76, near:60, far:320};
const B = {x0:55.5, x1:72.5, zf:-20, zb:-30, eave:7.5, ridge:14};          // corps principal
const P = {x0:58.5, x1:65.5, zf:-18, eave:7.5, ridge:13.4};                // avant-corps à pignon
const TW = {x:72.4, z:-20.1, r:1.9, y0:4.3, y1:11.6, top:19.8};             // tourelle d'angle
const C = {
  brick:'#a9472f', brick2:'#9b3f2a', stone:'#efe9dc', socle:'#b3aa9a', plaster:'#f6f2e8', timber:'#1f2a48', tile:['#c0602f', '#b4562b'],
  tileTop:'#a84e28', frame:'#fbfaf6', geranium:'#d8312f', planter:'#f4f2ec', leaf:['#4f7d3c', '#43703a'], hedge:'#45703a',
  iron:'#22262c', gravel:'#ddd3bd', pot:'#b0603a', lawn:'#7aa35a',
};

// fenêtre à petits bois : vitres et petits bois en carreaux coplanaires (cols × rows vitres), sur un tableau de pierre
function window_(b, F, a0, a1, y0, y1, ci, cols = 2, rows = 3, off = 0.02, arch = false) {
  const t = 0.07, w = (a1 - a0 - t * (cols + 1)) / cols, h = (y1 - y0 - t * (rows + 1)) / rows;
  rect(b, F, a0 - 0.12, a1 + 0.12, y1, y1 + 0.18, C.stone, ci, off); // linteau
  for (let r = 0; r <= rows; r++) rect(b, F, a0, a1, y0 + r * (h + t), y0 + r * (h + t) + t, C.frame, ci, off);
  for (let r = 0; r < rows; r++) {
    const yb = y0 + t + r * (h + t);
    for (let c = 0; c <= cols; c++) rect(b, F, a0 + c * (w + t), a0 + c * (w + t) + t, yb, yb + h, C.frame, ci, off);
    for (let c = 0; c < cols; c++) rect(b, F, a0 + t + c * (w + t), a0 + t + c * (w + t) + w, yb, yb + h, GLASS, ci, off);
  }
  void arch;
}
// jardinière de géraniums sous une fenêtre
function planter(b, F, a0, a1, y, ci) {
  const p0 = at(F, a0, y - 0.35, 0.02), p1 = at(F, a1, y, 0.42);
  const lo = [Math.min(p0[0], p1[0]), y - 0.35, Math.min(p0[2], p1[2])], hi = [Math.max(p0[0], p1[0]), y, Math.max(p0[2], p1[2])];
  box(b, lo, hi, C.planter, {bottom:1});
  box(b, [lo[0] + 0.05, y, lo[2] + 0.05], [hi[0] - 0.05, y + 0.25, hi[2] - 0.05], {top:C.geranium, side:'#3f6f35'}, {bottom:1});
  void ci;
}
// pan de bois d'un panneau (a0..a1, y0..y1) : motif centré sur le panneau (croix, losange, chevron)
function timberPanel(b, F, a0, a1, y0, y1, kind, ci, off = 0.025) {
  const t = 0.13, am = (a0 + a1) / 2, ym = (y0 + y1) / 2;
  if (kind === 'cross') {
    poly(b, F, [[a0, y0], [a0 + t, y0], [a1, y1 - t], [a1, y1], [a1 - t, y1], [a0, y0 + t]], C.timber, ci, off);
    poly(b, F, [[a1 - t, y0], [a1, y0], [a1, y0 + t], [a0 + t, y1], [a0, y1], [a0, y1 - t]], C.timber, ci, off + 0.005);
  } else if (kind === 'diamond') {
    const hw = (a1 - a0) / 2 - 0.05, hh = (y1 - y0) / 2 - 0.05;
    poly(b, F, [[am, ym - hh], [am + hw, ym], [am, ym + hh], [am - hw, ym], [am, ym - hh + t * 1.4], [am - hw + t * 1.4, ym], [am, ym + hh - t * 1.4], [am + hw - t * 1.4, ym], [am, ym - hh + t * 1.4]].slice(0, 4), C.timber, ci, off);
    poly(b, F, [[am, ym - hh + 0.2], [am + hw - 0.2, ym], [am, ym + hh - 0.2], [am - hw + 0.2, ym]], C.plaster, ci, off + 0.005);
  } else { // chevrons : deux V emboîtés
    for (const d of [0, 0.55]) poly(b, F, [[a0, y0 + d], [am, y1 - 0.5 + d * 0.2], [a1, y0 + d], [a1, y0 + d + t], [am, y1 - 0.5 + d * 0.2 + t], [a0, y0 + d + t]], C.timber, ci, off + d * 0.01);
  }
}
// planche de rive dentelée (lambrequin) de P0 (bas) à P1 (faîte), sur un pignon de plan F, en saillie off
function lambrequin(b, F, P0, P1, off, n = 8) {
  const along = (t, dy) => [P1[0] + (P0[0] - P1[0]) * t, P1[1] + (P0[1] - P1[1]) * t - dy], pts = [P0, P1];
  for (let k = 0; k <= n; k++) { pts.push(along(k / n, 0.42)); if (k < n) pts.push(along((k + 0.5) / n, 0.2)); }
  poly(b, F, pts, C.timber, undefined, off);
}
// épi de faîtage ouvragé : tige, boules, pointe
function finial(b, x, y, z, s = 1) {
  box(b, [x - 0.07 * s, y, z - 0.07 * s], [x + 0.07 * s, y + 1.6 * s, z + 0.07 * s], C.timber, {bottom:1});
  for (const [yy, r] of [[0.35, 0.2], [0.9, 0.15]]) box(b, [x - r * s, y + yy * s, z - r * s], [x + r * s, y + (yy + 0.3) * s, z + r * s], C.pot, {bottom:1});
  cone(b, x, z, 0.1 * s, y + 1.6 * s, y + 2.2 * s, 4, C.timber);
}
// toit à deux pans, faîtage le long de x (pignons à l'ouest et à l'est), pans découpés en n carreaux
function roofX(b, x0, x1, zf, zb, yb, yt, n, ov = 0.4) {
  const zm = (zf + zb) / 2, ci = b.v([(x0 + x1) / 2, yb + 0.5, zm]), xs = [];
  for (let k = 0; k <= n; k++) xs.push(x0 - ov + (x1 - x0 + 2 * ov) * k / n);
  for (let k = 0; k < n; k++) {
    b.f([[xs[k], yb, zf + ov], [xs[k + 1], yb, zf + ov], [xs[k + 1], yt, zm], [xs[k], yt, zm]], C.tile[k % 2], ci);
    b.f([[xs[k], yb, zb - ov], [xs[k], yt, zm], [xs[k + 1], yt, zm], [xs[k + 1], yb, zb - ov]], C.tile[(k + 1) % 2], ci);
  }
  return ci;
}
// toit à deux pans, faîtage le long de z (pignon sur la mer en zf)
function roofZ(b, x0, x1, zf, zb, yb, yt, ov = 0.4) {
  const xm = (x0 + x1) / 2, ci = b.v([xm, yb + 0.5, (zf + zb) / 2]);
  b.f([[x0 - ov, yb, zf + ov], [xm, yt, zf + ov], [xm, yt, zb], [x0 - ov, yb, zb]], C.tile[0], ci);
  b.f([[x1 + ov, yb, zf + ov], [x1 + ov, yb, zb], [xm, yt, zb], [xm, yt, zf + ov]], C.tile[1], ci);
  return ci;
}
// cheminée de brique couronnée de créneaux blancs, mitrons
function chimney(b, x0, z0, x1, z1, y0, y1, detail) {
  box(b, [x0, y0, z0], [x1, y1, z1], C.brick, {bottom:1});
  if (!detail) return;
  box(b, [x0 - 0.12, y1, z0 - 0.12], [x1 + 0.12, y1 + 0.35, z1 + 0.12], C.stone, {bottom:1});
  const w = 0.24;
  for (const [x, z] of [[x0 - 0.12, z0 - 0.12], [x1 + 0.12 - w, z0 - 0.12], [x0 - 0.12, z1 + 0.12 - w], [x1 + 0.12 - w, z1 + 0.12 - w], [(x0 + x1) / 2 - w / 2, z0 - 0.12], [(x0 + x1) / 2 - w / 2, z1 + 0.12 - w]])
    box(b, [x, y1 + 0.35, z], [x + w, y1 + 0.65, z + w], C.stone, {bottom:1});
  for (const x of [x0 + 0.3, x1 - 0.3]) drum(b, x, (z0 + z1) / 2, 0.14, y1 + 0.35, y1 + 1.0, 6, C.pot);
}
// arbre rond (comme town.js : couronne arrondie en trois bandes, dessus clair, dessous foncé), tronc
function tree(b, x, z, r, h, n = 7) {
  const o = b.verts.length, y = 1.0, hgt = h - y;
  b.verts.push([x, y + hgt * 0.5, z], [x, h, z], [x, y + 0.2, z]);
  const ring = (rr, yy) => { const k0 = b.verts.length; for (let k = 0; k < n; k++) { const a = x + k * 2 * Math.PI / n; b.verts.push([x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr]); } return k0; };
  const lo = ring(r * 0.9, y + hgt * 0.32), hi = ring(r * 0.86, y + hgt * 0.68);
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    b.faces.push({i:[lo + k1, lo + k, o + 2], c:C.leaf[1], ci:o}, {i:[lo + k, lo + k1, hi + k1, hi + k], c:C.leaf[0], ci:o}, {i:[hi + k, hi + k1, o + 1], c:C.leaf[0], ci:o});
  }
  box(b, [x - 0.15, 0, z - 0.15], [x + 0.15, y + hgt * 0.32, z + 0.15], '#6b4a2e', {bottom:1, top:1});
}

// ---------- étages ----------

// façade d'un volume : socle, rez-de-chaussée de brique (fenêtres, jardinières), bandeau, étage à pans de bois
function storeys(b, F, a0, a1, bays, ci, detail, motifs) {
  rect(b, F, a0, a1, 0, 0.7, C.socle, ci);
  const bw = (a1 - a0) / bays;
  for (let k = 0; k < bays; k++) {
    const b0 = a0 + k * bw, b1 = b0 + bw, m = (b0 + b1) / 2, ww = Math.min(1.5, bw * 0.5);
    // rez-de-chaussée : brique, chaîne de pierre aux angles du volume
    const q0 = k === 0 ? b0 + 0.45 : b0, q1 = k === bays - 1 ? b1 - 0.45 : b1;
    if (k === 0) for (let j = 0, y = 0.7; y < 4.0 - 1e-6; j++) { const y1 = Math.min(4.0, y + 0.5); rect(b, F, b0, b0 + 0.45, y, y1, j % 2 ? C.stone : C.brick2, ci); y = y1; }
    if (k === bays - 1) for (let j = 0, y = 0.7; y < 4.0 - 1e-6; j++) { const y1 = Math.min(4.0, y + 0.5); rect(b, F, b1 - 0.45, b1, y, y1, j % 2 ? C.stone : C.brick2, ci); y = y1; }
    if (detail) {
      rect(b, F, q0, m - ww / 2, 0.7, 4.0, C.brick, ci); rect(b, F, m + ww / 2, q1, 0.7, 4.0, C.brick, ci);
      rect(b, F, m - ww / 2, m + ww / 2, 0.7, 1.2, C.brick, ci); rect(b, F, m - ww / 2, m + ww / 2, 3.4, 4.0, C.brick, ci);
      rect(b, F, m - ww / 2, m + ww / 2, 1.2, 3.4, C.stone, ci);
      window_(b, F, m - ww / 2 + 0.1, m + ww / 2 - 0.1, 1.3, 3.25, ci, 2, 3);
      planter(b, F, m - ww / 2, m + ww / 2, 1.25, ci);
    } else { // simple : vitre coplanaire, entourée de brique
      rect(b, F, q0, m - ww / 2, 0.7, 4.0, C.brick, ci); rect(b, F, m + ww / 2, q1, 0.7, 4.0, C.brick, ci);
      rect(b, F, m - ww / 2, m + ww / 2, 0.7, 1.3, C.brick, ci); rect(b, F, m - ww / 2, m + ww / 2, 3.3, 4.0, C.brick, ci);
      rect(b, F, m - ww / 2, m + ww / 2, 1.3, 3.3, GLASS, ci);
    }
  }
  rect(b, F, a0, a1, 4.0, 4.3, C.stone, ci);
  // étage à pans de bois : sablière basse et haute, poteaux, panneaux à motifs, fenêtres
  rect(b, F, a0, a1, 4.3, 4.5, C.timber, ci); rect(b, F, a0, a1, 7.2, 7.5, C.timber, ci);
  for (let k = 0; k < bays; k++) {
    const b0 = a0 + k * bw, b1 = b0 + bw, m = (b0 + b1) / 2, ww = Math.min(1.3, bw * 0.45), t = 0.18;
    rect(b, F, b0, b0 + t, 4.5, 7.2, C.timber, ci); if (k === bays - 1) rect(b, F, b1 - t, b1, 4.5, 7.2, C.timber, ci);
    const p0 = b0 + t, p1 = k === bays - 1 ? b1 - t : b1;
    if (!detail) { // simple : vitre coplanaire, entourée d'enduit
      rect(b, F, p0, m - ww / 2, 4.5, 7.2, C.plaster, ci); rect(b, F, m + ww / 2, p1, 4.5, 7.2, C.plaster, ci);
      rect(b, F, m - ww / 2, m + ww / 2, 4.5, 5.0, C.plaster, ci); rect(b, F, m - ww / 2, m + ww / 2, 6.8, 7.2, C.plaster, ci);
      rect(b, F, m - ww / 2, m + ww / 2, 5.0, 6.8, GLASS, ci); continue;
    }
    const wa = m - ww / 2 - 0.12, wb = m + ww / 2 + 0.12;
    for (const [s0, s1] of [[p0, wa], [wb, p1]]) { rect(b, F, s0, s1, 4.5, 7.2, C.plaster, ci); if (s1 - s0 > 0.5) timberPanel(b, F, s0, s1, 4.5, 7.2, motifs[(k + (s0 === p0 ? 0 : 1)) % motifs.length], ci); }
    rect(b, F, wa, wb, 4.5, 4.9, C.plaster, ci); rect(b, F, wa, wb, 6.9, 7.2, C.plaster, ci); rect(b, F, wa, wb, 4.9, 6.9, C.timber, ci);
    window_(b, F, wa + 0.1, wb - 0.1, 5.0, 6.8, ci, 2, 3);
  }
}
// pignon à pans de bois sur le plan F (a0..a1 à l'égout yb, faîte yt), poinçon, entrait, oculus trilobé ou fenêtre
function gable(b, F, a0, a1, yb, yt, ci, detail, opening = 'oculus') {
  const am = (a0 + a1) / 2, half = (y) => (am - a0) * (1 - (y - yb) / (yt - yb));
  poly(b, F, [[a0, yb], [a1, yb], [am, yt]], C.plaster, ci);
  if (!detail) return;
  const yc = yb + (yt - yb) * 0.42, yo = yc + (yt - yc) * 0.38, T = C.timber;
  rect(b, F, am - half(yc) + 0.2, am + half(yc) - 0.2, yc - 0.1, yc + 0.1, T, ci, 0.02);                     // entrait
  rect(b, F, am - 0.09, am + 0.09, yb, yc - 0.1, T, ci, 0.02);                                             // poteau sous l'entrait
  rect(b, F, am - 0.09, am + 0.09, yo + 0.75, yt - 0.3, T, ci, 0.02);                                      // poinçon
  for (const s of [-1, 1]) {
    const xa = am + s * 0.09, xb = am + s * (half(yc) - 0.35);
    poly(b, F, [[xa, yb + 0.15], [xa, yb + 0.4], [xb, yc - 0.1], [xb - s * 0.25, yc - 0.1]], T, ci, 0.024); // écharpes en V
    poly(b, F, [[am + s * 0.95, yc + 0.1], [am + s * 1.2, yc + 0.1], [am + s * 0.12, yo + 0.95], [am + s * 0.09, yo + 0.7]], T, ci, 0.024); // arbalétriers autour de l'oculus
  }
  if (opening === 'oculus') { // oculus trilobé : r(θ) = 0,42 + 0,12 cos 3θ, encadré de pierre
    const ring = (r0, k) => Array.from({length:18}, (_, j) => { const t = j * Math.PI / 9 + Math.PI / 2, r = (r0 + k * Math.cos(3 * (t - Math.PI / 2))); return [am + Math.cos(t) * r, yo + Math.sin(t) * r]; });
    poly(b, F, ring(0.6, 0.14), C.stone, ci, 0.03); poly(b, F, ring(0.45, 0.12), GLASS, ci, 0.034);
  } else window_(b, F, am - 0.55, am + 0.55, yc + 0.2, yc + 1.5, ci, 2, 2, 0.03);
}

// ---------- villa ----------

function villa(b, lvl) {
  const detail = lvl === 2, mot = ['cross', 'diamond', 'chevron'];
  // corps principal
  const ci = box(b, [B.x0, 0, B.zb], [B.x1, B.eave, B.zf], C.plaster, lvl ? {front:1, bottom:1, top:1, left:1, right:1} : {bottom:1, top:1});
  if (lvl) {
    storeys(b, east(B.x1), -B.zf, -B.zb, 4, ci, detail, ['diamond', 'cross']);
    storeys(b, south(B.zf), P.x1, B.x1, 3, ci, detail, mot);
    storeys(b, south(B.zf), B.x0, P.x0, 1, ci, detail, ['chevron']);
    storeys(b, west(B.x0), B.zb, B.zf, 4, ci, detail, ['cross', 'diamond']);
  } else rect(b, south(B.zf), B.x0 + 1, B.x1 - 1, 1.2, 6.8, GLASS, ci, 0.04);
  roofX(b, B.x0, B.x1, B.zf, B.zb, B.eave, B.ridge, lvl ? 4 : 1);
  const gc = b.v([(B.x0 + B.x1) / 2, B.eave + 1, (B.zf + B.zb) / 2]);
  gable(b, west(B.x0), B.zb - 0.4, B.zf + 0.4, B.eave, B.ridge, gc, detail, 'window');
  gable(b, east(B.x1), -B.zf - 0.4, -B.zb + 0.4, B.eave, B.ridge, gc, false);
  if (detail) for (const zz of [B.zf + 0.5, B.zb - 0.5]) lambrequin(b, west(B.x0), [zz, B.eave - 0.05], [(B.zf + B.zb) / 2, B.ridge + 0.1], 0.38);
  // avant-corps à pignon sur la mer
  const pci = box(b, [P.x0, 0, B.zf - 1], [P.x1, P.eave, P.zf], C.plaster, lvl ? {front:1, bottom:1, top:1, back:1} : {bottom:1, top:1, back:1});
  if (lvl) storeys(b, south(P.zf), P.x0, P.x1, 2, pci, detail, ['cross', 'diamond']);
  else rect(b, south(P.zf), P.x0 + 0.8, P.x1 - 0.8, 1.2, 6.8, GLASS, pci, 0.04);
  roofZ(b, P.x0, P.x1, P.zf, (B.zf + B.zb) / 2, P.eave, P.ridge, 0.45);
  const pg = b.v([(P.x0 + P.x1) / 2, P.eave + 1, P.zf - 2]);
  gable(b, south(P.zf + 0.0), P.x0, P.x1, P.eave, P.ridge, pg, detail, 'oculus');
  if (detail) {
    const Fz = south(P.zf + 0.45), xm = (P.x0 + P.x1) / 2;
    lambrequin(b, Fz, [P.x0 - 0.5, P.eave - 0.05], [xm, P.ridge + 0.12], 0, 9); lambrequin(b, Fz, [P.x1 + 0.5, P.eave - 0.05], [xm, P.ridge + 0.12], 0, 9);
    finial(b, xm, P.ridge, P.zf + 0.3, 1.1);
    for (const x of [P.x0 + 0.1, P.x1 - 0.1]) b.f([[x, P.eave - 1.0, P.zf], [x, P.eave, P.zf], [x, P.eave, P.zf + 0.4]], C.timber); // aisseliers
    // porte d'entrée au milieu de l'avant-corps, auvent de tuiles sur consoles
    const xm2 = (P.x0 + P.x1) / 2, dx0 = xm2 - 0.85, dx1 = xm2 + 0.85;
    rect(b, south(P.zf), xm2 - 0.55, xm2 + 0.55, 0.7, 3.0, '#5a3a22', pci, 0.03);
    b.f([[dx0, 3.7, P.zf], [dx1, 3.7, P.zf], [dx1, 3.25, P.zf + 1.1], [dx0, 3.25, P.zf + 1.1]], C.tile[0], b.v([xm2, 0, P.zf + 0.5]));
    for (const x of [dx0 + 0.1, dx1 - 0.1]) b.f([[x, 2.7, P.zf], [x, 3.7, P.zf], [x, 3.25, P.zf + 1.1]], C.timber);
  }
  // lucarne à pignon entre l'avant-corps et la tourelle
  if (lvl) {
    const lx0 = 66.6, lx1 = 68.6, lz = B.zf - 0.6, y0 = B.eave + 1.2, y1 = y0 + 1.7, lm = (lx0 + lx1) / 2;
    const lci = box(b, [lx0, y0, lz - 2.2], [lx1, y1, lz], C.plaster, {bottom:1, top:1, back:1, front:1});
    const Fl = south(lz);
    rect(b, Fl, lx0, lx1, y0, y1, C.plaster, lci); if (detail) window_(b, Fl, lx0 + 0.35, lx1 - 0.35, y0 + 0.2, y1 - 0.15, lci, 2, 2, 0.02); else rect(b, Fl, lx0 + 0.4, lx1 - 0.4, y0 + 0.3, y1 - 0.2, GLASS, lci, 0.03);
    roofZ(b, lx0, lx1, lz, lz - 2.2, y1, y1 + 1.5, 0.25);
    poly(b, Fl, [[lx0, y1], [lx1, y1], [lm, y1 + 1.5]], C.plaster, lci);
    if (detail) { const Fz = south(lz + 0.25); lambrequin(b, Fz, [lx0 - 0.3, y1 - 0.05], [lm, y1 + 1.55], 0, 4); lambrequin(b, Fz, [lx1 + 0.3, y1 - 0.05], [lm, y1 + 1.55], 0, 4); finial(b, lm, y1 + 1.5, lz + 0.15, 0.6); }
  }
  // tourelle d'angle en encorbellement, toit en poivrière
  const n = lvl === 2 ? 12 : lvl ? 8 : 6, {x, z, r} = TW;
  if (lvl) cone(b, x, z, r, TW.y0, 2.6, n, C.stone, Math.PI / n);                                             // cul-de-lampe (cône renversé)
  const tci = b.v([x, 8, z]);
  for (let k = 0; k < n; k++) { // pans de la tourelle en carreaux : brique, bandeaux de pierre, fenêtres vers la mer et l'est
    const a0 = Math.PI / n + k * 2 * Math.PI / n, a1 = a0 + 2 * Math.PI / n, p0 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r], p1 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r];
    const am = (a0 + a1) / 2, dx = p1[0] - p0[0], dz = p1[1] - p0[1], w = Math.hypot(dx, dz);
    const F = {o:[p0[0], 0, p0[1]], u:[dx / w, 0, dz / w], n:[Math.cos(am), 0, Math.sin(am)]};
    if (!lvl) { rect(b, F, 0, w, 0, TW.y1, C.brick, tci); continue; }
    const win = detail && Math.sin(am) > -0.2 && Math.cos(am) > -0.3 && k % 2 === 0;
    const level = (y0, y1, wy0, wy1) => {
      if (!win) { rect(b, F, 0, w, y0, y1, C.brick, tci); return; }
      rect(b, F, 0, 0.12, y0, y1, C.brick, tci); rect(b, F, w - 0.12, w, y0, y1, C.brick, tci);
      rect(b, F, 0.12, w - 0.12, y0, wy0, C.brick, tci); rect(b, F, 0.12, w - 0.12, wy1, y1, C.brick, tci);
      rect(b, F, 0.12, w - 0.12, wy0, wy1, C.stone, tci); window_(b, F, 0.2, w - 0.2, wy0 + 0.05, wy1 - 0.25, tci, 1, 3, 0.02);
    };
    level(TW.y0, 7.2, 4.9, 7.0); rect(b, F, 0, w, 7.2, 7.5, C.stone, tci); level(7.5, TW.y1 - 0.4, 8.3, 10.6); rect(b, F, 0, w, TW.y1 - 0.4, TW.y1, C.stone, tci);
  }
  cone(b, x, z, r + 0.35, TW.y1, TW.top, n, C.tile, Math.PI / n);
  if (detail) finial(b, x, TW.top - 0.1, z, 1.3);
  // cheminées
  chimney(b, B.x0 - 0.9, -26.4, B.x0, -24.6, lvl ? 0 : B.eave, 16.2, detail);
  chimney(b, 68.2, -27.6, 69.4, -26.4, 10, 16.0, detail);
}

// ---------- jardin, grille ----------

function garden(b, lvl) {
  const zf = -14.3, x0 = MANOR.x0 + 0.3, x1 = MANOR.x1 - 0.3, gx0 = 60.6, gx1 = 63.4;
  // allée de gravier jusqu'au porche, massifs, haie le long de la rue, arbres
  b.f([[gx0 + 0.3, 0.03, zf - 0.3], [gx1 - 0.3, 0.03, zf - 0.3], [gx1 - 0.3, 0.03, P.zf], [gx0 + 0.3, 0.03, P.zf]], C.gravel, b.v([62, -1, -16]));
  box(b, [x0, 0, -33.6], [x0 + 0.9, 1.6, zf - 0.4], C.hedge, {bottom:1});
  if (lvl === 2) for (const [a0, a1] of [[53.6, 59.6], [64.4, 70.4]]) {
    box(b, [a0, 0, -16.4], [a1, 0.25, -15.2], C.planter, {bottom:1});
    for (let xx = a0 + 0.3; xx < a1 - 0.2; xx += 0.6) box(b, [xx - 0.25, 0.25, -16.2], [xx + 0.25, 0.6, -15.4], {top:C.geranium, side:'#3f6f35'}, {bottom:1});
  }
  tree(b, 54.4, -18.6, 2.2, 7.8, lvl === 2 ? 7 : 5); tree(b, 73.4, -31.6, 2.4, 9.5, lvl === 2 ? 7 : 5); tree(b, 74.4, -16.6, 1.5, 6.2, lvl === 2 ? 7 : 5);
  // muret de brique à chaperon blanc, grille, piliers, portail
  const F = south(zf);
  for (const [a0, a1] of [[x0, gx0], [gx1, x1]]) {
    box(b, [a0, 0, zf - 0.3], [a1, 0.6, zf], C.brick, {bottom:1});
    box(b, [a0 - 0.02, 0.6, zf - 0.34], [a1 + 0.02, 0.68, zf + 0.04], C.stone, {bottom:1});
    if (lvl === 2) {
      rect(b, F, a0, a1, 1.62, 1.68, C.iron, undefined, -0.15); rect(b, F, a0, a1, 0.9, 0.95, C.iron, undefined, -0.15);
      for (let a = a0 + 0.14; a < a1 - 0.05; a += 0.3) b.f([at(F, a - 0.02, 0.68, -0.15), at(F, a + 0.02, 0.68, -0.15), at(F, a + 0.02, 1.78, -0.15), at(F, a, 1.86, -0.15), at(F, a - 0.02, 1.78, -0.15)], C.iron);
    }
  }
  for (const xx of [x0, gx0 - 0.25, gx1 - 0.25, x1 - 0.5]) {
    box(b, [xx, 0, zf - 0.42], [xx + 0.5, 2.1, zf + 0.08], C.brick, {bottom:1});
    box(b, [xx - 0.06, 2.1, zf - 0.48], [xx + 0.56, 2.25, zf + 0.14], C.stone, {bottom:1});
    if (lvl === 2) box(b, [xx + 0.12, 2.25, zf - 0.3], [xx + 0.38, 2.55, zf - 0.04], C.stone, {bottom:1});
  }
  if (lvl === 2) { // portail : deux battants à barreaux, cintré
    const a0 = gx0 + 0.25, a1 = gx1 - 0.25, am = (a0 + a1) / 2;
    for (let a = a0 + 0.12; a < a1 - 0.05; a += 0.18) { const h = 1.7 + 0.35 * Math.cos((a - am) / (a1 - a0) * Math.PI); b.f([at(F, a - 0.02, 0.05, -0.15), at(F, a + 0.02, 0.05, -0.15), at(F, a + 0.02, h, -0.15), at(F, a - 0.02, h, -0.15)], C.iron); }
    rect(b, F, a0, a1, 0.3, 0.36, C.iron, undefined, -0.15); rect(b, F, a0, a1, 1.2, 1.26, C.iron, undefined, -0.15);
  }
}

/** Maillages du manoir et de son jardin : détaillé (lvl 2), simple (1), en blocs (0). */
export function manorMesh(lvl) {
  const b = builder();
  villa(b, lvl); garden(b, lvl);
  return b.mesh();
}
void archPts;
