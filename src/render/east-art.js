// Dessin des animations du bout est de la digue (east.js) : voiture, remorque, bateaux et tracteur en 3D (maillages légers
// transformés à chaque image), personnages et boules en sprites, panneau « Mise à l'eau ». Rien n'est dessiné quand la zone
// est hors champ ou trop loin. Les globaux des moteurs (T, P, ell, rrect) ne sont lus qu'à l'appel : le module se charge sous Node.
import * as A from './anims-art.js';
import { dropShadow, vgrad, roundRect, label as labelText } from './sign-art.js';
import { eastPose, eastIdle, ZONE, SIGN, TRACTOR_PARK, BOAT_SPOT, COURT, SAND_Y } from './east.js';
import { carModel, trailerModel, zForward, CARS, TRAILER } from './car3d.js';
import { farFrom } from './vehicle-kit.js';

const FAR = 420; // m : au-delà, la zone n'est pas dessinée (vue drone au-dessus des Vaches Noires)
let base = null;

/** Roue d'axe x centrée en (x, r, z) : pneu de rayon r et de largeur w à n pans (crampons : 2n pans, un sur deux en
 *  creux), flancs, jante de rayon 0,62 r et moyeu un peu en saillie. Faces orientées par le centre (volume fermé). */
export function wheelMesh(x, z, r, w, n, o = {}) {
  const tire = o.tire || '#1d1d1d', rim = o.rim || '#b8bcc2', hub = o.hub || '#5a5f66', lug = o.tread ? 0.92 : 1;
  const verts = [[x, r, z]], faces = [], ci = 0, m = o.tread ? 2 * n : n;
  const ring = (xx, rr, k, count) => { const a = (k + 0.5) / count * Math.PI * 2; return [xx, r + Math.sin(a) * rr, z + Math.cos(a) * rr]; };
  const side = [-w / 2, w / 2], base_ = [];
  for (const s of side) { base_.push(verts.length); for (let k = 0; k < m; k++) verts.push(ring(x + s, k % 2 && o.tread ? r * lug : r, k, m)); }
  for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; faces.push({i:[base_[0] + k, base_[0] + k2, base_[1] + k2, base_[1] + k], c:tire, ci}); }
  faces.push({i:Array.from({length:m}, (_, k) => base_[0] + k), c:tire, ci}, {i:Array.from({length:m}, (_, k) => base_[1] + m - 1 - k), c:tire, ci});
  for (const [rr, d, c] of [[0.62 * r, 0.012, rim], [0.2 * r, 0.03, hub]]) for (const s of side) { // jante, puis moyeu
    const b = verts.length; for (let k = 0; k < n; k++) verts.push(ring(x + s + Math.sign(s) * d, rr, k, n));
    faces.push({i:Array.from({length:n}, (_, k) => b + k), c, ci});
  }
  return {verts, faces};
}
/** Roues du tracteur (avant vers +z) : grandes à l'arrière, petites à l'avant. */
export const TRACTOR_WHEELS = {rear:{x:0.78, z:-0.85, r:0.66, w:0.42}, front:{x:0.6, z:1.25, r:0.38, w:0.26}};
export const WHEEL_SIDES = 18;
// maillages dans leur repère : avant vers +z, sol en y = 0, centre en x = z = 0
function meshes() {
  if (base) return base;
  const B = (a, b, c) => T.box(a, b, c), M = (...p) => T.merge(...p);
  const wheels = (xs, zs, r, w, o = {}) => xs.flatMap((x) => zs.map((z) => wheelMesh(x, z, r, w, o.n || 16, o)));
  const car = (c) => M(B([-0.88, 0.3, -2.15], [0.88, 0.9, 2.15], c), B([-0.8, 0.9, -1.8], [0.8, 1.4, 0.95], '#3d5163'), B([-0.82, 1.4, -1.85], [0.82, 1.48, 0.9], c),
    ...wheels([-0.8, 0.8], [-1.35, 1.35], 0.32, 0.24), B([-0.7, 0.62, 2.15], [-0.4, 0.76, 2.19], '#fff6c8'), B([0.4, 0.62, 2.15], [0.7, 0.76, 2.19], '#fff6c8'),
    B([-0.78, 0.68, -2.19], [-0.5, 0.84, -2.15], '#c0302a'), B([0.5, 0.68, -2.19], [0.78, 0.84, -2.15], '#c0302a'), B([-0.05, 0.36, -2.45], [0.05, 0.44, -2.15], '#333333'));
  const trailer = M(B([-0.06, 0.36, 0.6], [0.06, 0.46, 2.3], '#6b7078'), B([-0.62, 0.36, -2.3], [-0.5, 0.46, 0.8], '#6b7078'), B([0.5, 0.36, -2.3], [0.62, 0.46, 0.8], '#6b7078'),
    B([-0.62, 0.36, 0.68], [0.62, 0.46, 0.8], '#6b7078'), ...wheels([-0.76, 0.76], [-0.35], 0.28, 0.2, {rim:'#9aa0a8'}), B([-0.9, 0.56, -0.75], [-0.62, 0.62, 0.05], '#9aa0a8'),
    B([0.62, 0.56, -0.75], [0.9, 0.62, 0.05], '#9aa0a8'), B([-0.05, 0.46, 1.35], [0.05, 0.9, 1.45], '#3a3d42'));
  // coque : tableau arrière, flancs, étrave en pointe, fond ; faces sans centre (dessinées des deux côtés)
  const hull = (c, inner, s = 1) => {
    const v = [[-0.8, 0.7, -2.1], [0.8, 0.7, -2.1], [-0.35, 0, -2.1], [0.35, 0, -2.1], [-0.85, 0.72, 0.3], [0.85, 0.72, 0.3], [-0.25, 0, 0.3], [0.25, 0, 0.3], [0, 0.86, 2.1], [0, 0.22, 1.6]]
      .map(([x, y, z]) => [x * s, y * s, z * s]);
    return {verts:v, faces:[{i:[0, 1, 5, 8, 4], c:inner}, {i:[0, 2, 3, 1], c}, {i:[0, 4, 6, 2], c}, {i:[4, 8, 9, 6], c}, {i:[1, 3, 7, 5], c}, {i:[5, 7, 9, 8], c}, {i:[2, 6, 7, 3], c:'#7a2a22'}, {i:[6, 9, 7], c:'#7a2a22'}]};
  };
  const dinghy = (c) => M(hull(c, '#b89a6a'), B([-0.15, 0.3, -2.45], [0.15, 1.0, -2.08], '#2a2a2a'), B([-0.75, 0.42, -0.6], [0.75, 0.5, -0.3], '#a07850'));
  const fishing = M(hull('#2a5f9e', '#e4ddcc', 1.25), B([-0.5, 0.85, -1.0], [0.5, 1.85, 0.1], '#f2f2ee'), B([-0.42, 1.35, 0.1], [0.42, 1.65, 0.13], '#3d5163'),
    B([-0.55, 1.85, -1.1], [0.55, 1.93, 0.2], '#c0392b'), B([-0.04, 1.9, -0.5], [0.04, 3.1, -0.42], '#e8e8e8'));
  const cart = M(...wheels([-0.7, 0.7], [-0.4], 0.22, 0.16, {tire:'#2a2a2a'}), B([-0.7, 0.2, -1.6], [0.7, 0.28, 1.2], '#8a8f96'));
  const red = '#c0392b', {rear:Rr, front:F} = TRACTOR_WHEELS;
  const tractor = M(B([-0.42, 0.42, -1.2], [0.42, 0.78, 1.8], '#3a3d42'), B([-0.46, 0.75, 0.15], [0.46, 1.38, 1.8], red), B([-0.3, 1.0, -0.9], [0.3, 1.4, -0.5], '#1a1a1a'),
    ...[[-0.62, -1.1], [0.62, -1.1], [-0.62, 0.15], [0.62, 0.15]].map(([x, z]) => B([x - 0.04, 0.9, z - 0.04], [x + 0.04, 2.42, z + 0.04], '#2a2a2a')),
    B([-0.72, 2.4, -1.25], [0.72, 2.52, 0.32], '#f2f2ee'), B([-1.0, 1.28, -1.55], [-0.52, 1.36, -0.15], red), B([0.52, 1.28, -1.55], [1.0, 1.36, -0.15], red),
    ...wheels([-Rr.x, Rr.x], [Rr.z], Rr.r, Rr.w, {n:WHEEL_SIDES, tread:true, rim:'#c9ccd0'}), ...wheels([-F.x, F.x], [F.z], F.r, F.w, {n:WHEEL_SIDES, tread:true, rim:'#c9ccd0'}), B([0.25, 1.38, 1.3], [0.33, 1.95, 1.38], '#1a1a1a'),
    B([-0.32, 1.2, 1.8], [0.32, 1.32, 1.84], '#fff6c8'));
  const rake = M(B([-1.3, 0.12, -0.12], [1.3, 0.3, 0.12], '#7a7f86'), B([-0.5, 0.3, -0.05], [-0.42, 0.42, 1.2], '#5a5f66'), B([0.42, 0.3, -0.05], [0.5, 0.42, 1.2], '#5a5f66'),
    ...[-1.1, -0.55, 0, 0.55, 1.1].map((x) => B([x - 0.03, 0, -0.06], [x + 0.03, 0.14, 0.06], '#4a4f56')));
  base = {car:new Map(), carOf:(c) => { if (!base.car.has(c)) base.car.set(c, car(c)); return base.car.get(c); }, trailer, dinghy:new Map(), dinghyOf:(c) => { if (!base.dinghy.has(c)) base.dinghy.set(c, dinghy(c)); return base.dinghy.get(c); }, fishing, cart, tractor, rake};
  return base;
}
/** Maillages des véhicules et bateaux dans leur repère (vérifications, captures). */
export const eastMeshes = () => meshes();
const place = (m, p) => T.transform(m, {rx:p.pitch || 0, ry:p.yaw || 0, t:[p.x, p.y, p.z]});

