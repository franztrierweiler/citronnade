// Camille avec des poses de bras (CDC § 16, « Camille travaille sans arrêt ») : copie du sprite camille() de
// src/engine/personnages.js (garçon de 8 ans, cheveux châtains mi-longs, t-shirt jaune à logo rouge, short en jean,
// baskets rouges), bras à deux segments placés par cinématique inverse (ik, gestures.js), objets tenus en main.
// Entre deux gestes, les mains passent de la fin du geste précédent à la nouvelle pose en TRANS minutes de jeu (0,35 s
// réelle), en accélérant puis en ralentissant, le long d'un arc ; au repos, Camille respire (épaules et tête).
// Lit les globaux des moteurs (poly, P, rrect, ell, shade, face) à l'appel.
import { ik } from './gestures.js';

const SK = '#f2c7a5', HAIR = '#8a5a32', SHIRT = '#f2c230', L1 = 3.9, L2 = 3.8;
// la table est à droite de Camille et un peu devant lui dans la vue de jeu : plateau à la hauteur T
const T = -15.5, DX = 3.5;
// transition entre deux gestes : TRANS minutes de jeu (0,35 s réelle), jusqu'à TRANS_MAX quand la main va loin
export const TRANS = 0.85, TRANS_MAX = 2;
// stands hauts (table de luxe, belle table, triporteur) : Camille monte sur une caisse cachée derrière le comptoir, pour que
// ses gestes restent au-dessus du plateau ; gardé d'un appel à l'autre (le téléphone se dessine sans geste planifié)
const LIFT = [0, 0, 4, 5, 5.5, 7];
let lift = 0;
const JUICE = '#f7e36a', GLASS = '#dff1fb', GLASS_EDGE = '#8fbad6', GOLD = '#d4af37';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (k, a, b) => clamp01((k - a) / (b - a));
const smooth = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
// accélération puis ralentissement, vitesse et accélération nulles aux deux bouts
export const ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);
// de a à b le long d'un arc : la main monte un peu en chemin (lift : flèche rapportée à la distance)
// sg (±1) : la main s'écarte sur le côté du chemin (celui opposé à l'épaule, choisi au départ) au lieu de monter
// q = bend(...) : côté et flèche absolue, mesurés une fois au départ (la cible peut bouger en chemin)
const arc = (a, b, u, lift = 0.25, sg = 0, q = null) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), h = (q ? Math.min(q.h, d) : lift * d) * Math.sin(Math.PI * u);
  if (q) sg = q.sg;
  const x = a[0] + dx * u, y = a[1] + dy * u;
  if (!sg || d < 1e-9) return [x, y - h];
  return [x - dy / d * h * sg, y + dx / d * h * sg];
};
// côté du chemin de a à b opposé à l'épaule s, et flèche (rapportée à la distance) qui garde la main à CLEAR de l'épaule
function bend(a, b, s) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-9;
  const off = (-dy * (a[0] + dx / 2 - s[0]) + dx * (a[1] + dy / 2 - s[1])) / d;
  // flèche nécessaire là où le chemin passe au plus près de l'épaule
  const at = Math.max(0.15, Math.min(0.85, ((s[0] - a[0]) * dx + (s[1] - a[1]) * dy) / (d * d)));
  const lift = Math.min(1.2, Math.max(0.25, (CLEAR - Math.abs(off)) / (d * Math.sin(Math.PI * at))));
  return {sg:off >= 0 ? 1 : -1, lift, h:lift * d};
}
const CLEAR = 5;
const bezier = (a, c, b, u) => { const v = 1 - u; return [v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]]; };
// point de contrôle d'une transition de a à b (courbe de Bézier) : la main monte un peu en chemin, et passe à CLEAR au moins
// de l'épaule s quand le trajet direct en approche
function detour(a, b, s) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d2 = dx * dx + dy * dy || 1e-9, d = Math.sqrt(d2);
  const at = clamp01(((s[0] - a[0]) * dx + (s[1] - a[1]) * dy) / d2), cx = a[0] + dx * at, cy = a[1] + dy * at;
  const ox = cx - s[0], oy = cy - s[1], off = Math.hypot(ox, oy);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (off >= CLEAR) return [mid[0], mid[1] - 0.3 * d]; // un arc : la main monte un peu
  // le milieu de la courbe passe par W, à CLEAR de l'épaule, du côté où passe déjà le trajet direct
  const nx = off > 1e-6 ? ox / off : -dy / d, ny = off > 1e-6 ? oy / off : dx / d, W = [s[0] + nx * CLEAR, s[1] + ny * CLEAR];
  return [2 * W[0] - mid[0], 2 * W[1] - mid[1]];
}
// chemins des mains pendant un geste : arc qui contourne l'épaule (au repos) de la main
const SL0 = [-3.6, -20.9], SR0 = [3.6, -20.9];
const arcR = (a, b, u) => { const q = bend(a, b, SR0); return arc(a, b, u, q.lift, q.sg); };
const arcL = (a, b, u) => { const q = bend(a, b, SL0); return arc(a, b, u, q.lift, q.sg); };
// gestes amples : ils commencent une fois la transition depuis le geste précédent finie (o.dur : durée du geste)
const afterLead = (k, o) => seg(k, o.dur ? Math.min(0.45, TRANS_MAX / o.dur) : 0.35, 1);
// de la table au visage : la main droite monte devant la poitrine (courbe de Bézier), loin de son épaule
const chest = (a, b, u) => bezier(a, [-3, -20], b, u);
// respiration : les épaules et la tête montent et descendent doucement (période de 3 s réelles environ)
export const breath = (m) => 0.22 * Math.sin(m * 0.9);
// aller (de 0 à a), tenue, retour (de b à 1) : 0 → 1 → 0
const outBack = (k, a, b) => smooth(seg(k, 0, a)) * (1 - smooth(seg(k, b, 1)));

// objets : {p: sorte, x, y, on?: 'L'|'R' (x, y relatifs à la main), under?: posé sur la table (dessiné sous les bras), ...}
const at = (p, x, y, o = {}) => ({p, x, y, ...o});
const inR = (p, x, y, o = {}) => ({p, x, y, on:'R', ...o});
const inL = (p, x, y, o = {}) => ({p, x, y, on:'L', ...o});
const onTable = (p, x, y, o = {}) => ({p, x, y, under:true, ...o});
const REST_L = [0.4, T + 0.1];

