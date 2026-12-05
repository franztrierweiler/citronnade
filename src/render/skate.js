// Tour en skate (n° 'balade') : un beau jour, dans un creux sans client, Camille met son casque, prend son skate,
// roule quelques mètres sur la promenade, discute avec un passant (2 bulles), revient et repose skate et casque.
// Le reste du temps, skate et casque sont posés devant le stand, au bout de la table côté file.
// Pur et testé sous Node : générateur propre au jour (ventes et autres animations inchangées) ; anims.js dessine,
// main.js ferme le stand pendant le tour (fermeture {hold:true} : un client arrivé attend le retour de Camille).
import { readTime } from '../lecture.js';
import { createRng } from '../sim/rng.js';
import { isGreyDay } from '../sim/grey.js';
import { pickPhrase, PHRASES } from './phrases.js';
import { SPEED } from './scene.js';
import { LUNCH_FROM, LUNCH_TO } from './gestures.js';
import { CART_PARK, HITCH, INSTALL, PACK, BANDS, installStep, packStep, stepPos, yawTo, smooth } from './setup.js';

export const RIDE_N = 'balade';
export const CAM_POS = [-1.3, 0, 4.3];          // Camille derrière la table
export const SKATE_POS = [0.2, 0, 2.6];         // skate debout devant le bout de la table, côté file (bien vu de la caméra de jeu)
export const HELMET_POS = [-0.2, 0, 2.45];      // casque posé à côté
export const RIDE_Z = 2.3;                      // couloir de la promenade devant le stand et la file, côté ville
const AROUND = [[-1.3, 4.3], [0.85, 4.05], [0.85, 2.7], [SKATE_POS[0] + 0.3, 2.55]]; // il contourne la table par le bout côté file

// durées (minutes de jeu ; une minute de jeu ≈ 0,42 s) : tout le monde va à l'allure de la promenade, à l'écran
const AROUND_LEN0 = AROUND.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - AROUND[i][0], p[1] - AROUND[i][1]), 0);
export const WALK_T = AROUND_LEN0 / SPEED; // Camille marche jusqu'à son skate à la vitesse des promeneurs (environ 12 minutes)
export const HELM = 1;         // mettre (ou enlever) le casque
export const GEAR = WALK_T + HELM;         // aller jusqu'au skate et mettre le casque (ou l'inverse au retour)
export const HELMET_AT = (WALK_T + HELM / 2) / GEAR; // part de GEAR où le casque passe du sol à la tête
export const RIDE_V = 1.15;    // mètres par minute de jeu sur le skate : environ 2,8 m/s à l'écran, allure calme
export const RIDE_BUB = readTime(7); // durée d'une bulle pendant la discussion (facteur de lecture : src/lecture.js)
export const TALK = 2 * RIDE_BUB + 0.5;
export const MAX_DIST = 30;    // distance au stand au plus (m)
export const MIN_MIN = 55, MAX_MIN = 80; // durée du tour (départ du stand → retour derrière la table)
const OUT_MIN = 15, OUT_MAX = 20;    // longueur roulée à l'aller (m)
const WALK_IN = 9, WALK_OUT = 9;     // le passant marche 9 m avant et après la discussion
const FROM = 60, TO = 370;           // départ entre 10 h et 15 h 10 : retour avant la liste du soir (16 h 30) et ses panneaux
const GAP = 120;                     // minutes au moins entre deux départs
const WANT = [0.45, 0.92];           // tirage du nombre de tours voulus : 0, 1 ou 2 (environ un tour tous les 2 ou 3 beaux jours)
const PAD = 3;                       // marge autour des autres animations
export const QUIET = 15;             // aucun client attendu dans les 15 minutes après le départ
export const HOLD_MIN = 20;          // fermeture : les passants des 20 premières minutes attendent son retour, les suivants repartent
// Animations incompatibles avec un tour : livraison du matin ou express (n° 72), motards, fin de journée, plans rapprochés,
// repas de midi. Les visites attendent Camille, les remarques et ses petits gestes au stand sautent (anims.js : rideAdjust).
const HARD = (it) => it.n === 72 || it.kind === 'bikers' || it.kind === 'lunch' || it.n === 100 || it.zoom;

