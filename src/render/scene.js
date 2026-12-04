// Scène de jeu : digue 3D vue par la caméra de jeu, lumière du jour et de la nuit, stand, Camille, clients et promeneurs.
// Les moteurs (src/engine/) sont des scripts classiques : leurs globaux (T, M, V, BEACH_S, SIGN, person, camille…)
// ne sont lus qu'à l'intérieur de createScene, pour que les fonctions pures restent testables sous Node.
import { standMeshes, standSprites } from './stands.js';
import { backingSize } from './dpr.js';
import { seaState } from './sea.js';
import { rainGear, drawPerson } from './people.js';
import { drawCamille } from './camille.js';
import { rampMeshes } from './truck.js';

// Caméra reculée par rapport à matin.html (même direction) : stand entier, Camille et la file visibles.
export const CAMERA = {pos:[-10, 5.2, -6], target:[12, 0.8, 16], fov:62};
const GAME_MIN_S = 300 / 720;          // secondes réelles par minute de jeu (une heure = 25 s)
export const SPEED = 1.2 * GAME_MIN_S; // 1,2 m/s en mètres par minute de jeu
const STEP = 1.2 / SPEED;              // durée pour avancer d'une place dans la file
const DUSK_H = 0.75;                   // crépuscule de 45 minutes
const REASONS = {price:'Trop cher !', stock:'Plus de verres ?', wait:'J\'ai attendu longtemps !'};

// ---------- lumière ----------

// Heure du coucher du soleil (heures décimales) : 22 h le jour 1, 20 h 45 le jour 62, interpolé.
export function sunsetHour(day) { return 22 - 1.25 * (day - 1) / 61; }
const clockOf = (minute) => 9 + minute / 60;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// 0 avant le coucher, 1 à la nuit complète (45 minutes plus tard).
export function nightLevel(day, minute) { return clamp01((clockOf(minute) - sunsetHour(day)) / DUSK_H); }
export function skyKind(slot) { return slot.rain ? 'rain' : slot.temp < 20 ? 'cloud' : 'sun'; }
const slotIndex = (minute) => minute < 240 ? 0 : minute < 480 ? 1 : 2;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mixC = (a, b, k) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * k));
const mixN = (a, b, k) => a + (b - a) * k;
const mixV = (a, b, k) => a.map((v, i) => mixN(v, b[i], k));

// Images clés d'une journée de soleil, par heure d'horloge ; la dernière dépend du coucher.
function sunKeys(day) {
  const noon = ['#3f8fd8', '#6aaee4', '#a8d4f0', '#d4eaf5'];
  return [
    {h:9, sky:['#6f9fd2', '#a9c6e0', '#f3d9b4', '#f7c98a'], amb:0.45, L:[0.85, 0.35, 0.3], sh:-1.4},
    {h:11, sky:['#4b90d6', '#8fc0e8', '#d8e8ef', '#e6e2cf'], amb:0.6, L:[0.4, 0.85, 0.1], sh:-0.5},
    {h:13, sky:noon, amb:0.68, L:[-0.1, 1, -0.1], sh:-0.15},
    {h:16, sky:noon, amb:0.66, L:[-0.35, 0.95, -0.15], sh:0.35},
    {h:Math.max(17.5, sunsetHour(day) - 1), sky:['#5f9ad6', '#8fb6dc', '#d6d4c8', '#f0dcb4'], amb:0.56, L:[-0.8, 0.5, -0.3], sh:1.6},
  ];
}
function keyAt(keys, h) {
  if (h <= keys[0].h) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (h <= b.h) { const k = (h - a.h) / (b.h - a.h); return {sky:a.sky.map((c, j) => mixC(c, b.sky[j], k)), amb:mixN(a.amb, b.amb, k), L:mixV(a.L, b.L, k), sh:mixN(a.sh, b.sh, k)}; }
  }
  return keys[keys.length - 1];
}
const GREY = ['#6d757f', '#7d858f', '#9aa2ab', '#b4bac0'];
const CLOUDY = ['#8fa3b8', '#a9b8c6', '#c4ccd2', '#d2d6d8'];
const BEACH = {9:0.1, 10:0.25, 11:0.5, 12:0.8, 18:0.7, 19:0.4, 20:0.2, 21:0.1};

