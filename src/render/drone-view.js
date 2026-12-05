// Vue drone : trajets de caméra (survol depuis le large, plan rapproché sur Camille), déclenchement
// automatique, et décor vu seulement d'en haut (mâts des drapeaux de l'UE, poste de secours, baigneurs, ballon).
// Pur : temps en secondes réelles ; les maillages se construisent avec le moteur T (CAM.P3) passé en paramètre.
import { CAMERA } from './camera.js';

const lerp = (a, b, k) => a + (b - a) * k;
const lerpV = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const smooth = (u) => u * u * (3 - 2 * u);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sub = (a, b) => a.map((v, i) => v - b[i]);
const len = (a) => Math.hypot(...a);
const GAME = () => ({pos:[...CAMERA.pos], target:[...CAMERA.target], fov:CAMERA.fov});
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- trajets ----------

// Courbe d'Hermite par les points clés : tangente de chaque point dans la direction (suivant − précédent),
// longueur limitée au plus court des deux segments voisins (pas de boucle quand les segments sont très inégaux).
function hermite(points) {
  const n = points.length, tan = points.map((p, i) => {
    if (i === 0 || i === n - 1) { const q = i === 0 ? sub(points[1], p) : sub(p, points[n - 2]); return q; }
    const d = sub(points[i + 1], points[i - 1]), l = Math.min(len(sub(points[i + 1], p)), len(sub(p, points[i - 1])));
    return d.map((v) => v / (len(d) || 1) * l);
  });
  return (seg, s) => {
    const a = points[seg], b = points[seg + 1], ta = tan[seg], tb = tan[seg + 1];
    const s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    return a.map((v, k) => h00 * v + h10 * ta[k] + h01 * b[k] + h11 * tb[k]);
  };
}

/** Trajet lissé par des poses clés {pos, target, fov}, parcouru à vitesse constante (par longueur d'arc),
 *  puis ralenti sur les `brake` dernières secondes jusqu'à la dernière pose. */
function glide(keys, duration, brake) {
  const P = hermite(keys.map((k) => k.pos)), Tg = hermite(keys.map((k) => k.target)), N = 400, table = [];
  let acc = 0, prev = keys[0].pos;
  for (let seg = 0; seg < keys.length - 1; seg++) for (let i = seg ? 1 : 0; i <= N; i++) {
    const p = P(seg, i / N); acc += len(sub(p, prev)); prev = p; table.push({d:acc, seg, s:i / N});
  }
  const D = acc, v = D / (duration - brake / 2);
  const distAt = (t) => t <= duration - brake ? v * t : v * (duration - brake) + v * brake * ((u) => u - u * u / 2)((t - duration + brake) / brake);
  const last = keys[keys.length - 1];
  return {duration, at(t) {
    if (t >= duration) return {pos:[...last.pos], target:[...last.target], fov:last.fov};
    const d = distAt(Math.max(0, t));
    let lo = 0, hi = table.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m].d <= d) lo = m; else hi = m; }
    const A = table[lo], B = table[hi], k = B.d > A.d ? clamp01((d - A.d) / (B.d - A.d)) : 0;
    const seg = B.seg, s = A.seg === B.seg ? lerp(A.s, B.s, k) : lerp(0, B.s, k);
    return {pos:P(seg, s), target:Tg(seg, s), fov:lerp(keys[seg].fov, keys[seg + 1].fov, smooth(s))};
  }};
}

/** Suite de poses clés {t, pos, target, fov}, chaque passage adouci (départ et arrivée sans à-coup). */
function shots(keys) {
  const duration = keys[keys.length - 1].t;
  return {duration, at(t) {
    if (t >= duration) { const e = keys[keys.length - 1]; return {pos:[...e.pos], target:[...e.target], fov:e.fov}; }
    let i = 1; while (i < keys.length - 1 && t > keys[i].t) i++;
    const a = keys[i - 1], b = keys[i], k = smooth(clamp01((t - a.t) / (b.t - a.t)));
    return {pos:lerpV(a.pos, b.pos, k), target:lerpV(a.target, b.target, k), fov:lerp(a.fov, b.fov, k)};
  }};
}

