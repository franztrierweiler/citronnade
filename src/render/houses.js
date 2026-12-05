// Maisons et villas de Villers-sur-Mer (posées par town.js) : six modèles reconnaissables, chacun en quelques variantes
// de taille, à trois niveaux de détail. Un modèle est bâti une fois (repère local : façade principale en z = 0 tournée vers
// +z, largeur de −W/2 à W/2, sol en y = 0) puis recopié à chaque pose (stamp) : tourné vers sa rue, mis à l'échelle et
// repeint (couleurs symboliques '$W', '$R'… remplacées par la palette de la maison).
// - 'anglo' : villa anglo-normande, rez-de-chaussée de brique ou de pierre, étage à pans de bois bruns sur enduit crème,
//   avant-corps à pignon sur rue (poinçon, entrait), bow-window, lucarnes à fronton ;
// - 'brique' : villa de brique rouge ou saumon à chaînes d'angle et bandeaux de pierre claire, toit en pavillon ou à deux
//   pans, lucarnes, balcon à garde-corps découpé, marquise de verre sur la porte ;
// - 'damier' : villa à pignon sur rue, rez-de-chaussée de brique, étage en damier de brique et de silex, rives
//   dentelées, oculus, bow-window ;
// - 'belle' : villa Belle Époque à tour carrée d'angle (toit en pointe, épi de faîtage), balcon, bow-window ;
// - 'ville' : maison de ville simple, enduit, ardoise, lucarnes ou chien-assis, volets ;
// - 'normande' : maison normande à colombages, toit de tuiles très pentu, chien-assis, auvent sur la porte.
// Niveaux : 'full' (fenêtres à petits carreaux, volets, encadrements, colombages et damier peints dans le plan de la façade,
// lucarnes, cheminées à mitrons, faîtage, épis), 'simple' (murs, une vitre par travée, toit, lucarnes et cheminée en
// quelques faces), 'block' (murs et toit). Vitres de couleur WIN (allumées la nuit par scene.js) ; les carreaux d'une même
// fenêtre portent le même numéro wg (allumés ensemble). Tri du peintre (une face par profondeur moyenne de ses sommets) :
// façades en carreaux coplanaires qui se touchent sans se recouvrir, pièce en saillie centrée sur le carreau qu'elle couvre.
// Parcelles (lotMeshes) : pelouse, allée, terrasse, haies, muret et grille, portail, hortensias, arbres, potager ou piscine
// (faces au sol en couches 1 à 3 : dessinées après le sol, avant ce qui est posé dessus, fly-render.js). Pur : testable.
import { builder, rect, poly, plane, at, south, west, east, north, box, cone, drum } from './mesh-kit.js';

/** Couleur des vitres : V.win de monde3d.js (allumées la nuit par scene.js). */
export const WIN = '#2f4a62';
export const KINDS = ['anglo', 'brique', 'damier', 'belle', 'ville', 'normande'];
/** Variantes de taille et de disposition par modèle. */
export const VARIANTS = 4;
export const LEVELS = ['full', 'simple', 'block'];

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pick = (list, h) => list[Math.min(list.length - 1, Math.floor(h * list.length))];

export const COL = {
  render:['#f1e9d8', '#ece0c6', '#f4eee2', '#eadbc0', '#efe0cf', '#f3e4cc'], plaster:['#f4eee0', '#f1e8d4', '#f3ead9'],
  brick:['#b5553a', '#c46a47', '#b95f3f'], salmon:['#d4835c', '#d98f6c', '#cf7a54'], stone:['#e8dcc4', '#e3d6bb', '#efe6d2'],
  flint:['#55595e', '#5f6164', '#4d5257'], timber:['#5a3a22', '#4a2f1c', '#6b4428', '#3e2a1a'],
  slate:['#46505f', '#4d5768', '#414a58', '#535d6e'], tile:['#a0503a', '#9a4a36', '#ab5a40', '#b4613f'],
  shutter:['#2f6f8f', '#3d5f8a', '#6d8fb0', '#4f7d5a', '#7a9a6a', '#3f6b4a', '#ece8dc', '#f4f1e8'],
  door:['#2f4f6f', '#5a3a22', '#3f6b4a', '#8a2f2a', '#3d5f8a', '#6b4428'], trim:'#f7f5ef', socle:['#b9b2a4', '#aaa395', '#c2b9a6'],
  lawn:['#7fa95e', '#76a257', '#84ad62', '#6f9c52', '#7ba65a'], hedge:['#3f6e35', '#4a7a3e', '#3a6631'], gravel:'#d8cdb4', terrace:'#c9b9a0',
  flower:['#e58fb5', '#8fa8e0', '#f2f0f4', '#c77ad0', '#7ea0e8'], leaf:[['#6a9a4c', '#557f40'], ['#5c8a45', '#4a7338'], ['#78a552', '#5f8a44']],
  pine:['#2f5a35', '#36633a'], iron:'#2b2f35', glassRoof:'#cfe0e6', zinc:'#6f7a80', pool:'#5fb4d0', soil:'#7a5a3a', crop:'#5f9a45',
};

/** Palette d'une maison : couleurs réelles des couleurs symboliques des modèles. */
export function palette(kind, seed) {
  const h = (k) => hash(seed * 7.13 + k);
  const tileRoof = kind === 'normande' ? h(1) < 0.75 : kind === 'ville' ? h(1) < 0.2 : h(1) < 0.25;
  return {'$W':pick(kind === 'anglo' || kind === 'normande' ? COL.plaster : COL.render, h(2)), '$B':pick(h(3) < 0.5 ? COL.brick : COL.salmon, h(4)),
    '$S':pick(COL.stone, h(5)), '$F':pick(COL.flint, h(6)), '$T':pick(COL.timber, h(7)), '$R':pick(tileRoof ? COL.tile : COL.slate, h(8)),
    '$H':pick(COL.shutter, h(9)), '$D':pick(COL.door, h(10)), '$C':COL.trim, '$K':pick(COL.socle, h(11)), '$Y':tileRoof ? '#8a3f2c' : '#383f4a',
    '$M':pick(COL.brick, h(12)), '$G':WIN};
}

// ---------- disposition des modèles ----------

const GROUND = 3.0, UPPER = 2.8, SOCLE = 0.6;
/** Disposition du modèle kind, variante v (dimensions, toit, styles des étages, pièces en saillie). Villas plus grandes
 *  pour villa = true (front de mer). */
