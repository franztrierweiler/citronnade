// Aéronavale (V3, catalogue n° 220, 221, 222, 247 ; CDC § 9 : J27, J37-J38, jours placés par events.js) :
// - n° 222 : la veille du porte-avions, le marchand de journaux passe sur la digue et crie la nouvelle ; un passant achète le journal ;
// - n° 221 : le Charles de Gaulle reste au large pendant quatre jours ; le premier jour, un Rafale est catapulté, file vers Le Havre,
//   revient de la mer et passe à basse altitude au-dessus de la plage dans un grand bruit ; deux garçons en parlent ;
// - n° 247 : pendant les quatre jours, des Rafale reviennent apponter en ligne ; un curieux suit avec ses jumelles (vue en médaillon) ;
// - n° 220 : un matin, la plage est fermée ; un NH90 se met en stationnaire, des commandos descendent à la corde, s'exercent, remontent ;
// - n° 287 : pendant les quatre jours du Charles de Gaulle, des patrouilles de 2 à 4 Rafale passent bas au-dessus de la plage plusieurs fois
//   par jour, dans un grand bruit (« Regarde, encore des Rafale ! ») ; des passants aux jumelles, au parapet, regardent le porte-avions.
// Maillages : navy-art.js (d'après cdc/maquettes/aeronavale.js et nh90.js). Le porte-avions, à 3,5 km, est au-delà du brouillard du
// moteur : il est dessiné de loin avec des couleurs « cuites » (bake). Un vol du drone cadre le NH90, le passage du Rafale et un appontage.
// Plan pur et testé sous Node ; générateur propre (registre) : ventes et autres animations inchangées. Aucun effet sur la vente
// (la demande de ces jours est déjà dans events.js).
import { BUB, readTime } from '../lecture.js';
import { registerAnimations } from './registry.js';
import { eventsOn, summerEvents } from '../sim/events.js';
import { frameFlight } from './drone-view.js';
import { CAMERA } from './camera.js';
import { lightAt } from './scene.js';
import { rafaleMesh, rafaleFar, cdgFar, cdgMid, cdgMesh, nh90Body, nh90Rotor, bake, marineLogo, LOGO_AT, DECK_Y, NH_HUB, NH_DOOR, NH_RADIUS } from './navy-art.js';

export const NAVY_N = {nh90:220, carrier:221, rafale:221, vendor:222, deck:247, patrol:287};
export const NAVY_TX = {
  vendor:['Demandez le journal ! L\'aéronavale s\'entraîne en Normandie !', 'Beau spectacle en vue depuis la plage de Villers !'],
  buyer:'Un journal, s\'il vous plaît !',
  kidA:'Regardez, c\'est un Rafale, ça fait du bruit !',
  kidB:'Le porte-avions et le Rafale viennent de Toulon, c\'est là où j\'habite.',
  commandos:'Waouh, des commandos !',
  police:'Plage fermée : exercice militaire !',
  rope:'Ils descendent à la corde, quel courage !',
  watch:['Il vient d\'apponter, la crosse a accroché !', 'Et un autre qui arrive, train sorti !'],
  patrol:'Regarde, encore des Rafale !',
  glasses:'On voit le Charles de Gaulle avec des jumelles !',
};
export const navyTexts = () => [...NAVY_TX.vendor, NAVY_TX.buyer, NAVY_TX.kidA, NAVY_TX.kidB, NAVY_TX.commandos, NAVY_TX.police, NAVY_TX.rope, ...NAVY_TX.watch, NAVY_TX.patrol, NAVY_TX.glasses];

// ---------- repères ----------
export const SHIP = [1900, 5.45, 2930];      // porte-avions à 3,5 km, cap à l'ouest (proue vers -x), dans le champ de la caméra de jeu
export const toWorld = (l) => [SHIP[0] - l[0], SHIP[1] + l[1], SHIP[2] - l[2]];
const ANGLE = Math.atan2(14, 190);           // piste oblique : 4,2° vers bâbord
const GLIDE = Math.tan(4 * Math.PI / 180);   // pente d'approche de 4°
export const TOUCH = toWorld([-100, DECK_Y + 2, -10.8]); // point de toucher (centre de l'avion, train sorti)
const LAND_DIR = [-Math.cos(ANGLE), 0, Math.sin(ANGLE)]; // sens de l'appontage dans le monde (vers la proue, piste oblique)
export const HOVER = [30, 8, 45];            // NH90 en stationnaire au-dessus de la plage (sable à -2,5)
const SAND = -2.5, WALL_Z = 9.3, LANE_Z = 6.4, WALK_V = 0.9; // pas des spectateurs (m par minute de jeu, un peu pressés)
export const DAY_END = 900;                   // le porte-avions reste jusqu'à la fin de la journée
export const RAF = {launch:1.2, off:2, pass:47, end:64}; // Rafale : catapulte, décollage, passage au plus près, fin
export const NH = {arrive:10, rope:11, down:12, gap:1.6, slide:1.4, up:34, climb:1.8, leave:46, gone:58, dur:70};
export const VENDOR_DUR = 65;
// patrouilles : approche du large, passage bas au plus près (pass), dégagement ; retard et décalage des ailiers ;
// fenêtres de départ de la journée (minutes ; premier jour, puis les trois autres)
export const PAT = {pass:19, end:36, lag:0.14, side:16};
export const PATROL_WINDOWS = [[[130, 190], [270, 330], [430, 500], [560, 620]], [[40, 100], [170, 230], [300, 360], [430, 490], [560, 620]]];
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const lerpV = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const ease = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

// ---------- plan ----------
const pick = (r, a) => a[Math.floor(r() * a.length)];
const SHIRTS = ['#3a7bd5', '#e23b2e', '#2e9d5a', '#f2c230', '#8e44ad', '#ffffff', '#e87ab0', '#1f2a44', '#f08a24'];
const crowdOf = (r, xs, kids = []) => xs.map((x, i) => ({x, z:WALL_Z + r() * 0.3, side:x < 5 ? -1 : 1, delay:i * 1.1, kid:kids.includes(i), shirt:pick(r, SHIRTS)}));

