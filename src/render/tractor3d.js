// Tracteur agricole en 3D (voilier échoué n° 219, incidents.js ; réutilisable au bout est de la digue) : capot rouge à
// ouïes, calandre et phares, masses avant, cabine vitrée à quatre montants et toit blanc, ailes rouges sur les grandes roues
// arrière à crampons (qui tournent), petites roues avant, pot d'échappement, attelage ; conducteur peint derrière la vitre.
// Sans marque. Pur (sans les globaux des moteurs). Repère local : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID.
// Pose (pose3d.js) : {x, y, z, yaw, pitch, s} ; s : distance parcourue (les roues tournent de −s / rayon).
import { builder, box, GLASS } from './mesh-kit.js';
import { prismZ, tube, groundShadow, decal, driverSide, liteModel } from './vehicle-kit.js';
import { posedAll, placePoint, boxOf, sideFacing, headingOf } from './pose3d.js';

export const TRACTOR = {LEN:3.9, WID:1.96, rr:0.74, rx:0.95, fr:0.44, fx:3.05};
const {LEN, WID, rr, rx, fr, fx} = TRACTOR, PIVOT = [LEN / 2, 0, WID / 2];
const RED = '#c0392b', RED_D = '#992d22', DARK = '#2a2d31', BLACK = '#17181b', WHITE = '#efefe9', RIM = '#e2a72e', LAMP = '#fff6d2';
const C0 = 0.5, C1 = WID - 0.5, CX0 = 0.42, CX1 = 1.55, ROOF = 2.62;   // cabine : z de C0 à C1, x de CX0 à CX1

/** Roue agricole : pneu (fixe) et jante + crampons en chevrons (tournent autour de [wx, r]) ; zo : face extérieure. */
export function lugWheel(wx, r, zo, zi, o = {}) {
  const n = o.n ?? 14, lugs = o.lugs ?? 16, rimR = r * (o.rimK ?? 0.58), h = o.lug ?? r * 0.06, s = Math.sign(zo - zi);
  const t = builder(), c = t.v([wx, r, (zo + zi) / 2]), ring = (rad, a, z) => [wx + rad * Math.cos(a), r + rad * Math.sin(a), z], A = (k, m) => k / m * 2 * Math.PI;
  for (let k = 0; k < n; k++) {
    t.f([ring(r - h, A(k, n), zo), ring(r - h, A(k + 1, n), zo), ring(r - h, A(k + 1, n), zi), ring(r - h, A(k, n), zi)], BLACK, c);   // bande de roulement
    t.f([ring(r - h, A(k, n), zo), ring(r - h, A(k + 1, n), zo), ring(rimR, A(k + 1, n), zo), ring(rimR, A(k, n), zo)], '#222428', c); // flanc
  }
  const w = builder(), wc = w.v([wx, r, (zo + zi) / 2]), zm = (zo + zi) / 2, da = 2 * Math.PI / lugs * 0.42;
  for (let k = 0; k < lugs; k++) { // crampons : bloc en saillie sur une moitié de la bande, alternée (chevrons)
    const a = A(k, lugs), [za, zb] = k % 2 ? [zo, zm - s * 0.02] : [zm + s * 0.02, zi];
    w.f([ring(r, a, za), ring(r, a + da, za), ring(r, a + da, zb), ring(r, a, zb)], '#1d1e22', wc);
    w.f([ring(r - h, a, zo + s * 0.002), ring(r - h, a + da, zo + s * 0.002), ring(r, a + da, zo + s * 0.002), ring(r, a, zo + s * 0.002)], BLACK, wc);
  }
  const m = 10, P = (rad, k) => ring(rad, A(k, m), zo - s * 0.04);
  for (let k = 0; k < m; k++) w.f([P(rimR, k), P(rimR, k + 1), P(rimR * 0.35, k + 1), P(rimR * 0.35, k)], o.rim ?? RIM, wc);              // jante
  w.f(Array.from({length:m}, (_, k) => P(rimR * 0.35, k).map((v, j) => (j === 2 ? v + s * 0.03 : v))), '#8a8f96', wc);                    // moyeu
  for (let k = 0; k < 6; k++) { const a = A(k, 6), q = (rad) => ring(rad, a, zo - s * 0.035); const p0 = q(rimR * 0.5), p1 = q(rimR * 0.9);
    w.f([[p0[0] - 0.015, p0[1], p0[2]], [p1[0] - 0.015, p1[1], p1[2]], [p1[0] + 0.015, p1[1], p1[2]], [p0[0] + 0.015, p0[1], p0[2]]], '#b7861f'); } // voile embouti
  return {tyre:t.mesh(), rim:w.mesh(), cx:wx, cy:r, lite:() => lugWheel(wx, r, zo, zi, {...o, n:8, lugs:8})};
}