export function spec(kind, v, villa = false) {
  const h = (k) => hash(v * 19.3 + KINDS.indexOf(kind) * 101 + (villa ? 57 : 0) + k);
  const s = {kind, v, villa, W:9, D:8, n:2, roof:'side', k:1, bays:3, g:'enduit', u:'enduit', gable:'enduit', dormer:null, door:1,
    bow:-1, balcony:-1, marquise:false, porch:false, tower:-1, wing:-1, chim:'ridge', ornate:false};
  const big = villa ? 1.12 : 1;
  switch (kind) {
    case 'anglo': Object.assign(s, {W:(9.6 + h(1) * 1.4) * big, D:8.2 + h(2) * 1.2, n:2, roof:'cross', k:1.0, g:h(3) < 0.6 ? 'brique' : 'pierre', u:'colombage',
      gable:'colombage', dormer:'gable', wing:h(4) < 0.5 ? 0 : 2, bow:h(5) < 0.75 ? 'wing' : -1, door:1, chim:'side'}); break;
    case 'brique': Object.assign(s, {W:(9.4 + h(1) * 1.6) * big, D:8.4 + h(2) * 1.2, n:villa && h(3) < 0.6 ? 3 : 2, roof:h(4) < 0.55 ? 'hip' : 'side', k:h(4) < 0.55 ? 0.95 : 1.05,
      g:'brique', u:'brique', gable:'brique', dormer:'gable', balcony:1, marquise:true, door:h(5) < 0.5 ? 0 : 2, chim:'pair'}); break;
    case 'damier': Object.assign(s, {W:(8.8 + h(1) * 1.4) * big, D:9 + h(2) * 1.2, n:2, roof:'front', k:1.25, g:'brique', u:'damier', gable:'damier',
      bays:h(3) < 0.5 ? 2 : 3, ornate:true, chim:'back'}); s.bow = s.bays === 3 ? (h(4) < 0.5 ? 0 : 2) : -1; s.door = s.bays === 3 ? 2 - Math.max(0, s.bow) : 1; break;
    case 'belle': Object.assign(s, {W:(10 + h(1) * 1.4) * big, D:8.8 + h(2) * 1.2, n:villa && h(3) < 0.5 ? 3 : 2, roof:h(4) < 0.5 ? 'hip' : 'side', k:1.0,
      g:'pierre', u:h(5) < 0.5 ? 'enduit' : 'brique', gable:'enduit', dormer:'gable', tower:h(6) < 0.5 ? 0 : 2, balcony:1, door:1, ornate:true, chim:'pair'});
      s.bow = 2 - s.tower; break;
    case 'ville': Object.assign(s, {W:7.2 + h(1) * 1.8, D:7.2 + h(2) * 1.0, n:2, roof:'side', k:0.9 + h(3) * 0.25, g:'enduit', u:'enduit', gable:'enduit',
      dormer:h(4) < 0.6 ? 'gable' : 'shed', bays:h(5) < 0.55 ? 2 : 3, door:0, chim:'side'}); s.door = h(6) < 0.5 ? 0 : s.bays - 1; break;
    case 'normande': Object.assign(s, {W:8.4 + h(1) * 1.6, D:6.6 + h(2) * 1.0, n:1, roof:'side', k:1.35, g:'colombage', u:'colombage', gable:'colombage',
      dormer:h(3) < 0.6 ? 'shed' : 'gable', porch:true, door:1, chim:'side'}); break;
    default: throw new Error(kind);
  }
  return s;
}

// ---------- outils ----------

// styles des étages : mur, bandeau en pied, linteau, chaîne d'angle, volets
const STYLE = {
  enduit:{wall:'$W', band:null, lintel:'$C', quoin:['$S', '$S'], shut:true},
  brique:{wall:'$B', band:'$S', lintel:'$S', quoin:['$S', '$B'], shut:true},
  pierre:{wall:'$S', band:'$B', lintel:'$B', quoin:['$B', '$S'], shut:true},
  colombage:{wall:'$W', band:'$T', lintel:'$T', post:'$T', brace:'$T', shut:false},
  damier:{wall:'$B', band:'$S', lintel:'$S', quoin:['$S', '$B'], checker:['$B', '$F'], shut:false},
};
const glass = (b, F, a0, a1, y0, y1, ci, off, wg) => { if (a1 - a0 < 0.05 || y1 - y0 < 0.05) return; rect(b, F, a0, a1, y0, y1, '$G', ci, off); b.faces[b.faces.length - 1].wg = wg; };
// bande de mur : colombage (écharpe en diagonale, dir +1 : monte vers la droite), damier (carreaux alternés) ou mur plein
function strip(b, F, a0, a1, y0, y1, st, ci, dir = 1) {
  const w = a1 - a0, hgt = y1 - y0;
  if (w < 1e-3 || hgt < 1e-3) return;
  if (st.brace && w >= 0.45 && hgt >= 0.6) {
    const t = 0.18, [l, r] = dir > 0 ? [a0, a1] : [a1, a0], s = dir > 0 ? 1 : -1;
    poly(b, F, [[l, y0], [l + s * t, y0], [r, y1], [r - s * t, y1]], st.brace, ci);
    poly(b, F, [[l + s * t, y0], [r, y0], [r, y1]], st.wall, ci);
    poly(b, F, [[l, y0], [r - s * t, y1], [l, y1]], st.wall, ci);
    return;
  }
  if (st.checker) {
    const nx = Math.max(1, Math.round(w / 0.42)), ny = Math.max(1, Math.round(hgt / 0.42));
    if (nx * ny <= 40) { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) rect(b, F, a0 + w * i / nx, a0 + w * (i + 1) / nx, y0 + hgt * j / ny, y0 + hgt * (j + 1) / ny, st.checker[(i + j) % 2], ci); return; }
  }
  rect(b, F, a0, a1, y0, y1, st.wall, ci);
}
// fenêtre à petits carreaux (deux châssis superposés : vitre, petit bois en croix) entre a0 et a1, de y0 à y1
function sash(b, F, a0, a1, y0, y1, ci, wg) {
  const halves = y1 - y0 > 1.8 ? [[y0, (y0 + y1) / 2], [(y0 + y1) / 2, y1]] : [[y0, y1]], t = 0.08, am = (a0 + a1) / 2;
  for (const [h0, h1] of halves) {
    rect(b, F, a0, a1, h0, h1, '$C', ci);
    glass(b, F, a0 + t, a1 - t, h0 + t, h1 - t, ci, 0.025, wg);
    rect(b, F, am - 0.03, am + 0.03, h0 + t, h1 - t, '$C', ci, 0.045);
    const hm = (h0 + h1) / 2; rect(b, F, a0 + t, a1 - t, hm - 0.025, hm + 0.025, '$C', ci, 0.055);
  }
}
// carreau de façade (travée c0..c1 d'un étage y0..y1) : fenêtre ('win', 'tall' : porte-fenêtre), porte ('door'), plein ('blank')
function cellFull(b, F, c0, c1, y0, y1, st, type, ground, ci, W) {
  if (type === 'blank') { strip(b, F, c0, c1, y0, y1, st, ci, 1); return; }
  const door = type === 'door', ww = door ? Math.min(1.1, (c1 - c0) * 0.5) : Math.min(1.2, (c1 - c0) * 0.44), cx = (c0 + c1) / 2, wa0 = cx - ww / 2, wa1 = cx + ww / 2;
  let wy0, wy1;
  if (door) { wy0 = y0; wy1 = Math.min(y1 - 0.3, y0 + 2.55); }
  else if (type === 'tall') { wy0 = y0 + 0.02; wy1 = y1 - 0.45; }
  else if (ground) { wy0 = y0 + 0.85; wy1 = Math.min(y1 - 0.45, wy0 + 1.7); }
  else { wy0 = y0 + 0.75; wy1 = Math.min(y1 - 0.4, wy0 + 1.45); }
  const sw = st.shut && !door && ww * 0.5 < wa0 - c0 - 0.08 ? ww * 0.5 : 0, lt = Math.min(0.2, y1 - wy1);
  strip(b, F, c0, wa0 - sw, y0, y1, st, ci, 1);
  strip(b, F, wa1 + sw, c1, y0, y1, st, ci, -1);
  for (const [s0, s1] of sw ? [[wa0 - sw, wa0], [wa1, wa1 + sw]] : []) {
    rect(b, F, s0, s1, y0, wy0, st.wall, ci); rect(b, F, s0, s1, wy0, wy1, '$H', ci); rect(b, F, s0, s1, wy1, y1, st.wall, ci);
  }
  if (!door) strip(b, F, wa0, wa1, y0, wy0, st, ci, 1);
  if (door) { // porte pleine et imposte vitrée
    const yd = wy1 - 0.42;
    rect(b, F, wa0, wa1, wy0, yd, '$D', ci); rect(b, F, wa0 + 0.15, wa1 - 0.15, wy0 + 0.25, yd - 0.25, '$D', ci, 0.03); // panneau mouluré
    rect(b, F, wa0, wa1, yd, wy1, '$C', ci); glass(b, F, wa0 + 0.08, wa1 - 0.08, yd + 0.07, wy1 - 0.07, ci, 0.025, W.n++);
  } else sash(b, F, wa0, wa1, wy0, wy1, ci, W.n++);
  rect(b, F, wa0, wa1, wy1, wy1 + lt, st.lintel, ci);
  strip(b, F, wa0, wa1, wy1 + lt, y1, st, ci, 1);
}
// carreau simple : mur et une vitre centrée (porte : panneau de la couleur de la porte)
function cellSimple(b, F, c0, c1, y0, y1, wall, type, ci, W) {
  rect(b, F, c0, c1, y0, y1, wall, ci);
  if (type === 'blank') return;
  const cx = (c0 + c1) / 2, cy = (y0 + y1) / 2, ww = Math.min(1.1, (c1 - c0) * 0.42) / 2, wh = Math.min(type === 'door' ? 1.2 : 0.8, (y1 - y0) * 0.3);
  if (type === 'door') rect(b, F, cx - ww, cx + ww, cy - wh, cy + wh, '$D', ci, 0.04);
  else glass(b, F, cx - ww, cx + ww, cy - wh, cy + wh, ci, 0.04, W.n++);
}
/** Façade en carreaux : floors [{y0, y1, st}] de bas en haut, bays travées ; cell(f, k) : 'win', 'tall', 'door', 'blank'
 *  ou 'none' (caché par une pièce en saillie : rien) ; full : détaillée. Socle de y = −SOCLE à SOCLE en pied. */
