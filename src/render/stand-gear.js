// Matériel acheté par Camille, posé sur son plan de travail (state.equipment du jour, livré le lendemain de l'achat) :
// presse (à la main, à manivelle, à colonne, électrique), caisse enregistreuse, terminal de paiement (TPE), chevalet du
// paiement par téléphone (code QR) et verres de luxe à la place des gobelets. Maillages au format du moteur
// ({verts, faces:[{i, c, ci}]}, ci : centre du volume, faces cachées tournées vers l'arrière) ; chaque objet est un seul
// maillage marqué gear (et kind pour la presse), qui se pose d'un bloc pendant l'installation (setup.js).
// Pur : n'utilise pas les globaux du moteur (testable sous Node).

// ---------- primitives ----------
function mesh() {
  const verts = [], faces = [];
  return {verts, faces,
    /** volume à 8 sommets (ordre de T.box : z0 bas, z0 haut, z1…) et centre : faces cachées par le moteur */
    hexa(p, c, skip = {}) {
      const o = verts.length, ctr = [0, 1, 2].map((k) => p.reduce((s, v) => s + v[k], 0) / 8);
      verts.push(...p, ctr);
      for (const [k, i] of [['back', [0, 1, 2, 3]], ['front', [5, 4, 7, 6]], ['left', [4, 0, 3, 7]], ['right', [1, 5, 6, 2]], ['top', [3, 2, 6, 7]], ['bottom', [4, 5, 1, 0]]])
        if (!skip[k]) faces.push({i:i.map((j) => j + o), c:typeof c === 'string' ? c : c[k] || c.side, ci:o + 8});
    },
    /** pavé */
    box(a, b, c, skip) { const [x0, y0, z0] = a, [x1, y1, z1] = b; this.hexa([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c, skip); },
    /** pavé au dessus incliné selon z : hauteur h0 en z0, h1 en z1 (au-dessus de y) */
    wedge(x0, x1, y, z0, z1, h0, h1, c) { this.hexa([[x0, y, z0], [x1, y, z0], [x1, y + h0, z0], [x0, y + h0, z0], [x0, y, z1], [x1, y, z1], [x1, y + h1, z1], [x0, y + h1, z1]], c); },
    /** tronc de cône vertical (rayons r0 en bas, r1 en haut), n pans ; top : couleur du dessus (null : ouvert) */
    cyl(cx, cz, r0, r1, y0, y1, n, c, top = c, bottom = false) {
      const o = verts.length;
      for (let k = 0; k < n; k++) { const a = (k + 0.5) * 2 * Math.PI / n, ca = Math.cos(a), sa = Math.sin(a); verts.push([cx + r0 * ca, y0, cz + r0 * sa], [cx + r1 * ca, y1, cz + r1 * sa]); }
      verts.push([cx, (y0 + y1) / 2, cz]); const ci = o + 2 * n;
      for (let k = 0; k < n; k++) { const p = o + 2 * k, q = o + 2 * ((k + 1) % n); faces.push({i:[p, p + 1, q + 1, q], c:Array.isArray(c) ? c[k % c.length] : c, ci}); }
      if (top) faces.push({i:Array.from({length:n}, (_, k) => o + 2 * k + 1).reverse(), c:top, ci});
      if (bottom) faces.push({i:Array.from({length:n}, (_, k) => o + 2 * k), c, ci});
    },
    /** cône (pointe en haut) */
    cone(cx, cz, r, y0, y1, n, c) {
      const o = verts.length;
      for (let k = 0; k < n; k++) { const a = (k + 0.5) * 2 * Math.PI / n; verts.push([cx + r * Math.cos(a), y0, cz + r * Math.sin(a)]); }
      verts.push([cx, y1, cz], [cx, y0 + (y1 - y0) * 0.25, cz]);
      for (let k = 0; k < n; k++) faces.push({i:[o + k, o + n, o + (k + 1) % n], c:Array.isArray(c) ? c[k % c.length] : c, ci:o + n + 1});
    },
    /** barre de section carrée (demi-côté r) entre deux points */
    bar(a, b, r, c) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, u = d.map((v) => v / L);
      const ref = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
      let v = cr(u, ref); const lv = Math.hypot(...v); v = v.map((x) => x / lv); const w = cr(u, v);
      const P = (o, s, t) => [o[0] + (v[0] * s + w[0] * t) * r, o[1] + (v[1] * s + w[1] * t) * r, o[2] + (v[2] * s + w[2] * t) * r];
      this.hexa([P(a, -1, -1), P(a, 1, -1), P(a, 1, 1), P(a, -1, 1), P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1)], c);
    },
    /** carreau plat (vu des deux côtés) */
    quad(a, b, c2, d, c) { const o = verts.length; verts.push(a, b, c2, d); faces.push({i:[o, o + 1, o + 2, o + 3], c}); },
    done(tag) { return {verts, faces, ...tag}; },
  };
}

