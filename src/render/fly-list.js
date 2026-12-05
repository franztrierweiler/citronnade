// Liste des maillages d'un vol du drone : calculée une fois par trajet (candidats vus depuis au moins une pose du trajet),
// puis filtrée à chaque image sans allocation (niveau de détail selon la distance). Pur : testable sous Node.

/** Maillages du décor de vol : [{m, c (centre), r (rayon), med (épaisseur moyenne), small}] ; small : petit objet (rayon
 *  < 25 m), écarté au-delà de FLY.far, sauf s'il est marqué m.flyKeep (maisons isolées de la colline : gardées au loin). */
export function flyItems(meshes) {
  return meshes.map((m) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const v of m.verts) for (let k = 0; k < 3; k++) { if (v[k] < lo[k]) lo[k] = v[k]; if (v[k] > hi[k]) hi[k] = v[k]; }
    const e = [0, 1, 2].map((k) => hi[k] - lo[k]).sort((a, b) => a - b);
    const r = Math.hypot(...e) / 2;
    return {m, c:[0, 1, 2].map((k) => (lo[k] + hi[k]) / 2), r, med:e[1], small:r < 25 && !m.flyKeep};
  });
}

/** Seuils : petits objets (small) écartés au-delà de far mètres, objets de moins de px pixels écartés. */
export const FLY = {far:200, px:5};
const dist = (it, p) => Math.max(1, Math.hypot(it.c[0] - p[0], it.c[1] - p[1], it.c[2] - p[2]) - it.r);
const seen = (it, pos, f, far, px) => { const d = dist(it, pos); return !(it.small && d > far) && f * it.med / d >= px; };

/** Candidats d'un trajet : objets visibles (taille et distance) depuis au moins une des poses {pos, f}, avec une marge
 *  en mètres (poses intermédiaires, cible mobile). */
export function flyCandidates(items, poses, margin = 25, o = FLY) {
  const far = o.far + margin, px = o.px * 0.7, out = [];
  for (const it of items) {
    const [cx, cy, cz] = it.c, small = it.small;
    for (const p of poses) {
      const dx = cx - p.pos[0], dy = cy - p.pos[1], dz = cz - p.pos[2], d = Math.max(1, Math.sqrt(dx * dx + dy * dy + dz * dz) - it.r);
      if (!(small && d > far) && p.f * it.med >= px * d) { out.push(it); break; }
    }
  }
  return out;
}

/** Poses échantillonnées d'un trajet {duration, at(t)} toutes les step secondes, fin comprise ; focal(fov) : distance focale. */
export function samplePoses(path, focal, step = 0.25) {
  const out = [];
  for (let t = 0; t < path.duration; t += step) { const q = path.at(t); out.push({pos:q.pos, f:focal(q.fov)}); }
  const e = path.at(path.duration); out.push({pos:e.pos, f:focal(e.fov)});
  return out;
}

/** Maillages à dessiner depuis la caméra view {pos, f}, écrits dans out (réutilisé) ; hidden(m, pos) : niveau de détail. */
export function flySelect(cands, view, out, hidden = () => false, o = FLY) {
  out.length = 0;
  for (const it of cands) if (seen(it, view.pos, view.f, o.far, o.px) && !hidden(it.m, view.pos)) out.push(it.m);
  return out;
}

/** Clé d'un trajet figé (même clé : mêmes candidats) : type et poses au début, aux tiers et à la fin, au mètre près ;
 *  null pour un trajet qui suit une cible mobile (follow) ou un vol abrégé (retour). */
export function pathKey(path) {
  if (!path || path.follow || path.kind === 'retour' || !Number.isFinite(path.duration)) return null;
  const r = (v) => v.map(Math.round).join(',');
  return [path.kind, Math.round(path.duration * 4)].concat([0, 1 / 3, 2 / 3, 1].map((u) => { const q = path.at(path.duration * u); return r(q.pos) + '>' + r(q.target) + '@' + Math.round(q.fov); })).join('|');
}

/** Candidats d'un trajet calculés par morceaux (générateur : un morceau de chunk objets par étape) ; le résultat est dans
 *  job.out quand job.done est vrai (même liste que flyCandidates). */
export function candidateJob(items, poses, chunk = 1500) {
  const job = {done:false, out:[], gen:null};
  job.gen = (function* () {
    for (let i = 0; i < items.length; i += chunk) { job.out.push(...flyCandidates(items.slice(i, i + chunk), poses)); if (i + chunk < items.length) yield; }
    job.done = true;
  })();
  return job;
}
/** Avance le calcul pendant budget millisecondes au plus (now : horloge) ; vrai quand il est fini. */
export function stepJob(job, budget, now) {
  const t0 = now();
  while (!job.done && now() - t0 < budget) job.gen.next();
  return job.done;
}
