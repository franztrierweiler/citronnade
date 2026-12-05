// Voitures anciennes du rallye (n° 239, events-town.js) en 3D, au niveau de la camionnette Colibri (colibri.js) : cabriolet
// des années trente (ailes enveloppantes et marchepieds, roues à rayons, roue de secours, calandre chromée, pare-brise
// rabattable, intérieur cuir), berline des années cinquante (caisse ponton, pavillon arrondi, vitres, chromes) et petite
// voiture ronde à capote (capot nervuré, phares sur tiges). Sans marque. Roues qui tournent, phares, pare-chocs, ombre ;
// conducteur peint derrière la vitre de portière et le pare-brise, ou assis dans le cabriolet (vehicle-kit.js).
// Le camion à tôle ondulée du défilé est celui de M. Ranvel (truck.js), repeint, sans inscription.
// Pur : maillages au format du moteur, sans les globaux des moteurs (sauf le camion, qui lit T.box et T.prism).
// Repère local : avant vers +x (de 0 à LEN), flancs en z = 0 et z = WID, conducteur côté z = WID (comme colibri.js).
import { builder, box, GLASS } from './mesh-kit.js';
import { vehiclePose, placePt, posedMeshes, faceArea, sideTowards, frontTowards, prismZ, sideTiles, inner, archBottom, cylX, carWheel,
  groundShadow, decal, driverSide, driverFront, ellipse } from './vehicle-kit.js';
import { vanModel } from './truck.js';

const BODY = 'BODY', CHROME = '#d9dde0', DARK = '#1c1f23', WELL = '#15171a', LAMP = '#fff6d2', RED = '#c0281e', CREAM = '#efe6cf';
/** Gabarits : longueur, largeur, rayon des roues, essieux, hauteur de la ceinture (sous les vitres), voie (z des roues). */
export const OLDCARS = {
  roadster:{LEN:4.3, WID:1.7, wr:0.38, rx:0.95, fx:3.45, belt:0.98},
  berline:{LEN:4.4, WID:1.68, wr:0.32, rx:0.95, fx:3.5, belt:0.95},
  deuche:{LEN:3.85, WID:1.48, wr:0.3, rx:0.62, fx:3.0, belt:0.95},
  van:{LEN:4.35, WID:2, wr:0.33, rx:1.05, fx:3.62, belt:1.42},
};
export const OLDCAR_STYLES = Object.keys(OLDCARS);
const DRIVERS = [{shirt:'#5a3a24', skin:'#e0ac85', cap:'#3a3a3a', scarf:'#e8e0c8'}, {shirt:'#2b4a7a', skin:'#c99a78', hair:'#2a1a10'},
  {shirt:'#7a2a2a', skin:'#f0c8a8', hair:'#c8a060'}, {shirt:'#3a5a3a', skin:'#d8a880', hair:'#6a6a6a'}];

