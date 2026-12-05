// Petit avion monomoteur à aile haute (parachutistes n° 248, incidents.js ; avion publicitaire n° 19, catalog-clients-art.js)
// en 3D : fuselage profilé blanc, vitres de cabine, aile haute à saumons rouges et haubans, empennage, train fixe à carénages,
// capot, cône d'hélice et hélice bipale qui tourne ; immatriculation, bande et pilote peints dans le plan du flanc.
// Pur. Repère local : avant vers +x (de 0 à LEN), y vers le haut (roues en y = 0), plan de symétrie z = 0.
// Pose (pose3d.js) : {x, y, z, yaw, pitch, bank}.
import { builder, box, GLASS } from './mesh-kit.js';
import { tube, cylX, decal, driverSide, SANS } from './vehicle-kit.js';
import { placeMesh, placePoint, sideFacing, readableU, placeVert } from './pose3d.js';

export const PLANE = {LEN:8.3, SPAN:11.0, H:2.75, hub:[8.25, 1.55, 0]};
const {LEN, SPAN, hub} = PLANE, PIVOT = [LEN / 2, 1.4, 0];
const WHITE = '#f2f2f2', RED = '#d8312f', GREY = '#c8ccd0', DARK = '#2a2d31';
// fuselage : sections [x, demi-largeur, demi-hauteur, centre y]
const ST = [[0.0, 0.06, 0.12, 1.9], [1.2, 0.2, 0.22, 1.75], [3.0, 0.42, 0.42, 1.6], [4.4, 0.58, 0.62, 1.55], [5.6, 0.6, 0.66, 1.55], [6.6, 0.56, 0.56, 1.5],
  [7.6, 0.46, 0.42, 1.5], [8.1, 0.3, 0.3, 1.55]];