/** Items du jour (pur) : NH90, porte-avions, Rafale, appontages, marchand de journaux la veille. */
export function planNavy(day, state, r) {
  const out = [], evs = eventsOn(state.seed, day), w = state.weather?.[day - 1];
  if (evs.some((e) => e.id === 'nh90')) {
    out.push({n:NAVY_N.nh90, kind:'nh90', t:30 + Math.floor(r() * 50), dur:NH.dur, w,
      crowd:crowdOf(r, [3.4, 5.0, 6.3, 10.6, 12.3, 14.1, 16.6, 19.2], [2])});
  }
  const pa = evs.find((e) => e.id === 'porteavions');
  if (pa) {
    const first = day === pa.day;
    out.push({n:NAVY_N.carrier, kind:'carrier', t:0, dur:DAY_END, w, first});
    let lo = 40;
    if (first) {
      const t = 50 + Math.floor(r() * 16); // vers 10 h (maquette) ; passage vu par le drone avant son premier vol automatique (11 h)
      out.push({n:NAVY_N.rafale, kind:'rafale', t, dur:RAF.end, w, crowd:crowdOf(r, [-4.6, -2.9, 5.0, 6.4, 10.3, 12.1, 14.6, 17.4], [2, 3])});
      lo = t + RAF.end + 10;
    }
    const count = first ? 3 : 4, film = first ? 1 : 0;
    let t = lo + Math.floor(r() * 40);
    for (let k = 0; k < count && t <= 600; k++) {
      const jets = 2 + (r() < 0.4 ? 1 : 0);
      out.push({n:NAVY_N.deck, kind:'deck', t, dur:deckDur(jets), w, jets, film:k === film, said:k % 2});
      t += deckDur(jets) + 50 + Math.floor(r() * 70);
    }
    // patrouilles de Rafale (n° 287), tirées après les appontages (plan des appontages inchangé) : une par fenêtre de la journée,
    // hors du passage du Rafale catapulté le premier jour ; la première filmée par le drone les jours sans catapultage
    const raf = out.find((x) => x.kind === 'rafale'), wins = PATROL_WINDOWS[first ? 0 : 1];
    let filmed = !!raf;
    for (const [a, b] of wins) {
      const tp = a + Math.floor(r() * (b - a)), jets = 2 + Math.floor(r() * 3), dir = r() < 0.5 ? -1 : 1;
      if (raf && tp < raf.t + raf.dur + 5 && tp + PAT.end > raf.t - 5) continue;
      out.push({n:NAVY_N.patrol, kind:'patrol', t:tp, dur:PAT.end, w, jets, dir, film:!filmed});
      filmed = true;
    }
  }
  const eve = summerEvents(state.seed).find((e) => e.id === 'porteavions' && e.day === day + 1);
  if (eve) out.push({n:NAVY_N.vendor, kind:'vendor', t:300 + Math.floor(r() * 150), dur:VENDOR_DUR});
  return out;
}

// ---------- spectateurs : arrivent à la digue, regardent la mer, repartent ----------
/** Position d'un spectateur à la minute m d'un item de durée dur : {x, z, walk, back}. */
export function spectatorPose(s, m, dur) {
  const from = [s.x + s.side * 2.4, LANE_Z], to = [s.x, s.z], walk = Math.hypot(to[0] - from[0], to[1] - from[1]) / WALK_V;
  const tin = m - s.delay, tout = m - (dur - walk - 1 - s.delay * 0.3);
  if (tin < 0) return null;
  if (tin < walk) { const k = tin / walk; return {x:lerp(from[0], to[0], k), z:lerp(from[1], to[1], k), walk:true, back:true}; }
  if (tout > 0) { if (tout >= walk) return null; const k = tout / walk; return {x:lerp(to[0], from[0] - s.side * 1.5, k), z:lerp(to[1], from[1], k), walk:true, back:false}; }
  return {x:to[0], z:to[1], walk:false, back:true};
}

// ---------- Rafale : catapulté, vers Le Havre, retour de la mer, passage bas, dégagement ----------
// points clés (minute, position monde), interpolés en Catmull-Rom ; de 12 à 22 : hors de vue (virage au-dessus du Havre)
const BOW = toWorld([133, DECK_Y + 2, 4]);
const RAF_KEYS = [[2, BOW], [4, [1450, 160, 3120]], [8, [1100, 700, 5000]], [12, [2600, 1500, 9000]], [22, [7000, 900, 9500]],
  [28, [4600, 380, 4700]], [34, [2600, 180, 2500]], [40, [1300, 70, 700]], [44, [520, 36, 230]], [47, [60, 32, 185]], [49, [-260, 38, 190]],
  [52, [-700, 100, 230]], [56, [-1500, 380, 380]], [60, [-2500, 900, 700]], [64, [-3500, 1400, 1100]]];
// passage bas le long du bord de l'eau, d'est en ouest, à 30 m : il traverse le ciel de la vue de jeu (au-dessus de la plage même,
// il passerait au-dessus du cadre de la caméra de jeu)
function catmull(keys, m) {
  let i = 0; while (i < keys.length - 2 && m > keys[i + 1][0]) i++;
  const p0 = keys[Math.max(0, i - 1)][1], p1 = keys[i][1], p2 = keys[i + 1][1], p3 = keys[Math.min(keys.length - 1, i + 2)][1];
  const u = Math.max(0, Math.min(1, (m - keys[i][0]) / (keys[i + 1][0] - keys[i][0]))), u2 = u * u, u3 = u2 * u;
  return p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3));
}
/** Avion orienté sur sa trajectoire : cap, tangage, roulis d'après la courbure. */
function flying(path, m) {
  const a = path(m - 0.15), p = path(m), b = path(m + 0.15), c = path(m + 0.45);
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], h = Math.hypot(d[0], d[2]) || 1;
  const d2 = [c[0] - p[0], c[2] - p[2]], turn = (d[0] * d2[1] - d[2] * d2[0]) / (h * (Math.hypot(...d2) || 1));
  return {pos:p, dir:norm([d[0], 0, d[2]]), pitch:Math.atan2(d[1], h), roll:Math.max(-1.1, Math.min(1.1, -turn * 6))};
}
/** Rafale à la minute m : {pos, dir, pitch, roll, ab, gear, phase} ; phase 'deck' (catapulte), 'air' ou 'off' (hors de vue). */
export function rafalePose(m) {
  if (m < RAF.off) { // sur la catapulte avant, vapeur, puis accélération le long du pont
    const k = m < RAF.launch ? 0 : ((m - RAF.launch) / (RAF.off - RAF.launch)) ** 2;
    return {pos:toWorld([lerp(35, 133, k), DECK_Y + 2, 4]), dir:[-1, 0, 0], pitch:0, roll:0, ab:m >= RAF.launch - 0.3, gear:true, phase:'deck', steam:m < RAF.launch + 0.4};
  }
  if (m >= 12 && m < 22) return {phase:'off'};
  const f = flying((t) => catmull(RAF_KEYS, Math.max(RAF.off, Math.min(RAF.end, t))), m);
  return {...f, ab:m < 6 || (m >= 44 && m < 54), gear:false, phase:'air'};
}

// ---------- patrouilles (n° 287) : fin de la trajectoire du Rafale catapulté (approche du large, passage bas, dégagement),
// venue de l'est (dir −1) ou en miroir de l'ouest (dir +1), autour du point de passage au plus près ----------
const PAT_X = 60; // point du passage au plus près, dans le champ de la caméra de jeu : axe du miroir des passages venus de l'ouest
const PAT_KEYS = RAF_KEYS.filter(([m]) => m >= 28).map(([m, p]) => [m - 28, p]);
/** Avions de la patrouille à la minute m : [{k, pos, dir, pitch, roll, ab}] ; en échelon, le chef devant, ailiers décalés vers la mer. */
export function patrolPose(it, m) {
  const out = [], mx = it.dir > 0 ? -1 : 1;
  for (let k = 0; k < it.jets; k++) {
    const t = m - k * PAT.lag; if (t < 0 || t > PAT.end) continue;
    const path = (u) => { const q = catmull(PAT_KEYS, Math.max(0, Math.min(PAT.end, u))); const low = 8 * Math.exp(-(((u - PAT.pass) / 3) ** 2)); // encore plus bas au plus près de la plage
      return [mx > 0 ? q[0] : 2 * PAT_X - q[0], q[1] + k * 3 - low, q[2] + k * PAT.side]; };
    out.push({k, ...flying(path, t), ab:t >= PAT.pass - 3 && t < PAT.pass + 6, gear:false});
  }
  return out;
}

