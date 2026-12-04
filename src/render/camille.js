// Camille avec des poses de bras (CDC § 16, « Camille travaille sans arrêt ») : copie du sprite camille() de
// src/engine/personnages.js (garçon de 8 ans, cheveux châtains mi-longs, t-shirt jaune à logo rouge, short en jean,
// baskets rouges), bras à deux segments placés par cinématique inverse (ik, gestures.js).
// Lit les globaux des moteurs (poly, P, rrect, ell, shade, face) à l'appel.
import { ik } from './gestures.js';

const SK = '#f2c7a5', HAIR = '#8a5a32', SHIRT = '#f2c230', L1 = 3.9, L2 = 3.8;
// la table est à droite de Camille et un peu devant lui dans la vue de jeu : mains posées en (x + DX, TABLE)
const TABLE = -16.5, DX = 3.5;

// cibles des mains [gauche, droite] selon la pose ; k = avancement du geste (0 à 1), m = minute de jeu ; props à dessiner
function rawTargets(pose, k, m, food) {
  const s = Math.sin, props = [];
  switch (pose) {
    case 'press': { const a = m * 14, r = [1.3 + 0.8 * Math.cos(a), TABLE - 0.6 + 0.5 * s(a)];
      props.push(['lemon', 0.2, TABLE - 1.1]); for (let i = 0; i < 3; i++) props.push(['drop', 0.1 + (i - 1) * 0.4, TABLE + 0.5 + ((m * 3 + i / 3) % 1) * 2.2]);
      return {L:[-1, TABLE - 0.6], R:r, props}; }
    case 'serve': {
      if (k < 0.55) { const u = Math.min(1, k / 0.35), R = [3 + 5.5 * u, TABLE - 1.2 - u]; props.push(['cup', R[0], R[1] - 0.6]); return {L:[-3.2, TABLE], R, props}; }
      const u = (k - 0.55) / 0.45, R = [8.5 - 9.5 * u, TABLE - 2.2 + 1.5 * u]; if (u < 0.9) props.push(['coin', R[0], R[1] - 0.5]);
      return {L:[-1.6, TABLE], R, props}; }
    case 'wipe': { const R = [-0.5 + 2.2 * s(m * 5), TABLE + 0.2]; props.push(['cloth', R[0], R[1] + 0.3]); return {L:[-3.6, TABLE], R, props}; }
    case 'align': { const u = (m * 1.5) % 1, d = u < 0.5 ? u * 2 : 2 - u * 2, L = [-2.8 + 1.2 * d, TABLE - 0.4 - 0.8 * s(Math.PI * d)], R = [1.8 + 1.2 * d, TABLE - 0.4 - 0.8 * s(Math.PI * d)];
      props.push(['cup', L[0], L[1] - 0.5], ['cup', R[0], R[1] - 0.5]); return {L, R, props}; }
    case 'count': { const R = [1.3, TABLE - 1 - 0.9 * Math.abs(s(m * 9))]; props.push(['coins', 0, TABLE + 0.2], ['coin', R[0], R[1] - 0.5]); return {L:[-1.4, TABLE - 0.4], R, props}; }
    case 'stretch': { const u = 0.5 + 0.5 * s(m * 3); return {L:[-4.5 - 3 * (1 - u), -31 + 8 * (1 - u)], R:[4.5 + 3 * (1 - u), -31 + 8 * (1 - u)], props}; }
    case 'sea': return {L:[-4.2, -12.8], R:[4.2, -12.8], props, back:true};
    case 'eat': { const bite = Math.max(0, s(m * 4)), R = [1.3 - 0.5 * bite, -21.5 - 4.5 * bite];
      if (food === 'pasta') { props.push(['bowl', -1.2, TABLE - 1], ['fork', R[0], R[1]]); return {L:[-1.6, TABLE - 1], R, props}; }
      props.push(['sandwich', R[0], R[1] - 0.4]); return {L:[-3.2, TABLE], R, props}; }
    case 'phone': props.push(['phone', 0, -23.6], ['chat', 5.2, -33.5]); return {L:[-0.9, -22.6], R:[0.9, -22.8], props, down:true};
    default: return {L:[-3 + 0.2 * s(m * 2), TABLE + 0.2], R:[3, TABLE - 0.3 * Math.abs(s(m * 6))], props}; // 'ready' : tapote la table
  }
}