const lenOf = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
function along(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L && L > 0) return [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L];
    d -= L;
  }
  return pts[pts.length - 1];
}
const AROUND_LEN = lenOf(AROUND);
const rideLine = (x1) => [[SKATE_POS[0], SKATE_POS[2]], [SKATE_POS[0] + 0.6, RIDE_Z], [x1, RIDE_Z]];

/** Beau jour pour un tour : pas un jour gris, sans pluie, au moins 20 °C toute la journée. */
export const rideWeather = (w) => !!w && !isGreyDay(w) && w.slots.every((s) => !s.rain && s.temp >= 20);

/** Durées d'un tour qui fait demi-tour en x1 : {ride (aller), total (départ → retour derrière la table)}. */
export function rideTimes(x1) {
  const ride = lenOf(rideLine(x1)) / RIDE_V;
  return {ride, total:2 * GEAR + 2 * ride + TALK};
}
/** Distance au stand la plus grande du tour (m). */
export const rideDistance = (it) => Math.hypot(it.x1 - CAM_POS[0], RIDE_Z - CAM_POS[2]);

// Fenêtres interdites pendant tout le tour (hard), et conversations en cours au stand où il ne peut pas partir (talks).
function busyWindows(items, lunch, visit) {
  const hard = [], talks = [];
  for (const it of items) {
    if (it.kind === 'ride') continue;
    if (HARD(it) || it.g) hard.push([it.t, it.t + it.dur]); // visite de groupe (src/sim/groups.js) : Camille sert, pas de tour
    else if (it.steps) talks.push([it.t + visit, it.t + it.dur - visit]);
  }
  if (lunch) hard.push([lunch.t - 2, lunch.t + 20]); // repas de midi (gestures.js : 2 × 8 minutes de bouchées)
  else hard.push([LUNCH_FROM, LUNCH_TO + 20]);
  return {hard, talks};
}

/** Réplique du passant et réponse de Camille, tirées ensemble (phrases.js : balade_v et balade_c, même rang). */
export function ridePair(r, memo) {
  const v = pickPhrase('balade_v', r, {memo});
  return [{who:'v', text:v}, {who:'c', text:PHRASES.balade_c[PHRASES.balade_v.indexOf(v)]}];
}

/**
 * Tours en skate d'une journée : [{n, kind:'ride', t, dur, out, back, x1, kid, steps}] (au plus 2), triés.
 * out : départ de Camille (minute de jeu), back : retour derrière la table ; t et dur couvrent aussi le passant.
 * clients : buildClients(chronologie) ; items : autres animations du jour ; lunch : repas (planLunch).
 * Rien le jour 1, ni un jour sans beau temps, ni dans le parcours rapide (opts.off). opts.visit : marche d'un visiteur (anims.js).
 */
export function planRides(day, state, clients, items, lunch, opts = {}) {
  if (opts.off || day <= 1 || !rideWeather(state.weather[day - 1])) return [];
  const r = createRng(((state.seed | 0) * 6151 + day * 3571 + 41) >>> 0), memo = {};
  const u = r(), want = u < WANT[0] ? 0 : u < WANT[1] ? 1 : 2;
  const {hard, talks} = busyWindows(items, lunch, opts.visit ?? 12), out = [];
  // personne dans la file au départ, ni attendu dans les QUIET minutes ; ni livraison, ni motards, ni repas pendant le tour ;
  // pas de départ en pleine conversation avec un visiteur
  const freeAt = (a, b) => !clients.some((c) => c.arrive < a + QUIET && c.end > a - 1)
    && !hard.some(([x, y]) => a < y + PAD && b > x - PAD) && !talks.some(([x, y]) => a < y + PAD && a > x - PAD);
  for (let tries = 0; tries < 60 && out.length < want; tries++) {
    const len = OUT_MIN + r() * (OUT_MAX - OUT_MIN), x1 = Math.round((SKATE_POS[0] + 0.6 + len) * 10) / 10;
    const t0 = FROM + Math.floor(r() * (TO - FROM)), {ride, total} = rideTimes(x1);
    const kid = r() < 0.3, steps = ridePair(r, memo);
    if (total > MAX_MIN || total < MIN_MIN) continue;
    if (!freeAt(t0, t0 + total)) continue;
    if (out.some((o) => Math.abs(o.out - t0) < GAP)) continue;
    const talk = t0 + GEAR + ride, pre = WALK_IN / SPEED, post = WALK_OUT / SPEED;
    out.push({n:RIDE_N, kind:'ride', t:talk - pre, dur:pre + TALK + post, out:t0, back:t0 + total, x1, kid, steps});
  }
  return out.sort((a, b) => a.out - b.out);
}

