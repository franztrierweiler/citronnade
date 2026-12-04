// Camion de M. Ranvel (n° 72) : maquette 3D d'après le Citroën Type H de cdc/maquettes/digue3d.html (vanH3d),
// sans logo de marque, avec l'inscription « Primeur Ranvel – Villers-sur-Mer ». Il arrive de la rue, monte tout doucement
// la rampe d'accès en pavés qui franchit la bordure côté ville (au bord de l'image, en bas à droite), tourne sur la
// promenade, fait demi-tour au-delà du bout de la file, se gare le long de la promenade derrière le stand (étal et
// inscription vers la caméra), puis repart en marche arrière par le même chemin (feux de recul allumés) jusqu'à la rue.
// truckPose, rampHeight et truckBox sont purs ; vanMeshes, rampMeshes et lettering lisent les globaux des moteurs à l'appel.

let cache = null;
const LEN = 4.35, WID = 2, PIVOT = [2.2, 0, 1];    // longueur hors pare-chocs, largeur, centre du camion (repère local)
const AXLE = 1.4;                                   // demi-empattement
const LANE = 0.9;                                   // voie du camion devant la file (z), côté ville
const XS = 5;                                       // axe de la rue d'accès et de la rampe (x)
const CURB = [-2.4, -2];                            // bordure de la promenade côté ville (z), haute de 0,15 m (monde3d.js)
// rampe d'accès en pavés, à cheval sur la bordure : montée depuis la rue en z (up), plateau au-dessus de la bordure,
// descente vers la promenade (down), entre x0 et x1
export const RAMP = {x0:XS - 1.6, x1:XS + 1.6, up:[-4.4, CURB[0]], down:[CURB[1], -1.2], top:0.17};

/** Hauteur de la rampe d'accès au point (x, z). */
export function rampHeight(x, z) {
  const {x0, x1, up, down, top} = RAMP;
  if (x < x0 || x > x1 || z <= up[0] || z >= down[1]) return 0;
  if (z < up[1]) return top * (z - up[0]) / (up[1] - up[0]);
  if (z <= down[0]) return top;
  return top * (down[1] - z) / (down[1] - down[0]);
}

// trajet : segments {len, dur, ease, at(s) → [x, z, dx, dz]}
const line = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return {len:L, at:(s) => [a[0] + d[0] * s, a[1] + d[1] * s, d[0], d[1]]}; };
// arc de centre c, rayon r, de l'angle f0 à f1 (radians)
const arc = (c, r, f0, f1) => { const sg = Math.sign(f1 - f0);
  return {len:r * Math.abs(f1 - f0), at:(s) => { const f = f0 + sg * s / r; return [c[0] + r * Math.cos(f), c[1] + r * Math.sin(f), -sg * Math.sin(f), sg * Math.cos(f)]; }}; };
const TURN = 3.5, ZT = LANE - TURN;                 // virage entre la rampe et la voie devant la file ; z de début du virage
const UX = 14.2, UR = (7 - LANE) / 2;              // demi-tour : centre en x (au-delà de la 12e place de la file), rayon
const PARK = [2.5, 7];
const ARRIVE = [
  {...line([XS, -14], [XS, -6.2]), dur:2.5},                          // rue, hors champ, vers la digue
  {...line([XS, -6.2], [XS, ZT]), dur:5},                             // montée de la rampe, tout doucement, en entrant dans le champ
  {...arc([XS + TURN, ZT], TURN, Math.PI, Math.PI / 2), dur:5},        // à droite, sur la promenade, vers l'est (roues arrière sur la rampe)
  {...line([XS + TURN, LANE], [UX, LANE]), dur:4},                     // le long de la promenade, devant la file
  {...arc([UX, LANE + UR], UR, -Math.PI / 2, Math.PI / 2), dur:7},     // demi-tour au-delà du bout de la file
  {...line([UX, PARK[1]], PARK), dur:6, ease:'out'},                   // se gare le long de la promenade
];
// départ en marche arrière : le trajet d'arrivée parcouru à l'envers, avant du camion dans le sens de l'arrivée
// (recule vers l'est derrière la file, contourne son bout, recule devant la file puis redescend la rampe), lentement
const back = (sg, dur, ease) => ({len:sg.len, dur, ease, at:(s) => sg.at(sg.len - s)});
const LEAVE = [
  back(ARRIVE[5], 9, 'start'),                                         // recule vers l'est, derrière la file, en démarrant doucement
  back(ARRIVE[4], 8),                                                  // contourne en reculant le bout de la file
  back(ARRIVE[3], 4.5),                                                // recule le long de la promenade, devant la file
  back(ARRIVE[2], 5),                                                  // braque, arrière vers la rampe
  back(ARRIVE[1], 5.5),                                                // redescend la rampe en arrière, tout doucement
  back(ARRIVE[0], 2.5),                                                // rue, hors champ
];
const total = (segs) => segs.reduce((s, x) => s + x.dur, 0);
export const TRUCK = {tIn:total(ARRIVE), tOut:total(LEAVE), park:PARK};