export const SURVOL_S = 12, CAMILLE_S = 8; // plan rapproché : le temps de voir Camille servir un client
export const CAMILLE_AT = [-1.3, 0, 4.3]; // Camille derrière sa table
/** Trajet de la caméra en secondes réelles : 'survol' (du large, vers l'ouest puis vers l'est, puis le stand et la vue de jeu)
 *  'est' (du large vers la cale et le terrain de pétanque, puis le stand) ou 'camille' (plan rapproché sur Camille au travail) ou 'zenith' (vue à 100 m au-dessus du stand). at(duration) rend la caméra de jeu.
 *  opts.focus() : position de Camille à l'instant (tour en skate) ; le plan rapproché le suit, décalé d'autant ;
 *  opts.bubbles : bulles affichées pendant le vol (discussion du tour en skate). */
export function flightPath(kind, day, opts = {}) {
  const g = GAME();
  if (kind === 'camille') {
    // d'après maquettes/digue3d.html (vue 5) ; le drone glisse un peu pendant qu'il filme
    const side = hash(day) < 0.5 ? -1 : 1;
    const close = {pos:[0.6, 2.6, 0.4], target:[-1.4, 1.0, 4.2], fov:55};
    const drift = {pos:[0.6 + 0.9 * side, 2.4, 0.7], target:[-1.3, 1.0, 4.2], fov:52};
    const fixed = shots([{t:0, ...g}, {t:1.4, ...close}, {t:CAMILLE_S - 1.6, ...drift}, {t:CAMILLE_S, ...g}]);
    if (!opts.focus) return {kind, ...fixed};
    // tour en skate : poses du plan rapproché décalées de l'écart de Camille à sa place derrière la table
    const shift = (k, d) => ({...k, pos:k.pos.map((v, i) => v + d[i]), target:k.target.map((v, i) => v + d[i])});
    return {kind, follow:true, bubbles:!!opts.bubbles, duration:CAMILLE_S, at(t) {
      const p = opts.focus() || CAMILLE_AT, d = [p[0] - CAMILLE_AT[0], 0, p[2] - CAMILLE_AT[2]];
      return shots([{t:0, ...g}, {t:1.4, ...shift(close, d)}, {t:CAMILLE_S - 1.6, ...shift(drift, d)}, {t:CAMILLE_S, ...g}]).at(t);
    }};
  }
  if (kind === 'zenith') return zenithPath();
  if (kind === 'est') // survol de l'est : depuis le large, la cale de mise à l'eau et le terrain de pétanque, puis le stand
    return {kind, ...glide([
      {pos:[240, 48, 150], target:[62, 0, 16], fov:60},
      {pos:[112, 26, 64], target:[54, -1, 15], fov:56},
      {pos:[66, 13, 36], target:[50, -1, 14], fov:52},
      {pos:[26, 19, 26], target:[6, 0.5, 8], fov:56},
      g,
    ], SURVOL_S, 2.5)};
  // survol : au large face au stand, regard vers l'ouest (les Vaches Noires), puis la digue, puis vers l'est (mont Canisy,
  // Deauville, Trouville), retour le long de la digue jusqu'au stand
  const dz = (hash(day * 3) - 0.5) * 30, dy = (hash(day * 7) - 0.5) * 10;
  return {kind:'survol', ...glide([
    // cibles à une centaine de mètres dans la direction voulue (les falaises à 900 m, Deauville à 2 km) : panoramique doux
    {pos:[-260, 46, 250 + dz], target:[-356, 44, 224 + dz], fov:60},
    {pos:[-140, 44 + dy, 240 + dz], target:[-215, 41 + dy, 213 + dz], fov:60},
    {pos:[-40, 42, 225], target:[-30, 31.5, 167], fov:60},
    {pos:[60, 40 + dy, 215], target:[129, 39.5 + dy, 203], fov:58},
    {pos:[140, 30, 140], target:[190, 29.8, 134], fov:56},
    {pos:[70, 20, 50], target:[40, 8, 28], fov:56},
    g,
  ], SURVOL_S, 2.5)};
}