/** Fermetures du stand pendant les tours (resimulate, flow.js) : HOLD_MIN minutes où les passants attendent le retour
 *  de Camille ({hold:true, until}), puis le reste du tour où ils repartent (motif 'away'), sans perte de réputation. */
export const rideClosures = (rides) => rides.flatMap((it) => {
  const from = Math.floor(it.out), back = Math.ceil(it.back), mid = Math.min(back, from + HOLD_MIN);
  return [{from, to:mid, hold:true, until:back}, ...(mid < back ? [{from:mid, to:back, ride:true}] : [])];
});

/** Minute où commence la discussion avec le passant. */
export const rideTalkAt = (it) => it.out + GEAR + rideTimes(it.x1).ride;

/** Tour en cours à la minute (Camille parti du stand), ou null. */
export const rideAt = (rides, minute) => rides.find((it) => minute >= it.out && minute < it.back) || null;

/**
 * Pose à la minute de jeu (absolue) : {cam:{x, z, mode:'stand'|'walk'|'ride'|'stop', dir, helmet}|null,
 * walker:{x, z, walk}|null, say:{who, text}|null, skate:bool (posé au sol), helmet:bool (posé au sol)}.
 * cam null : Camille est derrière sa table (le tour n'a pas commencé ou est fini).
 */
export function ridePose(it, minute) {
  const {ride} = rideTimes(it.x1), u = minute - it.out, line = rideLine(it.x1), L = lenOf(line);
  const tTalk = GEAR + ride, tBack = tTalk + TALK, tGear = tBack + ride, total = tGear + GEAR;
  let cam = null, skate = true, helmet = true, say = null;
  if (u >= 0 && u < total) {
    if (u < GEAR) { // il fait le tour de la table en marchant, puis met son casque
      const p = along(AROUND, AROUND_LEN * Math.min(1, u / WALK_T));
      helmet = u < GEAR * HELMET_AT;
      cam = {x:p[0], z:p[1], mode:u < WALK_T ? 'walk' : 'stand', dir:1, helmet:!helmet};
    } else if (u < tTalk) {
      const p = along(line, L * (u - GEAR) / ride); skate = false; helmet = false;
      cam = {x:p[0], z:p[1], mode:'ride', dir:1, helmet:true};
    } else if (u < tBack) {
      skate = false; helmet = false;
      cam = {x:it.x1, z:RIDE_Z, mode:'stop', dir:1, helmet:true};
      const k = Math.floor((u - tTalk - 0.5) / RIDE_BUB);
      if (u - tTalk >= 0.5 && it.steps[k]) say = it.steps[k];
    } else if (u < tGear) {
      const p = along(line, L * (1 - (u - tBack) / ride)); skate = false; helmet = false;
      cam = {x:p[0], z:p[1], mode:'ride', dir:-1, helmet:true};
    } else { // il repose skate et casque, puis revient derrière la table
      const v = u - tGear, k = v < HELM ? 0 : (v - HELM) / WALK_T;
      const p = along([...AROUND].reverse(), AROUND_LEN * k);
      cam = {x:p[0], z:p[1], mode:k === 0 ? 'stand' : 'walk', dir:-1, helmet:false};
    }
  }
  // le passant arrive en face, s'arrête pour discuter, puis continue son chemin
  const talk = it.out + tTalk, meet = it.x1 + 0.85, wz = RIDE_Z - 0.4; // côté ville : il passe devant le skate posé
  let walker = null;
  if (minute < talk) { const d = (talk - minute) * SPEED; if (d <= WALK_IN) walker = {x:meet + d, z:wz, walk:true}; }
  else if (minute < talk + TALK) walker = {x:meet, z:wz, walk:false};
  else { const d = (minute - talk - TALK) * SPEED; if (d <= WALK_OUT) walker = {x:meet - d, z:wz, walk:true}; }
  if (say && say.who === 'v' && !walker) say = null;
  return {cam, walker, say, skate, helmet};
}

