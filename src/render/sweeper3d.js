// Balayeuse de la ville (n° 180, catalog-beach.js) en 3D : petite balayeuse aspiratrice à cabine avancée vitrée, caisse
// à déchets orange et blanche, deux brosses latérales sous l'avant (qui tournent), suceur central, gyrophare orange qui
// clignote, roues à jantes (qui tournent), phares, ombre ; « PROPRETÉ », la ville et le chauffeur peints dans le plan
// des faces. Pur (sans les globaux des moteurs). Repère local : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID.
import { builder, box, GLASS } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, place, sideTowards, frontTowards, prismZ, sideTiles, inner, carWheel, groundShadow,
  decal, driverSide, driverFront, SANS } from './vehicle-kit.js';

export const SWEEPER = {LEN:4.6, WID:1.7, H:2.3, wr:0.4, rx:0.85, fx:3.65, brush:{x:4.25, r:0.42}};
const {LEN, WID, wr, rx, fx} = SWEEPER, PIVOT = [LEN / 2, 0, WID / 2];
const ORANGE = '#f08a1c', ORANGE_D = '#c86e12', WHITE = '#f2f2ee', DARK = '#1c1f23', LAMP = '#fff6d2', XC = 2.75, BELT = 1.25;
let cache = null;
/** Maquette : {body, wheels, shadow, brushes:[{mesh, cx, cz}], parts}. */
export function sweeperModel() {
  if (cache) return cache;
  const b = builder(), parts = {brushes:0, wheels:0, headlights:0, beacons:1};
  // caisse à déchets : arrondie à l'arrière, bas blanc, haut orange, bande sombre ; volet arrière
  const box_ = [[0, 0.45], [XC, 0.45], [XC, 2.1], [0.2, 2.1], [0.02, 1.9]];
  prismZ(b, box_, 0.04, WID - 0.04, (k) => (k === 0 ? null : k === 2 ? ORANGE_D : ORANGE));
  const cols = (c) => [[0, 0.9, c], [0.9, 1.9, c], [1.9, XC, c]];
  for (const [zz, dz] of [[0.04, 0.01], [WID - 0.04, -0.01]]) {
    const ci = inner(b, zz, dz);      // carreaux coplanaires : bas blanc, bande sombre, haut orange
    sideTiles(b, [[0, 0.45], [XC, 0.45], [XC, 1.05], [0, 1.05]], cols(WHITE), zz, ci);
    sideTiles(b, [[0, 1.05], [XC, 1.05], [XC, 1.13], [0, 1.13]], cols('#2a2d31'), zz, ci);
    sideTiles(b, [[0, 1.13], [XC, 1.13], [XC, 2.1], [0.2, 2.1], [0.02, 1.9]], cols(ORANGE), zz, ci);
    b.f([[rx - 0.52, 0.05, zz + dz * 6], [rx + 0.52, 0.05, zz + dz * 6], [rx + 0.52, 0.9, zz + dz * 6], [rx - 0.52, 0.9, zz + dz * 6]], '#15171a');
  }
  b.faces.push({i:[[-0.005, 0.55, 0.2], [-0.005, 0.55, WID - 0.2], [-0.005, 1.8, WID - 0.2], [-0.005, 1.8, 0.2]].map(b.v), c:'#d8d8d4', ci:b.v([1, 1.2, WID / 2])});
  for (const z of [0.08, WID - 0.22]) b.faces.push({i:[[-0.012, 0.6, z], [-0.012, 0.6, z + 0.14], [-0.012, 0.8, z + 0.14], [-0.012, 0.8, z]].map(b.v), c:'#c0281e', ci:b.v([1, 0.7, z + 0.07]), e:true});
  // cabine avancée : vitrée sur trois côtés (portières vitrées jusqu'en bas), toit blanc
  const cab = [[XC, 0.5], [LEN, 0.5], [LEN, 1.0], [LEN - 0.12, 1.12], [LEN - 0.3, 2.25], [XC, 2.3]];
  const g3 = [[0, 0.08, WHITE], [0.08, WID - 0.08, GLASS], [WID - 0.08, WID, WHITE]];
  prismZ(b, cab, 0, WID, (k) => (k === 0 ? null : k === 3 ? g3 : k === 4 ? WHITE : k === 5 ? ORANGE : WHITE));
  for (const [zz, dz] of [[0, 0.01], [WID, -0.01]]) {
    const ci = inner(b, zz, dz), q = (pts, c) => b.f(pts.map(([x, y]) => [x, y, zz]), c, ci), wy = (y) => LEN - 0.12 - (y - 1.12) * (0.18 / 1.13);
    q([[XC, 0.5], [LEN, 0.5], [LEN, 1.0], [LEN - 0.12, 1.12], [XC, 1.12]], WHITE);
    q([[XC, 1.12], [XC + 0.1, 1.12], [XC + 0.1, 2.15], [XC, 2.15]], WHITE);
    q([[XC + 0.1, 1.12], [wy(1.12) - 0.1, 1.12], [wy(2.15) - 0.1, 2.15], [XC + 0.1, 2.15]], GLASS);
    q([[wy(1.12) - 0.1, 1.12], [LEN - 0.12, 1.12], [wy(2.15), 2.15], [wy(2.15) - 0.1, 2.15]], WHITE);
    q([[XC, 2.15], [wy(2.15), 2.15], [LEN - 0.3, 2.25], [XC, 2.3]], WHITE);
    b.f([[fx - 0.45, 0.05, zz + dz * 6], [fx + 0.45, 0.05, zz + dz * 6], [fx + 0.45, 0.8, zz + dz * 6], [fx - 0.45, 0.8, zz + dz * 6]], '#15171a');
  }
  // face avant : calandre, phares, pare-chocs ; rétroviseurs
  const fr = (y0, y1, z0, z1, c, e) => { const f = {i:[[LEN + 0.004, y0, z0], [LEN + 0.004, y0, z1], [LEN + 0.004, y1, z1], [LEN + 0.004, y1, z0]].map(b.v), c, ci:b.v([LEN - 0.4, 0.8, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  fr(0.62, 0.92, 0.45, WID - 0.45, DARK);
  for (const z of [0.1, WID - 0.36]) { fr(0.7, 0.88, z, z + 0.26, LAMP, true); parts.headlights++; }
  box(b, [LEN - 0.02, 0.42, -0.02], [LEN + 0.1, 0.58, WID + 0.02], '#2a2d31');
  for (const [z0, s] of [[0, -1], [WID, 1]]) box(b, [LEN - 0.25, 1.55, z0 + s * 0.12 - 0.04], [LEN - 0.2, 1.85, z0 + s * 0.12 + 0.04], DARK);
  // suceur central entre les essieux, tuyau vers la caisse
  box(b, [2.2, 0.06, 0.3], [2.6, 0.3, WID - 0.3], '#3a3f45');
  box(b, [2.35, 0.3, WID / 2 - 0.1], [2.5, 0.6, WID / 2 + 0.1], '#5a5f66');
  const wheels = [];
  for (const [wx, r] of [[rx, wr], [fx, wr]]) for (const [zo, zi] of [[0.02, 0.26], [WID - 0.02, WID - 0.26]]) { wheels.push(carWheel(wx, r, zo, zi, {rimR:r * 0.6, spokes:5, rim:'#d2d6da'})); parts.wheels++; }
  // brosses latérales : disque à touffes de poils, centre (x, z), qui tourne autour de l'axe vertical
  const brushes = [];
  for (const cz of [-0.02, WID + 0.02]) {
    const m = builder(), R = SWEEPER.brush.r, n = 12, y = 0.06;
    m.f(Array.from({length:8}, (_, k) => [Math.cos(k * Math.PI / 4) * 0.16, y + 0.06, Math.sin(k * Math.PI / 4) * 0.16]), '#3a3f45');
    for (let k = 0; k < n; k++) {
      const a = k * 2 * Math.PI / n, a1 = a + 0.32, P = (r, t, h) => [Math.cos(t) * r, h, Math.sin(t) * r];
      m.f([P(0.12, a, y + 0.05), P(0.12, a1, y + 0.05), P(R, a1 + 0.12, 0.012), P(R, a + 0.12, 0.012)], k % 2 ? '#2a2a2a' : '#e2b12a');
    }
    brushes.push({mesh:m.mesh(), cx:SWEEPER.brush.x, cz}); parts.brushes++;
  }
  cache = {body:b.mesh(), wheels, shadow:groundShadow(-0.15, LEN + 0.3, -0.35, WID + 0.35), brushes, parts};
  return cache;
}
// gyrophare orange sur le toit de la cabine : éteint (0) ou allumé (1)
const BEACON = [0, 1].map((on) => {
  const b = builder(), x0 = XC + 0.6, x1 = XC + 0.95, z0 = WID / 2 - 0.18, z1 = WID / 2 + 0.18;
  box(b, [x0, 2.3, z0], [x1, 2.35, z1], '#2a2d31');
  box(b, [x0 + 0.04, 2.35, z0 + 0.04], [x1 - 0.04, 2.55, z1 - 0.04], on ? '#ffb02a' : '#c8761a');
  if (on) for (const f of b.faces) if (f.c === '#ffb02a') f.e = true;
  return b.mesh();
});
export const sweeperPose = (x, dir, z) => vehiclePose(x, dir, z, wr);
/** Brosse tournée d'un angle a autour de son axe vertical (repère local du véhicule). */
export function brushAt(br, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return {faces:br.mesh.faces, verts:br.mesh.verts.map(([x, y, z]) => [br.cx + x * c - z * s, y, br.cz + x * s + z * c])};
}
/** Maillages à la pose p : brosses tournées de spin (rad), gyrophare (on), ombre si soleil, lite au loin. */
export function sweeperMeshes(p, spin, on, sunny, lite = false) {
  const K = sweeperModel(), out = [...posedMeshes(K, p, PIVOT, sunny, lite), place(BEACON[on ? 1 : 0], p, PIVOT)];
  K.brushes.forEach((br, k) => out.push(place(brushAt(br, k ? -spin : spin), p, PIVOT)));
  return out;
}
export const sweeperWorld = (p, pt) => placePt(p, PIVOT, pt);
/** Emprise au sol (brosses comprises). */
export function sweeperBox(p) {
  const xs = [0, LEN + 0.5].map((x) => sweeperWorld(p, [x, 0, 0])[0]), zs = [-0.45, WID + 0.45].map((z) => sweeperWorld(p, [0, 0, z])[2]);
  return {x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)};
}
const LOOK = {shirt:'#f08a1c', skin:'#d8a880', cap:'#2a5ea0'};
/** Peintures tournées vers la caméra : « PROPRETÉ » et la ville sur la caisse, chauffeur derrière la portière et le pare-brise. */
export function sweeperDecals(p, project, camF, camPos, driver = true) {
  const W = sideTowards(p, camPos) === 'W', zz = W ? WID - 0.04 + 0.014 : 0.04 - 0.014, sgn = W ? -1 : 1, world = (pt) => sweeperWorld(p, pt), out = [];
  const flank = decal(world, [1.35, 1.6, zz], [sgn, 0, 0], [0, -1, 0], [[-130, -40], [130, -40], [-130, 60], [130, 60]], project, camF, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = WHITE; g.font = `900 30px ${SANS}`; g.fillText('PROPRETÉ', 0, -8, 240);
    g.font = `700 13px ${SANS}`; g.fillText('VILLE DE VILLERS-SUR-MER', 0, 18, 240);
    g.fillStyle = '#2a5ea0'; g.fillRect(-120, 40, 240, 7);
  });
  flank.text = 'PROPRETÉ'; out.push(flank);
  out.push(decal(world, [3.6, 1.6, W ? WID + 0.012 : -0.012], [1, 0, 0], [0, -1, 0], [[-80, -60], [80, -60], [-80, 60], [80, 60]], project, camF, (g) => {
    const X = (x) => (x - 3.6) * 100, Y = (y) => (1.6 - y) * 100;
    g.save(); g.beginPath(); g.rect(X(XC + 0.1), Y(2.15), X(4.2) - X(XC + 0.1), Y(1.12) - Y(2.15)); g.clip();
    const gr = g.createLinearGradient(0, Y(2.2), 0, Y(1.1)); gr.addColorStop(0, '#5f84a0'); gr.addColorStop(1, '#22384c'); g.fillStyle = gr; g.fillRect(X(XC), Y(2.3), 200, 140);
    if (driver) driverSide(g, X(3.45), Y(1.3) - 20, LOOK);
    g.restore();
  }));
  if (frontTowards(p, camPos)) {
    const a = [LEN - 0.12, 1.12], c = [LEN - 0.3, 2.25], L = Math.hypot(c[0] - a[0], c[1] - a[1]), dn = [(a[0] - c[0]) / L, (a[1] - c[1]) / L, 0], nrm = [-dn[1], dn[0], 0];
    const O = [(a[0] + c[0]) / 2 - nrm[0] * 0.012, (a[1] + c[1]) / 2 - nrm[1] * 0.012, WID / 2], hw = (WID / 2 - 0.08) * 100, hs = L * 50;
    out.push(decal(world, O, [0, 0, 1], dn, [[-hw, -hs], [hw, -hs], [-hw, hs], [hw, hs]], project, camF, (g) => {
      g.save(); g.beginPath(); g.rect(-hw, -hs, 2 * hw, 2 * hs); g.clip();
      const gr = g.createLinearGradient(0, -hs, 0, hs); gr.addColorStop(0, '#6d93b0'); gr.addColorStop(1, '#203446'); g.fillStyle = gr; g.fillRect(-hw, -hs, 2 * hw, 2 * hs);
      if (driver) { g.globalAlpha = 0.85; driverFront(g, hw - 40, 10, LOOK); g.globalAlpha = 1; }
      g.fillStyle = '#1b1f24'; g.fillRect(-hw, hs - 10, 2 * hw, 10);
      g.restore();
    }));
  }
  return out;
}