// Vue à 100 m (zenith) : montée à l'aplomb du stand, regard qui bascule vers le bas (Camille et son stand au centre, petits)
// et lente rotation, puis regard relevé vers l'horizon (la ville, les Vaches Noires, la mer) en continuant de tourner, et
// descente jusqu'à la caméra de jeu : un tour complet du cap (de 45° à 405°), lent pendant la vue d'aplomb.
export const ZENITH_S = 18, ZENITH_H = 100, ZENITH_AT = [-1, 0, 5]; // durée, altitude, stand (vu d'aplomb)
export const ZEN = {up:5, look:8, tilt:10.5, down:13, pitch:-89.5, horizon:-18, fov:70};
const ZEN_TURN = [[0, 0], [5, 0.1], [8, 0.19], [13, 0.62], [18, 1]]; // part du tour faite à l'instant (s)
const rad = (d) => d * Math.PI / 180, ramp = (t, a, b) => smooth(clamp01((t - a) / (b - a)));
/** Courbe d'Hermite par des valeurs datées [[t, v]] : pente de chaque point d'après ses voisins, nulle aux deux bouts. */
function timed(keys, t) {
  const n = keys.length, slope = (i) => (i === 0 || i === n - 1 ? 0 : (keys[i + 1][1] - keys[i - 1][1]) / (keys[i + 1][0] - keys[i - 1][0]));
  let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
  const [ta, a] = keys[i], [tb, b] = keys[i + 1], h = tb - ta, s = clamp01((t - ta) / h), s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * slope(i) + (-2 * s3 + 3 * s2) * b + (s3 - s2) * h * slope(i + 1);
}
function zenithPath() {
  const g = GAME(), d0 = sub(g.target, g.pos), R = len(d0), yaw0 = Math.atan2(d0[0], d0[2]) * 180 / Math.PI;
  const p0 = Math.atan2(d0[1], Math.hypot(d0[0], d0[2])) * 180 / Math.PI, top = [ZENITH_AT[0], ZENITH_H, ZENITH_AT[2]], D = ZENITH_S;
  return {kind:'zenith', duration:D, at(t) {
    if (t >= D) return GAME();
    t = Math.max(0, t);
    const away = ramp(t, 0, ZEN.up) * (1 - ramp(t, ZEN.down, D)); // 0 : caméra de jeu, 1 : à 100 m
    const xz = smooth(clamp01(away * 1.25)); // aplomb du stand atteint un peu avant le sommet
    const pos = [lerp(g.pos[0], top[0], xz), lerp(g.pos[1], top[1], away), lerp(g.pos[2], top[2], xz)];
    // assiette : vers le bas pendant la montée, relevée vers l'horizon après la pause d'aplomb, de retour à celle du jeu à la descente
    const pitch = t < ZEN.down ? lerp(lerp(p0, ZEN.pitch, ramp(t, 0.5, ZEN.up)), ZEN.horizon, ramp(t, ZEN.look, ZEN.tilt))
      : lerp(ZEN.horizon, p0, ramp(t, ZEN.down, D - 0.5));
    const yaw = yaw0 + 360 * timed(ZEN_TURN, t), fov = lerp(g.fov, ZEN.fov, away);
    const cp = Math.cos(rad(pitch)), dir = [cp * Math.sin(rad(yaw)), Math.sin(rad(pitch)), cp * Math.cos(rad(yaw))];
    return {pos, target:pos.map((v, i) => v + dir[i] * R), fov};
  }};
}

/** Vol qui cadre un événement (modules du registre) : de la caméra de jeu à une vue de target (depuis from, par défaut
 *  à dist mètres côté ville et height mètres de haut), glissement pendant hold secondes, puis retour en back secondes
 *  (plus court pour un événement au large : moins de temps au-dessus de la mer vide). */
export function frameFlight(target, {from, dist = 40, height = 18, fov = 55, hold = 5, back = 2.5, kind = 'cadre'} = {}) {
  const g = GAME(), pos = from || [target[0] - dist * 0.3, target[1] + height, target[2] - dist];
  const shot = {pos, target:[...target], fov}, drift = {pos:[pos[0] + dist * 0.15, pos[1] - height * 0.1, pos[2] + dist * 0.1], target:[...target], fov:fov - 3};
  return {kind, ...shots([{t:0, ...g}, {t:2.5, ...shot}, {t:2.5 + hold, ...drift}, {t:2.5 + hold + back, ...g}])};
}

/** Vol abrégé d'un toucher : de la pose courante à la caméra de jeu en 0,6 s. */
export function landingPath(from) {
  return {kind:'retour', ...shots([{t:0, pos:[...from.pos], target:[...from.target], fov:from.fov}, {t:0.6, ...GAME()}])};
}

// ---------- déclenchement automatique ----------