// cibles des mains {L, R}, objets, et drapeaux (back : de dos ; down : tête baissée ; cap : casquette sur la tête)
function rawTargets(pose, k, m, o = {}) {
  const s = Math.sin, item = o.item === 'glass' ? 'glass' : 'cup', qty = o.qty || 1;
  switch (pose) {
    // ---------- service ----------
    case 'pour': { // verse la citronnade du pichet dans le gobelet ou le verre
      const tilt = outBack(k, 0.25, 0.8), R = [7.6 + 0.5 * tilt, T - 4.4 - 0.8 * tilt];
      const props = [onTable(item, 2.6, T, {fill:seg(k, 0.3, 0.8)}), inR('pitcher', 0, 0, {a:-0.8 * tilt, fill:0.75 - 0.25 * k, pour:tilt > 0.6})];
      if (qty > 1) props.unshift(onTable(item, 0.8, T, {fill:1}));
      return {L:[1.7, T - 1.3], R, props}; }
    case 'ice': { // ajoute des glaçons, pris dans le seau
      const u = (k * 2) % 1, n = Math.floor(k * 2) + (u > 0.55 ? 1 : 0);
      const up = [3.0, T - 4.2], R = u < 0.4 ? arcR([6.8, T - 1.4], up, smooth(u / 0.4)) : u < 0.55 ? up : arcR(up, [6.8, T - 1.4], smooth((u - 0.55) / 0.45));
      const props = [onTable('bucket', 6.9, T), onTable(item, 2.6, T, {fill:1, ice:n})];
      if (u < 0.42) props.push(inR('cube', 0, 0.7));
      else if (u < 0.55) props.push(at('cube', 2.8, T - 3.5 + 2 * seg(u, 0.42, 0.55)));
      return {L:[1.7, T - 1.3], R, props}; }
    case 'give': { // tend le verre au client ; plusieurs verres : sur un plateau
      const ext = smooth(seg(k, 0, 0.4)), back = smooth(seg(k, 0.75, 1)), full = k < 0.75;
      const R = arcR(arcR([3.4, T - 1.2], [9.2, T - 2.8], ext), [5, T - 0.6], back);
      if (qty > 1) {
        const L = arcL(arcL([1.4, T - 1], [3.6, T - 2.6], ext), REST_L, back);
        return {L, R, props:[at('tray', 0, 0, {full:full ? Math.min(3, qty) : 0, item})]}; }
      return {L:REST_L, R, props:full ? [inR(item, 0, 1.1, {fill:1})] : []}; }
    case 'coin': { // prend la pièce et la met dans la caisse
      const ext = smooth(seg(k, 0, 0.35)), ret = smooth(seg(k, 0.45, 0.8));
      const R = arcR(arcR([4.6, T - 1.2], [9.2, T - 2.6], ext), [4.6, T - 1.8], ret), props = [onTable('box', 4.6, T)];
      if (k > 0.3 && k < 0.82) props.push(inR('coin', 0, -0.6));
      else if (k >= 0.82 && k < 0.92) props.push(at('coin', 4.6, T - 1.8 + 1.4 * seg(k, 0.82, 0.92)));
      return {L:REST_L, R, props}; }
    case 'change': { // prend la pièce, puis rend la monnaie
      if (k < 0.5) return rawTargets('coin', k * 2, m, o);
      const u = (k - 0.5) * 2, out = smooth(seg(u, 0.2, 0.6)), back = smooth(seg(u, 0.7, 1));
      const R = arcR(arcR([4.6, T - 1.8], [9.2, T - 2.6], out), [5, T - 0.6], back), props = [onTable('box', 4.6, T)];
      if (u > 0.12 && u < 0.68) props.push(inR('coin', -0.3, -0.6), inR('coin', 0.4, -0.4));
      return {L:REST_L, R, props}; }
    case 'card': { // tend le terminal de paiement ; le client pose sa carte : bip, écran vert
      const e = outBack(k, 0.3, 0.78), R = arcR([5.2, T - 1.1], [8.8, T - 3.4], e);
      return {L:REST_L, R, props:[inR('tpe', 0, -1.5, {waves:k > 0.3 && k < 0.62 ? (m * 4) % 1 : -1, ok:k > 0.55})]}; }
    case 'qr': { // montre le QR code ; le client le scanne avec son téléphone
      const e = outBack(k, 0.3, 0.82), R = arcR([4.6, T - 1.2], [8.0, T - 4.4], e), props = [inR('qr', 0, -2)];
      if (k > 0.55 && k < 0.85) props.push(inR('check', 1.9, -4.2));
      return {L:REST_L, R, props}; }
    // ---------- pressage, selon la presse ----------
    case 'press': { // presse un citron sur le presse-agrume
      const a = m * 3.3, R = [4.6 + 0.7 * Math.cos(a), T - 1.6 + 0.3 * s(a)];
      return {L:[2.6, T - 0.5], R, props:[onTable('reamer', 4.6, T), inR('lemonHalf', 0, 0.55)]}; }
    case 'crank': { // tourne la manivelle à toute vitesse
      const a = m * 6, c = [6.8, T - 3.0], R = [c[0] + 1.5 * Math.cos(a), c[1] + 1.5 * s(a)];
      return {L:[4.4, T - 4.9], R, props:[onTable('crankPress', 5.2, T, {a, m})]}; }
    case 'lever': { // tire le levier de la presse à colonne
      const u = (m * 0.45) % 1, down = u < 0.65 ? smooth(u / 0.65) : 1 - smooth((u - 0.65) / 0.35);
      const th = -0.55 + 1.0 * down, piv = [3.6, T - 9], R = [piv[0] + 4.4 * Math.cos(th), piv[1] + 4.4 * s(th)];
      return {L:[1.6, T - 0.2], R, props:[onTable('leverPress', 4.6, T, {th, down, m})]}; }
    case 'electric': { // appuie le demi-citron sur le cône du presse-agrume électrique
      const R = [4.6 + 0.08 * s(m * 40), T - 3.6 + 0.08 * s(m * 31)];
      return {L:[2.3, T - 1.3], R, props:[onTable('juicer', 4.6, T, {m}), inR('lemonHalf', 0, 0.55)]}; }
    case 'fill': { // remplit le pichet avec le jus pressé
      const tilt = outBack(k, 0.2, 0.85), R = [6.4 + 0.6 * tilt, T - 6.0 - 0.8 * tilt];
      return {L:[0.6, T - 2.4], R, props:[onTable('pitcherStand', 2.4, T, {fill:0.25 + 0.6 * k}), inR('jug', 0, 0, {a:-0.8 * tilt, pour:tilt > 0.6})]}; }
    // ---------- entre deux clients, et pauses ----------
    case 'wipe': { const R = [3 + 2.2 * s(m * 2.6), T + 0.2 - 0.25 * Math.cos(m * 5.2)]; return {L:[-0.1, T], R, props:[inR('cloth', 0, 0.3)]}; }
    case 'brow': { // jour du Tour de France (n° 290) : il s'essuie le front du revers de la main, son torchon à la main, puis souffle
      const q = afterLead(k, o), up = outBack(q, 0.25, 0.8), swipe = smooth(seg(q, 0.3, 0.7));
      const R = chest([5.6, T - 0.6], [2.6 - 2.8 * swipe, -29.4 + 0.5 * Math.sin(swipe * Math.PI)], up);
      return {L:[-1.6, -14.6], R, props:[inR('cloth', 0, 0.3)]}; }
    case 'align': { // aligne les verres, la pyramide en bout de table
      const d = 0.5 - 0.5 * Math.cos(m * 3), lift = 0.8 * s(Math.PI * d), L = [0.6 + 1.2 * d, T - 0.4 - lift], R = [4.8 + 1.2 * d, T - 0.4 - lift];
      return {L, R, props:[onTable('pyramid', 8.2, T), inL('cup', 0, 1.0, {fill:0}), inR('cup', 0, 1.0, {fill:0})]}; }
    case 'count': { // compte la caisse : les pièces s'empilent en petites tours
      const R = arcR([2.9, T - 1.4], [6.2, T - 2.4], 0.5 - 0.5 * Math.cos(m * 3.6));
      return {L:[1.2, T - 0.6], R, props:[onTable('box', 2.8, T), onTable('towers', 5.2, T, {n:1 + Math.floor(k * 4)}), inR('coin', 0, -0.6)]}; }
    case 'wave': { // fait signe aux passants
      const w = s(m * 4); return {L:REST_L, R:[5.6 + 1.1 * w, -31 + 0.25 * w * w], props:[]}; }
    case 'drink': { // boit un peu d'eau à la bouteille
      const q = afterLead(k, o), up = smooth(seg(q, 0, 0.3)) * (1 - smooth(seg(q, 0.6, 0.9))), R = chest([5.6, T - 0.6], [2.0, -24.6], up);
      return {L:REST_L, R, props:[inR('bottle', 0, 0, {a:-2.0 * up})]}; }
    case 'sea': return {L:[-4.2, -12.8], R:[4.2, -12.8], props:[], back:true};
    case 'stretch': { const u = 0.5 + 0.5 * s(m * 1.5); return {L:[-4.5 - 3 * (1 - u), -31 + 8 * (1 - u)], R:[4.5 + 3 * (1 - u), -31 + 8 * (1 - u)], props:[]}; }
    case 'cap': { // prend sa casquette sur la table, la met, la rajuste, puis la repose
      const q = afterLead(k, o), put = smooth(seg(q, 0, 0.3)) * (1 - smooth(seg(q, 0.7, 1))), fix = smooth(seg(q, 0.25, 0.4)) * (1 - smooth(seg(q, 0.6, 0.75)));
      const w = s(m * 3.5), R = chest([5.6, T - 0.4], [1.4, -30.4], put), L = [REST_L[0] - 0.6 * fix, REST_L[1] - 0.4 * fix];
      R[0] += fix * (0.2 + 0.7 * w); R[1] += fix * 0.2;
      if (q < 0.3 || q >= 0.7) return {L, R, props:[inR('capHand', 0, -0.3)]};
      return {L, R, props:[], cap:0.25 * w * fix}; }
    case 'eat': {
      const bite = 0.5 - 0.5 * Math.cos(m * 2), R = [1.3 - 0.5 * bite, -21.5 - 4.5 * bite];
      if (o.food === 'pasta') return {L:[1.9, T - 1], R:[R[0] + 0.5, R[1]], props:[onTable('bowl', 2.3, T - 1), inR('fork', 0, 0)]};
      return {L:[0.3, T], R, props:[inR('sandwich', 0, -0.4)]}; }
    case 'phone': return {L:[-0.9, -22.6], R:[0.9, -22.8], props:[inR('phone', -0.9, -0.8), at('chat', 5.2, -33.5)], down:true};
    // ---------- tour en skate (skate.js) ----------
    case 'skate': { const w = 0.7 * s(m * 3); return {L:[-9.4, -19.4 + w], R:[9.4, -19.4 - w], props:[]}; } // bras écartés, en équilibre
    case 'walk': { const w = 1.3 * s(m * 12); return {L:[-4.6 + w, -14.3], R:[4.6 + w, -14.3], props:[]}; }
    case 'chat': return {L:[-4.6, -14.3], R:[6.6 + 0.6 * s(m * 3), -20.5 - 0.2 * (1 - Math.cos(m * 6))], props:[]}; // il parle en faisant des gestes
    // ---------- service regroupé (ventes rapprochées) : verser, tendre le verre, encaisser d'un seul mouvement ----------
    case 'serve': {
      const steps = o.steps || ['pour', 'give', 'coin'], w = steps.map((p) => SERVE_W[p] || 1), tot = w.reduce((a, b) => a + b, 0);
      let i = 0, acc = 0;
      while (i < steps.length - 1 && k * tot >= acc + w[i]) acc += w[i++];
      const kk = clamp01((k * tot - acc) / w[i]), sub = (j, u) => { const [a, b] = SERVE_SPAN[steps[j]] || [0, 1]; return rawTargets(steps[j], a + (b - a) * u, m, o); };
      const cur = sub(i, kk);
      if (i === 0 || kk >= SERVE_X) return cur;
      const prev = sub(i - 1, 1), u = ease(kk / SERVE_X), c0 = sub(i, 0); // enchaînement : d'une étape à l'autre en arc
      const bL = bend(prev.L, c0.L, SL0), bR = bend(prev.R, c0.R, SR0);
      return {...cur, L:arc(prev.L, cur.L, u, 0, 0, bL), R:arc(prev.R, cur.R, u, 0, 0, bR), props:u < 0.5 ? prev.props : cur.props}; }
    default: return {L:[0.5 + 0.2 * s(m * 0.8), T + 0.2], R:[6.5 + 0.3 * s(m * 0.6), T - 0.18 * (1 - Math.cos(m * 2.2))], props:[]}; // 'ready' : pianote sur la table
  }
}