/**
 * Skate et casque posés devant le stand à la minute : {skate, helmet} (booléens).
 * Le jour 1, ils apparaissent quand Camille arrive (arrive) ; le soir, ils disparaissent quand il les reprend (leave).
 */
export function gearAt(rides, minute, {arrive = -Infinity, leave = Infinity, leaveHelmet = leave} = {}) {
  if (minute < arrive) return {skate:false, helmet:false};
  const it = rideAt(rides, minute);
  const p = it ? ridePose(it, minute) : {skate:true, helmet:true};
  return {skate:p.skate && minute < leave, helmet:p.helmet && minute < leaveHelmet};
}

export { along as alongPath, lenOf as pathLength };

// ---------- matériel emporté : arrivée du matin (n° 273) et départ du soir (n° 100) ----------
// Camille ne laisse rien sur la digue la nuit : il arrive tôt en tirant sa remorque chargée, installe le stand
// (setup.js), et le soir le range dans la remorque avant de repartir avec. L'ouverture du stand ne change pas
// (openingOf : même minute qu'avant la remorque, donc mêmes ventes à graine égale) ; il part simplement plus tôt de chez lui.
// Beau temps : en skate par la promenade, casque sur la tête, la remorque derrière lui ; il pose skate et casque devant le
// bout de la table, contourne le stand en tirant la remorque et la gare derrière, à côté de sa place. Pluie à 9 h : à pied
// par l'allée, ciré et parapluie, le skate sous le bras, la remorque derrière lui. Le soir, chemin inverse.
export const ARRIVAL_N = 273;
export const ARRIVE_X = -12;                    // départ hors champ, à gauche, sur la promenade
export const UNFOLD = 6;                        // ancien dépliage du stand plié : sert seulement au calcul de l'ouverture
export const MORNING_WALK = WALK_T / 1.6;       // ancien tour de la table : idem
export const FOOT_V = 2 * SPEED;                // sous la pluie, il presse le pas
export const CART_V = 0.55;                     // à pied en tirant la remorque (environ 1,3 m/s à l'écran)
export const LANE_Z = 5.8;                      // allée derrière le stand
export const RAIN_SKATE_POS = [-2.4, 0, 4.85];  // jours de pluie : skate posé derrière la table, à côté de Camille
export const LEAVE_X = -16;                     // le soir, il s'en va à gauche, jusqu'ici
export const OUT_X = -12.5;                     // remorque comprise, il est hors de l'image de jeu passé ce point
const OLD_SKATE_IN = [[ARRIVE_X, RIDE_Z], [SKATE_POS[0] - 0.6, RIDE_Z], [SKATE_POS[0], SKATE_POS[2]]]; // d'avant la remorque (ouverture)
const SKATE_IN = [[ARRIVE_X, RIDE_Z], [SKATE_POS[0], RIDE_Z]]; // il s'arrête devant son skate : la remorque ne passe pas dessus
const OLD_FOOT_IN = [[-11, LANE_Z], [CAM_POS[0], LANE_Z], [CAM_POS[0], CAM_POS[2]]]; // trajet d'avant la remorque (ouverture)
const DROP = [CART_PARK[0] - HITCH, CART_PARK[2]];  // Camille lâche le timon ici, la remorque garée à sa droite
const SIDE_X = 0.85;                                // passage au bout de la table, côté file
const TABLE_IN = [[SKATE_POS[0], RIDE_Z], [SIDE_X + 0.1, RIDE_Z + 0.1], [SIDE_X + 0.1, CART_PARK[2]], DROP];
const FOOT_IN = [[-11, LANE_Z], [0.7, LANE_Z], [0.7, CART_PARK[2]], DROP];
const STEP = Math.hypot(DROP[0] - CAM_POS[0], DROP[1] - CAM_POS[2]); // de la remorque à sa place derrière la table
const back = (pts, d) => [pts[0][0] - d, pts[0][1]];  // point d'avance : la remorque part HITCH mètres derrière Camille