export const AUTO_EVERY = 120; // minutes de jeu depuis la fin du dernier vol (lastFlight, main.js) ; premier vol à 11 h
export const EVENT_QUIET = 20; // minutes de jeu sans vol automatique avant un vol d'événement prévu
/** Vol automatique dû : au plus une fois par 2 heures de jeu, jamais pendant un plan rapproché, un panneau, la pause,
 *  les explications du jour 1, un mini-jeu, le parcours rapide, la nuit, ni pendant un vol ; ni dans les EVENT_QUIET minutes
 *  qui précèdent un vol d'événement (ctx.nextEvent : minute du prochain, nextFlightAt du registre, ou null). */
export function autoFlightDue(ctx) {
  if (ctx.zooming || ctx.panelOpen || ctx.paused || ctx.tourActive || ctx.miniGame || ctx.parcours || ctx.night || ctx.flying) return false;
  if (ctx.nextEvent !== null && ctx.nextEvent !== undefined && ctx.nextEvent - ctx.minute < EVENT_QUIET) return false;
  return ctx.minute - (ctx.lastFlight ?? 0) >= AUTO_EVERY;
}
export const SERVE_MAX = 2, SERVE_GAP = 60; // plans rapprochés « Camille au service » : au plus 2 par jour, 1 h de jeu après un autre vol
/** Plan rapproché sur Camille au service dû : de 10 h à 30 min de la fermeture, au moins deux ventes dans les 12 minutes de jeu
 *  à venir (ctx.timeline, événements buy), au plus SERVE_MAX par jour (ctx.served), SERVE_GAP minutes après le dernier vol ;
 *  mêmes empêchements que le vol automatique (ctx.blocked : plan rapproché, panneau, pause, mini-jeu, parcours…, ctx.riding). */
export function serveFlightDue(ctx) {
  if (ctx.blocked || ctx.flying || ctx.night || ctx.riding || (ctx.served ?? 0) >= SERVE_MAX) return false;
  const m = ctx.minute, close = ctx.close ?? 720;
  if (m < 60 || m > close - 30 || m - (ctx.lastFlight ?? 0) < SERVE_GAP) return false;
  let n = 0;
  for (const e of ctx.timeline || []) if (e.type === 'buy' && e.t > m && e.t <= m + 12 && ++n >= 2) return true;
  return false;
}
/** Vol automatique en cours à effacer : un vol d'événement veut partir maintenant (eventNow), le vol en cours n'en est pas un. */
export const yieldToEvent = ({ flying, eventFlight, eventNow }) => !!flying && !eventFlight && !!eventNow;
/** n-ième vol de la journée (à partir de 0, vols d'événement et plans rapprochés compris) : survol depuis le large, survol de
 *  l'est, plan rapproché sur Camille, puis vue à 100 m (un vol automatique sur quatre). */
export const flightKind = (n) => ['survol', 'est', 'camille', 'zenith'][n % 4];

// ---------- drapeaux de l'UE ----------