// voiture (break à attelage) et remorque à bateau de car3d.js, dans le repère « avant vers +z » d'east.js : roues qui tournent
// selon l'avancée le long du cap, maquette allégée au loin. La voiture est avancée de 0,1 m (arrière en z = −2,15, attelage
// sous la tête de la remorque), comme l'ancien pavé.
const EAST_CAR = 'break', CAR_SHIFT = 0.1;
const along = (p) => p.x * Math.sin(p.yaw || 0) + p.z * Math.cos(p.yaw || 0);
const shifted = (ms, dz) => ms.map((m) => ({faces:m.faces, verts:m.verts.map(([x, y, z]) => [x, y, z + dz])}));
/** Maillages de la voiture d'une pose d'east.js ({x, y, z, yaw, pitch, color}). */
export function eastCar(c, scene) {
  const S = CARS[EAST_CAR], lite = farFrom(scene?.camPos, c);
  return shifted(zForward(carModel(EAST_CAR, c.color, {hitch:true}), S.LEN, S.WID, -along(c) / S.wr, lite), CAR_SHIFT).map((m) => place(m, c));
}
/** Maillages de la remorque à bateau d'une pose d'east.js. */
export function eastTrailer(t, scene) {
  return zForward(trailerModel(), TRAILER.LEN, TRAILER.WID, -along(t) / TRAILER.wr, farFrom(scene?.camPos, t)).map((m) => place(m, t));
}