// ---------- appontages ----------
export const TD0 = 8, TD_GAP = 2.6, ROLL = 4 / 3, PARK = 2.4; // ROLL : arrêt en 80 m depuis 120 m par minute de jeu
export const deckDur = (jets) => TD0 + TD_GAP * (jets - 1) + PARK + 1.5;
/** Avions de l'appontage à la minute m : [{k, pos, dir, pitch, gear, landed}] (absents avant l'approche et après le parcage). */
export function deckPose(it, m) {
  const out = [];
  for (let k = 0; k < it.jets; k++) {
    const td = TD0 + TD_GAP * k, dt = m - td;
    if (dt < -TD0 || dt > PARK) continue;
    if (dt < 0) { // approche : en ligne sur la pente de 4°, de 2,8 km derrière la poupe
      const u = -dt / TD0, d = 960 * u + 1840 * u * u; // 2,8 km en 8 minutes, en ralentissant jusqu'à 120 m par minute au toucher
      out.push({k, pos:[TOUCH[0] - LAND_DIR[0] * d, TOUCH[1] + d * GLIDE, TOUCH[2] - LAND_DIR[2] * d], dir:LAND_DIR, pitch:0.12, gear:true, landed:false});
    } else { // toucher, la crosse accroche un brin : arrêt en 80 m, puis roulage lent vers l'avant
      const s = dt < ROLL ? 80 * (1 - (1 - dt / ROLL) ** 2) : 80 + (dt - ROLL) * 12;
      out.push({k, pos:[TOUCH[0] + LAND_DIR[0] * s, TOUCH[1], TOUCH[2] + LAND_DIR[2] * s], dir:LAND_DIR, pitch:0, gear:true, landed:true});
    }
  }
  return out;
}

// ---------- NH90 et commandos ----------
const NH_FROM = [130, 70, 720], NH_GONE = [450, 160, 1300]; // repart vers le large : il rapetisse dans le champ de la caméra de jeu
const COMMANDOS = 6;
const SPOTS = [[-7, -3], [-4, 4], [0, -5], [4, 3], [7, -2], [9, 5]], SPOTS2 = [[-9, 2], [-5, -4], [-1, 5], [3, -4], [6, 4], [10, -3]];
const yawOf = (dir) => Math.atan2(-dir[2], dir[0]);
const turnDir = (a, b, k) => { const ya = yawOf(a), yb = yawOf(b); let d = yb - ya; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const y = ya + d * ease(k); return [Math.cos(y), 0, -Math.sin(y)]; };
/** Point local du NH90 (porte, moyeu) dans le monde pour la pose h. */
export function heliPoint(h, l) {
  const ry = yawOf(h.dir), cz = Math.cos(h.pitch), sz = Math.sin(h.pitch), cy = Math.cos(ry), sy = Math.sin(ry);
  const x2 = l[0] * cz - l[1] * sz, y2 = l[0] * sz + l[1] * cz, z1 = l[2];
  return [x2 * cy + z1 * sy + h.pos[0], y2 + h.pos[1], -x2 * sy + z1 * cy + h.pos[2]];
}
/** Pose de l'exercice à la minute m : {heli:{pos, dir, pitch, roll}|null, rope:{top, bottom}|null, men:[{pos, mode}], sand:k}. */
export function nhPose(m) {
  const EAST = norm([1, 0, 0.15]), IN = norm([-0.13, 0, -1]), OUT = norm([0.33, 0, 1]);
  let heli = null;
  if (m < NH.arrive) { const k = ease(m / NH.arrive); heli = {pos:lerpV(NH_FROM, HOVER, k), dir:turnDir(IN, EAST, (m - 6) / 4), pitch:m < 7 ? -0.12 : 0.08 * Math.sin((m - 7) / 3 * Math.PI), roll:0}; }
  else if (m < NH.leave) heli = {pos:[HOVER[0] + Math.sin(m * 0.7) * 0.4, HOVER[1] + Math.sin(m * 1.1) * 0.25, HOVER[2] + Math.cos(m * 0.5) * 0.3], dir:EAST, pitch:0.02 * Math.sin(m), roll:0.03 * Math.sin(m * 0.8)};
  else if (m < NH.gone) { const k = (m - NH.leave) / (NH.gone - NH.leave), u = k * k; heli = {pos:lerpV(HOVER, NH_GONE, u), dir:turnDir(EAST, OUT, k * 3), pitch:-0.18 * Math.min(1, k * 3), roll:k < 0.33 ? -0.25 * Math.sin(k * 3 * Math.PI) : 0}; }
  const door = heli && heliPoint(heli, NH_DOOR);
  const ropeOn = m >= NH.rope && m < NH.leave;
  const len = ropeOn ? Math.min(1, (m - NH.rope) / 0.8, (NH.leave - m) / 0.8) : 0;
  const rope = ropeOn ? {top:door, bottom:[door[0], door[1] + (SAND - door[1]) * len, door[2]]} : null;
  const men = [];
  for (let i = 0; i < COMMANDOS; i++) {
    const d0 = NH.down + i * NH.gap, d1 = d0 + NH.slide, u0 = NH.up + i * NH.climb, u1 = u0 + NH.climb * 0.9;
    if (m < d0 || m >= u1 || !door) continue;
    const foot = [door[0], SAND, door[2]], s1 = [HOVER[0] + SPOTS[i][0], SAND, HOVER[2] + SPOTS[i][1]], s2 = [HOVER[0] + SPOTS2[i][0], SAND, HOVER[2] + SPOTS2[i][1]];
    if (m < d1) men.push({i, pos:[door[0], lerp(door[1] - 1.7, SAND, (m - d0) / NH.slide), door[2]], mode:'rope'});
    else if (m < d1 + 3) men.push({i, pos:lerpV(foot, s1, (m - d1) / 3), mode:'run'});
    else if (m < 26 + i * 0.4) men.push({i, pos:s1, mode:'crouch'});
    else if (m < 29 + i * 0.4) men.push({i, pos:lerpV(s1, s2, (m - 26 - i * 0.4) / 3), mode:'run'});
    else if (m < 31.5) men.push({i, pos:s2, mode:'crouch'});
    else if (m < Math.min(u0, 31.5 + 2.5)) men.push({i, pos:lerpV(s2, [foot[0] - 1 - i * 0.7, SAND, foot[2] + (i % 2 ? 1 : -1)], (m - 31.5) / 2.5), mode:'run'});
    else if (m < u0) men.push({i, pos:[foot[0] - 1 - i * 0.7, SAND, foot[2] + (i % 2 ? 1 : -1)], mode:'wait'});
    else men.push({i, pos:[door[0], lerp(SAND, door[1] - 1.7, (m - u0) / (NH.climb * 0.9)), door[2]], mode:'rope'});
  }
  const low = heli ? Math.max(0, 1 - (heli.pos[1] - HOVER[1]) / 25) * Math.max(0, 1 - Math.hypot(heli.pos[0] - HOVER[0], heli.pos[2] - HOVER[2]) / 60) : 0;
  return {heli, rope, men, sand:low};
}