// Lumière du décor à une minute de jeu (0 = 9 h). Elle est quantifiée : par heure d'horloge le jour,
// une seule pour le crépuscule et une pour la nuit ; `key` change donc au plus une fois par heure environ.
export function lightAt(day, weather, minute) {
  const clock = clockOf(minute), S = sunsetHour(day), slot = weather.slots[slotIndex(minute)], kind = skyKind(slot);
  const phase = clock < S ? 'day' : clock < S + DUSK_H ? 'dusk' : 'night';
  let hq = Math.floor(clock);
  if (hq > 9 && S - hq < DUSK_H) hq--; // dernière heure trop courte avant le coucher : on garde la précédente
  const o = {phase, kind, key:phase + '|' + kind + (phase === 'day' ? '|' + hq : ''), fogFar:1200, sun:null, glitter:false, stars:false, clouds:0, skyH:0.55};
  if (phase === 'day') {
    const k = keyAt(sunKeys(day), hq);
    Object.assign(o, {sky:k.sky, ambient:k.amb, light:k.L, shadow:k.sh, windows:false, lamps:false, walkers:12, clouds:3});
    o.beach = (BEACH[hq] ?? (hq < 12 ? 0.1 : hq > 21 ? 0.05 : 1)) * (slot.temp < 22 ? 0.5 : 1);
    if (hq === 9) o.sun = [0.86, 0.22, 1]; else if (hq === 10) o.sun = [0.9, 0.08, 0.6];
    o.glitter = !!o.sun;
  } else if (phase === 'dusk') {
    Object.assign(o, {sky:['#1e2a5a', '#5a4a7a', '#d8705a', '#f2a65a'], skyH:0.62, ambient:0.34, light:[-0.7, 0.25, -0.4], fog:'#9a7088', fogFar:900, shadow:0, windows:true, lamps:true, walkers:6, beach:0.05});
  } else {
    Object.assign(o, {sky:['#0a1030', '#141d45', '#222c5c', '#2e3768'], skyH:0.6, ambient:0.24, light:[0.1, 0.25, 1], fog:'#1e2444', fogFar:700, shadow:0, windows:true, lamps:true, walkers:3, beach:0, stars:true});
  }
  if (kind === 'rain') {
    o.sky = phase === 'day' ? GREY : o.sky.map((c) => mixC(c, '#3a3f48', 0.6));
    Object.assign(o, {ambient:Math.min(o.ambient, 0.5), light:[-0.1, 1, -0.2], shadow:0, sun:null, glitter:false, stars:false, clouds:0, beach:0, windows:true, walkers:4});
    if (phase === 'day') Object.assign(o, {fogFar:500});
  } else if (kind === 'cloud' && phase === 'day') {
    o.sky = o.sky.map((c, j) => mixC(c, CLOUDY[j], 0.7));
    Object.assign(o, {ambient:Math.min(o.ambient, 0.58), shadow:0, sun:null, glitter:false, clouds:9, beach:o.beach * 0.3, walkers:8});
  }
  o.fog = o.fog || o.sky[o.sky.length - 1];
  return o;
}

// Voile de couleur posé sur toute l'image, continu (le crépuscule s'assombrit à chaque image) : [r, g, b, alpha].
export function tintAt(day, weather, minute) {
  const clock = clockOf(minute), S = sunsetHour(day), n = nightLevel(day, minute), rain = skyKind(weather.slots[slotIndex(minute)]) === 'rain';
  if (clock >= S) return mixV([200, 90, 80, 0.1], [15, 12, 50, 0.38], n);
  if (rain) return [0, 0, 0, 0];
  const morning = 0.1 * clamp01((11 - clock) / 2), evening = 0.08 * clamp01((clock - (S - 2)) / 2);
  return morning >= evening ? [255, 180, 100, morning] : [255, 150, 80, evening];
}

// ---------- bulles ----------

