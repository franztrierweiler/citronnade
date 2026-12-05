// Cortège de mariage (n° 169, catalog-beach.js) en 3D : trois voitures anciennes d'oldcars.js (berline blanche des mariés,
// cabriolet gris perle, petite voiture bordeaux), rubans blancs en V sur le capot, nœud et bouquet, boîtes de conserve
// qui sautillent au bout de leurs ficelles derrière la voiture des mariés ; « JUST MARRIED » peint sur la plaque arrière,
// les mariés (voile, nœud papillon) peints derrière la vitre arrière, chauffeur à l'avant (oldCarDecals).
// Pur (sans les globaux des moteurs). Repère local de chaque voiture : celui d'oldcars.js (avant vers +x, flancs z = 0 et WID).
import { builder } from './mesh-kit.js';
import { place, sideTowards, frontTowards, cylX, tube, decal, ellipse, fillC, SANS } from './vehicle-kit.js';
import { OLDCARS, oldCarPose, oldCarMeshes, oldCarDecals, oldCarWorld } from './oldcars.js';

/** Voitures du cortège : style et couleur (la première porte les mariés). */
export const WEDDING_CARS = [{style:'berline', color:'#f4f2ec'}, {style:'roadster', color:'#cfd3d8'}, {style:'deuche', color:'#7a1f2b'}];
// dessus du capot (x, y) de chaque style, du pare-brise à la calandre, et demi-largeur utile
const HOOD = {berline:{pts:[[3.08, 0.95], [3.6, 0.92], [4.1, 0.85], [4.32, 0.74]], hw:0.62}, roadster:{pts:[[2.4, 1.06], [3.9, 1.04], [3.98, 1.0]], hw:0.5},
  deuche:{pts:[[2.62, 0.98], [3.1, 0.9], [3.52, 0.76], [3.75, 0.6]], hw:0.5}};