// ---------- marchand de journaux (veille) ----------
const V_STOPS = [[26, 0], [14, 8], [5, 9], [-14, 0]]; // [x, minutes d'arrêt] ; il crie pendant ses arrêts
const V_Z = 6.9, V_SPEED = 0.85, BUYER = [6.6, WALL_Z];
/** Pose du marchand et de l'acheteur : {vendor:{x, z, walk, say}, buyer:{x, z, walk, back, paper, say}}. */
export function vendorPose(m) {
  let t = 0, x = V_STOPS[0][0], walk = true, say = null, stop = -1;
  for (let i = 1; i < V_STOPS.length; i++) {
    const [x0] = V_STOPS[i - 1], [x1, wait] = V_STOPS[i], dur = Math.abs(x1 - x0) / V_SPEED;
    if (m < t + dur) { x = lerp(x0, x1, (m - t) / dur); break; }
    t += dur; x = x1;
    if (m < t + wait) { walk = false; stop = i; if (m - t < BUB) say = NAVY_TX.vendor[i - 1] ?? null; break; }
    t += wait;
  }
  const vendor = {x, z:V_Z, walk, say};
  // l'acheteur, au parapet, se retourne quand le marchand s'arrête près de lui, prend un journal et retourne regarder la mer
  const t2 = arrivalAt(2), meet = [V_STOPS[2][0] + 0.7, V_Z + 0.5], go = 2.5;
  const stay = readTime(3), talk = readTime(2); // il parle, prend son journal, repart (facteur de lecture : src/lecture.js)
  let buyer;
  if (m < t2) buyer = {x:BUYER[0], z:BUYER[1], walk:false, back:true, paper:false};
  else if (m < t2 + go) buyer = {x:lerp(BUYER[0], meet[0], (m - t2) / go), z:lerp(BUYER[1], meet[1], (m - t2) / go), walk:true, back:false, paper:false};
  else if (m < t2 + go + stay) buyer = {x:meet[0], z:meet[1], walk:false, back:false, paper:m >= t2 + go + talk, say:m < t2 + go + talk ? NAVY_TX.buyer : null};
  else if (m < t2 + 2 * go + stay) buyer = {x:lerp(meet[0], BUYER[0], (m - t2 - go - stay) / go), z:lerp(meet[1], BUYER[1], (m - t2 - go - stay) / go), walk:true, back:true, paper:true};
  else buyer = {x:BUYER[0], z:BUYER[1], walk:false, back:true, paper:true};
  if (stop === 2 && buyer.say) vendor.say = null; // une bulle à la fois
  return {vendor, buyer};
}
function arrivalAt(i) { let t = 0; for (let k = 1; k <= i; k++) { t += Math.abs(V_STOPS[k][0] - V_STOPS[k - 1][0]) / V_SPEED; if (k < i) t += V_STOPS[k][1]; } return t; }

// ---------- dessin ----------
const T3 = () => globalThis.CAM.P3;
const cache = new Map();
const once = (key, make) => { let v = cache.get(key); if (v === undefined) { v = make(); cache.set(key, v); } return v; };
// versions cuites : une par lumière (heure, temps) ; les plus anciennes sont oubliées
const baked = new Map();
const onceLit = (key, make) => { let v = baked.get(key); if (v === undefined) { if (baked.size >= 24) baked.delete(baked.keys().next().value); v = make(); baked.set(key, v); } return v; };
const HAZE = {sun:0.42, cloud:0.55, rain:0.8};
const lightOf = (it, m, api) => lightAt(api.day(), it.w || FALLBACK_W, it.t + m);
const FALLBACK_W = {slots:[{temp:24, rain:false, sky:'sun'}, {temp:24, rain:false, sky:'sun'}, {temp:24, rain:false, sky:'sun'}]};
const hazeOf = (L) => (L.phase === 'night' ? 0.75 : L.phase === 'dusk' ? 0.55 : HAZE[L.kind] ?? 0.5);
const place = (mesh, p) => T3().transform(mesh, {ry:yawOf(p.dir), rz:p.pitch || 0, rx:p.roll || 0, t:p.pos});
const EYE = [-10, 5.2, -6];
/** Porte-avions de loin, cuit pour la lumière L (mis en cache par heure). */
const farCarrier = (L, lod) => onceLit(`cdg|${lod}|${L.key}`, () => bake(T3().transform(lod === 'mid' ? cdgMid(T3()) : cdgFar(T3()), {ry:Math.PI, t:SHIP}), EYE,
  {light:L.light, ambient:L.ambient, fog:L.fog, haze:hazeOf(L)}));
const litCarrier = (lod) => once(`cdg-lit|${lod}`, () => T3().transform(lod === 'full' ? cdgMesh(T3()) : cdgMid(T3()), {ry:Math.PI, t:SHIP}));
const farJet = (L, ab) => onceLit(`jet|${ab}|${L.key}`, () => bake(rafaleFar(T3(), ab), [0, 30, -60], {light:L.light, ambient:L.ambient, fog:L.fog, haze:hazeOf(L)}));
const nearJet = (ab, gear) => once(`jet-near|${ab}|${gear}`, () => rafaleMesh(T3(), ab, gear));
const midJet = (ab) => once(`jet-mid|${ab}`, () => rafaleFar(T3(), ab));
const WARM = [() => litCarrier('mid'), () => midJet(false), () => midJet(true), () => nearJet(false, true), () => nearJet(true, true), () => nearJet(true, false), () => litCarrier('full')];
let warmed = 0;
const warmUp = () => { if (warmed < WARM.length) WARM[warmed++](); };
const camPos = (api) => api.scene.camPos || EYE;
const distTo = (api, p) => { const c = camPos(api); return Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); };
const pixels = (api, size, p) => (api.scene.camF || 800) * size / Math.max(1, distTo(api, p));

