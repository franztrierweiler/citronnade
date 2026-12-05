// Camionnette de colis « Colibri » (n° 189, catalog-weather.js) : maquette 3D d'un fourgon utilitaire moderne, au niveau
// du camion de M. Ranvel (truck.js). Caisse blanche, bande orange, cabine avancée vitrée, capot court, calandre, phares,
// rétroviseurs, roues à jantes (qui tournent), ombre au sol. Le logo « COLIBRI » et le chauffeur derrière les vitres sont
// peints dans le plan du flanc et du pare-brise (sprites en perspective, comme l'inscription du camion de M. Ranvel).
// Pur : maillages au format du moteur ({verts, faces:[{i, c, ci, e}]}) construits sans les globaux des moteurs.
// Repère local : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID, côté conducteur en z = WID.

import { builder, box } from './mesh-kit.js';

export const COLIBRI = {LEN:5.4, WID:1.96, H:2.5, Z:7.95, rearAxle:1.05, frontAxle:4.45, wheel:0.36, text:'COLIBRI'};
const {LEN, WID, H} = COLIBRI, RX = COLIBRI.rearAxle, FX = COLIBRI.frontAxle, WR = COLIBRI.wheel;
const SILL = 0.5, XC = 3.55, XR = 3.95, XW = 4.7, YW = 1.5, BAND = [0.98, 1.22], WIN = [1.5, 2.3];
const PIVOT = [LEN / 2, 0, WID / 2];
const WHITE = '#f3f4f1', ROOF = '#f7f8f5', ORANGE = '#e8741a', GLASS = '#2f4a62', DARK = '#23272c', TYRE = '#1b1c20', PLAST = '#3a3f45';
const RIM = '#d2d6da', HOLE = '#3c4147', LAMP = '#fff6d2', RED = '#c0281e', SHADOW = '#6a3a34';

// lignes du profil : pare-brise (de (XR, H) à (XW, YW)), capot (de (XW, YW) au nez)
const ws = (y) => XW - (y - YW) * (XW - XR) / (H - YW);
const wf = (y) => ws(y) - 0.12;                                     // bord avant de la vitre de porte (montant de 12 cm)
const HOOD = [[XW, YW], [5.18, 1.24], [LEN, 1.04]];
const hx = (y) => { const [a, b, c] = HOOD; return y >= b[1] ? a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1]) : b[0] + (c[0] - b[0]) * (b[1] - y) / (b[1] - c[1]); };
// passage de roue : arc de rayon r autour de l'essieu ax, du bas de caisse (y = SILL) d'un côté à l'autre, par le haut
const archPts = (ax, r, n = 8) => { const t0 = Math.asin((SILL - WR) / r), out = [];
  for (let k = 0; k <= n; k++) { const t = Math.PI - t0 - (Math.PI - 2 * t0) * k / n; out.push([ax + r * Math.cos(t), WR + r * Math.sin(t)]); }
  return out; };
const R_IN = 0.46, R_OUT = 0.53;                                    // pare-boue noir entre R_IN et R_OUT

