// Les six stands de Camille en 3D (maillages du moteur poly3d), d'après cdc/maquettes/objets.html.
// Repère : table vers x ∈ [−2,2 ; −0,4], z ∈ [3 ; 3,8], face avant (côté file) en z = 3 ; Camille en [−1,3 ; 0 ; 4,3].
// Utilise les globaux des moteurs (T, STAND_M) : à n'appeler qu'une fois les moteurs chargés.

const box = (a, b, c) => T.box(a, b, c);
const quad = (a, b, c, d, col) => ({verts:[a, b, c, d], faces:[{i:[0, 1, 2, 3], c:col}]});
// roue : octogone dans le plan x-y, épaisseur selon z
function wheel(x, y, r, z0, z1, c) {
  const prof = []; for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; prof.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
  return T.prism(prof, z0, z1, c);
}

// presse, carafe, gobelets et citrons posés sur le plateau (hauteur y)
function tableTop(x0, y, z, luxe) {
  const m = [];
  m.push(box([x0, y, z], [x0 + 0.16, y + 0.05, z + 0.16], '#bfe0ef'));
  m.push(T.prism([[x0 + 0.03, y + 0.05], [x0 + 0.08, y + 0.14], [x0 + 0.13, y + 0.05]], z + 0.05, z + 0.11, '#eaf7fd'));
  m.push(box([x0 + 0.3, y, z + 0.02], [x0 + 0.42, y + 0.22, z + 0.14], '#f7e36a'));
  m.push(box([x0 + 0.29, y + 0.2, z + 0.01], [x0 + 0.43, y + 0.23, z + 0.15], '#cfe8f5'));
  for (let k = 0; k < 4; k++) m.push(box([x0 + 0.6 + k * 0.11, y, z + 0.03], [x0 + 0.67 + k * 0.11, y + (luxe ? 0.13 : 0.17), z + 0.1], luxe ? '#dff1f8' : '#ffffff'));
  for (let k = 0; k < 5; k++) m.push(box([x0 + 1.05 + k * 0.07, y, z + 0.03 + (k % 2) * 0.05], [x0 + 1.11 + k * 0.07, y + 0.06, z + 0.09 + (k % 2) * 0.05], '#f5d614'));
  return m;
}
// sacs posés au sol sous la table : filet de citrons, sucre, paquet de gobelets
function groundBags(x0, z) {
  return [
    box([x0, 0, z], [x0 + 0.34, 0.24, z + 0.3], '#f2b21a'), box([x0 + 0.12, 0.24, z + 0.1], [x0 + 0.22, 0.29, z + 0.2], '#c0392b'),
    box([x0 + 0.45, 0, z + 0.04], [x0 + 0.7, 0.3, z + 0.24], '#f3ecd8'), box([x0 + 0.49, 0.08, z + 0.03], [x0 + 0.66, 0.2, z + 0.04], '#1f5ab0'),
    box([x0 + 0.82, 0, z + 0.08], [x0 + 0.96, 0.36, z + 0.22], '#ffffff'),
  ];
}
// chaise pliante, à côté de Camille
function chair(x, z) {
  return [
    box([x, 0.4, z], [x + 0.4, 0.44, z + 0.38], '#2e6b9e'), box([x, 0.44, z + 0.34], [x + 0.4, 0.82, z + 0.38], '#2e6b9e'),
    ...[[x, z], [x + 0.37, z], [x, z + 0.35], [x + 0.37, z + 0.35]].map(([a, b]) => box([a, 0, b], [a + 0.03, 0.4, b + 0.03], '#9aa0a6')),
  ];
}
// auvent rayé : poteaux aux quatre coins, toile en bandes et lambrequin à l'avant
function awning(x0, x1, z0, z1, y, c1, c2, post, n) {
  const m = [];
  [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([x, z]) => m.push(box([x - 0.03, 0.8, z - 0.03], [x + 0.03, y - 0.05, z + 0.03], post)));
  const w = (x1 - x0 + 0.3) / n;
  for (let k = 0; k < n; k++) {
    const a = x0 - 0.15 + k * w, b = a + w, c = k % 2 ? c2 : c1;
    m.push(quad([a, y + 0.1, z0 - 0.35], [b, y + 0.1, z0 - 0.35], [b, y, z1 + 0.2], [a, y, z1 + 0.2], c));
    m.push(T.prism([[a, y + 0.1], [b, y + 0.1], [(a + b) / 2, y - 0.08]], z0 - 0.37, z0 - 0.35, c));
  }
  return m;
}
// planche de nom (le texte est un sprite, voir signSprite)
function nameBoard(x, y, z, w) { return [box([x - w / 2, y, z], [x + w / 2, y + 0.26, z + 0.03], '#f0ead0'), box([x - w / 2 - 0.03, y - 0.03, z + 0.01], [x + w / 2 + 0.03, y + 0.29, z + 0.025], '#6b4423')]; }