// geste regroupé « servir » : poids des étapes, part de chaque geste gardée (sans le retour de la main entre deux étapes),
// part de l'étape consacrée à l'enchaînement
const SERVE_W = {pour:1, ice:0.8, give:1, coin:0.9, change:1.1, card:1, qr:1};
const SERVE_SPAN = {give:[0, 0.72], coin:[0.3, 1], change:[0.15, 1], card:[0.25, 1], qr:[0.25, 1]};
const SERVE_X = 0.4;

/** Mains et objets d'un geste (repère du sprite) ; from = geste précédent {pose, food, item, qty, steps, dur?, from?},
 *  since = minutes depuis son début : les mains passent en douceur (ease, arc) de la fin du geste précédent à celui-ci,
 *  en TRANS minutes. Geste précédent trop court pour avoir fini sa propre transition : on part d'où il en était. */
export function poseTargets(pose, k, m, o = {}, from = null, since = Infinity) {
  const t = rawTargets(pose, k, m, o);
  if (!from || since >= TRANS_MAX) return t; // même geste pour un autre client : la main repart aussi de la fin du précédent
  const start = (mm) => (from.from && from.dur < TRANS_MAX ? poseTargets(from.pose, 1, mm, from, from.from, from.dur) : rawTargets(from.pose, 1, mm, from));
  // durée selon le chemin à parcourir, mesuré au début de la transition
  const m0 = m - since, a0 = start(m0), b0 = rawTargets(pose, 0, m0, o), [s0L, s0R] = shoulders(m0);
  const far = Math.max(Math.hypot(b0.L[0] - a0.L[0], b0.L[1] - a0.L[1]), Math.hypot(b0.R[0] - a0.R[0], b0.R[1] - a0.R[1]));
  const len = Math.min(TRANS_MAX, TRANS + 0.1 * Math.max(0, far - 4));
  if (since >= len) return t;
  const p = start(m), u = ease(clamp01(since / len)), cL = detour(a0.L, b0.L, s0L), cR = detour(a0.R, b0.R, s0R);
  return {...t, L:bezier(p.L, cL, t.L, u), R:bezier(p.R, cR, t.R, u), back:u < 0.5 ? p.back : t.back, down:u < 0.5 ? p.down : t.down};
}

