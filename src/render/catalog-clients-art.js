// Dessins des animations de clients et de Camille au travail (catalog-clients.js) : sprites 2D placés dans la scène 3D.
// Même repère que anims-art.js : pieds en 0, tête vers y négatif, px en pixels du sprite ; les globaux des moteurs
// (P, ell, poly, rrect) ne sont lus qu'à l'appel, le module se charge sous Node.
import { planePose, planeMeshes, planeDecals, bannerDecal } from './plane3d.js';
import { CAMERA } from './camera.js';
const S = 0.04;
const spr = (pos, px, draw, h, bias) => ({pos, px, h:h || px * S, draw, bias});
const wheel = (g, x, y, r, c) => { g.strokeStyle = c; g.lineWidth = 0.9; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); };

/** Vélo vu de profil ; flip : tourné vers la gauche. */
export function bike(pos, color = '#c0392b', flip = false) {
  return spr(pos, 20, (g) => {
    if (flip) g.scale(-1, 1);
    wheel(g, -5.5, -3.2, 3.2, '#222222'); wheel(g, 5.5, -3.2, 3.2, '#222222');
    g.strokeStyle = color; g.lineWidth = 1; g.beginPath(); g.moveTo(-5.5, -3.2); g.lineTo(-1, -8); g.lineTo(4, -8); g.lineTo(5.5, -3.2);
    g.moveTo(-1, -8); g.lineTo(0.5, -3.2); g.lineTo(-5.5, -3.2); g.moveTo(4, -8); g.lineTo(3.4, -10.4); g.stroke();
    P(g, -2.2, -8.8, 3, 0.8, '#333333'); P(g, 2.6, -10.8, 2.4, 0.7, '#333333');
  }, 0.55, 0.1);
}
/** Plateau de verres tenu à hauteur de poitrine. */
export function tray(pos, n = 6) {
  return spr(pos, 12, (g) => {
    P(g, -6, -1, 12, 0.9, '#c9ccd2');
    for (let i = 0; i < n; i++) { const x = -5 + (i % 6) * 1.9; P(g, x, -4.2, 1.4, 3.2, '#f4fbff'); P(g, x, -3.2, 1.4, 2.2, '#f6d04d'); }
  }, 0.4, 0.4);
}
/** Gamelle d'eau posée au sol. */
export function bowl(pos, m = 0) {
  return spr(pos, 8, (g) => { poly(g, [[-3, -2.4], [3, -2.4], [2.2, 0], [-2.2, 0]], '#3a7bd5'); ell(g, 0, -2.4, 3, 0.7, '#9fd8f0'); g.globalAlpha = 0.5; ell(g, Math.sin(m * 3) * 0.6, -2.5, 1, 0.3, '#ffffff'); g.globalAlpha = 1; }, 0.3, 0.1);
}
/** Feuille de papier (tract, mot sur une serviette) ; text : une ligne minuscule. */
export function paper(pos, color = '#ffffff', mark = '#e23b2e') {
  return spr(pos, 4, (g) => { P(g, -1.6, -3.4, 3.2, 3.4, color); P(g, -1.2, -2.8, 2.4, 0.4, mark); P(g, -1.2, -2, 2, 0.3, '#999999'); P(g, -1.2, -1.4, 2.2, 0.3, '#999999'); }, 0.16, 0.5);
}
/** Serviette en papier posée sur la table, avec un petit cœur. */
export function napkin(pos) {
  return spr(pos, 5, (g) => { poly(g, [[-2.5, 0], [2.5, 0], [2, -1.4], [-2, -1.4]], '#fffdf5'); P(g, -1.4, -0.9, 2.8, 0.2, '#e8a0b0'); ell(g, 0.4, -0.6, 0.45, 0.35, '#e23b2e'); }, 0.1, 0.4);
}
/** Téléphone levé devant le visage d'un client, avec un éclair de flash (k de 0 à 1). */
export function phoneUp(pos, k = 0) {
  return spr(pos, 4, (g) => { rrect(g, -0.9, -2.8, 1.8, 2.8, 0.3, '#1f2a44'); P(g, -0.65, -2.5, 1.3, 2.1, '#8fd0f0');
    if (k > 0.2 && k < 0.7) { g.globalAlpha = 0.9; ell(g, 0.5, -3.4, 2.4, 2.4, '#ffffff'); g.globalAlpha = 1; } }, 0.2, 0.5);
}
/** Paille rayée dans un verre posé sur la table. */
export function strawGlass(pos) {
  return spr(pos, 5, (g) => { P(g, -1.5, -4, 3, 4, '#f4fbff'); P(g, -1.5, -3, 3, 3, '#f6d04d');
    g.strokeStyle = '#e23b2e'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0.3, -2.5); g.lineTo(1.2, -6.2); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.3; g.setLineDash([0.5, 0.5]); g.beginPath(); g.moveTo(0.3, -2.5); g.lineTo(1.2, -6.2); g.stroke(); g.setLineDash([]); }, 0.2, 0.4);
}
/** Verre renversé : flaque de citronnade sur le sol et verre couché. */
export function spill(pos, k = 1) {
  return spr(pos, 8, (g) => { g.globalAlpha = 0.85; ell(g, 0, -0.6, 3.6 * k, 0.9 * k, '#f6d04d'); g.globalAlpha = 1; poly(g, [[-4.6, -1.2], [-3.2, -2.6], [-2.6, -1.6], [-4, -0.2]], '#dff1fb'); }, 0.1, 0.1);
}
/** Verre qui tombe : tombe de la main jusqu'au sol (k de 0 à 1). */
export function fallingGlass(pos) { return spr(pos, 4, (g) => { g.rotate(0.9); P(g, -1, -3.4, 2, 3.4, '#f4fbff'); P(g, -1, -2.6, 2, 2.6, '#f6d04d'); }, 0.18, 0.3); }
/** Sacs de sucre et de citrons rangés sous la table, filet de citrons. */
export function sacks(pos, n = 2) {
  return spr(pos, 12, (g) => {
    for (let i = 0; i < n; i++) { rrect(g, -6 + i * 6, -6, 5.2, 6, 0.9, i % 2 ? '#e7dcc0' : '#c9a66b'); P(g, -6 + i * 6, -6, 5.2, 0.9, '#7a5a2a'); }
    for (const [x, y] of [[6, -1.2], [7.2, -1.3], [6.6, -2.4]]) ell(g, x, y, 1.2, 0.9, '#f2d230');
  }, 0.3, 0.2);
}
/** Cloche de comptoir. */
export function bell(pos, m = 0) {
  return spr(pos, 6, (g) => { P(g, -2.4, -0.8, 4.8, 0.8, '#8a6a2a'); poly(g, [[-2, -0.8], [2, -0.8], [1.4, -3.2], [-1.4, -3.2]], '#e2b83e'); ell(g, 0, -3.4, 0.6, 0.5, '#8a6a2a');
    g.strokeStyle = '#e2b83e'; g.lineWidth = 0.4; for (const s of [-1, 1]) { g.globalAlpha = Math.max(0, Math.sin(m * 14)); g.beginPath(); g.arc(0, -2.2, 3.2 + (m * 8 % 2), s * 0.9 - 0.4 + (s < 0 ? Math.PI : 0), s * 0.9 + 0.4 + (s < 0 ? Math.PI : 0)); g.stroke(); } g.globalAlpha = 1; }, 0.28, 0.5);
}
/** Nappe à carreaux étalée sur la table (k : 1 étalée, 0 pliée en carré). */
export function tablecloth(pos, k = 1) {
  return spr(pos, 20, (g) => {
    const w = 3 + 14 * k;
    P(g, -w / 2, -1.6, w, 1.6, '#e8eef7');
    for (let i = 0; i * 2.4 < w; i++) P(g, -w / 2 + i * 2.4, -1.6, 1.2, 1.6, '#e23b2e');
  }, 0.1, 0.2);
}
/** Gouttes de jus qui giclent (k de 0 à 1). */
export function juiceDrops(pos, k = 0) {
  return spr(pos, 8, (g) => { g.globalAlpha = 1 - k; for (let i = 0; i < 5; i++) { const a = -0.6 - i * 0.5; ell(g, Math.cos(a) * (2 + k * 7), Math.sin(a) * (2 + k * 7) + k * 3, 0.8, 0.8, '#f6d04d'); } g.globalAlpha = 1; }, 0.3, 0.6);
}
/** Pot de sucre et cuillère. */
export function sugarPot(pos) { return spr(pos, 5, (g) => { rrect(g, -2, -3.4, 4, 3.4, 0.6, '#ffffff'); P(g, -2.2, -3.8, 4.4, 0.7, '#8fd0f0'); P(g, 0.8, -6, 0.5, 3, '#c8c8d0'); }, 0.18, 0.4); }
/** Verre mis de côté sur la table (n° 121). */
export function asideGlass(pos) { return spr(pos, 5, (g) => { P(g, -1.6, -4.4, 3.2, 4.4, '#f4fbff'); P(g, -1.6, -3.4, 3.2, 3.4, '#f6d04d'); P(g, -1.6, -5, 3.2, 0.5, '#3a7bd5'); }, 0.2, 0.4); }
/** Pièce qui roule (angle m). */
export function rollingCoin(pos, m = 0) { return spr(pos, 3, (g) => { ell(g, 0, -1.5, 0.9 + 0.6 * Math.abs(Math.cos(m * 6)), 1.5, '#d4af37'); }, 0.12, 0.6); }
/** Petite pile de pièces de 10 centimes sur la table. */
export function smallCoins(pos, n) {
  return spr(pos, 8, (g) => { for (let i = 0; i < n; i++) ell(g, -3 + (i % 5) * 1.5, -0.6 - Math.floor(i / 5) * 0.7, 0.7, 0.45, i % 2 ? '#b8862b' : '#d4af37'); }, 0.12, 0.5);
}
/** Avion publicitaire en 3D (plane3d.js) : la trajectoire du dessin à plat (pos, à 50 m de la caméra) repoussée AD_FAR fois
 *  plus loin dans la même direction, à l'échelle d'un vrai avion ; hélice qui tourne, banderole tirée au bout d'un câble. */