// ---------- cabriolet des années trente ----------
function roadster(b, S, parts) {
  const {LEN, WID, wr, rx, fx} = S, bz0 = 0.3, bz1 = WID - 0.3, ci0 = inner(b, bz0, 0.01), ci1 = inner(b, bz1, -0.01);
  // caisse étroite entre les ailes : malle arrondie, baquet ouvert, capot long ; dessous à hauteur des marchepieds
  const top = [[0.1, 0.5], [0.04, 0.72], [0.16, 0.9], [0.45, 0.97], [0.95, 0.98], [1.0, 0.98], [2.05, 0.98], [2.12, 1.04], [2.35, 1.06], [3.9, 1.04], [3.98, 1.0], [3.98, 0.5]];
  const cockpit = (k) => top[k][0] >= 1.0 - 1e-9 && top[k + 1]?.[0] <= 2.05 + 1e-9;
  prismZ(b, top, bz0, bz1, (k) => (k === top.length - 1 ? DARK : cockpit(k) ? '#3a2416' : BODY));
  for (const [zz, ci] of [[bz0, ci0], [bz1, ci1]]) parts.flankTiles += sideTiles(b, top, [[0, 0.98, BODY], [0.98, 2.1, BODY], [2.1, 4, BODY]], zz, ci);
  // filet chromé le long de la caisse, poignée de portière
  for (const zz of [bz0 - 0.012, bz1]) box(b, [0.3, 0.84, zz], [3.95, 0.87, zz + 0.012], CHROME, {bottom:true});
  // ailes enveloppantes et marchepieds : un seul profil de chaque côté (bande au-dessus des roues, planche entre elles)
  const Ro = wr + 0.13, Ri = wr + 0.05, arc = (ax, r, a0, a1, n) => Array.from({length:n + 1}, (_, k) => { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; return [ax + r * Math.cos(a), wr + r * Math.sin(a)]; });
  const outer = [...arc(rx, Ro, 175, 40, 6), [rx + 0.6, 0.55], [fx - 0.75, 0.55], ...arc(fx, Ro, 140, 5, 7), [fx + Ro + 0.08, wr - 0.02]];
  const innerC = [[fx + Ri + 0.06, wr - 0.02], ...arc(fx, Ri, 5, 140, 7), [fx - 0.75, 0.47], [rx + 0.6, 0.47], ...arc(rx, Ri, 40, 175, 6)];
  const fender = [...outer, ...innerC];
  for (const [za, zb] of [[0, bz0], [bz1, WID]]) { prismZ(b, fender, za, zb, (k) => (k >= outer.length - 1 && k < fender.length - 1 ? '#2a2a2a' : BODY), BODY); parts.fenders++; }
  for (const [za, zb] of [[0.02, bz0 - 0.02], [bz1 + 0.02, WID - 0.02]]) for (let x = rx + 0.75; x < fx - 0.8; x += 0.16) box(b, [x, 0.55, za], [x + 0.08, 0.565, zb], '#2a2a2a', {bottom:true}); // caoutchouc du marchepied
  // calandre : cadre chromé, grille sombre à barreaux, bouchon de radiateur
  box(b, [3.98, 0.5, 0.55], [4.12, 1.1, WID - 0.55], CHROME);
  box(b, [4.12, 0.56, 0.6], [4.13, 1.04, WID - 0.6], DARK, {back:true, bottom:true});
  for (let z = 0.64; z < WID - 0.62; z += 0.07) box(b, [4.13, 0.57, z], [4.14, 1.03, z + 0.025], '#9aa0a6', {back:true, bottom:true});
  cylX(b, 4.0, 4.06, 1.14, WID / 2, 0.035, 6, CHROME);
  // phares en obus sur leur barre, entre ailes et calandre
  box(b, [3.82, 0.92, 0.3], [3.86, 0.95, WID - 0.3], CHROME);
  for (const zz of [0.38, WID - 0.38]) { cylX(b, 3.72, 3.98, 1.05, zz, 0.12, 10, CHROME, LAMP, true); parts.headlights++; }
  // pare-chocs à lames, feux arrière, roue de secours sur la malle
  box(b, [4.16, 0.42, 0.1], [4.24, 0.5, WID - 0.1], CHROME); box(b, [-0.12, 0.42, 0.1], [-0.04, 0.5, WID - 0.1], CHROME);
  for (const zz of [0.42, WID - 0.5]) box(b, [-0.01, 0.6, zz], [0.04, 0.68, zz + 0.08], RED);
  cylX(b, -0.24, -0.04, 0.78, WID / 2, wr, 12, '#1d1d20', '#25262b');
  cylX(b, -0.26, -0.24, 0.78, WID / 2, wr * 0.55, 10, CHROME, CHROME);
  // pare-brise rabattable : cadre chromé et vitre ; intérieur : dossier de cuir, volant
  const wx0 = 2.12, wx1 = 2.2, wy0 = 1.05, wy1 = 1.44;
  b.f([[wx0, wy0, 0.42], [wx0, wy0, WID - 0.42], [wx1, wy1, WID - 0.42], [wx1, wy1, 0.42]], GLASS);
  for (const zz of [0.38, WID - 0.42]) box(b, [wx0 - 0.02, wy0, zz], [wx1 + 0.01, wy1 + 0.02, zz + 0.04], CHROME);
  box(b, [wx1 - 0.02, wy1, 0.38], [wx1 + 0.02, wy1 + 0.03, WID - 0.38], CHROME);
  box(b, [1.02, 0.98, bz0 + 0.04], [1.24, 1.42, bz1 - 0.04], '#6b3a22', {bottom:true});
  box(b, [1.24, 0.98, bz0 + 0.04], [1.6, 1.08, bz1 - 0.04], '#7a4428', {bottom:true});
  const sw = (a) => [1.88, 1.22 + 0.17 * Math.sin(a), WID - 0.5 + 0.17 * Math.cos(a)];
  b.f(Array.from({length:8}, (_, k) => sw(k * Math.PI / 4)), '#1a1a1a');
  // fond sombre sous la caisse
  box(b, [0.3, 0.3, bz0 + 0.1], [3.7, 0.5, bz1 - 0.1], '#2a2d31', {top:true, bottom:true});
  return {wheel:{spokes:9, rim:CREAM, hole:'#2a2a2a', hub:CHROME, rimR:wr * 0.72, hubR:wr * 0.2}, track:[[-0.0, 0.24], [WID, WID - 0.24]]};
}

