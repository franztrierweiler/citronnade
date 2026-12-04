// Dessins du 14 juillet (bastille.js) : Alpha Jet de la Patrouille de France (d'après cdc/maquettes/jet3d.js), modèle de loin,
// guirlandes de fanions tricolores, instruments de la fanfare, lampions, petits drapeaux, fumées et feu d'artifice (calques).
// Les maillages se construisent avec le moteur T passé en paramètre (pur, testable sous Node) ; une seule fois chacun.

export const TRI = {blue:'#2f5fd0', white:'#ffffff', red:'#d8312f'};
const SMOKE = {blue:'#3a66d8', white:'#f4f4f4', red:'#e0403a'};
const GOLD = '#e8c040';
const JET = {blue:'#1e3a7e', blue2:'#284a96', red:'#d8312f', white:'#f2f2f2', glass:'#7fa9c4', frame:'#f2f2f2', metal:'#5a6068', dark:'#14161c'};

function shadeHex(hex, k) {
  const v = parseInt(hex.slice(1), 16), f = (x) => Math.max(0, Math.min(255, Math.round(x * k)));
  return '#' + [f(v >> 16), f((v >> 8) & 255), f(v & 255)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function ringMesh(stations, n, colorAt, topOnly) {
  const verts = [], faces = [];
  stations.forEach(([x, hw, hh, yc]) => { for (let k = 0; k < n; k++) { const a = topOnly ? Math.PI * k / (n - 1) : 2 * Math.PI * k / n; verts.push([x, yc + hh * Math.sin(a), hw * Math.cos(a)]); } });
  for (let i = 0; i < stations.length - 1; i++) for (let k = 0; k < (topOnly ? n - 1 : n); k++) {
    const k2 = (k + 1) % n; faces.push({i:[i * n + k, i * n + k2, (i + 1) * n + k2, (i + 1) * n + k], c:colorAt(i, k)});
  }
  return {verts, faces};
}
function slab(pts, th, c) {
  const n = pts.length, verts = pts.map((p) => p.slice()).concat(pts.map(([x, y, z]) => [x, y - th, z]));
  const faces = [{i:pts.map((_, k) => k), c}, {i:pts.map((_, k) => n + k).reverse(), c:shadeHex(c, 0.8)}];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; faces.push({i:[k, k2, n + k2, n + k], c:shadeHex(c, 0.9)}); }
  return {verts, faces};
}
function finSlab(pts, th, c) {
  const n = pts.length, verts = pts.map(([x, y]) => [x, y, -th / 2]).concat(pts.map(([x, y]) => [x, y, th / 2]));
  const faces = [{i:pts.map((_, k) => k), c}, {i:pts.map((_, k) => n + k).reverse(), c}];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; faces.push({i:[k, k2, n + k2, n + k], c:shadeHex(c, 0.85)}); }
  return {verts, faces};
}
function cyl(x0, x1, y, z, r, c, n) { const m = ringMesh([[x0, r, r, y], [x1, r, r, y]], n || 8, () => c); m.verts.forEach((v) => { v[2] += z; }); return m; }