// démarrage doux : accélère sur le premier tiers puis vitesse constante
const START = 0.3, startEase = (u) => (u < START ? u * u / (2 * START) : u - START / 2) / (1 - START / 2);
function follow(segs, m) {
  for (const sg of segs) {
    if (m < sg.dur) {
      const u = m / sg.dur, k = sg.ease === 'out' ? 1 - (1 - u) * (1 - u) : sg.ease === 'in' ? u * u : sg.ease === 'start' ? startEase(u) : u;
      return sg.at(sg.len * k);
    }
    m -= sg.dur;
  }
  const last = segs[segs.length - 1]; return last.at(last.len);
}
const yawOf = (dx, dz) => { let a = Math.atan2(-dz, dx); if (a <= -Math.PI + 1e-12) a += 2 * Math.PI; return Math.abs(a) < 1e-12 ? 0 : a; };

/** Pose du camion m minutes après le début de la livraison, garé stay minutes :
 *  {x, y, z, yaw (rotation ry du moteur), pitch (capot levé si > 0), phase, reverse (marche arrière), visible}. */
export function truckPose(m, stay) {
  const {tIn, tOut} = TRUCK;
  if (m >= tIn && m < tIn + stay) return {x:PARK[0], y:0, z:PARK[1], yaw:Math.PI, pitch:0, phase:'parked', reverse:false, visible:true};
  const leave = m >= tIn + stay, [x, z, dx, dz] = leave ? follow(LEAVE, m - tIn - stay) : follow(ARRIVE, Math.max(0, m));
  const hf = rampHeight(x + dx * AXLE, z + dz * AXLE), hr = rampHeight(x - dx * AXLE, z - dz * AXLE);
  return {x, z, y:(hf + hr) / 2, yaw:yawOf(dx, dz), pitch:Math.atan2(hf - hr, 2 * AXLE), phase:leave ? 'leave' : 'arrive', reverse:leave, visible:!(leave && m >= tIn + stay + tOut)};
}

// repère local → monde (rotation ry autour du centre PIVOT, comme T.transform)
const toWorld = (p, lx, lz) => { const a = lx - PIVOT[0], b = lz - PIVOT[2], c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return [p.x + a * c + b * s, p.z - a * s + b * c]; };

/** Emprise au sol du camion à la pose p, pare-chocs compris, étal et auvent ouverts une fois garé :
 *  {corners (4 coins [x, z]), cx, cz (centre), halfLen, halfWid, x0, x1, z0, z1 (boîte englobante)}. */
export function truckBox(p) {
  const l0 = -0.2, l1 = LEN + 0.2, w0 = -0.3, w1 = WID + (p.phase === 'parked' ? 0.8 : 0.1);
  const corners = [[l0, w0], [l1, w0], [l1, w1], [l0, w1]].map(([a, b]) => toWorld(p, a, b)), [cx, cz] = toWorld(p, (l0 + l1) / 2, (w0 + w1) / 2);
  const xs = corners.map((c) => c[0]), zs = corners.map((c) => c[1]);
  return {corners, cx, cz, halfLen:(l1 - l0) / 2, halfWid:(w1 - w0) / 2, x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)};
}