// Coupure d'une bulle, identique à splitBubble (src/engine/monde3d.js) : au-delà de 26 caractères, deux lignes.
export function bubbleLines(s) {
  if (s.length <= 26) return [s];
  const mid = s.length / 2; let best = -1;
  for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best < 0 ? [s] : [s.slice(0, best), s.slice(best + 1)];
}
// Place les bulles [{x, y, text}] (pointe en x, y, taille 18) : une bulle qui en chevauche une autre déjà placée
// monte au-dessus d'elle. Renvoie de nouveaux objets avec y corrigé.
export function placeBubbles(list) {
  const placed = [];
  for (const b of list) {
    const lines = bubbleLines(b.text), w = Math.max(...lines.map((l) => l.length)) * 9 + 22, h = lines.length * 22.5 + 22;
    let y = b.y;
    for (let k = 0; k < placed.length; k++) {
      const o = placed[k];
      if (Math.abs(o.x - b.x) < (o.w + w) / 2 && y > o.y - o.h - 4 && y - h - 4 < o.y) { y = o.y - o.h - 4; k = -1; }
    }
    placed.push({...b, y, w, h});
  }
  return placed.map(({x, y, text}) => ({x, y, text}));
}

// ---------- clients ----------

// Une place dans la file : à droite du stand, le long de la promenade (x = 1,5 + 1,1 × rang, z = 3,4).
export const QUEUE_X = 1.5, QUEUE_DX = 1.1, QUEUE_Z = 3.4;
export function queueSlot(rank) { return [QUEUE_X + QUEUE_DX * rank, QUEUE_Z]; }

// Clients tirés de la chronologie (arrivée, puis achat ou départ), triés par arrivée.
export function buildClients(events) {
  const byId = new Map();
  for (const e of events) {
    if (e.type === 'arrive') byId.set(e.clientId, {id:e.clientId, arrive:e.t, end:Infinity, outcome:null, reason:null, foreign:!!e.foreign,
      side:e.clientId % 2 ? -1 : 1, lane:5.2 + ((e.clientId * 37) % 25) / 10, exitLane:5.2 + ((e.clientId * 53) % 25) / 10});
    else if ((e.type === 'buy' || e.type === 'leave') && byId.has(e.clientId)) {
      const c = byId.get(e.clientId); if (c.end !== Infinity) continue;
      c.end = e.t; c.outcome = e.type; c.reason = e.reason || null;
      if (e.say !== undefined) c.say = e.say; // réplique imposée par une animation ('' = muet)
    }
  }
  return [...byId.values()].sort((a, b) => a.arrive - b.arrive || a.id - b.id);
}
// clients encore dans la file devant c à la minute m ; départ le plus récent parmi eux (moins de STEP minutes)
function ahead(cs, c, m) {
  let rank = 0, last = -Infinity;
  for (const d of cs) {
    if (d === c) break;
    if (d.arrive <= m && d.end > m) rank++;
    else if (d.end <= m && d.end > m - STEP && d.end > last) last = d.end;
  }
  return {rank, last};
}
// abscisse dans la file : on avance d'une place en STEP minutes après chaque départ
function queueX(cs, c, m) {
  const {rank, last} = ahead(cs, c, m), x = queueSlot(rank)[0];
  if (last === -Infinity) return x;
  return mixN(queueSlot(rank + 1)[0], x, (m - last) / STEP);
}
// point à la distance d le long d'une ligne brisée ; longueur totale
const lenOf = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
function along(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L && L > 0) return [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L];
    d -= L;
  }
  return pts[pts.length - 1];
}

// Position d'un client à la minute m : {x, z, state:'hidden'|'walk'|'queue'|'leave', cup, bubble, step}.
export function clientPos(cs, c, m) {
  // arrivée le long d'une allée derrière le stand, puis demi-tour vers sa place : on ne traverse jamais le stand
  const target = [queueX(cs, c, c.arrive), QUEUE_Z], pin = [[target[0] + c.side * 40, c.lane], [target[0], c.lane], target];
  const t0 = c.arrive - lenOf(pin) / SPEED;
  const res = (p, state, d) => ({x:p[0], z:p[1], state, cup:state === 'leave' && c.outcome === 'buy',
    bubble:state === 'leave' && c.outcome === 'leave' && m - c.end < 6 ? (c.say !== undefined ? c.say : REASONS[c.reason]) || null : null, step:Math.floor(d / 0.6) % 2});
  if (m < t0) return res(pin[0], 'hidden', 0);
  if (m < c.arrive) { const d = (m - t0) * SPEED; return res(along(pin, d), 'walk', d); }
  if (m < c.end) return res([queueX(cs, c, m), QUEUE_Z], 'queue', 0);
  const from = [queueX(cs, c, c.end), QUEUE_Z], pout = [from, [from[0], c.exitLane], [from[0] - c.side * 45, c.exitLane]], d = (m - c.end) * SPEED;
  if (d > lenOf(pout)) return res(pout[2], 'hidden', 0);
  return res(along(pout, d), 'leave', d);
}