// lissage : les mains suivent la moyenne pondérée (triangle) de leurs cibles sur les SMOOTH_W dernières minutes de jeu ;
// un mouvement trop vif ou un raccord sec devient une courbe douce (retard d'une demi-fenêtre, 0,12 s réelle)
export const SMOOTH_W = 0.6;
const SMOOTH_N = 9;
// cibles des mains du geste gs à la minute mm (mm ≤ fin du geste), geste précédent compris (gs.from)
function targetsAt(gs, o, mm) {
  const since = mm - gs.t0;
  if (since >= 0 || !gs.from) return poseTargets(gs.pose, clamp01(since / (gs.t1 - gs.t0)), mm, {...o, dur:gs.t1 - gs.t0}, gs.from, Math.max(0, since));
  const f = gs.from, d = f.dur || 1;
  return poseTargets(f.pose, clamp01(1 + since / d), mm, f, f.from, Math.max(0, d + since));
}
/** Mains lissées {L, R} du geste gs = gestureAt(...) à la minute m ; o = {food, item, qty, steps}. */
export function smoothHands(gs, m, o = gs) {
  let L0 = 0, L1_ = 0, R0 = 0, R1 = 0, W = 0;
  for (let j = 0; j < SMOOTH_N; j++) {
    const v = j / (SMOOTH_N - 1), w = 1 - Math.abs(2 * v - 1) + 0.1, t = targetsAt(gs, o, m - v * SMOOTH_W);
    L0 += w * t.L[0]; L1_ += w * t.L[1]; R0 += w * t.R[0]; R1 += w * t.R[1]; W += w;
  }
  return {L:[L0 / W, L1_ / W], R:[R0 / W, R1 / W]};
}

const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
function line(g, x0, y0, x1, y1, w, c) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }

// gobelet (rouge et blanc) ou verre, posé par le fond en (x, y)
function cup(g, x, y, fill = 1, ice = 0, sc = 1) {
  const w = 1.1 * sc, h = 2.8 * sc;
  poly(g, [[x - w, y - h], [x + w, y - h], [x + 0.75 * w, y], [x - 0.75 * w, y]], '#ffffff');
  P(g, x - 0.95 * w, y - 0.55 * h, 1.9 * w, 0.35 * sc + 0.2, '#e23b2e');
  if (fill > 0.15) ell(g, x, y - h + 0.15, w * 0.9, 0.35 * sc, JUICE);
  for (let i = 0; i < Math.min(ice, 3); i++) iceCube(g, x - 0.5 + i * 0.5, y - h - 0.1 - (i % 2) * 0.3, 0.55);
}
function glass(g, x, y, fill = 1, ice = 0) {
  const w = 0.95, h = 3.1;
  rrect(g, x - w, y - h, 2 * w, h, 0.25, GLASS);
  if (fill > 0) P(g, x - w + 0.2, y - 0.2 - (h - 0.5) * fill, 2 * w - 0.4, (h - 0.5) * fill, JUICE);
  for (let i = 0; i < Math.min(ice, 3); i++) iceCube(g, x - 0.4 + (i % 2) * 0.7, y - h + 0.7 + i * 0.5, 0.55);
  P(g, x - w + 0.25, y - h + 0.3, 0.25, h - 0.7, '#ffffff');
  g.strokeStyle = GLASS_EDGE; g.lineWidth = 0.2; g.beginPath(); g.roundRect(x - w, y - h, 2 * w, h, 0.25); g.stroke();
}
function iceCube(g, x, y, r = 0.7) { rrect(g, x - r / 2, y - r / 2, r, r, 0.12, '#cfeeff'); P(g, x - r / 2 + 0.1, y - r / 2 + 0.1, r * 0.4, r * 0.3, '#ffffff'); }
function coin(g, x, y) { ell(g, x, y, 0.7, 0.7, GOLD); ell(g, x - 0.18, y - 0.18, 0.3, 0.3, '#fff2a8'); }
function lemonHalf(g, x, y) { g.fillStyle = '#f5d614'; g.beginPath(); g.ellipse(x, y, 1.2, 1.0, 0, Math.PI, 0); g.fill(); P(g, x - 1.2, y - 0.05, 2.4, 0.3, '#fff59a'); }

// pichet ; repère : main sur l'anse en (0, 0), bec à gauche ; a = inclinaison ; le jus reste horizontal
function pitcher(g, x, y, a, fill, pour, mirror = false) {
  g.save(); g.translate(x, y); if (mirror) g.scale(-1, 1); g.rotate(a);
  const body = () => { g.beginPath(); g.moveTo(-4.0, -2.0); g.lineTo(-4.7, -2.5); g.lineTo(-0.9, -2.2); g.lineTo(-1.0, 2.4); g.lineTo(-3.8, 2.4); g.closePath(); };
  body(); g.fillStyle = GLASS; g.fill();
  g.save(); body(); g.clip(); g.rotate(-a); P(g, -6, 2.6 - 4.6 * fill, 12, 8, JUICE); ell(g, -2.4, 1.6 - 2 * fill + 1.3, 0.7, 0.7, '#fff59a'); g.restore();
  g.strokeStyle = GLASS_EDGE; g.lineWidth = 0.25; body(); g.stroke();
  g.strokeStyle = '#7fb0cc'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-1.0, -1.4); g.lineTo(0.2, -1.2); g.lineTo(0.2, 1.2); g.lineTo(-1.0, 1.5); g.stroke();
  g.restore();
  if (pour) { const sp = rot(mirror ? 4.7 : -4.7, -2.5, mirror ? -a : a); line(g, x + sp[0], y + sp[1], x + sp[0] - (mirror ? -0.2 : 0.2), T - 3, 0.45, JUICE); }
}
// verre doseur plein de jus ; repère : main sur l'anse, bec à gauche
function jug(g, x, y, a, pour) {
  g.save(); g.translate(x, y); g.rotate(a);
  rrect(g, -3.2, -1.6, 2.4, 3.0, 0.3, GLASS); P(g, -3.0, -0.6, 2.0, 1.8, JUICE); poly(g, [[-3.2, -1.6], [-3.8, -1.9], [-3.2, -1.0]], GLASS);
  line(g, -0.8, -1.0, 0, -0.8, 0.45, '#7fb0cc'); line(g, 0, -0.8, 0, 0.8, 0.45, '#7fb0cc'); line(g, 0, 0.8, -0.8, 1.0, 0.45, '#7fb0cc');
  g.restore();
  if (pour) { const sp = rot(-3.8, -1.9, a); line(g, x + sp[0], y + sp[1], x + sp[0] - 0.2, T - 4.2, 0.45, JUICE); }
}