const CHROME = '#c8ccd2', CHROME_D = '#9aa0a8', INK = '#1c1d21', LEMON = '#f5d614', JUICE = '#f7e36a', GLASS = '#dceff7';

// ---------- presses (emprise : x de x0 à x0 + 0,16 ; z de z0 à z0 + 0,18 ; posée en y) ----------
function pressMain(x0, y, z0) { // presse-agrumes en verre : coupelle, cône cannelé, bec et anse
  const m = mesh(), cx = x0 + 0.08, cz = z0 + 0.09;
  m.cyl(cx, cz, 0.062, 0.075, y, y + 0.032, 10, '#bfe0ef', '#d6eef8');
  m.cone(cx, cz, 0.032, y + 0.032, y + 0.095, 8, ['#eaf7fd', '#c9e6f2']);
  m.box([cx - 0.012, y + 0.018, z0 - 0.004], [cx + 0.012, y + 0.03, z0 + 0.02], '#bfe0ef'); // bec, côté file
  m.box([x0 + 0.145, y + 0.016, cz - 0.012], [x0 + 0.175, y + 0.03, cz + 0.012], '#a9d3e6'); // anse
  m.cone(cx - 0.05, cz + 0.05, 0.02, y, y + 0.025, 6, LEMON); // demi-citron pressé à côté
  return m.done({gear:'press', kind:'main'});
}
function pressManivelle(x0, y, z0) { // presse à manivelle : socle, corps émaillé vert, couvercle, manivelle rouge, bec
  const m = mesh(), cx = x0 + 0.08, cz = z0 + 0.09, top = y + 0.17;
  m.box([x0 + 0.005, y, z0 + 0.01], [x0 + 0.155, y + 0.014, z0 + 0.17], '#4a5058');
  m.cyl(cx, cz, 0.058, 0.052, y + 0.014, top, 10, '#2e9d5a', '#c8ccd2');
  m.cyl(cx, cz, 0.06, 0.06, y + 0.11, y + 0.122, 10, '#1f6e3f', null); // cerclage
  m.box([cx - 0.014, y + 0.05, z0 - 0.012], [cx + 0.014, y + 0.07, cz - 0.04], CHROME); // bec vers la file
  m.cyl(cx, cz, 0.008, 0.008, top, top + 0.035, 6, CHROME);
  m.bar([cx, top + 0.03, cz], [cx + 0.075, top + 0.03, cz - 0.02], 0.006, CHROME);
  m.cyl(cx + 0.075, cz - 0.02, 0.011, 0.011, top + 0.03, top + 0.075, 6, '#d8312f');
  return m.done({gear:'press', kind:'manivelle'});
}
function pressColonne(x0, y, z0) { // presse à colonne (à levier) : socle rouge, colonne chromée, entonnoir, verre, levier à boule noire
  const m = mesh(), cx = x0 + 0.08, cz = z0 + 0.075, colZ = z0 + 0.15, top = y + 0.34;
  m.box([x0, y, z0], [x0 + 0.16, y + 0.022, z0 + 0.18], '#b8261f');
  m.box([x0 + 0.004, y + 0.022, z0 + 0.004], [x0 + 0.156, y + 0.027, z0 + 0.176], CHROME_D);
  m.box([cx - 0.016, y + 0.027, colZ], [cx + 0.016, top, colZ + 0.03], CHROME);
  m.box([cx - 0.01, y + 0.13, cz + 0.03], [cx + 0.01, y + 0.15, colZ], CHROME_D); // bras de l'entonnoir
  m.cyl(cx, cz, 0.042, 0.064, y + 0.12, y + 0.16, 10, CHROME, '#e9eef2');
  m.cone(cx, cz, 0.03, y + 0.16, y + 0.2, 8, ['#f2f2f2', '#d6d6d6']);
  m.cyl(cx, cz, 0.008, 0.006, y + 0.095, y + 0.12, 6, CHROME); // bec
  m.cyl(cx, cz, 0.028, 0.032, y + 0.027, y + 0.065, 8, GLASS, JUICE); // verre sous l'entonnoir
  m.cyl(cx, cz, 0.05, 0.046, y + 0.22, y + 0.25, 10, '#b8261f', CHROME); // tête qui écrase
  m.box([cx - 0.008, y + 0.25, cz - 0.008], [cx + 0.008, y + 0.31, cz + 0.008], CHROME);
  m.bar([cx, top - 0.01, colZ + 0.015], [cx, y + 0.3, z0 - 0.07], 0.009, CHROME);
  m.cyl(cx, z0 - 0.075, 0.017, 0.017, y + 0.29, y + 0.33, 8, INK);
  return m.done({gear:'press', kind:'colonne'});
}
function pressElectrique(x0, y, z0) { // presse électrique : corps blanc, bol, cône jaune, levier, bec chromé, voyant
  const m = mesh(), cx = x0 + 0.08, cz = z0 + 0.085, top = y + 0.13;
  m.cyl(cx, cz, 0.08, 0.08, y, y + 0.016, 12, '#3a3f45', '#3a3f45');
  m.cyl(cx, cz, 0.075, 0.068, y + 0.016, top, 12, '#f4f4f4', '#e8e8e8');
  m.cyl(cx, cz, 0.062, 0.078, top, top + 0.035, 12, '#bfe0ef', null); // bol transparent
  m.cyl(cx, cz, 0.06, 0.06, top + 0.002, top + 0.004, 12, JUICE, JUICE);
  m.cone(cx, cz, 0.034, top + 0.004, top + 0.075, 8, ['#f2c230', '#e0a91a']);
  m.box([cx - 0.016, y + 0.075, z0 - 0.02], [cx + 0.016, y + 0.092, cz - 0.06], CHROME); // bec
  m.box([cx + 0.04, y + 0.04, z0 + 0.008], [cx + 0.056, y + 0.05, z0 + 0.012], '#40d860'); // voyant allumé
  m.box([cx - 0.05, y + 0.06, z0 + 0.02], [cx + 0.03, y + 0.075, z0 + 0.024], '#f2c230'); // bandeau
  m.box([cx - 0.014, top, cz + 0.07], [cx + 0.014, top + 0.17, cz + 0.095], '#e8e8e8'); // montant du levier
  m.bar([cx, top + 0.16, cz + 0.082], [cx, top + 0.13, z0 - 0.05], 0.01, CHROME);
  m.cyl(cx, cz, 0.048, 0.044, top + 0.1, top + 0.125, 10, '#f4f4f4', CHROME); // cloche
  m.cyl(cx, z0 - 0.055, 0.016, 0.016, top + 0.115, top + 0.15, 8, INK);
  return m.done({gear:'press', kind:'electrique'});
}
const PRESS = {main:pressMain, manivelle:pressManivelle, colonne:pressColonne, electrique:pressElectrique};

