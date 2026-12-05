// Hélicoptère de la gendarmerie (n° 204, incidents.js) en 3D : le NH90 de l'aéronavale (navy-art.js) ramené à 12 m et
// repeint en bleu gendarmerie (plus de camouflage ni de cocardes), vitres et porte coulissante gardées ; rotor principal et
// rotor anticouple qui tournent, disque flou des pales ; bande blanche et « GENDARMERIE » peints dans le plan du flanc,
// pilote derrière la vitre. Le moteur T (CAM.P3) est passé en paramètre (nh90Body l'utilise) : testable sous Node.
// Repère local (celui du NH90 réduit) : avant vers +x, y vers le haut (roues en y ≈ 0), plan de symétrie z = 0.
// Pose (pose3d.js) : {x, y, z, yaw, pitch, bank}.
import { nh90Body, nh90Rotor, NH, NH_HUB, NH_RADIUS, COCARDE } from './navy-art.js';
import { decal, driverSide, SANS } from './vehicle-kit.js';
import { placeMesh, placePoint, sideFacing, readableU } from './pose3d.js';

export const HELI_K = 0.75;
export const HELI = {LEN:17.4 * HELI_K, hub:NH_HUB.map((v) => v * HELI_K), radius:NH_RADIUS * HELI_K};
const BLUE = '#1f3a6e';
const PIVOT = [0, 0, 0];
const scale = (m) => ({faces:m.faces, verts:m.verts.map((v) => v.map((c) => c * HELI_K))});
// camouflage → bleu uni, cocardes → bleu ; le reste (vitres, noir, métal) gardé
const RECOLOR = {[NH.g1]:BLUE, [NH.g2]:BLUE, [NH.br]:BLUE, [COCARDE[0]]:BLUE, [COCARDE[1]]:BLUE, [COCARDE[2]]:BLUE};
const recolor = (m) => ({verts:m.verts, faces:m.faces.map((f) => (RECOLOR[f.c] ? {...f, c:RECOLOR[f.c]} : f))});
let body = null;
/** Cellule repeinte et réduite (mise en cache). */
export function heliBody(T) { return body || (body = scale(recolor(nh90Body(T)))); }
/** Pales du rotor principal et du rotor anticouple à l'angle a (rad). */
export const heliRotor = (T, a) => scale(nh90Rotor(T, a));
/** Pose en vol. */
export const heliPose3d = (pos, yaw = 0, pitch = 0, bank = 0) => ({x:pos[0], y:pos[1], z:pos[2], yaw, pitch, bank});
/** Maillages à la pose p, rotors à l'instant t (s). */
export function heliMeshes(T, p, t = 0) {
  return [placeMesh(heliBody(T), p, PIVOT), placeMesh(heliRotor(T, t * 26), p, PIVOT)];
}
export const heliWorld = (p, pt) => placePoint(p, PIVOT, pt);
/** Moyeu du rotor et treuil (porte coulissante) dans le monde. */
export const heliHub = (p) => heliWorld(p, HELI.hub);
export const heliWinch = (p) => heliWorld(p, [2.3 * HELI_K, 0.9 * HELI_K, -1.3 * HELI_K]);
const LOOK = {shirt:'#1f2a44', skin:'#e0ac85', cap:'#e8e8e8'};
/** Bande blanche, « GENDARMERIE » sur le flanc tourné vers la caméra, pilote derrière la vitre du poste. */
export function heliDecals(p, project, camF, camPos) {
  const W = sideFacing(p, camPos) === 'W', zs = W ? 1 : -1, world = (pt) => heliWorld(p, pt), out = [];
  const band = decal(world, [2.0, 1.32, zs * 1.0], [1, 0, 0], [0, -1, 0], [[-300, -5], [300, -5], [-300, 5], [300, 5]], project, camF, (g) => {
    g.fillStyle = '#f2f2f2'; g.fillRect(-300, -5, 600, 10);                                                  // bande blanche
  });
  out.push(band);
  const O = [-0.35, 1.08, zs * 0.99], U = readableU(world, O, [1, 0, 0], project);
  const d = decal(world, O, U, [0, -1, 0], [[-100, -16], [100, -16], [-100, 16], [100, 16]], project, camF, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = `900 24px ${SANS}`; g.fillText('GENDARMERIE', 0, 0, 190);
  });
  d.text = 'GENDARMERIE'; out.push(d);
  out.push(decal(world, [5.4, 1.0, zs * 0.78], [1, 0, 0], [0, -1, 0], [[-50, -60], [50, -60], [-50, 10], [50, 10]], project, camF, (g) => {
    g.save(); g.globalAlpha = 0.85; driverSide(g, -6, -18, LOOK); g.restore();
  }));
  return out;
}
/** Disque flou du rotor principal (calque, projection du moteur) : ellipse translucide autour du moyeu. */
export function rotorDisc(g, project, hub, r, alpha = 0.18) {
  const c = project(hub); if (!c) return;
  const pts = []; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, q = project([hub[0] + Math.cos(a) * r, hub[1], hub[2] + Math.sin(a) * r]); if (q) pts.push(q); }
  if (pts.length < 12) return;
  g.save(); g.fillStyle = `rgba(30,32,36,${alpha})`; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.restore();
}