const H3 = (a, b, c, wa = 1, wb = 1, wc = 1) => (u, v) => { const k = v * (wa + wb + wc); return k < wa ? a : k < wa + wb ? b : c; };
const V3 = (a, b, c) => (u) => u < 1 / 3 ? a : u < 2 / 3 ? b : c;
const nordic = (bg, cr) => (u, v) => (u > 0.3 && u < 0.43) || (v > 0.4 && v < 0.6) ? cr : bg;
const EU_BLUE = '#003399', EU_GOLD = '#ffcc00';
/** Couleur du drapeau en (u, v) ∈ [0, 1]² : u du mât vers l'extrémité, v du haut vers le bas. */
export const FLAGS = {
  EU:(u, v) => { const x = (u - 0.5) * 1.5, y = v - 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x) / (Math.PI / 6);
    return Math.abs(r - 0.33) < 0.07 && Math.abs(a - Math.round(a)) < 0.3 ? EU_GOLD : EU_BLUE; },
  FR:V3('#0055a4', '#ffffff', '#ef4135'), IT:V3('#009246', '#ffffff', '#ce2b37'), BE:V3('#1a1a1a', '#fdda24', '#ef3340'),
  IE:V3('#169b62', '#ffffff', '#ff883e'), RO:V3('#002b7f', '#fcd116', '#ce1126'),
  DE:H3('#1a1a1a', '#dd0000', '#ffce00'), NL:H3('#ae1c28', '#ffffff', '#21468b'), LU:H3('#ed2939', '#ffffff', '#00a1de'),
  AT:H3('#c8102e', '#ffffff', '#c8102e'), HU:H3('#ce2939', '#ffffff', '#477050'), BG:H3('#ffffff', '#00966e', '#d62612'),
  LT:H3('#fdb913', '#006a44', '#c1272d'), EE:H3('#0072ce', '#1a1a1a', '#ffffff'), LV:H3('#9e3039', '#ffffff', '#9e3039', 2, 1, 2),
  PL:(u, v) => v < 0.5 ? '#ffffff' : '#dc143c', SK:H3('#ffffff', '#0b4ea2', '#ee1c25'), SI:H3('#ffffff', '#005da4', '#ed1c24'),
  HR:H3('#ff0000', '#ffffff', '#171796'), ES:H3('#aa151b', '#f1bf00', '#aa151b', 1, 2, 1),
  CY:(u, v) => Math.hypot((u - 0.5) * 1.5, v - 0.45) < 0.2 ? '#d57800' : '#ffffff',
  MT:(u) => u < 0.5 ? '#ffffff' : '#cf142b', PT:(u) => u < 0.4 ? '#046a38' : '#da291c',
  GR:(u, v) => u < 0.42 && v < 0.56 ? ((u > 0.15 && u < 0.27) || (v > 0.22 && v < 0.34) ? '#ffffff' : '#0d5eaf') : (Math.floor(v * 9) % 2 ? '#ffffff' : '#0d5eaf'),
  DK:nordic('#c8102e', '#ffffff'), SE:nordic('#006aa7', '#fecc02'), FI:nordic('#ffffff', '#002f6c'),
  CZ:(u, v) => u < 0.5 * (1 - Math.abs(v - 0.5) * 2) ? '#11457e' : v < 0.5 ? '#ffffff' : '#d7141a',
};
// 27 pays, France au centre ; le mât central porte aussi le drapeau européen, au-dessus
const COUNTRIES = ['PT', 'ES', 'IE', 'MT', 'CY', 'GR', 'BG', 'RO', 'HR', 'SI', 'IT', 'BE', 'LU', 'FR', 'NL', 'DE', 'AT', 'HU', 'SK', 'CZ', 'PL', 'LT', 'LV', 'EE', 'FI', 'SE', 'DK'];
const MAST_X0 = -110, MAST_DX = 2.4, MAST_Z = 9.7, MAST_H = 7, MAST_H_MID = 9.2;
/** Mâts le long de la digue côté plage, à l'ouest du stand (derrière la caméra de jeu) : {x, z, h, flags}. */
export function flagMasts() {
  return COUNTRIES.map((c, i) => ({x:MAST_X0 + i * MAST_DX, z:MAST_Z, h:i === 13 ? MAST_H_MID : MAST_H, flags:i === 13 ? ['EU', 'FR'] : [c]}));
}
let mastCache = null;
/** Mâts blancs (maillages fixes, construits une fois). */
export function mastMeshes(T) {
  return mastCache ||= flagMasts().flatMap((m) => [T.box([m.x - 0.07, 0, m.z - 0.07], [m.x + 0.07, m.h, m.z + 0.07], '#f2f2f2'),
    T.box([m.x - 0.09, m.h, m.z - 0.09], [m.x + 0.09, m.h + 0.12, m.z + 0.09], '#d8c890')]);
}

const WIND_DIR = [0.96, 0, -0.29], WIND_N = [0.29, 0, 0.96]; // vent d'ouest-sud-ouest : drapeaux vers l'est
/** Drapeau en grille de cellules colorées (col(u, v)) accroché au mât en (x, top, z), qui flotte selon la force du vent
 *  (1 : pendant, 4 : tendu) et ondule avec le temps t (s). */
