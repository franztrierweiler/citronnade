// Véhicules 3D du Tour de France (n° 288, tdf.js), au niveau du camion de M. Ranvel (truck.js) et de la camionnette Colibri
// (colibri.js) : carrosserie modelée en carreaux coplanaires, vitres en saillie de quelques millimètres, phares et feux
// lumineux, rétroviseurs, roues à jantes qui tournent, ombre au sol ; noms des marques (inventées) et numéros peints dans le
// plan des flancs (sprites en perspective). Voitures de la caravane publicitaire avec leur objet géant sur le toit, voitures
// d'équipe avec trois vélos sur le toit, voiture rouge de la direction de course, voiture-balai, motos (gendarmes, télévision)
// et hélicoptère de la télévision. Pur : maillages au format du moteur ({verts, faces:[{i, c, ci, e}]}) construits sans les
// globaux des moteurs. Repère local d'un véhicule : avant vers +x (de 0 à len), flancs en z = 0 et z = wid.
// Les coureurs du peloton sont des sprites 2D (riderSprite) : quarante vélos en maillages coûteraient trop cher à chaque image.
import { builder, box, cone, drum } from './mesh-kit.js';

const GLASS = '#2f4a62', DARK = '#23272c', TYRE = '#1b1c20', PLAST = '#33373d', RIM = '#cfd3d8', HOLE = '#3c4147';
const LAMP = '#fff6d2', RED = '#c0281e', SHADOW = '#6a3a34', CHROME = '#b9bec4';

// ---------- voiture : profil paramétré ----------
/** Gabarits : break (voitures d'équipe, caravane), berline (direction de course), fourgon (voiture-balai). */
export const CAR_KINDS = {
  break:{len:4.7, wid:1.84, sill:0.36, belt:0.98, roof:1.5, nose:0.74, hood:0.9, wsB:3.3, wsT:2.6, rear:0.12, rearTop:0.25, wheel:0.33, rx:0.95, fx:3.75},
  berline:{len:4.6, wid:1.82, sill:0.34, belt:0.95, roof:1.44, nose:0.72, hood:0.86, wsB:3.25, wsT:2.5, rear:0.05, rearTop:0.85, wheel:0.32, rx:0.9, fx:3.65},
  fourgon:{len:5.0, wid:1.95, sill:0.45, belt:1.12, roof:2.1, nose:0.9, hood:1.08, wsB:4.15, wsT:3.7, rear:0.02, rearTop:0.05, wheel:0.35, rx:1.0, fx:4.05},
};

// passage de roue : arc de rayon r autour de l'essieu ax, du bas de caisse d'un côté à l'autre, par le haut
const archPts = (ax, r, wr, sill, n = 8) => { const t0 = Math.asin(Math.max(-1, Math.min(1, (sill - wr) / r))), out = [];
  for (let k = 0; k <= n; k++) { const t = Math.PI - t0 - (Math.PI - 2 * t0) * k / n; out.push([ax + r * Math.cos(t), wr + r * Math.sin(t)]); }
  return out; };

/** Roues d'un véhicule : pneu (fixe) et jante à branches (tourne) ; renvoie {wheels, rims:[{mesh, cx, cy}]}. */
function wheelSet(axles, wr, zPairs, rimColor = RIM) {
  const wheels = [], rims = [];
  for (const wx of axles) for (const [zo, zi] of zPairs) {
    const t = builder(), c = t.v([wx, wr, (zo + zi) / 2]), n = 12, ring = (r, k, z) => [wx + r * Math.cos(k / n * 2 * Math.PI), wr + r * Math.sin(k / n * 2 * Math.PI), z];
    for (let k = 0; k < n; k++) {
      t.f([ring(wr, k, zo), ring(wr, k + 1, zo), ring(wr, k + 1, zi), ring(wr, k, zi)], TYRE, c);
      t.f([ring(wr, k, zo), ring(wr, k + 1, zo), ring(wr * 0.66, k + 1, zo), ring(wr * 0.66, k, zo)], '#25262b', c);
    }
    wheels.push(t.mesh());
    const r = builder(), rc = r.v([wx, wr, (zo + zi) / 2]), m = 10, pt = (rad, k) => [wx + rad * Math.cos(k / m * 2 * Math.PI), wr + rad * Math.sin(k / m * 2 * Math.PI), zo];
    for (let k = 0; k < m; k++) {
      r.f([pt(wr * 0.58, k), pt(wr * 0.58, k + 1), pt(wr * 0.66, k + 1), pt(wr * 0.66, k)], rimColor, rc);
      r.f([pt(wr * 0.22, k), pt(wr * 0.22, k + 1), pt(wr * 0.58, k + 1), pt(wr * 0.58, k)], k % 2 ? HOLE : rimColor, rc);
    }
    r.f(Array.from({length:m}, (_, k) => pt(wr * 0.22, k)), '#8a9096', rc);
    rims.push({mesh:r.mesh(), cx:wx, cy:wr});
  }
  return {wheels, rims};
}

/** Carrosserie d'une voiture du gabarit K, couleur principale color (bas de caisse, toit) ; o.roof : couleur du toit ;
 *  o.band : bande de couleur sous la ceinture ; o.rack : barres de toit. Renvoie {body, wheels, rims, shadow, K}. */
