// Bout est de la digue, au-delà du décor de monde3d.js (qui s'arrête vers x = 40) : promenade prolongée, cale de mise à l'eau
// (rampe en béton de 4 m qui descend de la promenade à la plage), terre-plein et petit terrain de pétanque.
// Animations : n° 270 (une voiture recule sur la cale avec une remorque et un petit bateau, ou le reprend le soir),
// n° 271 (le tracteur descend sur la plage ratisser ou tirer un bateau), n° 272 (partie de pétanque l'après-midi).
// Pur et testé sous Node : géométrie, trajets, planification (générateur propre : ventes et autres animations inchangées)
// et poses ; eastDecor construit le décor fixe avec le moteur T passé en paramètre. Le dessin est dans east-art.js.
import { BUB as READ_BUB } from '../lecture.js';
import { createRng } from '../sim/rng.js';
import { isGreyDay } from '../sim/grey.js';
import { seaState } from './sea.js';
import { PHRASES } from './phrases.js';

export const EAST_N = {boat:270, tractor:271, petanque:272};
export const PROM_X1 = 76;                                     // fin de la promenade prolongée
export const SAND_Y = -2.5, WALL_Z = 10.55, WATER_Z = 71.4;    // plage, pied du mur de la digue, bord de l'eau (centre du bateau)
/** Cale : de la promenade (z0, y 0) à la plage (z1, y −2,5), entre x0 et x1, murets latéraux de `wall` m. */
export const RAMP = {x0:46, x1:50, z0:10, z1:28, axis:48, wall:0.3};
export const PLAT = {x0:50.3, x1:PROM_X1, z0:10, z1:22};      // terre-plein au niveau de la promenade, à l'est de la cale
export const COURT = {x0:56, x1:68, z0:13.2, z1:17.2};         // terrain de pétanque, 12 × 4 m
export const BENCH = {x0:61, x1:63, z0:18.3, z1:18.9};
export const TRACTOR_PARK = [58, 0];                           // tracteur garé sur la promenade, côté ville, tourné vers l'ouest
export const SIGN = [45.15, 9.55];                             // panneau « Mise à l'eau », en haut de la cale
export const BOAT_SPOT = [56, 45.4];                           // bateau de pêche tiré sur le sable par le tracteur
/** Zone de l'est (boîte englobante) : rien n'est dessiné quand elle est hors champ. */
export const ZONE = {lo:[30, -3, -6], hi:[120, 4, 118]};

export const slope = () => -SAND_Y / (RAMP.z1 - RAMP.z0);
export const rampY = (z) => SAND_Y * Math.min(1, Math.max(0, (z - RAMP.z0) / (RAMP.z1 - RAMP.z0))) + 0;
/** Hauteur du sol à l'est en (x, z) : promenade et terre-plein (0), cale (pente), plage (−2,5). */
export function groundY(x, z) {
  if (x >= RAMP.x0 - RAMP.wall && x <= RAMP.x1 + RAMP.wall && z >= RAMP.z0 && z <= RAMP.z1) return rampY(z);
  if (z <= WALL_Z) return 0;
  if (x >= PLAT.x0 && x <= PLAT.x1 && z <= PLAT.z1) return 0;
  return SAND_Y;
}

// ---------- trajets ----------
const PI = Math.PI;
const lineP = (a, b) => [a, b];
const arcP = (c, r, f0, f1, n = 14) => Array.from({length:n + 1}, (_, k) => { const f = f0 + (f1 - f0) * k / n; return [c[0] + r * Math.cos(f), c[1] + r * Math.sin(f)]; });
const bezP = (p0, p1, p2, p3, n = 16) => Array.from({length:n + 1}, (_, k) => { const t = k / n, u = 1 - t;
  return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]); });
