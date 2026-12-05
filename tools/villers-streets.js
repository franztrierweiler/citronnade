// Conversion du plan des rues de Villers-sur-Mer (OpenStreetMap, export Overpass JSON avec « out geom ») en données du
// jeu : src/render/villers-streets.js (polylignes en mètres, repère du jeu). Données © contributeurs OpenStreetMap (ODbL).
//
// Usage : node tools/villers-streets.js <export.json> [sortie.js]
// Requête Overpass utilisée (ways highway, casino, église, dans la zone de Villers) :
//   [out:json];(way["highway"](49.300,-0.030,49.335,0.040);way["amenity"="casino"](49.300,-0.030,49.335,0.040);
//   way["amenity"="place_of_worship"](49.300,-0.030,49.335,0.040););out geom;
//
// Repère : coordonnées locales en mètres autour du casino (projection équirectangulaire), tournées pour que l'axe s suive la
// digue réelle (droite ajustée sur la Promenade Claude Lelouch et la Promenade de l'Europe), t vers la mer ; le reste de la
// courbure de la digue (parabole en s) est retiré de t, pour que la digue réelle tombe sur la digue droite du jeu.
// Jeu : x = s + X0 (centre du casino réel en CASINO.cx), z = PROM_Z + t − tref(s) (digue réelle au milieu de la promenade).
// Seules les rues de la ville du jeu sont gardées : x de TOWN.x0 à TOWN.x1, z de TOWN.front (bord de l'avenue du front de
// mer, dessinée par le décor) à TOWN.front − PLAIN (pied de la colline) ; tracés simplifiés (Douglas-Peucker) au demi-mètre.
// Calage : un point tombé sur le lot du casino ou du manoir du jeu (de CASINO.x0 à MANOR.x1, à moins de LOT_D mètres de
// l'avenue) passe au milieu de la rue entre les deux (STREET_X) : la rue réelle à l'est du casino (place du Lieutenant
// Fernand Fanneau) débouche à 7 m près au même endroit. Bande des villas du front de mer (de l'avenue à VILLA_Z) : un
// point de rue qui y tombe recule en VILLA_Z (rue Alfred Feine, parallèle à la digue derrière les villas réelles, passe
// derrière celles du jeu ; les rues qui débouchent sur l'avenue gardent leur bout au bord de l'avenue).
import { readFileSync, writeFileSync } from 'node:fs';
import { TOWN, PLAIN } from '../src/render/town.js';
import { CASINO } from '../src/render/casino.js';
import { MANOR } from '../src/render/manoir.js';