function facade(b, F, a0, a1, floors, bays, cell, ci, full, W) {
  const bw = (a1 - a0) / bays;
  for (let k = 0; k < bays; k++) if (cell(-1, k) !== 'none') rect(b, F, a0 + k * bw, a0 + (k + 1) * bw, -SOCLE, SOCLE, '$K', ci);
  floors.forEach((fl, f) => {
    const st = STYLE[fl.st];
    for (let k = 0; k < bays; k++) {
      const type = cell(f, k); if (type === 'none') continue;
      let c0 = a0 + k * bw, c1 = c0 + bw, y0 = fl.y0;
      if (!full) { cellSimple(b, F, c0, c1, y0, fl.y1, st.wall, type, ci, W); continue; }
      if (st.band) { rect(b, F, c0, c1, y0, y0 + 0.2, st.band, ci); y0 += 0.2; }
      if (st.post) { // poteaux de colombage aux bords des travées
        rect(b, F, c0, c0 + 0.2, y0, fl.y1, st.post, ci); c0 += 0.2;
        if (k === bays - 1) { rect(b, F, c1 - 0.2, c1, y0, fl.y1, st.post, ci); c1 -= 0.2; }
      } else if (st.quoin && (k === 0 || k === bays - 1)) { // chaîne d'angle en harpe
        const q = 0.42, [q0, q1] = k === 0 ? [c0, c0 + q] : [c1 - q, c1];
        for (let j = 0, y = y0; y < fl.y1 - 1e-6; j++) { const yy = Math.min(fl.y1, y + 0.45); rect(b, F, q0, q1, y, yy, st.quoin[j % 2], ci); y = yy; }
        if (k === 0) c0 += q; if (k === bays - 1) c1 -= q;
      }
      cellFull(b, F, c0, c1, y0, fl.y1, st, type, f === 0, ci, W);
    }
  });
}
// pignon (triangle de base a0..a1 en yb, hauteur r) dans le plan F : rives, remplissage ; colombage : poinçon et entrait ;
// sinon fenêtre de comble (ou oculus) centrée sur le remplissage ; ornate : rives dentelées
function gable(b, F, a0, a1, yb, r, style, ci, full, W, ornate = false) {
  const st = STYLE[style], ac = (a0 + a1) / 2;
  if (!full) { poly(b, F, [[a0, yb], [a1, yb], [ac, yb + r]], st.wall, ci); return; }
  const k = r / ((a1 - a0) / 2), tb = Math.min(0.32, (a1 - a0) * 0.05), top = yb + r - tb * Math.sqrt(1 + k * k), rive = st.brace ? '$T' : '$C';
  const inL = (y) => ac - (ac - a0 - tb) * (1 - (y - yb) / (top - yb)), inR = (y) => ac + (ac - a0 - tb) * (1 - (y - yb) / (top - yb));
  if (st.brace) { // poinçon, entrait, remplissage : carreaux coplanaires
    poly(b, F, [[a0, yb], [a0 + tb, yb], [ac, top], [ac, yb + r]], rive, ci); poly(b, F, [[a1 - tb, yb], [a1, yb], [ac, yb + r], [ac, top]], rive, ci);
    const p = 0.12, ym = yb + (top - yb) * 0.42, yn = ym + 0.2, yp = yb + (top - yb) * (1 - p / (ac - a0 - tb));
    poly(b, F, [[a0 + tb, yb], [ac - p, yb], [ac - p, ym], [inL(ym), ym]], st.wall, ci);
    poly(b, F, [[inR(ym), ym], [ac + p, ym], [ac + p, yb], [a1 - tb, yb]], st.wall, ci);
    poly(b, F, [[inL(ym), ym], [ac - p, ym], [ac - p, yn], [inL(yn), yn]], st.brace, ci);
    poly(b, F, [[ac + p, ym], [inR(ym), ym], [inR(yn), yn], [ac + p, yn]], st.brace, ci);
    poly(b, F, [[inL(yn), yn], [ac - p, yn], [ac - p, yp]], st.wall, ci);
    poly(b, F, [[ac + p, yn], [inR(yn), yn], [ac + p, yp]], st.wall, ci);
    poly(b, F, [[ac - p, yb], [ac + p, yb], [ac + p, yp], [ac, top], [ac - p, yp]], st.brace, ci);
    return;
  }
  // rives (dentelées : festons le long du bord intérieur) et remplissage qui suit le même bord
  const n = ornate ? Math.max(3, Math.round(r / 0.55)) : 1, L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const y = yb + (top - yb) * i / n; L.push([inL(y), y]); R.push([inR(y), y]);
    if (ornate && i < n) { const y2 = yb + (top - yb) * (i + 0.5) / n; L.push([inL(y2) + 0.16, y2]); R.push([inR(y2) - 0.16, y2]); }
  }
  poly(b, F, [[a0, yb], ...L, [ac, yb + r]], rive, ci);
  poly(b, F, [[ac, yb + r], ...R.slice().reverse(), [a1, yb]].reverse(), rive, ci);
  const inner = [...L, ...R.slice(0, -1).reverse()];
  poly(b, F, inner, style === 'damier' ? '$B' : st.wall, ci);
  // fenêtre de comble centrée sur la moyenne des sommets du remplissage (profondeur du tri du peintre)
  const my = inner.reduce((s, p) => s + p[1], 0) / inner.length, s = Math.min(0.4, r * 0.12);
  if (r > 2.2 && my - s > yb + 0.15) {
    if (style === 'damier') { // oculus de pierre
      const o = [], g = [];
      for (let j = 0; j < 8; j++) { const t = (j + 0.5) * Math.PI / 4; o.push([ac + Math.cos(t) * s * 1.25, my + Math.sin(t) * s * 1.25]); g.push([ac + Math.cos(t) * s * 0.85, my + Math.sin(t) * s * 0.85]); }
      poly(b, F, o, '$S', ci, 0.02); poly(b, F, g, '$G', ci, 0.04); b.faces[b.faces.length - 1].wg = W.n++;
    } else sash(b, { ...F, o:at(F, 0, 0, 0.02) }, ac - s, ac + s, my - s * 1.2, my + s * 1.2, ci, W.n++);
  }
}
// pavé à base quelconque (quatre points [x, z] dans le sens trigonométrique vu d'en haut, ou non : ci règle le côté)
export function prism(b, pts, y0, y1, cTop, cSide, skipBottom = true) {
  const o = b.verts.length, n = pts.length;
  for (const [x, z] of pts) b.verts.push([x, y0, z]);
  for (const [x, z] of pts) b.verts.push([x, y1, z]);
  b.verts.push([pts.reduce((s, p) => s + p[0], 0) / n, (y0 + y1) / 2, pts.reduce((s, p) => s + p[1], 0) / n]);
  const ci = o + 2 * n;
  for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; b.faces.push({i:[o + k, o + k1, o + n + k1, o + n + k], c:cSide, ci}); }
  b.faces.push({i:Array.from({length:n}, (_, k) => o + n + k), c:cTop, ci});
  if (!skipBottom) b.faces.push({i:Array.from({length:n}, (_, k) => o + n - 1 - k), c:cSide, ci});
  return ci;
}
// épi de faîtage : tige, bulbe, pointe
function finial(b, x, y, z, s = 1) {
  box(b, [x - 0.05 * s, y, z - 0.05 * s], [x + 0.05 * s, y + 1.0 * s, z + 0.05 * s], '#3a3f45', {bottom:1});
  box(b, [x - 0.13 * s, y + 0.35 * s, z - 0.13 * s], [x + 0.13 * s, y + 0.6 * s, z + 0.13 * s], '#3a3f45', {bottom:1});
  cone(b, x, z, 0.09 * s, y + 1.0 * s, y + 1.45 * s, 4, '#3a3f45', Math.PI / 4);
}
// cheminée de brique ; détaillée : couronnement de pierre et deux mitrons
function chimney(b, x, z, y0, y1, full) {
  box(b, [x - 0.42, y0, z - 0.3], [x + 0.42, y1, z + 0.3], '$M', {bottom:1});
  if (!full) return;
  box(b, [x - 0.52, y1, z - 0.4], [x + 0.52, y1 + 0.16, z + 0.4], '$S', {bottom:1});
  for (const dx of [-0.2, 0.2]) drum(b, x + dx, z, 0.1, y1 + 0.16, y1 + 0.55, 4, '#b0603a', Math.PI / 4);
}
// découpe d'un polygone convexe (sommets 3D) entre x = xa et x = xb
function clipX(pts, xa, xb) {
  const cut = (P, keep, xc) => { const out = [];
    for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], ip = keep(p[0]), iq = keep(q[0]);
      if (ip) out.push(p);
      if (ip !== iq) { const t = (xc - p[0]) / (q[0] - p[0]); out.push([xc, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]); } }
    return out; };
  return cut(cut(pts, (x) => x >= xa - 1e-9, xa), (x) => x <= xb + 1e-9, xb);
}
// lucarne sur un pan avant (pente k, égout ye en z = 0, faîtage en zm) centrée en cx ; 'gable' : à fronton ; 'shed' : chien-assis
function dormer(b, kind, cx, ye, k, zm, w, full, W, wallC) {
  const ys = (z) => ye - z * k, zd = zm * 0.3, yd = ys(zd), dh = kind === 'shed' ? 1.05 : 1.3, dw = w, F = south(zd);
  if (kind === 'shed') {
    const yt = yd + dh + 0.12, sl = 0.3, zt = Math.max(zm + 0.05, (ye - yt - zd * sl) / (k - sl)), yz = ys(zt);
    rect(b, F, cx - dw / 2, cx + dw / 2, yd, yd + dh, full ? '$C' : wallC);
    const n = full && dw > 1.6 ? 2 : 1;
    for (let i = 0; i < n; i++) { const a0 = cx - dw / 2 + 0.15 + i * (dw - 0.3) / n, a1 = a0 + (dw - 0.3) / n - (n > 1 ? 0.12 : 0), F2 = {...F, o:at(F, 0, 0, 0.03)};
      if (full) sash(b, F2, a0, a1, yd + 0.12, yd + dh - 0.12, undefined, W.n++); else glass(b, F, a0, a1, yd + 0.15, yd + dh - 0.15, undefined, 0.04, W.n++); }
    if (full) for (const sx of [-1, 1]) b.f([[cx + sx * dw / 2, yd, zd], [cx + sx * dw / 2, yt, zd], [cx + sx * dw / 2, yz, zt]], wallC);
    b.f([[cx - dw / 2 - 0.15, yt, zd + 0.25], [cx + dw / 2 + 0.15, yt, zd + 0.25], [cx + dw / 2 + 0.15, yz, zt], [cx - dw / 2 - 0.15, yz, zt]], '$R');
    return;
  }
  const zt = zd - dh / k, rr = dw * 0.6, zr = Math.max(zm, zd - (dh + rr) / k);
  rect(b, F, cx - dw / 2, cx + dw / 2, yd, yd + dh, full ? '$C' : wallC);
  if (full) sash(b, {...F, o:at(F, 0, 0, 0.03)}, cx - dw / 2 + 0.16, cx + dw / 2 - 0.16, yd + 0.12, yd + dh - 0.1, undefined, W.n++);
  else glass(b, F, cx - dw / 2 + 0.18, cx + dw / 2 - 0.18, yd + 0.15, yd + dh - 0.15, undefined, 0.04, W.n++);
  if (full) {
    for (const sx of [-1, 1]) b.f([[cx + sx * dw / 2, yd, zd], [cx + sx * dw / 2, yd + dh, zd], [cx + sx * dw / 2, yd + dh, zt]], wallC);
    b.f([[cx - dw / 2, yd + dh, zd + 0.01], [cx + dw / 2, yd + dh, zd + 0.01], [cx, yd + dh + rr, zd + 0.01]], '$C');
  }
  for (const sx of [-1, 1]) b.f([[cx + sx * (dw / 2 + 0.15), yd + dh - 0.1, zd + 0.2], [cx, yd + dh + rr, zd + 0.2], [cx, yd + dh + rr, zr], [cx + sx * (dw / 2 + 0.15), yd + dh - 0.1, zt + 0.1]], '$R');
  if (full) finial(b, cx, yd + dh + rr, zd + 0.15, 0.55);
}
// garde-corps découpé : peigne (main courante et balustres chantournés en un seul polygone) et lisse basse
function railing(b, F, a0, a1, y0, y1, c, ci) {
  const pts = [[a0, y1], [a1, y1], [a1, y1 - 0.09]], n = Math.max(2, Math.min(40, Math.round((a1 - a0) / 0.22))), w = 0.08, yb = y0 + 0.08;
  for (let i = n - 1; i >= 0; i--) {
    const t = a0 + 0.05 + (a1 - a0 - 0.1 - w) * i / (n - 1), ym = (yb + y1 - 0.09) / 2;
    pts.push([t + w, y1 - 0.09], [t + w * 0.7, ym], [t + w, yb], [t, yb], [t + w * 0.3, ym], [t, y1 - 0.09]);
  }
  pts.push([a0, y1 - 0.09]);
  poly(b, F, pts, c, ci);
  rect(b, F, a0, a1, y0, yb, c, ci);
}
// balcon : dalle et garde-corps (avant et côtés) devant la façade F, de a0 à a1, au niveau y, profondeur d
function balcony(b, F, a0, a1, y, d, c) {
  const p = (a, yy, off) => at(F, a, yy, off), o = b.verts.length;
  b.verts.push(p(a0, y - 0.14, 0), p(a1, y - 0.14, 0), p(a1, y, 0), p(a0, y, 0), p(a0, y - 0.14, d), p(a1, y - 0.14, d), p(a1, y, d), p(a0, y, d), p((a0 + a1) / 2, y - 0.07, d / 2));
  for (const i of [[4, 5, 6, 7], [3, 2, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [4, 0, 1, 5]]) b.faces.push({i:i.map((j) => j + o), c:'$C', ci:o + 8});
  railing(b, {...F, o:at(F, 0, 0, d - 0.03)}, a0, a1, y, y + 0.95, c);
  for (const [aa, s] of [[a0 + 0.03, -1], [a1 - 0.03, 1]]) { // côtés : main courante
    const Fs = plane(at(F, aa, 0, 0), F.n, [F.u[0] * s, 0, F.u[2] * s]);
    rect(b, Fs, 0, d, y + 0.86, y + 0.95, c); rect(b, Fs, 0, d, y, y + 0.08, c);
  }
}
// bow-window à trois pans devant la façade F (travée a0..a1), de y0 à y1, saillie p ; toit de zinc
function bow(b, F, a0, a1, y0, y1, p, full, W) {
  const s = Math.min(0.5, (a1 - a0) * 0.2), A = [a0, 0], B = [a0 + s, p], Cc = [a1 - s, p], D = [a1, 0];
  const P = ([a, o], y) => at(F, a, y, o), ci = b.v(at(F, (a0 + a1) / 2, (y0 + y1) / 2, 0.01));
  for (const [q0, q1] of [[A, B], [B, Cc], [Cc, D]]) {
    const p0 = P(q0, 0), p1 = P(q1, 0), Fp = facetOf(p0, p1, F), w = Fp.w;
    if (!full) { rect(b, Fp, 0, w, y0, y1, '$K', ci); glass(b, Fp, w * 0.15, w * 0.85, y0 + 0.8, y1 - 0.4, ci, 0.04, W.n++); continue; }
    rect(b, Fp, 0, w, y0, y0 + 0.75, '$K', ci); rect(b, Fp, 0, w, y1 - 0.3, y1, '$C', ci);
    sash(b, Fp, 0, w, y0 + 0.75, y1 - 0.3, ci, W.n++);
  }
  b.f([P(A, y1), P(B, y1), P(Cc, y1), P(D, y1)].map((v) => [v[0], v[1] + 0.001, v[2]]), full ? COL.zinc : '$C', ci);
}
function facetOf(p0, p1, F) { // plan vertical de p0 à p1 (normale du côté de F.n)
  const dx = p1[0] - p0[0], dz = p1[2] - p0[2], w = Math.hypot(dx, dz), u = [dx / w, 0, dz / w];
  let n = [-u[2], 0, u[0]]; if (n[0] * F.n[0] + n[2] * F.n[2] < 0) n = [u[2], 0, -u[0]];
  return {o:[p0[0], 0, p0[2]], u, n, w};
}

// ---------- modèle ----------

/** Modèle sp au niveau lvl ('full', 'simple', 'block') : {verts, faces, nwg (nombre de fenêtres), box [x0, z0, x1, z1]}. */
export function buildHouse(sp, lvl) {
  const b = builder(), full = lvl === 'full', simple = lvl === 'simple', {W, D, n, k} = sp, x0 = -W / 2, x1 = W / 2, zb = -D, zm = -D / 2;
  const ye = SOCLE + GROUND + UPPER * (n - 1), E = 0.45, G = 0.3, Wn = {n:0};
  const floors = [{y0:SOCLE, y1:SOCLE + GROUND, st:sp.g}]; for (let f = 1; f < n; f++) floors.push({y0:SOCLE + GROUND + UPPER * (f - 1), y1:SOCLE + GROUND + UPPER * f, st:sp.u});
  const wallTop = STYLE[sp.u].wall, ci = b.v([0, ye / 2, zm]), bw = W / sp.bays, bayX = (i) => [x0 + i * bw, x0 + (i + 1) * bw];
  const P = sp.wing >= 0 ? 1.5 : 0, T = sp.tower >= 0 ? bw : 0;
  // toit : hauteur du faîtage
  const rr = sp.roof === 'front' ? (W / 2) * k : (D / 2) * k, yr = ye + rr;
  if (lvl === 'block') {
    if (sp.roof === 'front') {
      b.f([[x0, -SOCLE, 0], [x1, -SOCLE, 0], [x1, ye, 0], [0, yr, 0], [x0, ye, 0]], wallTop, ci);
      b.f([[x0, -SOCLE, zb], [x0, ye, zb], [0, yr, zb], [x1, ye, zb], [x1, -SOCLE, zb]], wallTop, ci);
      b.f([[x0, -SOCLE, 0], [x0, ye, 0], [x0, ye, zb], [x0, -SOCLE, zb]], wallTop, ci); b.f([[x1, -SOCLE, 0], [x1, -SOCLE, zb], [x1, ye, zb], [x1, ye, 0]], wallTop, ci);
      b.f([[x0 - G, ye - G * k, E], [0, yr, E], [0, yr, zb - E], [x0 - G, ye - G * k, zb - E]], '$R', ci); b.f([[x1 + G, ye - G * k, E], [x1 + G, ye - G * k, zb - E], [0, yr, zb - E], [0, yr, E]], '$R', ci);
    } else {
      const hip = sp.roof === 'hip', q = hip ? Math.min(W / 2, D / 2 * 0.95) : 0;
      b.f([[x0, -SOCLE, 0], [x1, -SOCLE, 0], [x1, ye, 0], [x0, ye, 0]], wallTop, ci); b.f([[x0, -SOCLE, zb], [x0, ye, zb], [x1, ye, zb], [x1, -SOCLE, zb]], wallTop, ci);
      if (hip) { b.f([[x0, -SOCLE, 0], [x0, ye, 0], [x0, ye, zb], [x0, -SOCLE, zb]], wallTop, ci); b.f([[x1, -SOCLE, 0], [x1, -SOCLE, zb], [x1, ye, zb], [x1, ye, 0]], wallTop, ci); }
      else { b.f([[x0, -SOCLE, 0], [x0, ye, 0], [x0, yr, zm], [x0, ye, zb], [x0, -SOCLE, zb]], wallTop, ci); b.f([[x1, -SOCLE, 0], [x1, -SOCLE, zb], [x1, ye, zb], [x1, yr, zm], [x1, ye, 0]], wallTop, ci); }
      const A = [x0 - E, ye - E * k, E], B = [x1 + E, ye - E * k, E], Cc = [x1 + E, ye - E * k, zb - E], Dd = [x0 - E, ye - E * k, zb - E], R0 = [x0 + q, yr, zm], R1 = [x1 - q, yr, zm];
      b.f([A, B, R1, R0], '$R', ci); b.f([Cc, Dd, R0, R1], '$R', ci);
      if (hip) { b.f([B, Cc, R1], '$R', ci); b.f([Dd, A, R0], '$R', ci); }
    }
    if (T) { const [t0, t1] = bayX(sp.tower), ty = ye + UPPER; box(b, [t0, -SOCLE, 0], [t1, ty, T], wallTop, {bottom:1, back:1, top:1});
      cone(b, (t0 + t1) / 2, T / 2, (T / 2 + 0.3) * Math.SQRT2, ty, ty + T * 1.6, 4, '$R', Math.PI / 4); }
    return finish(b, Wn);
  }
  // façade principale (travées cachées par l'avant-corps ou la tour : rien)
  const cellMain = (f, kk) => {
    if (kk === sp.wing || kk === sp.tower) return 'none';
    if (f === 0 && kk === sp.door) return 'door';
    if (f === 0 && kk === sp.bow) return 'blank';
    if (f === 1 && kk === sp.balcony) return 'tall';
    return 'win';
  };
  facade(b, south(0), x0, x1, floors, sp.bays, cellMain, ci, full, Wn);
  // pignons et murs latéraux : une ou deux travées, fenêtres aux étages ; mur arrière en carreaux simples
  const sideBays = D > 8.6 ? 2 : 1, sideCell = (f, kk) => (f < 0 ? 'win' : (f + kk) % 2 === 0 || sideBays === 1 ? 'win' : 'blank');
  if (full) {
    facade(b, west(x0), zb, 0, floors, sideBays, sideCell, ci, true, Wn);
    facade(b, east(x1), 0, D, floors, sideBays, sideCell, ci, true, Wn);
    facade(b, north(zb), x0, x1, floors, sp.bays, (f, kk) => (f < 0 ? 'win' : (f + kk) % 2 ? 'blank' : 'win'), ci, false, Wn);
  } else for (const [F, a0, a1] of [[west(x0), zb, 0], [east(x1), 0, D], [north(zb), x0, x1]]) { // de loin : murs pleins
    rect(b, F, a0, a1, -SOCLE, SOCLE + GROUND, STYLE[sp.g].wall, ci); if (n > 1) rect(b, F, a0, a1, SOCLE + GROUND, ye, wallTop, ci);
  }
  // toit
  const dormBays = [];
  if (sp.dormer) for (let i = 0; i < sp.bays; i++) if (i !== sp.wing && i !== sp.tower && (sp.dormer !== 'shed' || sp.bays !== 3 || i === 1)) dormBays.push(i);
  if (sp.roof === 'front') {
    b.f([[x0 - G, ye - G * k, E + 0.15], [0, yr, E + 0.15], [0, yr, zb - E], [x0 - G, ye - G * k, zb - E]], '$R', ci);
    b.f([[x1 + G, ye - G * k, E + 0.15], [x1 + G, ye - G * k, zb - E], [0, yr, zb - E], [0, yr, E + 0.15]], '$R', ci);
    gable(b, south(0), x0, x1, ye, rr, sp.gable, ci, full, Wn, sp.ornate);
    gable(b, north(zb), x0, x1, ye, rr, sp.gable, ci, false, Wn);
    if (full) { box(b, [-0.1, yr - 0.06, zb - E], [0.1, yr + 0.12, E + 0.15], '$Y', {bottom:1}); finial(b, 0, yr + 0.1, E, 1); }
  } else {
    const hip = sp.roof === 'hip', q = hip ? Math.min(W / 2, D / 2 * 0.95) : 0, ylo = ye - E * k;
    const A = [x0 - (hip ? E : G), ylo, E], B = [x1 + (hip ? E : G), ylo, E], Cc = [x1 + (hip ? E : G), ylo, zb - E], Dd = [x0 - (hip ? E : G), ylo, zb - E], R0 = [x0 + q, yr, zm], R1 = [x1 - q, yr, zm];
    // pan avant en bandes (une par travée) qui portent les lucarnes
    const front = [A, B, R1, R0], cuts = full || simple ? [A[0], ...Array.from({length:sp.bays - 1}, (_, i) => x0 + bw * (i + 1)), B[0]] : [A[0], B[0]];
    if (dormBays.length) for (let i = 0; i < cuts.length - 1; i++) { const p = clipX(front, cuts[i], cuts[i + 1]); if (p.length >= 3) b.f(p, '$R', ci); }
    else b.f(front, '$R', ci);
    b.f([Cc, Dd, R0, R1], '$R', ci);
    if (hip) { b.f([B, Cc, R1], '$R', ci); b.f([Dd, A, R0], '$R', ci); }
    else { gable(b, west(x0), zb, 0, ye, rr, sp.gable, ci, full, Wn, sp.ornate); gable(b, east(x1), 0, D, ye, rr, sp.gable, ci, full, Wn, sp.ornate); }
    if (full) box(b, [R0[0] - (hip ? 0 : G), yr - 0.06, zm - 0.1], [R1[0] + (hip ? 0 : G), yr + 0.12, zm + 0.1], '$Y', {bottom:1});
    if (full && hip) finial(b, (R0[0] + R1[0]) / 2, yr + 0.1, zm, 1);
    const dw = Math.min(1.35, bw * 0.48);
    for (const i of dormBays) { const [c0, c1] = bayX(i); dormer(b, sp.dormer, (c0 + c1) / 2, ye, k, zm, sp.dormer === 'shed' ? Math.min(2.4, bw * 0.75) : dw, full, Wn, wallTop); }
  }
  // avant-corps à pignon sur rue (anglo) : façade, murs en retour, toit à deux pans jusqu'au pan avant du corps
  if (sp.wing >= 0) {
    const [w0, w1] = bayX(sp.wing), wc = (w0 + w1) / 2, kw = Math.min(1.5, (rr - 0.3) / ((w1 - w0) / 2)), yw = ye + (w1 - w0) / 2 * kw, zr = -(yw - ye) / k, wci = b.v([wc, ye / 2, P / 2]);
    facade(b, south(P), w0, w1, floors, 1, (f) => (f === 0 && sp.bow === 'wing' ? 'blank' : 'win'), wci, full, Wn);
    for (const F of [plane([w0, 0, 0], [0, 0, 1], [-1, 0, 0]), plane([w1, 0, P], [0, 0, -1], [1, 0, 0])]) {
      rect(b, F, 0, P, -SOCLE, SOCLE, '$K', wci);
      for (const fl of floors) strip(b, F, 0, P, fl.y0, fl.y1, full ? STYLE[fl.st] : {wall:STYLE[fl.st].wall}, wci, F.n[0] < 0 ? 1 : -1);
    }
    b.f([[w0 - G, ye - G * kw, P + E], [wc, yw, P + E], [wc, yw, zr], [w0, ye, 0]], '$R', wci);
    b.f([[w1 + G, ye - G * kw, P + E], [w1, ye, 0], [wc, yw, zr], [wc, yw, P + E]], '$R', wci);
    gable(b, south(P), w0, w1, ye, yw - ye, sp.gable, wci, full, Wn, sp.ornate);
    if (full) finial(b, wc, yw, P + E - 0.1, 1);
    if (sp.bow === 'wing') bow(b, south(P), w0 + 0.35, w1 - 0.35, SOCLE, SOCLE + GROUND - 0.2, 0.7, full, Wn);
  }
  // tour carrée d'angle (belle) : un étage de plus, toit en pointe
  if (sp.tower >= 0) {
    const [t0, t1] = bayX(sp.tower), ty = ye + UPPER, tf = [...floors, {y0:ye, y1:ty, st:sp.u}], tci = b.v([(t0 + t1) / 2, ty / 2, T / 2]);
    facade(b, south(T), t0, t1, tf, 1, (f) => (f === 0 && sp.door === sp.tower ? 'door' : 'win'), tci, full, Wn);
    facade(b, west(t0), 0, T, tf, 1, () => 'win', tci, full, Wn);
    facade(b, east(t1), -T, 0, tf, 1, () => 'win', tci, full, Wn);
    rect(b, north(0), -t1, -t0, ye, ty, STYLE[sp.u].wall, tci);
    if (full) box(b, [t0 - 0.15, ty - 0.22, -0.15], [t1 + 0.15, ty + 0.08, T + 0.15], '$C', {bottom:1});
    const tt = ty + T * 1.7;
    cone(b, (t0 + t1) / 2, T / 2, (T / 2 + 0.32) * Math.SQRT2, ty + (full ? 0.08 : 0), tt, 4, '$R', Math.PI / 4);
    if (full) finial(b, (t0 + t1) / 2, tt, T / 2, 1.3);
  }
  // bow-window du corps, balcon, marquise, auvent, perron
  if (typeof sp.bow === 'number' && sp.bow >= 0) { const [c0, c1] = bayX(sp.bow); bow(b, south(0), c0 + 0.35, c1 - 0.35, SOCLE, SOCLE + GROUND - 0.2, 0.75, full, Wn);
    if (full && sp.balcony !== sp.bow) balcony(b, south(0), c0 + 0.25, c1 - 0.25, SOCLE + GROUND - 0.06, 0.85, '$C'); }
  if (full && sp.balcony >= 0 && sp.balcony !== sp.wing && sp.balcony !== sp.tower) { const [c0, c1] = bayX(sp.balcony); balcony(b, south(0), c0 + 0.3, c1 - 0.3, SOCLE + GROUND + 0.14, 0.85, sp.kind === 'brique' ? '$C' : '$T'); }
  const [d0, d1] = bayX(sp.door), dc = (d0 + d1) / 2, dz = sp.door === sp.tower ? T : 0;
  if (full && sp.marquise) { // marquise de verre sur consoles de fer
    const yt = SOCLE + 2.95; b.f([[dc - 0.95, yt, dz + 0.02], [dc + 0.95, yt, dz + 0.02], [dc + 0.95, yt - 0.3, dz + 1.0], [dc - 0.95, yt - 0.3, dz + 1.0]], COL.glassRoof);
    for (const sx of [-0.8, 0.8]) b.f([[dc + sx, yt - 0.02, dz + 0.02], [dc + sx, yt - 0.3, dz + 0.9], [dc + sx, yt - 0.75, dz + 0.02]], COL.iron);
  }
  if (sp.porch) { // auvent à deux pans sur poteaux de bois
    const yb = SOCLE + 2.6, yt = yb + 0.95, pz = 1.6, pci = b.v([dc, yb, pz / 2]);
    b.f([[dc - 1.15, yb, pz + 0.1], [dc, yt, pz + 0.1], [dc, yt, 0], [dc - 1.15, yb, 0]], '$R', pci);
    b.f([[dc + 1.15, yb, pz + 0.1], [dc + 1.15, yb, 0], [dc, yt, 0], [dc, yt, pz + 0.1]], '$R', pci);
    b.f([[dc - 1.0, yb + 0.02, pz], [dc + 1.0, yb + 0.02, pz], [dc, yt - 0.1, pz]], full ? '$T' : '$W');
    if (full) for (const sx of [-0.9, 0.9]) box(b, [dc + sx - 0.07, 0, pz - 0.14], [dc + sx + 0.07, yb, pz], '$T', {bottom:1, top:1});
  }
  if (full) box(b, [dc - 0.75, -SOCLE, dz], [dc + 0.75, 0.3, dz + 0.55], '$K', {bottom:1, back:1}); // marche du perron
  // cheminées
  const top = sp.roof === 'front' ? yr - 0.3 : yr;
  const chims = sp.chim === 'pair' ? [[x0 + 0.8, zm - 0.5], [x1 - 0.8, zm - 0.5]] : sp.chim === 'back' ? [[W * 0.22, zb + 1.2]] : sp.chim === 'side' ? [[x0 + 0.55, zm]] : [[W * 0.2, zm]];
  for (const [cx, cz] of chims) {
    const yRoof = sp.roof === 'front' ? ye + (W / 2 - Math.abs(cx)) * k : sp.roof === 'hip' ? Math.min(yr, ye + (W / 2 - Math.abs(cx)) * k * 2, ye + (cz - zb) * k) : ye + Math.min(cz - zb, -cz) * k;
    chimney(b, cx, cz, yRoof - 0.6, Math.max(top, yRoof) + 1.0, full);
  }
  return finish(b, Wn);
}
// sommets identiques réunis ; emprise au sol
function finish(b, Wn) {
  const map = new Map(), verts = [], remap = b.verts.map((v) => {
    const key = v.map((x) => Math.round(x * 1000)).join(',');
    let i = map.get(key); if (i === undefined) { i = verts.length; verts.push(v); map.set(key, i); } return i;
  });
  const faces = b.faces.map((f) => { const g = {...f, i:f.i.map((k) => remap[k])}; if (f.ci !== undefined) g.ci = remap[f.ci]; return g; })
    .filter((f) => new Set(f.i).size >= 3);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const v of verts) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); z0 = Math.min(z0, v[2]); z1 = Math.max(z1, v[2]); }
  return {verts, faces, nwg:Wn.n, box:[x0, z0, x1, z1]};
}