export const AD_FAR = 6;
export const adPlaneAt = (pos) => pos.map((v, k) => CAMERA.pos[k] + (v - CAMERA.pos[k]) * AD_FAR);
export function drawAdPlane(api, pos, t, text = 'CITRONNADE') {
  const sc = api.scene, w = adPlaneAt(pos), p = planePose(w[0], w[1], w[2], 0, 0, 0);
  for (const m of planeMeshes(p, t)) api.mesh(m);
  for (const d of planeDecals(p, sc.project, sc.camF, sc.camPos, 'F-HCIT')) api.sprite(d, true);
  const b = bannerDecal(p, sc.project, sc.camF, text, 16, 3);
  api.sprite(b.decal, true);
  api.overlay((g, project) => { const a = project(b.line[0]), c = project(b.line[1]); if (a && c) { g.strokeStyle = '#555555'; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.stroke(); } });
}
/** Avion à banderole : le texte défile derrière lui. */
export function plane(pos, text = 'CITRONNADE') {
  return spr(pos, 40, (g) => {
    g.scale(-1, 1);
    poly(g, [[-5, -3], [6, -3], [8, -1.5], [-5, -1]], '#ffffff'); P(g, 6, -3.4, 2, 1, '#c0392b'); P(g, -3, -4.4, 1, 3, '#c0392b'); P(g, -1, -0.8, 4, 0.7, '#7f8890');
    g.strokeStyle = '#555555'; g.lineWidth = 0.3; g.beginPath(); g.moveTo(-5, -2); g.lineTo(-9, -2); g.stroke();
    g.scale(-1, 1);
    rrect(g, 9, -5, 26, 6, 0.4, '#ffffff'); g.fillStyle = '#c0392b'; g.font = 'bold 4.2px sans-serif'; g.fillText(text, 11, -0.5);
  }, 1.6, 0.2);
}