const QR = ['1110111', '1010100', '1110101', '0001010', '1101011', '0010110', '1011101'];
function prop(g, d, x, y) {
  switch (d.p) {
    case 'cup': cup(g, x, y, d.fill ?? 1, d.ice || 0); break;
    case 'glass': glass(g, x, y, d.fill ?? 1, d.ice || 0); break;
    case 'pitcher': pitcher(g, x, y, d.a || 0, d.fill ?? 0.7, d.pour); break;
    case 'pitcherStand': pitcher(g, x - 2.4, y - 2.4, 0, d.fill ?? 0.5, false, true); break;
    case 'jug': jug(g, x, y, d.a || 0, d.pour); break;
    case 'cube': iceCube(g, x, y); break;
    case 'bucket': poly(g, [[x - 1.5, y - 2.2], [x + 1.5, y - 2.2], [x + 1.1, y], [x - 1.1, y]], '#4a90c8'); P(g, x - 1.6, y - 2.4, 3.2, 0.5, '#7ab8e6');
      iceCube(g, x - 0.6, y - 2.6, 0.7); iceCube(g, x + 0.5, y - 2.7, 0.7); break;
    case 'tray': break; // dessiné entre les deux mains (drawCamille)
    case 'coin': coin(g, x, y); break;
    case 'box': rrect(g, x - 1.7, y - 1.7, 3.4, 1.7, 0.3, '#3a8f5a'); P(g, x - 1.4, y - 1.6, 2.8, 0.5, '#1f4f33');
      ell(g, x - 0.7, y - 1.6, 0.45, 0.3, GOLD); ell(g, x + 0.4, y - 1.65, 0.45, 0.3, '#f3d36b'); break;
    case 'towers': for (let i = 0; i < 3; i++) for (let j = 0; j < Math.max(1, d.n - (i === 2 ? 1 : 0)); j++) P(g, x - 2 + i * 1.6, y - 0.55 - j * 0.55, 1.3, 0.5, j % 2 ? GOLD : '#f3d36b'); break;
    case 'tpe': rrect(g, x - 1.2, y - 1.8, 2.4, 3.6, 0.4, '#2b2f3a'); rrect(g, x - 0.9, y - 1.5, 1.8, 1.3, 0.2, d.ok ? '#4cc864' : '#9fd8f0');
      if (d.ok) { g.strokeStyle = '#ffffff'; g.lineWidth = 0.3; g.beginPath(); g.moveTo(x - 0.5, y - 0.9); g.lineTo(x - 0.1, y - 0.5); g.lineTo(x + 0.6, y - 1.3); g.stroke(); }
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) P(g, x - 0.8 + c * 0.6, y + 0.1 + r * 0.5, 0.4, 0.3, '#8a8f99');
      if (d.waves >= 0) { g.strokeStyle = '#3fae5a'; g.lineWidth = 0.3; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(x + 1.4, y - 0.9, 0.7 + i * 0.7 + d.waves * 0.4, -0.8, 0.8); g.stroke(); } } break;
    case 'qr': rrect(g, x - 1.9, y - 1.9, 3.8, 3.8, 0.3, '#ffffff'); g.strokeStyle = '#333333'; g.lineWidth = 0.2; g.beginPath(); g.roundRect(x - 1.9, y - 1.9, 3.8, 3.8, 0.3); g.stroke();
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (QR[r][c] === '1') P(g, x - 1.5 + c * 0.43, y - 1.5 + r * 0.43, 0.43, 0.43, '#1a1a1a'); break;
    case 'check': ell(g, x, y, 1.1, 1.1, '#3fae5a'); g.strokeStyle = '#ffffff'; g.lineWidth = 0.35; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 0.5, y); g.lineTo(x - 0.1, y + 0.4); g.lineTo(x + 0.55, y - 0.4); g.stroke(); break;
    case 'lemonHalf': lemonHalf(g, x, y); break;
    case 'reamer': ell(g, x, y - 0.4, 2.1, 0.6, '#ffffff'); ell(g, x, y - 0.55, 1.6, 0.4, JUICE); poly(g, [[x - 0.8, y - 0.6], [x + 0.8, y - 0.6], [x, y - 2.0]], '#f4f4f4'); break;
    case 'crankPress': { // corps, trémie, manivelle, filet de jus dans un gobelet
      rrect(g, x - 1.5, y - 4.4, 3.0, 4.4, 0.4, '#7d9b8a'); poly(g, [[x - 1.8, y - 5.4], [x + 1.8, y - 5.4], [x + 1.2, y - 4.4], [x - 1.2, y - 4.4]], '#5f7d6c');
      ell(g, x, y - 5.5, 1.0, 0.4, '#f5d614');
      const c = [x + 1.6, y - 3.0]; g.strokeStyle = '#4a4a4a'; g.lineWidth = 0.3; g.beginPath(); g.arc(c[0], c[1], 1.5, 0, Math.PI * 2); g.stroke();
      line(g, c[0], c[1], c[0] + 1.5 * Math.cos(d.a), c[1] + 1.5 * Math.sin(d.a), 0.45, '#4a4a4a'); ell(g, c[0], c[1], 0.45, 0.45, '#4a4a4a');
      cup(g, x - 2.2, y, 0.6, 0, 0.8); for (let i = 0; i < 2; i++) ell(g, x - 2.2, y - 3.6 + ((d.m * 3 + i / 2) % 1) * 1.2, 0.2, 0.3, JUICE);
      P(g, x - 2.4, y - 4.3, 0.9, 0.4, '#5f7d6c'); break; }
    case 'leverPress': { // socle, colonne, levier, presse qui écrase le demi-citron
      const piv = [3.6, T - 9], hx = piv[0] + 4.4 * Math.cos(d.th), hy = piv[1] + 4.4 * Math.sin(d.th);
      rrect(g, x - 2.6, y - 1.0, 5.2, 1.0, 0.3, '#5c5f66'); P(g, piv[0] - 0.35, piv[1], 0.7, y - piv[1] - 0.8, '#7a7e86');
      const head = y - 2.2 - 2.4 * (1 - d.down); lemonHalf(g, x, y - 1.0); P(g, x - 0.2, piv[1] + 0.5, 0.4, head - piv[1] - 0.5, '#9aa0a8'); rrect(g, x - 1.2, head - 0.6, 2.4, 0.8, 0.3, '#7a7e86');
      line(g, piv[0], piv[1], hx, hy, 0.55, '#4a4d54'); ell(g, hx, hy, 0.65, 0.65, '#e23b2e'); ell(g, piv[0], piv[1], 0.5, 0.5, '#4a4d54');
      if (d.down > 0.85) for (let i = 0; i < 2; i++) ell(g, x - 0.6 + i * 1.2, y - 0.5, 0.25, 0.3, JUICE); break; }
    case 'juicer': { // presse-agrume électrique : corps blanc, bol de jus, cône qui tourne
      rrect(g, x - 2.0, y - 2.2, 4.0, 2.2, 0.6, '#f4f4f4'); g.strokeStyle = '#b8b8b8'; g.lineWidth = 0.2; g.beginPath(); g.roundRect(x - 2.0, y - 2.2, 4.0, 2.2, 0.6); g.stroke();
      P(g, x - 1.7, y - 1.9, 3.4, 0.6, JUICE); ell(g, x - 1.0, y - 0.7, 0.3, 0.3, '#3fae5a');
      g.strokeStyle = '#9a9a9a'; g.lineWidth = 0.22; const w = (d.m * 6) % 1;
      for (const sd of [-1, 1]) { g.beginPath(); g.arc(x, y - 2.8, 2.0 + w * 0.5, sd > 0 ? -0.5 : Math.PI - 0.3, sd > 0 ? 0.3 : Math.PI + 0.5); g.stroke(); } break; }
    case 'cloth': P(g, x - 1.5, y - 0.5, 3.0, 1.0, '#4aa0d8'); P(g, x - 1.5, y - 0.2, 3.0, 0.3, '#ffffff'); break;
    case 'pyramid': for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) cup(g, x - (2 - r) * 0.9 + i * 1.8, y - r * 2.1, 0, 0, 0.75); break;
    case 'bottle': g.save(); g.translate(x, y); g.rotate(d.a || 0);
      rrect(g, -0.65, -1.9, 1.3, 3.8, 0.4, '#8fd3f5'); P(g, -0.65, -0.3, 1.3, 0.9, '#ffffff'); P(g, -0.4, -2.5, 0.8, 0.7, '#2a6fb5'); g.restore(); break;
    case 'capHand': capShape(g, x, y, 0.75, 0); break;
    case 'sandwich': rrect(g, x - 1.5, y - 0.7, 3.0, 1.4, 0.5, '#e8c07a'); P(g, x - 1.5, y - 0.15, 3.0, 0.3, '#5aa83a'); P(g, x - 1.5, y + 0.15, 3.0, 0.2, '#e8705a'); break;
    case 'bowl': poly(g, [[x - 1.6, y - 0.6], [x + 1.6, y - 0.6], [x + 1.1, y + 0.6], [x - 1.1, y + 0.6]], '#ffffff');
      for (let k = 0; k < 5; k++) ell(g, x - 1 + k * 0.5, y - 0.75 - (k % 2) * 0.2, 0.35, 0.25, k % 2 ? '#f0c060' : '#e8705a'); break;
    case 'fork': P(g, x - 0.12, y - 1.6, 0.24, 1.8, '#c8c8d0'); ell(g, x, y - 1.7, 0.3, 0.3, '#f0c060'); break;
    case 'phone': rrect(g, x - 1, y - 1.5, 2, 2.9, 0.3, '#1f2a44'); P(g, x - 0.75, y - 1.2, 1.5, 2.2, '#8fd0f0'); break;
    case 'chat': { // bulle de messagerie au-dessus de l'écran
      rrect(g, x - 2.6, y - 1.6, 5.2, 3.2, 1.2, '#ffffff'); poly(g, [[x - 1.6, y + 1.4], [x - 2.6, y + 2.8], [x - 0.4, y + 1.4]], '#ffffff');
      g.strokeStyle = '#3fae5a'; g.lineWidth = 0.3; g.beginPath(); g.roundRect(x - 2.6, y - 1.6, 5.2, 3.2, 1.2); g.stroke();
      for (let k = 0; k < 3; k++) ell(g, x - 1.3 + k * 1.3, y, 0.4, 0.4, '#3fae5a'); break; }
  }
}
// casquette rouge (visière à droite), sc = échelle, a = inclinaison
function capShape(g, x, y, sc, a) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(sc, sc);
  g.fillStyle = '#e23b2e'; g.beginPath(); g.ellipse(0, 0, 3.6, 2.2, 0, Math.PI, 0); g.fill();
  P(g, -3.6, -0.3, 7.2, 0.6, '#b52a20'); ell(g, 3.6, 0.1, 2.3, 0.55, '#b52a20'); ell(g, 0, -2.1, 0.45, 0.3, '#b52a20');
  g.restore();
}