/** Minute d'ouverture du stand (inchangée depuis l'arrivée sans remorque : fermetures et ventes identiques). */
export function openingOf(foot) {
  return foot ? lenOf(OLD_FOOT_IN) / FOOT_V + HELM + UNFOLD : lenOf(OLD_SKATE_IN) / RIDE_V + HELM + MORNING_WALK + UNFOLD;
}
/**
 * Arrivée du jour : {foot, start (départ, avant 9 h : minute négative), in (fin du trajet en skate ou à pied), gear (skate
 * posé, casque enlevé ou parapluie fermé), walk (à sa place, début de l'installation), end (ouverture)}.
 */
export function arrivalOf(w) {
  const foot = !!w?.slots?.[0]?.rain, end = openingOf(foot), walk = end - INSTALL;
  const gear = walk - STEP / CART_V - (foot ? 0 : lenOf(TABLE_IN) / CART_V), tIn = gear - HELM;
  const start = tIn - (foot ? lenOf(FOOT_IN) / FOOT_V : lenOf(SKATE_IN) / RIDE_V);
  return {foot, start, in:tIn, gear, walk, end};
}
/** Fermeture du stand pendant l'arrivée (flow.js, strategies.js) : les passants arrivés avant l'ouverture l'attendent. */
export function arrivalClosure(w) {
  const to = Math.ceil(arrivalOf(w).end);
  return {from:0, to, hold:true, until:to};
}

/** Remorque garée derrière le stand (load : chargements à bord), timon au sol vers la gauche. */
export const parked = (load = 0) => ({x:CART_PARK[0], z:CART_PARK[2], yaw:Math.PI, load, hand:null});
// remorque tirée : à HITCH mètres derrière Camille sur son chemin, avant tournée vers lui
function towed(path, s0, load, hand) {
  const s = Math.min(s0, lenOf(path)), c = along(path, Math.max(0, s - HITCH)), p = along(path, s);
  return {x:c[0], z:c[1], yaw:yawTo(p[0] - c[0], p[1] - c[1]), load, hand:hand ?? [p[0], 0.42, p[1]]};
}
// pendant l'installation ou le rangement : Camille à sa table, ou en chemin vers la remorque
function stepCam(st) {
  if (st.away < 0.02) return null;
  const [x, z] = stepPos(CAM_POS, st.away);
  return {x, z, mode:'walk', dir:st.dir, helmet:false, umbrella:false, board:false, bag:false};
}

/**
 * Pose de l'arrivée à la minute m (0 = 9 h ; m < 0 avant l'affichage) : {cam:{x, z, mode:'ride'|'walk'|'stand', dir, helmet,
 * umbrella, board}|null, k (avancement du stand, 0 à 1), cart:{x, z, yaw, load, hand}, skate (posé), helmet (posé)}.
 * cam null : Camille à sa table (gestes habituels).
 */