export function carModel(kind, color, o = {}) {
  const K = CAR_KINDS[kind], {len:L, wid:W, sill:S, belt:B, roof:H, nose:N, hood:HD, wsB, wsT, wheel:WR, rx, fx} = K;
  const b = builder(), ci = b.v([L / 2, (S + H) / 2, W / 2]), roofC = o.roof || color;
  const xr = K.rear, xrt = K.rearTop; // bas et haut de la lunette arrière
  for (const zz of [0, W]) {
    const out = zz ? 0.012 : -0.012;
    // bas de caisse, du seuil à la ceinture, avec les passages de roue (deux carreaux qui se touchent au milieu)
    const mid = (rx + fx) / 2;
    b.f([[0, S], ...archPts(rx, WR + 0.08, WR, S), [mid, S], [mid, B], [xr, B], [0, B - 0.05]].map(([x, y]) => [x, y, zz]), color, ci);
    b.f([[mid, S], ...archPts(fx, WR + 0.08, WR, S), [L, S], [L, N], [L - 0.18, HD], [wsB, B], [mid, B]].map(([x, y]) => [x, y, zz]), color, ci);
    if (o.band) b.f([[0.05, B - 0.32], [L - 0.1, B - 0.32], [L - 0.1, B - 0.18], [0.05, B - 0.18]].map(([x, y]) => [x, y, zz + out]), o.band, ci);
    // pare-boue noirs autour des roues
    for (const ax of [rx, fx]) { const a = archPts(ax, WR + 0.12, WR, S), i = archPts(ax, WR + 0.06, WR, S).reverse();
      b.f([...a, ...i].map(([x, y]) => [x, y, zz + out]), PLAST, ci); }
    // vitrage : montants et toit couleur carrosserie, vitres en saillie de 1,2 cm
    b.f([[xr, B], [wsB, B], [wsT, H], [xrt, H]].map(([x, y]) => [x, y, zz]), roofC, ci);
    const bx = (wsB + wsT) / 2 - 0.55, gl = (pts) => b.f(pts.map(([x, y]) => [x, y, zz + out]), GLASS, ci);
    const yb = B + 0.05, yt = H - 0.07, fr = (y) => wsB - (y - B) * (wsB - wsT) / (H - B) - 0.1, rr = (y) => xr + (y - B) * (xrt - xr) / (H - B) + 0.1;
    gl([[bx + 0.05, yb], [fr(yb), yb], [fr(yt), yt], [bx + 0.05, yt]]);                    // vitre avant
    const bx2 = kind === 'berline' ? rr(yb) + 0.05 : Math.max(rr(yb), bx - 1.05);
    gl([[bx2, yb], [bx - 0.05, yb], [bx - 0.05, yt], [Math.max(bx2, rr(yt)), yt]]);       // vitre arrière
    if (kind !== 'berline' && bx2 - 0.1 > rr(yb) + 0.05) gl([[rr(yb), yb], [bx2 - 0.1, yb], [bx2 - 0.1, yt], [rr(yt), yt]]); // custode du break
    // poignées de porte
    for (const x of [bx + 0.2, bx - 0.9]) b.f([[x, B - 0.12, zz + out * 1.5], [x + 0.18, B - 0.12, zz + out * 1.5], [x + 0.18, B - 0.08, zz + out * 1.5], [x, B - 0.08, zz + out * 1.5]], DARK, ci);
  }
  // toit, capot, pare-brise, lunette
  b.f([[xrt, H, 0], [wsT, H, 0], [wsT, H, W], [xrt, H, W]], roofC, ci);
  b.f([[wsB, B, 0], [L - 0.18, HD, 0], [L - 0.18, HD, W], [wsB, B, W]], color, ci);
  b.f([[L - 0.18, HD, 0], [L, N, 0], [L, N, W], [L - 0.18, HD, W]], color, ci);
  b.f([[wsB, B, 0.06], [wsT, H, 0.06], [wsT, H, W - 0.06], [wsB, B, W - 0.06]], GLASS, ci);
  for (const [za, zc] of [[0, 0.06], [W - 0.06, W]]) b.f([[wsB, B, za], [wsT, H, za], [wsT, H, zc], [wsB, B, zc]], roofC, ci);
  b.f([[xr, B, W - 0.08], [xrt, H, W - 0.08], [xrt, H, 0.08], [xr, B, 0.08]], GLASS, ci);
  for (const [za, zc] of [[0, 0.08], [W - 0.08, W]]) b.f([[xr, B, zc], [xrt, H, zc], [xrt, H, za], [xr, B, za]], roofC, ci);
  if (xr > 0.02) b.f([[0, B - 0.05, W], [xr, B, W], [xr, B, 0], [0, B - 0.05, 0]], color, ci);  // dessus du coffre
  // face avant : calandre à lames, phares lumineux, pare-chocs, plaque
  const front = (ya, yb2, cols) => { for (const [za, zc, c] of cols) { const f = {i:[[L, ya, za], [L, ya, zc], [L, yb2, zc], [L, yb2, za]].map(b.v), c, ci}; if (c === LAMP) f.e = true; b.faces.push(f); } };
  const g0 = 0.42, g1 = W - 0.42;
  front(S, S + 0.18, [[0, W, PLAST]]);
  front(S + 0.18, N - 0.16, [[0, g0, color], [g0, g1, '#1c2024'], [g1, W, color]]);
  front(N - 0.16, N, [[0, 0.06, color], [0.06, 0.38, LAMP], [0.38, g0, color], [g0, g1, '#3d444c'], [g1, W - 0.38, color], [W - 0.38, W - 0.06, LAMP], [W - 0.06, W, color]]);
  box(b, [L + 0.0, S + 0.04, W / 2 - 0.25], [L + 0.02, S + 0.15, W / 2 + 0.25], '#eeeee8', {back:true, bottom:true});
  // arrière : feux rouges lumineux, hayon, pare-chocs, plaque
  const rear = (za, zc, ya, yb2, c) => { const f = {i:[[0, ya, zc], [0, ya, za], [0, yb2, za], [0, yb2, zc]].map(b.v), c, ci}; if (c === RED) f.e = true; b.faces.push(f); };
  rear(0, W, S, S + 0.16, PLAST);
  for (const [za, zc] of [[0, 0.3], [W - 0.3, W]]) { rear(za, zc, S + 0.16, B - 0.3, color); rear(za, zc, B - 0.3, B - 0.06, RED); }
  rear(0.3, W - 0.3, S + 0.16, B - 0.06, color);
  box(b, [-0.02, S + 0.2, W / 2 - 0.25], [0, S + 0.31, W / 2 + 0.25], '#eeeee8', {front:true, bottom:true});
  // dessous sombre, rétroviseurs
  box(b, [0.25, 0.2, 0.2], [L - 0.3, S, W - 0.2], '#2a2d31', {top:true, bottom:true});
  for (const [z0, s] of [[0, -1], [W, 1]]) { const a = s < 0 ? [z0 - 0.2, z0] : [z0, z0 + 0.2]; box(b, [wsB - 0.15, B + 0.05, a[0]], [wsB - 0.02, B + 0.2, a[1]], o.mirror || DARK); }
  if (o.rack) { // barres de toit : deux longerons et trois traverses
    for (const z of [0.18, W - 0.18]) box(b, [xrt + 0.15, H, z - 0.03], [wsT - 0.1, H + 0.07, z + 0.03], '#1d1f22');
    for (const x of [xrt + 0.35, (xrt + wsT) / 2, wsT - 0.3]) box(b, [x - 0.03, H + 0.07, 0.12], [x + 0.03, H + 0.11, W - 0.12], '#2a2d31');
  }
  const {wheels, rims} = wheelSet([rx, fx], WR, [[-0.02, 0.22], [W + 0.02, W - 0.22]], o.rim);
  const shadow = {verts:[[-0.2, 0.012, -0.15], [L + 0.2, 0.012, -0.15], [L + 0.2, 0.012, W + 0.15], [-0.2, 0.012, W + 0.15]], faces:[{i:[0, 1, 2, 3], c:SHADOW}]};
  return {body:b.mesh(), wheels, rims, shadow, K};
}

