// Camion de M. Ranvel (n° 72) : maquette 3D d'après le Citroën Type H de cdc/maquettes/digue3d.html (vanH3d),
// sans logo de marque, avec l'inscription « Primeur Ranvel – Villers-sur-Mer ». Il arrive de la rue, entre sur la
// promenade côté ville, monte tout doucement la rampe d'accès (dans le champ de la caméra, devant la file), fait
// demi-tour au-delà du bout de la file, se gare le long de la promenade derrière le stand (étal et inscription vers
// la caméra), puis repart vers l'ouest.
// truckPose, rampHeight et truckBox sont purs ; vanMeshes, rampMeshes et lettering lisent les globaux des moteurs à l'appel.

const LEN = 4.35, WID = 2, PIVOT = [2.2, 0, 1];    // longueur hors pare-chocs, largeur, centre du camion (repère local)
const AXLE = 1.4;                                   // demi-empattement
const LANE = 0.9;                                   // voie du camion devant la file (z), côté ville
// rampe d'accès en béton, côté ville de la promenade : montée en x (up), plateau plus long que le camion, descente (down), entre z0 et z1
export const RAMP = {up:[7.6, 8.6], down:[11.6, 12.6], top:0.22, z0:LANE - 1.25, z1:LANE + 1.25};

/** Hauteur de la rampe d'accès au point (x, z). */
export function rampHeight(x, z) {
  const {up, down, top, z0, z1} = RAMP;
  if (z < z0 || z > z1 || x <= up[0] || x >= down[1]) return 0;
  if (x < up[1]) return top * (x - up[0]) / (up[1] - up[0]);
  if (x <= down[0]) return top;
  return top * (down[1] - x) / (down[1] - down[0]);
}

// trajet : segments {len, dur, ease, at(s) → [x, z, dx, dz]}
const line = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return {len:L, at:(s) => [a[0] + d[0] * s, a[1] + d[1] * s, d[0], d[1]]}; };
// arc de centre c, rayon r, de l'angle f0 à f1 (radians)
const arc = (c, r, f0, f1) => { const sg = Math.sign(f1 - f0);
  return {len:r * Math.abs(f1 - f0), at:(s) => { const f = f0 + sg * s / r; return [c[0] + r * Math.cos(f), c[1] + r * Math.sin(f), -sg * Math.sin(f), sg * Math.cos(f)]; }}; };
const TURN = 3.5, XS = 2.5, X0 = XS + TURN;           // entrée sur la promenade, début de la voie devant la file
const UX = 14.2, UR = (7 - LANE) / 2;              // demi-tour : centre en x (au-delà de la 12e place de la file), rayon
const PARK = [2.5, 7];
const ARRIVE = [
  {...line([XS, -12], [XS, LANE - TURN]), dur:3},                     // rue, hors champ, vers la digue
  {...arc([X0, LANE - TURN], TURN, Math.PI, Math.PI / 2), dur:3},      // à droite, sur la promenade, vers l'est
  {...line([X0, LANE], [UX, LANE]), dur:10},                           // montée de la rampe, tout doucement, plateau, descente
  {...arc([UX, LANE + UR], UR, -Math.PI / 2, Math.PI / 2), dur:7},     // demi-tour au-delà du bout de la file
  {...line([UX, PARK[1]], PARK), dur:6, ease:'out'},                   // se gare le long de la promenade
];
const LEAVE = [{...line(PARK, [-18, PARK[1]]), dur:9, ease:'in'}];
const total = (segs) => segs.reduce((s, x) => s + x.dur, 0);
export const TRUCK = {tIn:total(ARRIVE), tOut:total(LEAVE), park:PARK};

function follow(segs, m) {
  for (const sg of segs) {
    if (m < sg.dur) {
      const u = m / sg.dur, k = sg.ease === 'out' ? 1 - (1 - u) * (1 - u) : sg.ease === 'in' ? u * u : u;
      return sg.at(sg.len * k);
    }
    m -= sg.dur;
  }
  const last = segs[segs.length - 1]; return last.at(last.len);
}
const yawOf = (dx, dz) => { let a = Math.atan2(-dz, dx); if (a <= -Math.PI + 1e-12) a += 2 * Math.PI; return Math.abs(a) < 1e-12 ? 0 : a; };

/** Pose du camion m minutes après le début de la livraison, garé stay minutes :
 *  {x, y, z, yaw (rotation ry du moteur), pitch (capot levé si > 0), phase, visible}. */