// ---------- berline des années cinquante ----------
function berline(b, S, parts) {
  const {LEN, WID, wr, rx, fx, belt} = S, sill = 0.36, Ra = wr + 0.06;
  const top = [[0, 0.62], [0.04, 0.76], [0.3, 0.86], [0.85, belt], [1.0, belt], [3.08, belt], [3.6, 0.92], [4.1, 0.85], [4.32, 0.74], [LEN, 0.56], [LEN, sill]];
  const side = [[0, sill], ...top, ...archBottom(fx, wr, Ra, sill), ...archBottom(rx, wr, Ra, sill)];
  const under = (k) => k >= 4 && k < 5;           // dessus de caisse sous l'habitacle (caché par lui, sauf les rebords)
  prismZ(b, top.concat([[0, sill]]), 0, WID, (k) => (under(k) ? [[0, 0.1, BODY], [WID - 0.1, WID, BODY]] : k === top.length - 1 ? null : BODY));
  const ci0 = inner(b, 0, 0.01), ciW = inner(b, WID, -0.01);
  for (const [zz, ci] of [[0, ci0], [WID, ciW]]) parts.flankTiles += sideTiles(b, side, [[0, 1.2, BODY], [1.2, 2.3, BODY], [2.3, 3.2, BODY], [3.2, LEN, BODY]], zz, ci);
  // habitacle : pavillon arrondi, vitres et montants, lunette arrière, pare-brise
  const ins = 0.1, cab = [[0.98, belt], [1.25, 1.3], [1.55, 1.47], [1.85, 1.52], [2.6, 1.52], [2.85, 1.45], [3.08, belt]];
  const glass3 = [[ins, ins + 0.08, BODY], [ins + 0.08, WID - ins - 0.08, GLASS], [WID - ins - 0.08, WID - ins, BODY]];
  prismZ(b, cab, ins, WID - ins, (k) => (k === 0 || k === 1 ? glass3 : k === 5 ? glass3 : k === cab.length - 1 ? null : BODY));
  const cuts = [[0.9, 1.45, BODY], [1.45, 2.12, GLASS], [2.12, 2.22, BODY], [2.22, 2.86, GLASS], [2.86, 3.1, BODY]];
  for (const [zz, dz] of [[ins, 0.01], [WID - ins, -0.01]]) parts.flankTiles += sideTiles(b, cab, cuts, zz, inner(b, zz, dz));
  // chromes : jonc de flanc, entourage de vitres (bas), poignées
  for (const zz of [-0.012, WID]) { box(b, [0.25, 0.7, zz], [4.2, 0.725, zz + 0.012], CHROME, {bottom:true});
    for (const x of [1.6, 2.75]) box(b, [x, 0.86, zz + (zz < 0 ? -0.01 : 0.012)], [x + 0.12, 0.885, zz + (zz < 0 ? 0.002 : 0.024)], CHROME, {bottom:true}); }
  // calandre chromée à barres horizontales, phares ronds dans les ailes, clignotants
  box(b, [LEN - 0.04, 0.42, 0.42], [LEN + 0.02, 0.72, WID - 0.42], DARK, {back:true});
  for (let y = 0.45; y < 0.7; y += 0.06) { box(b, [LEN + 0.02, y, 0.42], [LEN + 0.04, y + 0.025, WID - 0.42], CHROME, {back:true}); parts.grille = (parts.grille || 0) + 1; }
  for (const zz of [0.24, WID - 0.24]) { cylX(b, LEN - 0.1, LEN + 0.03, 0.66, zz, 0.11, 10, CHROME, LAMP, true); parts.headlights++; }
  // pare-chocs, butoirs, feux arrière
  box(b, [LEN, 0.3, -0.03], [LEN + 0.12, 0.42, WID + 0.03], CHROME); box(b, [-0.12, 0.3, -0.03], [0.02, 0.42, WID + 0.03], CHROME);
  for (const zz of [0.6, WID - 0.7]) box(b, [LEN + 0.12, 0.3, zz], [LEN + 0.2, 0.46, zz + 0.1], CHROME);
  for (const zz of [0.08, WID - 0.2]) b.faces.push({...{i:[[-0.005, 0.62, zz], [-0.005, 0.62, zz + 0.12], [-0.005, 0.76, zz + 0.12], [-0.005, 0.76, zz]].map(b.v), c:RED, e:true}, ci:b.v([0.2, 0.7, zz + 0.06])});
  // passages de roue sombres, dessous
  for (const ax of [rx, fx]) for (const zi of [0.2, WID - 0.2]) b.f([[ax - Ra, 0.12, zi], [ax + Ra, 0.12, zi], [ax + Ra, 0.75, zi], [ax - Ra, 0.75, zi]], WELL);
  box(b, [0.3, 0.2, 0.25], [LEN - 0.3, sill, WID - 0.25], '#2a2d31', {top:true, bottom:true});
  // rétroviseur
  box(b, [3.0, belt, WID], [3.06, belt + 0.12, WID + 0.12], CHROME); parts.mirrors++;
  return {wheel:{white:true, rim:'#e3e6e8', hole:'#9aa0a6', hub:CHROME, spokes:4}, track:[[-0.02, 0.2], [WID + 0.02, WID - 0.2]],
    window:{x0:2.22, x1:2.86, y0:belt, y1:1.47}, shield:{a:[2.85, 1.45], b:[3.08, belt], z0:ins + 0.08, z1:WID - ins - 0.08}};
}