export function flagMesh(T, col, x, top, z, wind, t, o = {}) {
  const L = o.len || 2, H = o.hgt || 1.33, cols = o.cols || 8, rows = o.rows || 5, ph = o.ph || 0;
  const w = Math.max(1, Math.min(4, wind || 2)), lift = [0.5, 0.7, 0.85, 0.95][Math.round(w) - 1];
  const amp = 0.05 + 0.04 * w, freq = 1.2 + 0.5 * w, verts = [], faces = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols, v = j / rows, a = u * L, wave = amp * u * Math.sin(2 * Math.PI * (u * 1.3 - freq * t) + ph);
    const out = a * lift, drop = a * Math.sqrt(1 - lift * lift);
    verts.push([x + WIND_DIR[0] * out + WIND_N[0] * wave, top - v * H - drop, z + WIND_DIR[2] * out + WIND_N[2] * wave]);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * (cols + 1) + i;
    faces.push({i:[k, k + 1, k + cols + 2, k + cols + 1], c:col((i + 0.5) / cols, (j + 0.5) / rows)});
  }
  return {verts, faces};
}
/** Drapeaux des 27 mâts à l'instant t (s), selon la force du vent du jour ; chaque maillage porte son code (flag). */
export function flagMeshes(T, wind, t) {
  const out = [];
  for (const [i, m] of flagMasts().entries()) m.flags.forEach((code, k) => {
    const big = code === 'EU', mesh = flagMesh(T, FLAGS[code], m.x + 0.07, m.h - 0.05 - k * 1.6, m.z, wind, t, {ph:i * 0.7 + k, cols:big ? 16 : 8, rows:big ? 10 : 5});
    mesh.flag = code; out.push(mesh);
  });
  return out;
}

// ---------- plage vue d'en haut ----------

const FLAG_OF = {'calme':'vert', 'peu agitée':'jaune', 'agitée':'rouge'};
export const FLAG_COLOR = {vert:'#2e9d5a', jaune:'#f2c81a', rouge:'#d8312f'};
/** Drapeau du poste de secours selon l'état de la mer (seaState). */
export const lifeguardFlag = (sea) => FLAG_OF[sea.state] || 'jaune';
export const POST = {x:-24, z:44};
/** Poste de secours sur pilotis et son mât (maillages fixes) ; le drapeau se construit à chaque image (flagMesh). */
export function postMeshes(T) {
  const {x, z} = POST, y = -2.5, out = [];
  for (const [dx, dz] of [[0, 0], [2.2, 0], [0, 1.8], [2.2, 1.8]]) out.push(T.box([x + dx, y, z + dz], [x + dx + 0.15, y + 1.3, z + dz + 0.15], '#8a6a4a'));
  out.push(T.box([x - 0.2, y + 1.3, z - 0.2], [x + 2.55, y + 1.42, z + 2.15], '#b08a62'));
  out.push(T.box([x, y + 1.42, z], [x + 2.35, y + 3.3, z + 1.95], '#f4f2ec'));
  out.push(T.box([x + 0.9, y + 2.5, z + 1.95], [x + 1.45, y + 2.65, z + 1.98], '#d8312f'), T.box([x + 1.1, y + 2.3, z + 1.95], [x + 1.25, y + 2.85, z + 1.98], '#d8312f'));
  out.push(T.prism([[x - 0.25, y + 3.3], [x + 1.175, y + 4], [x + 2.6, y + 3.3]], z - 0.25, z + 2.2, '#d8312f'));
  out.push(T.box([x + 3, y, z + 1], [x + 3.08, y + 6.5, z + 1.08], '#f2f2f2'));
  return out;
}
export const postFlagTop = () => [POST.x + 3.08, -2.5 + 6.4, POST.z + 1.04];

/** Animations de plage simples à l'instant t (s) : baigneurs (moins par mer peu agitée, aucun sous le drapeau rouge),
 *  deux joueurs et leur ballon. beach : remplissage de la plage (0 à 1, lumière du moment). */
export function beachLife(sea, beach, t) {
  const out = [], flag = lifeguardFlag(sea), n = beach <= 0 || flag === 'rouge' ? 0 : Math.round((flag === 'vert' ? 10 : 5) * Math.min(1, beach));
  for (let i = 0; i < n; i++) {
    const x = -60 + hash(i + 1) * 70, z = 75 + hash(i + 31) * 16, ph = hash(i + 61) * 7;
    out.push({kind:'swimmer', id:i, pos:[x + Math.sin(t * 0.3 + ph) * 0.8, -2.55 + Math.sin(t * 2 + ph) * 0.06, z], stroke:Math.floor(t * 1.5 + ph) % 2});
  }
  if (beach > 0) {
    const a = [-36, -2.5, 30], b = [-29, -2.5, 33], u = (t / 1.6) % 2, k = u < 1 ? u : 2 - u;
    out.push({kind:'player', id:1, pos:a}, {kind:'player', id:2, pos:b});
    out.push({kind:'ball', pos:[lerp(a[0], b[0], k), -2.5 + 1.5 + 3 * Math.sin(Math.PI * (u % 1)), lerp(a[2], b[2], k)]});
  }
  return out;
}