// ---------- vélo de course (sur le toit des voitures d'équipe) : rubans dans le plan du vélo, vus des deux côtés ----------
function ribbon(b, p, q, w, c, z) { // tube de p à q (x, y), largeur w, dans le plan z
  const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
  b.f([[p[0] + nx, p[1] + ny, z], [q[0] + nx, q[1] + ny, z], [q[0] - nx, q[1] - ny, z], [p[0] - nx, p[1] - ny, z]], c);
}
/** Vélo de course dans le plan z, roue arrière en x0, au sol y0 ; frame : couleur du cadre ; s : échelle (vélo géant de la caravane). */
export function addBike(b, x0, y0, z, frame, s = 1) {
  const R = 0.34 * s, rear = [x0, y0 + R], front = [x0 + 1.0 * s, y0 + R], bb = [x0 + 0.42 * s, y0 + 0.27 * s], seat = [x0 + 0.3 * s, y0 + 0.92 * s], head = [x0 + 0.92 * s, y0 + 0.88 * s];
  for (const c of [rear, front]) { const n = 12; for (let k = 0; k < n; k++) { const a0 = k / n * 2 * Math.PI, a1 = (k + 1) / n * 2 * Math.PI;
    b.f([[c[0] + R * Math.cos(a0), c[1] + R * Math.sin(a0), z], [c[0] + R * Math.cos(a1), c[1] + R * Math.sin(a1), z], [c[0] + (R - 0.05 * s) * Math.cos(a1), c[1] + (R - 0.05 * s) * Math.sin(a1), z], [c[0] + (R - 0.05 * s) * Math.cos(a0), c[1] + (R - 0.05 * s) * Math.sin(a0), z]], '#16171a'); }
    ribbon(b, [c[0] - R + 0.06, c[1]], [c[0] + R - 0.06, c[1]], 0.012, '#9aa0a6', z); ribbon(b, [c[0], c[1] - R + 0.06], [c[0], c[1] + R - 0.06], 0.012, '#9aa0a6', z); }
  for (const [p, q] of [[rear, bb], [rear, seat], [bb, seat], [bb, head], [seat, head], [head, front]]) ribbon(b, p, q, 0.045 * s, frame, z);
  ribbon(b, [seat[0] - 0.12 * s, seat[1] + 0.06 * s], [seat[0] + 0.1 * s, seat[1] + 0.06 * s], 0.05 * s, '#111111', z); // selle
  ribbon(b, head, [head[0] + 0.08 * s, head[1] + 0.08 * s], 0.04 * s, '#111111', z); ribbon(b, [head[0] + 0.08 * s, head[1] + 0.08 * s], [head[0] + 0.14 * s, head[1] - 0.02 * s], 0.035 * s, '#111111', z); // cintre
}

