// Autocar de la colonie de vacances (n° 231, events-beach.js) en 3D, sans marque : caisse de 12 m à la couleur de la
// compagnie, grand pare-brise incliné et girouette lumineuse, bandeau de baies teintées entre montants, porte avant
// vitrée, soutes à bagages, rétroviseurs en antennes, climatiseur sur le toit, feux, roues à jantes (qui tournent).
// Compagnie fictive « Cars du Bocage », « COLONIE DE VACANCES » peint sur le flanc, chauffeur derrière la vitre et le
// pare-brise, girouette « COLONIE » (vehicle-kit.js). Pur (sans les globaux des moteurs).
// Repère local : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID, conducteur côté z = WID.
import { builder, box, GLASS } from './mesh-kit.js';
import { flankGrid, cutsOf, SHADOW } from './car3d.js';
import { vehiclePose, placePt, posedMeshes, sideTowards, frontTowards, prismZ, inner, archBottom, tube, carWheel,
  groundShadow, decal, driverSide, driverFront, SANS } from './vehicle-kit.js';

export const COACH = {LEN:12, WID:2.55, H:3.45, wr:0.5, rx:2.6, fx:9.9};
const {LEN, WID, H, wr, rx, fx} = COACH, PIVOT = [LEN / 2, 0, WID / 2];
const BODY = 'BODY', WHITE = '#f2f2ee', DARK = '#1c1f23', TRIM = '#2a2d31', WELL = '#15171a', LAMP = '#fff6d2', RED = '#c0281e';
const HATCHES = [[3.3, 5.0], [5.2, 6.9], [7.1, 8.8]]; // soutes à bagages (x de début, x de fin)
const SILL = 0.45, WIN0 = 1.55, WIN1 = 2.85, PILLARS = [0.9, 2.3, 3.7, 5.1, 6.5, 7.9, 9.3, 10.4], DOOR = [10.55, 11.45];
const models = new Map();
/** Maquette (couleur de la compagnie) : {body, wheels, shadow, parts}. */
export function coachModel(color) {
  if (models.has(color)) return models.get(color);
  const b = builder(), parts = {windows:0, wheels:0, headlights:0, mirrors:0, hatches:0};
  // caisse : profil (arrière droit, toit arrondi aux arêtes, pare-brise incliné, nez court)
  const prof = [[0, SILL], [LEN, SILL], [LEN, 1.1], [LEN - 0.12, 1.25], [LEN - 0.32, H - 0.12], [LEN - 0.55, H], [0.25, H], [0, H - 0.18]];
  prismZ(b, prof, 0, WID, (k) => (k === 0 ? null : k === 3 ? [[0, 0.08, BODY], [0.08, WID - 0.08, GLASS], [WID - 0.08, WID, BODY]] : k === 7 || k === 1 || k === 2 ? BODY : WHITE));
  const ra = wr + 0.1, side = [[0, SILL], ...archBottom(rx, wr, ra, SILL).reverse(), ...archBottom(fx, wr, ra, SILL).reverse(), [LEN, SILL], [LEN, 1.1], [LEN - 0.12, 1.25], [LEN - 0.32, H - 0.12], [LEN - 0.55, H], [0.25, H], [0, H - 0.18]];
  const gaps = [[0.35, 0.84], ...PILLARS.slice(0, -1).map((x, k) => [x + 0.06, PILLARS[k + 1] - 0.06])];
  const xs = cutsOf([0, 0.25, rx - ra - 0.05, rx + ra + 0.05, fx - ra - 0.05, fx + ra + 0.05, ...gaps.flat(), ...DOOR, DOOR[0] + 0.1, DOOR[1] + 0.05, LEN - 0.62, LEN - 0.4, LEN]);
  const ys = [0, 0.5, 1.3, 1.42, WIN0, WIN0 + 0.06, WIN1 - 0.08, WIN1, 9];
  for (const [zz, dz] of [[0, 0.01], [WID, -0.01]]) {
    const ci = inner(b, zz, dz), door = dz > 0, glassY = (y) => y > WIN0 + 0.06 && y < WIN1 - 0.08;
    // flanc en grille : bas à la couleur (échancré aux roues), filet blanc, bandeau de baies teintées entre montants, haut blanc,
    // porte avant vitrée (côté z = 0) ; soutes peintes sur le flanc (coachDecals)
    parts.flankTiles = (parts.flankTiles || 0) + flankGrid(b, side, xs, ys, (x, y) => {
      if (door && x > DOOR[0] && x < DOOR[1] && y > 0.5 && y < WIN1 - 0.08) return GLASS;
      if (y < 1.3) return BODY;
      if (y < 1.42) return WHITE;
      if (y < WIN0) return BODY;
      if (y > WIN1) return WHITE;
      if (x < 0.25) return WHITE;
      if (glassY(y) && (gaps.some(([a, e]) => x > a && x < e) || (x > (door ? DOOR[1] + 0.05 : DOOR[0] + 0.1) && x < LEN - 0.4))) return GLASS;
      return TRIM;
    }, zz, ci, [rx - ra - 0.05, rx + ra + 0.05, fx - ra - 0.05, fx + ra + 0.05]);
    for (const ax of [rx, fx]) b.f([[ax - ra, 0.1, zz + dz * 25], [ax + ra, 0.1, zz + dz * 25], [ax + ra, 1.15, zz + dz * 25], [ax - ra, 1.15, zz + dz * 25]], WELL);
  }
  parts.windows = gaps.length * 2; parts.hatches = HATCHES.length * 2;
  // face avant : girouette, calandre, phares, pare-chocs, plaque ; rétroviseurs en antennes
  const fr = (y0, y1, z0, z1, c, e, x = LEN + 0.004) => { const f = {i:[[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]].map(b.v), c, ci:b.v([LEN - 1, 1, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  fr(0.55, 0.95, 0.5, WID - 0.5, DARK);
  for (let y = 0.6; y < 0.92; y += 0.07) fr(y, y + 0.025, 0.52, WID - 0.52, '#5a6068');
  for (const z of [0.12, WID - 0.5]) { fr(0.62, 0.82, z, z + 0.38, LAMP, true); parts.headlights++; }
  box(b, [LEN - 0.03, 0.3, -0.02], [LEN + 0.1, 0.52, WID + 0.02], TRIM);
  fr(0.36, 0.47, WID / 2 - 0.26, WID / 2 + 0.26, '#eeeee8', false, LEN + 0.104);
  for (const [z0, s] of [[0, -1], [WID, 1]]) {
    tube(b, [LEN - 0.4, 2.95, z0], [LEN + 0.25, 2.85, z0 + s * 0.2], 0.04, DARK); tube(b, [LEN + 0.25, 2.85, z0 + s * 0.2], [LEN + 0.32, 2.3, z0 + s * 0.22], 0.04, DARK);
    box(b, [LEN + 0.26, 1.95, z0 + s * 0.22 - 0.06], [LEN + 0.36, 2.4, z0 + s * 0.22 + 0.06], DARK); parts.mirrors++; }
  // arrière : lunette, feux, plaque, grille du moteur
  const rr = (y0, y1, z0, z1, c, e) => { const f = {i:[[-0.004, y0, z1], [-0.004, y0, z0], [-0.004, y1, z0], [-0.004, y1, z1]].map(b.v), c, ci:b.v([1, 1.5, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  rr(2.2, 3.0, 0.3, WID - 0.3, GLASS);
  for (const z of [0.08, WID - 0.3]) rr(0.7, 1.3, z, z + 0.22, RED, true);
  rr(0.5, 0.62, WID / 2 - 0.26, WID / 2 + 0.26, '#eeeee8');
  for (let y = 0.75; y < 1.25; y += 0.08) rr(y, y + 0.03, 0.55, WID - 0.55, '#3a3f45');
  box(b, [-0.08, 0.3, -0.02], [0.02, 0.48, WID + 0.02], TRIM);
  // toit : climatiseur, trappes
  box(b, [5.0, H, 0.55], [7.2, H + 0.25, WID - 0.55], '#dedcd6');
  for (const x of [2.0, 9.0]) box(b, [x, H, 0.9], [x + 0.7, H + 0.08, WID - 0.9], '#c8ccd0');
  const wheels = [], WO = {rimR:wr * 0.6, hubR:wr * 0.22, spokes:5, rim:'#c9ced3', hole:'#3a3f45', hub:'#8a9096'};
  for (const wx of [rx, fx]) for (const [zo, zi] of [[0, 0.3], [WID, WID - 0.3]]) { wheels.push(carWheel(wx, wr, zo, zi, WO)); parts.wheels++; }
  const K = {body:{verts:b.verts, faces:b.faces.map((f) => (f.c === BODY ? {...f, c:color} : f))}, wheels, shadow:groundShadow(-0.2, LEN + 0.2, -0.15, WID + 0.15, SHADOW), parts};
  models.set(color, K);
  return K;
}
export const coachPose = (x, dir, z) => vehiclePose(x, dir, z, wr);
export const coachWorld = (p, pt) => placePt(p, PIVOT, pt);
export const coachMeshes = (color, p, sunny, lite = false) => posedMeshes(coachModel(color), p, PIVOT, sunny, lite);
/** Emprise au sol (rétroviseurs compris). */
export function coachBox(p) {
  const xs = [-0.1, LEN + 0.4].map((x) => coachWorld(p, [x, 0, 0])[0]), zs = [-0.3, WID + 0.3].map((z) => coachWorld(p, [0, 0, z])[2]);
  return {x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)};
}
const LOOK = {shirt:'#f2f2f2', skin:'#d8a880', hair:'#3a2a1a'};
/** Peintures tournées vers la caméra : compagnie et « COLONIE DE VACANCES » sur le flanc, girouette, chauffeur. */
export function coachDecals(p, project, camF, camPos, driver = true) {
  const side = sideTowards(p, camPos), W = side === 'W', zz = W ? WID + 0.014 : -0.014, sgn = W ? -1 : 1, world = (pt) => coachWorld(p, pt), out = [];
  const ux = (x) => (x - 6) * 100 * sgn;
  const flank = decal(world, [6, 1.42, zz], [sgn, 0, 0], [0, -1, 0], [[-560, 0], [560, 0], [-560, 100], [560, 100]], project, camF, (g) => {
    g.strokeStyle = 'rgba(15,20,30,0.55)'; g.lineWidth = 2.5;
    for (const [a, e] of HATCHES) { g.strokeRect(Math.min(ux(a), ux(e)), 17, Math.abs(ux(e) - ux(a)), 80); g.fillStyle = 'rgba(15,20,30,0.6)'; g.fillRect(ux((a + e) / 2) - 12, 74, 24, 4); }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#ffffff'; g.font = `900 40px ${SANS}`; g.fillText('COLONIE DE VACANCES', ux(5.6), 58, 520);
    g.fillStyle = '#ffffff'; g.font = `italic 700 22px ${SANS}`; g.fillText('Cars du Bocage', ux(2.3), 40, 200);
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.moveTo(ux(1.4), 52); g.quadraticCurveTo(ux(2.3), 66, ux(3.2), 52); g.stroke();
  });
  flank.text = 'COLONIE DE VACANCES'; out.push(flank);
  if (driver && W) { // chauffeur derrière la dernière baie avant (côté z = WID)
    const x0 = PILLARS[PILLARS.length - 1] + 0.1, x1 = LEN - 0.4, cx = (x0 + x1) / 2, top = WIN1 - 0.08, bot = WIN0 + 0.06;
    out.push(decal(world, [cx, top, WID + 0.016], [1, 0, 0], [0, -1, 0], [[-90, 0], [90, 0], [-90, 130], [90, 130]], project, camF, (g) => {
      const X = (x) => (x - cx) * 100, Y = (y) => (top - y) * 100;
      g.save(); g.beginPath(); g.rect(X(x0), 0, X(x1) - X(x0), Y(bot)); g.clip();
      g.fillStyle = 'rgba(34,56,76,0.6)'; g.fillRect(X(x0), 0, X(x1) - X(x0), Y(bot));
      driverSide(g, X(cx), Y(bot) - 40, LOOK); g.restore();
    }));
  }
  if (frontTowards(p, camPos)) {
    const a = [LEN - 0.12, 1.25], c = [LEN - 0.32, H - 0.12], L = Math.hypot(c[0] - a[0], c[1] - a[1]), dn = [(a[0] - c[0]) / L, (a[1] - c[1]) / L, 0], nrm = [-dn[1], dn[0], 0];
    const O = [(a[0] + c[0]) / 2 - nrm[0] * 0.012, (a[1] + c[1]) / 2 - nrm[1] * 0.012, WID / 2], hw = (WID / 2 - 0.08) * 100, hs = L * 50;
    out.push(decal(world, O, [0, 0, 1], dn, [[-hw, -hs], [hw, -hs], [-hw, hs], [hw, hs]], project, camF, (g) => {
      g.save(); g.beginPath(); g.rect(-hw, -hs, 2 * hw, 2 * hs); g.clip();
      const gr = g.createLinearGradient(0, -hs, 0, hs); gr.addColorStop(0, '#6d93b0'); gr.addColorStop(1, '#203446'); g.fillStyle = gr; g.fillRect(-hw, -hs, 2 * hw, 2 * hs);
      g.fillStyle = '#111418'; g.fillRect(-hw, -hs, 2 * hw, 26);                                       // girouette
      g.fillStyle = '#ffb020'; g.font = `800 18px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('COLONIE', 0, -hs + 13, 2 * hw - 20);
      if (driver) { g.globalAlpha = 0.85; driverFront(g, hw - 50, hs - 50, LOOK); g.globalAlpha = 1; }
      g.fillStyle = '#1b1f24'; g.fillRect(-hw, hs - 12, 2 * hw, 12);
      g.restore();
    }));
  }
  return out;
}
