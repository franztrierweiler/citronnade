// Voitures modernes en 3D (grands départs n° 223, voiture suiveuse de la course cycliste n° 245, voiture et remorque à bateau
// du bout est de la digue, east-art.js), sans marque : citadine à hayon et break. Caisse modelée (capot plongeant, pare-brise
// incliné, pavillon, hayon), vitres teintées entre montants, phares allumés, feux arrière, calandre, poignées, rétroviseurs,
// roues à jantes alliage (qui tournent) ; en option : vélos sur le toit (barres de toit) ou sur un porte-vélos de hayon,
// gyrophare orange, attelage. Remorque à bateau (timon, châssis, garde-boue, rouleaux, roue jockey, rampe de feux).
// Conducteur peint derrière la vitre de portière et le pare-brise, inscription de flanc (vehicle-kit.js).
// Pur : maillages au format du moteur, sans les globaux des moteurs.
// Repère local : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID, conducteur côté z = WID (comme oldcars.js).
import { builder, box, GLASS } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, sideTowards, frontTowards, prismZ, clipX, inner, archBottom, tube, carWheel,
  groundShadow, decal, driverSide, driverFront, ellipse, SANS } from './vehicle-kit.js';
import { bikeModel, BIKE } from './bike3d.js';

export const SHADOW = '#45474b'; // ombre sur l'enrobé
const BODY = 'BODY', DARK = '#1c1f23', WELL = '#15171a', LAMP = '#fff6d2', RED = '#c0281e', TRIM = '#2a2d31', PLATE = '#eeeee8';
/** Gabarits : longueur, largeur, rayon et position des roues, ceinture (bas des vitres), haut des vitres, pavillon. */
export const CARS = {
  citadine:{LEN:3.95, WID:1.74, wr:0.31, rx:0.66, fx:3.2, sill:0.3, belt:0.95, yWin:1.39, roof:1.47,
    top:[[0, 0.42], [0, 0.88], [0.08, 0.95], [3.0, 0.95], [3.55, 0.86], [3.88, 0.78], [3.95, 0.7], [3.95, 0.3]],
    cab:[[0.08, 0.95], [0.24, 1.37], [0.5, 1.46], [2.25, 1.47], [3.0, 0.95]],
    cuts:[[0, 0.42, BODY], [0.42, 1.3, GLASS], [1.3, 1.42, BODY], [1.42, 2.8, GLASS], [2.8, 3.1, BODY]],
    window:{x0:1.42, x1:2.62}, roofX:[0.5, 2.25]},
  break:{LEN:4.5, WID:1.8, wr:0.32, rx:0.78, fx:3.62, sill:0.31, belt:0.97, yWin:1.43, roof:1.5,
    top:[[0, 0.42], [0, 0.9], [0.05, 0.97], [3.35, 0.97], [3.95, 0.88], [4.35, 0.78], [4.5, 0.7], [4.5, 0.31]],
    cab:[[0.05, 0.97], [0.1, 1.44], [0.28, 1.5], [2.7, 1.5], [3.35, 0.97]],
    cuts:[[0, 0.3, BODY], [0.3, 1.0, GLASS], [1.0, 1.12, BODY], [1.12, 2.0, GLASS], [2.0, 2.12, BODY], [2.12, 3.18, GLASS], [3.18, 3.4, BODY]],
    window:{x0:2.12, x1:2.98}, roofX:[0.28, 2.7]},
};
export const CAR_STYLES = Object.keys(CARS);
const DRIVERS = [{shirt:'#2b4a7a', skin:'#e0ac85', hair:'#3a2a1a'}, {shirt:'#c0392b', skin:'#c99a78', hair:'#1a1a1a'},
  {shirt:'#f2f2f2', skin:'#f0c8a8', hair:'#c8a060'}, {shirt:'#3a5a3a', skin:'#d8a880', hair:'#6a6a6a'}];

/** Polygone (x, y) coupé entre les horizontales y = a et y = b. */
export const clipY = (pts, a, b) => clipX(pts.map(([x, y]) => [y, x]), a, b).map(([y, x]) => [x, y]);
/** Flanc en carreaux coplanaires (plan z = zz) : le contour prof (x, y) découpé en grille (xs, ys croissants) ; color(x, y)
 *  donne la couleur d'une case (null : omise) ; les cases voisines d'une rangée de même couleur sont fusionnées, sur
 *  maxRun mètres au plus et jamais à travers une coupure forte (hard : abscisses des passages de roue). Une vitre ou une
 *  porte est une case de la grille, pas une pièce en saillie : le tri du peintre ne la cache jamais. Renvoie le nombre de carreaux. */