/** Porte d'un modèle (repère local [x, z], devant la marche du perron). */
export function doorOf(sp) {
  const bw = sp.W / sp.bays, x = -sp.W / 2 + (sp.door + 0.5) * bw;
  return [x, (sp.door === sp.tower ? bw : 0) + 0.6];
}

const cache = new Map();
/** Modèle mis en cache : kind, variante v, niveau lvl, villa (front de mer). */
export function house(kind, v, lvl, villa = false) {
  const key = kind + v + lvl + villa;
  let m = cache.get(key); if (!m) cache.set(key, m = buildHouse(spec(kind, v, villa), lvl));
  return m;
}

/** Pose d'un modèle tpl dans le maillage dst : origine (façade, milieu, sol) en (X, Y, Z), tournée vers (fx, fz) (vecteur
 *  unitaire), échelle sc, palette pal, numéros de fenêtres à partir de wg0. */
export function stamp(dst, tpl, X, Y, Z, fx, fz, sc, pal, wg0 = 0) {
  const o = dst.verts.length;
  for (const [x, y, z] of tpl.verts) dst.verts.push([X + (x * fz + z * fx) * sc, Y + y * sc, Z + (-x * fx + z * fz) * sc]);
  for (const f of tpl.faces) {
    const g = {i:f.i.map((k) => k + o), c:pal[f.c] || f.c};
    if (f.ci !== undefined) g.ci = f.ci + o;
    if (f.wg !== undefined) g.wg = wg0 + f.wg;
    dst.faces.push(g);
  }
}
/** Point local (x, z) d'une maison posée en (X, Z), tournée vers (fx, fz), échelle sc. */
export const toWorld = (x, z, X, Z, fx, fz, sc) => [X + (x * fz + z * fx) * sc, Z + (-x * fx + z * fz) * sc];