// ---------- tour en skate : casque, planche, Camille sur son skate ----------
export const HELMET = '#2f6fd0', DECK = '#e8572a';
/** Casque de vélo arrondi (calotte bleue, bande blanche, aérations), centré en (x, y) au niveau du front. */
export function helmetShape(g, x, y, sc = 1) {
  g.save(); g.translate(x, y); g.scale(sc, sc);
  g.fillStyle = HELMET; g.beginPath(); g.ellipse(0, 0, 4.1, 4.3, 0, Math.PI, 0); g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, 1.3, 4.3, 0, Math.PI, 0); g.closePath(); g.fill();
  rrect(g, -4.3, -0.7, 8.6, 1.2, 0.6, shade(HELMET, 0.75));
  for (const dx of [-2.6, 2.6]) ell(g, dx, -2.4, 0.55, 0.9, shade(HELMET, 0.6));
  g.restore();
}
/** Planche vue de côté, roues au sol en y : plateau arrondi, grip noir, trucks, roues qui tournent (roll). */
export function skateBoard(g, x, y, roll = 0) {
  rrect(g, x - 9, y - 3.6, 18, 1.4, 0.7, DECK); P(g, x - 8.4, y - 3.6, 16.8, 0.45, '#2b2b2b');
  for (const wx of [-5.6, 5.6]) {
    P(g, x + wx - 1.2, y - 2.3, 2.4, 0.6, '#9aa0a6');
    ell(g, x + wx, y - 1, 1.05, 1.05, '#f0ead0');
    P(g, x + wx + 0.75 * Math.cos(roll * 6) - 0.2, y - 1 + 0.75 * Math.sin(roll * 6) - 0.2, 0.4, 0.4, '#b9b29a');
  }
}
/** Camille loin de sa table : mode 'ride' (il roule), 'stop' (arrêté sur sa planche, il discute), 'walk' ou 'stand' (à pied) ;
 *  dir = 1 vers la droite de l'écran, -1 vers la gauche ; helmet : casque sur la tête. */
export function drawCamilleRide(g, mode, m, dir = 1, helmet = true, bag = false) {
  g.save(); if (dir < 0) g.scale(-1, 1);
  if (mode === 'ride' || mode === 'stop') { skateBoard(g, 0, 0, mode === 'ride' ? m : 0); g.translate(0, -2.4); }
  if (mode === 'walk') g.translate(0, -0.6 * Math.abs(Math.sin(m * 12)));
  if (bag) backpack(g, true);
  drawCamille(g, mode === 'ride' ? 'skate' : mode === 'stop' ? 'chat' : 'walk', 0, m, null, null, {ground:true, helmet});
  if (bag) backpack(g, false);
  g.restore();
}
// sac à dos de l'arrivée du matin (son matériel) : le sac dépasse derrière Camille, bretelles sur les épaules
const BAG = '#2e7d4a';
function backpack(g, behind) {
  if (behind) { rrect(g, -4.3, -23.8, 8.6, 10, 1.6, BAG); P(g, -3.4, -23.8, 6.8, 0.8, shade(BAG, 1.2)); return; }
  P(g, -2.9, -22.2, 0.9, 6.5, shade(BAG, 0.75)); P(g, 2.0, -22.2, 0.9, 6.5, shade(BAG, 0.75));
}
// ciré jaune citron de Camille sous la pluie (demande de l'utilisateur), bottes bleues pour trancher
export const COAT = '#ffd21f', COAT_DARK = '#d9a400', BOOTS = '#2e6bd0', UMBRELLA = '#e23b2e';
let rainCoat = false;
/** Pluie : Camille porte son ciré jaune citron au stand aussi (anims.js le règle à chaque image). */
export function setRainCoat(on) { rainCoat = !!on; }
export const rainCoatOn = () => rainCoat;
/** Camille à pied sous la pluie (arrivée et départ des jours de pluie) : ciré bleu, bottes jaunes, sac à dos ;
 *  umbrella : parapluie ouvert ; board : skate tenu le long du corps, sous le bras. */
