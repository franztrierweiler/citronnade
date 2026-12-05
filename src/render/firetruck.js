// Camion de pompiers du feu de poubelle (n° 205, incidents.js) en 3D : fourgon-pompe rouge à cabine avancée vitrée, bande
// blanche, coffres à rideaux, échelle sur le toit, rampe de gyrophares bleus (qui clignotent pendant la sirène), calandre,
// phares, roues à jantes (qui tournent), ombre ; rideaux, « POMPIERS », « 18 » et chauffeur peints dans le plan des faces.
// Pur (sans les globaux des moteurs). Repère local : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID.
import { builder, box, GLASS } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, place, sideTowards, frontTowards, prismZ, inner, tube, carWheel, groundShadow, decal,
  driverSide, driverFront, SANS } from './vehicle-kit.js';

export const FIRETRUCK = {LEN:7.0, WID:2.4, H:2.9, wr:0.48, rx:1.7, fx:5.95};
const {LEN, WID, H, wr, rx, fx} = FIRETRUCK, PIVOT = [LEN / 2, 0, WID / 2];
const RED = '#d32f2f', RED_D = '#a82424', WHITE = '#f2f2f2', SHUT = '#c8ccd0', DARK = '#1c1f23', METAL = '#c4c9ce', LAMP = '#fff6d2';
const XC = 5.25, SILL = 0.6, CAB_H = 2.75, BELT = 1.55;
// caisse : coffres à rideaux (x de début, x de fin) entre les roues et derrière
const LOCKERS = [[0.12, 1.05], [2.3, 3.35], [3.45, 4.5], [4.6, 5.15]];
let cache = null;
/** Maquette : {body, wheels:[{tyre, rim, cx, cy}], shadow, parts}. */
export function fireModel() {
  if (cache) return cache;
  const b = builder(), parts = {lockers:0, rungs:0, beacons:2, headlights:0, wheels:0, mirrors:0}; // gyrophares : BAR
  // caisse : volume, puis carreaux des flancs (bas rouge, bande blanche, coffres gris entre montants rouges, haut rouge)
  prismZ(b, [[0, SILL], [XC, SILL], [XC, H], [0, H]], 0.02, WID - 0.02, (k) => (k === 0 ? null : k === 2 ? RED_D : RED));
  const ra = wr + 0.08, archY = (x) => (Math.abs(x - rx) < ra ? wr + Math.sqrt(ra * ra - (x - rx) ** 2) : 0);
  for (const [zz, dz] of [[0.02, 0.01], [WID - 0.02, -0.01]]) {
    // carreau (x0..x1, y0..y1) échancré par le passage de roue arrière
    const ci = inner(b, zz, dz), q = (x0, x1, y0, y1, c) => {
      const bottom = Array.from({length:9}, (_, k) => { const x = x1 - (x1 - x0) * k / 8; return [x, Math.min(y1, Math.max(y0, archY(x)))]; });
      if (bottom.every(([, y]) => y >= y1 - 1e-9)) return;
      b.f([[x0, y1], [x1, y1], ...bottom].map(([x, y]) => [x, y, zz]), c, ci); };
    q(0, XC, SILL, 0.72, RED);
    q(0, XC, 0.72, 0.84, WHITE);
    let x = 0;
    for (const [a, c] of LOCKERS) { if (a > x) q(x, a, 0.84, 2.55, RED); q(a, c, 0.84, 2.55, SHUT); parts.lockers++; x = c; }
    q(x, XC, 0.84, 2.55, RED);
    q(0, XC, 2.55, H, RED);
    // fond sombre du passage de roue arrière
    b.f([[rx - ra, 0.1, zz + dz * 20], [rx + ra, 0.1, zz + dz * 20], [rx + ra, 1.0, zz + dz * 20], [rx - ra, 1.0, zz + dz * 20]], '#15171a');
  }
  // arrière : rideau du coffre arrière, feux
  b.f([[-0.004, 0.84, 0.25], [-0.004, 0.84, WID - 0.25], [-0.004, 2.55, WID - 0.25], [-0.004, 2.55, 0.25]], SHUT, b.v([1, 1.5, WID / 2]));
  for (const z of [0.06, WID - 0.2]) { const f = {i:[[-0.01, 0.75, z], [-0.01, 0.75, z + 0.14], [-0.01, 1.0, z + 0.14], [-0.01, 1.0, z]].map(b.v), c:'#c0281e', ci:b.v([1, 0.9, z + 0.07]), e:true}; b.faces.push(f); }
  // cabine avancée : volume (pare-brise incliné), carreaux des flancs (bas rouge, bande, vitres de l'équipage et de la portière)
  const cab = [[XC, SILL], [LEN, SILL], [LEN, 1.4], [LEN - 0.08, BELT + 0.05], [LEN - 0.22, CAB_H], [XC, CAB_H]];
  const glass3 = [[0, 0.12, RED], [0.12, WID - 0.12, GLASS], [WID - 0.12, WID, RED]];
  prismZ(b, cab, 0, WID, (k) => (k === 0 ? null : k === 3 ? glass3 : k === 4 ? RED_D : RED));
  for (const [zz, dz] of [[0, 0.01], [WID, -0.01]]) {
    const ci = inner(b, zz, dz), q = (pts, c) => b.f(pts.map(([x, y]) => [x, y, zz]), c, ci);
    const wy = (y) => LEN - 0.08 - (y - BELT - 0.05) * (0.14 / (CAB_H - BELT - 0.05));      // bord avant de la cabine
    q([[XC, SILL], [LEN, SILL], [LEN, 0.72], [XC, 0.72]], RED);
    q([[XC, 0.72], [LEN, 0.72], [LEN, 0.84], [XC, 0.84]], WHITE);
    q([[XC, 0.84], [LEN, 0.84], [LEN, 1.4], [LEN - 0.08, BELT + 0.05], [LEN - 0.08, BELT], [XC, BELT]], RED);
    const y1 = CAB_H - 0.15, xs = [XC, XC + 0.08, 5.95, 6.05, wy(y1) - 0.12, wy(y1)];
    q([[xs[0], BELT], [xs[1], BELT], [xs[1], y1], [xs[0], y1]], RED);
    q([[xs[1], BELT], [xs[2], BELT], [xs[2], y1], [xs[1], y1]], GLASS);
    q([[xs[2], BELT], [xs[3], BELT], [xs[3], y1], [xs[2], y1]], RED);
    q([[xs[3], BELT], [wy(BELT) - 0.12, BELT], [wy(y1) - 0.12, y1], [xs[3], y1]], GLASS);
    q([[wy(BELT) - 0.12, BELT], [LEN - 0.08, BELT], [LEN - 0.08, BELT + 0.05], [wy(y1), y1], [wy(y1) - 0.12, y1]], RED);
    q([[XC, y1], [wy(y1), y1], [LEN - 0.22, CAB_H], [XC, CAB_H]], RED);
    // fond du passage de roue avant
    b.f([[fx - ra, 0.1, zz + dz * 20], [fx + ra, 0.1, zz + dz * 20], [fx + ra, 1.0, zz + dz * 20], [fx - ra, 1.0, zz + dz * 20]], '#15171a');
  }
  // ailes noires au-dessus des roues, marchepieds de la cabine
  for (const ax of [rx, fx]) for (const z of [-0.02, WID - 0.06]) {
    const P = (t, r) => [ax + r * Math.cos(t), wr + r * Math.sin(t)];
    for (let k = 0; k < 6; k++) { const t0 = Math.PI * (0.08 + 0.84 * k / 6), t1 = Math.PI * (0.08 + 0.84 * (k + 1) / 6), [a0, a1] = [P(t0, ra + 0.04), P(t1, ra + 0.04)];
      b.f([[a0[0], a0[1], z], [a1[0], a1[1], z], [a1[0], a1[1], z + 0.08], [a0[0], a0[1], z + 0.08]], '#26292d', b.v([ax, wr, WID / 2])); }
  }
  for (const z of [-0.12, WID - 0.02]) box(b, [XC + 0.2, 0.42, z], [XC + 1.1, 0.48, z + 0.14], METAL);
  // face avant : calandre, phares, clignotants, pare-chocs, plaque
  const fr = (y0, y1, z0, z1, c, e) => { const f = {i:[[LEN + 0.004, y0, z0], [LEN + 0.004, y0, z1], [LEN + 0.004, y1, z1], [LEN + 0.004, y1, z0]].map(b.v), c, ci:b.v([LEN - 0.5, 1, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  fr(0.75, 1.25, 0.6, WID - 0.6, DARK);
  for (let y = 0.8; y < 1.22; y += 0.08) fr(y, y + 0.035, 0.62, WID - 0.62, '#4a5058');
  for (const z of [0.12, WID - 0.48]) { fr(0.85, 1.1, z, z + 0.36, LAMP, true); parts.headlights++; fr(0.72, 0.8, z, z + 0.2, '#f39a2a'); }
  box(b, [LEN - 0.02, 0.38, -0.04], [LEN + 0.14, 0.64, WID + 0.04], '#2a2d31');
  box(b, [LEN + 0.14, 0.45, WID / 2 - 0.26], [LEN + 0.15, 0.56, WID / 2 + 0.26], '#eeeee8', {back:true, bottom:true});
  // rétroviseurs à bras
  for (const [z0, s] of [[0, -1], [WID, 1]]) { tube(b, [LEN - 0.15, 2.2, z0], [LEN - 0.05, 2.2, z0 + s * 0.3], 0.03, DARK); box(b, [LEN - 0.1, 1.85, z0 + s * 0.26 - 0.06], [LEN - 0.02, 2.3, z0 + s * 0.26 + 0.06], DARK); parts.mirrors++; }
  // toit : échelle sur ses supports, dévidoir, rampe de gyrophares sur la cabine (dessinée à part : clignote)
  for (const z of [0.55, WID - 0.55]) tube(b, [0.1, H + 0.22, z], [6.3, H + 0.22, z], 0.06, METAL);
  for (let x = 0.3; x < 6.2; x += 0.36) { tube(b, [x, H + 0.22, 0.55], [x, H + 0.22, WID - 0.55], 0.035, METAL); parts.rungs++; }
  for (const x of [0.6, 3.0, 5.0]) for (const z of [0.55, WID - 0.55]) tube(b, [x, H, z], [x, H + 0.2, z], 0.05, '#7a7f86');
  box(b, [1.2, H, 0.7], [2.2, H + 0.12, WID - 0.7], '#3a3f45');
  const wheels = [];
  for (const wx of [rx, fx]) for (const [zo, zi] of [[-0.04, 0.3], [WID + 0.04, WID - 0.3]]) { wheels.push(carWheel(wx, wr, zo, zi, {rimR:0.3, hubR:0.1, spokes:5, rim:'#d2d6da'})); parts.wheels++; }
  cache = {body:b.mesh(), wheels, shadow:groundShadow(-0.2, LEN + 0.25, -0.2, WID + 0.2), parts};
  return cache;
}
// rampe de gyrophares : deux feux bleus qui alternent (on : sirène et clignotement)
const BAR = [0, 1, 2].map((ph) => {
  const b = builder(), y = CAB_H, x0 = XC + 0.5, x1 = XC + 0.85, blue = (k) => (ph === 0 ? '#1f4a8a' : (k === 0) === (ph === 1) ? '#4aa0ff' : '#1f4a8a');
  box(b, [x0, y, 0.25], [x1, y + 0.06, WID - 0.25], '#2a2d31');
  [[0.3, 0.9], [WID - 0.9, WID - 0.3]].forEach(([za, zb], k) => box(b, [x0 + 0.02, y + 0.06, za], [x1 - 0.02, y + 0.2, zb], blue(k)));
  if (ph) for (const f of b.faces) if (f.c === '#4aa0ff') f.e = true;
  return b.mesh();
});
export const firePose = (x, dir, z) => vehiclePose(x, dir, z, wr);
/** Maillages à la pose p : flash (0 éteint, 1 ou 2 : feu allumé de gauche ou de droite), ombre si soleil, lite au loin. */
export function fireMeshes(p, flash, sunny, lite = false) {
  return [...posedMeshes(fireModel(), p, PIVOT, sunny, lite), place(BAR[flash | 0], p, PIVOT)];
}
export const fireWorld = (p, pt) => placePt(p, PIVOT, pt);
/** Emprise au sol (rétroviseurs compris). */
export function fireBox(p) {
  const xs = [0, LEN + 0.15].map((x) => fireWorld(p, [x, 0, 0])[0]), zs = [-0.3, WID + 0.3].map((z) => fireWorld(p, [0, 0, z])[2]);
  return {x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)};
}
const LOOK = {shirt:'#1f2a44', skin:'#e0ac85', cap:'#e8e8e8'};
/** Peintures tournées vers la caméra : rideaux à lames, « POMPIERS » et « 18 » sur le flanc ; chauffeur derrière la vitre et le pare-brise. */
export function fireDecals(p, project, camF, camPos, driver = true) {
  const side = sideTowards(p, camPos), W = side === 'W', zz = W ? WID - 0.02 + 0.012 : 0.02 - 0.012, sgn = W ? -1 : 1, world = (pt) => fireWorld(p, pt), out = [];
  const ux = (x) => (x - 2.6) * 100 * sgn;
  const flank = decal(world, [2.6, 2.55, zz], [sgn, 0, 0], [0, -1, 0], [[-260, -30], [260, -30], [-260, 180], [260, 180]], project, camF, (g) => {
    g.strokeStyle = 'rgba(90,96,104,0.7)'; g.lineWidth = 1.2;
    for (const [a, c] of LOCKERS) { for (let y = 8; y < 170; y += 9) { g.beginPath(); g.moveTo(ux(a), y); g.lineTo(ux(c), y); g.stroke(); }
      g.fillStyle = '#5a5f66'; g.fillRect(Math.min(ux(a), ux(c)) + Math.abs(ux(c) - ux(a)) / 2 - 8, 160, 16, 4); }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = WHITE; g.font = `900 30px ${SANS}`; g.fillText('POMPIERS', ux(1.68), 26, 160);
    g.fillStyle = WHITE; g.font = `900 22px ${SANS}`; g.fillText('18', ux(0.6), 24, 60);
  });
  flank.text = 'POMPIERS'; out.push(flank);
  out.push(decal(world, [6.3, 2.0, W ? WID + 0.012 : -0.012], [1, 0, 0], [0, -1, 0], [[-30, -50], [40, -50], [-30, 50], [40, 50]], project, camF, (g) => {
    const X = (x) => (x - 6.3) * 100, Y = (y) => (2.0 - y) * 100;
    g.save(); g.beginPath(); g.rect(X(6.05), Y(CAB_H - 0.15), X(6.6) - X(6.05), Y(BELT) - Y(CAB_H - 0.15)); g.clip();
    const gr = g.createLinearGradient(0, Y(CAB_H), 0, Y(BELT)); gr.addColorStop(0, '#5f84a0'); gr.addColorStop(1, '#22384c'); g.fillStyle = gr; g.fillRect(X(6.0), Y(CAB_H), 70, 120);
    if (driver && W) driverSide(g, X(6.3), Y(BELT) - 22, LOOK);
    g.restore();
  }));
  if (frontTowards(p, camPos)) {
    const a = [LEN - 0.08, BELT + 0.05], c = [LEN - 0.22, CAB_H], L = Math.hypot(c[0] - a[0], c[1] - a[1]), dn = [(a[0] - c[0]) / L, (a[1] - c[1]) / L, 0], nrm = [-dn[1], dn[0], 0];
    const O = [(a[0] + c[0]) / 2 - nrm[0] * 0.012, (a[1] + c[1]) / 2 - nrm[1] * 0.012, WID / 2], hw = (WID / 2 - 0.12) * 100, hs = L * 50;
    out.push(decal(world, O, [0, 0, 1], dn, [[-hw, -hs], [hw, -hs], [-hw, hs], [hw, hs]], project, camF, (g) => {
      g.save(); g.beginPath(); g.rect(-hw, -hs, 2 * hw, 2 * hs); g.clip();
      const gr = g.createLinearGradient(0, -hs, 0, hs); gr.addColorStop(0, '#6d93b0'); gr.addColorStop(1, '#203446'); g.fillStyle = gr; g.fillRect(-hw, -hs, 2 * hw, 2 * hs);
      if (driver) { g.globalAlpha = 0.85; driverFront(g, hw - 45, 0, LOOK); driverFront(g, -hw + 45, 4, {...LOOK, cap:'#e8e8e8'}); g.globalAlpha = 1; }
      g.fillStyle = '#1b1f24'; g.fillRect(-hw, hs - 10, 2 * hw, 10);
      g.restore();
    }));
  }
  return out;
}