// ---------- objets géants de la caravane (marques inventées) ----------
/** Chars de la caravane : nom peint sur les flancs, couleurs, objet géant sur le toit, ce qu'ils lancent aux spectateurs. */
export const FLOATS = [
  {id:'camembert', brand:'Camembert du Bocage', color:'#f4ead2', band:'#2e7d4a', ink:'#2e5a2a', gift:'bonbon'},
  {id:'glace', brand:'Glaces Mouette', color:'#e9f4fb', band:'#e87ab0', ink:'#d04f8e', gift:'bonbon'},
  {id:'casquette', brand:'Casquettes Pédale Douce', color:'#f6d12a', band:'#1f3a8a', ink:'#1f3a8a', gift:'casquette'},
  {id:'bouteille', brand:'Eau des Falaises', color:'#dff1fb', band:'#2a6fb5', ink:'#1f4f8a', gift:'casquette'},
  {id:'berlingot', brand:'Bonbons Berlingot', color:'#ffffff', band:'#d8312f', ink:'#b2232a', gift:'bonbon'},
  {id:'velo', brand:'Cycles Grand Braquet', color:'#2e9d5a', band:'#f6d12a', ink:'#ffffff', gift:'casquette'},
];
function giantObject(b, id, L, H, W) {
  const cx = L * 0.45, cz = W / 2, y0 = H + 0.12;
  box(b, [0.5, H, 0.2], [L - 1.4, y0, W - 0.2], '#3a3f45');                                   // plateau sur le toit
  switch (id) {
    case 'camembert': { // boîte ronde géante, couvercle avec étiquette verte
      drum(b, cx, cz, 1.05, y0, y0 + 0.55, 14, '#e6c99a'); drum(b, cx, cz, 1.08, y0 + 0.42, y0 + 0.6, 14, '#d9b77e');
      cone(b, cx, cz, 1.08, y0 + 0.6, y0 + 0.62, 14, '#f4ead2'); drum(b, cx, cz, 0.6, y0 + 0.6, y0 + 0.64, 12, '#2e7d4a'); break; }
    case 'glace': { // cornet géant, trois boules
      cone(b, cx, cz, 0.55, y0 + 1.9, y0, 10, ['#c98a4b', '#b37838']);
      drum(b, cx, cz, 0.6, y0 + 1.85, y0 + 2.05, 10, '#d9a066');
      for (const [dy, r, c] of [[2.2, 0.6, '#f6a6c1'], [2.75, 0.55, '#fff1c9'], [3.25, 0.45, '#8a5a3a']]) { drum(b, cx, cz, r, y0 + dy - r * 0.6, y0 + dy + r * 0.3, 10, c); cone(b, cx, cz, r, y0 + dy + r * 0.3, y0 + dy + r * 0.75, 10, c); }
      break; }
    case 'casquette': { // casquette géante jaune, visière bleue
      drum(b, cx, cz, 0.95, y0, y0 + 0.35, 14, '#f6d12a'); cone(b, cx, cz, 0.95, y0 + 0.35, y0 + 1.05, 14, ['#f6d12a', '#efc51a']);
      cone(b, cx, cz, 0.12, y0 + 1.02, y0 + 1.12, 6, '#1f3a8a');
      box(b, [cx + 0.8, y0 + 0.02, cz - 0.7], [cx + 1.75, y0 + 0.1, cz + 0.7], '#1f3a8a'); break; }
    case 'bouteille': { // bouteille d'eau géante couchée en long ? debout : corps, épaule, goulot, bouchon bleu, étiquette
      drum(b, cx, cz, 0.55, y0, y0 + 1.7, 12, '#cfe9f8'); drum(b, cx, cz, 0.57, y0 + 0.6, y0 + 1.1, 12, '#2a6fb5');
      cone(b, cx, cz, 0.55, y0 + 1.7, y0 + 2.3, 12, '#cfe9f8'); drum(b, cx, cz, 0.2, y0 + 2.15, y0 + 2.45, 8, '#cfe9f8'); drum(b, cx, cz, 0.22, y0 + 2.45, y0 + 2.65, 8, '#2a6fb5'); break; }
    case 'berlingot': { // berlingot géant : pyramide à rayures rouges et blanches, emballage tortillé de chaque côté
      cone(b, cx, cz, 1.0, y0 + 0.1, y0 + 1.6, 4, ['#d8312f', '#ffffff', '#d8312f', '#ffffff'], Math.PI / 4);
      for (const s of [-1, 1]) { const x = cx + s * 1.25; b.f([[x, y0 + 0.5, cz - 0.35], [x, y0 + 1.1, cz - 0.35], [x - s * 0.5, y0 + 0.8, cz]], '#f2c230'); b.f([[x, y0 + 0.5, cz + 0.35], [x, y0 + 1.1, cz + 0.35], [x - s * 0.5, y0 + 0.8, cz]], '#f2c230'); }
      break; }
    case 'velo': for (const dz of [-0.03, 0.03]) addBike(b, cx - 1.3, y0, cz + dz, '#f6d12a', 1.7); break; // grand vélo jaune (deux plans proches : épaisseur)
  }
}

/** Char de la caravane : break de la couleur de la marque, bande, objet géant sur le toit. */
export function floatModel(f) {
  const m = carModel('break', f.color, {band:f.band, roof:f.color});
  const b = builder(); giantObject(b, f.id, m.K.len, m.K.roof, m.K.wid);
  m.extra = b.mesh();
  return m;
}

/** Voiture d'équipe : break aux couleurs de l'équipe, barres de toit, trois vélos de rechange. */
export function teamCarModel(color, frame) {
  const m = carModel('break', color, {rack:true, band:'#ffffff'}), K = m.K, b = builder();
  for (const [k, z] of [[0, 0.42], [1, K.wid / 2], [2, K.wid - 0.42]]) addBike(b, K.rearTop + 0.35 + (k % 2) * 0.12, K.roof + 0.11, z, frame);
  m.extra = b.mesh();
  return m;
}
/** Voiture rouge de la direction de course : berline rouge, gyrophare et panneau sur le toit. */
export function directorModel() {
  const m = carModel('berline', '#c8202f'), K = m.K, b = builder();
  box(b, [K.rearTop + 0.6, K.roof, K.wid / 2 - 0.5], [K.wsT - 0.2, K.roof + 0.32, K.wid / 2 + 0.5], '#ffffff');
  const f = {i:[[K.rearTop + 0.75, K.roof + 0.32, K.wid / 2 - 0.12], [K.rearTop + 0.95, K.roof + 0.32, K.wid / 2 - 0.12], [K.rearTop + 0.95, K.roof + 0.45, K.wid / 2 - 0.12], [K.rearTop + 0.75, K.roof + 0.45, K.wid / 2 - 0.12]].map(b.v), c:'#ffb21a', e:true};
  b.faces.push(f);
  m.extra = b.mesh();
  return m;
}
/** Voiture-balai : fourgon blanc, balai géant fixé sur le toit (manche et paille). */
export function broomModel() {
  const m = carModel('fourgon', '#f3f4f1', {band:'#2a6fb5'}), K = m.K, b = builder();
  box(b, [0.4, K.roof + 0.2, K.wid / 2 - 0.05], [3.2, K.roof + 0.3, K.wid / 2 + 0.05], '#8a5a32');
  for (const x of [1, 2.6]) box(b, [x, K.roof, K.wid / 2 - 0.04], [x + 0.08, K.roof + 0.22, K.wid / 2 + 0.04], '#3a3f45');
  b.f([[3.2, K.roof + 0.25, K.wid / 2 - 0.45], [3.9, K.roof + 0.05, K.wid / 2 - 0.6], [3.9, K.roof + 0.05, K.wid / 2 + 0.6], [3.2, K.roof + 0.25, K.wid / 2 + 0.45]], '#d9b15a');
  b.f([[3.2, K.roof + 0.35, K.wid / 2 - 0.45], [3.9, K.roof + 0.55, K.wid / 2 - 0.6], [3.9, K.roof + 0.55, K.wid / 2 + 0.6], [3.2, K.roof + 0.35, K.wid / 2 + 0.45]], '#cfa64e');
  for (const z of [K.wid / 2 - 0.6, K.wid / 2 + 0.6]) b.f([[3.2, K.roof + 0.25, z * 0.25 + K.wid / 2 * 0.75], [3.9, K.roof + 0.05, z], [3.9, K.roof + 0.55, z], [3.2, K.roof + 0.35, z * 0.25 + K.wid / 2 * 0.75]], '#c49a44');
  m.extra = b.mesh();
  return m;
}