export function drawCamilleRain(g, mode, m, dir = 1, umbrella = true, board = true) {
  g.save(); if (dir < 0) g.scale(-1, 1);
  if (mode === 'walk') g.translate(0, -0.6 * Math.abs(Math.sin(m * 12)));
  backpack(g, true);
  drawCamille(g, 'walk', 0, m, null, null, {ground:true});
  const d = COAT_DARK;
  poly(g, [[-3.8, -22.4], [3.8, -22.4], [4.4, -7], [-4.4, -7]], COAT); // ciré jusqu'aux genoux
  P(g, -0.15, -21.5, 0.3, 14.3, d); for (let k = 0; k < 3; k++) ell(g, 0.8, -19.8 + k * 3.6, 0.3, 0.3, d);
  poly(g, [[-4.6, -22.6], [-3.1, -22.6], [-3.4, -15.2], [-4.9, -15.2]], COAT); poly(g, [[3.1, -22.6], [4.6, -22.6], [4.9, -15.2], [3.4, -15.2]], COAT);
  ell(g, 0, -22.4, 2.6, 0.9, d); // col
  backpack(g, false);
  for (const bx of [-3.0, 0.2]) { rrect(g, bx, -5.2, 2.9, 5.2, 0.5, BOOTS); P(g, bx, -5.2, 2.9, 0.5, shade(BOOTS, 1.15)); } // bottes
  if (board) { g.save(); g.translate(-5.4, -14); g.rotate(-Math.PI / 2 + 0.12); g.scale(0.8, 0.8); skateBoard(g, 0, 4); g.restore(); }
  if (umbrella) {
    P(g, 4.2, -40, 0.6, 24, '#3a3a3a');
    g.fillStyle = UMBRELLA; g.beginPath(); g.moveTo(-9.5, -39); g.quadraticCurveTo(4.5, -54, 18.5, -39); g.closePath(); g.fill();
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(0.5, -41.5); g.quadraticCurveTo(4.5, -52, 8.5, -41.5); g.closePath(); g.fill();
  }
  g.restore();
}

/** Repas de midi à la minute m d'après le plan des gestes (planGestures) : {food, on:'hand'|'table'} entre la première
 *  et la dernière bouchée (posé sur la table quand il sert un client ou fait autre chose), sinon null. */
export function mealAt(plan, m) {
  let first = null, last = null;
  for (const s of plan) if (s.pose === 'eat') { if (!first) first = s; last = s; }
  if (!first || m < first.t0 || m >= last.t1) return null;
  const cur = plan.find((s) => m >= s.t0 && m < s.t1);
  return {food:first.food, on:cur && cur.pose === 'eat' ? 'hand' : 'table'};
}

// repas posé sur la table, à droite des mains : assiette et sandwich, ou bol de salade de pâtes et fourchette
function mealOnTable(g, food) {
  g.save(); g.translate(DX + 6.5, T - 0.3); g.scale(1.35, 1.35); // un peu plus gros que tenu en main : lisible sur la table
  if (food === 'pasta') { prop(g, {p:'bowl'}, 0, 0); P(g, 1.9, -0.9, 0.24, 1.6, '#c8c8d0'); }
  else { ell(g, 0, 0.1, 2.3, 0.7, '#ffffff'); ell(g, 0, 0.1, 1.7, 0.45, '#e8eef2'); prop(g, {p:'sandwich'}, 0, -0.5); }
  g.restore();
}

/** Épaules gauche et droite à la minute m (respiration comprise), repère du sprite. */
export const shoulders = (m) => { const b = breath(m); return [[-3.6, -20.9 + b], [3.6, -20.9 + b]]; };
/** Coude et main d'un bras (épaule s, cible hand) : coude bas et vers l'extérieur. Quand les deux façons de plier le bras
 *  se valent, le coude passe de l'une à l'autre en douceur (le bras se tend un instant) au lieu de sauter de côté. */
export function solveArm(s, target, left) {
  // main trop près de l'épaule : tenue à distance (le bras replié tournerait d'un coup)
  const tx = target[0] - s[0], ty = target[1] - s[1], tl = Math.hypot(tx, ty) || 1e-9;
  const hand = tl >= RMIN ? target : [s[0] + RMIN * tx / tl, s[1] + RMIN * ty / tl];
  const a = ik(s, hand, L1, L2, 1), b = ik(s, hand, L1, L2, -1);
  const score = (r) => r.elbow[1] + (left ? -r.elbow[0] : r.elbow[0]) * 1.2; // coude bas et vers l'extérieur
  // préférence rapportée à l'écart entre les deux coudes : elle ne dépend que de la direction de la main, et le coude
  // change de côté progressivement sur une large plage de directions
  const gap = Math.hypot(a.elbow[0] - b.elbow[0], a.elbow[1] - b.elbow[1]) + 1e-6;
  // main près de l'épaule : sa direction tourne vite, le coude reste alors entre les deux (pointé vers nous)
  const near = smooth(clamp01((NEAR - tl) / (NEAR - RMIN)));
  const w = 0.5 + (smooth(clamp01(0.5 + (score(a) - score(b)) / gap / ELBOW_BAND)) - 0.5) * (1 - near);
  if (w >= 1) return a;
  if (w <= 0) return b;
  // le coude passe d'un côté à l'autre en venant vers nous (bras vu en raccourci), la main reste sur sa cible
  return {elbow:lerp(b.elbow, a.elbow, w), hand:a.hand};
}
const ELBOW_BAND = 2.4, RMIN = 3, NEAR = 6.5;
function arm(g, s, hand, left) {
  const r = solveArm(s, hand, left);
  g.strokeStyle = SK; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 1.35;
  g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(r.elbow[0], r.elbow[1]); g.lineTo(r.hand[0], r.hand[1]); g.stroke();
  g.strokeStyle = shade(SK, 0.88); g.lineWidth = 0.35; g.beginPath(); g.moveTo(r.elbow[0], r.elbow[1]); g.lineTo(r.hand[0], r.hand[1]); g.stroke();
  ell(g, r.hand[0], r.hand[1] + 0.2, 0.85, 0.9, SK);
  rrect(g, s[0] - 1.05, s[1] - 1.3, 2.1, 2.7, 0.8, SHIRT); // manche courte
  return r.hand;
}

/** Camille en pose (repère du moteur : pieds en 0, centre en x = 0) ; m = minute de jeu, k = avancement, food = repas
 *  en main ; meal = mealAt(...) : repas posé sur la table entre deux bouchées ; gs = gestureAt(...) (objet tenu,
 *  nombre de verres, geste précédent pour la transition). */