// ---------- obstacle (camion de M. Ranvel) ----------

const AV_M = 0.45, AV_RAMP = 2, BENCH_Z = [8.3, 9.2], WALL_Z = 9.9;
/** Profondeur z d'une personne en x qui contourne la boîte interdite box {x0, x1, z0, z1} (null : aucune) :
 *  par le côté ville (side < 0) ou mer (side > 0 ; derrière les bancs, et côté ville si la boîte touche le muret).
 *  Décalage progressif sur AV_RAMP mètres avant et après la boîte : la trajectoire reste continue. */
export function avoidBox(x, z, box, side) {
  if (!box) return z;
  const w = x < box.x0 - AV_M ? 1 - (box.x0 - AV_M - x) / AV_RAMP : x > box.x1 + AV_M ? 1 - (x - box.x1 - AV_M) / AV_RAMP : 1;
  if (w <= 0) return z;
  let sea = box.z1 + AV_M; if (sea > BENCH_Z[0]) sea = Math.max(sea, BENCH_Z[1]);
  if (side > 0 && sea <= WALL_Z) return z + (Math.max(z, sea) - z) * w * (z > box.z0 - AV_M ? 1 : 0);
  return z + (Math.min(z, box.z0 - AV_M) - z) * w * (z < box.z1 + AV_M ? 1 : 0);
}

// ---------- scène ----------

const SUNNY = {slots:[{temp:27, rain:false}, {temp:27, rain:false}, {temp:27, rain:false}]};
export const LAMPS_X = [8, 28], LAMP_Z = 9.5; // réverbères côté mer, dans le champ de la caméra de jeu