/** Zone de l'est dans le champ de la caméra courante (et assez près) ? */
export function eastVisible(scene) {
  const c = scene.camPos;
  if (c && Math.hypot(Math.max(ZONE.lo[0] - c[0], 0, c[0] - ZONE.hi[0]), Math.max(ZONE.lo[2] - c[2], 0, c[2] - ZONE.hi[2])) > FAR) return false;
  const q = [];
  for (let k = 0; k < 8; k++) q.push(scene.project([k & 1 ? ZONE.hi[0] : ZONE.lo[0], k & 2 ? ZONE.hi[1] : ZONE.lo[1], k & 4 ? ZONE.hi[2] : ZONE.lo[2]]));
  if (q.every((p) => !p)) return false;
  if (q.every(Boolean) && (q.every((p) => p[0] < 0) || q.every((p) => p[0] > RW) || q.every((p) => p[1] < 0) || q.every((p) => p[1] > RH))) return false;
  return true;
}

// sprites : panneau, boules (2 px au moins), personnages (bras levé pour lancer, assis dans un bateau)
const sprite = (pos, px, h, draw, bias = 0) => ({pos, px, h, draw, bias});
// panneau « Mise à l'eau » : plaque bleue à liseré blanc sur un poteau, texte sur deux lignes, bateau sur sa remorque
// au bas d'une cale (1 unité = 3,7 cm ; plaque de 1,1 × 0,85 m, haut à 2,2 m)
const signSprite = sprite([SIGN[0], 0, SIGN[1]], 60, 2.2, (g) => {
  g.save();
  g.fillStyle = vgrad(g, -60, 0, '#d8dce0', '#a8aeb4'); g.fillRect(-0.8, -38, 1.6, 38);
  dropShadow(g, -15, -60, 30, 23, 2, 0.6, 0.2);
  g.fillStyle = '#ffffff'; roundRect(g, -15, -60, 30, 23, 2); g.fill();
  g.fillStyle = vgrad(g, -59, -38, '#2f6fc4', '#1f4f9a'); roundRect(g, -14, -59, 28, 21, 1.5); g.fill();
  labelText(g, 'MISE', 0, -53.6, {size:4.8, weight:800, color:'#ffffff', maxW:24});
  labelText(g, 'À L’EAU', 0, -48.4, {size:4.8, weight:800, color:'#ffffff', maxW:24});
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-11, -39.6); g.lineTo(11, -42.6); g.lineTo(11, -41.7); g.lineTo(-11, -38.8); g.closePath(); g.fill(); // cale
  g.beginPath(); g.moveTo(-3, -42.6); g.lineTo(5, -43.8); g.lineTo(3.6, -41.8); g.lineTo(-2.2, -41.0); g.closePath(); g.fill();       // coque
  g.fillRect(0.7, -46.4, 0.5, 3.2);                                                                                                   // mât
  g.restore();
});
const minPx = (g, r) => Math.max(r, 1.1 / Math.abs(g.getTransform().a || 1));
const ballSprite = (b) => sprite([b.x, b.y, b.z], 8, 0.08, (g) => {
  const r = minPx(g, 4);
  ell(g, 0, -r, r, r, b.jack ? '#e8a23a' : '#8d949c'); if (!b.jack) ell(g, -r * 0.3, -r * 1.3, r * 0.35, r * 0.3, '#d8dde2');
}, 0.05);
function personOf(api, key, look) {
  return api.actor(key, () => {
    const s = A.personSprite(look, key), draw = s.draw;
    s.draw = (g) => {
      if (s.o.inBoat) { g.save(); g.beginPath(); g.rect(-12, -s.o.h - 6, 24, s.o.h * 0.62 + 6); g.clip(); draw(g); g.restore(); return; } // assis : le bas caché
      draw(g);
      if (s.o.throwing) { const y = -s.o.h + 8; g.strokeStyle = s.o.skin; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(3.8, y); g.lineTo(7.5, y - 6); g.stroke(); ell(g, 7.8, y - 6.8, 1.3, 1.3, '#8d949c'); }
    };
    return s;
  });
}
const LOOKS = {owner:{shirt:'#2a6fb5', pants:'#2b3046', hat:false}, driver:{shirt:'#3a5a3a', pants:'#2b3046', hat:true}, fisher:{shirt:'#f2c230', pants:'#2b3046', hair:'#cfcfcf', hat:false}};