let full = null, low = null, pavois = null;
/** Alpha Jet détaillé (x vers l'avant, y vers le haut ; longueur ~12,3 m, envergure ~9,1 m), repris de la maquette. */
export function jetMesh(T) {
  if (full) return full;
  const P = [];
  const ST = [[6.6, 0.03, 0.03, -0.2], [6.1, 0.2, 0.22, -0.16], [5.2, 0.42, 0.48, -0.1], [4.2, 0.56, 0.66, -0.03], [3.2, 0.63, 0.76, 0.03], [2.2, 0.67, 0.77, 0.08], [1.2, 0.7, 0.8, 0.08],
    [0.2, 0.72, 0.8, 0.06], [-1.2, 0.7, 0.74, 0.06], [-2.6, 0.62, 0.66, 0.1], [-4.0, 0.48, 0.54, 0.2], [-5.3, 0.34, 0.42, 0.3], [-6.3, 0.22, 0.32, 0.34]];
  P.push(ringMesh(ST, 12, (i, k) => {
    const low_ = k === 11 || k === 7;
    if (i === 0) return '#1a1a1a'; if (i >= 1 && i <= 10 && low_) return JET.red; if (i >= 1 && i <= 10 && k >= 8 && k <= 10) return JET.white;
    if (k >= 8 && k <= 10) return shadeHex(JET.blue, 0.8); return JET.blue;
  }));
  P.push(cyl(6.55, 7.3, 0, 0, 0.025, JET.metal, 6));
  P.push(ringMesh([[4.5, 0.06, 0.05, 0.62], [4.0, 0.4, 0.3, 0.62], [3.2, 0.5, 0.45, 0.66], [2.5, 0.46, 0.42, 0.7]], 9, () => JET.glass, true));
  P.push(ringMesh([[2.5, 0.46, 0.48, 0.74], [1.8, 0.5, 0.6, 0.76], [1.0, 0.48, 0.56, 0.78], [0.3, 0.3, 0.3, 0.78], [-0.4, 0.06, 0.05, 0.78]], 9, (i) => (i === 3 ? JET.blue : JET.glass), true));
  [-1, 1].forEach((s) => {
    const m = ringMesh([[1.4, 0.34, 0.38, 0], [0.6, 0.38, 0.42, 0], [-1.5, 0.38, 0.42, 0.02], [-3.4, 0.32, 0.36, 0.08], [-4.3, 0.26, 0.3, 0.1]], 10, () => JET.blue2, false);
    m.verts.forEach((v) => { v[2] += s * 0.78; }); P.push(m);
    P.push(cyl(1.41, 1.45, 0, s * 0.78, 0.3, JET.dark, 10)); P.push(cyl(-4.3, -4.65, 0.1, s * 0.78, 0.24, JET.metal, 10));
  });
  [-1, 1].forEach((s) => {
    const yR = 0.6, yT = 0.18, zR = 0.65 * s, zT = 4.55 * s, yM = yR - (yR - yT) * 0.8;
    P.push(slab([[1.0, yR, zR], [-1.05, yT, zT], [-2.75, yT, zT], [-2.1, yR, zR]], 0.12, JET.blue));
    P.push(slab([[0.15, yR + 0.005, zR], [-1.55, yM + 0.005, zT * 0.8], [-1.95, yM + 0.005, zT * 0.8], [-0.45, yR + 0.005, zR]], 0.01, JET.red));
    P.push(slab([[-0.45, yR + 0.006, zR], [-1.95, yM + 0.006, zT * 0.8], [-2.3, yM + 0.006, zT * 0.8], [-1.0, yR + 0.006, zR]], 0.01, JET.white));
    P.push(slab([[-4.6, 0.38, 0.25 * s], [-5.7, 0.08, 2.3 * s], [-6.35, 0.08, 2.3 * s], [-6.2, 0.38, 0.25 * s]], 0.07, JET.blue));
  });
  P.push(finSlab([[-3.6, 0.62], [-5.45, 2.75], [-6.55, 2.75], [-6.4, 0.62]], 0.1, JET.blue));
  P.push(finSlab([[-4.2, 0.9], [-5.0, 2.1], [-5.35, 2.1], [-4.65, 0.9]], 0.115, JET.white));
  P.push(finSlab([[-4.65, 0.9], [-5.35, 2.1], [-5.75, 2.1], [-5.15, 0.9]], 0.115, JET.red));
  P.push(finSlab([[-5.15, 0.9], [-5.75, 2.1], [-6.0, 2.1], [-5.55, 0.9]], 0.115, JET.white));
  P.push(cyl(1.0, -1.4, -0.92, 0, 0.14, JET.white, 8));
  return (full = T.merge(...P));
}
/** Alpha Jet de loin (une vingtaine de faces) : fuselage en losange, ailes, empennage, dérive. */
export function lowJetMesh(T) {
  if (low) return low;
  const fus = ringMesh([[6.6, 0.05, 0.05, -0.1], [3.5, 0.65, 0.75, 0.05], [-1.5, 0.75, 0.75, 0.05], [-6.0, 0.25, 0.32, 0.3]], 4, (i, k) => (k === 3 ? JET.red : JET.blue));
  const P = [fus];
  [-1, 1].forEach((s) => {
    P.push({verts:[[1.0, 0.6, 0.65 * s], [-1.05, 0.18, 4.55 * s], [-2.75, 0.18, 4.55 * s], [-2.1, 0.6, 0.65 * s]], faces:[{i:[0, 1, 2, 3], c:JET.blue}]});
    P.push({verts:[[-4.6, 0.38, 0.25 * s], [-5.7, 0.08, 2.3 * s], [-6.35, 0.08, 2.3 * s], [-6.2, 0.38, 0.25 * s]], faces:[{i:[0, 1, 2, 3], c:JET.blue}]});
  });
  P.push({verts:[[-3.6, 0.62, 0], [-5.45, 2.75, 0], [-6.55, 2.75, 0], [-6.4, 0.62, 0]], faces:[{i:[0, 1, 2, 3], c:JET.blue}]});
  P.push({verts:[[-4.4, 0.9, 0.01], [-5.2, 2.1, 0.01], [-5.9, 2.1, 0.01], [-5.3, 0.9, 0.01]], faces:[{i:[0, 1, 2, 3], c:JET.red}]});
  return (low = T.merge(...P));
}
/** Avion placé : position, direction de vol (vecteur), roulis ; hint : cap horizontal quand l'avion monte à la verticale. */
export function placeJet(T, base, pos, dir, roll = 0, hint = [1, 0, 0]) {
  let hx = dir[0], hz = dir[2]; const h = Math.hypot(hx, hz);
  if (h < 1e-3) { hx = hint[0]; hz = hint[2]; }
  return T.transform(base, {ry:Math.atan2(-hz, hx), rz:Math.atan2(dir[1], h), rx:roll, t:pos});
}

