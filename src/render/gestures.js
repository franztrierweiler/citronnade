// Gestes de Camille, planifiés d'après la chronologie de la journée (CDC § 16, « Camille travaille sans arrêt »).
// À chaque vente, une suite de gestes (verser, glaçons, tendre le verre, encaisser), tirée parmi plusieurs variantes
// sans répétition immédiate ; pressage selon la presse du stand, pichet rempli ; entre deux clients, petites tâches ;
// quand personne ne vient, pauses variées ; repas vers midi.
// Pur : planGestures découpe la journée (0 à 720 min) en segments contigus {t0, t1, pose, ...}.
import { buildClients } from './scene.js';

const STEP = 0.25, N = 720 / STEP, CLOSE = 720;
export const LUNCH_FROM = 180, LUNCH_TO = 270; // 12 h – 13 h 30
const LUNCH_EAT = 8;                           // minutes passées à manger
const PRIO = {serve:4, press:3, fill:2.5, action:2, eat:1};
const cell = (t) => Math.max(0, Math.min(N, Math.round(t / STEP)));

/** Gestes du service, de pressage, d'attente et de pause (noms des poses dessinées par camille.js). */
export const SERVICE_POSES = ['pour', 'ice', 'give', 'coin', 'change', 'card', 'qr'];
export const PRESS_POSES = {main:'press', manivelle:'crank', colonne:'lever', electrique:'electric'};
export const CHORES = ['wipe', 'align', 'count', 'wave', 'drink', 'cap'];
export const IDLE = ['wipe', 'sea', 'align', 'stretch', 'count', 'wave', 'drink', 'cap'];

// variantes de préparation d'une vente : suite de gestes avant le paiement (verre : gobelet ou verre)
export const RECIPES = [
  [['pour', 'cup'], ['give']],
  [['ice', 'cup'], ['pour', 'cup'], ['give']],
  [['pour', 'glass'], ['ice', 'glass'], ['give']],
  [['pour', 'glass'], ['give']],
  [['pour', 'cup'], ['ice', 'cup'], ['give']],
];
const FAST = [0, 3];                              // file d'attente : variantes courtes
const WANT = {pour:0.9, ice:0.6, give:0.7, coin:0.6, change:0.9, card:0.9, qr:0.8}; // durées souhaitées (minutes)
const MINW = 1.25;                                // durée minimale d'un service
const MIN_CELLS = 2;                              // durée minimale d'un geste du service (en cases de STEP minutes)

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

// geste de paiement : carte (terminal tendu, seulement avec le TPE), téléphone (QR code), espèces (pièce, parfois monnaie rendue)
function payPoses(pay, eq, rand) {
  if (pay === 'card' && eq.tpe) return ['card'];
  if (pay === 'phone') return ['qr'];
  return rand() < 0.45 ? ['coin', 'change'] : ['coin'];
}

/**
 * timeline : chronologie de simulateDay ; opts = {rand, equipment?:{press, tpe} (matériel du stand),
 * actions?:[{t0, t1, pose}] (animations de Camille), lunch?: planLunch(...)}.
 * Renvoie des segments contigus de 0 à 720, aucun de plus de 8 minutes : {t0, t1, pose, food?, item?, qty?, variant?, clientId?}.
 */