export function arrivalPose(a, m) {
  const skate = m >= a.in + HELM / 2, helmet = !a.foot && skate;
  if (m >= a.end) return {cam:null, k:1, cart:parked(0), skate:true, helmet:!a.foot};
  if (m >= a.walk) { const st = installStep(m - a.walk); return {cam:stepCam(st), k:st.k, cart:parked(st.load), skate, helmet}; }
  const path = a.foot ? FOOT_IN : [...SKATE_IN, ...TABLE_IN.slice(1)], full = [back(path, HITCH), ...path];
  const lenTrip = lenOf(a.foot ? FOOT_IN : SKATE_IN), sDrop = lenOf(full);
  const cam = (x, z, mode, dir, extra = {}) => ({x, z, mode, dir, helmet:false, umbrella:false, board:false, bag:true, ...extra});
  if (m >= a.gear) { // dernier bout : la remorque garée, il va à sa place derrière la table (ou il la contourne d'abord)
    const walked = (m - a.gear) * CART_V, sWalk = sDrop - HITCH - lenTrip; // longueur du tour de la table, remorque tirée
    if (walked < sWalk) { const s = HITCH + lenTrip + walked, p = along(full, s); return {cam:cam(p[0], p[1], 'walk', p[0] < along(full, s - 0.05)[0] ? -1 : 1), k:0, cart:towed(full, s, BANDS), skate, helmet}; }
    const u = Math.min(1, (walked - sWalk) / STEP);
    return {cam:cam(DROP[0] + (CAM_POS[0] - DROP[0]) * u, DROP[1] + (CAM_POS[2] - DROP[1]) * u, 'walk', -1), k:0, cart:parked(BANDS), skate, helmet};
  }
  const s = HITCH + lenTrip * Math.max(0, m - a.start) / (a.in - a.start);
  if (m < a.in) {
    const p = along(full, s);
    return {cam:cam(p[0], p[1], a.foot ? 'walk' : 'ride', 1, {helmet:!a.foot, umbrella:a.foot, board:a.foot}), k:0, cart:towed(full, s, BANDS), skate:false, helmet:false};
  }
  // il pose son skate et enlève son casque (ou ferme son parapluie et pose son skate)
  const p = along(full, HITCH + lenTrip);
  return {cam:cam(p[0], p[1], 'stand', a.foot ? -1 : 1, {helmet:!a.foot && !skate, umbrella:a.foot && !skate, board:a.foot && !skate}), k:0,
    cart:towed(full, HITCH + lenTrip, BANDS), skate, helmet};
}

// ---------- départ du soir (n° 100) ----------
const HOOK = 0.75;                                  // il prend le timon (et retourne la remorque)
const GRAB = [CART_PARK[0] + HITCH, CART_PARK[2]];  // beau temps : il prend le timon côté droit, la remorque tournée vers la file
const W_SKATE = [[CAM_POS[0], CAM_POS[2]], [0.55, 4.3], GRAB];
const OUT_SKATE = [[CART_PARK[0], CART_PARK[2]], GRAB, [SIDE_X, 4.85], [SIDE_X, 2.75], [SKATE_POS[0], SKATE_POS[2]],
  [SKATE_POS[0] - 0.6, RIDE_Z], [LEAVE_X, RIDE_Z]];
const W_FOOT = [[CAM_POS[0], CAM_POS[2]], [RAIN_SKATE_POS[0] + 0.2, RAIN_SKATE_POS[2] - 0.1], DROP];
const OUT_FOOT = [[CART_PARK[0], CART_PARK[2]], DROP, [-2.6, LANE_Z], [LEAVE_X, LANE_Z]];
const S_SKATE = lenOf(OUT_SKATE.slice(0, 5));       // jusqu'au skate posé

/** Départ du soir : {foot, bub (« À demain ! »), pack (fin du rangement), hook (prise du timon), go (départ tiré),
 *  gear (beau temps : skate pris, casque mis), ride (départ en skate), gone (hors champ, remorque comprise)}, en minutes
 *  depuis la fermeture. */