let cache = null;
function build() {
  const b = builder(), ci = b.v([LEN / 2, 1.4, WID / 2]), parts = {flankTiles:0, frontTiles:0, wheels:0, mirrors:0, headlights:0};
  // flanc : carreaux coplanaires (x, y) dans le plan z = zz
  const side = (zz, pts, c) => { b.f(pts.map(([x, y]) => [x, y, zz]), c, ci); parts.flankTiles++; };
  for (const zz of [0, WID]) {
    const rearArch = archPts(RX, R_OUT), frontArch = archPts(FX, R_OUT);
    side(zz, [[0, SILL], ...rearArch, [XC, SILL], [XC, BAND[0]], [0, BAND[0]]], WHITE);
    side(zz, [[XC, SILL], ...frontArch, [LEN, SILL], [LEN, BAND[0]], [XC, BAND[0]]], WHITE);
    // pare-boue noirs, un peu en saillie : anneau entre les deux arcs
    for (const ax of [RX, FX]) { const o = archPts(ax, R_OUT), i = archPts(ax, R_IN).reverse(), off = zz ? 0.012 : -0.012;
      b.f([...o, ...i].map(([x, y]) => [x, y, zz + off]), PLAST, ci); }
    side(zz, [[0, BAND[0]], [XC, BAND[0]], [XC, BAND[1]], [0, BAND[1]]], ORANGE);
    side(zz, [[XC, BAND[0]], [LEN, BAND[0]], [LEN, HOOD[2][1]], [hx(BAND[1]), BAND[1]], [XC, BAND[1]]], ORANGE);
    for (const [a, c] of [[0, 1.2], [1.2, 2.4], [2.4, XC]]) side(zz, [[a, BAND[1]], [c, BAND[1]], [c, H], [a, H]], WHITE);
    const xb = XC + 0.12;
    side(zz, [[XC, BAND[1]], [xb, BAND[1]], [xb, H], [XC, H]], WHITE);                       // montant milieu
    side(zz, [[xb, BAND[1]], [hx(BAND[1]), BAND[1]], [XW, WIN[0]], [xb, WIN[0]]], WHITE);    // sous la vitre
    side(zz, [[xb, WIN[0]], [wf(WIN[0]), WIN[0]], [wf(WIN[1]), WIN[1]], [xb, WIN[1]]], GLASS); // vitre de porte
    side(zz, [[wf(WIN[0]), WIN[0]], [XW, WIN[0]], [ws(WIN[1]), WIN[1]], [wf(WIN[1]), WIN[1]]], WHITE); // montant avant
    side(zz, [[xb, WIN[1]], [ws(WIN[1]), WIN[1]], [XR, H], [xb, H]], WHITE);                 // au-dessus de la vitre
    // fond sombre des passages de roue, en retrait
    for (const ax of [RX, FX]) { const zi = zz ? WID - 0.22 : 0.22;
      b.f([[ax - R_OUT, 0.15, zi], [ax + R_OUT, 0.15, zi], [ax + R_OUT, 0.9, zi], [ax - R_OUT, 0.9, zi]], '#15171a'); }
  }
  // toit en carreaux
  for (const [a, c] of [[0, 1], [1, 2], [2, 3], [3, XR]]) b.f([[a, H, 0], [c, H, 0], [c, H, WID], [a, H, WID]], ROOF, ci);
  // pare-brise : montants blancs et vitre, dans le plan incliné ; capot en deux pans
  const wsq = (za, zc, c) => b.f([[XR, H, za], [XR, H, zc], [XW, YW, zc], [XW, YW, za]], c, ci);
  wsq(0, 0.1, WHITE); wsq(0.1, WID - 0.1, GLASS); wsq(WID - 0.1, WID, WHITE);
  for (let k = 0; k < 2; k++) { const [p, q] = [HOOD[k], HOOD[k + 1]]; b.f([[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], WID], [p[0], p[1], WID]], WHITE, ci); }
  // essuie-glaces au pied du pare-brise
  for (const zw of [0.55, 1.35]) box(b, [XW - 0.02, YW, zw - 0.3], [XW + 0.02, YW + 0.025, zw + 0.3], DARK, {bottom:true});
  // face avant (plan x = LEN) : rangées de carreaux ; calandre à lames, phares (lumineux)
  const front = (ya, yb, cols) => { for (const [za, zc, c] of cols) { const f = {i:[[LEN, ya, za], [LEN, ya, zc], [LEN, yb, zc], [LEN, yb, za]].map(b.v), c, ci};
    if (c === LAMP) { f.e = true; parts.headlights++; } b.faces.push(f); parts.frontTiles++; } };
  const g0 = 0.45, g1 = WID - 0.45, grille = (k) => (k % 2 ? '#3d444c' : '#1c2024');
  for (let k = 0; k < 3; k++) { const ya = 0.62 + k * 0.06; front(ya, ya + 0.06, [[0, g0, WHITE], [g0, g1, grille(k)], [g1, WID, WHITE]]); }
  for (let k = 0; k < 2; k++) { const ya = 0.8 + k * 0.075;
    front(ya, ya + 0.075, [[0, 0.08, WHITE], [0.08, 0.42, LAMP], [0.42, g0, WHITE], [g0, g1, grille(k + 3)], [g1, WID - 0.42, WHITE], [WID - 0.42, WID - 0.08, LAMP], [WID - 0.08, WID, WHITE]]); }
  front(0.95, HOOD[2][1], [[0, WID, WHITE]]);
  // pare-chocs, plaque, clignotants
  box(b, [LEN - 0.05, 0.36, -0.02], [LEN + 0.08, 0.62, WID + 0.02], PLAST);
  box(b, [LEN + 0.08, 0.42, WID / 2 - 0.26], [LEN + 0.09, 0.53, WID / 2 + 0.26], '#eeeee8', {back:true, bottom:true});
  for (const zz of [0.02, WID - 0.14]) box(b, [LEN + 0.08, 0.5, zz], [LEN + 0.09, 0.56, zz + 0.12], '#f39a2a', {bottom:true});
  // arrière (plan x = 0) : portes battantes, joint, feux verticaux dans les angles
  const rear = (za, zc, ya, yb, c) => { const f = {i:[[0, ya, zc], [0, ya, za], [0, yb, za], [0, yb, zc]].map(b.v), c, ci}; if (c === RED) f.e = true; b.faces.push(f); };
  for (const [za, zc] of [[0, 0.12], [WID - 0.12, WID]]) { rear(za, zc, SILL, 1.0, WHITE); rear(za, zc, 1.0, 1.6, RED); rear(za, zc, 1.6, H, WHITE); }
  rear(0.12, WID / 2 - 0.012, SILL, H, WHITE); rear(WID / 2 - 0.012, WID / 2 + 0.012, SILL, H, DARK); rear(WID / 2 + 0.012, WID - 0.12, SILL, H, WHITE);
  box(b, [-0.07, 0.36, -0.02], [0.03, 0.6, WID + 0.02], PLAST);
  // dessous sombre, entre les roues
  box(b, [0.25, 0.22, 0.2], [LEN - 0.3, SILL, WID - 0.2], '#2a2d31', {top:true, bottom:true});
  // rétroviseurs : bras et coque noirs, de chaque côté
  for (const [z0, s] of [[0, -1], [WID, 1]]) {
    const o = (a, c) => (s < 0 ? [z0 - c, z0 - a] : [z0 + a, z0 + c]);
    { const [a, c] = o(0, 0.2); box(b, [XW - 0.1, 1.72, a], [XW - 0.04, 1.76, c], DARK); }
    { const [a, c] = o(0.18, 0.3); box(b, [XW - 0.13, 1.52, a], [XW - 0.02, 1.95, c], DARK); }
    parts.mirrors++;
  }
  const body = b.mesh();
  // roues : bande de roulement et flanc du pneu (fixes), jante à cinq branches (tourne)
  const wheels = [], rims = [];
  for (const wx of [RX, FX]) for (const [zo, zi] of [[-0.02, 0.2], [WID + 0.02, WID - 0.2]]) {
    const t = builder(), c = t.v([wx, WR, (zo + zi) / 2]), n = 12, ring = (r, k, z) => [wx + r * Math.cos(k / n * 2 * Math.PI), WR + r * Math.sin(k / n * 2 * Math.PI), z];
    for (let k = 0; k < n; k++) {
      t.f([ring(WR, k, zo), ring(WR, k + 1, zo), ring(WR, k + 1, zi), ring(WR, k, zi)], TYRE, c);           // roulement
      t.f([ring(WR, k, zo), ring(WR, k + 1, zo), ring(0.23, k + 1, zo), ring(0.23, k, zo)], '#25262b', c);  // flanc
    }
    wheels.push(t.mesh());
    const r = builder(), rc = r.v([wx, WR, (zo + zi) / 2]), m = 10, pt = (rad, k) => [wx + rad * Math.cos(k / m * 2 * Math.PI), WR + rad * Math.sin(k / m * 2 * Math.PI), zo];
    for (let k = 0; k < m; k++) {
      r.f([pt(0.2, k), pt(0.2, k + 1), pt(0.23, k + 1), pt(0.23, k)], RIM, rc);                              // bord de jante
      r.f([pt(0.08, k), pt(0.08, k + 1), pt(0.2, k + 1), pt(0.2, k)], k % 2 ? HOLE : RIM, rc);              // branches et jours
    }
    r.f(Array.from({length:m}, (_, k) => pt(0.08, k)), '#8a9096', rc);                                       // moyeu
    rims.push({mesh:r.mesh(), cx:wx});
    parts.wheels++;
  }
  const shadow = {verts:[[-0.2, 0.012, -0.15], [LEN + 0.2, 0.012, -0.15], [LEN + 0.2, 0.012, WID + 0.15], [-0.2, 0.012, WID + 0.15]], faces:[{i:[0, 1, 2, 3], c:SHADOW}]};
  return {body, wheels, rims, shadow, parts};
}
/** Maquette dans son repère local : {body, wheels, rims [{mesh, cx}], shadow, parts (décompte des éléments)}. */
export function colibriModel() { return cache || (cache = build()); }