// ---------- caisse enregistreuse (emprise 0,28 × 0,24) : tiroir, clavier incliné vers Camille, afficheur client, ticket ----------
function cashRegister(x0, y, z0) {
  const m = mesh(), W = 0.28, D = 0.24, x1 = x0 + W, z1 = z0 + D, by = y + 0.06;
  m.box([x0, y, z0], [x1, by, z1], '#c9ccd1');
  m.box([x0 + 0.025, y + 0.012, z1], [x1 - 0.025, by - 0.01, z1 + 0.006], '#aeb2b8'); // façade du tiroir, côté Camille
  m.box([x0 + 0.12, y + 0.026, z1 + 0.006], [x0 + 0.16, y + 0.034, z1 + 0.012], CHROME);
  m.box([x0 + 0.1, y + 0.02, z0 - 0.004], [x0 + 0.18, y + 0.04, z0], '#d4af37'); // plaque de marque, côté file
  const hz0 = 0.075, hz1 = 0.02, kz0 = z0 + 0.02, kz1 = z1 - 0.01, slope = (z) => by + hz0 + (hz1 - hz0) * (z - kz0) / (kz1 - kz0);
  m.wedge(x0 + 0.09, x1 - 0.01, by, kz0, kz1, hz0, hz1, '#4b525b');
  const KEYS = ['#ececec', '#ececec', '#ececec', '#f2c230', '#ececec', '#ececec', '#ececec', '#e23b2e', '#ececec', '#ececec', '#ececec', '#2e9d5a'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const xa = x0 + 0.105 + c * 0.042, za = kz0 + 0.07 + r * 0.045, zb = za + 0.03;
    m.wedge(xa, xa + 0.03, by, za, zb, slope(za) - by + 0.008, slope(zb) - by + 0.008, KEYS[r * 4 + c]);
  }
  m.box([x0 + 0.01, by, z0 + 0.03], [x0 + 0.08, by + 0.06, z1 - 0.02], '#3a4048'); // imprimante
  m.box([x0 + 0.02, by + 0.06, z0 + 0.1], [x0 + 0.07, by + 0.064, z0 + 0.14], INK);
  m.quad([x0 + 0.025, by + 0.064, z0 + 0.12], [x0 + 0.065, by + 0.064, z0 + 0.12], [x0 + 0.065, by + 0.11, z0 + 0.105], [x0 + 0.025, by + 0.11, z0 + 0.105], '#fbfbf6'); // ticket qui sort
  const cx = x0 + 0.185, top = by + hz0;
  m.box([cx - 0.012, top - 0.01, z0 + 0.025], [cx + 0.012, top + 0.07, z0 + 0.045], '#2b2f33'); // pied de l'afficheur
  m.box([cx - 0.065, top + 0.07, z0 + 0.018], [cx + 0.065, top + 0.115, z0 + 0.05], '#2b2f33');
  m.quad([cx - 0.055, top + 0.077, z0 + 0.016], [cx + 0.055, top + 0.077, z0 + 0.016], [cx + 0.055, top + 0.108, z0 + 0.016], [cx - 0.055, top + 0.108, z0 + 0.016], '#6fdc7c');
  m.quad([cx - 0.055, top + 0.077, z0 + 0.052], [cx + 0.055, top + 0.077, z0 + 0.052], [cx + 0.055, top + 0.108, z0 + 0.052], [cx - 0.055, top + 0.108, z0 + 0.052], '#3a8fd8');
  return m.done({gear:'caisse'});
}