let cache = null;
/** Maquette : {body, wheels, shadow, parts}. */
export function tractorModel() {
  if (cache) return cache;
  const b = builder(), parts = {wheels:0, headlights:0, posts:0, glass:0, lugs:0};
  // châssis et bloc moteur
  box(b, [0.25, 0.42, 0.62], [3.55, 0.82, WID - 0.62], DARK);
  // capot : profil arrondi devant, ouïes noires sur les flancs (carreaux décalés)
  const hood = [[1.5, 0.8], [3.55, 0.8], [3.62, 1.12], [3.5, 1.38], [3.2, 1.46], [1.5, 1.5]];
  prismZ(b, hood, 0.58, WID - 0.58, (k) => (k === 0 ? null : k === 1 ? DARK : RED), RED);
  for (const zz of [0.58 - 0.006, WID - 0.58 + 0.006]) {
    const ci = b.v([2.4, 1.1, WID / 2]);
    for (let x = 2.15; x < 3.3; x += 0.16) b.f([[x, 1.02, zz], [x + 0.09, 1.02, zz], [x + 0.09, 1.3, zz], [x, 1.3, zz]], BLACK, ci);
    b.f([[1.5, 0.84, zz], [3.5, 0.84, zz], [3.5, 0.9, zz], [1.5, 0.9, zz]], WHITE, ci);                                            // filet blanc
  }
  // calandre (grille), phares allumés, clignotants
  const fr_ = (y0, y1, z0, z1, c, e) => { const f = {i:[[3.625, y0, z0], [3.625, y0, z1], [3.625, y1, z1], [3.625, y1, z0]].map(b.v), c, ci:b.v([3.0, 1.1, WID / 2])}; if (e) f.e = true; b.faces.push(f); };
  fr_(0.86, 1.1, 0.72, WID - 0.72, BLACK);
  for (let y = 0.88; y < 1.08; y += 0.05) fr_(y, y + 0.022, 0.74, WID - 0.74, '#555b62');
  for (const z of [0.62, WID - 0.62 - 0.16]) { fr_(1.16, 1.3, z + 0.02, z + 0.16, LAMP, true); parts.headlights++; }
  // masses avant (lest) à lamelles, porte-masse
  box(b, [3.55, 0.48, 0.66], [3.9, 0.84, WID - 0.66], '#3b3f45');
  for (let z = 0.72; z < WID - 0.72; z += 0.13) box(b, [3.9, 0.5, z], [3.92, 0.82, z + 0.09], '#4a4f56', {back:true});
  // pot d'échappement noir, prise d'air
  tube(b, [3.05, 1.45, 1.22], [3.05, 2.4, 1.22], 0.09, BLACK); tube(b, [3.05, 2.4, 1.22], [3.15, 2.5, 1.22], 0.09, BLACK);
  tube(b, [2.85, 1.45, 0.72], [2.85, 1.9, 0.72], 0.12, '#3b3f45');
  // cabine : plancher et bas de caisse rouges, quatre montants, vitres, toit blanc débordant
  box(b, [CX0, 0.82, C0], [CX1, 1.42, C1], RED);
  for (const [x, z] of [[CX0, C0], [CX1, C0], [CX0, C1], [CX1, C1]]) { tube(b, [x, 1.42, z], [x, ROOF, z], 0.07, BLACK); parts.posts++; }
  const gl = (pts) => { b.faces.push({i:pts.map(b.v), c:GLASS, ci:b.v([(CX0 + CX1) / 2, 2.0, WID / 2])}); parts.glass++; };
  gl([[CX1, 1.42, C0 + 0.04], [CX1, 1.42, C1 - 0.04], [CX1, ROOF - 0.04, C1 - 0.04], [CX1, ROOF - 0.04, C0 + 0.04]]);      // pare-brise
  gl([[CX0, 1.42, C1 - 0.04], [CX0, 1.42, C0 + 0.04], [CX0, ROOF - 0.04, C0 + 0.04], [CX0, ROOF - 0.04, C1 - 0.04]]);      // lunette
  for (const z of [C0, C1]) gl([[CX0 + 0.04, 1.42, z], [CX1 - 0.04, 1.42, z], [CX1 - 0.04, ROOF - 0.04, z], [CX0 + 0.04, ROOF - 0.04, z]]); // portières
  box(b, [CX0 - 0.12, ROOF, C0 - 0.1], [CX1 + 0.14, ROOF + 0.12, C1 + 0.1], WHITE);
  box(b, [CX1 + 0.1, ROOF - 0.08, C0 + 0.15], [CX1 + 0.16, ROOF, C0 + 0.35], '#f39a2a');                                     // gyrophare orange
  // ailes arrière : arc rouge au-dessus des grandes roues et rebord
  const ra = rr + 0.06;
  for (const [z0, z1] of [[-0.02, 0.5], [WID - 0.5, WID + 0.02]]) {
    const ci = b.v([rx, rr, WID / 2]);
    for (let k = 0; k < 8; k++) { const t0 = Math.PI * (0.05 + 0.75 * k / 8), t1 = Math.PI * (0.05 + 0.75 * (k + 1) / 8);
      const p0 = [rx + ra * Math.cos(t0), rr + ra * Math.sin(t0)], p1 = [rx + ra * Math.cos(t1), rr + ra * Math.sin(t1)];
      b.f([[p0[0], p0[1], z0], [p1[0], p1[1], z0], [p1[0], p1[1], z1], [p0[0], p0[1], z1]], RED, ci); }
  }
  for (const [z0, z1] of [[0.3, C0], [C1, WID - 0.3]]) box(b, [CX0 - 0.1, 1.3, z0], [CX1 + 0.1, 1.38, z1], RED_D);           // marchepieds-ailes
  // attelage arrière et relevage
  box(b, [0.0, 0.5, WID / 2 - 0.12], [0.3, 0.62, WID / 2 + 0.12], '#4a4f56');
  for (const z of [WID / 2 - 0.4, WID / 2 + 0.4]) tube(b, [0.3, 0.55, z], [-0.05, 0.4, z], 0.06, '#4a4f56');
  // feux arrière
  for (const z of [0.55, WID - 0.67]) box(b, [0.37, 1.25, z], [0.42, 1.36, z + 0.12], '#c0281e', {front:true});
  // roues : grandes arrière à crampons, petites avant
  const wheels = [];
  for (const [zo, zi] of [[0, 0.44], [WID, WID - 0.44]]) { wheels.push(lugWheel(rx, rr, zo, zi, {lugs:18})); parts.wheels++; parts.lugs += 18; }
  for (const [zo, zi] of [[0.22, 0.48], [WID - 0.22, WID - 0.48]]) { wheels.push(lugWheel(fx, fr, zo, zi, {lugs:12, rimK:0.55})); parts.wheels++; parts.lugs += 12; }
  // garde-boue avant
  for (const [z0, z1] of [[0.18, 0.52], [WID - 0.52, WID - 0.18]]) box(b, [fx - 0.35, fr * 2 + 0.06, z0], [fx + 0.35, fr * 2 + 0.1, z1], DARK);
  cache = {body:b.mesh(), wheels, shadow:groundShadow(-0.15, LEN + 0.1, -0.1, WID + 0.1), parts};
  return cache;
}
/** Pose : position (x, y, z), cap yaw (avant vers (cos yaw, −sin yaw)), distance parcourue s, tangage pitch. */
export const tractorPose = (x, y, z, yaw, s = 0, pitch = 0) => ({x, y, z, yaw, pitch, bank:0, s});
/** Pose le long d'un trajet de a vers b ([x, y, z]) : cap du trajet, recul possible (reverse : l'avant regarde a). */
export function tractorAlong(a, b, k, reverse = false) {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), c = Math.max(0, Math.min(1, k));
  const yaw = L > 1e-6 ? headingOf(reverse ? -dx : dx, reverse ? -dz : dz) : 0;
  return tractorPose(a[0] + dx * c, a[1] + (b[1] - a[1]) * c, a[2] + dz * c, yaw, (reverse ? -1 : 1) * L * c);
}
/** Maillages à la pose p (ombre si soleil, maquette allégée si lite). */
export function tractorMeshes(p, sunny, lite = false) { return posedAll(lite ? liteModel(tractorModel()) : tractorModel(), p, PIVOT, sunny); }
export const tractorWorld = (p, pt) => placePoint(p, PIVOT, pt);
/** Point d'attelage (monde). */
export const tractorHitch = (p) => tractorWorld(p, [-0.05, 0.55, WID / 2]);
/** Emprise au sol. */
export const tractorBox = (p) => boxOf(p, PIVOT, -0.1, LEN + 0.05, -0.05, WID + 0.05);
const LOOK = {shirt:'#3a5a3a', skin:'#d9a07a', cap:'#2b4a7a'};
/** Conducteur peint dans le plan de la vitre de portière tournée vers la caméra. */
export function tractorDecals(p, project, camF, camPos, driver = true) {
  if (!driver) return [];
  const W = sideFacing(p, camPos) === 'W', zz = W ? C1 - 0.03 : C0 + 0.03, world = (pt) => tractorWorld(p, pt);
  return [decal(world, [(CX0 + CX1) / 2, 1.42, zz], [1, 0, 0], [0, -1, 0], [[-50, -110], [50, -110], [-50, 0], [50, 0]], project, camF, (g) => {
    g.save(); g.beginPath(); g.rect(-52, -116, 104, 116); g.clip();
    driverSide(g, -8, -48, LOOK);
    g.restore();
  })];
}