const PROM_Z = 4, TOL = 1.2, LOT_D = 26, STREET_X = 46, VILLA_Z = -36;
/** Types gardés : code, largeur de chaussée (m), trottoirs. */
export const KINDS = {
  primary:['P', 9, 1], secondary:['S', 8, 1], tertiary:['T', 7, 1], unclassified:['R', 6, 1], residential:['R', 6, 1],
  living_street:['L', 5, 0], pedestrian:['W', 6, 0],
};
const PROMENADES = /^Promenade (Claude Lelouch|de l'Europe)$/;

export function convert(osm) {
  const els = osm.elements;
  const casino = els.find((e) => e.tags && e.tags.amenity === 'casino');
  const church = els.find((e) => e.tags && /Saint-Martin/.test(e.tags.name || ''));
  const mean = (g) => g.reduce((a, p) => [a[0] + p.lat / g.length, a[1] + p.lon / g.length], [0, 0]);
  const [lat0, lon0] = mean(casino.geometry.slice(0, -1));
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
  const local = (p) => [(p.lon - lon0) * kx, (p.lat - lat0) * ky];
  // axe de la digue : droite des moindres carrés sur les promenades
  const prom = els.filter((e) => PROMENADES.test(e.tags.name || '')).flatMap((e) => e.geometry.map(local));
  const n = prom.length, mx = prom.reduce((a, p) => a + p[0], 0) / n, my = prom.reduce((a, p) => a + p[1], 0) / n;
  let sxx = 0, sxy = 0; for (const [x, y] of prom) { sxx += (x - mx) ** 2; sxy += (x - mx) * (y - my); }
  const angle = Math.atan2(sxy, sxx), c = Math.cos(angle), s = Math.sin(angle);
  const rot = ([x, y]) => [x * c + y * s, -x * s + y * c];
  // courbure résiduelle : t = a + b s + q s² ajustée sur les promenades
  const P = prom.map(rot), S = [0, 0, 0, 0, 0], R = [0, 0, 0];
  for (const [u, t] of P) { for (let k = 0; k < 5; k++) S[k] += u ** k; for (let k = 0; k < 3; k++) R[k] += t * u ** k; }
  const coef = solve3([[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]], R);
  const proj = {lat0, lon0, kx, ky, angle, coef, X0:0, Z0:PROM_Z};
  proj.X0 = CASINO.cx; // centre du casino réel (origine du repère local) en CASINO.cx
  const toGame = (p) => gameOf(proj, p.lat, p.lon);
  const ways = [];
  for (const e of els) {
    const k = e.tags && KINDS[e.tags.highway];
    if (!k || e.tags.area === 'yes') continue;
    const lot = ([x, z]) => (x > CASINO.x0 && x < MANOR.x1 && z > TOWN.front - LOT_D ? [STREET_X, z] : [x, z]);
    for (const part of clip(e.geometry.map(toGame).map(lot))) {
      const band = part.map(([x, z]) => (z < TOWN.front - 0.01 && z > VILLA_Z ? [x, VILLA_Z] : [x, z]));
      const pts = dp(band, TOL).map(([x, z]) => [Math.round(x * 2) / 2, Math.round(z * 2) / 2]);
      if (pts.length < 2 || len(pts) < 4) continue;
      ways.push({k:k[0], w:k[1], side:k[2], name:e.tags.name || '', pts});
    }
  }
  return {proj, ways, casino:toGame({lat:lat0, lon:lon0}), church:church && toGame(Object.fromEntries(['lat', 'lon'].map((q, i) => [q, mean(church.geometry)[i]]))),
    promenade:els.filter((e) => PROMENADES.test(e.tags.name || '')).flatMap((e) => e.geometry.filter((_, i) => i % 4 === 0)).map((p) => [+p.lat.toFixed(7), +p.lon.toFixed(7)])};
}
/** Coordonnées du jeu [x, z] d'un point (lat, lon) selon la projection proj (voir l'en-tête). */
export function gameOf(proj, lat, lon) {
  const x = (lon - proj.lon0) * proj.kx, y = (lat - proj.lat0) * proj.ky, c = Math.cos(proj.angle), s = Math.sin(proj.angle);
  const u = x * c + y * s, t = -x * s + y * c, [a, b, q] = proj.coef;
  return [u + proj.X0, proj.Z0 + t - (a + b * u + q * u * u)];
}
function solve3(A, b) {
  const M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < 3; i++) {
    let p = i; for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let k = i; k < 4; k++) M[r][k] -= f * M[i][k]; }
  }
  return M.map((r, i) => r[3] / r[i]);
}
const len = (pts) => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
// découpe d'une polyligne au rectangle de la ville (Liang-Barsky par segment, morceaux recollés)
const BOX = {x0:TOWN.x0, x1:TOWN.x1, z0:TOWN.front - PLAIN + 2, z1:TOWN.front};
function clip(pts) {
  const out = []; let cur = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = clipSeg(pts[i], pts[i + 1]);
    if (!seg) { cur = null; continue; }
    const [a, b] = seg;
    if (!cur || Math.hypot(cur[cur.length - 1][0] - a[0], cur[cur.length - 1][1] - a[1]) > 1e-6) { cur = [a]; out.push(cur); }
    cur.push(b);
    if (b !== pts[i + 1]) cur = null;
  }
  return out;
}
function clipSeg(p, q) {
  let t0 = 0, t1 = 1; const dx = q[0] - p[0], dz = q[1] - p[1];
  for (const [pp, qq] of [[-dx, p[0] - BOX.x0], [dx, BOX.x1 - p[0]], [-dz, p[1] - BOX.z0], [dz, BOX.z1 - p[1]]]) {
    if (pp === 0) { if (qq < 0) return null; continue; }
    const r = qq / pp;
    if (pp < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  const at = (t) => (t === 0 ? p : t === 1 ? q : [p[0] + dx * t, p[1] + dz * t]);
  return [at(t0), at(t1)];
}
// simplification de Douglas-Peucker (tolérance tol mètres)
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  let im = 0, dm = -1;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((pts[i][0] - a[0]) * dz - (pts[i][1] - a[1]) * dx) / l; if (d > dm) { dm = d; im = i; } }
  if (dm <= tol) return [a, b];
  return [...dp(pts.slice(0, im + 1), tol).slice(0, -1), ...dp(pts.slice(im), tol)];
}