// Maillages : en vol, ajoutés à la scène (api.mesh) ; en vue de jeu, rendus dans un calque avec la caméra de jeu (un maillage
// d'animation fait redessiner les jardinières à chaque image : coûteux). Les objets de l'aéronavale sont au large ou dans le ciel.
const gameCam = () => once('gamecam', () => T3().camera(CAMERA.pos, CAMERA.target, CAMERA.fov));
function solid(api, L, meshes) {
  if (api.flying()) { for (const m of meshes) api.mesh(m); return; }
  api.overlay((g) => T3().render(g, meshes, gameCam(), {ambient:L.ambient, light:L.light, fog:L.fog, fogFar:L.fogFar}));
}
/** Rafale vu de la caméra : détaillé et éclairé de près, simplifié, ou cuit au loin. */
const jetMesh = (api, L, p) => (distTo(api, p.pos) < 900 ? place(pixels(api, 15, p.pos) > 30 ? nearJet(!!p.ab, !!p.gear) : midJet(!!p.ab), p) : place(farJet(L, !!p.ab), p));
function drawCarrier(api, L) {
  if (!api.flying()) { const spr = carrierSprite(L); if (spr) api.sprite(spr, true); else solid(api, L, [farCarrier(L, 'mid')]); return; }
  const d = distTo(api, SHIP), px = pixels(api, 261, SHIP);
  if (d > 2400) { api.mesh(farCarrier(L, px > 140 ? 'mid' : 'far')); return; }
  api.mesh(litCarrier(px > 700 ? 'full' : 'mid'));
  if (px > 300) for (const l of LOGO_AT) api.sprite({pos:toWorld(l), h:4.4, px:44, bias:1, draw:marineLogo}, true);
}
// porte-avions en vue de jeu : image rendue une fois par lumière (caméra de jeu fixe), posée comme un sprite à l'échelle 1
let sprKey = null, sprite = null;
function carrierSprite(L) {
  if (typeof document === 'undefined') return null;
  if (sprKey === L.key) return sprite;
  const T = T3(), cam = gameCam(), mesh = farCarrier(L, 'mid'), S = 2;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of mesh.verts) { const q = T.project(v, cam); if (!q) continue; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; x1 = Math.ceil(x1) + 2; y1 = Math.ceil(y1) + 2;
  const cv = document.createElement('canvas'); cv.width = (x1 - x0) * S; cv.height = (y1 - y0) * S;
  const g = cv.getContext('2d'); g.setTransform(S, 0, 0, S, -x0 * S, -y0 * S);
  T.render(g, [mesh], cam, {});
  const pos = [SHIP[0], SAND, SHIP[2]], a = T.project(pos, cam), w = x1 - x0, h = y1 - y0;
  sprite = {pos, px:100, h:100 * a[2] / cam.f, draw:(gg) => gg.drawImage(cv, x0 - a[0], y0 - a[1], w, h)}; // échelle 1 : h / px = profondeur / focale
  sprKey = L.key;
  return sprite;
}
// trait entre deux points (corde, rubalise) : sprite au milieu, dessiné dans le repère de l'écran (trié avec les personnages)
function lineSprite(api, a, b, color, width, dash) {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  api.sprite({pos:mid, px:100, h:1, draw:(g) => {
    const pa = api.project(a), pb = api.project(b), pm = api.project(mid), f = api.scene.camF || 800;
    if (!pa || !pb || !pm) return;
    const k = f * 0.01 / pm[2], tx = (q) => (q[0] - pm[0]) / k, ty = (q) => (q[1] - pm[1]) / k;
    g.lineWidth = Math.max(1, f * width / pm[2]) / k; g.strokeStyle = color; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(tx(pa), ty(pa)); g.lineTo(tx(pb), ty(pb)); g.stroke();
    if (dash) { const L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) / k, n = Math.max(1, Math.round(dash)); g.setLineDash([L / (2 * n), L / (2 * n)]); g.strokeStyle = '#ffffff'; g.stroke(); g.setLineDash([]); }
  }}, true);
}

// spectateur dessiné (apparence stable par clé), mains sur les oreilles (ears), jumelles (glasses)
function spectator(api, key, s, p, o = {}) {
  const base = api.actor(key, () => api.art.personSprite({shirt:s.shirt, ...(s.kid ? {h:28} : {})}, key));
  base.o.back = p.back; base.o.walk = p.walk && Math.floor(performance.now() / 260) % 2 === 0; base.o.cup = false;
  const spr = api.actor(key + '|w', () => ({pos:[0, 0, 0], h:base.h, px:base.px, draw:null}));
  spr.pos = [p.x, 0, p.z]; spr.h = base.h; spr.px = base.px;
  spr.draw = (g) => { base.draw(g); const h = base.o.h, hy = -h + 3.4;
    if (o.ears) { g.fillStyle = base.o.skin; g.fillRect(-4.9, hy, 1.5, 2.3); g.fillRect(3.4, hy, 1.5, 2.3); }
    if (o.glasses && p.back) { // vu de dos : coudes levés, jumelles qui dépassent de chaque côté de la tête
      g.fillStyle = base.o.shirt; g.fillRect(-6.4, hy + 3.6, 2.2, 2.6); g.fillRect(4.2, hy + 3.6, 2.2, 2.6);
      g.fillStyle = '#1e2126'; g.fillRect(-4.6, hy + 0.6, 1.4, 1.8); g.fillRect(3.2, hy + 0.6, 1.4, 1.8);
    } else if (o.glasses) { g.fillStyle = base.o.skin; g.fillRect(-4.2, hy + 3, 1.4, 2.6); g.fillRect(2.8, hy + 3, 1.4, 2.6); g.fillStyle = '#1e2126'; g.fillRect(-3.4, hy - 0.2, 6.8, 2.6); }
    if (o.paper) { g.fillStyle = '#f4f1e6'; g.fillRect(2.5, -h * 0.62, 5, 6.5); g.fillStyle = '#555'; g.fillRect(3.2, -h * 0.62 + 1.2, 3.6, 0.7); g.fillRect(3.2, -h * 0.62 + 3, 3.6, 0.5); }
  };
  api.sprite(spr, true);
  return [p.x, base.h + 0.35, p.z];
}
function drawCrowd(it, m, api) {
  const heads = [];
  it.crowd.forEach((s, i) => { const p = spectatorPose(s, m, it.dur); if (p) heads[i] = spectator(api, `navy-${it.kind}-${api.day()}-${i}`, s, p); });
  return heads;
}

function drawRafale(it, m, api) {
  live.set(it, m);
  const L = lightOf(it, m, api), p = rafalePose(m);
  if (p.phase !== 'off') solid(api, L, [jetMesh(api, L, p)]);
  if (p.phase === 'deck' && p.steam && api.flying() && distTo(api, p.pos) < 900) // vapeur de la catapulte (de près seulement)
    for (let k = 0; k < 8; k++) api.sprite({pos:toWorld([40 + k * 9, DECK_Y, 4 + Math.sin(k * 2.1)]), h:2 + (k % 3), px:10, draw:steamPuff}, true);
  const ears = m >= RAF.pass - 3 && m < RAF.pass + 3;
  const talkA = m >= RAF.pass + 3 && m < RAF.pass + 3 + BUB, talkB = m >= RAF.pass + 3 + BUB && m < RAF.pass + 3 + 2 * BUB;
  const kids = it.crowd.map((s, i) => (s.kid ? i : -1)).filter((i) => i >= 0);
  const heads = [];
  it.crowd.forEach((s, i) => {
    const q = spectatorPose(s, m, it.dur); if (!q) return;
    const turned = (talkA && i === kids[0]) || (talkB && i === kids[1]) || ((talkA || talkB) && kids.includes(i));
    heads[i] = spectator(api, `navy-raf-${api.day()}-${i}`, s, turned && !q.walk ? {...q, back:false} : q, {ears:ears && !s.kid});
  });
  if (talkA && heads[kids[0]]) api.bubble(heads[kids[0]], NAVY_TX.kidA, 'navy-kidA');
  if (talkB && heads[kids[1]]) api.bubble(heads[kids[1]], NAVY_TX.kidB, 'navy-kidB');
  if (m >= RAF.pass - 4 && api.once(it, 'roar')) api.sound('rafale');
  if (m < 5 && !api.flying()) binoculars(api, (g) => insetRender(g, L, p.pos, [p]));
}
function steamPuff(g) { g.globalAlpha = 0.7; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, -5, 5, 0, 7); g.fill(); g.globalAlpha = 1; }