export function departOf(foot, bub) {
  const pack = bub + PACK, hook = pack + lenOf(foot ? W_FOOT : W_SKATE) / CART_V, go = hook + HOOK;
  const off = OUT_X - LEAVE_X; // il sort de l'image avant le bout de son chemin
  if (foot) return {foot, bub, pack, hook, go, gear:go, ride:go, gone:go + (lenOf(OUT_FOOT) - off) / FOOT_V};
  const gear = go + (S_SKATE - HITCH) / CART_V, ride = gear + HELM;
  return {foot, bub, pack, hook, go, gear, ride, gone:ride + (lenOf(OUT_SKATE) - S_SKATE - off) / RIDE_V};
}
/**
 * Pose du départ à u minutes après la fermeture : mêmes champs que arrivalPose ; cam null pendant « À demain ! » et quand
 * il range à sa table ; après gone, Camille et la remorque sont hors champ (cam et cart à gauche, k = 0).
 * raining : parapluie ouvert s'il pleut encore (jours venus à pied).
 */
export function departPose(d, u, raining = false) {
  const cam = (x, z, mode, dir, extra = {}) => ({x, z, mode, dir, helmet:false, umbrella:false, board:false, bag:true, ...extra});
  const skate = d.foot ? u < d.pack + lenOf(W_FOOT.slice(0, 2)) / CART_V : u < d.gear;
  const helmet = !d.foot && u < d.gear + HELM / 2;
  if (u < d.bub) return {cam:null, k:1, cart:parked(0), skate, helmet};
  if (u < d.pack) { const st = packStep(u - d.bub); return {cam:stepCam(st), k:st.k, cart:parked(st.load), skate, helmet}; }
  const W = d.foot ? W_FOOT : W_SKATE, out = d.foot ? OUT_FOOT : OUT_SKATE;
  if (u < d.hook) {
    const s = (u - d.pack) * CART_V, p = along(W, s), q = along(W, s + 0.05);
    return {cam:cam(p[0], p[1], 'walk', q[0] < p[0] ? -1 : 1, {umbrella:d.foot && raining, board:d.foot && !skate}), k:0, cart:parked(BANDS), skate, helmet};
  }
  if (u < d.go) { // il prend le timon ; beau temps : il fait pivoter la remorque vers lui
    const g = d.foot ? DROP : GRAB, f = smooth((u - d.hook) / HOOK), yaw = d.foot ? Math.PI : Math.PI * (1 - f);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return {cam:cam(g[0], g[1], 'stand', d.foot ? -1 : -1, {umbrella:d.foot && raining, board:d.foot}), k:0,
      cart:{x:CART_PARK[0], z:CART_PARK[2], yaw, load:BANDS, hand:[CART_PARK[0] + HITCH * c, 0.42 * f + 0.03 * (1 - f), CART_PARK[2] - HITCH * s]}, skate, helmet};
  }
  const full = out;
  if (d.foot) {
    const s = HITCH + (u - d.go) * FOOT_V, p = along(full, s);
    return {cam:cam(p[0], p[1], 'walk', -1, {umbrella:raining, board:true}), k:0, cart:towed(full, s, BANDS), skate, helmet};
  }
  if (u < d.gear) { const s = HITCH + (u - d.go) * CART_V, p = along(full, s), q = along(full, s + 0.05);
    return {cam:cam(p[0], p[1], 'walk', q[0] < p[0] ? -1 : 1), k:0, cart:towed(full, s, BANDS), skate, helmet}; }
  if (u < d.ride) { const p = along(full, S_SKATE); // il prend son skate et met son casque
    return {cam:cam(p[0], p[1], 'stand', -1, {helmet:u >= d.gear + HELM / 2}), k:0, cart:towed(full, S_SKATE, BANDS), skate, helmet}; }
  const s = S_SKATE + (u - d.ride) * RIDE_V, p = along(full, s);
  return {cam:cam(p[0], p[1], 'ride', -1, {helmet:true}), k:0, cart:towed(full, s, BANDS, [p[0], 0.5, p[1]]), skate, helmet};
}
/** Vitesse de l'horloge pendant le départ du soir (u minutes après la fermeture) : temps normal jusqu'à ce que Camille
 *  et sa remorque aient quitté l'image (gestes doux), null ensuite (nuit accélérée habituelle). */
export const departSpeed = (d, u) => (u >= 0 && u < d.gone ? 1 : null);
