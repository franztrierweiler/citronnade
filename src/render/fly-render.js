// Rendu rapide des facettes, même algorithme que T.render (src/engine/poly3d.js) : éclairage plat, brouillard, tri du peintre,
// faces de même couleur regroupées dans un tracé. En plus :
// - préparation mise en cache des maillages fixes (boîte, sphère englobante, normales extérieures), sans allocation par image ;
// - élimination des maillages hors champ par la sphère englobante et des faces de moins de minArea pixels (option) ;
// - tri d'un tableau de clés numériques (profondeur et rang) réutilisé d'une image à l'autre ;
// - rendu en plusieurs fois : begin, add (maillages), sprites, sort, puis draw(g, de, à) par tranches sur plusieurs images ;
// - faces coupées au plan proche de la caméra (le moteur écarte une face dont un sommet est derrière la caméra) ;
// - faces marquées seam (mer, sable : sol plat sous tout le reste) dessinées d'abord, triées entre elles, et agrandies de
//   seam unités autour de leur centre : pas de joint clair entre deux dalles, dalles aussi grandes qu'on veut ;
//   faces marquées grow (falaises) agrandies de même, sans changer d'ordre ; faces marquées under (dalles de la ville, relief
//   sans surplomb) dessinées avec le sol, avant tout ce qui est posé dessus ; puis faces marquées layer (1 à 3 : rues,
//   trottoirs, marquages, streets.js), couche par couche, avant tout ce qui est posé dessus.
// - sprites hors champ écartés (spriteOff) ; option lod (vue drone) : personnes lointaines en silhouette, rien sous 1,5 pixel.
// Pur (aucun global) : testable sous Node.

const COLORS = new Map();
const colorOf = (key) => { let c = COLORS.get(key); if (!c) { c = 'rgb(' + (key >> 16) + ',' + ((key >> 8) & 255) + ',' + (key & 255) + ')'; COLORS.set(key, c); } return c; };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const q6 = (v) => Math.max(0, Math.min(255, Math.round(v / 6) * 6));
const RANK = 2 ** 21, DMAX = 8000, UNDER = 2 ** 44, NEAR = 0.05;