// ---------- maquette 3D (repère local : avant vers +x, flanc lettré en z = 0, étal en z = 2) ----------
// Citroën Type H (HY) : caisse cubique en tôle ondulée (nervures verticales), toit nervuré en long, cabine avancée très
// courte, pare-brise en deux vitres, capot court et bombé tombant vers l'avant (nervures en long), calandre verticale
// nervurée au centre, ailes avant rondes et saillantes, phares ronds dans l'angle aile-capot, petites roues.
// Tri du peintre face par face : la caisse est découpée en tranches (creux, nervure, creux…) pour que chaque face
// reste petite et bien triée avec l'étal, le volet et l'inscription.
export const HY = {rearAxle:1.05, frontAxle:3.62, wheel:0.33, cargoEnd:3.0, pitch:0.15, roofTop:2.36};
const G = '#a9ada8', RIB = '#b4b8b3', GRV = '#a0a49f', D = '#959993', DK = '#2b2f33', GL = '#8fb2c6', CHR = '#c8ccc6';
// profil (z, y) extrudé en x de x0 à x1 (comme extrudeX de monde3d.js)
function extrudeX(prof, x0, x1, c) { const n = prof.length, verts = [];
  prof.forEach(([z, y]) => verts.push([x0, y, z])); prof.forEach(([z, y]) => verts.push([x1, y, z]));
  const faces = [{i:prof.map((_, k) => k), c}, {i:prof.map((_, k) => n + k).reverse(), c}];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; faces.push({i:[k, k2, n + k2, n + k], c}); }
  return {verts, faces}; }