/** Pose de la camionnette : centre (x, z), sens de marche dir (+1 vers +x, −1 vers −x), angle des roues. */
export function colibriPose(x, dir, z = COLIBRI.Z) {
  return {x, y:0, z, dir: dir < 0 ? -1 : 1, yaw: dir < 0 ? Math.PI : 0, roll: -x * (dir < 0 ? -1 : 1) / WR};
}

// rotation rz (autour de c, dans le plan x-y) puis ry autour du centre, translation : même convention que T.transform
function xform(m, p, rz = 0, c = null) {
  const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), cz = Math.cos(rz), sz = Math.sin(rz);
  return {faces:m.faces, verts:m.verts.map(([x, y, z]) => {
    if (rz && c) { const dx = x - c[0], dy = y - c[1]; x = c[0] + dx * cz - dy * sz; y = c[1] + dx * sz + dy * cz; }
    const a = x - PIVOT[0], bz = z - PIVOT[2];
    return [p.x + a * cy + bz * sy, p.y + y, p.z - a * sy + bz * cy];
  })};
}
/** Point local → monde à la pose p. */
export const colibriWorld = (p, pt) => xform({verts:[pt], faces:[]}, p).verts[0];

let last = null;
/** Maillages de la camionnette à la pose p (ombre si soleil) ; réutilisés tant que la pose ne change pas (garée). */
export function colibriMeshes(p, sunny) {
  const key = `${p.x}|${p.z}|${p.yaw}|${!!sunny}`;
  if (last && last.key === key) return last.out;
  const K = colibriModel(), out = [xform(K.body, p), ...K.wheels.map((w) => xform(w, p)), ...K.rims.map((r) => xform(r.mesh, p, p.roll, [r.cx, WR]))];
  if (sunny) out.push(xform(K.shadow, p));
  last = {key, out};
  return out;
}

