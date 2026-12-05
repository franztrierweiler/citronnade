// Couche animée de la mer : crêtes, moutons, ressac et reflets dessinés à chaque image (temps réel) par-dessus
// le décor figé, dans une bande de l'image limitée à la mer et au sable mouillé.
// Masque : silhouette des surfaces mer et sable mouillé (blanc) devant laquelle passent, en noir, les objets du décor
// qui recouvrent la bande (digue, cabines, réverbères, vacanciers) ; rendu à chaque changement de décor dans un petit
// canevas en mémoire, sans relire le décor, en plusieurs morceaux (rebuildSteps) : l'ancien masque sert jusqu'au bout.
import { seaMotion, seaItems, crestAt, surfAt, glintAt, seaDim } from './sea.js';
import { createRenderer } from './fly-render.js';
import { createTidePainter } from './tides.js';

const SEA_C = ['#3a80b8', '#3c84bc'], WET = '#b9a57c', FOAM = '#f4f8fa', FOAM_WET = '#c9b68e';
const SHORE = 73, SAND_Y = -2.52, SEA_Y = -2.55;

/** T, cam : moteur et caméra ; M : décor ; RW, RH : repère interne ; rng : générateur du moteur. */
export function createSeaLayer({T, cam, M, RW, RH, rng}) {
  // surfaces au sol de la mer et du sable mouillé ; l'écume figée du rivage devient sable mouillé (le ressac la remplace)
  const ground = M.filter((m) => m.faces.some((f) => SEA_C.includes(f.c) || f.c === WET || f.c === FOAM || f.c === FOAM_WET));
  for (const m of ground) for (const f of m.faces) if (f.c === FOAM) { f.c = FOAM_WET; f._rgb = undefined; }
  // bande de l'image (repère interne) : des éléments les plus lointains (z ≤ 380) au plus haut du ressac (z ≥ near) ;
  // marée (tides.js) : near suit la pleine mer du jour, jusqu'au pied de la digue le jour de la marée exceptionnelle
  function band(zNear) {
    let top = RH, bot = 0;
    for (let x = -200; x <= 600; x += 1) for (const z of [zNear, 420]) {
      const q = T.project([x, -2.5, z], cam); if (!q || q[0] < -20 || q[0] > RW + 20) continue;
      top = Math.min(top, q[1]); bot = Math.max(bot, q[1]);
    }
    top = Math.max(0, Math.floor(top) - 6); bot = Math.min(RH, Math.ceil(bot) + 4);
    return {top, bot, H:bot - top};
  }
  let {top, bot, H} = band(68), near = 68, next = {top, bot, H};
  const tide = createTidePainter(T, cam, RW); // estran découvert, ou mer qui recouvre le sable
  const DRY = new Set(['#dcc79c', '#d8c398', '#b49a72']), isDry = (m) => m.verts.every((v) => v[1] <= -2.48) && m.faces.every((f) => DRY.has(f.c));
  let dryOn = false; // sable sec dans le masque (marée exceptionnelle)
  const layer = document.createElement('canvas'), lg = layer.getContext('2d');
  let mask = document.createElement('canvas'), mg = mask.getContext('2d');
  let mask2 = document.createElement('canvas'), mg2 = mask2.getContext('2d'); // masque en préparation
  const R = createRenderer(RW, RH);
  const scratch = document.createElement('canvas'), sg = scratch.getContext('2d', {willReadFrequently:true});
  let maskKey = '', scale = 1, sea = null, m = null, items = null, dim = 1, fogFar = 1200, sunGlints = [], ok = false;
  const stats = {ms:0, maskMs:0};
  // copies blanches (sol) et noires (obstacles) des maillages, faces lumineuses : couleurs exactes sans éclairage
  const paint = (mesh, c) => ({verts:mesh.verts, faces:mesh.faces.map((f) => ({i:f.i, ci:f.ci, c, e:true}))});
  const groundW = ground.map((g) => paint(g, '#ffffff')), occ = new WeakMap(), white = new WeakMap();
  const groundSet = new Set(ground);
  // obstacle en noir si le maillage recouvre la bande à l'écran (étendue à l'écran calculée une fois par maillage)
  function blackOf(mesh) {
    let e = occ.get(mesh);
    if (!e) {
      let lo = Infinity, hi = -Infinity, l = Infinity, r = -Infinity, any = false;
      for (const v of mesh.verts) { const q = T.project(v, cam); if (!q) continue; any = true; lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); l = Math.min(l, q[0]); r = Math.max(r, q[0]); }
      occ.set(mesh, e = {lo, hi, l, r, any, b:null});
    }
    if (!(e.any && e.hi >= next.top && e.lo <= next.bot && e.r >= 0 && e.l <= RW)) return null;
    return e.b || (e.b = paint(mesh, '#000000'));
  }
  const whiteOf = (mesh) => white.get(mesh) || (white.set(mesh, paint(mesh, '#ffffff')), white.get(mesh));

  /** À chaque rendu du décor, en plusieurs morceaux (générateur) : masque (all = maillages du décor, beach = vacanciers)
   *  et éléments du jour ; l'état courant (ancien masque compris) n'est remplacé qu'à la dernière étape.
   *  td (tides.js) : {near, exc} — pleine mer la plus proche de la digue, sable sec dans le masque (marée exceptionnelle). */
  function* rebuildSteps(sc, L, seaNow, all, beach, day, td = {near:68, exc:false}) {
    let t0 = performance.now(), ms = 0;
    const zNear = Math.round(Math.min(68, td.near)), b2 = zNear === near ? {top, bot, H} : band(zNear);
    const w = Math.round(RW * sc), y0 = Math.round(b2.top * sc), h = Math.round(b2.H * sc);
    // le masque ne dépend que de l'échelle, du nombre de vacanciers, des ombres et de la marée : refait seulement s'ils changent
    const key = `${w}|${beach.length}|${L.shadow}|${all.length}|${zNear}|${!!td.exc}`, newMask = key !== maskKey;
    if (newMask) { ms += performance.now() - t0; next = b2; dryOn = !!td.exc; yield* buildMask(sc, w, h, y0, all, beach); t0 = performance.now(); }
    // reflets du soleil bas sur la mer (matin), en coordonnées d'image
    const glints = [];
    if (L.glitter && L.sun) { const r = rng(day * 31 + 9), sx = L.sun[0] * RW, sy = L.sun[1] * RH + 50;
      for (let i = 0; i < 200; i++) { const u = r(); glints.push({x:sx + (r() - 0.5) * (30 + u * 260), y:sy + 12 + u * 70, w:4 + r() * 10, a:0.9 - u * 0.6, ph:r() * 7}); } }
    scale = sc; sea = seaNow; m = seaMotion(sea); dim = seaDim(L.phase, sea.grey); fogFar = L.fogFar;
    items = seaItems(sea, rng(day * 17 + 5)); sunGlints = glints;
    tide.colors(lg, L, sea);
    if (newMask) { maskKey = key; [mask, mask2] = [mask2, mask]; [mg, mg2] = [mg2, mg]; if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
      ({top, bot, H} = b2); near = zNear; }
    ok = true; stats.maskMs = ms + performance.now() - t0;
  }
  /** Tout d'un coup. */
  function rebuild(...a) { const it = rebuildSteps(...a); while (!it.next().done); }

  function* buildMask(sc, w, h, y0, all, beach) {
    for (const c of [mask2, scratch]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(0, 0, w, h);
    sg.setTransform(sc, 0, 0, sc, 0, -y0);
    R.begin(cam, {ambient:1, light:[0, 1, 0], clip:false});
    for (const g of groundW) R.add(g, true);
    let k = 0;
    for (const mesh of all) {
      if (dryOn && isDry(mesh)) R.add(whiteOf(mesh), true); // marée exceptionnelle : la mer recouvre aussi le sable sec
      else if (!groundSet.has(mesh)) { const b = blackOf(mesh); if (b) R.add(b, true); }
      if (++k % 400 === 0) yield;
    }
    R.sprites(beach); R.sort(); yield;
    for (let i = 0; i < R.count;) { i = R.draw(sg, i, Math.min(i + 1500, R.count)); yield; }
    const img = sg.getImageData(0, 0, w, h); yield;
    const b = img.data;
    // blanc (même partiellement couvert, aux joints des dalles) : sol visible ; noir ou gris : obstacle
    for (let i = 0; i < b.length; i += 4) { const white = b[i] > 235 && b[i + 1] > 235 && b[i + 2] > 235; b[i] = b[i + 1] = b[i + 2] = 255; b[i + 3] = white ? Math.min(255, b[i + 3] * 2) : 0; }
    yield;
    mg2.putImageData(img, 0, 0);
  }

  // dessin de la couche à l'instant now (ms, temps réel), puis collage sur g (repère interne déjà posé) ;
  // shore : rivage du moment (tides.js), 73 m dans le décor figé
  function draw(g, now, shore = SHORE) {
    if (!ok) return;
    const t0 = performance.now(), t = now / 1000, s0 = cam.f;
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, layer.width, layer.height);
    lg.setTransform(scale, 0, 0, scale, 0, -top * scale);
    const fade = (q) => 1 - 0.85 * Math.min(1, q[2] / fogFar);
    tide.paint(lg, shore, t, dim); // marée (tides.js) : estran découvert ou mer sur le sable
    // ressac : bandes d'écume qui montent sur le sable et se retirent, au rivage du moment
    const rows = Math.max(1, Math.round(sea.surf * 3)), band = 0.8 + sea.surf * 2.4;
    lg.fillStyle = lg.strokeStyle = '#f4f8fa'; lg.lineWidth = 1.6;
    for (let k = rows - 1; k >= 0; k--) {
      const s = surfAt(m, t, k, rows), zf = shore + k * (1.2 + sea.surf * 1.5) - s.up, a = s.alpha * (1 - k * 0.22) * dim, front = [];
      const [x0, x1] = Math.abs(shore - SHORE) < 0.3 ? [-60, 320] : tide.range(zf) || [-60, 320], dx = Math.max(5, (x1 - x0) / 76);
      for (let x = x0; x <= x1; x += dx) { const q = T.project([x, SAND_Y, zf + Math.sin(x * 0.37 + k * 2 + t * 0.3) * 0.25], cam); if (q) front.push(q); }
      if (front.length < 2) continue;
      lg.beginPath(); front.forEach((q, i) => (i ? lg.lineTo(q[0], q[1]) : lg.moveTo(q[0], q[1])));
      for (let x = x1; x >= x0; x -= dx) { const q = T.project([x, SAND_Y, zf + band], cam); if (q) lg.lineTo(q[0], q[1]); }
      lg.closePath(); lg.globalAlpha = a * 0.55; lg.fill();
      lg.beginPath(); front.forEach((q, i) => (i ? lg.lineTo(q[0], q[1]) : lg.moveTo(q[0], q[1]))); lg.globalAlpha = a; lg.stroke();
    }
    // crêtes : trait clair sur un trait sombre, regroupées par opacité
    const buckets = new Map(), add = (key, v) => { let l = buckets.get(key); if (!l) buckets.set(key, l = []); l.push(v); };
    for (const it of items.waves) {
      const c = crestAt(it, m, t), a = it.a * m.crest * c.alpha * dim; if (a < 0.03 || c.z < shore + 2) continue;
      const q = T.project([c.x, SEA_Y, c.z], cam); if (!q || q[0] < -60 || q[0] > RW + 60) continue;
      const af = Math.round(a * fade(q) * 20); if (af > 0) add(af, [q[0], q[1], it.len * 0.5 * s0 / q[2], 0.25 * s0 / q[2]]);
    }
    lg.lineWidth = 1.3;
    for (const [af, l] of buckets) {
      lg.globalAlpha = af / 20;
      lg.strokeStyle = 'rgba(20,40,70,0.6)'; lg.beginPath();
      for (const [x, y, h, c] of l) { lg.moveTo(x - h, y + c * 0.5); lg.quadraticCurveTo(x, y - c * 0.6, x + h, y + c * 0.5); } lg.stroke();
      lg.strokeStyle = '#ebf5fa'; lg.beginPath();
      for (const [x, y, h, c] of l) { lg.moveTo(x - h, y); lg.quadraticCurveTo(x, y - c, x + h, y); } lg.stroke();
    }
    // moutons : écume qui naît et s'efface vite
    lg.fillStyle = '#f8fbfd';
    for (const it of items.caps) {
      const c = crestAt(it, m, t, 0.55), a = 0.85 * c.alpha * dim; if (a < 0.05 || c.z < shore + 2) continue;
      const q = T.project([c.x, SEA_Y, c.z], cam); if (!q || q[0] < -30 || q[0] > RW + 30) continue;
      const k = s0 / q[2], rw = it.w * k * (0.6 + 0.4 * c.alpha);
      lg.globalAlpha = a * fade(q); lg.beginPath(); lg.ellipse(q[0], q[1] - 0.06 * k, rw, Math.max(0.8, 0.22 * k), 0, 0, 7); lg.moveTo(q[0] + rw * 0.8, q[1] - 0.16 * k); lg.ellipse(q[0] + rw * 0.3, q[1] - 0.16 * k, rw * 0.5, Math.max(0.6, 0.12 * k), 0, 0, 7); lg.fill();
    }
    // reflets : mer calme, et soleil bas du matin
    lg.fillStyle = '#fffbe6';
    for (const gl of items.glints) {
      const a = glintAt(gl, m, t); if (!a || gl.z < shore) continue;
      const q = T.project([gl.x + Math.sin(t * 0.2 + gl.ph) * 0.6, SEA_Y, gl.z], cam); if (!q) continue;
      const w = Math.max(1, gl.w * s0 / q[2]); lg.globalAlpha = a * 0.9 * dim; lg.fillRect(q[0] - w, q[1], 2 * w, 1.2);
    }
    lg.fillStyle = '#fff0c8';
    for (const gl of sunGlints) { const a = 0.45 + 0.55 * glintAt(gl, m, t); lg.globalAlpha = gl.a * a; lg.fillRect(gl.x + Math.sin(t * 0.7 + gl.ph) * 2, gl.y, gl.w, 1.5); }
    lg.globalAlpha = 1;
    // découpe par le masque, puis collage
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'destination-in'; lg.drawImage(mask, 0, 0); lg.globalCompositeOperation = 'source-over';
    g.drawImage(layer, 0, top, RW, H);
    stats.ms = stats.ms * 0.95 + (performance.now() - t0) * 0.05;
  }
  return {rebuild, rebuildSteps, draw, stats, band:{top, bot}};
}
