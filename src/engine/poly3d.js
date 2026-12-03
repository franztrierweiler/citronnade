// Mini moteur 3D à facettes repris de cam-anim (src/poly3d.js), avec en plus des sprites 2D
// placés dans la scène (o.sprites) et triés avec les faces.
globalThis.CAM = globalThis.CAM || {};
(function (CAM) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  // Caméra placée en pos et visant target ; fov horizontal en degrés.
  function camera(pos, target, fov = 60) {
    const d = sub(target, pos);
    return { pos, yaw: Math.atan2(d[0], d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), f: (CAM.W / 2) / Math.tan(fov * Math.PI / 360) };
  }
  function toCam(p, c) {
    const d = sub(p, c.pos), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    const x1 = d[0] * cy - d[2] * sy, z1 = d[0] * sy + d[2] * cy;
    return [x1, d[1] * cp - z1 * sp, d[1] * sp + z1 * cp];
  }
  function project(p, c) {
    const q = toCam(p, c);
    if (q[2] < 0.05) return null;
    return [CAM.W / 2 + c.f * q[0] / q[2], CAM.H / 2 - c.f * q[1] / q[2], q[2]];
  }

  // Maillages : { verts: [[x,y,z]], faces: [{ i: [indices], c: '#hex', e?: émissif }] }
  function box(a, b, c, o = {}) {
    const [x0, y0, z0] = a, [x1, y1, z1] = b;
    // 9e sommet = centre du pavé : suit les transformations et sert à éliminer les faces cachées.
    const verts = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]];
    const F = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]];
    return { verts, faces: F.map((i) => ({ i, c, e: o.e, ci: 8 })) };
  }
  // Prisme : profil 2D (x, y) extrudé entre z0 et z1 ; colorOf(k) colore la bande k.
  function prism(prof, z0, z1, c, colorOf) {
    const n = prof.length, verts = [];
    prof.forEach(([x, y]) => verts.push([x, y, z0]));
    prof.forEach(([x, y]) => verts.push([x, y, z1]));
    const faces = [{ i: prof.map((_, k) => k), c }, { i: prof.map((_, k) => n + k).reverse(), c }];
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      faces.push({ i: [k, k2, n + k2, n + k], c: colorOf ? colorOf(k) : c });
    }
    return { verts, faces };
  }
  function merge(...ms) {
    const out = { verts: [], faces: [] };
    for (const m of ms) {
      const off = out.verts.length;
      out.verts.push(...m.verts);
      out.faces.push(...m.faces.map((f) => ({ ...f, i: f.i.map((k) => k + off), ci: f.ci === undefined ? undefined : f.ci + off })));
    }
    return out;
  }
  // Rotation (rx puis ry) autour de pivot, puis translation t, échelle s.
  function transform(m, o = {}) {
    const pv = o.pivot || [0, 0, 0], t = o.t || [0, 0, 0], s = o.s || 1;
    const cx = Math.cos(o.rx || 0), sx = Math.sin(o.rx || 0), cy = Math.cos(o.ry || 0), sy = Math.sin(o.ry || 0);
    const cz = Math.cos(o.rz || 0), sz = Math.sin(o.rz || 0);
    return {
      faces: m.faces,
      verts: m.verts.map(([x, y, z]) => {
        x -= pv[0]; y -= pv[1]; z -= pv[2];
        let y1 = y * cx - z * sx, z1 = y * sx + z * cx; // rx
        let x2 = x * cz - y1 * sz, y2 = x * sz + y1 * cz; // rz
        const x3 = x2 * cy + z1 * sy, z3 = -x2 * sy + z1 * cy; // ry
        const zz = (z3 + pv[2]) * s;
        return [(x3 + pv[0]) * s + t[0], (y2 + pv[1]) * s + t[1], (o.mz ? -zz : zz) + t[2]];
      }),
    };
  }

  // Rendu : éclairage plat (lumière directionnelle + ambiance + éclair), brouillard, tri du peintre.
  const COLORS = new Map(); // cache des chaînes de couleur
  function render(g, meshes, cam, o = {}) {
    const L = norm(o.light || [-0.4, 0.8, -0.5]), amb = o.ambient ?? 0.35, fog = o.fog ? rgb(o.fog) : null, fogFar = o.fogFar || 40;
    const flash = o.flash || 0, list = [];
    for (const m of meshes) {
      if (!m._bb) { // boîte englobante (mise en cache sur les maillages fixes)
        const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (const v of m.verts) for (let k = 0; k < 3; k++) { if (v[k] < lo[k]) lo[k] = v[k]; if (v[k] > hi[k]) hi[k] = v[k]; }
        m._bb = [lo, hi];
      }
      const [lo, hi] = m._bb, corners = [];
      for (let k = 0; k < 8; k++) corners.push(project([k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]], cam));
      if (corners.every((q) => !q)) continue; // entièrement derrière la caméra
      if (m._allE === undefined) m._allE = m.faces.every((f) => f.e);
      if (fog && !m._allE && corners.every((q) => !q || q[2] > fogFar)) continue; // entièrement noyé dans le brouillard (sauf objets lumineux)
      if (corners.every(Boolean) && (corners.every((q) => q[0] < 0) || corners.every((q) => q[0] > CAM.W) || corners.every((q) => q[1] < 0) || corners.every((q) => q[1] > CAM.H))) continue; // hors champ
      const P = m.verts.map((v) => project(v, cam));
      const cx = cam.pos[0], cy = cam.pos[1], cz = cam.pos[2];
      for (const f of m.faces) {
        const fi = f.i, nv = fi.length;
        let ok = true;
        for (let a = 0; a < nv; a++) if (!P[fi[a]]) { ok = false; break; }
        if (!ok) continue;
        const w0 = m.verts[fi[0]], w1 = m.verts[fi[1]], w2 = m.verts[fi[2]];
        const ax = w1[0] - w0[0], ay = w1[1] - w0[1], az = w1[2] - w0[2], bx = w2[0] - w0[0], by = w2[1] - w0[1], bz = w2[2] - w0[2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        const tx = cx - w0[0], ty = cy - w0[1], tz = cz - w0[2];
        if (f.ci !== undefined) { // face d'un volume fermé : visible seulement si sa normale extérieure regarde la caméra
          let fx = 0, fy = 0, fz = 0;
          for (let a = 0; a < nv; a++) { const v = m.verts[fi[a]]; fx += v[0]; fy += v[1]; fz += v[2]; }
          const cen = m.verts[f.ci];
          if (nx * (fx / nv - cen[0]) + ny * (fy / nv - cen[1]) + nz * (fz / nv - cen[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
          if (nx * tx + ny * ty + nz * tz <= 0) continue;
        } else if (nx * tx + ny * ty + nz * tz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const k = f.e ? 1 : Math.min(1.25, amb + Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * (1 - amb) + flash);
        let depth = 0; const pts = new Array(nv);
        for (let a = 0; a < nv; a++) { const q = P[fi[a]]; pts[a] = q; depth += q[2]; }
        depth /= nv;
        const base = f._rgb || (f._rgb = rgb(f.c));
        let r = base[0] * k, gg = base[1] * k, b = base[2] * k;
        if (fog && !f.e) { const q = Math.min(1, depth / fogFar); r = r * (1 - q) + fog[0] * q; gg = gg * (1 - q) + fog[1] * q; b = b * (1 - q) + fog[2] * q; }
        const key = (Math.max(0, Math.min(255, Math.round(r / 6) * 6)) << 16) | (Math.max(0, Math.min(255, Math.round(gg / 6) * 6)) << 8) | Math.max(0, Math.min(255, Math.round(b / 6) * 6));
        let color = COLORS.get(key);
        if (!color) { color = 'rgb(' + (key >> 16) + ',' + ((key >> 8) & 255) + ',' + (key & 255) + ')'; COLORS.set(key, color); }
        list.push({ pts, depth, color });
      }
    }
    for (const s of (o.sprites || [])) { // sprite 2D : pieds en s.pos, hauteur réelle s.h, hauteur native s.px
      const a = project(s.pos, cam);
      if (!a) continue; // échelle : taille apparente d'un mètre à cette distance (valable aussi vu d'en haut)
      list.push({ depth: a[2] - (s.bias || 0), spr: s, sx: a[0], sy: a[1], k: cam.f * (s.h / s.px) / a[2] });
    }
    list.sort((a, b) => b.depth - a.depth);
    CAM.facesDrawn = (CAM.facesDrawn || 0) + list.length;
    // faces consécutives de même couleur regroupées dans un seul tracé (moins d'appels de dessin)
    let cur = null;
    for (const f of list) {
      if (f.spr) { if (cur !== null) { g.fill(); cur = null; } g.save(); g.translate(f.sx, f.sy); g.scale(f.k, f.k); f.spr.draw(g); g.restore(); continue; }
      if (f.color !== cur) { if (cur !== null) g.fill(); g.fillStyle = cur = f.color; g.beginPath(); }
      // même sens de parcours à l'écran pour toutes les faces : sinon deux faces superposées de même couleur,
      // regroupées dans un seul tracé, s'annulent (règle de remplissage « nonzero ») et paraissent transparentes
      const pp = f.pts; let ar = 0; for (let a = 0; a < pp.length; a++) { const b = pp[(a + 1) % pp.length]; ar += pp[a][0] * b[1] - b[0] * pp[a][1]; }
      if (ar >= 0) { g.moveTo(pp[0][0], pp[0][1]); for (let a = 1; a < pp.length; a++) g.lineTo(pp[a][0], pp[a][1]); }
      else { g.moveTo(pp[pp.length - 1][0], pp[pp.length - 1][1]); for (let a = pp.length - 2; a >= 0; a--) g.lineTo(pp[a][0], pp[a][1]); }
      g.closePath();
    }
    if (cur !== null) g.fill();
    return list.length;
  }

  // Couleur dominante d'une chaîne rgb() (utilitaire de test).
  function hue(s) {
    const v = s.match(/\d+/g).map(Number);
    return 'rgb'[v.indexOf(Math.max(...v))];
  }

  CAM.P3 = { camera, project, box, prism, merge, transform, render, hue };
})(globalThis.CAM);