/** Côté de la camionnette tourné vers la caméra : 'W' (z = WID, côté conducteur) ou '0'. */
export const visibleSide = (p, camPos) => (Math.sin(p.yaw) * (camPos[0] - p.x) + Math.cos(p.yaw) * (camPos[2] - p.z) > 0 ? 'W' : '0');

// peinture dans un plan : origine O (locale), axes U (1 m = 100 unités du dessin) et V (vers le bas du dessin) ;
// ext : coins de la zone peinte, en unités du dessin
function decal(p, O, U, V, ext, project, camF, paint) {
  const at = (u, v) => colibriWorld(p, [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v, O[2] + U[2] * u + V[2] * v]);
  const o = at(0, 0), u1 = at(1, 0), v1 = at(0, 1), dm = project(o);
  // décalage de tri : la peinture passe devant les carreaux qu'elle recouvre, même au bout le plus proche
  const ds = ext.map(([u, v]) => project(at(u / 100, v / 100))).filter(Boolean).map((q) => q[2]);
  const bias = dm && ds.length ? Math.max(0.3, dm[2] - Math.min(...ds) + 0.1) : 0.3;
  return {pos:o, h:1, px:1, bias, draw:(g) => {
    const q = project(o), a = q, b = project(u1), c = project(v1);
    if (!q || !b || !c) return;
    const k = camF / q[2];
    g.save(); g.scale(1 / k, 1 / k); g.translate(-q[0], -q[1]);
    g.transform((b[0] - a[0]) / 100, (b[1] - a[1]) / 100, (c[0] - a[0]) / 100, (c[1] - a[1]) / 100, a[0], a[1]);
    paint(g);
    g.restore();
  }};
}
const SANS = '"Segoe UI", "Trebuchet MS", Arial, sans-serif';
const fill = (g, c) => { g.fillStyle = c; g.fill(); };
const ellipse = (g, x, y, rx, ry, rot, c) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); fill(g, c); };