// ---------- petite voiture ronde à capote ----------
function deuche(b, S, parts) {
  const {LEN, WID, wr, rx, fx, belt} = S, sill = 0.36, Ra = wr + 0.07;
  const top = [[0, 0.6], [0.08, 0.84], [0.32, belt], [0.45, belt], [2.55, belt], [2.62, 0.98], [3.1, 0.9], [3.52, 0.76], [3.75, 0.6], [LEN, 0.44], [LEN, sill]];
  const side = [[0, sill], ...top, ...archBottom(fx, wr, Ra, sill), ...archBottom(rx, wr, Ra, sill)];
  prismZ(b, top.concat([[0, sill]]), 0, WID, (k) => (k === 3 ? [[0, 0.08, BODY], [WID - 0.08, WID, BODY]] : k === top.length - 1 ? null : BODY));
  for (const [zz, dz] of [[0, 0.01], [WID, -0.01]]) parts.flankTiles += sideTiles(b, side, [[0, 1.0, BODY], [1.0, 2.0, BODY], [2.0, LEN, BODY]], zz, inner(b, zz, dz));
  // ailes avant bombées, détachées de la caisse, et ailes arrière (jupes) d'un ton plus sombre
  const arc = (ax, r, a0, a1, n) => Array.from({length:n + 1}, (_, k) => { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; return [ax + r * Math.cos(a), wr + r * Math.sin(a)]; });
  const fF = [...arc(fx, Ra + 0.08, 165, 15, 7), ...arc(fx, Ra - 0.01, 15, 165, 7)];
  for (const [za, zb] of [[-0.06, 0.04], [WID - 0.04, WID + 0.06]]) { prismZ(b, fF, za, zb, BODY, BODY); parts.fenders++; }
  // habitacle haut et rond, capote de toile roulée, vitres
  const ins = 0.07, cab = [[0.45, belt], [0.58, 1.3], [0.9, 1.52], [1.9, 1.56], [2.25, 1.48], [2.55, belt]];
  const glass3 = [[ins, ins + 0.07, BODY], [ins + 0.07, WID - ins - 0.07, GLASS], [WID - ins - 0.07, WID - ins, BODY]];
  prismZ(b, cab, ins, WID - ins, (k) => (k === 4 ? glass3 : k === 2 ? [[ins, ins + 0.07, BODY], [ins + 0.07, WID - ins - 0.07, '#4e535a'], [WID - ins - 0.07, WID - ins, BODY]]
    : k === 1 ? glass3 : k === cab.length - 1 ? null : BODY));
  const cuts = [[0.4, 0.75, BODY], [0.75, 1.5, GLASS], [1.5, 1.6, BODY], [1.6, 2.24, GLASS], [2.24, 2.6, BODY]];
  for (const [zz, dz] of [[ins, 0.01], [WID - ins, -0.01]]) parts.flankTiles += sideTiles(b, cab, cuts, zz, inner(b, zz, dz));
  box(b, [0.85, 1.52, 0.2], [1.05, 1.62, WID - 0.2], '#4e535a', {bottom:true});                     // capote roulée
  // capot nervuré, calandre à chevrons (sans logo), phares sur tiges
  for (const zr of [0.35, 0.55, WID - 0.55, WID - 0.35]) box(b, [2.7, 0.95, zr], [3.45, 0.985, zr + 0.03], BODY, {bottom:true});
  box(b, [LEN - 0.02, 0.42, 0.42], [LEN + 0.01, 0.62, WID - 0.42], DARK, {back:true});
  for (let y = 0.45; y < 0.6; y += 0.05) box(b, [LEN + 0.01, y, 0.44], [LEN + 0.025, y + 0.02, WID - 0.44], '#9aa0a6', {back:true});
  for (const zz of [0.32, WID - 0.32]) { box(b, [3.28, 0.86, zz - 0.015], [3.31, 1.0, zz + 0.015], DARK); cylX(b, 3.2, 3.42, 1.06, zz, 0.09, 10, BODY, LAMP, true); parts.headlights++; }
  box(b, [LEN, 0.3, 0.05], [LEN + 0.08, 0.38, WID - 0.05], CHROME); box(b, [-0.08, 0.3, 0.05], [0.0, 0.38, WID - 0.05], CHROME);
  for (const zz of [0.12, WID - 0.22]) box(b, [-0.02, 0.62, zz], [0.02, 0.7, zz + 0.1], RED);
  for (const ax of [rx, fx]) for (const zi of [0.18, WID - 0.18]) b.f([[ax - Ra, 0.1, zi], [ax + Ra, 0.1, zi], [ax + Ra, 0.72, zi], [ax - Ra, 0.72, zi]], WELL);
  box(b, [0.3, 0.18, 0.22], [LEN - 0.3, sill, WID - 0.22], '#2a2d31', {top:true, bottom:true});
  return {wheel:{rim:BODY, hole:'#d8dce0', hub:CHROME, spokes:3, rimR:wr * 0.62}, track:[[-0.02, 0.16], [WID + 0.02, WID - 0.16]],
    window:{x0:1.6, x1:2.24, y0:belt, y1:1.48}, shield:{a:[2.25, 1.48], b:[2.55, belt], z0:ins + 0.07, z1:WID - ins - 0.07}};
}