const LEVELS = [
  // 0 : table pliante, sacs au sol, chaise
  () => [
    box([-2.0, 0.7, 3.1], [-0.6, 0.74, 3.7], '#ece8de'), box([-2.02, 0.66, 3.08], [-0.58, 0.7, 3.72], '#cfcac0'),
    ...[[-1.95, 3.15], [-0.7, 3.15], [-1.95, 3.6], [-0.7, 3.6]].map(([x, z]) => box([x, 0, z], [x + 0.04, 0.66, z + 0.04], '#9aa0a6')),
    ...groundBags(-1.85, 3.25), ...tableTop(-1.85, 0.74, 3.3, false), ...chair(-0.35, 4.15),
  ],
  // 1 : table avec rallonges (plateau allongé, abattants de teinte différente)
  () => [
    box([-2.0, 0.72, 3.05], [-0.6, 0.76, 3.75], '#c8955a'),
    box([-2.7, 0.72, 3.05], [-2.0, 0.755, 3.75], '#d8a86a'), box([-0.6, 0.72, 3.05], [0.1, 0.755, 3.75], '#d8a86a'),
    box([-2.02, 0.72, 3.04], [-1.98, 0.765, 3.76], '#8a5a32'), box([-0.62, 0.72, 3.04], [-0.58, 0.765, 3.76], '#8a5a32'),
    ...[-2.6, -1.95, -0.7, 0.0].flatMap((x) => [box([x, 0, 3.1], [x + 0.06, 0.72, 3.16], '#8a5a32'), box([x, 0, 3.64], [x + 0.06, 0.72, 3.7], '#8a5a32')]),
    ...groundBags(-2.4, 3.25), ...groundBags(-1.2, 3.3).slice(0, 2), ...tableTop(-1.85, 0.76, 3.3, false), ...chair(0.3, 4.15),
  ],
  // 2 : table à roulettes et auvent (stand du monde partagé)
  () => STAND_M.slice(),
  // 3 : table de luxe : meuble verni à panneaux, poignées, auvent, pancarte « CAMILLE »
  () => [
    box([-2.4, 0.15, 3.0], [-0.2, 0.86, 3.8], '#7a4a28'), box([-2.46, 0.86, 2.94], [-0.14, 0.92, 3.86], '#a0683a'),
    ...[0, 1, 2].map((k) => box([-2.3 + k * 0.7, 0.25, 2.98], [-1.7 + k * 0.7, 0.76, 3.0], '#8f5a32')),
    ...[0, 1, 2].map((k) => box([-2.05 + k * 0.7, 0.48, 2.95], [-1.95 + k * 0.7, 0.53, 2.98], '#d4af37')),
    box([-2.5, 0.55, 3.3], [-2.4, 0.6, 3.5], '#d4af37'), box([-0.2, 0.55, 3.3], [-0.1, 0.6, 3.5], '#d4af37'),
    ...[[-2.35, 3.05], [-0.35, 3.05], [-2.35, 3.65], [-0.35, 3.65]].map(([x, z]) => box([x, 0, z], [x + 0.1, 0.15, z + 0.1], '#3a2a1a')),
    ...awning(-2.4, -0.2, 3.0, 3.8, 2.15, '#2e9d5a', '#ffffff', '#c9a640', 10),
    ...nameBoard(-1.3, 2.28, 2.6, 1.3), ...tableTop(-2.2, 0.92, 3.25, true),
  ],
  // 4 : très belle table : 4 roues, grand auvent, cloche, drapeau, belle nappe, ornements, rallonges
  () => [
    box([-2.6, 0.32, 3.0], [0.0, 0.86, 3.8], '#7a4a28'),
    box([-2.66, 0.55, 2.94], [0.06, 0.92, 3.86], '#ffffff'), box([-2.67, 0.55, 2.93], [0.07, 0.6, 3.87], '#d8312f'),
    ...[0, 1, 2, 3, 4, 5].map((k) => box([-2.5 + k * 0.45, 0.72, 2.925], [-2.44 + k * 0.45, 0.78, 2.93], '#d4af37')),
    box([-3.1, 0.86, 3.1], [-2.66, 0.9, 3.7], '#d8a86a'), box([0.06, 0.86, 3.1], [0.5, 0.9, 3.7], '#d8a86a'),
    ...[[-2.3, 2.94], [-0.3, 2.94], [-2.3, 3.8], [-0.3, 3.8]].map(([x, z]) => wheel(x, 0.16, 0.16, z, z + 0.07, '#1c1c22')),
    ...[[-2.3, 2.93], [-0.3, 2.93]].map(([x, z]) => wheel(x, 0.16, 0.06, z - 0.01, z, '#c8c8d0')),
    ...awning(-2.7, 0.1, 2.7, 4.0, 2.35, '#d8312f', '#ffffff', '#d4af37', 12),
    ...nameBoard(-1.3, 2.5, 2.3, 1.4),
    box([-0.35, 0.92, 3.3], [-0.2, 1.0, 3.45], '#d4af37'), box([-0.3, 1.0, 3.35], [-0.25, 1.08, 3.4], '#8a6a1a'),
    box([0.4, 0.9, 3.75], [0.45, 3.4, 3.8], '#dddddd'), quad([0.45, 3.35, 3.775], [1.45, 3.25, 3.775], [1.45, 2.75, 3.775], [0.45, 2.85, 3.775], '#1f5ab0'),
    ...tableTop(-2.4, 0.92, 3.25, true),
  ],
  // 5 : triporteur de luxe : caisse à l'avant sur deux roues, selle, guidon, roue arrière, frigo, auvent, klaxon
  () => [
    box([-2.4, 0.45, 3.0], [-0.9, 1.0, 3.8], '#f2c230'), box([-2.44, 1.0, 2.96], [-0.86, 1.05, 3.84], '#ffffff'),
    box([-2.3, 0.62, 2.98], [-1.0, 0.86, 3.0], '#ffffff'),
    wheel(-2.0, 0.3, 0.3, 2.9, 2.96, '#1c1c22'), wheel(-2.0, 0.3, 0.3, 3.84, 3.9, '#1c1c22'), wheel(-2.0, 0.3, 0.1, 2.88, 2.9, '#c8c8d0'),
    wheel(-1.3, 0.3, 0.3, 2.9, 2.96, '#1c1c22'), wheel(-1.3, 0.3, 0.3, 3.84, 3.9, '#1c1c22'), wheel(-1.3, 0.3, 0.1, 2.88, 2.9, '#c8c8d0'),
    wheel(0.15, 0.3, 0.3, 3.37, 3.43, '#1c1c22'),
    box([-0.9, 0.5, 3.36], [0.15, 0.56, 3.44], '#2b2f33'), box([-0.35, 0.5, 3.36], [-0.3, 0.95, 3.44], '#2b2f33'),
    box([-0.48, 0.95, 3.3], [-0.18, 1.02, 3.5], '#5e3a1e'),
    box([-0.85, 0.56, 3.38], [-0.8, 1.2, 3.42], '#2b2f33'), box([-0.85, 1.2, 3.1], [-0.8, 1.24, 3.7], '#2b2f33'),
    box([-0.88, 1.18, 3.05], [-0.8, 1.26, 3.12], '#d4af37'), box([-0.92, 1.17, 3.0], [-0.86, 1.25, 3.06], '#d8312f'),
    box([-0.75, 0.6, 3.25], [-0.45, 0.85, 3.55], '#1c1c1c'),
    box([-1.35, 1.05, 3.2], [-0.95, 1.45, 3.7], '#f4f4f4'), box([-1.35, 1.25, 3.19], [-0.95, 1.3, 3.2], '#3a8fd8'),
    ...awning(-2.4, -0.9, 3.0, 3.8, 2.1, '#f2c230', '#ffffff', '#d4af37', 7),
    ...nameBoard(-1.65, 2.22, 2.6, 1.2), ...tableTop(-2.3, 1.05, 3.25, true).slice(0, 7),
  ],
];