// colibri stylisé (bec vers +x), 1 unité = 1 cm
function bird(g) {
  g.beginPath(); g.moveTo(-16, 4); g.lineTo(-38, 16); g.lineTo(-34, 4); g.lineTo(-40, -2); g.closePath(); fill(g, '#16786c');   // queue
  ellipse(g, 0, 0, 20, 9, -0.25, '#1c9a8a');                                                                                     // corps
  ellipse(g, 15, -7, 8, 7.5, 0, '#1c9a8a');                                                                                      // tête
  g.beginPath(); g.moveTo(21, -9); g.lineTo(44, -12); g.lineTo(21, -5); g.closePath(); fill(g, '#1f2a44');                       // bec
  ellipse(g, 17, -9, 1.8, 1.8, 0, '#1f2a44');                                                                                    // œil
  g.beginPath(); g.moveTo(-6, -2); g.quadraticCurveTo(-4, -34, 14, -40); g.quadraticCurveTo(6, -18, 6, -2); g.closePath(); fill(g, ORANGE); // aile
  ellipse(g, 4, 4, 9, 4, -0.2, '#f2b14a');                                                                                       // gorge
}
/** Inscription du flanc : colibri, « COLIBRI », accroche, adresse sur la bande orange, portière coulissante. */
function logoPaint(sgn) {
  // sgn : +1 si le sens de lecture suit +x local ; ux(x) = abscisse du dessin d'un point local x
  const ux = (x) => (x - 1.75) * 100 * sgn;
  return (g) => {
    g.strokeStyle = 'rgba(70,76,84,0.6)'; g.lineWidth = 1.3;
    for (const x of [2.2, 3.52]) { g.beginPath(); g.moveTo(ux(x), -72); g.lineTo(ux(x), 123); g.stroke(); }               // portière coulissante
    g.beginPath(); g.moveTo(ux(2.2), -68); g.lineTo(ux(3.52), -68); g.stroke();                                            // rail
    g.fillStyle = '#2a2f36'; g.fillRect(ux(2.32) - 7, 40, 14, 4);                                                          // poignée
    g.save(); g.translate(ux(3.0), -18); g.scale(sgn, 1);                                                         // colibri vers l'avant
    g.strokeStyle = ORANGE; g.lineWidth = 2.4; g.lineCap = 'round';
    for (const [y, l] of [[-8, 10], [2, 16], [12, 9]]) { g.beginPath(); g.moveTo(-42, y); g.lineTo(-42 - l, y); g.stroke(); } // traits de vitesse
    bird(g); g.restore();
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    g.fillStyle = '#1f2a44'; g.font = `italic 900 54px ${SANS}`; g.fillText(COLIBRI.text, ux(1.2), 10, 200);
    g.fillStyle = '#56606e'; g.font = `600 15px ${SANS}`; g.fillText('Livraison express de colis', ux(1.2), 34, 200);
    g.fillStyle = '#ffffff'; g.font = `700 15px ${SANS}`; g.fillText('colibri-livraison.fr', ux(1.6), 70, 240);
  };
}
/** Vitre de porte : reflet du ciel, chauffeur de profil (si au volant), poignée et joints de la portière. */
function cabPaint(driver) {
  const X = (x) => (x - 4.1) * 100, Y = (y) => (1.9 - y) * 100;
  const win = [[XC + 0.12, WIN[0]], [wf(WIN[0]), WIN[0]], [wf(WIN[1]), WIN[1]], [XC + 0.12, WIN[1]]];
  return (g) => {
    g.save(); g.beginPath(); win.forEach(([x, y], k) => (k ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.clip();
    const gr = g.createLinearGradient(0, Y(WIN[1]), 0, Y(WIN[0])); gr.addColorStop(0, '#5f84a0'); gr.addColorStop(1, '#22384c');
    g.fillStyle = gr; g.fillRect(X(XC), Y(WIN[1]) - 2, 120, 84);
    if (driver) {
      g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(X(3.82), Y(1.5)); g.quadraticCurveTo(X(3.84), Y(1.86), X(3.98), Y(1.88)); g.lineTo(X(4.1), Y(1.86));
      g.quadraticCurveTo(X(4.2), Y(1.7), X(4.2), Y(1.5)); g.closePath(); fill(g, '#b8642a');                           // épaules, polo orange
      g.strokeStyle = '#a65a26'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(X(4.08), Y(1.8)); g.lineTo(X(4.24), Y(1.66)); g.lineTo(X(4.38), Y(1.76)); g.stroke();     // bras vers le volant
      ellipse(g, X(4.04), Y(2.0), 10, 11, 0, '#c99a78');                                                                // tête
      g.beginPath(); g.ellipse(X(4.02), Y(2.06), 11, 7, 0, Math.PI, Math.PI * 2); fill(g, '#3a2a1a');                    // cheveux
      ellipse(g, X(4.13), Y(2.0), 2.5, 3, 0, '#c99a78');                                                                // nez
      g.strokeStyle = '#1a1d21'; g.lineWidth = 3.2;
      g.beginPath(); g.ellipse(X(4.42), Y(1.72), 4, 13, 0.35, 0, Math.PI * 2); g.stroke();                              // volant
      g.globalAlpha = 1;
    }
    g.fillStyle = 'rgba(255,255,255,0.16)';                                                                              // reflet
    g.beginPath(); g.moveTo(X(3.7), Y(2.3)); g.lineTo(X(3.88), Y(2.3)); g.lineTo(X(3.7), Y(1.95)); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(X(4.0), Y(2.3)); g.lineTo(X(4.25), Y(2.3)); g.lineTo(X(3.9), Y(1.5)); g.lineTo(X(3.72), Y(1.5)); g.closePath(); g.fill();
    g.restore();
    g.strokeStyle = '#1d2024'; g.lineWidth = 2.2; g.beginPath(); win.forEach(([x, y], k) => (k ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(70,76,84,0.6)'; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(X(XC + 0.03), Y(0.56)); g.lineTo(X(XC + 0.03), Y(H - 0.04)); g.stroke();                    // joint arrière de porte
    g.beginPath(); g.moveTo(X(XW + 0.03), Y(YW - 0.02)); g.lineTo(X(4.78), Y(0.92)); g.stroke();                       // joint avant
    g.fillStyle = '#2a2f36'; g.fillRect(X(3.72), Y(1.42), 13, 4);                                                       // poignée
    ellipse(g, X(4.92), Y(1.32), 4, 2, 0, '#f39a2a');                                                                   // répétiteur de clignotant
  };
}
/** Pare-brise vu de face : reflet du ciel, tableau de bord, chauffeur (côté z = WID) et volant. */
function windshieldPaint(driver) {
  const S = Math.hypot(XW - XR, H - YW) * 100, hw = (WID / 2 - 0.1) * 100;
  return (g) => {
    g.save(); g.beginPath(); g.rect(-hw, -S / 2, 2 * hw, S); g.clip();
    const gr = g.createLinearGradient(0, -S / 2, 0, S / 2); gr.addColorStop(0, '#6d93b0'); gr.addColorStop(1, '#203446');
    g.fillStyle = gr; g.fillRect(-hw, -S / 2, 2 * hw, S);
    const dz = (WID / 2 - 0.5) * 100;                                                                                    // place du conducteur
    if (driver) {
      g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(dz - 30, S / 2); g.quadraticCurveTo(dz - 28, 6, dz, 4); g.quadraticCurveTo(dz + 28, 6, dz + 30, S / 2); g.closePath(); fill(g, '#b8642a');
      ellipse(g, dz, -14, 11, 13, 0, '#c99a78');
      g.beginPath(); g.ellipse(dz, -20, 12, 8, 0, Math.PI, Math.PI * 2); fill(g, '#3a2a1a');
      g.strokeStyle = '#1a1d21'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(dz, 38, 20, 8, 0, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
    }
    ellipse(g, -dz, -6, 10, 12, 0, 'rgba(20,28,36,0.5)');                                                                 // appui-tête passager
    g.fillStyle = '#1b1f24'; g.fillRect(-hw, S / 2 - 16, 2 * hw, 16);                                                    // tableau de bord
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.moveTo(-hw + 10, -S / 2); g.lineTo(-hw + 60, -S / 2); g.lineTo(-hw + 10, S / 2); g.lineTo(-hw - 40, S / 2); g.closePath(); g.fill();
    g.restore();
  };
}

/** Peintures de la camionnette tournées vers la caméra (sprites triés avec les faces) : logo et vitre du flanc, pare-brise.
 *  driver : chauffeur au volant. project(point) → [x, y, profondeur] ; camF : focale ; camPos : position de la caméra. */
export function colibriDecals(p, project, camF, camPos, driver = true, logo = null) { // logo(sgn) : autre peinture du flanc (camion régie de tv13.js)
  const side = visibleSide(p, camPos), zz = side === 'W' ? WID + 0.014 : -0.014;
  // sens de lecture : +x local sur le flanc z = 0, −x sur le flanc z = WID (comme l'inscription du camion de M. Ranvel)
  const sgn = side === 'W' ? -1 : 1, D = [0, -1, 0];
  const out = [decal(p, [1.75, 1.75, zz], [sgn, 0, 0], D, [[-175, -75], [175, -75], [-175, 125], [175, 125]], project, camF, (logo || logoPaint)(sgn)),
    decal(p, [4.1, 1.9, zz], [1, 0, 0], D, [[-60, -60], [90, -60], [-60, 100], [90, 100]], project, camF, cabPaint(driver))];
  out[0].text = COLIBRI.text; out[0].sgn = sgn;
  // pare-brise, si l'avant regarde la caméra
  const fwd = Math.cos(p.yaw) * (camPos[0] - p.x) - Math.sin(p.yaw) * (camPos[2] - p.z) > 0;
  if (fwd) {
    const L = Math.hypot(XW - XR, H - YW), dn = [(XW - XR) / L, (YW - H) / L, 0], nrm = [-dn[1], dn[0], 0];
    const O = [(XR + XW) / 2 + nrm[0] * 0.012, (H + YW) / 2 + nrm[1] * 0.012, WID / 2];
    out.push(decal(p, O, [0, 0, 1], dn, [[-88, -62], [88, -62], [-88, 62], [88, 62]], project, camF, windshieldPaint(driver)));
  }
  return out;
}