export function createScene(canvas) {
  const g = canvas.getContext('2d');
  const bg = document.createElement('canvas'); bg.width = RW; bg.height = RH;
  const bgg = bg.getContext('2d');
  // netteté : canevas (et décor hors écran) à la densité réelle de l'écran, repère interne 960×540
  let scale = 1;
  function resize(cssWidth, dpr) {
    const s = backingSize(cssWidth, dpr);
    if (s.scale === scale && canvas.width === s.width) return;
    scale = s.scale; canvas.width = bg.width = s.width; canvas.height = bg.height = s.height; bgKey = null;
  }
  const cam = T.camera(CAMERA.pos, CAMERA.target, CAMERA.fov);
  const winFaces = [], seaFaces = []; M.forEach((m) => m.faces.forEach((f) => { if (f.c === V.win) winFaces.push(f); if (f.c === '#3a80b8' || f.c === '#3c84bc') seaFaces.push([f, f.c === '#3a80b8' ? 0 : 1]); }));
  const ramp = rampMeshes();
  const lampHeads = [], lampMeshes = [];
  for (const x of LAMPS_X) {
    const z0 = LAMP_Z, z1 = LAMP_Z + 0.16;
    lampMeshes.push(T.box([x - 0.08, 0, z0], [x + 0.08, 7.5, z1], '#f2f2f2'), T.box([x - 1.1, 7.4, z0], [x + 1.1, 7.5, z1], '#f2f2f2'));
    for (const hx of [x - 1.05, x + 1.05]) { const h = T.box([hx - 0.2, 7.1, z0 - 0.05], [hx + 0.2, 7.4, z1 + 0.05], '#ffffff'); lampMeshes.push(h); lampHeads.push({mesh:h, pos:[hx, 7.2, LAMP_Z + 0.08]}); }
  }
  const extern = new Set(), overlays = new Set(), tops = new Set(), said = [], camille_ = {pos:[-1.3, 0, 4.3], h:31 * PX, px:31, draw:(gg) => drawCamille(gg, 'ready')};
  const meshes = new Set(); // maillages des animations (camion de M. Ranvel)
  let weather = SUNNY, level = 0, day = 1, clients = [], people = new Map(), walkers = [], stand = [], standSpr = [], standBox = null, standMode = 'open', folded = null;
  let bgKey = null, shadowOn = false, rainNow = false, twinkle = [], obstacle = null; // obstacle : boîte interdite aux passants (avoidBox)
  const stats = {fps:0, drawMs:0, bgMs:0, slow:false};
  let frames = 0, tStart = 0, tFps = 0, fpsFrames = 0, drawAcc = 0;

  // silhouette d'une personne (rndPerson), avec ombre au sol par beau temps
  // sous la pluie : ciré, bottes pour une partie, quelques parapluies (rainGear, stable par personne)
  const personSprite_ = (o, id) => { const gear = rainGear(id); return {pos:[0, 0, 0], h:o.h * PX, px:o.h, o, draw:(gg) => {
    if (shadowOn) { gg.fillStyle = 'rgba(40,20,10,0.28)'; gg.beginPath(); gg.ellipse(0, -0.3, 5, 1.2, 0, 0, Math.PI * 2); gg.fill(); }
    drawPerson(gg, o, rainNow ? gear : null);
  }}; };

  function setDay(w, standLevel, d) {
    weather = w || SUNNY; level = standLevel | 0; day = d || 1; bgKey = null;
    stand = standMeshes(level); standSpr = standSprites(level); folded = null; standMode = 'open';
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const m of stand) for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
    standBox = {lo, hi};
    const r = rng(day * 7 + 1);
    walkers = [];
    for (let i = 0; i < 12; i++) walkers.push({x0:-45 + r() * 90, dir:r() < 0.5 ? -1 : 1, lane:4.9 + r() * 3.3, v:SPEED * (0.8 + r() * 0.4), spr:personSprite_(rndPerson(r, {}), day * 100 + i)});
    people = new Map();
  }
  // stand plié pour la nuit : table pliée contre la chaise (niveaux 0 et 1), sinon bâche sur le stand
  function foldedMeshes() {
    if (level <= 1) return [T.box([-2.0, 0, 4.75], [-0.6, 0.85, 4.81], '#d6d6d6'), T.box([-0.3, 0, 4.75], [0.1, 0.82, 4.8], '#2e6b9e')];
    const {lo, hi} = standBox, top = Math.min(hi[1], 1.4);
    return [T.box([lo[0] + 0.05, 0, lo[2] + 0.05], [hi[0] - 0.05, top, hi[2] - 0.05], '#3f5f7f'),
      T.box([lo[0] + 0.3, top, lo[2]], [lo[0] + 0.36, top + 0.02, hi[2]], '#d8c890'), T.box([hi[0] - 0.36, top, lo[2]], [hi[0] - 0.3, top + 0.02, hi[2]], '#d8c890')];
  }
  function setStandMode(mode) { standMode = mode === 'folded' ? 'folded' : 'open'; if (standMode === 'folded' && !folded) folded = foldedMeshes(); }
  function setTimeline(events) { clients = buildClients(events || []); people = new Map(); }

  // ombres portées au sol (beau temps) : décor proche et stand ; dx = décalage par mètre de hauteur
  function shadows(dx) {
    const S = [], pro = '#6e3a33', sand = '#b49a72', q = (x0, z0, x1, z1, h, y, c) => ({verts:[[x0, y, z0], [x0 + dx * h, y, z0], [x1 + dx * h, y, z1], [x1, y, z1]], faces:[{i:[0, 1, 2, 3], c}]});
    for (let x = -60; x < 36; x += 1.9) { if (STAIRS.some((xs) => Math.abs(x + 0.8 - xs) < 2.2)) continue; S.push(q(x + 1.6, 10.75, x + 1.6, 12.95, 2, -2.49, sand)); }
    for (let x = -60; x < 36; x += 10) { if (STAIRS.some((xs) => Math.abs(x + 1 - xs) < 3)) continue; S.push(q(x, 8.45, x + 2, 8.98, 0.95, 0.01, pro)); }
    for (let x = -60; x < 40; x += 2) S.push(q(x, 10.0, x, 10.4, 1.05, 0.01, pro));
    for (const x of LAMPS_X) S.push(q(x, LAMP_Z, x, LAMP_Z + 0.16, 7.5, 0.01, pro));
    const {lo, hi} = standBox; S.push(q(lo[0], lo[2], hi[0], hi[2], Math.min(hi[1], 2.2), 0.012, pro));
    return S;
  }

  function renderBackground(L) {
    const t0 = performance.now(), r = rng(day * 31 + 7);
    const sk = bgg.createLinearGradient(0, 0, 0, RH * L.skyH); L.sky.forEach((c, i) => sk.addColorStop(i / (L.sky.length - 1), c));
    bgg.fillStyle = sk; bgg.fillRect(0, 0, RW, RH);
    if (L.stars) for (let i = 0; i < 140; i++) { bgg.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; bgg.fillRect(r() * RW, r() * RH * 0.3, 2, 2); }
    if (L.sun) { const [sx, sy, a] = [L.sun[0] * RW, L.sun[1] * RH, L.sun[2]]; bgg.save();
      bgg.globalAlpha = 0.35 * a; bgg.fillStyle = '#fff0c0'; bgg.beginPath(); bgg.arc(sx, sy, 90, 0, 7); bgg.fill();
      bgg.globalAlpha = 0.6 * a; bgg.beginPath(); bgg.arc(sx, sy, 40, 0, 7); bgg.fill();
      bgg.globalAlpha = a; bgg.fillStyle = '#fff8e0'; bgg.beginPath(); bgg.arc(sx, sy, 18, 0, 7); bgg.fill(); bgg.restore(); }
    for (let i = 0; i < L.clouds; i++) { // nuages : grappes d'ellipses claires
      const cx = r() * RW, cy = 25 + r() * 95, s = 0.6 + r() * 0.8, col = L.kind === 'cloud' ? 'rgba(236,240,244,0.85)' : 'rgba(255,255,255,0.8)';
      bgg.fillStyle = col; for (let k = 0; k < 5; k++) { bgg.beginPath(); bgg.ellipse(cx + (k - 2) * 26 * s, cy - (k % 2) * 10 * s, 34 * s, 16 * s, 0, 0, 7); bgg.fill(); }
    }
    // fenêtres des villas allumées (faces émissives), réverbères allumés
    const rw = rng(day * 13 + 3);
    for (const f of winFaces) { const lit = L.windows && rw() < 0.75; f.c = lit ? (rw() < 0.5 ? '#ffd77a' : '#ffc65a') : V.win; f.e = lit || undefined; f._rgb = undefined; }
    for (const h of lampHeads) for (const f of h.mesh.faces) { f.c = L.lamps ? '#fff3c0' : '#ffffff'; f.e = L.lamps || undefined; f._rgb = undefined; }
    shadowOn = L.shadow !== 0;
    // mer du jour : couleur, vagues, moutons, ressac (sea.js) ; grise sous la pluie
    const sea = seaState(weather, L.kind === 'rain');
    for (const [f, k] of seaFaces) { f.c = sea.colors[k]; f._rgb = undefined; }
    const all = M.concat(lampMeshes, ramp, shadowOn ? shadows(L.shadow) : []);
    const beach = BEACH_S.slice(0, Math.round(L.beach * BEACH_S.length));
    T.render(bgg, all, cam, {ambient:L.ambient, light:L.light, fog:L.fog, fogFar:L.fogFar, sprites:beach.concat(seaSprites(sea, L, rng(day * 17 + 5)))});
    twinkle = [];
    if (sea.glitter && L.phase === 'day') { const rt = rng(day * 5 + 1); for (let i = 0; i < 90; i++) { const q = T.project([-40 + rt() * 160, -2.55, 76 + rt() * rt() * 260], cam); if (q) twinkle.push([q[0], q[1], 1 + 120 / q[2], rt() * 7]); } }
    if (L.glitter) { const sx = L.sun[0] * RW, sy = L.sun[1] * RH + 50; // scintillement de la mer sous le soleil
      for (let i = 0; i < 260; i++) { const t = r(), y = sy + 12 + t * 70, x = sx + (r() - 0.5) * (30 + t * 260); bgg.fillStyle = 'rgba(255,240,200,' + (0.9 - t * 0.6) + ')'; bgg.fillRect(x, y, 4 + r() * 10, 1.5); } }
    stats.bgMs = performance.now() - t0;
  }

  // vagues (crêtes claires), moutons blancs et ressac : sprites posés sur la mer (1 unité = 10 cm), triés avec le décor
  function seaSprites(sea, L, r) {
    const out = [], night = L.phase === 'night' ? 0.35 : L.phase === 'dusk' ? 0.7 : 1, sp = (pos, draw) => ({pos, h:1, px:10, bias:3, draw});
    for (let i = 0; i < sea.waves; i++) {
      const len = 25 + r() * 35 + sea.wind * 6, a = (0.25 + r() * 0.25) * night;
      out.push(sp([-60 + r() * 200, -2.55, 76 + r() * r() * 300], (gg) => {
        gg.strokeStyle = 'rgba(20,40,70,' + (a * 0.6).toFixed(2) + ')'; gg.lineWidth = 2; gg.beginPath(); gg.moveTo(-len / 2, 1.2); gg.quadraticCurveTo(0, -1.5, len / 2, 1.2); gg.stroke();
        gg.strokeStyle = 'rgba(235,245,250,' + a.toFixed(2) + ')'; gg.lineWidth = 1.6; gg.beginPath(); gg.moveTo(-len / 2, 0); gg.quadraticCurveTo(0, -2.5, len / 2, 0); gg.stroke();
      }));
    }
    for (let i = 0; i < sea.whitecaps; i++) { const w = 6 + r() * 8;
      out.push(sp([-50 + r() * 180, -2.55, 76 + r() * r() * 220], (gg) => { gg.globalAlpha = 0.85 * night; ell(gg, 0, -0.6, w, 1.6, '#f6fafc'); ell(gg, w * 0.3, -1.4, w * 0.5, 1, '#ffffff'); gg.globalAlpha = 1; })); }
    const rows = Math.round(sea.surf * 3); // ressac : rouleaux d'écume parallèles au rivage
    for (let k = 0; k < rows; k++) for (let x = -70; x < 140; x += 4) { const ww = 22 + r() * 18, hh = 1.2 + sea.surf * 2.2;
      out.push(sp([x + r() * 2, -2.54, 73.4 + k * (1.6 + sea.surf)], (gg) => { gg.globalAlpha = (0.9 - k * 0.2) * night; rrect(gg, -ww, -hh, 2 * ww, hh, hh / 2, '#f4f8fa'); gg.globalAlpha = 1; })); }
    if (sea.glitter) for (let i = 0; i < 120; i++) { const w = 3 + r() * 6;
      out.push(sp([-40 + r() * 160, -2.55, 76 + r() * r() * 260], (gg) => { gg.fillStyle = 'rgba(255,250,225,0.85)'; gg.fillRect(-w / 2, -0.3, w, 0.6); })); }
    return out;
  }

  // gouttes de pluie : positions fixes qui défilent avec le temps réel
  const drops = []; { const r = rng(99); for (let i = 0; i < 420; i++) drops.push([r() * RW, r() * RH, 0.7 + r() * 0.6]); }
  function rain(now) {
    g.save(); g.strokeStyle = 'rgba(220,228,236,0.55)'; g.lineWidth = 1.2; g.beginPath();
    for (const [x0, y0, v] of drops) { const fall = now * 0.6 * v, y = (y0 + fall) % (RH + 12) - 12, x = ((x0 - fall * 0.25) % RW + RW) % RW; g.moveTo(x, y); g.lineTo(x - 3, y + 12); }
    g.stroke(); g.restore();
  }
  function glows() {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const h of lampHeads) {
      const p = T.project(h.pos, cam); if (!p) continue; const R = 1.6 * cam.f / p[2];
      const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); gr.addColorStop(0, 'rgba(255,230,150,0.75)'); gr.addColorStop(0.25, 'rgba(255,210,110,0.3)'); gr.addColorStop(1, 'rgba(255,200,90,0)');
      g.fillStyle = gr; g.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R);
      const f = T.project([h.pos[0], 0, h.pos[2] - 0.8], cam); if (!f) continue; const rx = 2.2 * cam.f / f[2]; // halo au sol
      g.fillStyle = 'rgba(255,210,120,0.1)'; g.beginPath(); g.ellipse(f[0], f[1], rx, rx * 0.3, 0, 0, 7); g.fill();
    }
    g.restore();
  }

  function draw(minute) {
    const now = performance.now();
    const L = lightAt(day, weather, minute);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    if (L.key !== bgKey) { bgg.setTransform(scale, 0, 0, scale, 0, 0); renderBackground(L); bgKey = L.key; }
    g.drawImage(bg, 0, 0, RW, RH);
    rainNow = L.kind === 'rain';
    if (twinkle.length) { // scintillement de la mer calme
      g.fillStyle = '#fffbe6';
      for (const [x, y, w, ph] of twinkle) { const a = Math.sin(now * 0.004 + ph); if (a > 0.55) { g.globalAlpha = (a - 0.55) * 2.2; g.fillRect(x - w, y, 2 * w, 1.2); } }
      g.globalAlpha = 1;
    }
    const spr = [camille_, SIGN, ...(standMode === 'open' ? standSpr : [])];
    // promeneurs d'ambiance (moitié moins sur un appareil lent)
    const nW = Math.min(walkers.length, stats.slow ? Math.ceil(L.walkers / 2) : L.walkers);
    for (let i = 0; i < nW; i++) {
      const w = walkers[i], d = w.v * minute, x = ((w.x0 + w.dir * d + 45) % 90 + 90) % 90 - 45;
      w.spr.pos = [x, 0, avoidBox(x, w.lane, obstacle, w.lane < 7 ? -1 : 1)]; w.spr.o.walk = Math.floor(d / 0.6) % 2 === 0; spr.push(w.spr);
    }
    // clients de la chronologie
    const bubbles = [];
    for (const c of clients) {
      if (minute < c.arrive - 100 || minute > c.end + 100) continue;
      const p = clientPos(clients, c, minute); if (p.state === 'hidden') continue;
      if (p.state !== 'queue') p.z = avoidBox(p.x, p.z, obstacle, -1); // les clients contournent le camion côté file
      let s = people.get(c.id); if (!s) { s = personSprite_(rndPerson(rng(c.id * 101 + day), {}), c.id * 7 + day); people.set(c.id, s); }
      s.pos = [p.x, 0, p.z]; s.o.walk = p.state !== 'queue' && p.step === 0; s.o.cup = p.cup;
      spr.push(s); if (p.bubble) bubbles.push([p, s.h, p.bubble]);
    }
    for (const s of extern) spr.push(s);
    T.render(g, (standMode === 'open' ? stand : folded).concat([...meshes]), cam, {ambient:L.ambient, light:L.light, fog:L.fog, fogFar:L.fogFar, sprites:spr});
    const tint = tintAt(day, weather, minute);
    if (tint[3] > 0) { g.fillStyle = 'rgba(' + tint.slice(0, 3).map(Math.round).join(',') + ',' + tint[3].toFixed(3) + ')'; g.fillRect(0, 0, RW, RH); }
    if (L.lamps) glows();
    if (L.kind === 'rain') rain(now);
    // calques externes sous les bulles, puis toutes les bulles (clients et animations) placées ensemble, puis calques du dessus
    const project = (pt) => T.project(pt, cam);
    for (const f of overlays) f(g, project);
    const list = [];
    for (const [p, h, text] of bubbles) { const q = project([p.x, h + 0.35, p.z]); if (q) list.push({x:q[0], y:q[1], text}); }
    for (const [pt, text] of said) { const q = project(pt); if (q) list.push({x:q[0], y:q[1], text}); }
    said.length = 0;
    for (const b of placeBubbles(list)) bubbleHD(g, b.x, b.y, b.text, 18);
    for (const f of tops) f(g, project);
    // mesure : images par seconde ; appareil lent si moins de 25 images/s sur les 3 premières secondes
    const dt = performance.now() - now; drawAcc += dt; fpsFrames++; frames++;
    if (!tStart) { tStart = now; tFps = now; }
    if (now - tFps >= 1000) { stats.fps = fpsFrames * 1000 / (now - tFps); stats.drawMs = drawAcc / fpsFrames; fpsFrames = 0; drawAcc = 0; tFps = now; }
    if (tStart > 0 && now - tStart >= 3000) { stats.slow = frames / ((now - tStart) / 1000) < 25; tStart = -1; }
  }

  setDay(SUNNY, 0, 1);
  return {setDay, setTimeline, draw, resize, project:(pt) => T.project(pt, cam), camF:cam.f, camPos:CAMERA.pos, get raining() { return rainNow; }, get sunny() { return shadowOn; },
    meshes:{add:(m) => meshes.add(m), remove:(m) => meshes.delete(m)}, sprites:{add:(s) => extern.add(s), remove:(s) => extern.delete(s)},
    overlays:{add:(f, top) => (top ? tops : overlays).add(f), remove:(f) => { overlays.delete(f); tops.delete(f); }},
    bubbles:{add:(pt, text) => said.push([pt, text])}, setStandMode, setObstacle:(box) => { obstacle = box || null; }, camille:camille_, stats};
}