function drawDeck(it, m, api) {
  const L = lightOf(it, m, api), jets = deckPose(it, m);
  if (jets.length) solid(api, L, jets.map((j) => jetMesh(api, L, j)));
  if (!api.flying()) { // les jumelles suivent l'avion qui approche, puis le pont
    binoculars(api, (g) => insetRender(g, L, deckAim(it, m, jets), jets));
  }
  // le curieux aux jumelles commente le premier appontage
  const first = TD0 + 0.6;
  if (m >= first && m < first + readTime(5)) api.bubble(WATCHER_HEAD(), NAVY_TX.watch[it.said ? 1 : 0], 'navy-watcher');
}
function drawPatrol(it, m, api) {
  live.set(it, m);
  const L = lightOf(it, m, api), jets = patrolPose(it, m);
  if (jets.length) solid(api, L, jets.map((j) => jetMesh(api, L, j)));
  if (m >= PAT.pass - 4 && api.once(it, 'roar')) api.sound('rafale');
  // un enfant aux jumelles s'exclame juste après le passage
  if (m >= PAT.pass + 1 && m < PAT.pass + 1 + BUB) api.bubble(headOf(GLASSES[1]), NAVY_TX.patrol, 'navy-patrol');
}
// passants aux jumelles, au parapet, tournés vers la mer, pendant les quatre jours du porte-avions (en plus du curieux)
export const GLASSES = [{x:4.4, z:WALL_Z + 0.1, side:1, delay:2, kid:false, shirt:'#e23b2e'}, {x:5.4, z:WALL_Z + 0.15, side:1, delay:2.6, kid:true, shirt:'#f2c230'},
  {x:12.6, z:WALL_Z + 0.1, side:1, delay:3.4, kid:false, shirt:'#2e9d5a'}];
const headOf = (s) => [s.x, (s.kid ? 28 : 44) * 0.04 + 0.35, s.z];
export const GLASSES_SAY = [80, 330]; // minutes du jour où l'un d'eux le dit

const WATCHER = {x:2.3, z:WALL_Z + 0.1, side:-1, delay:0, kid:false, shirt:'#2b4a8a'};
const WATCHER_HEAD = () => [WATCHER.x, 44 * 0.04 + 0.35, WATCHER.z];

function drawCarrierItem(it, m, api) {
  const L = lightOf(it, m, api);
  drawCarrier(api, L);
  if (!api.flying()) warmUp(); // maillages des vols et des jumelles préparés d'avance, un par image (pas d'à-coup en vol)
  // le curieux aux jumelles, au parapet pendant les deux jours (jumelles levées pendant les appontages et le catapultage)
  const minute = it.t + m, p = spectatorPose(WATCHER, m, 660);
  if (p && minute < 660) spectator(api, `navy-watch-${api.day()}`, WATCHER, p, {glasses:!p.walk && watching(api, minute)});
  GLASSES.forEach((g, i) => { const q = spectatorPose(g, m, 660); if (q && minute < 660) spectator(api, `navy-glasses-${api.day()}-${i}`, g, q, {glasses:!q.walk}); });
  for (const at of GLASSES_SAY) if (minute >= at && minute < at + readTime(6)) api.bubble(headOf(GLASSES[0]), NAVY_TX.glasses, 'navy-glasses');
}
// jumelles levées : un appontage ou le catapultage en cours (items du jour du module, mémorisés au plan)
let today = [];
const watching = (api, minute) => today.some((x) => x.day === api.day() && ((x.kind === 'deck' && minute >= x.t && minute < x.t + x.dur) || (x.kind === 'rafale' && minute >= x.t && minute < x.t + 6) || (x.kind === 'patrol' && minute >= x.t + 8 && minute < x.t + 24)));

// médaillon « aux jumelles » : vue serrée vers la mer depuis la digue (pas en vol)
const INSET = {x:14, y:52, w:236, h:133};
function binoculars(api, render) {
  api.overlay((g) => {
    const {x, y, w, h} = INSET, r = h / 2, cx1 = x + w * 0.3, cx2 = x + w * 0.7, cy = y + h / 2;
    g.save();
    g.beginPath(); g.arc(cx1, cy, r, 0, Math.PI * 2); g.arc(cx2, cy, r, 0, Math.PI * 2); g.clip();
    g.translate(x, y); g.scale(w / 960, h / 540);
    render(g);
    g.restore();
    g.save(); g.strokeStyle = '#1b1d22'; g.lineWidth = 4;
    const a = Math.acos((cx2 - cx1) / 2 / r); // les deux oculaires se recoupent : contour extérieur seulement
    g.beginPath(); g.arc(cx1, cy, r, a, 2 * Math.PI - a, false); g.stroke();
    g.beginPath(); g.arc(cx2, cy, r, Math.PI + a, Math.PI - a + 2 * Math.PI, false); g.stroke();
    g.font = '700 11px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(20,22,30,0.65)';
    g.beginPath(); g.roundRect(x + w / 2 - 44, y + h - 8, 88, 17, 6); g.fill(); g.fillStyle = '#ffffff'; g.fillText('Aux jumelles', x + w / 2, y + h + 4.5);
    g.restore();
  });
}
const INSET_EYE = [2.3, 2.2, 9.6], INSET_FOV = 6.5;
/** Visée des jumelles : l'avion suivi (le premier qui n'a pas fini de rouler), puis le pont quand il en approche. */
export function deckAim(it, m, jets = deckPose(it, m)) {
  const j = jets.find((x) => !x.landed || m - (TD0 + TD_GAP * x.k) < ROLL);
  if (!j) return TOUCH;
  const d = Math.hypot(j.pos[0] - TOUCH[0], j.pos[2] - TOUCH[2]);
  return lerpV(j.pos, TOUCH, j.landed ? 0.5 : Math.max(0, Math.min(0.5, (600 - d) / 1200)));
}
function insetRender(g, L, target, jets) {
  const T = T3(), cam = T.camera(INSET_EYE, target, INSET_FOV);
  const sk = g.createLinearGradient(0, 0, 0, 540); L.sky.forEach((c, i) => sk.addColorStop(i / (L.sky.length - 1), c));
  g.fillStyle = sk; g.fillRect(0, 0, 960, 540);
  const dir = norm([target[0] - INSET_EYE[0], 0, target[2] - INSET_EYE[2]]), hz = T.project([INSET_EYE[0] + dir[0] * 9000, -2.55, INSET_EYE[2] + dir[2] * 9000], cam);
  const sea = mix('#3a74a0', L.fog, hazeOf(L) * 0.8);
  if (hz) { g.fillStyle = sea; g.fillRect(0, hz[1], 960, 540 - hz[1]); }
  const meshes = [litCarrier('mid'), ...jets.filter((j) => j.pos).map((j) => place(midJet(!!j.ab), j))];
  const sprites = LOGO_AT.map((l) => ({pos:toWorld(l), h:4.4, px:44, bias:1, draw:marineLogo}));
  T.render(g, meshes, cam, {ambient:L.ambient, light:L.light, fog:L.fog, fogFar:9000, sprites});
}
const mix = (a, b, k) => { const A = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), B = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