const hoodY = (pts, x) => { for (let k = 1; k < pts.length; k++) if (x <= pts[k][0]) { const [a, b] = [pts[k - 1], pts[k]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; };
const RIBBON = '#ffffff', PINK = '#e87ab0';
const deco = new Map();
/** Décorations fixes d'une voiture (local) : rubans en V (voiture des mariés), nœud et bouquet sur le capot. */
export function weddingDeco(i) {
  if (deco.has(i)) return deco.get(i);
  const {style} = WEDDING_CARS[i], S = OLDCARS[style], H = HOOD[style], b = builder(), mid = S.WID / 2, x0 = H.pts[0][0], x1 = H.pts[H.pts.length - 1][0];
  const strip = (za, zb, w) => { // ruban posé sur le capot, de (x0, za) à (x1, zb)
    const n = 6;
    for (let k = 0; k < n; k++) {
      const P = (j) => { const x = x0 + 0.04 + (x1 - x0 - 0.04) * j / n, z = za + (zb - za) * j / n; return [x, hoodY(H.pts, x) + 0.015, z]; };
      const a = P(k), c = P(k + 1);
      b.f([[a[0], a[1], a[2] - w], [c[0], c[1], c[2] - w], [c[0], c[1], c[2] + w], [a[0], a[1], a[2] + w]], RIBBON);
    }
  };
  if (i === 0) { strip(mid - H.hw, mid - 0.06, 0.035); strip(mid + H.hw, mid + 0.06, 0.035); }
  else strip(mid, mid, 0.03);
  // nœud au bout du capot : deux boucles et le cœur
  const xb = x1 - 0.02, yb = hoodY(H.pts, xb) + 0.03;
  for (const s of [-1, 1]) b.f([[xb, yb, mid], [xb - 0.05, yb + 0.12, mid + s * 0.16], [xb + 0.05, yb + 0.02, mid + s * 0.17]], RIBBON);
  b.f([[xb - 0.03, yb - 0.02, mid - 0.04], [xb + 0.03, yb - 0.02, mid - 0.04], [xb + 0.03, yb + 0.05, mid + 0.04], [xb - 0.03, yb + 0.05, mid + 0.04]], PINK);
  // bouquet (voiture des mariés) : touffe de fleurs roses et blanches au pied du pare-brise
  if (i === 0) for (let k = 0; k < 7; k++) {
    const a = k * 2.4, r = 0.07 + (k % 3) * 0.03, x = x0 + 0.18 + Math.cos(a) * r * 0.6, z = mid + Math.sin(a) * r, y = hoodY(H.pts, x) + 0.04 + (k % 2) * 0.04;
    b.f([[x - 0.04, y, z - 0.04], [x + 0.04, y, z - 0.04], [x + 0.04, y + 0.06, z + 0.04], [x - 0.04, y + 0.06, z + 0.04]], k % 2 ? '#ffffff' : PINK);
  }
  const m = b.mesh(); deco.set(i, m); return m;
}
/** Boîtes de conserve traînées derrière la voiture des mariés (local), sautillant selon t (s). */
export function cansMesh(t) {
  const b = builder(), S = OLDCARS.berline;
  [[-0.7, S.WID / 2 - 0.35], [-1.05, S.WID / 2 + 0.05], [-0.85, S.WID / 2 + 0.4]].forEach(([x, z], k) => {
    const hop = Math.max(0, Math.sin(t * 9 + k * 2.1)) * 0.06, y = 0.07 + hop;
    cylX(b, x - 0.09, x + 0.09, y, z, 0.065, 8, '#b8bec4', '#d8dcdf');
    tube(b, [-0.12, 0.33, S.WID / 2], [x + 0.09, y + 0.03, z], 0.012, '#e8e4da');
  });
  return b.mesh();
}
const pivotOf = (S) => [S.LEN / 2, 0, S.WID / 2];
/** Pose de la voiture i : centre (x, z), sens dir. */
export const weddingPose = (i, x, dir, z) => oldCarPose(WEDDING_CARS[i].style, x, dir, z);
/** Maillages de la voiture i à la pose p (décorations comprises ; boîtes de conserve pour la première). */
export function weddingMeshes(i, p, sunny, lite, t = 0) {
  const {style, color} = WEDDING_CARS[i], S = OLDCARS[style], out = [...oldCarMeshes(style, color, p, sunny, lite)];
  out.push(place(weddingDeco(i), p, pivotOf(S)));
  if (i === 0 && !lite) out.push(place(cansMesh(t), p, pivotOf(S)));
  return out;
}
// la mariée (voile, bouquet) et le marié (costume, nœud papillon), de profil vers +u, épaules en y0 (1 unité = 1 cm)
function paintCouple(g, x, y0) {
  // marié
  g.beginPath(); g.moveTo(x + 6, y0 + 34); g.quadraticCurveTo(x + 6, y0 + 2, x + 18, y0); g.lineTo(x + 30, y0 + 2); g.quadraticCurveTo(x + 38, y0 + 18, x + 38, y0 + 34); g.closePath(); fillC(g, '#22262e');
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + 24, y0); g.lineTo(x + 30, y0 + 2); g.lineTo(x + 27, y0 + 14); g.closePath(); g.fill();
  g.fillStyle = '#1a1a1a'; g.fillRect(x + 25, y0 + 1, 6, 3);
  ellipse(g, x + 24, y0 - 14, 10, 11, 0, '#e0ac85'); ellipse(g, x + 33, y0 - 14, 2.5, 3, 0, '#e0ac85');
  g.beginPath(); g.ellipse(x + 23, y0 - 19, 11, 7, 0, Math.PI, Math.PI * 2); fillC(g, '#3a2a1a');
  // mariée : robe, voile qui descend dans le dos, couronne de fleurs
  g.beginPath(); g.moveTo(x - 30, y0 + 34); g.quadraticCurveTo(x - 30, y0 + 2, x - 18, y0); g.lineTo(x - 6, y0 + 2); g.quadraticCurveTo(x + 2, y0 + 18, x + 2, y0 + 34); g.closePath(); fillC(g, '#fbfbf6');
  g.globalAlpha = 0.75; g.beginPath(); g.moveTo(x - 20, y0 - 26); g.quadraticCurveTo(x - 40, y0 - 4, x - 36, y0 + 34); g.lineTo(x - 22, y0 + 34); g.quadraticCurveTo(x - 24, y0 - 6, x - 10, y0 - 22); g.closePath(); fillC(g, '#ffffff'); g.globalAlpha = 1;
  ellipse(g, x - 12, y0 - 14, 9.5, 11, 0, '#f0c8a8'); ellipse(g, x - 3.5, y0 - 14, 2.4, 3, 0, '#f0c8a8');
  g.beginPath(); g.ellipse(x - 13, y0 - 19, 10.5, 7, 0, Math.PI, Math.PI * 2); fillC(g, '#c89a5a');
  for (let k = 0; k < 5; k++) ellipse(g, x - 21 + k * 4.5, y0 - 24 + Math.abs(k - 2), 2.2, 2.2, 0, k % 2 ? '#ffffff' : '#e87ab0');
  for (let k = 0; k < 5; k++) ellipse(g, x - 2 + (k % 3) * 3, y0 + 12 + Math.floor(k / 3) * 3, 2.4, 2.4, 0, k % 2 ? '#ffffff' : '#e87ab0');   // bouquet
}
/** Peintures tournées vers la caméra : chauffeur (oldCarDecals), mariés derrière la vitre arrière, plaque « JUST MARRIED ». */
export function weddingDecals(i, p, project, camF, camPos) {
  const {style, color} = WEDDING_CARS[i], S = OLDCARS[style], out = oldCarDecals(style, color, p, project, camF, camPos, i + 1);
  if (i !== 0) return out;
  const world = (pt) => oldCarWorld(style, p, pt), W = sideTowards(p, camPos) === 'W', zz = W ? S.WID - 0.1 + 0.014 : 0.1 - 0.014;
  const wx0 = 1.45, wx1 = 2.12, y0 = S.belt, y1 = 1.44, cx = (wx0 + wx1) / 2, hw = (wx1 - wx0) * 50, hh = (y1 - y0) * 50;
  out.push(decal(world, [cx, (y0 + y1) / 2, zz], [1, 0, 0], [0, -1, 0], [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]], project, camF, (g) => {
    g.save(); g.beginPath(); g.rect(-hw, -hh, 2 * hw, 2 * hh); g.clip();
    const gr = g.createLinearGradient(0, -hh, 0, hh); gr.addColorStop(0, '#6a8ea8'); gr.addColorStop(1, '#22384c'); g.fillStyle = gr; g.fillRect(-hw, -hh, 2 * hw, 2 * hh);
    paintCouple(g, -4, hh - 12);
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(-hw + 8, -hh); g.lineTo(-hw + 24, -hh); g.lineTo(-hw + 4, hh); g.lineTo(-hw - 12, hh); g.closePath(); g.fill();
    g.restore();
  }));
  if (!frontTowards(p, camPos)) {
    const d = decal(world, [-0.014, 0.49, S.WID / 2], [0, 0, -1], [0, -1, 0], [[-62, -12], [62, -12], [-62, 12], [62, 12]], project, camF, (g) => {
      g.fillStyle = '#ffffff'; g.fillRect(-60, -11, 120, 22); g.strokeStyle = PINK; g.lineWidth = 2; g.strokeRect(-58, -9, 116, 18);
      g.fillStyle = '#c2185b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 800 14px ${SANS}`; g.fillText('Just married', 0, 1, 108);
    });
    d.text = 'Just married'; out.push(d);
  }
  return out;
}