// ---------- moto (gendarmerie, télévision) : roues, carénage, réservoir, pilote et passager ----------
export const MOTO = {len:2.2, wid:0.8, wheel:0.31};
/** Moto : couleur du carénage, du pilote (blouson) et du casque ; cam : passager cadreur avec sa caméra à l'épaule. */
export function motoModel(fairing, jacket, helmet, cam = false) {
  const b = builder(), W = MOTO.wid, zc = W / 2, wr = MOTO.wheel, rx = 0.35, fx = 1.82, ci = b.v([1.1, 0.75, zc]);
  // cadre et moteur
  box(b, [0.55, 0.28, zc - 0.17], [1.35, 0.62, zc + 0.17], '#3a3f45');
  box(b, [0.65, 0.18, zc + 0.12], [1.45, 0.3, zc + 0.22], CHROME);                                    // pot d'échappement
  // carénage avant (bulle et flancs), réservoir, selle, coffres latéraux
  b.f([[1.35, 0.55, zc - 0.25], [1.85, 0.62, zc - 0.22], [1.95, 1.05, zc - 0.16], [1.5, 1.08, zc - 0.22]], fairing, ci);
  b.f([[1.35, 0.55, zc + 0.25], [1.5, 1.08, zc + 0.22], [1.95, 1.05, zc + 0.16], [1.85, 0.62, zc + 0.22]], fairing, ci);
  b.f([[1.85, 0.62, zc - 0.22], [1.85, 0.62, zc + 0.22], [1.95, 1.05, zc + 0.16], [1.95, 1.05, zc - 0.16]], fairing, ci);
  { const f = {i:[[1.951, 0.85, zc - 0.07], [1.951, 0.85, zc + 0.07], [1.951, 0.95, zc + 0.07], [1.951, 0.95, zc - 0.07]].map(b.v), c:LAMP, ci, e:true}; b.faces.push(f); }
  b.f([[1.5, 1.08, zc - 0.18], [1.95, 1.05, zc - 0.14], [1.85, 1.32, zc - 0.12], [1.62, 1.3, zc - 0.15]], '#7fa3bd'); // bulle teintée
  box(b, [1.0, 0.62, zc - 0.2], [1.45, 0.86, zc + 0.2], fairing);                                     // réservoir
  box(b, [0.35, 0.68, zc - 0.17], [1.05, 0.8, zc + 0.17], '#1d1f22');                                 // selle
  for (const z of [[0.08, 0.22], [W - 0.22, W - 0.08]]) box(b, [0.2, 0.5, z[0]], [0.52, 0.74, z[1]], fairing); // valises
  { const f = {i:[[0.14, 0.62, zc - 0.1], [0.14, 0.62, zc + 0.1], [0.14, 0.7, zc + 0.1], [0.14, 0.7, zc - 0.1]].map(b.v), c:RED, ci, e:true}; b.faces.push(f); }
  box(b, [1.72, 0.3, zc - 0.04], [1.8, 1.0, zc + 0.04], CHROME);                                     // fourche
  box(b, [1.55, 1.04, zc - 0.36], [1.6, 1.08, zc + 0.36], '#1d1f22');                                 // guidon
  // pilote : jambes, buste penché, bras, casque intégral
  const rider = (x0, y0, jk, hm, lean) => {
    for (const z of [zc - 0.2, zc + 0.12]) { box(b, [x0, y0, z], [x0 + 0.42, y0 + 0.16, z + 0.08], '#1f2430'); box(b, [x0 + 0.34, y0 - 0.45, z], [x0 + 0.46, y0, z + 0.08], '#1f2430'); }
    b.f([[x0 - 0.05, y0 + 0.1, zc - 0.21], [x0 + 0.25, y0 + 0.1, zc - 0.21], [x0 + 0.25 + lean, y0 + 0.68, zc - 0.19], [x0 + lean, y0 + 0.7, zc - 0.19]], jk, ci);
    b.f([[x0 - 0.05, y0 + 0.1, zc + 0.21], [x0 + lean, y0 + 0.7, zc + 0.19], [x0 + 0.25 + lean, y0 + 0.68, zc + 0.19], [x0 + 0.25, y0 + 0.1, zc + 0.21]], jk, ci);
    b.f([[x0 - 0.05, y0 + 0.1, zc - 0.21], [x0 + lean, y0 + 0.7, zc - 0.19], [x0 + lean, y0 + 0.7, zc + 0.19], [x0 - 0.05, y0 + 0.1, zc + 0.21]], jk, ci); // dos
    b.f([[x0 + lean, y0 + 0.7, zc - 0.19], [x0 + 0.25 + lean, y0 + 0.68, zc - 0.19], [x0 + 0.25 + lean, y0 + 0.68, zc + 0.19], [x0 + lean, y0 + 0.7, zc + 0.19]], jk, ci);
    b.f([[x0 + 0.25, y0 + 0.1, zc - 0.21], [x0 + 0.25, y0 + 0.1, zc + 0.21], [x0 + 0.25 + lean, y0 + 0.68, zc + 0.19], [x0 + 0.25 + lean, y0 + 0.68, zc - 0.19]], jk, ci);
    const hx = x0 + lean + 0.13, hy = y0 + 0.86;
    drum(b, hx, zc, 0.15, hy - 0.13, hy + 0.06, 8, hm); cone(b, hx, zc, 0.15, hy + 0.06, hy + 0.11, 8, hm);
    box(b, [hx + 0.1, hy - 0.06, zc - 0.1], [hx + 0.16, hy + 0.03, zc + 0.1], '#26303a');               // visière
  };
  rider(0.62, 0.78, jacket, helmet, 0.22);
  for (const z of [zc - 0.24, zc + 0.2]) box(b, [0.95, 1.18, z], [1.58, 1.26, z + 0.06], jacket);      // bras jusqu'au guidon
  if (cam) { // passager cadreur, assis à l'envers, caméra à l'épaule
    rider(0.2, 0.86, '#1f2a44', '#f2f2f2', -0.12);
    box(b, [-0.35, 1.38, zc + 0.14], [0.2, 1.62, zc + 0.34], '#1d1f24'); drum(b, -0.38, zc + 0.24, 0.08, 1.44, 1.56, 6, '#3c4a58');
  }
  // roue unique par essieu : flanc et jante des deux côtés (deux demi-roues adossées)
  const {wheels, rims} = wheelSet([rx, fx], wr, [[zc - 0.06, zc], [zc + 0.06, zc]], '#9aa0a6');
  const shadow = {verts:[[-0.1, 0.012, -0.05], [MOTO.len + 0.1, 0.012, -0.05], [MOTO.len + 0.1, 0.012, W + 0.05], [-0.1, 0.012, W + 0.05]], faces:[{i:[0, 1, 2, 3], c:SHADOW}]};
  return {body:b.mesh(), wheels, rims, shadow, K:{len:MOTO.len, wid:W, wheel:wr}};
}