// ---------- parcelles ----------

// arbre rond (dessus clair, dessous foncé) : n pans ; 6 pans et plus : couronne en trois bandes
export function roundTree(b, x, y, z, r, hgt, cols, n = 6) {
  const o = b.verts.length, ym = y + hgt * 0.5;
  b.verts.push([x, ym, z], [x, y + hgt, z], [x, y + 0.2, z]);
  const ring = (rr, yy) => { const k0 = b.verts.length; for (let k = 0; k < n; k++) { const a = x + k * 2 * Math.PI / n; b.verts.push([x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr]); } return k0; };
  if (n < 6) {
    const p0 = ring(r, ym + hgt * 0.05);
    for (let k = 0; k < n; k++) { const p = p0 + k, q = p0 + (k + 1) % n; b.faces.push({i:[p, q, o + 1], c:cols[0], ci:o}, {i:[q, p, o + 2], c:cols[1], ci:o}); }
    return;
  }
  const lo = ring(r * 0.9, y + hgt * 0.32), hi = ring(r * 0.86, y + hgt * 0.68);
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    b.faces.push({i:[lo + k1, lo + k, o + 2], c:cols[1], ci:o}, {i:[lo + k, lo + k1, hi + k1, hi + k], c:cols[0], ci:o}, {i:[hi + k, hi + k1, o + 1], c:cols[0], ci:o});
  }
}
const flat = (b, pts, y, c, layer) => { const o = b.verts.length; for (const [x, z] of pts) b.verts.push([x, y, z]); b.faces.push({i:pts.map((_, k) => o + k), c, layer}); };