function drawNh90(it, m, api) {
  const p = nhPose(m), T = T3(), L = lightOf(it, m, api);
  // rubalise rouge et blanche et policiers sur le sable : la plage est fermée
  for (let i = 1; i < TAPE.length; i++) lineSprite(api, [TAPE[i - 1][0], SAND + 0.85, TAPE[i - 1][1]], [TAPE[i][0], SAND + 0.85, TAPE[i][1]], '#d8312f', 0.09, Math.hypot(TAPE[i][0] - TAPE[i - 1][0], TAPE[i][1] - TAPE[i - 1][1]) / 2);
  for (const [x, z] of TAPE) lineSprite(api, [x, SAND, z], [x, SAND + 0.95, z], '#e8e8e8', 0.08);
  const cops = [[6, 27], [52, 27]].map(([x, z], i) => { const s = api.actor(`navy-cop${i}`, () => api.art.personSprite(api.art.POLICE, `navy-cop${i}`)); s.pos = [x, SAND, z]; s.o.walk = false; api.sprite(s, true); return [x, SAND + s.h + 0.35, z]; });
  if (m >= 2 && m < 2 + BUB) api.bubble(cops[0], NAVY_TX.police, 'navy-cop');
  if (p.heli) {
    const body = once('nh90', () => nh90Body(T)), ang = (performance.now() / 1000) * 26;
    const opt = {ry:yawOf(p.heli.dir), rz:p.heli.pitch, rx:p.heli.roll, t:p.heli.pos};
    solid(api, L, [T.transform(body, opt), T.transform(nh90Rotor(T, ang), opt)]);
    const hub = heliPoint(p.heli, NH_HUB);
    api.overlay((g, project) => rotorBlur(g, project, hub, NH_RADIUS, 0.16));
    if (p.sand > 0.05) for (let k = 0, nk = Math.round(18 * (api.particles?.() ?? 1)); k < nk; k++) { // sable soulevé par le souffle du rotor (moins sur un appareil lent)
      const a = k / nk * Math.PI * 2 + performance.now() / 1400, r = 5 + ((performance.now() / 90 + k * 37) % 70) / 10;
      api.sprite({pos:[hub[0] + Math.cos(a) * r, SAND, hub[2] + Math.sin(a) * r], h:(0.35 + (k % 4) * 0.2) * p.sand, px:10, draw:sandPuff}, true);
    }
    const near = distTo(api, p.heli.pos) < 200;
    if (api.once(it, 'rotor' + Math.floor(performance.now() / 3000))) api.sound(near ? 'nh90' : 'nh90far');
  }
  if (p.rope) lineSprite(api, p.rope.top, p.rope.bottom, '#2b2b2b', 0.05);
  for (const man of p.men) {
    const s = api.actor(`navy-cdo${man.i}`, () => commandoSprite(api));
    s.pos = man.pos; s.mode = man.mode; s.step = Math.floor(performance.now() / 200) % 2; api.sprite(s, true);
  }
  const heads = drawCrowd(it, m, api);
  const kid = it.crowd.findIndex((s) => s.kid);
  if (m >= NH.down + 1 && m < NH.down + 1 + BUB && heads[kid]) api.bubble(heads[kid], NAVY_TX.commandos, 'navy-kid');
  if (m >= NH.down + 2 + BUB && m < NH.down + 2 + 2 * BUB && heads[kid + 2]) api.bubble(heads[kid + 2], NAVY_TX.rope, 'navy-crowd');
}
function rotorBlur(g, project, c, radius, alpha) {
  g.save(); g.globalAlpha = alpha; g.fillStyle = '#1a1c18'; g.beginPath(); let first = true;
  for (let k = 0; k <= 32; k++) { const a = k / 32 * Math.PI * 2, q = project([c[0] + Math.cos(a) * radius, c[1], c[2] + Math.sin(a) * radius]); if (!q) continue; if (first) { g.moveTo(q[0], q[1]); first = false; } else g.lineTo(q[0], q[1]); }
  g.closePath(); g.fill(); g.restore();
}
function sandPuff(g) { g.globalAlpha = 0.32; g.fillStyle = '#e6d3a8'; g.beginPath(); g.arc(0, -5, 5, 0, 7); g.fill(); g.globalAlpha = 1; }
// commando : treillis, casque, sac ; à la corde (bras levés), en course ou accroupi
function commandoSprite(api) {
  const s = {pos:[0, 0, 0], h:44 * 0.04, px:44, mode:'run', step:0, draw:null};
  s.draw = (g) => {
    const crouch = s.mode === 'crouch' || s.mode === 'wait', sh = crouch ? 0.72 : 1, up = s.mode === 'rope';
    g.save(); g.scale(1, sh);
    const H = 44, olive = '#4b5534', dark = '#3b4429';
    const leg = s.mode === 'run' && s.step ? 1.2 : 0;
    g.fillStyle = dark; g.fillRect(-3 - leg, -16, 2.6, 16); g.fillRect(0.4 + leg, -16, 2.6, 16); // jambes
    g.fillStyle = '#1e1e1a'; g.fillRect(-3.4 - leg, -1.6, 3.2, 1.6); g.fillRect(0.2 + leg, -1.6, 3.2, 1.6); // rangers
    g.fillStyle = olive; g.fillRect(-4, -30, 8, 15); // veste
    g.fillStyle = '#2b3020'; g.fillRect(-3.2, -29, 6.4, 7); // sac
    g.fillStyle = olive;
    if (up) { g.fillRect(-4.6, -41, 2, 12); g.fillRect(2.6, -41, 2, 12); } else { g.fillRect(-5.4, -29, 2, 11); g.fillRect(3.4, -29, 2, 11); }
    g.fillStyle = '#e0ac85'; g.fillRect(-2.4, -36.5, 4.8, 5.5); // visage
    g.fillStyle = dark; g.beginPath(); g.ellipse(0, -37, 3.6, 2.8, 0, Math.PI, 0); g.fill(); g.fillRect(-3.6, -37.4, 7.2, 1); // casque
    if (!up) { g.fillStyle = '#1a1a1a'; g.fillRect(2, -24, 7, 1.5); } // arme d'exercice
    g.restore(); void H;
  };
  return s;
}
// rubalise autour de la zone d'exercice (côté digue et côtés), poteaux tous les 14 m environ
const TAPE = [[3, 64], [3, 46], [3, 28], [17, 28], [31, 28], [45, 28], [58, 28], [58, 46], [58, 64]];

/** Marchand de journaux (n° 222, et n° 277 : newspaper.js) : casquette, sacoche de cuir et pile de journaux ; A : api.art. */
export function newsVendorSprite(A, key) {
  const s = A.personSprite({shirt:'#2b4a8a', pants:'#3a3a40', hat:true, h:44}, key), d = s.draw;
  s.draw = (g) => { d(g); g.fillStyle = '#c79a52'; g.fillRect(3.5, -24, 6, 9); g.fillStyle = '#f4f1e6'; g.fillRect(4.2, -28, 4.6, 5); g.fillStyle = '#666'; g.fillRect(4.6, -27, 3.6, 0.6); };
  return s;
}
function drawVendor(it, m, api) {
  const p = vendorPose(m);
  const v = api.actor('navy-vendor', () => newsVendorSprite(api.art, 'navy-vendor'));
  v.pos = [p.vendor.x, 0, p.vendor.z]; v.o.walk = p.vendor.walk && Math.floor(m * 3) % 2 === 0; api.sprite(v, true);
  if (p.vendor.say) api.bubble([p.vendor.x, v.h + 0.35, p.vendor.z], p.vendor.say, 'navy-vendor');
  const b = p.buyer, head = spectator(api, `navy-buyer-${api.day()}`, {kid:false, shirt:'#e87ab0'}, b, {paper:b.paper});
  if (b.say) api.bubble(head, b.say, 'navy-buyer');
}