// ---------- hélicoptère de la télévision : fuselage profilé, poutre de queue, patins, rotor, boule caméra ----------
function loft(b, secs, color, glass, ci) { // sections octogonales {x, y, w, h} reliées en quadrilatères ; glass(k, j) : vitre
  const ring = (s) => Array.from({length:8}, (_, j) => { const a = j / 8 * 2 * Math.PI + Math.PI / 8; return [s.x, s.y + Math.sin(a) * s.h / 2, s.z + Math.cos(a) * s.w / 2]; });
  const rs = secs.map(ring);
  for (let k = 0; k < rs.length - 1; k++) for (let j = 0; j < 8; j++) {
    const a = rs[k][j], bb = rs[k][(j + 1) % 8], c = rs[k + 1][(j + 1) % 8], d = rs[k + 1][j];
    b.f([a, bb, c, d], glass && glass(k, j) ? GLASS : color, ci);
  }
  b.f([...rs[rs.length - 1]].reverse(), color, ci); b.f(rs[0], color, ci);
}
export const HELI = {len:10.4, rotor:5.2};
/** Hélicoptère de la télévision (repère : nez vers +x, x = 0 au bout de la queue, patins en y = 0) ; angle du rotor. */
export function heliModel(angle = 0) {
  const b = builder(), Z = 0, ci = b.v([7.2, 1.3, Z]);
  const body = [{x:5.0, y:1.45, w:0.9, h:1.0}, {x:5.6, y:1.35, w:1.5, h:1.6}, {x:7.0, y:1.3, w:1.7, h:1.75}, {x:8.4, y:1.2, w:1.6, h:1.5}, {x:9.4, y:1.0, w:1.1, h:0.95}, {x:9.9, y:0.95, w:0.4, h:0.4}].map((s) => ({...s, z:Z}));
  // vitres : flancs hauts de la cabine (j = 0 et 3), puis tout le haut du nez (bulle) ; j = 1 et 2 : dessus, 4 à 7 : dessous
  loft(b, body, '#f4f5f2', (k, j) => (k === 2 && (j === 0 || j === 3)) || (k >= 3 && j <= 3), ci);
  const bandC = '#1f5ab0'; // bande bleue de la chaîne, en saillie sur les flancs
  for (const s of [-1, 1]) b.f([[5.6, 0.9, Z + s * 0.79], [8.4, 0.85, Z + s * 0.83], [8.4, 1.05, Z + s * 0.83], [5.6, 1.1, Z + s * 0.79]].map((p) => [p[0], p[1], p[2] + s * 0.03]), bandC, ci);
  const ci2 = b.v([3, 1.7, Z]);
  loft(b, [{x:0.4, y:1.85, w:0.22, h:0.3, z:Z}, {x:5.2, y:1.6, w:0.5, h:0.6, z:Z}], '#f4f5f2', null, ci2); // poutre de queue
  b.f([[0.2, 1.8, Z], [1.1, 1.8, Z], [0.7, 3.0, Z], [0.15, 3.05, Z]], bandC);                               // dérive (vue des deux côtés)
  b.f([[0.9, 1.75, Z - 0.9], [1.6, 1.75, Z - 0.9], [1.6, 1.75, Z + 0.9], [0.9, 1.75, Z + 0.9]], '#f4f5f2'); // empennage
  drum(b, 4.8, Z, 0.45, 2.15, 2.5, 8, '#d9dcdf');                                                           // capot moteur
  drum(b, 6.4, Z, 0.12, 2.15, 2.55, 6, '#3a3f45');                                                          // mât du rotor
  // patins : deux tubes et quatre jambes
  for (const s of [-1, 1]) { box(b, [5.0, 0, Z + s * 0.95 - 0.05], [9.0, 0.08, Z + s * 0.95 + 0.05], '#3a3f45');
    for (const x of [5.8, 8.0]) box(b, [x, 0.08, Z + s * 0.8 - 0.04], [x + 0.08, 0.65, Z + s * 0.8 + 0.04], '#3a3f45'); }
  drum(b, 9.6, Z, 0.22, 0.4, 0.75, 8, '#2b2f36');                                                           // boule caméra sous le nez
  const f = {i:[[9.83, 0.5, Z - 0.1], [9.83, 0.5, Z + 0.1], [9.83, 0.66, Z + 0.1], [9.83, 0.66, Z - 0.1]].map(b.v), c:'#4c7aa0', ci}; b.faces.push(f);
  const body2 = b.mesh();
  // rotor principal (deux pales) et rotor de queue, tournés de angle
  const r = builder(), R = HELI.rotor;
  for (const a of [angle, angle + Math.PI]) { // pale : du moyeu au bout, largeur 2w, vue des deux côtés
    const d = [Math.cos(a), -Math.sin(a)], w = 0.16, n = [-d[1] * w, d[0] * w], y = 2.56;
    r.f([[6.4 + n[0], y, Z + n[1]], [6.4 + d[0] * R + n[0], y, Z + d[1] * R + n[1]], [6.4 + d[0] * R - n[0], y, Z + d[1] * R - n[1]], [6.4 - n[0], y, Z - n[1]]], '#2b2f36'); }
  for (const a of [angle * 3, angle * 3 + Math.PI]) { const c = Math.cos(a), s = Math.sin(a);
    r.f([[0.5, 2.6, Z + 0.15], [0.5 + c * 0.7, 2.6 + s * 0.7, Z + 0.15], [0.5 + c * 0.7 + 0.08, 2.6 + s * 0.7 + 0.08, Z + 0.15], [0.58, 2.68, Z + 0.15]], '#2b2f36'); }
  return {body:body2, rotor:r.mesh()};
}