// les gestes faits sur la table sont décalés vers elle (à droite)
function targets(pose, k, m, food) {
  const t = rawTargets(pose, k, m, food);
  if (['press', 'wipe', 'align', 'count', 'ready'].includes(pose) || (pose === 'serve' && k >= 0.55) || (pose === 'eat' && food === 'pasta')) {
    const sh = (v) => [v[0] + DX, v[1]], L = sh(t.L);
    return {...t, L:[Math.min(L[0], 2.5), L[1]], R:sh(t.R), props:t.props.map(([p, x, y]) => (p === 'chat' ? [p, x, y] : [p, x + DX, y]))};
  }
  return t;
}

function prop(g, kind, x, y) {
  switch (kind) {
    case 'lemon': ell(g, x, y, 1.3, 0.9, '#f5d614'); ell(g, x, y - 0.3, 0.9, 0.4, '#fff59a'); break;
    case 'drop': ell(g, x, y, 0.22, 0.32, '#f7e36a'); break;
    case 'cup': rrect(g, x - 0.7, y - 1.6, 1.4, 1.9, 0.2, '#ffffff'); P(g, x - 0.6, y - 1.5, 1.2, 0.45, '#f7e36a'); P(g, x - 0.7, y - 0.5, 1.4, 0.3, '#e23b2e'); break;
    case 'coin': ell(g, x, y, 0.6, 0.6, '#d4af37'); ell(g, x - 0.15, y - 0.15, 0.25, 0.25, '#fff2a8'); break;
    case 'coins': for (let k = 0; k < 3; k++) for (let j = 0; j < 2 + k; j++) P(g, x - 2.6 + k * 1.6, y - j * 0.5, 1.3, 0.45, j % 2 ? '#d4af37' : '#f3d36b'); break;
    case 'cloth': P(g, x - 1.4, y - 0.5, 2.8, 0.9, '#4aa0d8'); P(g, x - 1.4, y - 0.2, 2.8, 0.25, '#ffffff'); break;
    case 'sandwich': rrect(g, x - 1.4, y - 0.7, 2.8, 1.3, 0.5, '#e8c07a'); P(g, x - 1.4, y - 0.15, 2.8, 0.3, '#5aa83a'); P(g, x - 1.4, y + 0.15, 2.8, 0.2, '#e8705a'); break;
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
  g.save(); g.translate(DX + 6.5, TABLE - 0.3); g.scale(1.35, 1.35); // un peu plus gros que tenu en main : lisible sur la table
  if (food === 'pasta') { prop(g, 'bowl', 0, 0); P(g, 1.9, -0.9, 0.24, 1.6, '#c8c8d0'); }
  else { ell(g, 0, 0.1, 2.3, 0.7, '#ffffff'); ell(g, 0, 0.1, 1.7, 0.45, '#e8eef2'); prop(g, 'sandwich', 0, -0.5); }
  g.restore();
}

function arm(g, s, hand, left) {
  const a = ik(s, hand, L1, L2, 1), b = ik(s, hand, L1, L2, -1);
  const score = (r) => r.elbow[1] + (left ? -r.elbow[0] : r.elbow[0]) * 1.2;
  const r = score(a) >= score(b) ? a : b;
  g.strokeStyle = SK; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 1.35;
  g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(r.elbow[0], r.elbow[1]); g.lineTo(r.hand[0], r.hand[1]); g.stroke();
  g.strokeStyle = shade(SK, 0.88); g.lineWidth = 0.35; g.beginPath(); g.moveTo(r.elbow[0], r.elbow[1]); g.lineTo(r.hand[0], r.hand[1]); g.stroke();
  ell(g, r.hand[0], r.hand[1] + 0.2, 0.8, 0.85, SK);
  rrect(g, s[0] - 1.05, s[1] - 1.3, 2.1, 2.7, 0.8, SHIRT); // manche courte
}

/** Camille en pose (repère du moteur : pieds en 0, centre en x = 0) ; m = minute de jeu, k = avancement, food = repas
 *  en main ; meal = mealAt(...) : repas posé sur la table entre deux bouchées. */
export function drawCamille(g, pose, k = 0, m = 0, food = null, meal = null) {
  const by = 0, cx = 0, h = 31, y0 = by - h, hy = y0 + 4.4, x = cx - 5, y1 = y0 + 8.6, y2 = y1 + 8, y3 = y2 + 4;
  const t = targets(pose, k, m, food), sk = SK, hair = HAIR;
  // jambes, chaussettes, baskets
  poly(g, [[x + 2.6, y3], [x + 4.6, y3], [x + 4.3, by - 2], [x + 2.9, by - 2]], sk); poly(g, [[x + 5.4, y3], [x + 7.4, y3], [x + 7.1, by - 2], [x + 5.7, by - 2]], sk);
  P(g, x + 2.9, by - 3, 1.4, 1.2, '#ffffff'); P(g, x + 5.7, by - 3, 1.4, 1.2, '#ffffff');
  rrect(g, x + 2.1, by - 2, 3.1, 2, 0.8, '#e23b2e'); rrect(g, x + 5.2, by - 2, 3.1, 2, 0.8, '#e23b2e'); P(g, x + 2.2, by - 0.5, 2.9, 0.45, '#ffffff'); P(g, x + 5.3, by - 0.5, 2.9, 0.45, '#ffffff');
  rrect(g, x + 2.1, y2 - 0.4, 5.8, 4.6, 0.6, '#3a6fc0'); P(g, x + 4.9, y2 + 1.6, 0.3, 2.6, '#2f5aa0'); P(g, x + 2.1, y2 - 0.4, 5.8, 0.6, '#2f5aa0');
  // t-shirt jaune (de dos : sans logo)
  poly(g, [[x + 1.6, y1 + 0.3], [x + 8.4, y1 + 0.3], [x + 8.0, y2 + 0.2], [x + 2.0, y2 + 0.2]], SHIRT);
  poly(g, [[x + 7.1, y1 + 0.5], [x + 8.4, y1 + 0.3], [x + 8.0, y2 + 0.2], [x + 6.8, y2 + 0.2]], '#d9a81a');
  if (!t.back) { P(g, x + 3.9, y1 + 0.2, 2.2, 0.5, '#d9a81a'); rrect(g, x + 3.4, y1 + 2.6, 1.8, 1.6, 0.3, '#e23b2e'); P(g, x + 3.8, y1 + 3.1, 1.0, 0.5, '#ffffff'); }
  // cou, tête
  P(g, cx - 0.7, y0 + 7.2, 1.4, 1.6, shade(sk, 0.9));
  const hd = t.down ? 0.5 : 0, hyy = hy + hd;
  ell(g, cx, hyy - 0.3, 3.4, 3.2, hair); rrect(g, cx - 3.5, hyy - 0.8, 1.5, 2.8, 0.7, hair); rrect(g, cx + 2.0, hyy - 0.8, 1.5, 2.8, 0.7, hair);
  ell(g, cx - 3.0, hyy + 1.4, 0.75, 0.65, shade(hair, 0.85)); ell(g, cx + 3.0, hyy + 1.6, 0.75, 0.65, shade(hair, 0.85));
  if (t.back) { ell(g, cx, hyy + 0.2, 3.2, 3.3, hair); ell(g, cx - 1, hyy - 1.5, 1.4, 0.8, shade(hair, 1.15)); }
  else {
    face(g, cx, hyy + 0.6, {skin:sk, hair, glasses:false, noBlush:true, thickBrows:true}, pose !== 'eat');
    if (t.down) { P(g, cx - 1.5, hyy + 0.45, 1.1, 0.5, sk); P(g, cx + 0.45, hyy + 0.45, 1.1, 0.5, sk); P(g, cx - 1.5, hyy + 0.85, 1.1, 0.25, '#3a2414'); P(g, cx + 0.45, hyy + 0.85, 1.1, 0.25, '#3a2414'); }
    poly(g, [[cx - 3.2, hyy], [cx - 2.8, hyy - 2.6], [cx - 0.5, hyy - 3.4], [cx + 2.6, hyy - 2.8], [cx + 3.3, hyy - 0.2], [cx + 1.8, hyy - 1.5], [cx + 0.4, hyy - 0.8], [cx - 1.2, hyy - 1.6]], hair);
    ell(g, cx - 1.2, hyy - 2.6, 1.2, 0.7, shade(hair, 1.15));
  }
  // repas posé sur la table, bras, puis objets tenus
  if (meal && meal.on === 'table' && pose !== 'eat') mealOnTable(g, meal.food);
  arm(g, [x + 1.4, y1 + 1.5], t.L, true); arm(g, [x + 8.6, y1 + 1.5], t.R, false);
  for (const [p, px, py] of t.props) prop(g, p, px, py);
}