export function flankGrid(b, prof, xs, ys, color, zz, ci, hard = [], maxRun = 2.6) {
  let n = 0;
  const emit = (x0, x1, y0, y1, c) => { const Q = clipY(clipX(prof, x0, x1), y0, y1); if (Q.length >= 3) { b.f(Q.map(([x, y]) => [x, y, zz]), c, ci); n++; } };
  for (let j = 0; j + 1 < ys.length; j++) {
    const y0 = ys[j], y1 = ys[j + 1], ym = (y0 + y1) / 2;
    let start = null, cur = null;
    for (let i = 0; i + 1 < xs.length; i++) {
      const x0 = xs[i], x1 = xs[i + 1]; if (x1 - x0 < 1e-6) continue;
      const c = color((x0 + x1) / 2, ym);
      if (start !== null && (c !== cur || x1 - start > maxRun || hard.some((h) => Math.abs(h - x0) < 1e-6))) { if (cur) emit(start, x0, y0, y1, cur); start = null; }
      if (start === null) { start = x0; cur = c; }
    }
    if (start !== null && cur) emit(start, xs[xs.length - 1], y0, y1, cur);
  }
  return n;
}
/** Abscisses triées et sans doublon. */
export const cutsOf = (list) => [...new Set(list.map((x) => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);
/** Ajoute au constructeur b le maillage m dont chaque sommet passe par tf (indices et points intérieurs décalés). */
export function addMesh(b, m, tf = (p) => p) {
  const o = b.verts.length;
  for (const p of m.verts) b.verts.push(tf(p));
  for (const f of m.faces) b.faces.push({...f, i:f.i.map((k) => k + o), ...(f.ci !== undefined ? {ci:f.ci + o} : {})});
}
/** Vélo immobile (cadre et roues allégées) ajouté à b par la transformation tf de son repère (bike3d.js). */
export function addBike(b, color, tf) {
  const K = bikeModel(color);
  addMesh(b, K.body, tf);
  for (const w of K.wheels) { const l = w.lite(); addMesh(b, l.tyre, tf); addMesh(b, l.rim, tf); }
}
/** Vélos debout sur le toit, dans l'axe, à la hauteur y, centrés en x = xc, aux z donnés. */
export function bikesOnRoof(b, colors, xc, y, zs) {
  colors.forEach((c, k) => addBike(b, c, ([x, yy, z]) => [x - BIKE.LEN / 2 + xc, yy + y, z - BIKE.WID / 2 + zs[k]]));
}
/** Vélos accrochés en travers derrière l'arrière (x < 0), sur un porte-vélos : roues à la hauteur y, centrés en z = zc. */
export function bikesOnBack(b, colors, x0, y, zc, gap = 0.24) {
  colors.forEach((c, k) => addBike(b, c, ([x, yy, z]) => [x0 - k * gap - (z - BIKE.WID / 2), yy + y, zc + (x - BIKE.LEN / 2)]));
}

function body(b, S, parts) {
  const {LEN, WID, wr, rx, fx, sill, belt, yWin, top, cab, cuts} = S, Ra = wr + 0.06, ins = 0.07;
  // caisse : profil extrudé (dessus de caisse sous l'habitacle réduit à ses rebords), flancs en carreaux échancrés aux roues
  const under = top.findIndex((p, k) => k + 1 < top.length && p[1] === belt && top[k + 1][1] === belt);
  prismZ(b, top.concat([[0, sill]]), 0, WID, (k) => (k === under ? [[0, ins, BODY], [WID - ins, WID, BODY]] : k === top.length - 1 ? null : BODY));
  const side = [[0, sill], ...top, ...archBottom(fx, wr, Ra, sill), ...archBottom(rx, wr, Ra, sill)];
  for (const [zz, dz] of [[0, 0.01], [WID, -0.01]]) {
    const ci = inner(b, zz, dz);
    for (const [a, c] of [[0, rx + Ra + 0.1], [rx + Ra + 0.1, (rx + fx) / 2], [(rx + fx) / 2, fx - Ra - 0.1], [fx - Ra - 0.1, LEN]]) {
      const P = clipX(side, a, c); if (P.length >= 3) { b.f(P.map(([x, y]) => [x, y, zz]), BODY, ci); parts.flankTiles++; } }
  }
  // habitacle : hayon et pare-brise vitrés entre montants, pavillon ; vitres latérales sous le haut de caisse
  const glass3 = [[ins, ins + 0.08, BODY], [ins + 0.08, WID - ins - 0.08, GLASS], [WID - ins - 0.08, WID - ins, BODY]];
  const last = cab.length - 1;
  prismZ(b, cab, ins, WID - ins, (k) => (k === 0 || k === last - 1 ? glass3 : k === last ? null : BODY));
  for (const [zz, dz] of [[ins, 0.01], [WID - ins, -0.01]]) {
    const ci = inner(b, zz, dz);
    for (const [a, c, col] of cuts) {
      const P = clipX(cab, a, c); if (P.length < 3) continue;
      for (const [Q, cc] of [[clipY(P, -1, yWin), col], [clipY(P, yWin, 9), BODY]]) if (Q.length >= 3) { b.f(Q.map(([x, y]) => [x, y, zz]), cc, ci); parts.flankTiles++; }
    }
  }
  // joints de portières, poignées, baguette de bas de caisse
  const doors = S === CARS.break ? [1.06, 2.06, 3.35] : [1.36, 2.85];
  for (const zz of [-0.004, WID + 0.004]) {
    for (const x of doors) b.f([[x, sill + 0.06, zz], [x + 0.012, sill + 0.06, zz], [x + 0.012, belt, zz], [x, belt, zz]], TRIM);
    for (const x of doors.slice(0, -1)) box(b, [x + 0.1, belt - 0.12, zz - 0.008], [x + 0.26, belt - 0.09, zz + 0.008], TRIM, {bottom:true});
    b.f([[rx + Ra, sill, zz], [fx - Ra, sill, zz], [fx - Ra, sill + 0.07, zz], [rx + Ra, sill + 0.07, zz]], TRIM);
  }
  // face avant : calandre, phares étirés, bouclier, plaque ; arrière : feux, plaque, bouclier
  const fr = (y0, y1, z0, z1, c, e) => { const f = {i:[[LEN + 0.004, y0, z0], [LEN + 0.004, y0, z1], [LEN + 0.004, y1, z1], [LEN + 0.004, y1, z0]].map(b.v), c, ci:b.v([LEN - 0.5, 0.6, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  fr(0.42, 0.58, 0.45, WID - 0.45, DARK);
  for (let y = 0.45; y < 0.56; y += 0.04) fr(y, y + 0.015, 0.47, WID - 0.47, '#4a5058');
  for (const z of [0.1, WID - 0.48]) { fr(0.6, 0.68, z, z + 0.38, LAMP, true); parts.headlights++; }
  box(b, [LEN - 0.04, sill - 0.02, 0.02], [LEN + 0.06, 0.4, WID - 0.02], TRIM);
  fr(0.46, 0.55, WID / 2 - 0.25, WID / 2 + 0.25, PLATE);
  const rr = (y0, y1, z0, z1, c, e) => { const f = {i:[[-0.004, y0, z1], [-0.004, y0, z0], [-0.004, y1, z0], [-0.004, y1, z1]].map(b.v), c, ci:b.v([0.5, 0.6, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  for (const z of [0.06, WID - 0.32]) rr(0.7, 0.84, z, z + 0.26, RED, true);
  rr(0.5, 0.6, WID / 2 - 0.25, WID / 2 + 0.25, PLATE);
  box(b, [-0.06, sill - 0.02, 0.02], [0.04, 0.42, WID - 0.02], TRIM);
  // passages de roue sombres, dessous, rétroviseurs
  for (const ax of [rx, fx]) for (const zi of [0.2, WID - 0.2]) b.f([[ax - Ra, 0.1, zi], [ax + Ra, 0.1, zi], [ax + Ra, 0.78, zi], [ax - Ra, 0.78, zi]], WELL);
  box(b, [0.3, 0.16, 0.25], [LEN - 0.3, sill, WID - 0.25], TRIM, {top:true, bottom:true});
  const mx = cab[last][0] - 0.12;
  for (const [z0, z1] of [[-0.16, 0.02], [WID - 0.02, WID + 0.16]]) { box(b, [mx, belt + 0.02, z0], [mx + 0.1, belt + 0.14, z1], BODY); parts.mirrors++; }
}

const models = new Map();
const recolor = (m, color) => ({verts:m.verts, faces:m.faces.map((f) => (f.c === BODY ? {...f, c:color} : f))});
/** Maquette d'une voiture : style ('citadine' | 'break'), couleur, options {bikes:'roof' | 'back' | null, bikeColors, beacon,
 *  hitch} ; {body, wheels:[{tyre, rim, cx, cy}], shadow, parts, S}. */
export function carModel(style, color, o = {}) {
  const key = [style, color, o.bikes || '', (o.bikeColors || []).join(','), o.beacon ? 1 : 0, o.hitch ? 1 : 0].join('|');
  if (models.has(key)) return models.get(key);
  const S = CARS[style], b = builder(), parts = {flankTiles:0, headlights:0, mirrors:0, wheels:0, bikes:0};
  body(b, S, parts);
  const {LEN, WID, roof, roofX} = S;
  const cols = o.bikeColors || ['#2a6fb5', '#d8312f'];
  if (o.bikes === 'roof' || o.beacon) { // barres de toit
    for (const z of [0.3, WID - 0.36]) box(b, [roofX[0] + 0.05, roof, z], [roofX[1] - 0.05, roof + 0.05, z + 0.06], TRIM);
    for (const x of [roofX[0] + 0.25, roofX[1] - 0.3]) box(b, [x, roof + 0.05, 0.25], [x + 0.06, roof + 0.09, WID - 0.25], '#5a5f66');
  }
  if (o.bikes === 'roof') { bikesOnRoof(b, cols, (roofX[0] + roofX[1]) / 2, roof + 0.09, cols.map((_, k) => WID / 2 + (k - (cols.length - 1) / 2) * 0.62)); parts.bikes = cols.length; }
  if (o.bikes === 'back') { // porte-vélos sur l'attelage : mât, barre, puis les vélos en travers
    box(b, [-0.3, 0.32, WID / 2 - 0.04], [-0.04, 0.38, WID / 2 + 0.04], TRIM);
    tube(b, [-0.3, 0.35, WID / 2], [-0.36, 1.05, WID / 2], 0.05, TRIM);
    box(b, [-0.4, 0.42, 0.25], [-0.32, 0.46, WID - 0.25], '#5a5f66');
    bikesOnBack(b, cols, -0.42, 0.36, WID / 2); parts.bikes = cols.length;
  }
  if (o.beacon) { box(b, [roofX[0] + 0.7, roof + 0.09, WID / 2 - 0.35], [roofX[0] + 0.9, roof + 0.13, WID / 2 + 0.35], DARK);
    for (const z of [WID / 2 - 0.3, WID / 2 + 0.1]) { const k = b.faces.length; box(b, [roofX[0] + 0.72, roof + 0.13, z], [roofX[0] + 0.88, roof + 0.25, z + 0.2], '#f29a30'); for (let i = k; i < b.faces.length; i++) b.faces[i].e = true; } }
  if (o.hitch && !o.bikes) { box(b, [-0.3, 0.32, WID / 2 - 0.03], [-0.04, 0.38, WID / 2 + 0.03], TRIM); box(b, [-0.36, 0.38, WID / 2 - 0.04], [-0.28, 0.46, WID / 2 + 0.04], '#8a9096'); }
  const wheels = [], WO = {rimR:S.wr * 0.66, hubR:S.wr * 0.16, spokes:5, rim:'#c9ced3', hole:'#2a2d31', hub:'#8a9096'};
  for (const wx of [S.rx, S.fx]) for (const [zo, zi] of [[-0.01, 0.22], [WID + 0.01, WID - 0.22]]) { wheels.push(carWheel(wx, S.wr, zo, zi, WO)); parts.wheels++; }
  const K = {body:recolor(b.mesh(), color), wheels, shadow:groundShadow(-0.15, LEN + 0.15, -0.1, WID + 0.1, SHADOW), parts, S};
  models.set(key, K);
  return K;
}
const pivotOf = (S) => [S.LEN / 2, 0, S.WID / 2];
/** Pose : centre (x, z), sens de marche dir. */
export const carPose = (style, x, dir, z) => vehiclePose(x, dir, z, CARS[style].wr);
export const carWorld = (style, p, pt) => placePt(p, pivotOf(CARS[style]), pt);
/** Maillages à la pose p (roues qui tournent, ombre si soleil ; lite : maquette allégée du lointain). */
export const carMeshes = (style, color, p, sunny, lite = false, o = {}) => posedMeshes(carModel(style, color, o), p, pivotOf(CARS[style]), sunny, lite);
/** Emprise au sol (rétroviseurs compris). */
export function carBox(style, p) {
  const S = CARS[style], xs = [-0.1, S.LEN + 0.1].map((x) => carWorld(style, p, [x, 0, 0])[0]), zs = [-0.2, S.WID + 0.2].map((z) => carWorld(style, p, [0, 0, z])[2]);
  return {x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)};
}

/** Peintures tournées vers la caméra : conducteur derrière la vitre et le pare-brise ; label : inscription de portière.
 *  k : numéro de la voiture (tenue du conducteur). */
export function carDecals(style, p, project, camF, camPos, k = 0, label = null) {
  const S = CARS[style], look = DRIVERS[k % DRIVERS.length], world = (pt) => carWorld(style, p, pt), side = sideTowards(p, camPos), out = [], D = [0, -1, 0];
  const W = side === 'W', ins = 0.07, zz = W ? S.WID - ins + 0.012 : ins - 0.012, {x0, x1} = S.window, cx = (x0 + x1) / 2, y0 = S.belt, y1 = S.yWin;
  out.push(decal(world, [cx, y1, zz], [1, 0, 0], D, [[-60, 0], [60, 0], [-60, 50], [60, 50]], project, camF, (g) => {
    const X = (x) => (x - cx) * 100, Y = (y) => (y1 - y) * 100;
    g.save(); g.beginPath(); g.rect(X(x0), 0, X(x1) - X(x0), Y(y0)); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, Y(y0)); gr.addColorStop(0, '#5f84a0'); gr.addColorStop(1, '#22384c');
    g.fillStyle = gr; g.fillRect(X(x0), 0, X(x1) - X(x0), Y(y0));
    if (W) { g.globalAlpha = 0.9; driverSide(g, X(cx - 0.1), Y(y0) - 8, look); g.globalAlpha = 1; }
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(X(x0) + 10, 0); g.lineTo(X(x0) + 26, 0); g.lineTo(X(x0) + 6, Y(y0)); g.lineTo(X(x0) - 10, Y(y0)); g.closePath(); g.fill();
    g.restore();
  }));
  if (label) { // inscription sur les portières, dans le plan du flanc
    const fz = W ? S.WID + 0.006 : -0.006, sgn = W ? -1 : 1, mid = (S.rx + S.fx) / 2, d = decal(world, [mid, S.belt - 0.08, fz], [sgn, 0, 0], D,
      [[-110, 0], [110, 0], [-110, 40], [110, 40]], project, camF, (g) => {
        g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = label.color || '#d8312f'; g.font = `900 24px ${SANS}`; g.fillText(label.text, 0, 26, 200);
        g.fillStyle = label.color || '#d8312f'; g.fillRect(-100, 32, 200, 4); });
    d.text = label.text; out.push(d);
  }
  if (frontTowards(p, camPos)) { // pare-brise : reflet, tableau de bord, conducteur côté z = WID
    const last = S.cab.length - 1, a = S.cab[last - 1], c = S.cab[last], L = Math.hypot(c[0] - a[0], c[1] - a[1]), dn = [(c[0] - a[0]) / L, (c[1] - a[1]) / L, 0], nrm = [-dn[1], dn[0], 0];
    const z0 = ins + 0.08, z1 = S.WID - ins - 0.08, O = [(a[0] + c[0]) / 2 - nrm[0] * 0.012, (a[1] + c[1]) / 2 - nrm[1] * 0.012, (z0 + z1) / 2], hw = (z1 - z0) * 50, hs = L * 50;
    out.push(decal(world, O, [0, 0, 1], dn, [[-hw, -hs], [hw, -hs], [-hw, hs], [hw, hs]], project, camF, (g) => {
      g.save(); g.beginPath(); g.rect(-hw, -hs, 2 * hw, 2 * hs); g.clip();
      const gr = g.createLinearGradient(0, -hs, 0, hs); gr.addColorStop(0, '#6d93b0'); gr.addColorStop(1, '#203446'); g.fillStyle = gr; g.fillRect(-hw, -hs, 2 * hw, 2 * hs);
      g.globalAlpha = 0.85; driverFront(g, hw - 30, 0, look); g.globalAlpha = 1;
      ellipse(g, -hw + 30, -4, 9, 11, 0, 'rgba(20,28,36,0.5)');
      g.fillStyle = '#1b1f24'; g.fillRect(-hw, hs - 9, 2 * hw, 9);
      g.restore();
    }));
  }
  return out;
}

// ---------- remorque à bateau ----------
export const TRAILER = {LEN:4.6, WID:1.8, wr:0.28, ax:1.95};
let trailerCache = null;
/** Remorque à bateau (timon vers +x) : {body, wheels, shadow, parts}. */
export function trailerModel() {
  if (trailerCache) return trailerCache;
  const {LEN, WID, wr, ax} = TRAILER, b = builder(), parts = {wheels:0, rollers:0, lights:0}, G = '#6b7078', GD = '#4a4f56', zc = WID / 2;
  // châssis : deux longerons en V vers le timon, traverses, timon et tête d'attelage
  for (const s of [-1, 1]) tube(b, [0.05, 0.42, zc + s * 0.55], [3.0, 0.42, zc + s * 0.12], 0.1, G);
  for (const x of [0.15, ax, 2.6]) { const w = 0.55 - (x - 0.05) / 2.95 * 0.43; tube(b, [x, 0.42, zc - w], [x, 0.42, zc + w], 0.08, G); }
  tube(b, [2.9, 0.42, zc], [LEN - 0.1, 0.44, zc], 0.1, G);
  box(b, [LEN - 0.18, 0.4, zc - 0.07], [LEN, 0.5, zc + 0.07], '#2a2d31');
  // roue jockey et treuil sur son mât, sangle
  tube(b, [3.8, 0.44, zc + 0.08], [3.8, 0.12, zc + 0.12], 0.06, GD); box(b, [3.72, 0, zc + 0.06], [3.88, 0.16, zc + 0.18], '#1d1d1d');
  tube(b, [3.3, 0.44, zc], [3.22, 0.95, zc], 0.07, GD); box(b, [3.12, 0.88, zc - 0.1], [3.3, 1.02, zc + 0.1], '#3a3d42');
  // rouleaux et patins sous la coque
  for (const x of [0.4, 1.2, 2.1, 2.8]) { box(b, [x - 0.08, 0.47, zc - 0.12], [x + 0.08, 0.55, zc + 0.12], '#1d1d1d'); parts.rollers++; }
  for (const s of [-1, 1]) box(b, [0.3, 0.5, zc + s * 0.42 - 0.04], [1.9, 0.56, zc + s * 0.42 + 0.04], '#3a3d42');
  // essieu, garde-boue galvanisés
  tube(b, [ax, wr, zc - 0.75], [ax, wr, zc + 0.75], 0.07, GD);
  for (const z of [-0.04, WID - 0.2]) {
    for (let k = 0; k < 5; k++) { const t0 = Math.PI * (0.1 + 0.8 * k / 5), t1 = Math.PI * (0.1 + 0.8 * (k + 1) / 5), R = wr + 0.07, P = (t, zz) => [ax + R * Math.cos(t), wr + R * Math.sin(t), zz];
      b.f([P(t0, z), P(t1, z), P(t1, z + 0.24), P(t0, z + 0.24)], '#a8aeb4', b.v([ax, wr, z + 0.12])); }
  }
  // rampe de feux à l'arrière (deux feux rouges) et plaque
  box(b, [-0.06, 0.6, zc - 0.85], [0.02, 0.66, zc + 0.85], GD);
  for (const z of [zc - 0.85, zc + 0.6]) { const k = b.faces.length; box(b, [-0.1, 0.56, z], [-0.02, 0.72, z + 0.25], RED); for (let i = k; i < b.faces.length; i++) b.faces[i].e = true; parts.lights++; }
  box(b, [-0.1, 0.58, zc - 0.25], [-0.08, 0.7, zc + 0.25], PLATE);
  const wheels = [];
  for (const [zo, zi] of [[0, 0.18], [WID, WID - 0.18]]) { wheels.push(carWheel(ax, wr, zo, zi, {rimR:wr * 0.6, hubR:wr * 0.2, spokes:4, rim:'#b8bcc2', hole:'#3a3d42'})); parts.wheels++; }
  trailerCache = {body:b.mesh(), wheels, shadow:groundShadow(0, LEN, 0.05, WID - 0.05), parts};
  return trailerCache;
}

// ---------- repère « avant vers +z » (east.js) ----------
/** Maillages d'une maquette K de gabarit (LEN, WID) dans un repère avant vers +z, centré en x = z = 0 (east-art.js) :
 *  roues tournées de roll. Rotation propre : x local → z, z local → −x. */
export function zForward(K, LEN, WID, roll = 0, lite = false) {
  const p = {x:0, y:0, z:0, yaw:0, roll}, ms = posedMeshes(K, p, [LEN / 2, 0, WID / 2], false, lite);
  return ms.map((m) => ({faces:m.faces, verts:m.verts.map(([x, y, z]) => [-z, y, x])}));
}