// ---------- pose et transformation (même convention que colibri.js) ----------
/** Pose d'un véhicule de modèle K roulant sur l'axe x : centre (x, z), sens dir (+1 vers +x, −1 vers −x), angle des roues. */
export function carPose(K, x, dir, z) {
  return {x, y:0, z, dir:dir < 0 ? -1 : 1, yaw:dir < 0 ? Math.PI : 0, roll:-x * (dir < 0 ? -1 : 1) / K.wheel, pivot:[K.len / 2, 0, K.wid / 2]};
}
function xform(m, p, rz = 0, c = null) {
  const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), cz = Math.cos(rz), sz = Math.sin(rz), P = p.pivot;
  return {faces:m.faces, verts:m.verts.map(([x, y, z]) => {
    if (rz && c) { const dx = x - c[0], dy = y - c[1]; x = c[0] + dx * cz - dy * sz; y = c[1] + dx * sz + dy * cz; }
    const a = x - P[0], bz = z - P[2];
    return [p.x + a * cy + bz * sy, p.y + y, p.z - a * sy + bz * cy];
  })};
}
/** Point local → monde à la pose p. */
export const worldOf = (p, pt) => xform({verts:[pt], faces:[]}, p).verts[0];
/** Maillages d'un modèle (body, extra, roues, jantes qui tournent, ombre) à la pose p. */
export function modelMeshes(M, p, sunny = true) {
  const out = [xform(M.body, p), ...M.wheels.map((w) => xform(w, p)), ...M.rims.map((r) => xform(r.mesh, p, p.roll, [r.cx, r.cy]))];
  if (M.extra) out.push(xform(M.extra, p));
  if (sunny && M.shadow) out.push(xform(M.shadow, p));
  return out;
}
/** Hélicoptère à la position pos (centre du fuselage), cap yaw (0 : nez vers +x), angle du rotor. */
export function heliMeshes(pos, yaw, angle) {
  const m = heliModel(angle), p = {x:pos[0], y:pos[1], z:pos[2], yaw, pivot:[7, 1.3, 0]};
  return [xform(m.body, p), xform(m.rotor, p)];
}

// ---------- peintures dans le plan des flancs (nom de la marque, numéro) ----------
function decal(world, O, U, V, ext, project, camF, paint) {
  const at = (u, v) => world([O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v, O[2] + U[2] * u + V[2] * v]);
  const o = at(0, 0), u1 = at(1, 0), v1 = at(0, 1), dm = project(o);
  const ds = ext.map(([u, v]) => project(at(u / 100, v / 100))).filter(Boolean).map((q) => q[2]);
  const bias = dm && ds.length ? Math.max(0.3, dm[2] - Math.min(...ds) + 0.1) : 0.3;
  return {pos:o, h:1, px:1, bias, draw:(g) => {
    const q = project(o), b = project(u1), c = project(v1);
    if (!q || !b || !c) return;
    const k = camF / q[2];
    g.save(); g.scale(1 / k, 1 / k); g.translate(-q[0], -q[1]);
    g.transform((b[0] - q[0]) / 100, (b[1] - q[1]) / 100, (c[0] - q[0]) / 100, (c[1] - q[1]) / 100, q[0], q[1]);
    paint(g);
    g.restore();
  }};
}
const SANS = '"Segoe UI", "Trebuchet MS", Arial, sans-serif';
/** Côté du véhicule tourné vers la caméra : true si c'est le flanc z = wid. */
const sideW = (p, camPos) => Math.sin(p.yaw) * (camPos[0] - p.x) + Math.cos(p.yaw) * (camPos[2] - p.z) > 0;
/** Inscription peinte sur le flanc visible (texte et couleur), au-dessus des passages de roue ; sub : petite ligne dessous. */
export function sideText(M, p, project, camF, camPos, text, ink, sub = null) {
  const K = M.K, w = sideW(p, camPos), zz = w ? K.wid + 0.016 : -0.016, sgn = w ? -1 : 1;
  const world = (pt) => worldOf(p, pt), half = (K.len * 0.42) * 100;
  return decal(world, [K.len * 0.5, (K.sill + K.belt) / 2 + 0.06, zz], [sgn, 0, 0], [0, -1, 0], [[-half, -30], [half, -30], [-half, 30], [half, 30]], project, camF, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.font = `italic 900 ${sub ? 24 : 30}px ${SANS}`; g.fillText(text, 0, sub ? -8 : 0, half * 1.9);
    if (sub) { g.font = `700 14px ${SANS}`; g.fillText(sub, 0, 16, half * 1.9); }
  });
}