/** Une animation de l'est à la minute m : maillages et sprites ajoutés par api {scene, mesh, sprite, actor, say}. */
export function drawEast(it, m, api) {
  if (!eastVisible(api.scene)) return;
  const p = eastPose(it, m), K = meshes(), heads = new Map();
  for (const c of p.cars) for (const m of eastCar(c, api.scene)) api.mesh(m);          // break en 3D (car3d.js)
  for (const t of p.trailers) for (const m of eastTrailer(t, api.scene)) api.mesh(m);  // remorque à bateau en 3D
  for (const b of p.boats) {
    api.mesh(place(b.kind === 'fishing' ? K.fishing : K.dinghyOf(b.color), b));
    if (b.on === 'sand') api.mesh(place(K.cart, {...b, y:b.y - 0.25}));
  }
  for (const t of p.tractors) api.mesh(place(K.tractor, t));
  for (const r of p.rakes) api.mesh(place(K.rake, r));
  for (const b of p.boules) api.sprite(ballSprite(b));
  for (const q of p.people) {
    const look = it.sub === 'petanque' ? it.players[+q.id.slice(1)] : LOOKS[q.id], s = personOf(api, `east${it.n}-${it.t}-${q.id}`, {hat:false, glasses:false, long:false, dress:false, ...look});
    s.pos = [q.x, q.y, q.z]; s.o.walk = !!q.walk && Math.floor(m * 3) % 2 === 0; s.o.throwing = !!q.throwing; s.o.inBoat = !!q.inBoat || !!q.inCab;
    api.sprite(s); heads.set(q.id, [q.x, q.y + s.h + 0.35, q.z]);
  }
  if (p.say && heads.has(p.say.who)) api.say(heads.get(p.say.who), p.say.text, `east${it.t}${p.say.who}`);
}

const IDLE_BOULES = [[66.2, 15.6, true], [65.6, 15.0], [66.9, 14.7], [65.2, 16.1]];
/** Décor animé au repos, à chaque image : panneau, tracteur garé (sauf s'il est parti), bateau de pêche tiré sur le sable,
 *  boules laissées sur le terrain (sauf pendant une partie). */
export function drawEastIdle(items, minute, api) {
  if (!eastVisible(api.scene)) return;
  const K = meshes(), idle = eastIdle(items, minute);
  api.sprite(signSprite);
  if (idle.tractor) api.mesh(place(K.tractor, {x:TRACTOR_PARK[0], y:0, z:TRACTOR_PARK[1], yaw:-Math.PI / 2, pitch:0}));
  if (idle.fishingBoat) { const b = {x:BOAT_SPOT[0], y:SAND_Y + 0.25, z:BOAT_SPOT[1], yaw:Math.PI, pitch:0}; api.mesh(place(K.fishing, b)); api.mesh(place(K.cart, {...b, y:SAND_Y})); }
  if (idle.boules) for (const [x, z, jack] of IDLE_BOULES) if (x > COURT.x0) api.sprite(ballSprite({x, y:0.05, z, jack:!!jack}));
}