// ---------- terminal de paiement (emprise 0,09 × 0,16) : socle, terminal incliné, écran, touches ----------
function cardTerminal(x0, y, z0) {
  const m = mesh(), x1 = x0 + 0.09, z1 = z0 + 0.16, by = y + 0.018;
  m.box([x0 + 0.005, y, z0 + 0.01], [x1 - 0.005, by, z1], '#3a3f45');
  const h0 = 0.022, h1 = 0.07, s = (z) => by + h0 + (h1 - h0) * (z - z0) / (z1 - z0);
  m.wedge(x0, x1, by, z0, z1, h0, h1, {side:'#2a2d33', top:'#33373e'});
  const lift = 0.003, Q = (xa, xb, za, zb, c) => m.quad([xa, s(za) + lift, za], [xb, s(za) + lift, za], [xb, s(zb) + lift, zb], [xa, s(zb) + lift, zb], c);
  Q(x0 + 0.014, x1 - 0.014, z0 + 0.09, z0 + 0.145, '#8fd0e8'); // écran
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) Q(x0 + 0.016 + c * 0.021, x0 + 0.031 + c * 0.021, z0 + 0.015 + r * 0.022, z0 + 0.03 + r * 0.022, '#6a707c');
  Q(x0 + 0.016, x0 + 0.031, z0 + 0.075, z0 + 0.084, '#e23b2e'); Q(x0 + 0.037, x0 + 0.052, z0 + 0.075, z0 + 0.084, '#f2c230'); Q(x0 + 0.058, x0 + 0.073, z0 + 0.075, z0 + 0.084, '#2e9d5a');
  m.box([x0 + 0.02, y + 0.012, z0 - 0.004], [x1 - 0.02, y + 0.02, z0], INK); // fente de la carte, côté file
  return m.done({gear:'tpe'});
}

