// Premier plan de la digue dans la vue de jeu : muret et garde-corps, cabines, lampadaires, bancs, poubelles, mâts.
// Le décor pré-rendu (scene.js) est sous tous les objets animés : sans cette couche, un parasol ou un vacancier posé sur
// la plage derrière les cabines serait dessiné par-dessus elles. Couche : pixels du décor pré-rendu dans la silhouette
// de ces objets (masque rendu une fois par échelle, caméra de jeu fixe), recollée sur les objets animés situés derrière
// (z > FRONT_Z), avant de dessiner les autres. La vue drone n'en a pas besoin : elle trie tout ensemble (fly-render.js).
import { createRenderer } from './fly-render.js';

export const FRONT_Z = 13.2; // avant des cabines côté mer, débord du toit compris
const Z_MIN = 8.4;           // bancs du bord de la promenade côté mer

const bounds = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { if (v[k] < lo[k]) lo[k] = v[k]; if (v[k] > hi[k]) hi[k] = v[k]; } return {lo, hi}; };

/** Vrai pour un maillage du décor entre le bord de la promenade côté mer et l'avant des cabines, hors sol plat
 *  (silhouette de la couche). Les escaliers, qui descendent jusqu'à z = 13,84, n'en font pas partie. */
export function isFront(m) {
  if (!m.verts.length) return false;
  const {lo, hi} = bounds(m);
  return lo[2] >= Z_MIN && hi[2] <= FRONT_Z && hi[1] > -2.4 && hi[1] <= 9;
}
/** Vrai si l'objet animé est derrière le premier plan : sprite (pieds en pos), ou maillage tout entier au-delà. */
export function behindFront(o) {
  if (o.pos) return o.pos[2] > FRONT_Z;
  if (!o.verts?.length) return false;
  for (const v of o.verts) if (v[2] <= FRONT_Z) return false;
  return true;
}

/** T, cam : moteur et caméra de jeu ; RW, RH : repère interne. */
export function createFrontLayer({T, cam, RW, RH}) {
  const R = createRenderer(RW, RH);
  let mask = document.createElement('canvas'), mg = mask.getContext('2d');
  let layer = document.createElement('canvas'), lg = layer.getContext('2d');
  let next = document.createElement('canvas'), ng = next.getContext('2d'); // couche en préparation
  let maskKey = '', top = 0, H = 0, ok = false;
  const info = new WeakMap(); // par maillage : premier plan ou non, étendue à l'écran
  function infoOf(m) {
    let e = info.get(m);
    if (e) return e;
    e = {front:isFront(m), lo:Infinity, hi:-Infinity, on:false, w:null};
    if (e.front) {
      let l = Infinity, r = -Infinity;
      for (const v of m.verts) { const q = T.project(v, cam); if (!q) continue; e.lo = Math.min(e.lo, q[1]); e.hi = Math.max(e.hi, q[1]); l = Math.min(l, q[0]); r = Math.max(r, q[0]); }
      e.on = e.hi >= 0 && e.lo <= RH && r >= 0 && l <= RW;
      if (e.on) e.w = {verts:m.verts, faces:m.faces.map((f) => ({i:f.i, ci:f.ci, c:'#ffffff', e:true}))};
    }
    info.set(m, e); return e;
  }

  /** À chaque rendu du décor (générateur, en quelques morceaux) : sc, échelle ; bg, décor pré-rendu (même échelle) ;
   *  meshes, maillages fixes du décor. Le masque n'est refait que si l'échelle ou le décor changent. */
  function* rebuildSteps(sc, bg, meshes) {
    const list = [];
    let lo = Infinity, hi = -Infinity;
    for (const m of meshes) { const e = infoOf(m); if (e.on) { list.push(e.w); lo = Math.min(lo, e.lo); hi = Math.max(hi, e.hi); } }
    if (!list.length) { ok = false; return; }
    const t = Math.max(0, Math.floor(lo) - 2), b = Math.min(RH, Math.ceil(hi) + 2), w = Math.round(RW * sc), y0 = Math.round(t * sc), h = Math.max(1, Math.round((b - t) * sc));
    const key = `${w}|${y0}|${h}|${list.length}`;
    if (key !== maskKey) {
      if (mask.width !== w || mask.height !== h) { mask.width = w; mask.height = h; }
      mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, w, h); mg.setTransform(sc, 0, 0, sc, 0, -y0);
      R.begin(cam, {ambient:1, light:[0, 1, 0], clip:false});
      for (let i = 0; i < list.length; i++) { R.add(list[i], true); if (i % 400 === 399) yield; }
      R.sprites([]); R.sort(); yield;
      for (let i = 0; i < R.count;) { i = R.draw(mg, i, Math.min(i + 1500, R.count)); yield; }
      maskKey = key;
    }
    if (next.width !== w || next.height !== h) { next.width = w; next.height = h; }
    ng.setTransform(1, 0, 0, 1, 0, 0); ng.globalCompositeOperation = 'copy';
    ng.drawImage(bg, 0, y0, w, h, 0, 0, w, h);
    ng.globalCompositeOperation = 'destination-in'; ng.drawImage(mask, 0, 0);
    ng.globalCompositeOperation = 'source-over';
    [layer, next] = [next, layer]; [lg, ng] = [ng, lg];
    top = y0 / sc; H = h / sc; ok = true;
  }
  /** Couche recollée dans g (repère interne, transformation d'échelle déjà posée). */
  function draw(g) { if (ok) g.drawImage(layer, 0, top, RW, H); }
  return {rebuildSteps, draw, get ok() { return ok; }};
}