/** Parcelle lot = {c:[x, z] centre, u:[ux, uz] le long de la rue, n:[nx, nz] vers le fond, w, d, seed, gate (décalage de
 *  l'entrée le long de u), door:[x, z] porte de la maison, hb (emprise de la maison : quatre points [x, z]), plaza ?} ;
 *  ground(x, z) : hauteur du sol. Écrit dans D (de près) et S (de loin). */
export function lotMeshes(lot, ground, D, S, clear = () => true, pal = palette('ville', lot.seed)) {
  const {c, u, n, w, d, seed} = lot, h = (k) => hash(seed * 3.7 + k), y = ground(c[0], c[1]) + 0.04;
  const P = (a, e) => [c[0] + u[0] * a + n[0] * (e - d / 2), c[1] + u[1] * a + n[1] * (e - d / 2)]; // a le long de la rue, e depuis le front
  const quad = (a0, a1, e0, e1) => [P(a0, e0), P(a1, e0), P(a1, e1), P(a0, e1)];
  const hw = w / 2, lawn = pick(COL.lawn, h(1));
  if (lot.plaza) return plaza(lot, ground, D, S, P, quad, y, clear);
  // pelouse ; haie (de loin : un ruban au sol, ouvert à l'entrée)
  for (const B of [D, S]) flat(B, quad(-hw, hw, 0, d), y, lawn, 1);
  const g = lot.gate, gw = 1.4, t = 0.6, hc = pick(COL.hedge, h(2));
  flat(S, [P(-hw, 0), P(g - gw / 2, 0), P(g - gw / 2, t), P(-hw + t, t), P(-hw + t, d - t), P(hw - t, d - t), P(hw - t, t), P(g + gw / 2, t), P(g + gw / 2, 0), P(hw, 0), P(hw, d), P(-hw, d)], y + 0.01, hc, 3);
  // allée de l'entrée à la porte, terrasse derrière la maison
  const door = lot.door, ge = P(g, 0), len = Math.hypot(door[0] - ge[0], door[1] - ge[1]);
  if (len > 0.5) { const ax = (door[0] - ge[0]) / len, az = (door[1] - ge[1]) / len, px = -az * 0.6, pz = ax * 0.6;
    flat(D, [[ge[0] + px, ge[1] + pz], [door[0] + px, door[1] + pz], [door[0] - px, door[1] - pz], [ge[0] - px, ge[1] - pz]], y + 0.01, COL.gravel, 2); }
  const back = lot.back; // fond du jardin : de e = back à d
  if (back + 3 < d) flat(D, quad(-Math.min(3, hw - 1.5), Math.min(3, hw - 1.5), back, back + 2.6, 0), y + 0.01, COL.terrace, 2);
  // clôture : haie, ou muret et grille (devant), portail entre deux piliers
  const wallFront = h(3) < 0.4, hh = 1.1 + h(4) * 0.5, I = 0.1;
  const hedge = (a0, a1, e0, e1) => prism(D, quad(a0, a1, e0, e1), y - 0.04, y + hh, hc, hc);
  if (wallFront) {
    for (const [a0, a1] of [[-hw + I, g - gw / 2 - 0.25], [g + gw / 2 + 0.25, hw - I]]) if (a1 - a0 > 0.3) {
      prism(D, quad(a0, a1, I, I + 0.3), y - 0.04, y + 0.55, pal['$S'], h(5) < 0.5 ? pal['$B'] : pal['$S']);
      const p0 = P(a0, I + 0.15), p1 = P(a1, I + 0.15), F = facetOf([p0[0], 0, p0[1]], [p1[0], 0, p1[1]], {n:[-n[0], 0, -n[1]]});
      railing(D, F, 0, F.w, y + 0.55, y + 1.25, h(6) < 0.5 ? '#f4f1e8' : COL.iron);
    }
  } else { hedge(-hw + I, g - gw / 2 - 0.25, I, I + 0.6); hedge(g + gw / 2 + 0.25, hw - I, I, I + 0.6); }
  hedge(-hw + I, -hw + I + 0.6, I + 0.6, d - I); hedge(hw - I - 0.6, hw - I, I + 0.6, d - I); hedge(-hw + I + 0.6, hw - I - 0.6, d - I - 0.6, d - I);
  for (const s of [-1, 1]) prism(D, quad(g + s * (gw / 2 + 0.25) - 0.25, g + s * (gw / 2 + 0.25) + 0.25, I - 0.05, I + 0.45), y - 0.04, y + 1.5, pal['$S'], wallFront ? pal['$S'] : pal['$B']);
  { const p0 = P(g - gw / 2, I + 0.2), p1 = P(g + gw / 2, I + 0.2), F = facetOf([p0[0], 0, p0[1]], [p1[0], 0, p1[1]], {n:[-n[0], 0, -n[1]]});
    railing(D, F, 0, F.w, y, y + 1.2, h(6) < 0.5 ? '#f4f1e8' : h(6) < 0.8 ? pal['$T'] : '#3f5a4a'); }
  // hortensias le long de la façade et de la haie
  const fl = pick(COL.flower, h(7));
  for (let i = 0; i < 2 + Math.floor(h(8) * 2); i++) {
    const a = (i % 2 ? 1 : -1) * (hw - 1.4 - h(9 + i) * 1.5), e = 1.4 + h(12 + i) * Math.max(0.5, lot.front - 2.6), p = P(a, e);
    roundTree(D, p[0], y - 0.05, p[1], 0.55 + h(15 + i) * 0.2, 0.9, [fl, '#4f7d3c'], 4);
  }
  // arbres du fond ; potager ou piscine sur les grands terrains
  const nt = 1 + (h(20) < 0.5 ? 1 : 0);
  for (let i = 0; i < nt; i++) {
    const a = (i ? -1 : 1) * (hw - 2.4) * (0.4 + 0.6 * h(21 + i)), e = d - 2.6 - h(23 + i) * Math.max(0, d - back - 6) * 0.5, p = P(a, Math.max(back + 1.5, e)), sc = 0.8 + h(25 + i) * 0.4;
    if (!clear(p[0], p[1], 2.7 * sc)) continue;
    if (h(27 + i) < 0.25) pine(D, p[0], y - 0.3, p[1], 1.6 * sc, 7 * sc, pick(COL.pine, h(29)));
    else roundTree(D, p[0], y - 0.3, p[1], 2.2 * sc, 5.5 * sc, pick(COL.leaf, h(28 + i)), 6);
    if (i === 0 && h(30) < 0.5) roundTree(S, p[0], y - 0.3, p[1], 2.2 * sc, 5.5 * sc, pick(COL.leaf, h(28)), 4);
  }
  const free = d - back - 4;
  if (free > 6 && hw > 5) {
    const r = h(31);
    if (r < 0.1) { flat(D, quad(-3, 3, back + 3.2, back + 7.2), y + 0.01, '#e8e2d4', 2); flat(D, quad(-2.6, 2.6, back + 3.6, back + 6.8), y + 0.02, COL.pool, 3); flat(S, quad(-2.6, 2.6, back + 3.6, back + 6.8), y + 0.02, COL.pool, 3); }
    else if (r < 0.35) { const a0 = hw - 5.6, e0 = back + 3.4; flat(D, quad(a0, a0 + 4, e0, e0 + 3.6), y + 0.01, COL.soil, 2);
      for (let j = 0; j < 3; j++) flat(D, quad(a0 + 0.3, a0 + 3.7, e0 + 0.3 + j * 1.15, e0 + 0.8 + j * 1.15), y + 0.02, COL.crop, 3); }
  }
}
function pine(b, x, y, z, r, hgt, c) {
  for (const [yb, rr, yt] of [[y + 0.6, r, y + hgt * 0.72], [y + hgt * 0.42, r * 0.66, y + hgt]]) {
    const o = b.verts.length; b.verts.push([x, yb + (yt - yb) * 0.25, z], [x, yt, z]);
    for (let k = 0; k < 5; k++) { const a = k * 2 * Math.PI / 5 + z; b.verts.push([x + Math.cos(a) * rr, yb, z + Math.sin(a) * rr]); }
    for (let k = 0; k < 5; k++) b.faces.push({i:[o + 2 + k, o + 2 + (k + 1) % 5, o + 1], c, ci:o});
  }
}
// place ou parking à la place d'une maison : pavés, arbres, bancs ; parking : bitume et places tracées
function plaza(lot, ground, D, S, P, quad, y, clear) {
  const {w, d} = lot, hw = w / 2, park = lot.plaza === 'parking';
  for (const B of [D, S]) flat(B, quad(-hw, hw, 0, d), y, park ? '#7f8186' : '#d9d2c3', 2);
  if (park) {
    for (let a = -hw + 1; a <= hw - 1 + 1e-6; a += 2.5) for (const [e0, e1] of [[1, 5.5], [d - 5.5, d - 1]]) flat(D, quad(a - 0.06, a + 0.06, e0, e1), y + 0.01, '#f1f0ea', 3);
  } else {
    const m = P(0, d / 2); drum(D, m[0], m[1], 1.6, y - 0.05, y + 0.45, 8, '#c9bd9f'); flat(D, Array.from({length:8}, (_, k) => [m[0] + Math.cos(k * Math.PI / 4) * 1.35, m[1] + Math.sin(k * Math.PI / 4) * 1.35]).reverse(), y + 0.47, COL.flower[0], 3);
  }
  for (const [a, e] of [[-hw + 1.6, 1.6], [hw - 1.6, 1.6], [-hw + 1.6, d - 1.6], [hw - 1.6, d - 1.6]]) {
    const p = P(a, e); if (!clear(p[0], p[1], 2.6)) continue; roundTree(D, p[0], y - 0.3, p[1], 2.4, 6, COL.leaf[(lot.seed + a) & 1 ? 0 : 2], 6); roundTree(S, p[0], y - 0.3, p[1], 2.4, 6, COL.leaf[0], 4);
  }
}