const BUILD = {roadster, berline, deuche};
const models = new Map();
const recolor = (m, color) => ({verts:m.verts, faces:m.faces.map((f) => (f.c === BODY ? {...f, c:color} : f))});
/** Maquette d'une voiture (style, couleur) dans son repère local : {body, wheels:[{tyre, rim, cx, cy}], shadow, parts, info}. */
export function oldCarModel(style, color) {
  const key = style + color;
  if (models.has(key)) return models.get(key);
  const S = OLDCARS[style], b = builder(), parts = {flankTiles:0, fenders:0, headlights:0, mirrors:0, wheels:0};
  const info = BUILD[style](b, S, parts), wheels = [];
  const wo = {...info.wheel, rim:info.wheel.rim === BODY ? color : info.wheel.rim};
  for (const wx of [S.rx, S.fx]) for (const [zo, zi] of info.track) { wheels.push(carWheel(wx, S.wr, zo, zi, wo)); parts.wheels++; }
  const K = {body:recolor(b.mesh(), color), wheels, shadow:groundShadow(-0.25, S.LEN + 0.25, -0.12, S.WID + 0.12), parts, info};
  models.set(key, K);
  return K;
}
const pivotOf = (S) => [S.LEN / 2, 0, S.WID / 2];
/** Pose d'une voiture : centre (x, z), sens de marche dir. */
export const oldCarPose = (style, x, dir, z) => vehiclePose(x, dir, z, OLDCARS[style].wr);
/** Point local → monde. */
export const oldCarWorld = (style, p, pt) => placePt(p, pivotOf(OLDCARS[style]), pt);