// ---------- coureur du peloton (sprite 2D de profil) ----------
const S = 0.04;
/** Coureur sur son vélo, de profil (face : +1 vers la droite de l'écran) ; maillot, cuissard, casque ; ph : pédalier. */
export function riderSprite(pos, jersey, helmet, face, ph, o = {}) {
  return {pos, px:46, h:46 * S, bias:0.2, draw:(g) => {
    if (face < 0) g.scale(-1, 1);
    const P = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    // roues à rayons, cadre de la couleur de l'équipe
    for (const wx of [-10, 10]) { g.strokeStyle = '#151515'; g.lineWidth = 1.5; g.beginPath(); g.arc(wx, -7, 6.6, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(190,195,200,0.8)'; g.lineWidth = 0.35; for (let k = 0; k < 4; k++) { const a = ph * 0.6 + k * Math.PI / 4; g.beginPath(); g.moveTo(wx - Math.cos(a) * 6, -7 - Math.sin(a) * 6); g.lineTo(wx + Math.cos(a) * 6, -7 + Math.sin(a) * 6); g.stroke(); } }
    g.strokeStyle = o.frame || '#d8d8d8'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-10, -7); g.lineTo(-2, -7); g.lineTo(-4, -18); g.lineTo(7, -17); g.lineTo(-2, -7); g.moveTo(-10, -7); g.lineTo(-4, -18); g.moveTo(7, -17); g.lineTo(10, -7); g.stroke();
    g.strokeStyle = '#151515'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(7, -17); g.lineTo(8.5, -19); g.quadraticCurveTo(11, -19, 10, -15.5); g.stroke(); // cintre
    P(-7, -19.6, 5.5, 1.3, '#151515');                                                                 // selle
    const px = Math.cos(ph) * 3.4, py = Math.sin(ph) * 3.4, skin = o.skin || '#e0ac85';
    // jambe du fond, puis jambe de devant (cuissard noir, mollet nu, chaussure blanche)
    for (const [s, sh] of [[-1, 'rgba(0,0,0,0.25)'], [1, null]]) {
      const fx = -2 + px * s, fy = -7 + py * s, kx = 2 + px * s * 0.4, ky = -13 + py * s * 0.3;
      poly([[-5, -20], [-1.5, -20], [kx + 1.2, ky], [kx - 1.2, ky + 0.6]], o.shorts || '#151515');
      poly([[kx - 1, ky], [kx + 1, ky], [fx + 0.8, fy], [fx - 0.9, fy]], skin); P(fx - 1.6, fy - 0.4, 3.4, 1.2, '#f4f4f4');
      if (sh) { g.fillStyle = sh; g.fillRect(fx - 1.6, fy - 0.4, 3.4, 1.2); }
    }
    poly([[-6, -19.5], [-1, -21], [8.5, -28], [5, -31.5]], jersey);                                 // buste couché
    if (o.stripe) poly([[-4.5, -20.4], [-2.6, -20.9], [6.8, -29.2], [5.2, -30.4]], o.stripe);
    poly([[5, -29.5], [7.2, -30.5], [9.6, -19], [8, -18.6]], jersey);                                  // bras
    P(8, -19.6, 2, 1.6, skin);
    g.fillStyle = skin; g.beginPath(); g.ellipse(8.6, -33.2, 3.2, 2.9, 0, 0, 7); g.fill();           // tête
    g.fillStyle = helmet; g.beginPath(); g.ellipse(8, -35.2, 4.3, 2.7, -0.15, Math.PI, 0); g.fill(); g.fillRect(3.8, -35.4, 8.4, 1);
    P(9.4, -34, 2.8, 1, '#151515');                                                                   // lunettes
    if (o.number) { P(-3.5, -24.5, 4, 3, '#ffffff'); P(-2.8, -23.7, 2.6, 0.5, '#151515'); }           // dossard
  }};
}

/** Petit objet lancé par la caravane : casquette ou bonbon ; spin : rotation. */
export function giftSprite(pos, kind, spin, color) {
  return {pos, px:8, h:8 * S, draw:(g) => {
    g.rotate(spin);
    if (kind === 'casquette') { g.fillStyle = color; g.beginPath(); g.ellipse(0, -2, 3, 2, 0, Math.PI, 0); g.fill(); g.fillRect(1, -2.2, 3.6, 0.9); }
    else { g.fillStyle = color; g.beginPath(); g.ellipse(0, -2, 1.8, 1.3, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-1.8, -2); g.lineTo(-3.4, -3.2); g.lineTo(-3.4, -0.8); g.fill(); g.beginPath(); g.moveTo(1.8, -2); g.lineTo(3.4, -3.2); g.lineTo(3.4, -0.8); g.fill(); }
  }};
}
/** Drapeau tenu au-dessus de la tête d'un spectateur de dos (pos : main levée) ; kind : 'fr', 'jaune', 'pois', 'normandie'. */
export function flagSprite(pos, kind, wave) {
  return {pos, px:24, h:24 * S, draw:(g) => {
    const k = Math.sin(wave) * 0.9, w = 9, h = 6, top = -24;
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, top); g.stroke();
    const quad = (u0, u1, v0, v1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(u0 * w, top + v0 * h + k * u0); g.lineTo(u1 * w, top + v0 * h + k * u1); g.lineTo(u1 * w, top + v1 * h + k * u1); g.lineTo(u0 * w, top + v1 * h + k * u0); g.fill(); };
    if (kind === 'jaune') quad(0, 1, 0, 1, '#f6d12a');
    else if (kind === 'normandie') { quad(0, 1, 0, 1, '#d8312f'); g.fillStyle = '#f2c230'; g.fillRect(2, top + 1.5 + k * 0.2, 1.8, 1.1); g.fillRect(5.2, top + 3.2 + k * 0.6, 1.8, 1.1); }
    else if (kind === 'pois') { quad(0, 1, 0, 1, '#ffffff'); g.fillStyle = '#d8312f'; for (const [u, v] of [[0.2, 0.3], [0.55, 0.25], [0.8, 0.6], [0.35, 0.72]]) { g.beginPath(); g.arc(u * w, top + v * h + k * u, 0.9, 0, 7); g.fill(); } }
    else ['#1f4fb0', '#ffffff', '#d8312f'].forEach((c, i) => quad(i / 3, (i + 1) / 3, 0, 1, c));
  }};
}