export function moduleText(r, stamp) {
  const p = r.proj, f = (v) => +v.toFixed(9);
  const rows = r.ways.map((w) => '[' + JSON.stringify(w.k) + ',' + JSON.stringify(w.name) + ',' + w.pts.flat().join(',') + ']');
  return `// Plan des rues de Villers-sur-Mer (Calvados) dans le repère du jeu : données © contributeurs OpenStreetMap, sous licence
// ODbL (https://www.openstreetmap.org/copyright). Extrait Overpass du ${stamp}, converti par tools/villers-streets.js
// (ne pas modifier à la main) : rues de la ville du jeu (x de ${TOWN.x0} à ${TOWN.x1}, z de ${TOWN.front} à ${TOWN.front - PLAIN + 2}), tracés
// simplifiés au demi-mètre près. Ligne : [type, nom, x0, z0, x1, z1, …] ; types : P principale, S secondaire,
// T tertiaire, R résidentielle, L zone de rencontre, W piétonne.
/** Projection (lat, lon) -> (x, z) du jeu : voir tools/villers-streets.js (gameOf). */
export const PROJ = ${JSON.stringify({lat0:f(p.lat0), lon0:f(p.lon0), kx:+p.kx.toFixed(3), ky:p.ky, angle:f(p.angle), coef:p.coef.map((v) => +v.toPrecision(9)), X0:p.X0, Z0:p.Z0})};
/** Repères de contrôle (lat, lon) : centre du casino, église Saint-Martin, nœuds des promenades de la digue. */
export const REF = ${JSON.stringify({casino:[f(p.lat0), f(p.lon0)], church:r.churchLL, promenade:r.promenade})};
/** Largeur de chaussée (m) et trottoirs (1 : oui) par type. */
export const KIND = {P:[9, 1], S:[8, 1], T:[7, 1], R:[6, 1], L:[5, 0], W:[6, 0]};
export const STREETS = [
${rows.join(',\n')},
];
`;
}

if (process.argv[1] && process.argv[1].endsWith('villers-streets.js') && process.argv[2]) {
  const osm = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const r = convert(osm);
  const ch = osm.elements.find((e) => e.tags && /Saint-Martin/.test(e.tags.name || ''));
  r.churchLL = ch ? [+(ch.geometry.reduce((a, q) => a + q.lat, 0) / ch.geometry.length).toFixed(7), +(ch.geometry.reduce((a, q) => a + q.lon, 0) / ch.geometry.length).toFixed(7)] : null;
  const stamp = (osm.osm3s && osm.osm3s.timestamp_osm_base || '').slice(0, 10);
  const out = process.argv[3] || new URL('../src/render/villers-streets.js', import.meta.url);
  const txt = moduleText(r, stamp);
  writeFileSync(out, txt);
  console.log(`${r.ways.length} tracés, ${r.ways.reduce((a, w) => a + w.pts.length, 0)} points, ${txt.length} octets ; casino ${r.casino.map((v) => v.toFixed(1))}, église ${r.church && r.church.map((v) => v.toFixed(1))}, angle ${(r.proj.angle * 180 / Math.PI).toFixed(1)}°`);
}