// camion à tôle ondulée de M. Ranvel (truck.js), volet de l'étal repeint dans le gris de la caisse
const VAN_TINT = {'#2e9d5a':'#8f938e', '#24804a':'#7f837e'};
// maquette fondue une fois en quelques maillages de moins de 380 faces (au lieu de ~260 pavés placés et reteints à chaque image),
// allégée au loin ; poses en cache comme les autres voitures (posedMeshes)
let vanK = null;
const VAN_CHUNK = 380, vanThin = (m, min) => ({verts:m.verts, faces:m.faces.filter((f) => f.e || faceArea(m, f) >= min)});
function vanOf(p, sunny, lite) {
  if (typeof T === 'undefined') return [];
  if (!vanK) {
    const c = vanModel(), tint = (m) => ({...m, faces:m.faces.map((f) => (VAN_TINT[f.c] ? {...f, c:VAN_TINT[f.c]} : f))}), parts = [], cur = [];
    let n = 0;
    for (const m of [...c.body, ...c.shut, ...c.rearOff]) { if (n + m.faces.length > VAN_CHUNK && cur.length) { parts.push(T.merge(...cur)); cur.length = 0; n = 0; } cur.push(tint(m)); n += m.faces.length; }
    if (cur.length) parts.push(T.merge(...cur));
    const level = (min) => ({body:{verts:[], faces:[]}, wheels:parts.map((m) => ({tyre:min ? vanThin(m, min) : m, rim:{verts:[], faces:[]}, cx:0, cy:0})), shadow:c.shadow.length ? T.merge(...c.shadow) : null});
    vanK = [level(0), level(0.01), level(0.1)];
  }
  const posed = posedMeshes(vanK[lite === 2 ? 2 : lite ? 1 : 0], {...p, roll:0}, VAN_PIVOT, sunny);
  let out = vanPosed.get(posed);
  if (!out) vanPosed.set(posed, out = posed.filter((m) => m.faces.length)); // sans les maillages vides (caisse et jantes)
  return out;
}
const vanPosed = new WeakMap();
const VAN_PIVOT = [2.2, 0, 1]; // centre du camion (truck.js)
/** Au-delà de OLDCAR_FAR mètres de la caméra, maquette du très lointain (lite = 2) : grandes faces seules, roues sans jante. */
export const OLDCAR_FAR = 36;
const EMPTY = {verts:[], faces:[]};
function farModel(K, min) {
  return K.far || (K.far = {body:{verts:K.body.verts, faces:K.body.faces.filter((f) => f.e || faceArea(K.body, f) >= min)},
    wheels:K.wheels.map((w) => { const l = w.lite ? w.lite() : w; return {tyre:l.tyre, rim:EMPTY, cx:l.cx, cy:l.cy}; }), shadow:K.shadow});
}
/** Maillages d'une voiture à la pose p (ombre si soleil ; lite : maquette allégée du lointain, 2 : du très lointain). */
export function oldCarMeshes(style, color, p, sunny, lite = false) {
  if (style === 'van') return vanOf(p, sunny, lite);
  const K = oldCarModel(style, color);
  return lite === 2 ? posedMeshes(farModel(K, 0.06), p, pivotOf(OLDCARS[style]), sunny) : posedMeshes(K, p, pivotOf(OLDCARS[style]), sunny, lite);
}

/** Peintures tournées vers la caméra : conducteur derrière la vitre de portière (ou assis dans le cabriolet) et pare-brise.
 *  k : numéro de la voiture (tenue du conducteur). */