// Maillages du stand du niveau donné (0 à 5), et sprites de texte (nom de Camille) qui l'accompagnent.
export function standMeshes(level) { return LEVELS[Math.max(0, Math.min(5, level | 0))](); }

// Texte peint sur une planche ou un drapeau : sprite dont le pied est en pos, hauteur réelle h.
function textSprite(pos, h, s, col, bg) {
  return {pos, h, px:20, bias:0.2, draw:(g) => {
    g.font = '800 16px "Segoe UI", "Trebuchet MS", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (bg) { const w = g.measureText(s).width + 8; g.fillStyle = bg; g.fillRect(-w / 2, -19, w, 19); }
    g.fillStyle = col; g.fillText(s, 0, -3);
  }};
}
/** Texte peint dans le plan vertical z = cte (face vers −z, côté caméra) : centre c, hauteur h (m), largeur max w (m) ;
 *  view = {project(pt), camF} lu à chaque image (vue de jeu ou drone) : le mot suit la perspective de la planche. */
function boardText(c, h, w, s, col, view) {
  const o = [c[0], c[1], c[2]], u1 = [c[0] + 0.01, c[1], c[2]], v1 = [c[0], c[1] - 0.01, c[2]]; // 1 unité de dessin = 1 cm
  return {pos:o, h:1, px:1, bias:0.3, draw:(g) => { // même repère que decal (vehicle-kit.js) : pied en o, 1 m = 1 unité
    const P = view.project, q = P(o), b = P(u1), d = P(v1);
    if (!q || !b || !d) return;
    const k = view.camF / q[2];
    g.save(); g.scale(1 / k, 1 / k); g.translate(-q[0], -q[1]); // repère du sprite → pixels de l'écran
    g.transform(b[0] - q[0], b[1] - q[1], d[0] - q[0], d[1] - q[1], q[0], q[1]);
    let size = h * 100 * 0.82; g.font = `800 ${size}px "Segoe UI", "Trebuchet MS", Arial, sans-serif`;
    const tw = g.measureText(s).width; if (tw > w * 92) { size *= w * 92 / tw; g.font = `800 ${size}px "Segoe UI", "Trebuchet MS", Arial, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, 0, 1);
    g.restore();
  }};
}
/** Sprites de texte du stand (nom de Camille, enseigne) ; view = {project, camF} de la scène (texte en perspective),
 *  sinon sprites plats face à la caméra (tests sous Node). */
export function standSprites(level, view = null) {
  const T = view ? (c, h, w, s, col) => boardText(c, h, w, s, col, view) : (c, h, w, s, col) => textSprite([c[0], c[1] - h / 2, c[2]], h, s, col);
  if (level === 3) return [T([-1.3, 2.41, 2.595], 0.24, 1.25, 'CAMILLE', '#6b4423')];
  if (level === 4) return [T([-1.3, 2.63, 2.295], 0.24, 1.35, 'CAMILLE', '#b8271c'), T([0.95, 3.05, 3.77], 0.3, 0.9, 'CAMILLE', '#ffffff')];
  if (level === 5) return [T([-1.65, 2.35, 2.595], 0.24, 1.15, 'CAMILLE', '#6b4423'), T([-1.65, 0.75, 2.945], 0.2, 1.6, 'CITRONNADE', '#c08a10')];
  return [];
}