/** Données de rendu d'un maillage : sommets à plat, sphère englobante, normales (extérieures pour les faces d'un volume). */
export function prepMesh(m) {
  const n = m.verts.length, v = new Float64Array(n * 3);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const x = m.verts[i][k]; v[i * 3 + k] = x; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
  const nf = m.faces.length, N = new Float64Array(nf * 3);
  let allE = true;
  for (let j = 0; j < nf; j++) {
    const f = m.faces[j], fi = f.i, a = fi[0] * 3, b = fi[1] * 3, d = fi[2] * 3;
    if (!f.e) allE = false;
    const ax = v[b] - v[a], ay = v[b + 1] - v[a + 1], az = v[b + 2] - v[a + 2], bx = v[d] - v[a], by = v[d + 1] - v[a + 1], bz = v[d + 2] - v[a + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    if (f.ci !== undefined) { // volume fermé : normale tournée vers l'extérieur (à l'opposé du point intérieur)
      let fx = 0, fy = 0, fz = 0; const nv = fi.length;
      for (let k = 0; k < nv; k++) { const p = fi[k] * 3; fx += v[p]; fy += v[p + 1]; fz += v[p + 2]; }
      const ci = f.ci * 3;
      if (nx * (fx / nv - v[ci]) + ny * (fy / nv - v[ci + 1]) + nz * (fz / nv - v[ci + 2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    }
    N[j * 3] = nx; N[j * 3 + 1] = ny; N[j * 3 + 2] = nz;
  }
  return {m, verts:m.verts, n, v, c, r, N, allE};
}
/** Préparation mise en cache sur le maillage (maillages fixes seulement). */
export const prepared = (m) => (m._fr && m._fr.verts === m.verts ? m._fr : (m._fr = prepMesh(m)));

/** Vrai si le sprite s est sûrement hors de l'image W×H : pieds en (x, y) à l'écran, k pixels par unité de son dessin.
 *  Seuls les personnages et petits objets (hauteur native px de 3 à 60, sans cull: false) sont écartés, avec une marge
 *  large (trois hauteurs de chaque côté, quatre au-dessus) : un dessin qui déborde de sa hauteur reste visible. */
export function spriteOff(s, x, y, k, W, H) {
  if (s.cull === false || !(s.px >= 3 && s.px <= 60)) return false;
  const e = k * s.px;
  return x + 3 * e + 16 < 0 || x - 3 * e - 16 > W || y + e + 16 < 0 || y - 4 * e - 16 > H;
}

/** Niveau de détail des sprites (option lod de begin, vue drone) : rien sous TINY pixels de haut, silhouette de quatre
 *  rectangles pour une personne (s.o de rndPerson : peau, haut, bas) sous SMALL pixels. */
export const SPRITE_LOD = {tiny:1.5, small:9};
/** Personne réduite à sa silhouette (repère de person : pieds en 0, centrée, o.h de haut). */
export function silhouette(g, o) {
  const h = o.h, head = h * 0.17, top = h * 0.34, low = h * 0.15;
  g.fillStyle = o.skin || '#e0b48a'; g.fillRect(-1.8, -h, 3.6, head);
  g.fillStyle = o.shirt || '#888888'; g.fillRect(-3.2, -h + head, 6.4, top);
  g.fillStyle = o.dress ? o.shirt || '#888888' : o.pants || '#3a4a6a'; g.fillRect(-2.7, -h + head + top, 5.4, low);
  g.fillStyle = o.skin || '#e0b48a'; g.fillRect(-2.3, -h + head + top + low, 4.6, h - head - top - low);
}

/** Moteur réutilisable ; W, H : repère de l'image (960×540). */
export function createRenderer(W, H) {
  let cap = 0, keys = new Float64Array(0), fDepth = new Float64Array(0), fStart = new Int32Array(0), fCount = new Int32Array(0), fColor = new Int32Array(0), fSpr = [];
  let pts = new Float64Array(1 << 16), npts = 0, P = new Float64Array(1 << 12), C = new Float64Array(1 << 12), fUnder = new Uint8Array(0);
  const Q = new Float64Array(3 * 512), Z = new Float64Array(3 * 512); // face (256 sommets au plus) : points coupés (caméra), puis à l'écran
  let lod = false, n = 0, order = null, cam = null, cy = 1, sy = 0, cp = 1, sp = 0, L = [0, 1, 0], amb = 0.35, fog = null, fogFar = 40, flash = 0, minArea = 0, seam = 0, fogKey = '', noClip = false;
  const half = W / 2, halfH = H / 2;
  let pl = [0, 0, 0, 0]; // normes des plans latéraux
  let fills = 0, nspr = 0; // tracés remplis et sprites de la dernière image (mesures)
  function grow(need) {
    if (need <= cap) return;
    const c = Math.max(need, cap * 2, 1024), cp_ = (A, T) => { const b = new T(c); b.set(A.subarray(0, n)); return b; };
    fDepth = cp_(fDepth, Float64Array); fStart = cp_(fStart, Int32Array); fCount = cp_(fCount, Int32Array); fColor = cp_(fColor, Int32Array); fUnder = cp_(fUnder, Uint8Array); keys = new Float64Array(c); cap = c;
  }
  const growPts = (need) => { if (need > pts.length) { const b = new Float64Array(Math.max(need, pts.length * 2)); b.set(pts.subarray(0, npts)); pts = b; } };

  /** Nouvelle image : caméra (T.camera) et options de T.render (light, ambient, fog, fogFar, flash), plus minArea, seam,
   *  lod (niveau de détail des sprites : SPRITE_LOD), et clip: false pour écarter comme T.render les faces dont un sommet est derrière la caméra. */
  function begin(c, o = {}) {
    cam = c; n = 0; npts = 0; order = null; fSpr.length = 0;
    cy = Math.cos(c.yaw); sy = Math.sin(c.yaw); cp = Math.cos(c.pitch); sp = Math.sin(c.pitch);
    const l = o.light || [-0.4, 0.8, -0.5], ll = Math.hypot(l[0], l[1], l[2]) || 1; L = [l[0] / ll, l[1] / ll, l[2] / ll];
    lod = !!o.lod; amb = o.ambient ?? 0.35; flash = o.flash || 0; fogFar = o.fogFar || 40; minArea = o.minArea || 0; seam = o.seam || 0; noClip = o.clip === false;
    if (o.fog !== fogKey) { fogKey = o.fog; fog = o.fog ? rgb(o.fog) : null; }
    pl = [Math.hypot(c.f, half), Math.hypot(c.f, halfH)];
  }
  // repère caméra d'un point (même calcul que toCam)
  const camX = (x, z) => x * cy - z * sy;
  /** Faces d'un maillage (fixe : préparation mise en cache). Renvoie false si le maillage est écarté en entier. */
  function add(m, fixed = false) {
    const D = fixed ? prepared(m) : prepMesh(m), v = D.v, px = cam.pos[0], py = cam.pos[1], pz = cam.pos[2];
    // sphère englobante dans le repère caméra
    { const dx = D.c[0] - px, dy = D.c[1] - py, dz = D.c[2] - pz, x1 = camX(dx, dz), z1 = dx * sy + dz * cy, y = dy * cp - z1 * sp, z = dy * sp + z1 * cp, r = D.r;
      if (z + r < 0.05) return false;
      if (fog && !D.allE && z - r > fogFar) return false;
      const f = cam.f;
      if ((f * x1 + half * z) / pl[0] < -r || (-f * x1 + half * z) / pl[0] < -r || (f * y + halfH * z) / pl[1] < -r || (-f * y + halfH * z) / pl[1] < -r) return false; }
    if (P.length < D.n * 3) { P = new Float64Array(D.n * 3 * 2); C = new Float64Array(D.n * 3 * 2); }
    const f = cam.f;
    for (let i = 0, k = 0; i < D.n; i++, k += 3) {
      const dx = v[k] - px, dy = v[k + 1] - py, dz = v[k + 2] - pz, x1 = dx * cy - dz * sy, z1 = dx * sy + dz * cy, y = dy * cp - z1 * sp, z = dy * sp + z1 * cp;
      C[k] = x1; C[k + 1] = y; C[k + 2] = z;
      if (z < NEAR) { P[k] = NaN; continue; }
      P[k] = half + f * x1 / z; P[k + 1] = halfH - f * y / z; P[k + 2] = z;
    }
    const faces = m.faces, N = D.N;
    for (let j = 0; j < faces.length; j++) {
      const fc = faces[j], fi = fc.i;
      let nv = fi.length, behind = 0, front = 0;
      for (let a = 0; a < nv; a++) if (P[fi[a] * 3] !== P[fi[a] * 3]) behind++;
      if (behind === nv || (behind && noClip)) continue;
      // points de la face à l'écran dans Z (x, y, profondeur) ; face coupée au plan proche si un sommet est derrière
      if (!behind) for (let a = 0; a < nv; a++) { const p = fi[a] * 3; Z[a * 3] = P[p]; Z[a * 3 + 1] = P[p + 1]; Z[a * 3 + 2] = P[p + 2]; }
      else {
        let m2 = 0;
        for (let a = 0; a < nv; a++) {
          const p = fi[a] * 3, q = fi[a + 1 === nv ? 0 : a + 1] * 3, zp = C[p + 2], zq = C[q + 2];
          if (zp >= NEAR) { Q[m2 * 3] = C[p]; Q[m2 * 3 + 1] = C[p + 1]; Q[m2 * 3 + 2] = zp; m2++; front += zp; }
          if ((zp >= NEAR) !== (zq >= NEAR)) { const t = (NEAR - zp) / (zq - zp); Q[m2 * 3] = C[p] + (C[q] - C[p]) * t; Q[m2 * 3 + 1] = C[p + 1] + (C[q + 1] - C[p + 1]) * t; Q[m2 * 3 + 2] = NEAR; m2++; }
        }
        if (m2 < 3) continue;
        for (let a = 0; a < m2; a++) { const z = Q[a * 3 + 2]; Z[a * 3] = half + f * Q[a * 3] / z; Z[a * 3 + 1] = halfH - f * Q[a * 3 + 1] / z; Z[a * 3 + 2] = z; }
        front /= nv - behind; nv = m2;
      }
      let depth = 0, ar = 0;
      for (let a = 0; a < nv; a++) { const q = (a + 1 === nv ? 0 : a + 1) * 3; depth += Z[a * 3 + 2]; ar += Z[a * 3] * Z[q + 1] - Z[q] * Z[a * 3 + 1]; }
      if (minArea && Math.abs(ar) < 2 * minArea) continue; // moins de minArea pixels
      if (behind) depth = front * nv; // face coupée : profondeur (tri, brouillard) de ses sommets devant la caméra
      const w = fi[0] * 3, tx = px - v[w], ty = py - v[w + 1], tz = pz - v[w + 2];
      let nx = N[j * 3], ny = N[j * 3 + 1], nz = N[j * 3 + 2];
      const s = nx * tx + ny * ty + nz * tz;
      if (fc.ci !== undefined) { if (s <= 0) continue; } else if (s < 0) { nx = -nx; ny = -ny; nz = -nz; }
      depth /= nv;
      let k = fc.e ? 1 : Math.min(1.25, amb + Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * (1 - amb) + flash);
      if (fc.sky && k < 1) k += (1 - k) * fc.sky * Math.min(1, amb / 0.5); // surface blanche : ombre éclaircie par le ciel (cabines), pleine en journée, moindre au crépuscule
      const base = fc._rgb || (fc._rgb = rgb(fc.c));
      let r = base[0] * k, gg = base[1] * k, b = base[2] * k;
      if (fog && !fc.e) { const q = Math.min(1, depth / fogFar); r = r * (1 - q) + fog[0] * q; gg = gg * (1 - q) + fog[1] * q; b = b * (1 - q) + fog[2] * q; }
      if (n >= cap) grow(n + 1);
      growPts(npts + nv * 2);
      fDepth[n] = depth; fStart[n] = npts; fCount[n] = nv; fColor[n] = (q6(r) << 16) | (q6(gg) << 8) | q6(b); fSpr[n] = null; fUnder[n] = fc.seam || fc.under ? 4 : fc.layer ? 4 - fc.layer : 0;
      // même sens de parcours à l'écran pour toutes les faces (règle « nonzero » des tracés regroupés)
      let cx = 0, cyy = 0, e = 0;
      if (seam && (fc.seam || fc.grow)) { for (let a = 0; a < nv; a++) { cx += Z[a * 3]; cyy += Z[a * 3 + 1]; } cx /= nv; cyy /= nv; e = seam; }
      for (let a = 0; a < nv; a++) {
        const p = (ar >= 0 ? a : nv - 1 - a) * 3; let x = Z[p], y = Z[p + 1];
        if (e) { const dx = x - cx, dy = y - cyy, l = Math.hypot(dx, dy) || 1; x += dx / l * e; y += dy / l * e; }
        pts[npts++] = x; pts[npts++] = y;
      }
      n++;
    }
    return true;
  }
  /** Sprites 2D {pos, h, px, draw, bias?, cull?} : pieds en pos, hauteur réelle h, hauteur native px ; hors champ écartés (spriteOff). */
  function sprites(list) {
    if (!list) return;
    const px = cam.pos[0], py = cam.pos[1], pz = cam.pos[2];
    for (const s of list) {
      const dx = s.pos[0] - px, dy = s.pos[1] - py, dz = s.pos[2] - pz, x1 = dx * cy - dz * sy, z1 = dx * sy + dz * cy, z = dy * sp + z1 * cp;
      if (z < 0.05) continue;
      const sx = half + cam.f * x1 / z, sy2 = halfH - cam.f * (dy * cp - z1 * sp) / z, k = cam.f * (s.h / s.px) / z;
      if (spriteOff(s, sx, sy2, k, W, H)) continue; // hors champ : pas dessiné
      if (n >= cap) grow(n + 1);
      fDepth[n] = z - (s.bias || 0); fSpr[n] = s; fUnder[n] = 0; fStart[n] = npts; growPts(npts + 3);
      pts[npts++] = sx; pts[npts++] = sy2; pts[npts++] = k;
      n++;
    }
  }
  /** Tri du peintre : sol (faces seam et under) d'abord, puis couches 1 à 3 (layer), puis le reste, chaque groupe du plus
   *  loin au plus près ; à profondeur égale, ordre d'ajout. */
  function sort() {
    for (let i = 0; i < n; i++) keys[i] = fUnder[i] * UNDER + Math.round(Math.max(0, Math.min(DMAX, fDepth[i])) * 1024) * RANK + (RANK - 1 - i);
    order = keys.subarray(0, n); order.sort();
    return n;
  }
  /** Dessine les entrées triées de from à to (exclu) ; renvoie to. */
  function draw(g, from = 0, to = n) {
    if (!order) sort();
    let cur = -1;
    if (from === 0) { fills = 0; nspr = 0; }
    for (let k = from; k < to; k++) {
      const i = RANK - 1 - (order[n - 1 - k] % RANK), s = fSpr[i], o = fStart[i];
      if (s) {
        const e = pts[o + 2] * s.px, small = lod && s.px >= 3 && s.px <= 60 && s.lod !== false; // hauteur à l'écran
        if (small && e < SPRITE_LOD.tiny) continue;
        nspr++; if (cur >= 0) { g.fill(); cur = -1; }
        g.save(); g.translate(pts[o], pts[o + 1]); g.scale(pts[o + 2], pts[o + 2]);
        if (small && e < SPRITE_LOD.small && s.o && s.o.h) silhouette(g, s.o); else s.draw(g);
        g.restore(); continue;
      }
      if (fColor[i] !== cur) { if (cur >= 0) g.fill(); fills++; cur = fColor[i]; g.fillStyle = colorOf(cur); g.beginPath(); }
      g.moveTo(pts[o], pts[o + 1]); for (let a = 1, c = fCount[i]; a < c; a++) g.lineTo(pts[o + 2 * a], pts[o + 2 * a + 1]);
      g.closePath();
    }
    if (cur >= 0) g.fill();
    return to;
  }
  /** Rendu complet en une fois (comme T.render) ; fixed(m) : maillage fixe (préparation en cache). */
  function render(g, meshes, c, o = {}, fixed = () => false) {
    begin(c, o); for (const m of meshes) add(m, fixed(m)); sprites(o.sprites); sort(); return draw(g);
  }
  return {begin, add, sprites, sort, draw, render, get count() { return n; }, get fills() { return fills; }, get spriteCount() { return nspr; }};
}