export function truckPose(m, stay) {
  const {tIn, tOut} = TRUCK;
  if (m >= tIn && m < tIn + stay) return {x:PARK[0], y:0, z:PARK[1], yaw:Math.PI, pitch:0, phase:'parked', visible:true};
  const leave = m >= tIn + stay, [x, z, dx, dz] = leave ? follow(LEAVE, m - tIn - stay) : follow(ARRIVE, Math.max(0, m));
  const hf = rampHeight(x + dx * AXLE, z + dz * AXLE), hr = rampHeight(x - dx * AXLE, z - dz * AXLE);
  return {x, z, y:(hf + hr) / 2, yaw:yawOf(dx, dz), pitch:Math.atan2(hf - hr, 2 * AXLE), phase:leave ? 'leave' : 'arrive', visible:!(leave && m >= tIn + stay + tOut)};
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
let cache = null;
function build() {
  const boxM = (a, b, c) => T.box(a, b, c), quad = (a, b, c, d, col) => ({verts:[a, b, c, d], faces:[{i:[0, 1, 2, 3], c:col}]});
  const oct = (cx, cy, r, z0, z1, c) => { const prof = []; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; prof.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return T.prism(prof, z0, z1, c); };
  const x = 0, z0 = 0, z1 = WID, G = '#a9ada8', D = '#959993', DK = '#2b2f33', GL = '#9fbfd2', out = [];
  const xc = x + 2.75, xw = x + 3.75, xn = x + LEN;
  // caisse découpée en tranches : le tri du peintre reste juste avec l'étal, le volet et l'inscription
  for (let k = 0; k < 6; k++) { const a = x + k * xw / 6, b = x + (k + 1) * xw / 6;
    out.push(boxM([a, 0.42, z0], [b, 2.2, z1], G));
    out.push(extrudeX([[z0, 2.2], [z0 + 0.18, 2.38], [z1 - 0.18, 2.38], [z1, 2.2]], a, k === 5 ? xw + 0.18 : b, G)); }
  for (let y = 0.55; y < 1.3; y += 0.12) { out.push(boxM([x + 0.05, y, z0 - 0.04], [xw - 0.05, y + 0.05, z0], D)); out.push(boxM([x + 0.05, y, z1], [x + 0.2, y + 0.05, z1 + 0.04], D)); out.push(boxM([xc + 0.05, y, z1], [xw - 0.05, y + 0.05, z1 + 0.04], D)); }
  for (let y = 2.0; y < 2.2; y += 0.1) out.push(boxM([x + 0.05, y, z0 - 0.04], [xw - 0.05, y + 0.04, z0], D));
  out.push(boxM([x + 0.15, 1.38, z0 - 0.03], [xc - 0.1, 1.95, z0 - 0.01], '#b1b5b0'));
  [x + 1.6, xc, x + 3.05].forEach((jx) => { out.push(boxM([jx, 0.5, z0 - 0.05], [jx + 0.03, 2.15, z0], DK)); out.push(boxM([jx, 0.5, z1], [jx + 0.03, 2.15, z1 + 0.05], DK)); });
  [[z0 - 0.03, z0], [z1, z1 + 0.03]].forEach(([a, b]) => out.push(boxM([xc + 0.12, 1.4, a], [xw - 0.12, 2.05, b], GL)));
  [z0 - 0.25, z1 + 0.05].forEach((zz) => { out.push(boxM([xw - 0.05, 1.85, zz], [xw + 0.05, 1.95, zz + 0.2], DK)); out.push(boxM([xw - 0.02, 1.7, zz + 0.05], [xw + 0.03, 1.95, zz + 0.15], '#d8dcd6')); });
  out.push(boxM([xw, 1.42, z0 + 0.1], [xw + 0.03, 2.15, z1 - 0.1], DK));
  [[z0 + 0.14, z0 + 0.97], [z1 - 0.97, z1 - 0.14]].forEach(([a, b]) => out.push(boxM([xw + 0.02, 1.46, a], [xw + 0.05, 2.12, b], GL)));
  out.push(T.prism([[xw, 0.42], [xw, 1.42], [xn - 0.12, 1.12], [xn, 1.0], [xn, 0.42]], z0 + 0.06, z1 - 0.06, G));
  for (let k = 0; k < 5; k++) { const t0 = k / 5, ya = 1.4 - t0 * 0.3, xa = xw + t0 * (xn - 0.12 - xw); out.push(T.prism([[xa, ya], [xa + 0.12, ya - 0.03], [xa + 0.12, ya - 0.06], [xa, ya - 0.03]], z0 + 0.1, z1 - 0.1, D)); }
  for (let y = 0.55; y < 0.98; y += 0.1) { out.push(boxM([xw + 0.05, y, z0 + 0.02], [xn - 0.05, y + 0.04, z0 + 0.06], D)); out.push(boxM([xw + 0.05, y, z1 - 0.06], [xn - 0.05, y + 0.04, z1 - 0.02], D)); }
  out.push(boxM([xn, 0.5, z0 + 0.65], [xn + 0.02, 0.98, z1 - 0.65], DK)); for (let zi = z0 + 0.68; zi < z1 - 0.66; zi += 0.07) out.push(boxM([xn + 0.01, 0.52, zi], [xn + 0.04, 0.96, zi + 0.03], '#c8ccc6'));
  [z0 + 0.3, z1 - 0.3].forEach((zz) => { out.push(oct(xn + 0.02, 0.86, 0.13, zz - 0.07, zz + 0.07, '#d8dcd6')); out.push(boxM([xn + 0.08, 0.78, zz - 0.07], [xn + 0.1, 0.94, zz + 0.07], '#fff6c8')); out.push(boxM([xn + 0.01, 0.58, zz - 0.08], [xn + 0.05, 0.66, zz + 0.08], '#f08a24')); });
  [z0 - 0.06, z1 - 0.24].forEach((zz) => out.push(T.prism([[xw - 0.35, 0.42], [xw - 0.25, 0.92], [xw + 0.35, 0.95], [xn, 0.75], [xn, 0.42]], zz, zz + 0.3, G)));
  [x + 0.75, xw + 0.05].forEach((wx) => [z0 - 0.08, z1 - 0.2].forEach((wz) => { out.push(oct(wx, 0.36, 0.36, wz, wz + 0.28, '#1c1c22')); out.push(oct(wx, 0.36, 0.2, wz - 0.01, wz + 0.29, '#d8dcd6')); out.push(oct(wx, 0.36, 0.08, wz - 0.02, wz + 0.3, '#8a8f8a')); }));
  out.push(boxM([xn + 0.02, 0.3, z0 - 0.02], [xn + 0.12, 0.38, z1 + 0.02], '#c8ccc6')); out.push(boxM([x - 0.1, 0.3, z0], [x + 0.02, 0.38, z1], '#c8ccc6'));
  out.push(boxM([x - 0.02, 0.5, z0 + 0.08], [x, 2.1, z1 - 0.08], G)); out.push(boxM([x - 0.03, 0.5, z0 + 0.99], [x - 0.01, 2.1, z0 + 1.01], DK)); out.push(boxM([x - 0.04, 1.45, z0 + 0.3], [x - 0.02, 1.9, z0 + 0.8], GL));
  for (let y = 0.6; y < 1.35; y += 0.12) out.push(boxM([x - 0.05, y, z0 + 0.1], [x - 0.02, y + 0.05, z1 - 0.1], D));
  // étal : volet fermé pour rouler, relevé une fois garé (cagettes de citrons)
  const shut = [boxM([x + 0.25, 1.0, z1], [xc - 0.1, 2.1, z1 + 0.03], '#2e9d5a'), boxM([x + 0.25, 1.0, z1 + 0.02], [xc - 0.1, 1.04, z1 + 0.04], '#24804a')];
  const open = [boxM([x + 0.25, 1.0, z1], [xc - 0.1, 2.1, z1 + 0.06], '#3a2a1a'), boxM([x + 0.2, 0.95, z1], [xc - 0.05, 1.0, z1 + 0.6], '#8a6a2a'),
    quad([x + 0.2, 2.15, z1 + 0.02], [xc - 0.05, 2.15, z1 + 0.02], [xc - 0.05, 2.95, z1 + 0.75], [x + 0.2, 2.95, z1 + 0.75], '#2e9d5a')];
  for (let k = 0; k < 4; k++) { const cx = x + 0.32 + k * 0.6; open.push(boxM([cx, 1.0, z1 + 0.05], [cx + 0.5, 1.25, z1 + 0.5], '#c79a52'));
    for (let j = 0; j < 3; j++) open.push(boxM([cx + 0.05 + j * 0.15, 1.25, z1 + 0.15], [cx + 0.15 + j * 0.15, 1.33, z1 + 0.3], k === 2 ? '#e8a020' : '#f5d614')); }
  return {body:out, shut, open, shadow:[quad([-0.2, 0.012, -0.15], [xn + 0.2, 0.012, -0.15], [xn + 0.2, 0.012, z1 + 0.15], [-0.2, 0.012, z1 + 0.15], '#6a3a34')]};
}
const place = (m, p) => T.transform(m, {pivot:PIVOT, rz:p.pitch, ry:p.yaw, t:[p.x - PIVOT[0], p.y, p.z - PIVOT[2]]});

/** Maillages du camion à la pose p (truckPose) ; volet relevé une fois garé. */
export function vanMeshes(p, sunny) {
  cache = cache || build();
  const parts = [...cache.body, ...(p.phase === 'parked' ? cache.open : cache.shut), ...(sunny ? cache.shadow : [])];
  return parts.map((m) => place(m, p));
}
/** Rampe d'accès : dos-d'âne en béton posé sur la promenade côté ville, devant la file, bordé de joints plus sombres. */
export function rampMeshes() {
  const {up, down, top, z0, z1} = RAMP, c = '#b9b5ab', s = '#9a968c';
  const prof = [[up[0], 0], [up[0], 0.005], [up[1], top], [down[0], top], [down[1], 0.005], [down[1], 0]];
  return [T.prism(prof, z0, z1, c), T.box([up[0], 0, z0 - 0.1], [down[1], 0.03, z0], s), T.box([up[0], 0, z1], [down[1], 0.03, z1 + 0.1], s),
    T.box([up[1] - 0.04, top, z0], [up[1] + 0.04, top + 0.005, z1], s), T.box([down[0] - 0.04, top, z0], [down[0] + 0.04, top + 0.005, z1], s)];
}

/** Inscription peinte sur le flanc visible : sprite trié avec les faces, dessiné en perspective (transformation affine).
 *  project(point) → [x, y, profondeur] dans le repère 960×540 ; camF = focale de la caméra. */
export function lettering(p, project, camF, camPos) {
  // flanc tourné vers la caméra : étal (volet fermé en roulant, bande sous l'étal une fois garé) ou flanc lisse
  const front = Math.sin(p.yaw) * (camPos[0] - p.x) + Math.cos(p.yaw) * (camPos[2] - p.z) > 0;
  const side = front ? (p.phase === 'parked' ? 'band' : 'shutter') : 'panel';
  // une fois garé, l'inscription est peinte sur le volet relevé, face à la caméra
  const O = {panel:[0.3, 1.9, -0.035], shutter:[2.55, 2.02, WID + 0.035], band:[2.62, 2.903, WID + 0.718]}[side], U = side === 'panel' ? [1, 0, 0] : [-1, 0, 0];
  const Vd = side === 'band' ? [0, -0.739, -0.674] : [0, -1, 0]; // volet relevé : du bord haut vers la caisse
  const world = (v) => place({verts:[v], faces:[]}, p).verts[0];
  const o = world(O), u = world([O[0] + U[0], O[1], O[2]]), v = world([O[0] + Vd[0], O[1] + Vd[1], O[2] + Vd[2]]);
  const mid = world([O[0] + U[0] * 1.15 + Vd[0] * 0.25, O[1] + Vd[1] * 0.25, O[2] + Vd[2] * 0.25]);
  return {pos:[mid[0], mid[1], mid[2]], h:1, px:1, bias:0.35, draw:(g) => {
    const q = project(mid), a = project(o), b = project(u), c = project(v);
    if (!q || !a || !b || !c) return;
    const k = camF / q[2];
    g.save(); g.scale(1 / k, 1 / k); g.translate(-q[0], -q[1]);
    g.transform((b[0] - a[0]) / 100, (b[1] - a[1]) / 100, (c[0] - a[0]) / 100, (c[1] - a[1]) / 100, a[0], a[1]);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = side === 'panel' ? '#1f6b3e' : '#f6f1dc';
    g.font = '800 21px "Segoe UI", "Trebuchet MS", Arial, sans-serif'; g.fillText('PRIMEUR RANVEL', 0, 22, 225);
    g.font = '600 15px "Segoe UI", "Trebuchet MS", Arial, sans-serif'; g.fillText('Villers-sur-Mer', 30, 44, 170);
    g.restore();
  }};
}