const circle = (cx, cy, r, n) => Array.from({length:n}, (_, k) => [cx + Math.cos(k / n * Math.PI * 2) * r, cy + Math.sin(k / n * Math.PI * 2) * r]);
// passage de roue : bas de caisse relevé en arc au-dessus de la roue d'abscisse cx
const archY = (x, cx) => { const d = x - cx; return Math.abs(d) < 0.4 ? Math.max(0.42, 0.36 + Math.sqrt(0.16 - d * d)) : 0.42; };
const ARCH_TOP = 0.78;                              // au-dessus du sommet du passage de roue (0,76)
const archMax = (a, b, cx) => Math.max(archY(a, cx), archY(b, cx), archY(Math.min(Math.max(cx, a), b), cx));
// courbe décalée de d le long de sa normale (vers le haut et l'avant)
const offsetCurve = (C, d) => C.map((p, k) => { const a = C[Math.max(0, k - 1)], b = C[Math.min(C.length - 1, k + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty);
  return [p[0] - ty / l * d, p[1] + tx / l * d]; });

function build() {
  const box = (a, b, c) => T.box(a, b, c), quad = (a, b, c, d, col) => ({verts:[a, b, c, d], faces:[{i:[0, 1, 2, 3], c:col}]});
  const {rearAxle:RX, frontAxle:FX, wheel:WR, cargoEnd:XC, pitch:P} = HY, xn = LEN, z0 = 0, z1 = WID, out = [];
  const parts = {ribs:0, fenders:0, headlights:0, grilleBars:0, hoodRibs:0, roofRibs:0, windshieldPillars:0};
  // caisse : tranches alternées creux / nervure (la nervure dépasse de 3 cm de chaque flanc) ; au-dessus de la roue
  // arrière, les tranches s'arrêtent net au sommet du passage de roue (sans face de dessous, jamais vue d'en haut)
  // et un panneau de bas de caisse découpé en arc, sur chaque flanc, ferme le dessous (pas d'escalier à jour)
  const noBottom = (m) => ({...m, faces:m.faces.slice(0, 5)});      // 6e face de T.box : le dessous
  const noFace = (m, k) => ({...m, faces:m.faces.filter((_, i) => i !== k)});
  // face arrière des portes en carreaux (colonnes zs) : en bas, à hauteur des feux arrière, des carreaux étroits qui se
  // trient bien avec eux ; au-dessus, un seul carreau par battant
  const rearTiles = (x, zs, y0, cols, y1) => {
    for (let i = 0; i + 1 < zs.length; i++) out.push(quad([x, y0, zs[i]], [x, y0, zs[i + 1]], [x, 0.82, zs[i + 1]], [x, 0.82, zs[i]], cols[i]));
    const zm = zs[Math.floor(zs.length / 2)];
    for (const [za, zb] of [[zs[0], zm], [zm, zs[zs.length - 1]]]) out.push(quad([x, 0.82, za], [x, 0.82, zb], [x, y1, zb], [x, y1, za], cols[0])); };
  let xa = Infinity, xb = -Infinity;
  for (let k = 0; k * P < XC - 1e-9; k++) {
    const a = k * P, m = a + P * 0.6, b = a + P;
    // face arrière d'une tranche cachée par la précédente : retirée (pleine largeur, elle passerait devant les feux
    // arrière au tri du peintre) ; la nervure garde ses deux bouts qui dépassent des flancs
    // (la première tranche, derrière les portes, ne garde que les bords autour des portes, en carreaux)
    const slice = (mesh) => { if (k === 0) {
      for (const [za, zb] of [[z0, z0 + 0.05], [z1 - 0.05, z1]]) for (const [ya, yb] of [[0.42, 0.82], [0.82, 2.2]]) out.push(quad([0, ya, za], [0, ya, zb], [0, yb, zb], [0, yb, za], GRV));
      for (const [ya, yb] of [[0.42, 0.45], [2.15, 2.2]]) out.push(quad([0, ya, z0 + 0.05], [0, ya, z1 - 0.05], [0, yb, z1 - 0.05], [0, yb, z0 + 0.05], GRV)); }
      return {...mesh, faces:mesh.faces.filter((_, i) => i !== 2)}; };
    const rib = (mesh) => { const [x, y] = mesh.verts[0], y2 = mesh.verts[2][1];
      for (const [za, zb] of [[z0 - 0.03, z0], [z1, z1 + 0.03]]) for (let j = 0; j < 3; j++) { const ya = y + (y2 - y) * j / 3, yb = y + (y2 - y) * (j + 1) / 3;
        out.push(quad([x, ya, za], [x, ya, zb], [x, yb, zb], [x, yb, za], RIB)); }
      return {...mesh, faces:mesh.faces.filter((_, i) => i !== 2)}; };
    if (archMax(a, b, RX) > 0.42) {
      out.push(slice(noBottom(box([a, ARCH_TOP, z0], [m, 2.2, z1], GRV))), rib(noBottom(box([m, ARCH_TOP, z0 - 0.03], [b, 2.2, z1 + 0.03], RIB))));
      xa = Math.min(xa, a); xb = Math.max(xb, b);
    } else out.push(slice(box([a, 0.42, z0], [m, 2.2, z1], GRV)), rib(box([m, 0.42, z0 - 0.03], [b, 2.2, z1 + 0.03], RIB)));
    parts.ribs++;
  }
  const cut = []; for (let k = 0; k <= 10; k++) { const d = -0.395 + k * 0.079; cut.push([RX + d, 0.36 + Math.sqrt(0.16 - d * d)]); }
  const skirt = [[xa, 0.42], ...cut, [xb, 0.42], [xb, ARCH_TOP], [xa, ARCH_TOP]];
  [z0 - 0.03, z1 + 0.03].forEach((zz) => out.push({verts:skirt.map(([x, y]) => [x, y, zz]), faces:[{i:skirt.map((_, k) => k), c:G}]}));
  // toit nervuré en long, débordant en gouttière au-dessus des nervures, en tranches (la dernière forme la visière)
  const roofRibZ = [0.55, 1.0, 1.45], roof = [[z0 - 0.045, 2.2], [z0 - 0.045, 2.25], [z0 + 0.12, 2.33]];
  roofRibZ.forEach((zr) => roof.push([zr - 0.06, 2.33], [zr - 0.03, HY.roofTop], [zr + 0.03, HY.roofTop], [zr + 0.06, 2.33]));
  roof.push([z1 - 0.12, 2.33], [z1 + 0.045, 2.25], [z1 + 0.045, 2.2]); parts.roofRibs = roofRibZ.length;
  const XA = 3.56, XB = 3.66, YB = 1.42, XD = 3.6;                   // pare-brise : haut (XA, 2,2), bas (XB, YB) ; bord avant de porte XD
  const wsY = (x) => 2.2 - (x - XA) / (XB - XA) * (2.2 - YB);
  for (let k = 0; k < 6; k++) out.push(extrudeX(roof, k * XC / 6, (k + 1) * XC / 6, G));
  out.push(extrudeX(roof, XC, XA + 0.07, G));
  // cabine : porte « suicide » (charnières à l'arrière, joint avant le long du montant), vitre de porte, pare-brise
  out.push(box([XC, 0.45, z0 - 0.006], [XC + 0.03, 2.2, z1 + 0.006], DK));                        // joint arrière de porte
  const arc = []; for (let x = XD - 0.1; x > FX - 0.4 + 1e-9; x -= 0.1) arc.push([x, archY(x, FX)]);
  out.push(T.prism([[XC + 0.03, 0.42], [XC + 0.03, 2.2], [XA, 2.2], [XD, wsY(XD)], [XD, archY(XD, FX)], ...arc, [FX - 0.4, 0.42]], z0, z1, G, (k) => k === 2 ? GL : G));
  out.push(T.prism([[XD, archY(XD, FX)], [XD, wsY(XD)], [XD + 0.02, wsY(XD + 0.02)], [XD + 0.02, archY(XD + 0.02, FX)]], z0 - 0.006, z1 + 0.006, DK, (k) => k === 1 ? GL : DK)); // joint avant
  out.push(T.prism([[XD + 0.02, archY(XD + 0.02, FX)], [XD + 0.02, wsY(XD + 0.02)], [XB, YB], [XB, archY(XB, FX)]], z0, z1, G, (k) => k === 1 ? GL : G));
  // montants du pare-brise : deux vitres séparées par un montant central
  [[z0 - 0.008, z0 + 0.07], [WID / 2 - 0.035, WID / 2 + 0.035], [z1 - 0.07, z1 + 0.008]].forEach(([a, b]) => {
    out.push(T.prism([[XA - 0.005, 2.2], [XA + 0.03, 2.2], [XB + 0.02, YB], [XB - 0.015, YB]], a, b, G)); parts.windshieldPillars++; });
  out.push(box([XB - 0.02, YB - 0.04, z0], [XB + 0.03, YB + 0.01, z1], G));                       // bas du pare-brise
  [z0 + 0.5, z1 - 0.5].forEach((zw) => out.push(box([XB + 0.005, YB + 0.01, zw - 0.25], [XB + 0.02, YB + 0.03, zw + 0.25], DK))); // essuie-glaces
  [[z0 - 0.007, -1], [z1 + 0.007, 1]].forEach(([zz, s]) => {
    const o = (d) => s < 0 ? [zz - d, zz] : [zz, zz + d];
    out.push(quad([XC + 0.1, 1.45, zz], [XD - 0.07, 1.45, zz], [XD - 0.07, 2.12, zz], [XC + 0.1, 2.12, zz], GL)); // vitre de porte
    { const [a, b] = o(0.02); out.push(box([XD - 0.12, 1.28, a], [XD - 0.04, 1.31, b], DK)); }        // poignée, à l'avant de la porte
    [0.8, 1.75].forEach((yh) => { const [a, b] = o(0.025); out.push(box([XC + 0.03, yh, a], [XC + 0.09, yh + 0.07, b], D)); }); // charnières
    { const [a, b] = o(0.22); out.push(box([XB - 0.06, 1.82, a], [XB - 0.02, 1.85, b], DK)); }        // rétroviseur
    { const [a, b] = o(0.26); out.push(box([XB - 0.07, 1.62, s < 0 ? a : b - 0.1], [XB - 0.03, 1.9, s < 0 ? a + 0.1 : b], DK)); }
  });
  // capot court et bombé : bande centrale haute, bandes latérales plus basses, nervures en long
  const hood = [[XB, YB + 0.02], [3.85, 1.41], [4.02, 1.34], [4.16, 1.24], [4.26, 1.12], [4.32, 0.98], [xn - 0.005, 0.85]];
  const low = hood.map(([x, y]) => [x, y - 0.05]);
  const hoodPrism = (C, a, b) => T.prism([[XB, 0.42], ...C, [xn - 0.005, 0.42]], a, b, G);
  out.push(hoodPrism(hood, 0.62, 1.38), hoodPrism(low, 0.42, 0.62), hoodPrism(low, 1.38, 1.58));
  [0.5, 0.74, 1.26, 1.5].forEach((zr) => { const C = zr > 0.62 && zr < 1.38 ? hood : low;
    out.push(T.prism([...offsetCurve(C, 0.025), ...C.slice().reverse()], zr - 0.025, zr + 0.025, D)); parts.hoodRibs++; });
  // calandre verticale nervurée, au centre de la face avant (sans chevrons)
  out.push(box([xn - 0.01, 0.46, 0.8], [xn + 0.01, 1.0, 1.2], DK));
  for (let zi = 0.83; zi < 1.17; zi += 0.055) { out.push(box([xn, 0.48, zi], [xn + 0.025, 0.98, zi + 0.025], CHR)); parts.grilleBars++; }
  // ailes avant rondes et saillantes, enveloppant les roues avant
  // de l'arrière de la roue, l'aile remonte en épaule jusqu'au pied du pare-brise puis plonge vers les phares
  const wing = []; for (let d = 160; d >= 110; d -= 12.5) { const r = d * Math.PI / 180; wing.push([FX + Math.cos(r) * 0.47, WR + Math.sin(r) * 0.47]); }
  wing.push([XB - 0.04, 0.86], [XB, 1.3], [3.84, 1.16], [3.98, 1.0], [4.1, 0.84], [4.22, 0.72], [4.31, 0.59], [xn, 0.46], [xn - 0.02, 0.4], [FX + 0.42, 0.4]);
  for (let d = 15; d <= 160; d += 18) { const r = d * Math.PI / 180; wing.push([FX + Math.cos(r) * 0.39, WR + Math.sin(r) * 0.39]); }
  [[z0 - 0.04, 0.42], [z1 - 0.42, z1 + 0.04]].forEach(([a, b]) => { out.push(T.prism(wing, a, b, G)); parts.fenders++; });
  // phares ronds posés dans l'angle aile-capot, clignotants sous les phares
  [z0 + 0.24, z1 - 0.24].forEach((zz) => {
    out.push(extrudeX(circle(zz, 0.88, 0.11, 10), 4.16, 4.3, CHR), extrudeX(circle(zz, 0.88, 0.085, 10), 4.3, 4.31, '#fff6c8')); parts.headlights++;
    out.push(box([xn - 0.03, 0.5, zz - 0.05], [xn + 0.005, 0.56, zz + 0.05], '#f08a24'));
  });
  // passages de roue sombres, petites roues (jante couleur caisse), pare-chocs
  // à l'arrière, le passage de roue est un croissant sombre dans le plan du flanc, entre l'arc du panneau et le pneu
  // (devant les tranches de caisse pour le tri, sans recouvrir le pneu) ; à l'avant, un fond sous l'aile
  const tyre = []; for (let k = 0; k <= 8; k++) { const d = 0.3175 - k * 0.079375; tyre.push([RX + d, WR + Math.sqrt(WR * WR - d * d)]); }
  const well = [...cut, ...tyre];
  [z0 - 0.025, z1 + 0.025].forEach((zz) => out.push({verts:well.map(([x, y]) => [x, y, zz]), faces:[{i:well.map((_, k) => k), c:'#1a1c1f'}]}));
  [z0 + 0.25, z1 - 0.25].forEach((wz) => out.push(quad([FX - 0.4, 0.3, wz], [FX + 0.4, 0.3, wz], [FX + 0.4, 0.78, wz], [FX - 0.4, 0.78, wz], '#1a1c1f')));
  [RX, FX].forEach((wx) => (wx === RX ? [z0 - 0.045, z1 - 0.18] : [z0 - 0.015, z1 - 0.21]).forEach((wz) => { out.push(T.prism(circle(wx, WR, WR, 12), wz, wz + 0.225, '#1c1c22'));
    out.push(T.prism(circle(wx, WR, 0.19, 10), wz - 0.008, wz + 0.233, G), T.prism(circle(wx, WR, 0.07, 8), wz - 0.016, wz + 0.241, CHR)); }));
  out.push(box([xn, 0.3, z0 - 0.02], [xn + 0.08, 0.37, z1 + 0.02], CHR), box([-0.1, 0.3, z0], [0.02, 0.37, z1], CHR));
  // portes arrière : deux battants nervurés en bas, vitre à gauche
  out.push(noFace(box([-0.02, 0.45, z0 + 0.05], [0, 2.15, z1 - 0.05], G), 2), box([-0.03, 0.45, WID / 2 - 0.01], [-0.01, 2.15, WID / 2 + 0.01], DK), box([-0.04, 1.45, z0 + 0.3], [-0.02, 1.9, z0 + 0.8], GL));
  rearTiles(-0.02, [z0 + 0.05, z0 + 0.14, WID / 2, z1 - 0.14, z1 - 0.05], 0.45, [G, G, G, G], 2.15);
  for (let zr = z0 + 0.12; zr < z1 - 0.1; zr += 0.15) if (Math.abs(zr + 0.025 - WID / 2) > 0.06) out.push(box([-0.05, 0.55, zr], [-0.02, 1.3, zr + 0.05], RIB));
  // étal : volet fermé pour rouler, relevé une fois garé (cagettes de citrons)
  const e = z1 + 0.03, xe = XC - 0.1;
  const shut = [box([0.25, 1.0, e], [xe, 2.1, e + 0.03], '#2e9d5a'), box([0.25, 1.0, e + 0.02], [xe, 1.04, e + 0.04], '#24804a')];
  const open = [box([0.25, 1.0, z1], [xe, 2.1, e + 0.03], '#3a2a1a'), box([0.2, 0.95, z1], [xe + 0.05, 1.0, z1 + 0.6], '#8a6a2a'),
    quad([0.2, 2.15, e + 0.01], [xe + 0.05, 2.15, e + 0.01], [xe + 0.05, 2.95, e + 0.74], [0.2, 2.95, e + 0.74], '#2e9d5a')];
  for (let k = 0; k < 4; k++) { const cx = 0.32 + k * 0.62; open.push(box([cx, 1.0, e + 0.03], [cx + 0.5, 1.25, z1 + 0.5], '#c79a52'));
    for (let j = 0; j < 3; j++) open.push(box([cx + 0.05 + j * 0.15, 1.25, z1 + 0.15], [cx + 0.15 + j * 0.15, 1.33, z1 + 0.3], k === 2 ? '#e8a020' : '#f5d614')); }
  // feux arrière dans les angles bas : feu rouge, feu de recul blanc au-dessus, allumé en marche arrière (halo compris)
  const lamps = (lit) => [z0 - 0.01, z1 - 0.11].flatMap((zz) => {
    const m = [box([-0.08, 0.47, zz], [-0.03, 0.6, zz + 0.12], '#b8241c'), box([-0.08, 0.62, zz], [-0.03, 0.77, zz + 0.12], lit ? '#ffffff' : '#dcdcd4')];
    if (lit) { m[1] = {...m[1], faces:m[1].faces.map((f) => ({...f, e:true}))};
      m.push({verts:[[-0.05, 0.57, zz - 0.05], [-0.05, 0.57, zz + 0.17], [-0.05, 0.83, zz + 0.17], [-0.05, 0.83, zz - 0.05], [-0.02, 0.7, zz + 0.06]],
        faces:[{i:[0, 1, 2, 3], c:'#fff1b0', e:true, ci:4}]}); }     // halo, vu seulement de l'arrière
    return m; });
  parts.reverseLights = 2;
  return {body:out, shut, open, parts, rearOff:lamps(false), rearOn:lamps(true), shadow:[quad([-0.2, 0.012, -0.15], [xn + 0.2, 0.012, -0.15], [xn + 0.2, 0.012, z1 + 0.15], [-0.2, 0.012, z1 + 0.15], '#6a3a34')]};
}
/** Maquette du camion dans son repère local (avant vers +x) : {body, shut, open, shadow, parts (décompte des éléments)}. */
export function vanModel() { return cache || (cache = build()); }
const place = (m, p) => T.transform(m, {pivot:PIVOT, rz:p.pitch, ry:p.yaw, t:[p.x - PIVOT[0], p.y, p.z - PIVOT[2]]});

/** Maillages du camion à la pose p (truckPose) ; volet relevé une fois garé, feux de recul allumés en marche arrière. */
export function vanMeshes(p, sunny) {
  vanModel();
  const parts = [...cache.body, ...(p.phase === 'parked' ? cache.open : cache.shut), ...(p.reverse ? cache.rearOn : cache.rearOff), ...(sunny ? cache.shadow : [])];
  return parts.map((m) => place(m, p));
}
/** Rampe d'accès : pavés en rangées décalées sur la montée, le plateau et la descente, bordés de pierres de bordure.
 *  Posée à plat sur la rue et la promenade : à dessiner après le décor (les grandes dalles du sol la recouvriraient). */
export function rampMeshes() {
  const {x0, x1, up, down, top} = RAMP, out = [], tones = ['#c9c3b3', '#bdb7a7', '#d3cdbd', '#b3ad9e'];
  const zs = [up[0], up[1], down[0], down[1]], yAt = (z) => rampHeight((x0 + x1) / 2, z) + 0.004;
  // rangées de pavés d'environ 0,25 m en z, pavés de 0,4 m en x, joints décalés d'une rangée à l'autre
  const rows = [];
  for (let k = 0; k < 3; k++) { const a = zs[k], b = zs[k + 1], n = Math.max(1, Math.round((b - a) / 0.25)); for (let j = 0; j < n; j++) rows.push([a + (b - a) * j / n, a + (b - a) * (j + 1) / n]); }
  rows.forEach(([za, zb], r) => {
    const xs = [x0]; for (let x = x0 + (r % 2 ? 0.2 : 0.4); x < x1 - 0.1; x += 0.4) xs.push(x); xs.push(x1);
    const ya = yAt(za + 1e-6), yb = yAt(zb - 1e-6);
    for (let k = 0; k < xs.length - 1; k++)
      out.push({verts:[[xs[k], ya, za], [xs[k + 1], ya, za], [xs[k + 1], yb, zb], [xs[k], yb, zb]], faces:[{i:[0, 1, 2, 3], c:tones[(r * 7 + k * 3) % tones.length]}]});
  });
  // pierres de bordure de chaque côté, dans le ton de la bordure de la promenade
  const edge = [[up[0], 0], [up[0], 0.03], [up[1], top + 0.03], [down[0], top + 0.03], [down[1], 0.03], [down[1], 0]];
  for (const [a, b] of [[x0 - 0.2, x0], [x1, x1 + 0.2]]) out.push(extrudeX(edge, a, b, '#c9c3b3'));
  return out;
}

/** Inscription peinte sur le flanc visible : sprite trié avec les faces, dessiné en perspective (transformation affine).
 *  project(point) → [x, y, profondeur] dans le repère 960×540 ; camF = focale de la caméra.
 *  paint = {top, sub, ink} : inscription et couleur du flanc lisse (camionnette du grossiste, n° 209). */
const RANVEL_PAINT = {top:'PRIMEUR RANVEL', sub:'Villers-sur-Mer', ink:'#1f6b3e'};
export function lettering(p, project, camF, camPos, paint = RANVEL_PAINT) {
  // flanc tourné vers la caméra : étal (volet fermé en roulant, bande sous l'étal une fois garé) ou flanc lisse
  const front = Math.sin(p.yaw) * (camPos[0] - p.x) + Math.cos(p.yaw) * (camPos[2] - p.z) > 0;
  const side = front ? (p.phase === 'parked' ? 'band' : 'shutter') : 'panel';
  // une fois garé, l'inscription est peinte sur le volet relevé, face à la caméra
  const O = {panel:[0.35, 1.9, -0.045], shutter:[2.62, 2.02, WID + 0.075], band:[2.68, 2.903, WID + 0.748]}[side], U = side === 'panel' ? [1, 0, 0] : [-1, 0, 0];
  const Vd = side === 'band' ? [0, -0.739, -0.674] : [0, -1, 0]; // volet relevé : du bord haut vers la caisse
  const world = (v) => place({verts:[v], faces:[]}, p).verts[0];
  const o = world(O), u = world([O[0] + U[0], O[1], O[2]]), v = world([O[0] + Vd[0], O[1] + Vd[1], O[2] + Vd[2]]);
  const mid = world([O[0] + U[0] * 1.15 + Vd[0] * 0.25, O[1] + Vd[1] * 0.25, O[2] + Vd[2] * 0.25]);
  // décalage de tri : l'inscription passe devant toutes les nervures qu'elle recouvre, même son bout le plus proche
  const end = world([O[0] + U[0] * 2.25 + Vd[0] * 0.5, O[1] + Vd[1] * 0.5, O[2] + Vd[2] * 0.5]), dm = project(mid), d0 = project(o), d1 = project(end);
  const bias = dm && d0 && d1 ? Math.max(0.35, dm[2] - Math.min(d0[2], d1[2]) + 0.1) : 0.35;
  return {pos:[mid[0], mid[1], mid[2]], h:1, px:1, bias, draw:(g) => {
    const q = project(mid), a = project(o), b = project(u), c = project(v);
    if (!q || !a || !b || !c) return;
    const k = camF / q[2];
    g.save(); g.scale(1 / k, 1 / k); g.translate(-q[0], -q[1]);
    g.transform((b[0] - a[0]) / 100, (b[1] - a[1]) / 100, (c[0] - a[0]) / 100, (c[1] - a[1]) / 100, a[0], a[1]);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = side === 'panel' ? paint.ink : '#f6f1dc';
    g.font = '800 21px "Segoe UI", "Trebuchet MS", Arial, sans-serif'; g.fillText(paint.top, 0, 22, 225);
    g.font = '600 15px "Segoe UI", "Trebuchet MS", Arial, sans-serif'; g.fillText(paint.sub, 30, 44, 170);
    g.restore();
  }};
}