// ---------- vols du drone ----------
// appontage filmé : visée au milieu du pont (repère du navire), depuis 280 m environ côté digue et arrière : pont entier
// dans le champ, avions en approche compris ; retour court (la mer vide jusqu'à la digue)
export const DECK_AIM = [-60, 10, 0], DECK_FROM = [-210, 40, 230];
/** Vol qui cadre l'événement, ou null : NH90 en stationnaire, passage du Rafale, appontage filmé. */
export function navyFlight(it, m) {
  if (it.kind === 'nh90' && m >= NH.down && m < NH.down + 14) return frameFlight([HOVER[0], 4.5, HOVER[2]], {from:[-16, 7, 8], fov:56, hold:6, kind:'nh90'});
  if (it.kind === 'rafale' && m >= RAF.pass - 14 && m < RAF.pass - 6) return chaseFlight(it);
  if (it.kind === 'patrol' && it.film && m >= PAT.pass - 12 && m < PAT.pass - 6) return chaseFlight(it, undefined, (u) => patrolPose(it, u)[0]?.pos, PAT.pass);
  if (it.kind === 'deck' && it.film && m >= 1 && m < 4) return frameFlight(toWorld(DECK_AIM), {from:toWorld(DECK_FROM), fov:50, hold:7, back:1.6, kind:'appontage'});
  return null;
}

// Vol du passage du Rafale : le drone se poste au-dessus de la plage, suit l'avion des yeux jusqu'à ce qu'il soit passé
// (minute du jeu lue au dessin de l'item : juste en avance rapide aussi), puis revient à la caméra de jeu.
export const CHASE_AT = {pos:[-60, 18, 95], fov:62}, CHASE_IN = 2.5, CHASE_OUT = 2.5, CHASE_MAX = 16;
const smooth = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
// La durée se lit à chaque image : le vol finit CHASE_OUT secondes après le passage (ou au bout de CHASE_MAX secondes).
// Le temps écoulé vient de l'horloge réelle (clock) : la scène échantillonne aussi le trajet (choix du décor en vol).
export function chaseFlight(it, clock = () => performance.now() / 1000, aim = (u) => rafalePose(u).pos, pass = RAF.pass) {
  const G = {pos:[...CAMERA.pos], target:[...CAMERA.target], fov:CAMERA.fov}, start = clock();
  let endT = null;
  // regard sur l’avion, jusqu’à 3 minutes après le passage : au-delà il grimpe vers le large (plus rien à voir, brume du ciel)
  const jet = () => aim(Math.min(liveMinute(it), pass + 3)) || HOVER;
  const pose = (t) => {
    if (t < CHASE_IN) { const k = smooth(t / CHASE_IN); return {pos:lerpV(G.pos, CHASE_AT.pos, k), target:lerpV(G.target, jet(), k), fov:lerp(G.fov, CHASE_AT.fov, k)}; }
    if (endT === null || t < endT) return {pos:[...CHASE_AT.pos], target:jet(), fov:CHASE_AT.fov};
    const k = smooth((t - endT) / CHASE_OUT);
    return {pos:lerpV(CHASE_AT.pos, G.pos, k), target:lerpV(jet(), G.target, k), fov:lerp(CHASE_AT.fov, G.fov, k)};
  };
  return {kind:'rafale', follow:true, live:true, at:pose, // suit l'avion : décor choisi image par image (scene.js)
    get duration() {
      const el = clock() - start;
      if (endT === null && el >= CHASE_IN && (liveMinute(it) >= pass + 3 || el >= CHASE_MAX)) endT = el;
      return endT === null ? CHASE_MAX + CHASE_IN + CHASE_OUT : endT + CHASE_OUT;
    }};
}
const live = new WeakMap();
/** Dernière minute dessinée d'un item (vol qui suit l'animation). */
export const liveMinute = (it) => live.get(it) ?? 0;

// ---------- sons ----------
const SOUNDS = {
  // passage du Rafale : grondement qui monte, déchirement au plus près, puis long roulement qui s'éloigne (6 s)
  rafale({ctx, out, noise}) {
    const t = ctx.currentTime + 0.01, dur = 6.5, src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = noise; src.loop = true; lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 1.7); lp.frequency.exponentialRampToValueAtTime(420, t + dur);
    gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.42, t + 1.6); gain.gain.exponentialRampToValueAtTime(0.12, t + 3); gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp).connect(gain).connect(out); src.start(t); src.stop(t + dur + 0.05);
    const o = ctx.createOscillator(), og = ctx.createGain(), olp = ctx.createBiquadFilter(); // grondement grave
    o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(38, t + dur); olp.type = 'lowpass'; olp.frequency.value = 180;
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.2, t + 1.8); og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(olp).connect(og).connect(out); o.start(t); o.stop(t + dur + 0.05);
  },
  nh90:(a) => rotorSound(a, 0.12),
  nh90far:(a) => rotorSound(a, 0.05),
};
// battement des pales du NH90 : bruit grave modulé (3,2 s, joué toutes les 3 s tant que l'hélicoptère est là)
function rotorSound({ctx, out, noise}, vol) {
  const t = ctx.currentTime + 0.01, dur = 3.2, src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), am = ctx.createGain(), gain = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
  src.buffer = noise; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 420;
  am.gain.value = 0.55; lfo.frequency.value = 17; depth.gain.value = 0.45; lfo.connect(depth).connect(am.gain);
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(vol, t + 0.3); gain.gain.setValueAtTime(vol, t + dur - 0.3); gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(lp).connect(am).connect(gain).connect(out); src.start(t); lfo.start(t); src.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
}

/** Une image d'un item du module. */
export function drawNavy(it, m, api) {
  if (it.kind === 'carrier') drawCarrierItem(it, m, api);
  else if (it.kind === 'rafale') drawRafale(it, m, api);
  else if (it.kind === 'deck') drawDeck(it, m, api);
  else if (it.kind === 'patrol') drawPatrol(it, m, api);
  else if (it.kind === 'nh90') drawNh90(it, m, api);
  else if (it.kind === 'vendor') drawVendor(it, m, api);
}

registerAnimations({id:'navy', plan(day, state, ctx) {
  const items = planNavy(day, state, ctx.rng);
  today = items.filter((x) => x.kind === 'deck' || x.kind === 'rafale' || x.kind === 'patrol').map((x) => ({day, kind:x.kind, t:x.t, dur:x.dur}));
  return items;
}, draw:drawNavy, sounds:SOUNDS, flight:(it, m) => navyFlight(it, m)});
