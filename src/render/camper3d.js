// Camping-car à capucine (grands départs n° 223, events-beach.js) en 3D, sans marque : cabine de fourgon (capot court,
// pare-brise incliné, portières vitrées), cellule blanche à bandes de couleur, capucine au-dessus de la cabine avec sa
// baie, baies de la cellule à cadre sombre, porte d'entrée, lanterneaux, panneau solaire, coffre de store, échelle et
// porte-vélos à l'arrière (vélos en option), feux, roues (qui tournent). Nom fictif « Les Escapades » et vagues peints
// dans le plan du flanc, chauffeur derrière la vitre et le pare-brise (vehicle-kit.js). Pur (sans les globaux des moteurs).
// Repère local : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID, conducteur côté z = WID.
import { builder, box, GLASS } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, sideTowards, frontTowards, prismZ, inner, archBottom, tube, carWheel,
  groundShadow, decal, driverSide, driverFront, SANS } from './vehicle-kit.js';
import { bikesOnBack, flankGrid, cutsOf, SHADOW } from './car3d.js';

export const CAMPER = {LEN:6.9, WID:2.3, H:3.05, wr:0.36, rx:1.75, fx:5.95};
const {LEN, WID, H, wr, rx, fx} = CAMPER, PIVOT = [LEN / 2, 0, WID / 2];
const CELL = '#f4f2ec', CELL_D = '#e2ded4', BAND = 'BAND', DARK = '#1c1f23', TRIM = '#2a2d31', WELL = '#15171a', LAMP = '#fff6d2', RED = '#c0281e';
const XC = 5.3, SILL = 0.42, BELT = 1.35, CAB_H = 2.25;
const WINS = [[0.5, 1.4], [2.3, 3.1], [3.95, 4.7]]; // baies de la cellule (x de début, x de fin), entre 1,45 et 2,15 m
const DOOR = [3.25, 3.85];                           // porte d'entrée (côté z = 0)
const models = new Map();
/** Maquette (couleur des bandes, vélos à l'arrière ou non) : {body, wheels, shadow, parts}. */
export function camperModel(color, bikes = false) {
  const key = color + bikes;
  if (models.has(key)) return models.get(key);
  const b = builder(), parts = {windows:0, wheels:0, headlights:0, mirrors:0, bikes:0};
  // cellule : volume (arrière arrondi en haut), capucine en surplomb de la cabine
  const cell = [[0, SILL], [XC, SILL], [XC, CAB_H], [6.15, CAB_H], [6.35, 2.45], [6.25, 2.9], [5.9, H], [0.12, H], [0, H - 0.12]];
  prismZ(b, cell, 0.02, WID - 0.02, (k) => (k === 0 ? null : k === 1 ? null : k === 2 ? CELL_D : k === 4 ? [[0.02, 0.4, CELL], [0.4, WID - 0.4, GLASS], [WID - 0.4, WID - 0.02, CELL]] : CELL));
  const ra = wr + 0.08, inW = (x, y) => WINS.some(([a, e]) => x > a + 0.05 && x < e - 0.05) && y > 1.5 && y < 2.1;
  const frameW = (x, y) => WINS.some(([a, e]) => x > a && x < e) && y > 1.45 && y < 2.15;
  const xsCell = cutsOf([0, rx - ra - 0.02, rx + ra + 0.02, ...WINS.flatMap(([a, e]) => [a, a + 0.05, e - 0.05, e]), ...DOOR, DOOR[0] + 0.1, DOOR[1] - 0.1, XC, 5.5, 6.0, 6.35]);
  const ysCell = [0, 0.95, 1.1, 1.18, 1.24, 1.45, 1.5, 2.1, 2.15, 2.3, 2.4, 2.8, 9];
  for (const [zz, dz] of [[0.02, 0.01], [WID - 0.02, -0.01]]) {
    const ci = inner(b, zz, dz), door = dz > 0;
    // flanc de la cellule et de la capucine en grille : bandes de couleur, baies à cadre sombre, porte (côté z = 0), baie de capucine
    const prof = [[0, SILL], ...archBottom(rx, wr, ra, SILL).reverse(), [XC, SILL], [XC, CAB_H], [6.15, CAB_H], [6.35, 2.45], [6.25, 2.9], [5.9, H], [0.12, H], [0, H - 0.12]];
    parts.flankTiles = (parts.flankTiles || 0) + flankGrid(b, prof, xsCell, ysCell, (x, y) => {
      if (door && x > DOOR[0] && x < DOOR[1] && y < 2.3) return x > DOOR[0] + 0.1 && x < DOOR[1] - 0.1 && y > 1.5 && y < 2.1 ? GLASS : CELL_D;
      if (inW(x, y)) return GLASS;
      if (frameW(x, y)) return TRIM;
      if (x > 5.5 && x < 6.0 && y > 2.4 && y < 2.8) return GLASS;
      return (y > 0.95 && y < 1.1) || (y > 1.18 && y < 1.24) ? BAND : CELL;
    }, zz, ci, [rx - ra - 0.02, rx + ra + 0.02]);
    const out = zz + (dz > 0 ? -0.01 : 0.01);
    if (door) { box(b, [DOOR[1] - 0.16, 1.2, out - 0.03], [DOOR[1] - 0.1, 1.28, out], TRIM, {bottom:true});
      box(b, [DOOR[0], SILL - 0.1, -0.2], [DOOR[1], SILL - 0.06, 0.02], '#8a9096'); }                 // poignée, marchepied
    // fond du passage de roue arrière
    b.f([[rx - ra, 0.1, zz + dz * 20], [rx + ra, 0.1, zz + dz * 20], [rx + ra, 0.95, zz + dz * 20], [rx - ra, 0.95, zz + dz * 20]], WELL);
  }
  parts.windows = WINS.length * 2;
  // cabine de fourgon : capot court, pare-brise incliné, portières vitrées
  const cab = [[XC, SILL], [LEN, SILL], [LEN, 0.95], [LEN - 0.35, 1.25], [LEN - 0.7, CAB_H - 0.02], [XC, CAB_H - 0.02]];
  const g3 = [[0, 0.1, CELL], [0.1, WID - 0.1, GLASS], [WID - 0.1, WID, CELL]];
  prismZ(b, cab, 0, WID, (k) => (k === 0 ? null : k === 3 ? g3 : k === 5 ? null : CELL));
  for (const [zz, dz] of [[0, 0.01], [WID, -0.01]]) {
    const ci = inner(b, zz, dz), prof = [[XC, SILL], ...archBottom(fx, wr, ra, SILL).reverse(), [LEN, SILL], [LEN, 0.95], [LEN - 0.35, 1.25], [LEN - 0.7, CAB_H - 0.02], [XC, CAB_H - 0.02]];
    parts.flankTiles += flankGrid(b, prof, cutsOf([XC, XC + 0.15, fx - ra - 0.02, fx + ra + 0.02, 6.3, LEN]), [0, 0.95, 1.1, BELT + 0.05, CAB_H - 0.12, 9],
      (x, y) => (x > XC + 0.15 && x < 6.3 && y > BELT + 0.05 && y < CAB_H - 0.12 ? GLASS : y > 0.95 && y < 1.1 ? BAND : CELL), zz, ci, [fx - ra - 0.02, fx + ra + 0.02]);
    const out = zz + (dz > 0 ? -0.006 : 0.006);
    b.f([[fx - ra, 0.1, zz + dz * 20], [fx + ra, 0.1, zz + dz * 20], [fx + ra, 0.95, zz + dz * 20], [fx - ra, 0.95, zz + dz * 20]], WELL);
    box(b, [XC + 0.3, 1.18, out - 0.012 * Math.sign(dz)], [XC + 0.45, 1.22, out + 0.012 * Math.sign(dz)], TRIM, {bottom:true});
  }
  // face avant : calandre, phares, pare-chocs, plaque ; rétroviseurs à bras
  const fr = (y0, y1, z0, z1, c, e) => { const f = {i:[[LEN + 0.004, y0, z0], [LEN + 0.004, y0, z1], [LEN + 0.004, y1, z1], [LEN + 0.004, y1, z0]].map(b.v), c, ci:b.v([LEN - 0.5, 0.7, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  fr(0.58, 0.88, 0.55, WID - 0.55, DARK);
  for (let y = 0.62; y < 0.86; y += 0.06) fr(y, y + 0.02, 0.58, WID - 0.58, '#5a6068');
  for (const z of [0.12, WID - 0.47]) { fr(0.7, 0.86, z, z + 0.35, LAMP, true); parts.headlights++; }
  box(b, [LEN - 0.04, 0.3, -0.02], [LEN + 0.1, 0.56, WID + 0.02], TRIM);
  fr(0.38, 0.48, WID / 2 - 0.26, WID / 2 + 0.26, '#eeeee8');
  for (const [z0, s] of [[0, -1], [WID, 1]]) { tube(b, [LEN - 0.75, 1.75, z0], [LEN - 0.75, 1.75, z0 + s * 0.22], 0.03, DARK); box(b, [LEN - 0.8, 1.45, z0 + s * 0.22 - 0.04], [LEN - 0.72, 1.85, z0 + s * 0.22 + 0.04], DARK); parts.mirrors++; }
  // arrière : feux, plaque, pare-chocs, échelle
  const rr = (y0, y1, z0, z1, c, e) => { const f = {i:[[-0.004, y0, z1], [-0.004, y0, z0], [-0.004, y1, z0], [-0.004, y1, z1]].map(b.v), c, ci:b.v([0.5, 1, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  for (const z of [0.08, WID - 0.3]) rr(0.6, 1.0, z, z + 0.22, RED, true);
  rr(0.5, 0.6, WID / 2 - 0.26, WID / 2 + 0.26, '#eeeee8');
  rr(1.6, 2.2, 0.35, WID - 0.35, GLASS);
  box(b, [-0.08, 0.3, 0.02], [0.02, 0.48, WID - 0.02], TRIM);
  for (const z of [WID - 0.55, WID - 0.2]) tube(b, [-0.08, 0.6, z], [-0.08, H + 0.1, z], 0.035, '#9aa0a6');
  for (let y = 0.9; y < H; y += 0.3) tube(b, [-0.08, y, WID - 0.55], [-0.08, y, WID - 0.2], 0.025, '#9aa0a6');
  if (bikes) { box(b, [-0.5, 0.95, 0.2], [-0.42, 1.0, WID - 0.7], '#5a5f66'); bikesOnBack(b, ['#2e9d5a', '#f2c230'], -0.2, 0.75, WID / 2 - 0.2, 0.22); parts.bikes = 2; }
  // toit : lanterneaux, panneau solaire, climatiseur ; coffre de store le long du flanc z = 0
  for (const x of [1.0, 3.6]) box(b, [x, H, 0.8], [x + 0.5, H + 0.12, 1.3], '#dcd8ce');
  b.f([[1.8, H + 0.05, 1.3], [3.2, H + 0.05, 1.3], [3.2, H + 0.05, 2.0], [1.8, H + 0.05, 2.0]], '#1f2f52');
  box(b, [4.4, H, 0.6], [5.1, H + 0.22, 1.6], '#e8e6e0');
  box(b, [0.4, 2.62, -0.12], [5.2, 2.78, 0.02], '#d8d4ca');
  const wheels = [], WO = {rimR:wr * 0.62, hubR:wr * 0.18, spokes:6, rim:'#c9ced3', hole:'#3a3f45', hub:'#8a9096'};
  for (const wx of [rx, fx]) for (const [zo, zi] of [[0, 0.24], [WID, WID - 0.24]]) { wheels.push(carWheel(wx, wr, zo, zi, WO)); parts.wheels++; }
  const K = {body:{verts:b.verts, faces:b.faces.map((f) => (f.c === BAND ? {...f, c:color} : f))}, wheels, shadow:groundShadow(-0.2, LEN + 0.15, -0.15, WID + 0.15, SHADOW), parts};
  models.set(key, K);
  return K;
}
export const camperPose = (x, dir, z) => vehiclePose(x, dir, z, wr);
export const camperWorld = (p, pt) => placePt(p, PIVOT, pt);
export const camperMeshes = (color, p, sunny, lite = false, bikes = false) => posedMeshes(camperModel(color, bikes), p, PIVOT, sunny, lite);
export function camperBox(p) {
  const xs = [-0.6, LEN + 0.1].map((x) => camperWorld(p, [x, 0, 0])[0]), zs = [-0.25, WID + 0.25].map((z) => camperWorld(p, [0, 0, z])[2]);
  return {x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)};
}
const LOOK = {shirt:'#e8e0c8', skin:'#e0ac85', hair:'#8a8a8a'};
/** Peintures tournées vers la caméra : « Les Escapades » et vagues sur le flanc de la cellule ; chauffeur derrière la vitre et le pare-brise. */
export function camperDecals(color, p, project, camF, camPos) {
  const side = sideTowards(p, camPos), W = side === 'W', zz = W ? WID - 0.02 + 0.014 : 0.02 - 0.014, sgn = W ? -1 : 1, world = (pt) => camperWorld(p, pt), out = [];
  const flank = decal(world, [2.6, 2.6, zz], [sgn, 0, 0], [0, -1, 0], [[-240, 0], [240, 0], [-240, 180], [240, 180]], project, camF, (g) => {
    g.save();
    g.strokeStyle = color; g.lineWidth = 7; g.lineCap = 'round';
    for (const [y, a] of [[150, 1], [163, 0.6]]) { g.globalAlpha = a; g.beginPath(); g.moveTo(-225, y); for (let x = -225; x < 225; x += 25) g.quadraticCurveTo(x + 12, y - 12, x + 25, y); g.stroke(); }
    g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#2b3a55'; g.font = `italic 800 26px ${SANS}`; g.fillText('Les Escapades', (1.9 - 2.6) * 100 * sgn, 128, 220);
    g.restore();
  });
  flank.text = 'Les Escapades'; out.push(flank);
  const wy = (y) => LEN - 0.35 - (y - 1.25) * (0.35 / (CAB_H - 0.02 - 1.25)), zs = W ? WID + 0.012 : -0.012, x0 = XC + 0.15, x1 = wy(BELT + 0.05) - 0.1;
  out.push(decal(world, [(x0 + x1) / 2, CAB_H - 0.12, zs], [1, 0, 0], [0, -1, 0], [[-60, 0], [60, 0], [-60, 80], [60, 80]], project, camF, (g) => {
    const X = (x) => (x - (x0 + x1) / 2) * 100, Y = (y) => (CAB_H - 0.12 - y) * 100;
    g.save(); g.beginPath(); g.rect(X(x0), 0, X(x1) - X(x0), Y(BELT + 0.05)); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, Y(BELT)); gr.addColorStop(0, '#5f84a0'); gr.addColorStop(1, '#22384c'); g.fillStyle = gr; g.fillRect(X(x0), 0, X(x1) - X(x0), Y(BELT));
    if (W) driverSide(g, X((x0 + x1) / 2), Y(BELT) - 26, LOOK);
    g.restore();
  }));
  if (frontTowards(p, camPos)) {
    const a = [LEN - 0.35, 1.25], c = [LEN - 0.7, CAB_H - 0.02], L = Math.hypot(c[0] - a[0], c[1] - a[1]), dn = [(a[0] - c[0]) / L, (a[1] - c[1]) / L, 0], nrm = [-dn[1], dn[0], 0];
    const O = [(a[0] + c[0]) / 2 - nrm[0] * 0.012, (a[1] + c[1]) / 2 - nrm[1] * 0.012, WID / 2], hw = (WID / 2 - 0.1) * 100, hs = L * 50;
    out.push(decal(world, O, [0, 0, 1], dn, [[-hw, -hs], [hw, -hs], [-hw, hs], [hw, hs]], project, camF, (g) => {
      g.save(); g.beginPath(); g.rect(-hw, -hs, 2 * hw, 2 * hs); g.clip();
      const gr = g.createLinearGradient(0, -hs, 0, hs); gr.addColorStop(0, '#6d93b0'); gr.addColorStop(1, '#203446'); g.fillStyle = gr; g.fillRect(-hw, -hs, 2 * hw, 2 * hs);
      g.globalAlpha = 0.85; driverFront(g, hw - 45, 2, LOOK); driverFront(g, -hw + 45, 6, {shirt:'#d8312f', skin:'#f0c8a8', hair:'#c8a060'}); g.globalAlpha = 1;
      g.fillStyle = '#1b1f24'; g.fillRect(-hw, hs - 10, 2 * hw, 10);
      g.restore();
    }));
  }
  return out;
}
