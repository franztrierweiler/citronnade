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
    if (HARD(it)) hard.push([it.t, it.t + it.dur]);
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

/** Chemin du soir : de derrière la table jusqu'au skate (la même que pour un tour), puis départ en skate vers la gauche. */
export const LEAVE_WALK = AROUND;
export const leaveLine = (toX) => [[SKATE_POS[0], SKATE_POS[2]], [SKATE_POS[0] - 0.6, RIDE_Z], [toX, RIDE_Z]];
export { along as alongPath, lenOf as pathLength };

// ---------- arrivée du matin (n° 273) : chaque jour à 9 h, stand plié ----------
export const ARRIVAL_N = 273;
// Beau temps : Camille arrive en skate de la gauche, casque sur la tête et sac au dos, pose skate et casque devant le bout
// de la table, contourne la table, puis déplie le stand (table, chaise, ardoise, verres). Pluie à 9 h : il arrive à pied par
// l'allée derrière le stand, ciré et parapluie, le skate sous le bras ; il le pose derrière la table, puis déplie le stand.
// Le stand reste fermé jusqu'à la fin de l'arrivée (fermeture {hold:true} : les passants arrivés attendent l'ouverture).
export const ARRIVE_X = -12;                    // départ hors champ, à gauche, sur la promenade
export const UNFOLD = 6;                        // déplier le stand (autant que le plier le soir)
export const MORNING_WALK = WALK_T / 1.6;       // le matin, il contourne la table d'un pas pressé
export const FOOT_V = 2 * SPEED;                // sous la pluie, il presse le pas
export const LANE_Z = 5.8;                      // allée derrière le stand
export const RAIN_SKATE_POS = [-2.4, 0, 4.85];  // jours de pluie : skate posé derrière la table, à côté de Camille
const SKATE_IN = [[ARRIVE_X, RIDE_Z], [SKATE_POS[0] - 0.6, RIDE_Z], [SKATE_POS[0], SKATE_POS[2]]];
const FOOT_IN = [[-11, LANE_Z], [CAM_POS[0], LANE_Z], [CAM_POS[0], CAM_POS[2]]];
/** Chemin du soir d'un jour de pluie : de derrière la table, par l'allée, vers la gauche. */
export const FOOT_OUT = (toX) => [[CAM_POS[0], CAM_POS[2]], [CAM_POS[0], LANE_Z], [toX, LANE_Z]];

/** Arrivée du jour : {foot (à pied sous la pluie), in (fin du trajet), gear (skate posé), walk (derrière la table), end (ouverture)}. */
export function arrivalOf(w) {
  const foot = !!w?.slots?.[0]?.rain;
  const tIn = lenOf(foot ? FOOT_IN : SKATE_IN) / (foot ? FOOT_V : RIDE_V), gear = tIn + HELM;
  const walk = foot ? gear : gear + MORNING_WALK;
  return {foot, in:tIn, gear, walk, end:walk + UNFOLD};
}
/** Fermeture du stand pendant l'arrivée (flow.js, strategies.js) : les passants arrivés avant l'ouverture l'attendent. */
export function arrivalClosure(w) {
  const to = Math.ceil(arrivalOf(w).end);
  return {from:0, to, hold:true, until:to};
}

/**
 * Pose de l'arrivée à la minute m (0 = 9 h) : {cam:{x, z, mode:'ride'|'walk'|'stand'|'unfold', dir, helmet, umbrella}|null,
 * folded (stand encore plié), skate (posé), helmet (posé)}. cam null : Camille est à sa table, stand ouvert.
 */
export function arrivalPose(a, m) {
  const skate = m >= a.in + HELM / 2, helmet = !a.foot && skate;
  if (m >= a.end) return {cam:null, folded:false, skate:true, helmet:!a.foot};
  if (m >= a.walk) return {cam:{x:CAM_POS[0], z:CAM_POS[2], mode:'unfold', dir:1, helmet:false, umbrella:false}, folded:m < a.walk + UNFOLD / 2, skate, helmet};
  if (m < a.in) {
    const path = a.foot ? FOOT_IN : SKATE_IN, p = along(path, lenOf(path) * m / a.in);
    return {cam:{x:p[0], z:p[1], mode:a.foot ? 'walk' : 'ride', dir:1, helmet:!a.foot, umbrella:a.foot}, folded:true, skate:false, helmet:false};
  }
  if (m < a.gear) { // il pose son skate et enlève son casque (ou ferme son parapluie)
    const at = a.foot ? CAM_POS : SKATE_POS;
    return {cam:{x:at[0], z:at[2], mode:'stand', dir:a.foot ? 1 : -1, helmet:!a.foot && !skate, umbrella:a.foot && !skate}, folded:true, skate, helmet};
  }
  const back = [...AROUND].reverse(), p = along(back, AROUND_LEN * (m - a.gear) / MORNING_WALK);
  return {cam:{x:p[0], z:p[1], mode:'walk', dir:-1, helmet:false, umbrella:false}, folded:true, skate, helmet};
}