/** Ligne brisée [x, z] parcourue par longueur d'arc : at(s) → {x, z, hx, hz} (prolongée en ligne droite avant et après). */
export function makePath(...pieces) {
  const pts = [];
  for (const p of pieces) for (const q of p) { const l = pts[pts.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-6) pts.push(q); }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  const dir = (i) => { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  return {pts, len, at(s) {
    if (s <= 0) { const d = dir(0); return {x:pts[0][0] + d[0] * s, z:pts[0][1] + d[1] * s, hx:d[0], hz:d[1]}; }
    if (s >= len) { const d = dir(pts.length - 2), e = pts[pts.length - 1]; return {x:e[0] + d[0] * (s - len), z:e[1] + d[1] * (s - len), hx:d[0], hz:d[1]}; }
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const d = dir(lo), k = s - cum[lo];
    return {x:pts[lo][0] + d[0] * k, z:pts[lo][1] + d[1] * k, hx:d[0], hz:d[1]};
  }};
}
// n° 142 (catalog-beach.js) : le tracteur cribleur passe chaque matin de 9 h à son retour ; ses passages sont ici pour
// que planEast laisse la cale libre jusqu'à son départ (voitures et bateaux n° 270, tracteur n° 271 après lui).
export const SWEEP = makePath([[84, -5], [68, 5], [52, 5], [48, 10], [48, 50], [44, 54], [8, 54], [4, 58], [8, 62], [44, 62], [48, 58], [48, 12], [52, 5], [68, 5], [84, -5], [100, -5]]);
export const SWEEP_V = 2; // m par minute de jeu : au pas, environ 2 h 20 de travail
export const sweepDur = () => SWEEP.len / SWEEP_V + 3;
/** Minute où le tracteur du matin (n° 142, parti à 9 h) a quitté la cale et la promenade. */
export const SWEEP_END = Math.ceil(sweepDur());
const AX = RAMP.axis, FOOT = 30; // axe de la cale ; pied de la cale, sur le sable
const STREET = -5, X_IN = 100;  // rue côté ville ; la voiture arrive de l'est par la rue
const sBend = (a, b) => bezP(a, [(a[0] + b[0]) / 2, a[1]], [(a[0] + b[0]) / 2, b[1]], b);
// arrivée : rue vers l'ouest, la voiture passe la cale sur la promenade et s'arrête au-delà
const ARRIVE = makePath(lineP([X_IN, STREET], [80, STREET]), sBend([80, STREET], [66, 4]), lineP([66, 4], [20, 4]));
// marche arrière : du pied de la cale jusqu'en haut, virage vers l'ouest, puis la promenade (parcouru à l'envers)
const BACK = makePath(lineP([AX, FOOT], [AX, 8]), arcP([AX - 4, 8], 4, 0, -PI / 2), lineP([AX - 4, 4], [20, 4]));
// départ : remontée de la cale, virage vers l'est, promenade, retour à la rue
const LEAVE = makePath(lineP([AX, FOOT], [AX, 8]), arcP([AX + 4, 8], 4, PI, 1.5 * PI), lineP([AX + 4, 4], [66, 4]), sBend([66, 4], [80, STREET]), lineP([80, STREET], [X_IN + 18, STREET]));
export const PATHS = {ARRIVE, BACK, LEAVE};

// attelage, mesuré depuis l'avant de la voiture vers l'arrière, le long du trajet
export const RIG = {car:4.3, hitch:4.6, trailer:4.6, bow:5.4, boat:4.2};
RIG.len = RIG.bow + RIG.boat;                                // 9,6 m de l'avant de la voiture à la poupe du bateau
const S_STOP = ARRIVE.len - (AX - 4 - RIG.len - 20);           // avant de la voiture quand la poupe arrive en (44, 4)
const S_BACK0 = BACK.len - (AX - 4 - 20) + RIG.len;          // même position sur BACK (poupe en (44, 4))
const S_BACK1 = FOOT - 27.5 + RIG.len;                         // poupe en z = 27,5 : en bas de la cale
const V_IN = 1.6, V_BACK = 0.5, V_OUT = 1.2, V_PUSH = 0.45, V_SAIL = 0.9, V_WALK = 0.33; // m par minute de jeu
const SLIDE = 3.4;                                              // le bateau glisse de la remorque sur son chariot de plage
const SAIL_TO = 116;                                            // le bateau s'éloigne au large (z)

// ---------- outils de pose ----------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const lerp = (a, b, k) => a + (b - a) * k;
/** Corps rigide posé sur un trajet entre les abscisses curvilignes sa (avant) et sb (arrière) : centre, cap, tangage. */
function body(path, sa, sb, lift = 0) {
  const a = path.at(sa), b = path.at(sb), ya = groundY(a.x, a.z), yb = groundY(b.x, b.z), L = Math.hypot(a.x - b.x, a.z - b.z) || 1;
  return {x:(a.x + b.x) / 2, z:(a.z + b.z) / 2, y:(ya + yb) / 2 + lift, yaw:Math.atan2(a.x - b.x, a.z - b.z), pitch:-Math.atan2(ya - yb, L)};
}
/** Phases successives [{k, d}] : {k, t (minutes dans la phase), u (0 à 1)} ; après la dernière : {k:'end'}. */
function phase(list, m) {
  let t0 = 0;
  for (const p of list) { if (m < t0 + p.d) return {k:p.k, t:m - t0, u:p.d > 0 ? (m - t0) / p.d : 1}; t0 += p.d; }
  return {k:'end', t:m - t0, u:1};
}
const total = (list) => list.reduce((s, p) => s + p.d, 0);
const side = (p, d, back = 0) => ({x:p.x + Math.cos(p.yaw) * d - Math.sin(p.yaw) * back, z:p.z - Math.sin(p.yaw) * d - Math.cos(p.yaw) * back}); // à droite (d) et en arrière (back) d'un corps
const FLOAT = SAND_Y - 0.22; // bas de la coque à flot (mer en y −2,55)

// ---------- n° 270 : voiture, remorque et bateau ----------
function rigOn(path, sf, loaded) {
  const car = body(path, sf, sf - RIG.car), trailer = body(path, sf - RIG.hitch, sf - RIG.hitch - RIG.trailer);
  const boat = loaded ? {...body(path, sf - RIG.bow, sf - RIG.len, 0.45), on:'trailer'} : null;
  return {car, trailer, boat};
}
function boatPhases(it) {
  const tIn = (S_STOP - 0) / V_IN, tBack = (S_BACK0 - S_BACK1) / V_BACK, tOut = (LEAVE.len - S_BACK1) / V_OUT;
  const push = (WATER_Z - (FOOT - 1.2)) / V_PUSH, sail = (SAIL_TO - WATER_Z) / V_SAIL;
  if (it.dir === 'in') return {car:[{k:'in', d:tIn}, {k:'back', d:tBack}, {k:'out1', d:5}, {k:'winch', d:6}, {k:'slide', d:3}, {k:'leave', d:tOut}],
    boat:[{k:'trailer', d:tIn + tBack + 11}, {k:'slide', d:3}, {k:'wait', d:2}, {k:'push', d:push}, {k:'turn', d:4}, {k:'sail', d:sail}]};
  // le soir : le bateau rentre du large, on le pousse jusqu'au pied de la cale, la voiture recule, on le hisse sur la remorque
  const ready = sail + 2 + push, start = Math.max(0, ready - tIn - tBack + 3);
  return {car:[{k:'idle', d:start}, {k:'in', d:tIn}, {k:'back', d:tBack}, {k:'wait', d:Math.max(0, ready - start - tIn - tBack)}, {k:'winch', d:6}, {k:'slide', d:3}, {k:'in1', d:4}, {k:'leave', d:tOut}],
    boat:[{k:'sail', d:sail}, {k:'land', d:2}, {k:'push', d:push}]};
}
export const boatDur = (it) => { const p = boatPhases(it); return Math.max(total(p.car), total(p.boat)); };

/** Pose à la minute m : {cars, trailers, boats, tractors, rakes, people, boules, say}. Un personnage : {id, x, y, z, walk, inBoat}. */
export function boatPose(it, m) {
  const P = boatPhases(it), c = phase(P.car, m), b = phase(P.boat, m), out = empty();
  // voiture et remorque
  let rig = null, loaded = it.dir === 'in';
  if (c.k === 'in') rig = rigOn(ARRIVE, ease(c.u) * S_STOP, loaded);
  else if (c.k === 'back') rig = rigOn(BACK, lerp(S_BACK0, S_BACK1, ease(c.u)), loaded);
  else if (['out1', 'winch', 'slide', 'wait', 'in1'].includes(c.k)) rig = rigOn(BACK, S_BACK1, loaded && c.k !== 'slide' || (it.dir === 'out' && c.k === 'in1'));
  else if (c.k === 'leave') rig = rigOn(LEAVE, lerp(S_BACK1, LEAVE.len, c.u * (0.6 + 0.4 * c.u)), it.dir === 'out'); // démarre doucement
  if (rig) { out.cars.push({...rig.car, color:it.car}); out.trailers.push(rig.trailer); }
  // bateau : sur la remorque, glisse, poussé sur le sable, à flot
  const stopped = rigOn(BACK, S_BACK1, true).boat, sand = (z) => ({x:AX, z, y:SAND_Y + 0.25, yaw:PI, pitch:0, on:'sand'});
  const zSlid = stopped.z + SLIDE;
  let boat = null;
  if (it.dir === 'in') {
    if (b.k === 'trailer') boat = rig?.boat;
    else if (b.k === 'slide') { const k = ease(b.u); boat = {...stopped, z:stopped.z + SLIDE * k, y:lerp(stopped.y, groundY(AX, zSlid) + 0.25, k), pitch:lerp(stopped.pitch, 0, k), on:'sand'}; }
    else if (b.k === 'wait') boat = sand(zSlid);
    else if (b.k === 'push') boat = sand(lerp(zSlid, WATER_Z, b.u));
    else if (b.k === 'turn') boat = {...sand(WATER_Z), y:FLOAT, yaw:PI * (1 - ease(b.u)), on:'water'};
    else if (b.k === 'sail') boat = {...sand(lerp(WATER_Z, SAIL_TO, b.u)), y:FLOAT, yaw:0, on:'water'};
  } else {
    if (b.k === 'sail') boat = {...sand(lerp(SAIL_TO, WATER_Z, b.u)), y:FLOAT, on:'water'};
    else if (b.k === 'land') boat = {...sand(WATER_Z), y:SAND_Y + lerp(FLOAT - SAND_Y, 0.25, b.u)};
    else if (b.k === 'push') boat = sand(lerp(WATER_Z, zSlid, b.u));
    else if (c.k === 'slide') { const k = ease(c.u); boat = {...stopped, z:zSlid - SLIDE * k, y:lerp(groundY(AX, zSlid) + 0.25, stopped.y, k), pitch:lerp(0, stopped.pitch, k), on:k < 1 ? 'sand' : 'trailer'}; }
    else if (c.k === 'in1' || c.k === 'leave') boat = rig?.boat;
    else if (b.k === 'end') boat = sand(zSlid);
  }
  if (boat) out.boats.push({...boat, color:it.hull, kind:'dinghy'});
  if (boat?.on === 'water' && Math.abs(boat.z - WATER_Z) > 0.5) boat.y += 0.04 * Math.sin(m * 2.1);
  // le propriétaire du bateau : descend de voiture, détache, pousse le bateau, part à bord (ou l'inverse)
  const owner = {id:'owner', walk:false};
  const winch = rig ? side(rig.trailer, 0.9, -1.6) : null, door = rig ? side(rig.car, 1.2, 0.3) : null;
  const stopWinch = side(rigOn(BACK, S_BACK1, false).trailer, 0.9, -1.6), pushAt = (z) => ({x:AX + 0.3, z:z - 2.7});
  if (it.dir === 'in') {
    if (c.k === 'out1') Object.assign(owner, mid(door, winch, ease(c.u)), {walk:true});
    else if (c.k === 'winch' || b.k === 'slide') Object.assign(owner, stopWinch);
    else if (b.k === 'wait') Object.assign(owner, mid(stopWinch, pushAt(zSlid), b.u), {walk:true});
    else if (b.k === 'push') Object.assign(owner, pushAt(boat.z), {walk:true});
    else if (b.k === 'turn' || b.k === 'sail') Object.assign(owner, {x:boat.x, z:boat.z, inBoat:true});
  } else {
    if (b.k === 'sail' || b.k === 'land') Object.assign(owner, {x:boat.x, z:boat.z, inBoat:b.k === 'sail'});
    else if (b.k === 'push') Object.assign(owner, {x:boat.x + 0.3, z:boat.z + 2.7, walk:true});
    else if (c.k === 'wait' || c.k === 'idle' || c.k === 'in' || c.k === 'back') Object.assign(owner, {x:AX + 1.3, z:zSlid - 1.5});
    else if (c.k === 'winch' || c.k === 'slide') Object.assign(owner, winch);
    else if (c.k === 'in1') Object.assign(owner, mid(winch, door, c.u), {walk:true});
  }
  if (owner.x !== undefined) out.people.push({...owner, y:owner.inBoat ? boat.y + 0.15 : groundY(owner.x, owner.z)});
  return out;
}
const mid = (a, b, k) => ({x:lerp(a.x, b.x, k), z:lerp(a.z, b.z, k)});
const empty = () => ({cars:[], trailers:[], boats:[], tractors:[], rakes:[], people:[], boules:[], say:null});

// ---------- n° 271 : le tracteur ----------
const [PX0, PZ0] = TRACTOR_PARK;
const DOWN = [lineP([PX0, PZ0], [AX + 4, PZ0]), arcP([AX + 4, PZ0 + 4], 4, -PI / 2, -PI), lineP([AX, PZ0 + 4], [AX, FOOT])];
const UP_HOME = [lineP([AX, FOOT], [AX, 8]), arcP([AX + 4, 8], 4, PI, 1.5 * PI), lineP([AX + 4, 4], [62, 4]), arcP([62, 2], 2, PI / 2, -PI / 2), lineP([62, 0], [PX0, PZ0])];
// ratisser : boucle sur le sable sec, râteau traîné derrière
const RAKE = makePath(...DOWN, lineP([AX, FOOT], [AX, 34]), arcP([AX + 4, 34], 4, PI, PI / 2), lineP([AX + 4, 38], [66, 38]),
  arcP([66, 44], 6, -PI / 2, PI / 2), lineP([66, 50], [54, 50]), arcP([54, 44], 6, PI / 2, PI), lineP([AX, 44], [AX, FOOT]), ...UP_HOME);
// tirer un bateau : descente jusqu'au bord de l'eau, demi-tour devant le bateau échoué, remorquage, retour
const zBend = (a, b) => bezP(a, [a[0], (a[1] + b[1]) / 2], [b[0], (a[1] + b[1]) / 2], b);
const TOW1 = makePath(...DOWN, zBend([AX, FOOT], [60, 42]), lineP([60, 42], [60, 66]), arcP([58, 66], 2, 0, PI));
const TOW2 = makePath(lineP([56, 66], [56, 40]));
const TOW3 = makePath(bezP([56, 40], [56, 35], [AX, 35], [AX, FOOT]), ...UP_HOME);
export const TRACTOR_PATHS = {RAKE, TOW1, TOW2, TOW3};
const V_TRACTOR = 0.9, TOW_GAP = 5.4; // centre du tracteur au centre du bateau remorqué
function tractorPhases(it) {
  if (it.job === 'rake') return [{k:'rake', d:RAKE.len / V_TRACTOR}];
  const t1 = TOW1.len / V_TRACTOR, sailIn = (SAIL_TO - WATER_Z) / V_SAIL, boatAt = Math.max(0, t1 - sailIn - 6);
  return [{k:'tow1', d:t1}, {k:'hitch', d:6}, {k:'tow2', d:TOW2.len / (V_TRACTOR * 0.7)}, {k:'unhitch', d:4}, {k:'tow3', d:TOW3.len / V_TRACTOR}].map((p) => ({...p, boatAt}));
}
const FISHER_TO = [95, 41];
export const tractorDur = (it) => { const p = tractorPhases(it); return it.job === 'rake' ? total(p) : Math.max(total(p), towEnd(p) + Math.hypot(FISHER_TO[0] - BOAT_SPOT[0] - 1.3, FISHER_TO[1] - BOAT_SPOT[1]) / V_WALK); };
const towEnd = (p) => total(p.slice(0, 4));
const tractorOn = (path, s, rake) => {
  const tr = body(path, s + 1.7, s - 1.7);
  return {tr, rake:rake ? body(path, s - 2.6, s - 3.8, rake === 'up' ? 0.4 : 0) : null};
};
/** Pose du tracteur à la minute m (même forme que boatPose) ; le conducteur est assis dans la cabine. */
export function tractorPose(it, m) {
  const P = tractorPhases(it), p = phase(P, m), out = empty();
  let t = null, boat = null, fisher = null;
  if (it.job === 'rake') {
    const s = RAKE.len * clamp01(p.u), pos = RAKE.at(s), onSand = pos.z > RAMP.z1 + 1;
    t = tractorOn(RAKE, p.k === 'end' ? RAKE.len : s, onSand ? 'down' : 'up');
  } else {
    const boatAt = P[0].boatAt, sailIn = (SAIL_TO - WATER_Z) / V_SAIL;
    if (p.k === 'tow1') t = tractorOn(TOW1, TOW1.len * p.u);
    else if (p.k === 'hitch') t = tractorOn(TOW1, TOW1.len);
    else if (p.k === 'tow2') t = tractorOn(TOW2, TOW2.len * ease(p.u));
    else if (p.k === 'unhitch') t = tractorOn(TOW2, TOW2.len);
    else if (p.k === 'tow3') t = tractorOn(TOW3, TOW3.len * p.u);
    else t = tractorOn(TOW3, TOW3.len); // de retour à sa place pendant que le pêcheur s'éloigne
    // bateau de pêche : arrive du large, tiré sur le sable, laissé au-dessus de la laisse de mer
    const sea = (z) => ({x:56, z, y:FLOAT, yaw:PI, pitch:0, on:'water'});
    if (p.k === 'tow1') { if (m >= boatAt) { const k = clamp01((m - boatAt) / sailIn); boat = k < 1 ? sea(lerp(SAIL_TO, WATER_Z, k)) : {...sea(WATER_Z), y:SAND_Y + 0.25, on:'sand'}; } }
    else if (p.k === 'hitch') boat = {...sea(WATER_Z), y:SAND_Y + 0.25, on:'sand'};
    else if (p.k === 'tow2' || p.k === 'unhitch') { const s = (p.k === 'tow2' ? TOW2.len * ease(p.u) : TOW2.len) - TOW_GAP; const q = TOW2.at(s); boat = {x:q.x, z:q.z, y:SAND_Y + 0.25, yaw:PI, pitch:0, on:'sand'}; }
    else boat = {x:BOAT_SPOT[0], z:BOAT_SPOT[1], y:SAND_Y + 0.25, yaw:PI, pitch:0, on:'sand'};
    if (boat && boat.on === 'water') boat.y += 0.04 * Math.sin(m * 2.1);
    // le pêcheur : à bord, puis il descend et repart à pied le long de la plage
    const tEnd = towEnd(P);
    if (boat && m < tEnd) fisher = boat.on === 'water' || p.k === 'tow2' ? {x:boat.x, z:boat.z, inBoat:true} : {x:boat.x + 1.3, z:boat.z + 0.5};
    else if (m >= tEnd) { const d = (m - tEnd) * V_WALK, a = [BOAT_SPOT[0] + 1.3, BOAT_SPOT[1]], L = Math.hypot(FISHER_TO[0] - a[0], FISHER_TO[1] - a[1]);
      if (d < L) fisher = {x:lerp(a[0], FISHER_TO[0], d / L), z:lerp(a[1], FISHER_TO[1], d / L), walk:true}; }
  }
  if (t) { out.tractors.push(t.tr); if (t.rake) out.rakes.push(t.rake); out.people.push({id:'driver', x:t.tr.x, z:t.tr.z, y:t.tr.y + 0.55, yaw:t.tr.yaw, inCab:true}); }
  if (boat) out.boats.push({...boat, color:'#2a5f9e', kind:'fishing'});
  if (fisher) out.people.push({id:'fisher', ...fisher, y:fisher.inBoat ? boat.y + 0.2 : groundY(fisher.x, fisher.z)});
  return out;
}

// ---------- n° 272 : la pétanque ----------
const END = [COURT.x0 + 1, COURT.x1 - 1], ZC = (COURT.z0 + COURT.z1) / 2; // cercles de lancer aux deux bouts
const ENTRY = [PROM_X1 - 0.5, 8];                                         // les joueurs arrivent par la promenade, côté est
export const THROW = 4, MEASURE = 6, BUB = READ_BUB; // BUB : src/lecture.js
const WALK_V = 0.4;
const clampCourt = (x, z) => [Math.max(COURT.x0 + 0.3, Math.min(COURT.x1 - 0.3, x)), Math.max(COURT.z0 + 0.3, Math.min(COURT.z1 - 0.3, z))];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// joueurs en attente derrière le cercle ; autour du cochonnet en fin de mène
const waitSpot = (i, n, mn) => [mn.from - mn.dir * (1.2 + (i % 2) * 0.5), ZC + (i - (n - 1) / 2) * 0.9];
const jackSpot = (i, n, mn) => [mn.jack[0] - mn.dir * (0.8 + (i % 2) * 0.4), mn.jack[1] + (i - (n - 1) / 2) * 0.8];

/** Partie tirée avec r : joueurs (retraités, ou une famille avec un enfant), mènes (cochonnet, boules, tirs), répliques. */
function planGame(r, family) {
  const n = family ? 3 : 2 + Math.floor(r() * 3), count = 2 + (r() < 0.35 ? 1 : 0), players = [];
  const SHIRTS = ['#3a7bd5', '#e8e2d0', '#c0392b', '#2e7d4f', '#f2c230', '#7a5a9a', '#ffffff', '#5a6a7a'];
  for (let i = 0; i < n; i++) {
    const kid = family && i === 2, old = !family;
    players.push({h:kid ? 28 + Math.floor(r() * 3) : 42 + Math.floor(r() * 5), shirt:SHIRTS[Math.floor(r() * SHIRTS.length)],
      pants:old ? ['#e8d3a0', '#5a5a6a', '#ffffff'][Math.floor(r() * 3)] : '#3a6fc0',
      hair:old ? (r() < 0.7 ? '#e8e8e8' : '#9a9a9a') : ['#3a2a1a', '#8a5a32', '#d9b36a'][Math.floor(r() * 3)],
      hat:old && r() < 0.6, glasses:old && r() < 0.6, dress:family && i === 1 && r() < 0.5, long:family && i === 1, kid});
  }
  const pick = (a) => a[Math.floor(r() * a.length)], say = () => pick(family && r() < 0.5 ? PHRASES.petanque_kids : PHRASES.petanque);
  const menes = [], says = [], nb = n === 2 ? 3 : 2;
  const sayAt = (t, who, text) => { if (!says.some((s) => Math.abs(s.t - t) < BUB + 1)) says.push({t, who, text}); };
  const arrive = dist(ENTRY, [END[0], ZC]) / WALK_V;
  let t = arrive;
  for (let k = 0; k < count; k++) {
    const dir = k % 2 ? -1 : 1, from = k % 2 ? END[1] : END[0], jack = clampCourt(from + dir * (6 + r() * 3), ZC + (r() - 0.5) * 2);
    const t0 = t + 3, throws = [], rest = []; // rest : position de chaque boule au repos, tirs compris
    for (let j = 0; j < n * nb; j++) {
      const who = j % n, tir = j > 1 && r() < 0.25, a = r() * PI * 2, d = 0.15 + r() * 1.3;
      let land = clampCourt(jack[0] + Math.cos(a) * d, jack[1] + Math.sin(a) * d * 0.6), hit = null, hitTo = null;
      if (tir) { hit = Math.floor(r() * rest.length); land = rest[hit]; hitTo = clampCourt(land[0] + dir * (1 + r() * 1.5), land[1] + (r() - 0.5) * 1.5); rest[hit] = hitTo; }
      throws.push({who, t:t0 + j * THROW, land, tir, hit, hitTo});
      rest.push(land);
    }
    const mn = {dir, from, jack, t, throws, jackBy:k ? Math.floor(r() * n) : 0, tEnd:t0 + n * nb * THROW + 2};
    mn.walk = dist([from, ZC], jack) / WALK_V;
    menes.push(mn);
    // répliques : avant un lancer, après un autre, en regardant le point
    if (r() < 0.7) { const j = 1 + Math.floor(r() * (throws.length - 1)); sayAt(throws[j].t - 1.5, (throws[j].who + 1) % n, say()); }
    if (r() < 0.8) { const j = Math.floor(r() * throws.length); sayAt(throws[j].t + 2.6, throws[j].who, say()); }
    sayAt(mn.tEnd + mn.walk + 0.5, Math.floor(r() * n), say());
    t = mn.tEnd + mn.walk + MEASURE;
    const next = k + 1 < count ? {dir:-dir, from:k % 2 ? END[0] : END[1]} : null;
    mn.move = Math.max(...players.map((_, i) => dist(jackSpot(i, n, mn), next ? waitSpot(i, n, next) : ENTRY))) / WALK_V;
    t += mn.move;
  }
  return {players, menes, says, arrive, dur:t, family};
}
const arcBall = (a, b, u, h, jack) => ({x:lerp(a[0], b[0], u), z:lerp(a[1], b[1], u), y:0.05 + h * 4 * u * (1 - u) + 0.85 * (1 - u) * (1 - u), jack});
/** Pose de la partie à la minute m : joueurs (bras levé pendant un lancer), boules et cochonnet, réplique en cours. */
export function petanquePose(it, m) {
  const out = empty(), n = it.players.length, M = it.menes;
  const k = M.findIndex((x, j) => j === M.length - 1 || m < M[j + 1].t), mn = M[k], next = M[k + 1];
  const tLook = mn.tEnd + mn.walk, tMove = tLook + MEASURE;
  let spots, walk = false, thrower = -1, arm = false;
  const between = (A, B, u) => it.players.map((_, i) => { const a = A(i), b = B(i); return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; });
  if (m < it.arrive) { spots = between(() => ENTRY, (i) => waitSpot(i, n, M[0]), m / it.arrive); walk = true; }
  else if (m < mn.tEnd) {
    const cur = mn.throws.find((th) => m >= th.t && m < th.t + 2.2), t0 = cur ? cur.t : mn.t;
    thrower = cur ? cur.who : m >= mn.t && m < mn.t + 2.5 ? mn.jackBy : -1;
    arm = thrower >= 0 && m < t0 + 1.2;
    spots = it.players.map((_, i) => (i === thrower ? [mn.from, ZC] : waitSpot(i, n, mn)));
  } else if (m < tLook) { spots = between((i) => waitSpot(i, n, mn), (i) => jackSpot(i, n, mn), (m - mn.tEnd) / mn.walk); walk = true; }
  else if (m < tMove) spots = it.players.map((_, i) => jackSpot(i, n, mn));
  else { spots = between((i) => jackSpot(i, n, mn), (i) => (next ? waitSpot(i, n, next) : ENTRY), clamp01((m - tMove) / mn.move)); walk = true; }
  // cochonnet et boules : en vol, au repos (un tir chasse la boule visée), ramassés en fin de mène
  if (m >= it.arrive && m < tMove - 1.5) {
    const start = [mn.from + mn.dir * 0.5, ZC];
    if (m >= mn.t + 1) out.boules.push(arcBall(start, mn.jack, clamp01((m - mn.t - 1) / 1.5), 1.2, true));
    const rest = [];
    for (const th of mn.throws) {
      if (m < th.t + 1) break;
      const u = clamp01((m - th.t - 1) / 1.6);
      if (u < 1) { out.boules.push(arcBall(start, th.land, u, th.tir ? 2.6 : 1.4, false)); rest.push(null); continue; }
      if (th.hit !== null) rest[th.hit] = th.hitTo;
      rest.push(th.land);
    }
    for (const p of rest) if (p) out.boules.push({x:p[0], z:p[1], y:0.05, jack:false});
  }
  out.people = it.players.map((_, i) => ({id:`p${i}`, x:spots[i][0], z:spots[i][1], y:0, walk, throwing:i === thrower && arm}));
  const s = it.says.find((q) => m >= q.t && m < q.t + BUB);
  if (s) out.say = {who:`p${s.who}`, text:s.text};
  return out;
}

/** Pose d'une animation de l'est à la minute m depuis son début. */
export function eastPose(it, m) {
  return it.sub === 'boat' ? boatPose(it, m) : it.sub === 'tractor' ? tractorPose(it, m) : petanquePose(it, m);
}

// ---------- planification ----------
const sunset = (day) => 22 - 1.25 * (day - 1) / 61; // comme sunsetHour (scene.js), sans dépendance circulaire
const slotOf = (t) => (t < 240 ? 0 : t < 480 ? 1 : 2);
const dryBetween = (w, a, b) => { for (let s = slotOf(a); s <= slotOf(Math.min(b, 719)); s++) if (w.slots[s]?.rain) return false; return true; };
/** Beau jour pour sortir un bateau : ni pluie ni jour gris. */
export const fineEast = (w) => !!w && !isGreyDay(w) && w.slots.every((s) => !s.rain);
/** Mer calme ou peu agitée. */
export const calmSea = (w) => !!w && ['calme', 'peu agitée'].includes(seaState(w).state);
const CARS = ['#c8ccd0', '#2a3a5a', '#8a2a2a', '#f0f0ea', '#3a5a3a', '#5a5f66'];
const HULLS = ['#c0392b', '#2a6fb5', '#f2c230', '#2e7d4f', '#f4f4f0'];

/**
 * Animations de l'est d'une journée, générateur propre (graine et jour) : [{n, kind:'east', sub, t, dur, …}].
 * n° 270 une à deux fois par beau jour, mer calme ou peu agitée ; n° 271 de temps en temps, sans pluie ;
 * n° 272 l'après-midi des jours sans pluie, souvent des retraités, parfois une famille.
 * La cale est prise chaque matin par le tracteur cribleur (n° 142, de 0 à SWEEP_END) : n° 270 et 271 partent après son retour.
 */
export function planEast(day, state) {
  const w = state.weather?.[day - 1];
  if (!w) return [];
  const r = createRng((((state.seed | 0) * 2246822519) ^ (day * 3266489917 + 270)) >>> 0), items = [], ramp = [];
  const dusk = (sunset(day) - 9) * 60 - 15;
  ramp.push([0, SWEEP_END]); // tracteur du matin (n° 142, catalog-beach.js) : la cale est à lui jusqu'à son retour
  const free = (a, b) => !ramp.some(([x, y]) => a < y + 5 && b > x - 5);
  // tracteur : ratisser en fin de journée (la plage se vide), ou tirer un bateau quand la cale est libre (après les bateaux)
  const tractor = r() < 0.35 ? {n:EAST_N.tractor, kind:'east', sub:'tractor', job:calmSea(w) && fineEast(w) && r() < 0.5 ? 'tow' : 'rake'} : null;
  const placeTractor = (t0, tMax) => {
    tractor.dur = Math.ceil(tractorDur(tractor));
    for (let k = 0; k < 8; k++) {
      const t = Math.round(t0 + k * 45); if (t > tMax) return;
      if (t + tractor.dur <= dusk && dryBetween(w, t, t + tractor.dur) && free(t, t + tractor.dur)) { tractor.t = t; items.push(tractor); ramp.push([t, t + tractor.dur]); return; }
    }
  };
  if (fineEast(w) && calmSea(w)) {
    const car = () => CARS[Math.floor(r() * CARS.length)], hull = () => HULLS[Math.floor(r() * HULLS.length)];
    const place = (it, t0, step, tMax) => { for (let t = Math.round(t0); t <= tMax; t += step) if (t + it.dur <= dusk && free(t, t + it.dur)) { it.t = t; items.push(it); ramp.push([t, t + it.dur]); return true; } return false; };
    const a = {n:EAST_N.boat, kind:'east', sub:'boat', dir:'in', car:car(), hull:hull()};
    a.dur = Math.ceil(boatDur(a));
    place(a, 20 + r() * 190, 25, 330);
    if (r() < 0.55) {
      const evening = r() < 0.6, b = {n:EAST_N.boat, kind:'east', sub:'boat', dir:evening ? 'out' : 'in', car:car(), hull:hull()};
      b.dur = Math.ceil(boatDur(b));
      if (evening) place(b, Math.min(dusk - b.dur, 430 + r() * 80), 20, dusk - b.dur); else place(b, 280 + r() * 60, 20, 420);
    }
  }
  if (tractor?.job === 'tow') placeTractor(SWEEP_END + 10 + r() * 200, 480);
  if (tractor?.job === 'rake') placeTractor(480 + r() * 40, 600);
  if (!w.slots[1].rain && !w.slots[2].rain && w.slots[1].temp >= 18 && r() < (isGreyDay(w) ? 0.25 : 0.75)) {
    const g = planGame(r, r() < 0.3), t = Math.round(300 + r() * 180);
    if (t + g.dur <= Math.min(dusk, 690)) items.push({n:EAST_N.petanque, kind:'east', sub:'petanque', t, ...g, dur:Math.ceil(g.dur)});
  }
  return items.sort((x, y) => x.t - y.t);
}
/** Le tracteur est-il parti à la minute donnée ? Le bateau de pêche est-il sur le sable ? Boules au repos sur le terrain ? */
export function eastIdle(items, minute) {
  const on = (it) => minute >= it.t && minute < it.t + it.dur;
  return {tractor:!items.some((it) => it.sub === 'tractor' && on(it)),
    fishingBoat:items.some((it) => it.sub === 'tractor' && it.job === 'tow' && minute >= it.t + it.dur),
    boules:!items.some((it) => it.sub === 'petanque' && on(it))};
}

// ---------- décor fixe ----------
const REDS = ['#9c4f46', '#984b43', '#a05349'];
const hashI = (i) => { const s = Math.sin(i * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };
/** Décor fixe de l'est (maillages, construits une fois par appel) : promenade et rue prolongées, cale, terre-plein,
 *  terrain de pétanque et banc. Grandes pièces découpées (au plus 20 m), car le moteur ne dessine pas une face dont un
 *  sommet est derrière la caméra. */
export function eastDecor(T) {
  const out = [], quad = (a, b, c, d, col) => ({verts:[a, b, c, d], faces:[{i:[0, 1, 2, 3], c:col}]});
  const box = (a, b, c, drop = []) => { const m = T.box(a, b, c); return drop.length ? {...m, faces:m.faces.filter((_, k) => !drop.includes(k))} : m; };
  const group = (parts) => { if (parts.length) out.push(T.merge(...parts)); };
  const grid = (xs, zs, y, col) => { const p = []; for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const c = col(i, j, xs[i], zs[j]); if (c) p.push(quad([xs[i], y, zs[j]], [xs[i + 1], y, zs[j]], [xs[i + 1], y, zs[j + 1]], [xs[i], y, zs[j + 1]], c)); } return p; };
  const steps = (a, b, s) => { const v = []; for (let x = a; x < b - 1e-9; x += s) v.push(x); v.push(b); return v; };
  // profilé extrudé de x0 à x1 (comme extrudeX de monde3d.js), faces d'extrémité au choix
  const extrude = (prof, x0, x1, c, ends = [true, true]) => { const n = prof.length, verts = [];
    prof.forEach(([z, y]) => verts.push([x0, y, z])); prof.forEach(([z, y]) => verts.push([x1, y, z]));
    const faces = []; if (ends[0]) faces.push({i:prof.map((_, k) => k), c}); if (ends[1]) faces.push({i:prof.map((_, k) => n + k).reverse(), c});
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; faces.push({i:[k, k2, n + k2, n + k], c}); } return {verts, faces}; };
  const slices = (x0, x1, w, f) => { const xs = steps(x0, x1, w); for (let i = 0; i < xs.length - 1; i++) out.push(f(xs[i], xs[i + 1], i, xs.length - 2)); };

  // promenade en enrobé rouge jusqu'au bout est (z de −2 à 10), bordure côté ville, rue prolongée (la colline derrière la
  // rue est celle de la ville, town.js) ; sol plat d'un seul tenant par matière (vu de loin en vol : jamais écarté comme un
  // petit objet) et marqué seam (vol du drone : dessiné d'abord, sans joint clair, fly-render.js)
  const flat = (parts) => { for (const q of parts) for (const f of q.faces) f.seam = true; group(parts); };
  flat(grid(steps(40, PROM_X1, 4), [-2, 2, 6, 10], 0, (i, j) => REDS[Math.floor(hashI(i * 7 + j) * 3)]));
  group(steps(40, 200, 20).slice(0, -1).map((a) => box([a, 0, -2.4], [Math.min(a + 20, 200), 0.15, -2], '#c9c3b3')));
  flat(steps(60, 200, 20).slice(0, -1).flatMap((a) => grid([a, a + 10, a + 20], [-14, -8, -2.4], 0, (i, j) => ((i + j) % 2 ? '#7b7f86' : '#777b82'))));
  // au-delà de la promenade : parking en enrobé gris, puis prairie, mur de la digue jusqu'au sable
  flat(grid([PROM_X1, 86], [-2, 4, 10], 0, () => '#85888d'));
  flat(grid(steps(86, 200, 19), [-2, 4, 10], 0, (i, j) => (j ? '#93a865' : '#8aa05e')));
  { const xs = steps(PROM_X1, 200, 20); group(xs.slice(0, -1).map((a, i) => extrude([[10.55, 0], [10.55, -2.5], [10, -2.5], [10, 0]], a, xs[i + 1], '#c9c1b1', [false, i === xs.length - 2]))); } // d'un seul tenant : gardé au loin en vol

  // mur de la digue et muret blanc jusqu'à la cale (comme monde3d.js, tronçons de 2 m)
  const PARW = [[10, 0], [10, 0.15], [10.55, 0.15], [10.55, -2.5], [10, -2.5]];
  { const p = [];
    for (const [a, b] of [[40, 42], [42, 44], [44, RAMP.x0 - RAMP.wall]]) {
      p.push(extrude(PARW, a, b, '#c9c1b1', [false, b === RAMP.x0 - RAMP.wall]));
      p.push(box([a, 0.15, 10.15], [a + 0.24, 1.05, 10.39], '#f6f6f2'), box([a + 0.02, 1.05, 10.17], [a + 0.22, 1.09, 10.37], '#ffffff'));
      for (const y of [0.55, 0.95]) p.push(box([a + 0.24, y, 10.24], [b, y + 0.06, 10.3], '#f6f6f2'));
    }
    const xe = RAMP.x0 - RAMP.wall; p.push(box([xe - 0.24, 0.15, 10.15], [xe, 1.05, 10.39], '#f6f6f2'));
    group(p); }

  // cale : dalles de béton de 2 m (algues vertes en bas), murets latéraux qui dépassent de 0,2 m (bordures)
  { const zs = steps(RAMP.z0, RAMP.z1, 2), surf = [], walls = [];
    for (let i = 0; i < zs.length - 1; i++) {
      const za = zs[i], zb = zs[i + 1], ya = rampY(za), yb = rampY(zb), low = za >= 22;
      // dalle en trois bandes, dont une strie antidérapante (pas de faces superposées : tri du peintre sûr)
      const col = low ? (i % 2 ? '#8f9a84' : '#96a08a') : (i % 2 ? '#b9b4a9' : '#c1bcb1');
      for (const [a, b, c] of [[za, za + 0.94, col], [za + 0.94, za + 1.06, low ? '#7f8a76' : '#a8a398'], [za + 1.06, zb, col]])
        surf.push(quad([RAMP.x0, rampY(a), a], [RAMP.x1, rampY(a), a], [RAMP.x1, rampY(b), b], [RAMP.x0, rampY(b), b], c));
      for (const [x0, x1] of [[RAMP.x0 - RAMP.wall, RAMP.x0], [RAMP.x1, RAMP.x1 + RAMP.wall]]) {
        const verts = [[x0, SAND_Y, za], [x1, SAND_Y, za], [x1, ya + 0.2, za], [x0, ya + 0.2, za], [x0, SAND_Y, zb], [x1, SAND_Y, zb], [x1, yb + 0.2, zb], [x0, yb + 0.2, zb],
          [(x0 + x1) / 2, (SAND_Y + ya) / 2, (za + zb) / 2]];
        const F = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7]];
        walls.push({verts, faces:F.filter((_, k) => (k !== 0 || i === 0) && (k !== 1 || i === zs.length - 2)).map((f, k) => ({i:f, c:f === F[4] ? '#d6d1c6' : '#c4bdb0', ci:8}))});
      }
    }
    group(surf); group(walls.filter((_, k) => k % 2 === 0)); group(walls.filter((_, k) => k % 2 === 1)); }

  // terre-plein : murs en pierre, sol stabilisé (sans le terrain), muret blanc sur les trois côtés
  { const p = [], xs = steps(PLAT.x0, PLAT.x1, 5.14);
    for (let i = 0; i < xs.length - 1; i++) p.push(box([xs[i], SAND_Y, WALL_Z], [xs[i + 1], 0, PLAT.z1], '#c4bcab', [0, 4, 5, ...(i ? [2] : []), ...(i < xs.length - 2 ? [3] : [])]));
    group(p);
    // sol découpé autour du terrain et du banc (petites dalles : tri du peintre sûr)
    const gx = [PLAT.x0, 53.15, COURT.x0, 60, BENCH.x0 - 0.1, BENCH.x1 + 0.1, 64, COURT.x1, 72, PLAT.x1], gz = [PLAT.z0, COURT.z0, COURT.z1, BENCH.z0 - 0.1, BENCH.z1 + 0.1, PLAT.z1];
    const under = (x, z) => (x >= COURT.x0 && x < COURT.x1 && z >= COURT.z0 && z < COURT.z1); // sous le banc : petite dalle de son emprise
    group(grid(gx, gz, 0, (i, j, x, z) => (under(x, z) ? null : (i + j) % 2 ? '#cdbf9c' : '#c9bb97')));
    const rail = [], post = (x, z) => rail.push(box([x - 0.12, 0, z - 0.12], [x + 0.12, 1.05, z + 0.12], '#f6f6f2'));
    const railX = (a, b, z) => { for (const y of [0.55, 0.95]) rail.push(box([a, y, z - 0.03], [b, y + 0.06, z + 0.03], '#f6f6f2')); };
    const railZ = (a, b, x) => { for (const y of [0.55, 0.95]) rail.push(box([x - 0.03, y, a], [x + 0.03, y + 0.06, b], '#f6f6f2')); };
    const zW = steps(10.3, PLAT.z1 - 0.2, 2.9), xF = steps(PLAT.x0 + 0.2, PLAT.x1 - 0.2, 3.2);
    for (let i = 0; i < zW.length; i++) { post(PLAT.x0 + 0.15, zW[i]); post(PLAT.x1 - 0.15, zW[i]); if (i) { railZ(zW[i - 1], zW[i], PLAT.x0 + 0.15); railZ(zW[i - 1], zW[i], PLAT.x1 - 0.15); } }
    for (let i = 0; i < xF.length; i++) { post(xF[i], PLAT.z1 - 0.15); if (i) railX(xF[i - 1], xF[i], PLAT.z1 - 0.15); }
    group(rail.slice(0, rail.length >> 1)); group(rail.slice(rail.length >> 1)); }

  // terrain de pétanque : sable clair, bordures en bois ; banc, poubelle et tamaris
  { const c = COURT, p = grid(steps(c.x0, c.x1, 4), [c.z0, c.z1], 0.012, (i) => (i % 2 ? '#eadfbd' : '#e6dab6')), wood = '#8a5a32';
    for (const [a, b] of [[c.x0, c.x0 + 4], [c.x0 + 4, c.x0 + 8], [c.x0 + 8, c.x1]]) { p.push(box([a, 0, c.z0 - 0.1], [b, 0.12, c.z0], wood), box([a, 0, c.z1], [b, 0.12, c.z1 + 0.1], wood)); }
    p.push(box([c.x0 - 0.1, 0, c.z0 - 0.1], [c.x0, 0.12, c.z1 + 0.1], wood), box([c.x1, 0, c.z0 - 0.1], [c.x1 + 0.1, 0.12, c.z1 + 0.1], wood));
    group(p);
    const b = BENCH, bench = [];
    for (let k = 0; k < 3; k++) bench.push(box([b.x0, 0.42, b.z0 + k * 0.15], [b.x1, 0.46, b.z0 + 0.12 + k * 0.15], wood));
    for (let k = 0; k < 3; k++) bench.push(box([b.x0, 0.55 + k * 0.13, b.z1 - 0.06], [b.x1, 0.64 + k * 0.13, b.z1 - 0.01], wood));
    for (const lx of [b.x0 + 0.15, b.x1 - 0.25]) bench.push(box([lx, 0, b.z0 + 0.05], [lx + 0.1, 0.42, b.z1 - 0.05], '#2b3a33'), box([lx, 0.42, b.z1 - 0.06], [lx + 0.1, 0.95, b.z1 - 0.01], '#2b3a33'));
    bench.push(box([b.x1 + 0.6, 0.05, b.z0], [b.x1 + 1.1, 0.85, b.z0 + 0.45], '#2e5e3e'), box([b.x1 + 0.56, 0.85, b.z0 - 0.04], [b.x1 + 1.14, 0.93, b.z0 + 0.49], '#24492f'));
    group(bench);
    group([box([72.3, 0, 18.3], [72.6, 1.8, 18.6], '#6b4a2e'), box([71.2, 1.6, 17.4], [73.7, 2.9, 19.6], '#5d7d4a'), box([71.7, 2.8, 17.8], [73.2, 3.6, 19.1], '#6a8a55')]);
  }
  return out;
}