export function planGestures(timeline, opts = {}) {
  const rand = opts.rand || Math.random, eq = opts.equipment || {};
  const pose = new Array(N).fill(null), prio = new Array(N).fill(0), id = new Array(N).fill(0), meta = new Array(N).fill(null);
  let nextId = 1;
  const mark = (c0, c1, p, pr, m) => {
    const k = nextId++;
    for (let i = Math.max(0, c0); i < Math.min(N, c1); i++) if (pr > prio[i]) { pose[i] = p; prio[i] = pr; id[i] = k; meta[i] = m || null; }
  };
  const clients = buildClients(timeline), byId = new Map(clients.map((c) => [c.id, c]));
  const spans = clients.map((c) => [c.arrive, Math.min(CLOSE, c.end)]);
  const queueAt = (t) => spans.reduce((n, [a, b]) => n + (t >= a && t < b ? 1 : 0), 0);

  // pressage selon la presse du stand ; de temps en temps, le jus versé dans le pichet
  const pressPose = PRESS_POSES[eq.press] || 'press';
  const presses = timeline.filter((e) => e.type === 'press' && e.t < CLOSE);
  for (const e of presses) mark(cell(e.t), cell(e.t + 1.25), pressPose, PRIO.press);
  for (const e of presses) if (rand() < 0.3) mark(cell(e.t + 1.25), cell(e.t + 2.25), 'fill', PRIO.fill);
  // service : une suite de gestes par vente, sans chevauchement avec la vente précédente
  const buys = timeline.filter((e) => e.type === 'buy' && e.t < CLOSE).sort((a, b) => a.t - b.t);
  let prevEnd = 0, prevVar = -1;
  for (const e of buys) {
    const c = byId.get(e.clientId), rush = queueAt(e.t) >= 3;
    const pool = (rush ? FAST : RECIPES.map((_, i) => i)).filter((v) => v !== prevVar);
    const variant = pool[Math.floor(rand() * pool.length)];
    prevVar = variant;
    let steps = [...RECIPES[variant], ...payPoses(e.pay, eq, rand).map((p) => [p])];
    const want = steps.reduce((s, [p]) => s + WANT[p], 0) * (rush ? 0.75 : 1);
    const start = Math.max(e.t - want + 0.5, c ? c.arrive - 1 : 0, prevEnd, 0);
    const c0 = cell(start), c1 = Math.max(c0 + 1, cell(Math.min(CLOSE, Math.max(e.t + 0.5, start + MINW))));
    // service pressé : gestes facultatifs retirés, chacun garde au moins MIN_CELLS cases pour rester lisible
    const n = c1 - c0, fit = Math.max(1, Math.floor(n / MIN_CELLS)), floor = n >= MIN_CELLS ? MIN_CELLS : 1;
    for (const drop of ['ice', 'change', 'pour']) if (steps.length > fit) steps = steps.filter(([p]) => p !== drop);
    if (steps.length > fit) steps = steps.slice(-fit);
    // répartition des cases selon les durées souhaitées
    const w = steps.map(([p]) => WANT[p]), tot = w.reduce((a, b) => a + b, 0);
    const len = w.map((x) => Math.max(floor, Math.round(x / tot * n)));
    let diff = n - len.reduce((a, b) => a + b, 0);
    for (let i = 0; diff !== 0; i = (i + 1) % len.length) { if (diff > 0) { len[i]++; diff--; } else if (len[i] > floor) { len[i]--; diff++; } }
    let at = c0;
    steps.forEach(([p, item], i) => {
      mark(at, at + len[i], p, PRIO.serve, {variant, clientId:e.clientId, ...(item ? {item} : {}), ...(e.qty > 1 && (p === 'give' || p === 'pour') ? {qty:e.qty} : {})});
      at += len[i];
    });
    prevEnd = c1 * STEP;
  }
  for (const a of opts.actions || []) mark(cell(a.t0), cell(Math.min(CLOSE, a.t1)), a.pose, PRIO.action);
  if (opts.lunch) { // il mange quand personne n'attend ; il pose son repas dès qu'un client arrive
    let left = LUNCH_EAT / STEP, k = nextId++;
    for (let i = cell(opts.lunch.t); i < N && left > 0 && i < cell(opts.lunch.t + 45); i++) {
      if (pose[i] || busyAt(spans, i * STEP)) { k = nextId++; continue; }
      pose[i] = 'eat'; prio[i] = PRIO.eat; id[i] = k; meta[i] = {food:opts.lunch.food}; left--;
    }
  }
  // trous : petits gestes d'attente, ou tâches et pauses quand personne ne vient ; jamais deux fois de suite le même
  let prev = null;
  for (let i = 0; i < N;) {
    if (pose[i]) { i++; continue; }
    let j = i; while (j < N && !pose[j]) j++;
    const len = (j - i) * STEP;
    if (len < 2) { const k = nextId++; for (let c = i; c < j; c++) { pose[c] = 'ready'; id[c] = k; } i = j; continue; }
    const pool = len >= 10 ? IDLE : CHORES;
    let c = i;
    while (c < j) {
      let p; do p = pool[Math.floor(rand() * pool.length)]; while (p === prev);
      const dur = p === 'stretch' || p === 'cap' ? 2 : p === 'sea' ? 4 + rand() * 2 : p === 'wave' || p === 'drink' ? 1.5 + rand() : 3 + rand() * 2;
      let end = Math.min(j, c + Math.round(dur / STEP));
      if ((j - end) * STEP < 1.5) end = j; // pas de bout trop court
      if ((end - c) * STEP > 8) end = c + 8 / STEP;
      const k = nextId++; for (let q = c; q < end; q++) { pose[q] = p; id[q] = k; }
      prev = p; c = end;
    }
    i = j;
  }
  const segs = [];
  for (let i = 0; i < N; i++) {
    const last = segs[segs.length - 1];
    if (last && last.id === id[i] && last.pose === pose[i]) last.t1 = (i + 1) * STEP;
    else segs.push({t0:i * STEP, t1:(i + 1) * STEP, pose:pose[i], id:id[i], ...(meta[i] || {})});
  }
  const plan = segs.map(({id: _, ...s}) => s);
  plan.stand = eq.stand || 0; // niveau du stand : hauteur du plan de travail (camille.js)
  return plan;
}

/** Geste à la minute m : {pose, k (avancement de 0 à 1), food?, item?, qty?, t0, t1, from (geste précédent, ou null), stand} ;
 *  null hors des heures d'ouverture. */
export function gestureAt(plan, m) {
  if (!plan.length || m < 0 || m >= CLOSE) return null;
  let lo = 0, hi = plan.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (plan[mid].t0 <= m) lo = mid; else hi = mid - 1; }
  const s = plan[lo], p = lo > 0 ? plan[lo - 1] : null;
  return {pose:s.pose, k:(m - s.t0) / (s.t1 - s.t0), food:s.food, item:s.item, qty:s.qty, t0:s.t0, t1:s.t1,
    from:p ? {pose:p.pose, food:p.food, item:p.item, qty:p.qty} : null, stand:plan.stand || 0};
}
