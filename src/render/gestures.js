// Gestes de Camille, planifiés d'après la chronologie de la journée (CDC § 16, « Camille travaille sans arrêt ») :
// il presse un citron à chaque 'press', tend le gobelet et encaisse à chaque 'buy', range, essuie, aligne
// ou compte entre deux clients, regarde la mer ou s'étire quand personne ne vient, mange vers midi.
// Pur : planGestures découpe la journée (0 à 720 min) en segments contigus {t0, t1, pose, food?}.
import { buildClients } from './scene.js';

const STEP = 0.25, N = 720 / STEP, CLOSE = 720;
export const LUNCH_FROM = 180, LUNCH_TO = 270; // 12 h – 13 h 30
const LUNCH_EAT = 8;                           // minutes passées à manger
const PRIO = {serve:4, press:3, action:2, eat:1};
const cell = (t) => Math.max(0, Math.min(N, Math.round(t / STEP)));

// intervalles de présence des clients (arrivée → achat ou départ)
const presence = (timeline) => buildClients(timeline).map((c) => [c.arrive, Math.min(CLOSE, c.end)]);
const busyAt = (spans, t) => spans.some(([a, b]) => t >= a && t < b);

/** Repas de midi : moment le plus calme entre 12 h et 13 h 30 ; sandwich ou salade de pâtes ; parfois apporté par Mamie. */
export function planLunch(timeline, rand) {
  const food = rand() < 0.5 ? 'sandwich' : 'pasta', mamie = rand() < 0.3;
  const spans = presence(timeline);
  let best = LUNCH_FROM, score = Infinity;
  for (let t = LUNCH_FROM; t <= LUNCH_TO; t++) {
    let s = rand() * 0.5;
    for (let u = t; u < t + 2 * LUNCH_EAT; u += 0.5) if (busyAt(spans, u)) s++;
    if (s < score) { score = s; best = t; }
  }
  return {t:best, food, mamie};
}

/** Bras à deux segments (épaule s, cible target, longueurs l1 et l2) ; side (±1) choisit le côté du coude. */
export function ik(s, target, l1, l2, side) {
  const dx = target[0] - s[0], dy = target[1] - s[1], raw = Math.hypot(dx, dy) || 1e-9;
  const d = Math.max(Math.abs(l1 - l2) + 1e-9, Math.min(raw, l1 + l2 - 1e-9));
  const a = Math.atan2(dy, dx), cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), alpha = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const e = a + side * alpha, elbow = [s[0] + l1 * Math.cos(e), s[1] + l1 * Math.sin(e)];
  const t = [s[0] + d * dx / raw, s[1] + d * dy / raw], ex = t[0] - elbow[0], ey = t[1] - elbow[1], el = Math.hypot(ex, ey) || 1;
  return {elbow, hand:[elbow[0] + l2 * ex / el, elbow[1] + l2 * ey / el]};
}

/**
 * timeline : chronologie de simulateDay ; opts = {rand, actions?:[{t0, t1, pose}] (animations de Camille),
 * lunch?: planLunch(...)}. Renvoie des segments contigus de 0 à 720, aucun de plus de 8 minutes.
 */
export function planGestures(timeline, opts = {}) {
  const rand = opts.rand || Math.random, pose = new Array(N).fill(null), prio = new Array(N).fill(0), id = new Array(N).fill(0), food = new Array(N).fill(null);
  let nextId = 1;
  const mark = (t0, t1, p, pr, f) => {
    const k = nextId++;
    for (let i = cell(t0); i < cell(t1); i++) if (pr > prio[i]) { pose[i] = p; prio[i] = pr; id[i] = k; food[i] = f || null; }
  };
  for (const e of timeline) if (e.type === 'press' && e.t < CLOSE) mark(e.t, e.t + 1.5, 'press', PRIO.press);
  for (const e of timeline) if (e.type === 'buy' && e.t < CLOSE) mark(e.t - 1.2, e.t + 0.8, 'serve', PRIO.serve);
  for (const a of opts.actions || []) mark(a.t0, Math.min(CLOSE, a.t1), a.pose, PRIO.action);
  if (opts.lunch) { // il mange quand personne n'attend ; il pose son repas dès qu'un client arrive
    const spans = presence(timeline);
    let left = LUNCH_EAT / STEP, k = nextId++;
    for (let i = cell(opts.lunch.t); i < N && left > 0 && i < cell(opts.lunch.t + 45); i++) {
      if (pose[i] || busyAt(spans, i * STEP)) { k = nextId++; continue; }
      pose[i] = 'eat'; prio[i] = PRIO.eat; id[i] = k; food[i] = opts.lunch.food; left--;
    }
  }
  // trous : petits gestes d'attente, ou tâches et pauses quand personne ne vient
  const CHORES = ['wipe', 'align', 'count'], IDLE = ['wipe', 'sea', 'align', 'stretch', 'count'];
  for (let i = 0; i < N;) {
    if (pose[i]) { i++; continue; }
    let j = i; while (j < N && !pose[j]) j++;
    const len = (j - i) * STEP;
    if (len < 2) { const k = nextId++; for (let c = i; c < j; c++) { pose[c] = 'ready'; id[c] = k; } i = j; continue; }
    const pool = len >= 10 ? IDLE : CHORES;
    let c = i, prev = null;
    while (c < j) {
      let p; do p = pool[Math.floor(rand() * pool.length)]; while (p === prev && pool.length > 1);
      const dur = p === 'stretch' ? 2 : p === 'sea' ? 4 + rand() * 2 : 3 + rand() * 2;
      let end = Math.min(j, c + Math.round(dur / STEP));
      if ((j - end) * STEP < 2) end = j; // pas de bout trop court
      const k = nextId++; for (let q = c; q < end; q++) { pose[q] = p; id[q] = k; }
      prev = p; c = end;
    }
    i = j;
  }
  const segs = [];
  for (let i = 0; i < N; i++) {
    const last = segs[segs.length - 1];
    if (last && last.id === id[i] && last.pose === pose[i]) last.t1 = (i + 1) * STEP;
    else segs.push({t0:i * STEP, t1:(i + 1) * STEP, pose:pose[i], id:id[i], ...(food[i] ? {food:food[i]} : {})});
  }
  return segs.map(({id: _, ...s}) => s);
}

/** Geste à la minute m : {pose, k (avancement de 0 à 1), food?} ; null hors des heures d'ouverture. */
export function gestureAt(plan, m) {
  if (!plan.length || m < 0 || m >= CLOSE) return null;
  let lo = 0, hi = plan.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (plan[mid].t0 <= m) lo = mid; else hi = mid - 1; }
  const s = plan[lo];
  return {pose:s.pose, k:(m - s.t0) / (s.t1 - s.t0), food:s.food, t0:s.t0, t1:s.t1};
}