const N = 10;
/** Fuseau fermé à N pans, couleur par tronçon et pan. */
function loft(b, st, color) {
  const o = b.verts.length;
  for (const [x, hw, hh, yc] of st) for (let k = 0; k < N; k++) { const a = 2 * Math.PI * k / N; b.verts.push([x, yc + hh * Math.sin(a), hw * Math.cos(a)]); }
  for (let i = 0; i + 1 < st.length; i++) {
    const ci = b.v([(st[i][0] + st[i + 1][0]) / 2, (st[i][3] + st[i + 1][3]) / 2, 0]);
    for (let k = 0; k < N; k++) { const k2 = (k + 1) % N; b.faces.push({i:[o + i * N + k, o + i * N + k2, o + (i + 1) * N + k2, o + (i + 1) * N + k], c:color(i, k), ci}); }
  }
  // fonds
  const e = st.length - 1, c0 = b.v([st[0][0] + 0.05, st[0][3], 0]), c1 = b.v([st[e][0] - 0.05, st[e][3], 0]);
  b.faces.push({i:Array.from({length:N}, (_, k) => o + N - 1 - k), c:color(0, 0), ci:c1}, {i:Array.from({length:N}, (_, k) => o + e * N + k), c:GREY, ci:c0});
}
const cache = new Map();
/** Maquette (o.door : porte de largage ouverte) : {body, spin:[hélice], parts}. */
export function planeModel(o = {}) {
  const key = o.door ? 'door' : 'std';
  if (cache.has(key)) return cache.get(key);
  const b = builder(), parts = {glass:0, wheels:0, struts:0, blades:2};
  // vitres : pans 0 et 4 (haut des flancs) des tronçons de cabine 3 et 4 ; pare-brise : pans du dessus du tronçon 5 ;
  // porte de largage ouverte côté z < 0 (pans 4 et 5 du tronçon 3)
  loft(b, ST, (i, k) => {
    if (o.door && i === 3 && (k === 4 || k === 5)) return DARK;
    if ((i === 3 || i === 4) && (k === 0 || k === 4)) { parts.glass++; return GLASS; }
    if (i === 5 && k >= 1 && k <= 3) { parts.glass++; return GLASS; }
    return i === 6 ? GREY : WHITE;
  });
  // capot moteur et cône d'hélice
  cylX(b, 8.1, 8.22, 1.55, 0, 0.28, 8, GREY, GREY);
  const sp = b.verts.length; b.verts.push([8.5, 1.55, 0]); const ring = [];
  for (let k = 0; k < 8; k++) { const a = 2 * Math.PI * k / 8; ring.push(b.v([8.22, 1.55 + 0.16 * Math.sin(a), 0.16 * Math.cos(a)])); }
  const sci = b.v([8.3, 1.55, 0]);
  for (let k = 0; k < 8; k++) b.faces.push({i:[ring[k], ring[(k + 1) % 8], sp], c:RED, ci:sci});
  // aile haute : profil épais, saumons rouges ; haubans
  const wing = (z0, z1, c) => box(b, [4.45, 2.2, z0], [5.95, 2.34, z1], c);
  wing(-SPAN / 2 + 0.4, SPAN / 2 - 0.4, WHITE); wing(-SPAN / 2, -SPAN / 2 + 0.4, RED); wing(SPAN / 2 - 0.4, SPAN / 2, RED);
  box(b, [4.45, 2.19, -SPAN / 2 + 0.6], [4.6, 2.2, SPAN / 2 - 0.6], RED, {top:true});                      // filet du bord d'attaque
  for (const s of [-1, 1]) { tube(b, [5.2, 1.05, s * 0.5], [5.1, 2.2, s * 2.6], 0.06, GREY); parts.struts++; }
  // empennage : plan horizontal, dérive à bord rouge
  box(b, [0.05, 1.82, -1.75], [1.2, 1.88, 1.75], WHITE);
  const fin = [[0.0, 1.9], [1.3, 1.9], [0.6, 2.75], [0.05, 2.75]], fo = b.verts.length;
  for (const z of [-0.04, 0.04]) for (const [x, y] of fin) b.verts.push([x, y, z]);
  const fci = b.v([0.5, 2.2, 0]);
  b.faces.push({i:[fo, fo + 1, fo + 2, fo + 3], c:WHITE, ci:fci}, {i:[fo + 7, fo + 6, fo + 5, fo + 4], c:WHITE, ci:fci});
  for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; b.faces.push({i:[fo + k, fo + k2, fo + 4 + k2, fo + 4 + k], c:k === 1 ? RED : WHITE, ci:fci}); }
  box(b, [0.05, 2.55, -0.05], [0.62, 2.75, 0.05], RED);
  // train fixe : jambes, carénages de roues, roulette avant
  for (const s of [-1, 1]) {
    tube(b, [5.0, 1.05, s * 0.4], [4.9, 0.32, s * 1.25], 0.07, GREY);
    cylX(b, 4.6, 5.2, 0.3, s * 1.25, 0.3, 8, DARK, DARK); box(b, [4.55, 0.32, s * 1.25 - 0.12], [5.3, 0.62, s * 1.25 + 0.12], RED); parts.wheels++;
  }
  tube(b, [7.6, 1.1, 0], [7.65, 0.25, 0], 0.07, GREY); cylX(b, 7.45, 7.85, 0.22, 0, 0.22, 8, DARK, DARK); parts.wheels++;
  // hélice bipale (tourne autour de l'axe x)
  const p = builder();
  for (const s of [-1, 1]) p.f([[8.36, 1.55, 0], [8.38, 1.55 + s * 0.95, -0.06], [8.38, 1.55 + s * 1.0, 0.04], [8.36, 1.55, 0.05]], '#26282c');
  const K = {body:b.mesh(), spin:[{mesh:p.mesh(), c:hub, axis:'x', rate:38}], parts};
  cache.set(key, K);
  return K;
}
/** Pose en vol : position, cap yaw, tangage pitch, inclinaison bank. */
export const planePose = (x, y, z, yaw = 0, pitch = 0, bank = 0) => ({x, y, z, yaw, pitch, bank});
/** Maillages à la pose p, hélice à l'instant t (s). */
export function planeMeshes(p, t = 0, o = {}) {
  const K = planeModel(o), out = [placeMesh(K.body, p, PIVOT)];
  for (const s of K.spin) out.push(placeMesh(s.mesh, p, PIVOT, t * s.rate, s.c, s.axis));
  return out;
}
export const planeWorld = (p, pt) => placePoint(p, PIVOT, pt);
/** Immatriculation (reg), bande rouge, pilote derrière la vitre, sur le flanc tourné vers la caméra. */
export function planeDecals(p, project, camF, camPos, reg = 'F-HVIL') {
  const W = sideFacing(p, camPos) === 'W', world = (pt) => planeWorld(p, pt), out = [];
  const O = [2.4, 1.6, W ? 0.4 : -0.4], U = readableU(world, O, [1, 0, 0], project);
  const d = decal(world, O, U, [0, -1, 0], [[-120, -30], [120, -30], [-120, 30], [120, 30]], project, camF, (g) => {
    g.fillStyle = RED; g.fillRect(-130, 14, 260, 6);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1f3a6e'; g.font = `800 26px ${SANS}`; g.fillText(reg, 0, -4, 200);
  });
  d.text = reg; out.push(d);
  out.push(decal(world, [5.6, 1.62, W ? 0.62 : -0.62], [1, 0, 0], [0, -1, 0], [[-40, -50], [40, -50], [-40, 20], [40, 20]], project, camF, (g) => {
    g.save(); g.beginPath(); g.rect(-38, -46, 76, 60); g.clip(); driverSide(g, 0, -10, {shirt:'#2b4a7a', skin:'#e0ac85', hair:'#3a2a1a'}); g.restore();
  }));
  return out;
}
/** Banderole tirée par l'avion : câble et toile de long × haut (m), texte lisible à l'écran ; sprites et calque. */
export function bannerDecal(p, project, camF, text, long = 14, high = 2.6) {
  const tail = placeVert([-0.2, 1.85, 0], {...p, pitch:0, bank:0}, PIVOT), back = [-Math.cos(p.yaw), 0, Math.sin(p.yaw)];
  const lead = [tail[0] + back[0] * 5, tail[1] - 0.6, tail[2] + back[2] * 5];
  const world = (pt) => pt, O = [lead[0] + back[0] * long / 2, lead[1] - high / 2, lead[2] + back[2] * long / 2];
  const U = readableU(world, O, [-back[0], 0, -back[2]], project), hw = long * 50, hh = high * 50;
  const d = decal(world, O, U, [0, -1, 0], [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]], project, camF, (g) => {
    const wave = (u) => Math.sin(u / 60 + performance.now() / 300) * 6;
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-hw, -hh + wave(-hw));
    for (let u = -hw; u <= hw; u += hw / 6) g.lineTo(u, -hh + wave(u));
    for (let u = hw; u >= -hw; u -= hw / 6) g.lineTo(u, hh + wave(u));
    g.closePath(); g.fill();
    g.fillStyle = '#c0392b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.round(hh * 1.35)}px ${SANS}`; g.fillText(text, 0, wave(0) + 4, hw * 1.8);
  });
  d.text = text;
  const front = [O[0] - back[0] * long / 2, O[1], O[2] - back[2] * long / 2];
  return {decal:d, line:[tail, front]};
}