export function drawCamille(g, pose, k = 0, m = 0, food = null, meal = null, gs = null) {
  const by = 0, cx = 0, h = 31, y0 = by - h, hy = y0 + 4.4, x = cx - 5, y1 = y0 + 8.6, y2 = y1 + 8, y3 = y2 + 4;
  if (gs && gs.stand !== undefined) lift = LIFT[gs.stand] || 0;
  g.save(); g.translate(0, gs?.ground ? 0 : -lift); // ground : loin du stand, pas de caisse sous les pieds
  const o = {food, item:gs?.item, qty:gs?.qty, steps:gs?.steps, dur:gs && gs.t1 - gs.t0}, b = breath(m), [sL, sR] = shoulders(m);
  let t = poseTargets(pose, k, m, o, gs?.from, gs && gs.t0 !== undefined ? m - gs.t0 : Infinity);
  if (gs && gs.t0 !== undefined && gs.t1 > gs.t0) t = {...t, ...smoothHands({...gs, pose}, m, o)};
  const sk = SK, hair = HAIR;
  // jambes, chaussettes, baskets
  poly(g, [[x + 2.6, y3], [x + 4.6, y3], [x + 4.3, by - 2], [x + 2.9, by - 2]], sk); poly(g, [[x + 5.4, y3], [x + 7.4, y3], [x + 7.1, by - 2], [x + 5.7, by - 2]], sk);
  P(g, x + 2.9, by - 3, 1.4, 1.2, '#ffffff'); P(g, x + 5.7, by - 3, 1.4, 1.2, '#ffffff');
  rrect(g, x + 2.1, by - 2, 3.1, 2, 0.8, '#e23b2e'); rrect(g, x + 5.2, by - 2, 3.1, 2, 0.8, '#e23b2e'); P(g, x + 2.2, by - 0.5, 2.9, 0.45, '#ffffff'); P(g, x + 5.3, by - 0.5, 2.9, 0.45, '#ffffff');
  rrect(g, x + 2.1, y2 - 0.4, 5.8, 4.6, 0.6, '#3a6fc0'); P(g, x + 4.9, y2 + 1.6, 0.3, 2.6, '#2f5aa0'); P(g, x + 2.1, y2 - 0.4, 5.8, 0.6, '#2f5aa0');
  // t-shirt jaune (de dos : sans logo)
  poly(g, [[x + 1.6, y1 + 0.3 + b], [x + 8.4, y1 + 0.3 + b], [x + 8.0, y2 + 0.2], [x + 2.0, y2 + 0.2]], SHIRT);
  poly(g, [[x + 7.1, y1 + 0.5 + b], [x + 8.4, y1 + 0.3 + b], [x + 8.0, y2 + 0.2], [x + 6.8, y2 + 0.2]], '#d9a81a');
  if (!t.back) { P(g, x + 3.9, y1 + 0.2 + b, 2.2, 0.5, '#d9a81a'); rrect(g, x + 3.4, y1 + 2.6 + b * 0.5, 1.8, 1.6, 0.3, '#e23b2e'); P(g, x + 3.8, y1 + 3.1 + b * 0.5, 1.0, 0.5, '#ffffff'); }
  // pluie : ciré jaune citron par-dessus le t-shirt et le short, capuche baissée derrière la tête
  if (rainCoat) {
    poly(g, [[x + 1.3, y1 + 0.1 + b], [x + 8.7, y1 + 0.1 + b], [x + 9.2, y3 + 1.5], [x + 0.8, y3 + 1.5]], COAT);
    poly(g, [[x + 7.2, y1 + 0.3 + b], [x + 8.7, y1 + 0.1 + b], [x + 9.2, y3 + 1.5], [x + 7.6, y3 + 1.5]], COAT_DARK);
    if (!t.back) { P(g, x + 4.85, y1 + 0.8, 0.3, y3 - y1 + 0.4, COAT_DARK); for (let k = 0; k < 3; k++) ell(g, x + 5.6, y1 + 2.2 + k * 3.2, 0.3, 0.3, COAT_DARK); }
    ell(g, cx, y1 + 0.2 + b, 3.0, 1.0, COAT_DARK); // col et capuche baissée
  }
  // cou, tête
  P(g, cx - 0.7, y0 + 7.2 + b, 1.4, 1.6, shade(sk, 0.9));
  const hd = t.down ? 0.5 : 0, hyy = hy + hd + b;
  ell(g, cx, hyy - 0.3, 3.4, 3.2, hair); rrect(g, cx - 3.5, hyy - 0.8, 1.5, 2.8, 0.7, hair); rrect(g, cx + 2.0, hyy - 0.8, 1.5, 2.8, 0.7, hair);
  ell(g, cx - 3.0, hyy + 1.4, 0.75, 0.65, shade(hair, 0.85)); ell(g, cx + 3.0, hyy + 1.6, 0.75, 0.65, shade(hair, 0.85));
  if (t.back) { ell(g, cx, hyy + 0.2, 3.2, 3.3, hair); ell(g, cx - 1, hyy - 1.5, 1.4, 0.8, shade(hair, 1.15)); }
  else {
    face(g, cx, hyy + 0.6, {skin:sk, hair, glasses:false, noBlush:true, thickBrows:true}, pose !== 'eat' && pose !== 'drink');
    if (t.down) { P(g, cx - 1.5, hyy + 0.45, 1.1, 0.5, sk); P(g, cx + 0.45, hyy + 0.45, 1.1, 0.5, sk); P(g, cx - 1.5, hyy + 0.85, 1.1, 0.25, '#3a2414'); P(g, cx + 0.45, hyy + 0.85, 1.1, 0.25, '#3a2414'); }
    poly(g, [[cx - 3.2, hyy], [cx - 2.8, hyy - 2.6], [cx - 0.5, hyy - 3.4], [cx + 2.6, hyy - 2.8], [cx + 3.3, hyy - 0.2], [cx + 1.8, hyy - 1.5], [cx + 0.4, hyy - 0.8], [cx - 1.2, hyy - 1.6]], hair);
    ell(g, cx - 1.2, hyy - 2.6, 1.2, 0.7, shade(hair, 1.15));
  }
  if (t.cap !== undefined) capShape(g, cx, hyy - 1.7, 1, t.cap * 0.3);
  if (gs?.helmet) helmetShape(g, cx, hyy - 0.2, 1);
  // repas posé sur la table, objets posés, bras, puis objets tenus
  if (meal && meal.on === 'table' && pose !== 'eat') mealOnTable(g, meal.food);
  for (const d of t.props) if (d.under) prop(g, d, d.x, d.y);
  const hL = arm(g, sL, t.L, true), hR = arm(g, sR, t.R, false);
  for (const d of t.props) {
    if (d.under) continue;
    if (d.p === 'tray') { // plateau tenu à deux mains, verres posés côté client
      line(g, hL[0], hL[1] - 0.2, hR[0], hR[1] - 0.2, 0.5, '#c9ccd2');
      for (let i = 0; i < d.full; i++) { const u = 1 - (i + 0.5) / 3.4, px = hL[0] + (hR[0] - hL[0]) * u, py = hL[1] + (hR[1] - hL[1]) * u - 0.45;
        d.item === 'glass' ? glass(g, px, py, 1) : cup(g, px, py, 1); }
      continue;
    }
    const base = d.on === 'L' ? hL : d.on === 'R' ? hR : [0, 0];
    prop(g, d, base[0] + d.x, base[1] + d.y);
  }
  g.restore();
}