export function oldCarDecals(style, color, p, project, camF, camPos, k = 0) {
  const S = OLDCARS[style], look = DRIVERS[k % DRIVERS.length], world = (pt) => oldCarWorld(style, p, pt), side = sideTowards(p, camPos), out = [];
  const D = [0, -1, 0];
  if (style === 'roadster') { // conducteur assis, peint dans le plan de son siège ; seulement au-dessus de la caisse
    const zz = S.WID - 0.5, O = [1.6, 0.98, zz];
    out.push(decal(world, O, [1, 0, 0], D, [[-60, -70], [60, -70], [-60, 0], [60, 0]], project, camF, (g) => {
      g.save(); g.beginPath(); g.rect(-80, -90, 160, 90); g.clip(); driverSide(g, -14, -36, look); g.restore(); }));
    return out;
  }
  if (style === 'van') { // portière de la cabine du camion (truck.js : vitre de x 3,1 à 3,53, y 1,45 à 2,12)
    const zz = side === 'W' ? S.WID + 0.012 : -0.012, VP = [2.2, 0, 1], vw = (pt) => placePt({...p}, VP, pt);
    out.push(decal(vw, [3.3, 1.8, zz], [1, 0, 0], D, [[-20, -32], [23, -32], [-20, 35], [23, 35]], project, camF, (g) => {
      g.save(); g.beginPath(); g.rect(-20, -32, 43, 67); g.clip(); g.fillStyle = 'rgba(34,56,76,0.55)'; g.fillRect(-20, -32, 43, 67);
      driverSide(g, 0, 4, look); g.restore(); }));
    return out;
  }
  const w = oldCarModel(style, color).info.window, zz = side === 'W' ? S.WID - 0.1 + 0.012 : 0.1 - 0.012, cx = (w.x0 + w.x1) / 2;
  out.push(decal(world, [cx, w.y1, zz], [1, 0, 0], D, [[-40, 0], [40, 0], [-40, 60], [40, 60]], project, camF, (g) => {
    const X = (x) => (x - cx) * 100, Y = (y) => (w.y1 - y) * 100;
    g.save(); g.beginPath(); g.rect(X(w.x0), 0, X(w.x1) - X(w.x0), Y(w.y0)); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, Y(w.y0)); gr.addColorStop(0, '#5f84a0'); gr.addColorStop(1, '#22384c');
    g.fillStyle = gr; g.fillRect(X(w.x0), 0, X(w.x1) - X(w.x0), Y(w.y0));
    if (side === 'W') { g.globalAlpha = 0.9; driverSide(g, X(cx - 0.05), Y(w.y0) - 12, look); g.globalAlpha = 1; }
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(X(w.x0) + 8, 0); g.lineTo(X(w.x0) + 22, 0); g.lineTo(X(w.x0) + 4, Y(w.y0)); g.lineTo(X(w.x0) - 10, Y(w.y0)); g.closePath(); g.fill();
    g.restore();
  }));
  if (frontTowards(p, camPos)) { // pare-brise : reflet, tableau de bord, conducteur côté z = WID
    const {a, b, z0, z1} = oldCarModel(style, color).info.shield, L = Math.hypot(b[0] - a[0], b[1] - a[1]), dn = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, 0], nrm = [-dn[1], dn[0], 0];
    const O = [(a[0] + b[0]) / 2 + nrm[0] * 0.012, (a[1] + b[1]) / 2 + nrm[1] * 0.012, (z0 + z1) / 2], hw = (z1 - z0) * 50, hs = L * 50;
    out.push(decal(world, O, [0, 0, 1], dn, [[-hw, -hs], [hw, -hs], [-hw, hs], [hw, hs]], project, camF, (g) => {
      g.save(); g.beginPath(); g.rect(-hw, -hs, 2 * hw, 2 * hs); g.clip();
      const gr = g.createLinearGradient(0, -hs, 0, hs); gr.addColorStop(0, '#6d93b0'); gr.addColorStop(1, '#203446'); g.fillStyle = gr; g.fillRect(-hw, -hs, 2 * hw, 2 * hs);
      g.globalAlpha = 0.85; driverFront(g, hw - 28, -2, look); g.globalAlpha = 1;
      ellipse(g, -hw + 28, -6, 9, 11, 0, 'rgba(20,28,36,0.5)');
      g.fillStyle = '#1b1f24'; g.fillRect(-hw, hs - 9, 2 * hw, 9);
      g.restore();
    }));
  }
  return out;
}