// ---------- paiement par téléphone : chevalet bleu à code QR tourné vers la file (emprise 0,11 × 0,09) ----------
const QR = ['1110101', '1010011', '1110110', '0001010', '1101011', '0110100', '1011101'];
function qrStand(x0, y, z0) {
  const m = mesh(), W = 0.11, H = 0.15, lean = 0.035;
  const P = (u, t, off = 0) => [x0 + u, y + H * t + off * 0.24, z0 + lean * t - off]; // off : vers la file, perpendiculaire au panneau
  m.quad(P(0, 0), P(W, 0), P(W, 1), P(0, 1), '#1f5ab0');
  m.quad([x0, y, z0 + 2 * lean + 0.02], [x0 + W, y, z0 + 2 * lean + 0.02], P(W, 1), P(0, 1), '#184a92'); // pied arrière
  m.quad(P(0.01, 0.06, 0.002), P(W - 0.01, 0.06, 0.002), P(W - 0.01, 0.78, 0.002), P(0.01, 0.78, 0.002), '#ffffff');
  const cell = (W - 0.03) / 7, ct = 0.68 / 7;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (QR[r][c] === '1') {
    const u = 0.015 + c * cell, t = 0.09 + (6 - r) * ct * 0.97;
    m.quad(P(u, t, 0.004), P(u + cell, t, 0.004), P(u + cell, t + ct * 0.97, 0.004), P(u, t + ct * 0.97, 0.004), INK);
  }
  m.quad(P(0.035, 0.84, 0.003), P(0.075, 0.84, 0.003), P(0.075, 0.96, 0.003), P(0.035, 0.96, 0.003), '#ffffff'); // pictogramme du téléphone
  m.quad(P(0.041, 0.86, 0.005), P(0.069, 0.86, 0.005), P(0.069, 0.94, 0.005), P(0.041, 0.94, 0.005), '#7fc4f0');
  return m.done({gear:'phone'});
}

// ---------- verre de luxe à pied (à la place d'un gobelet) ----------
export function luxeGlass(cx, y, cz) {
  const m = mesh();
  m.cyl(cx, cz, 0.026, 0.022, y, y + 0.006, 8, GLASS);
  m.box([cx - 0.004, y + 0.006, cz - 0.004], [cx + 0.004, y + 0.06, cz + 0.004], GLASS);
  m.cyl(cx, cz, 0.012, 0.03, y + 0.06, y + 0.11, 8, JUICE, '#fbe96a');
  m.cyl(cx, cz, 0.03, 0.035, y + 0.11, y + 0.135, 8, GLASS, null);
  return m.done({gear:'luxe'});
}

/**
 * Places du matériel par niveau de stand : presse [x0, z0] (devant, à gauche du pichet), rangée du fond [xr, z, y] (de droite
 * à gauche depuis xr : caisse, TPE, chevalet), plateau y. La caméra de jeu regarde la table en biais depuis la gauche
 * (CAMERA de camera.js) : le matériel reste à droite de Camille, de l'ardoise et du poteau avant gauche de l'auvent, et
 * loin du bout côté file (base du drone en x = −0,35, bocal à pourboires en x = −0,75).
 */
export const GEAR_SPOTS = [
  {y:0.74, press:[-1.85, 3.14], back:[-1.05, 3.44, 0.74]},
  {y:0.76, press:[-1.85, 3.12], back:[-1.05, 3.45, 0.76]},
  {y:0.88, press:[-2.12, 3.0], back:[-1.05, 3.52, 0.88]},
  {y:0.92, press:[-2.2, 3.04], back:[-0.95, 3.52, 0.92]},
  {y:0.92, press:[-2.1, 3.0], back:[-1.0, 3.52, 0.92]},
  {y:1.05, press:[-2.1, 3.0], back:[-1.38, 3.52, 1.05]},
];

/** Maillages du matériel sur le stand de niveau level ; eq = {press, caisse, tpe, phone} (state.equipment). */
export function gearMeshes(level, eq = {}) {
  const s = GEAR_SPOTS[Math.max(0, Math.min(5, level | 0))], [xr, bz, by] = s.back, out = [];
  out.push((PRESS[eq.press] || PRESS.main)(s.press[0], s.y, s.press[1]));
  if (eq.caisse) out.push(cashRegister(xr - 0.28, by, bz));
  if (eq.tpe) out.push(cardTerminal(xr - 0.41, by, bz + 0.02));
  if (eq.phone) out.push(qrStand(xr - 0.56, by, bz + 0.05));
  return out;
}