/** Guirlandes de fanions bleu-blanc-rouge au-dessus de la promenade, sur leurs mâts (un seul maillage, zone de la vue de jeu). */
export function pavoisMesh(T) {
  if (pavois) return pavois;
  const P = [], C = [TRI.blue, TRI.white, TRI.red];
  for (let x = -12; x < 54; x += 6) {
    const verts = [], faces = [];
    for (let k = 0; k < 12; k++) {
      const a = x + k * 0.5, y = 4.6 - Math.sin(k / 11 * Math.PI) * 0.6, o = verts.length;
      verts.push([a, y, 9.3], [a + 0.42, y, 9.3], [a + 0.21, y - 0.45, 9.3]);
      faces.push({i:[o, o + 1, o + 2], c:C[k % 3]});
    }
    P.push({verts, faces}, T.box([x - 0.05, 0, 9.25], [x + 0.05, 4.7, 9.35], '#dddddd'));
  }
  return (pavois = T.merge(...P));
}

// ---------- sprites (repère du personnage : pieds en 0, hauteur o.h pixels) ----------
const handY = (o) => -o.h + 8 + Math.round(o.h * 0.3) - 2;
function disc(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function ell(g, x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }

/** Instrument d'un musicien (trompette, tambour, tuba) et képi rouge, par-dessus le personnage. */
export function drawInstrument(g, o, inst) {
  g.fillStyle = '#1a1a2e'; g.fillRect(-4, -o.h - 1, 8, 2.5); g.fillStyle = TRI.red; g.fillRect(-1, -o.h - 3, 2, 2);
  const hy = handY(o);
  if (inst === 'trompette') { g.fillStyle = GOLD; g.fillRect(4, hy - 4, 9, 1.2); disc(g, 13, hy - 3.4, 1.6, GOLD); }
  else if (inst === 'tambour') { ell(g, 5, hy + 1, 4.5, 3, '#ffffff'); g.fillStyle = TRI.red; g.fillRect(0.5, hy + 1, 9, 0.8); }
  else { g.fillStyle = GOLD; g.fillRect(7, hy - 8, 1.2, 12); disc(g, 7.6, hy + 4, 2.2, GOLD); }
}
/** Petit drapeau tricolore tenu à la main. */
export function drawHandFlag(g, o) {
  const hy = handY(o);
  g.fillStyle = '#888888'; g.fillRect(9.6, hy - 10, 0.5, 12);
  g.fillStyle = TRI.blue; g.fillRect(10, hy - 10, 2, 3); g.fillStyle = TRI.white; g.fillRect(12, hy - 10, 2, 3); g.fillStyle = TRI.red; g.fillRect(14, hy - 10, 2, 3);
}
/** Lampion au bout d'un bâton (le halo est un calque, par-dessus la nuit). */
export function drawLantern(g, o, color) {
  const hy = handY(o);
  g.fillStyle = '#5a3a22'; g.fillRect(9.6, hy - 14, 0.4, 14);
  ell(g, 10, hy - 16, 2.6, 3.2, color);
}
/** Point du lampion dans la scène : en haut du bâton, à droite du porteur. */
export function lanternPoint(spr) { const k = spr.h / spr.px, o = spr.o; return [spr.pos[0] + 10 * k, -(handY(o) - 16) * k, spr.pos[2]]; }

// ---------- calques (après le voile de la nuit : lumières vives) ----------
const inView = (q, m = 40) => q && q[0] > -m && q[0] < 960 + m && q[1] > -m && q[1] < 540 + m;

/** Fumées : traînées [{color, pts:[{p, age, w}]}] ; épaisseur selon la distance (camF : focale en pixels), plus pâles en vieillissant. */
// Une traînée est dessinée en bandes : chaque bande (même opacité) est un seul polygone, bords décalés de la demi-épaisseur
// à l'écran ; pas de surépaisseur aux jointures. Points derrière la caméra : la bande s'interrompt.
const BANDS = 4;
export function drawTrails(g, project, camF, trails, life) {
  g.save();
  for (const tr of trails) {
    g.fillStyle = SMOKE[tr.color] || tr.color;
    const P = tr.pts.map((pt) => { const q = project(pt.p); return q && {x:q[0], y:q[1], r:Math.max(0.6, Math.min(35, camF * pt.w / q[2] / 2)), a:pt.age}; });
    const n = P.length, per = Math.max(2, Math.ceil(n / BANDS));
    for (let b0 = 0; b0 < n - 1; b0 += per - 1) {
      const seg = P.slice(b0, Math.min(n, b0 + per));
      if (seg.length < 2 || seg.some((p) => !p) || !seg.some((p) => inView([p.x, p.y], 80))) continue;
      const a = 0.8 * Math.max(0, 1 - seg.reduce((s, p) => s + p.a, 0) / seg.length / life);
      if (a <= 0.02) continue;
      const L = [], R = [];
      for (let k = 0; k < seg.length; k++) {
        const p = seg[k], u = seg[Math.min(seg.length - 1, k + 1)], v = seg[Math.max(0, k - 1)];
        let dx = u.x - v.x, dy = u.y - v.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        L.push([p.x - dy * p.r, p.y + dx * p.r]); R.push([p.x + dy * p.r, p.y - dx * p.r]);
      }
      g.globalAlpha = a; g.beginPath(); g.moveTo(L[0][0], L[0][1]);
      for (let k = 1; k < L.length; k++) g.lineTo(L[k][0], L[k][1]);
      for (let k = R.length - 1; k >= 0; k--) g.lineTo(R[k][0], R[k][1]);
      g.closePath(); g.fill();
    }
  }
  g.restore();
}

/** Feu d'artifice : fusées qui montent, étincelles (déjà plafonnées par fireworksAt), éclair et reflets sur la mer. */
export function drawFireworks(g, project, f) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const r of f.rockets) {
    const q = project(r.p), b = project(r.tail);
    if (!inView(q)) continue;
    g.globalAlpha = 0.8; g.strokeStyle = '#ffd890'; g.lineWidth = 1.2;
    if (b) { g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    g.fillStyle = '#fff4c0'; g.fillRect(q[0] - 1.2, q[1] - 1.2, 2.4, 2.4);
  }
  let alpha = -1, color = null; // étincelles groupées par couleur (fireworksAt) : peu de changements d'état
  for (const s of f.sparks) {
    const q = project(s.p);
    if (!inView(q, 4)) continue;
    const z = Math.max(2, Math.min(4.5, 900 / q[2])), a = Math.min(1, s.a * 1.5);
    if (a !== alpha) g.globalAlpha = alpha = a;
    if (s.c !== color) g.fillStyle = color = s.c;
    g.fillRect(q[0] - z / 2, q[1] - z / 2, z, z);
  }
  let sky = null;
  for (const fl of f.flashes) { // reflet sur la mer sous le bouquet
    const q = project([fl.x, -2.4, fl.z]);
    if (inView(q)) {
      g.globalAlpha = 0.35 * fl.a; g.fillStyle = fl.c;
      for (let k = 0; k < 6; k++) g.fillRect(q[0] - 10 + Math.sin(k * 2.3 + fl.a * 9) * 4, q[1] + k * 2.2, 20 - k * 2, 1.2);
    }
    if (!sky || fl.a > sky.a) sky = fl;
  }
  if (sky) { g.globalAlpha = 0.07 * sky.a; g.fillStyle = sky.c; g.fillRect(0, 0, 960, 540); } // un seul éclair du ciel par image
  g.restore();
}

/** Halos des lampions. */
export function drawGlows(g, project, pts) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const [p, c] of pts) {
    const q = project(p);
    if (!inView(q)) continue;
    const r = Math.max(4, Math.min(22, 260 / q[2]));
    g.globalAlpha = 0.35; disc(g, q[0], q[1], r, '#ffd27a'); g.globalAlpha = 0.9; disc(g, q[0], q[1], Math.max(1.5, r * 0.25), c);
  }
  g.restore();
}
