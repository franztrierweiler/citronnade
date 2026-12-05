// N° 275 : les chevaux du matin. Une reprise du centre équestre longe la plage sur le sable mouillé : 3 à 6 chevaux en
// file (bai, alezan, gris, noir), cavaliers casqués, la monitrice en tête en gilet jaune ; au pas, parfois un temps au
// trot en se rapprochant de l'eau. Ils viennent de l'est (loin à droite de la vue de jeu) et sortent du champ à gauche.
// Horaire : déjà sur la plage à 9 h, sortis au plus tard à 10 h 30 (minute 90) ; pas sous la pluie, pas à marée haute
// (il faut du sable mouillé découvert), pas tous les jours. Ils restent côté mer (z ≥ 65,5) : le tracteur cribleur du
// matin (n° 142, SWEEP d'east.js) ne descend pas au-delà de z = 62, et la cale reste à lui (les chevaux n'y passent pas).
// Pur et testé sous Node : module du registre (registry.js), générateur propre (ctx.rng) : ventes et autres animations
// inchangées à graine égale. Ambiance pour density.js (module hors de la liste des événements). Dessin : sprites 2D
// (P, ell, poly, rrect : moteurs globaux, lus seulement à l'appel), aussi vus pendant les vols du drone.
import { registerAnimations } from './registry.js';
import { isGreyDay } from '../sim/grey.js';
import { minShore } from './tides.js';

export const HORSES_N = 275;
export const SAND = -2.5;
export const V_WALK = 0.7, V_TROT = 1.6;   // m par minute de jeu (piétons 0,33, tracteur du matin 2)
export const STRIDE = {walk:1.6, trot:2.4}; // m par foulée
export const GAP = 4;                       // m d'un cheval au suivant (une bonne longueur)
export const LATEST = 90;                   // tous sortis du champ à 10 h 30
export const X_OUT = 4;                     // le dernier cheval est hors du champ (bord gauche de la vue de jeu)
export const X_MAX = 120, X_MIN = 28;       // départ de la tête à 9 h
export const Z_MIN = 65.5, Z_SPAN = 5;      // file sur le sable mouillé (début du sable mouillé : z = 62)
export const WATER_MARGIN = 3.5;            // m au moins entre la file et le bord de l'eau
export const P_FINE = 0.75, P_GREY = 0.35, P_TROT = 0.55; // avant la marée : environ 3 beaux matins sur 5
export const COATS = {
  bai:{body:'#7b4a26', dark:'#211813', leg:'#2a1e16'},
  alezan:{body:'#a9592a', dark:'#b8692f', leg:'#9c5226'},
  gris:{body:'#c4c0b7', dark:'#8f8a82', leg:'#a8a39a', dapple:'#b2ada3'},
  noir:{body:'#26211f', dark:'#121010', leg:'#1c1817'},
};
const COAT_NAMES = Object.keys(COATS);
const HELMETS = ['#1d2230', '#202020', '#24365a', '#2f3b2c'];
const TOPS = ['#c0392b', '#2a6fb5', '#f4f2ec', '#2e7d4f', '#e87ab0', '#5a3a7a', '#e2a72e'];
const PADS = ['#1f3a6e', '#c0392b', '#f4f2ec', '#2e7d4f', '#3a3a3a'];
const SKIN = ['#e0ac85', '#c98c62', '#f2c7a5', '#8d5a3a'];
const HAIR = ['#3a2a1e', '#6b4a2a', '#c9a35a', '#1a1a1a'];

const clamp01 = (k) => Math.max(0, Math.min(1, k));
const sm = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };

// ---------- allure : distance parcourue par la tête, au pas puis au trot entre a et b, puis au pas ----------
/** Minute où la tête a parcouru s mètres. */
export function timeAt(it, s) {
  const [a, b] = it.trot ?? [s, s];
  const w1 = Math.min(s, a), tr = Math.max(0, Math.min(s, b) - a), w2 = Math.max(0, s - b);
  return (w1 + w2) / V_WALK + tr / V_TROT;
}
/** Distance parcourue par la tête à la minute m. */
export function distAt(it, m) {
  if (!it.trot) return m * V_WALK;
  const [a, b] = it.trot, ta = a / V_WALK, tb = ta + (b - a) / V_TROT;
  return m <= ta ? m * V_WALK : m <= tb ? a + (m - ta) * V_TROT : b + (m - tb) * V_WALK;
}
/** Foulées faites sur s mètres (continu d'une allure à l'autre). */
const cyclesAt = (it, s) => {
  if (!it.trot) return s / STRIDE.walk;
  const [a, b] = it.trot;
  return (Math.min(s, a) + Math.max(0, s - b)) / STRIDE.walk + Math.max(0, Math.min(s, b) - a) / STRIDE.trot;
};
/** Distance que la tête couvre en m minutes avec un trot de lt mètres. */
const cover = (m, lt) => (m >= lt / V_TROT ? V_WALK * (m - lt / V_TROT) + lt : m * V_TROT);

// ---------- plan ----------
/** Matinée sans pluie (créneau du matin, et la pluie de la chronologie si elle est connue). */
export function dryMorning(w, rainAt) {
  if (!w || w.slots[0].rain) return false;
  if (rainAt) for (let t = 0; t <= LATEST; t += 15) if (rainAt(t)) return false;
  return true;
}

/** Animation du jour, ou null : {n, kind:'horses', t:0, dur, count, x0, z, drift, trot:[a, b]|null, look:[…]}. */
export function planHorses(day, state, ctx) {
  const w = state.weather?.[day - 1], r = ctx.rng;
  if (!dryMorning(w, ctx.rainAt)) return null;
  if (r() >= (isGreyDay(w) ? P_GREY : P_FINE)) return null;
  const count = 3 + Math.floor(r() * 4), tail = (count - 1) * GAP;
  const lt = r() < P_TROT ? 14 + r() * 20 : 0;
  const want = 70 + r() * (LATEST - 70);
  // marée : il faut du sable mouillé découvert toute la matinée (pas autour de la pleine mer)
  const shore = minShore(state.seed, day, 0, LATEST);
  if (!(shore >= Z_MIN + WATER_MARGIN)) return null;
  const z = Z_MIN + r() * Math.min(Z_SPAN, shore - WATER_MARGIN - Z_MIN);
  // le club de natation court vers l'eau ce matin (n° 151, catalog-beach.js, planifié avant) : la reprise passera un autre jour
  if ((ctx.items || []).some((it) => it.n === 151 && it.t < LATEST)) return null;
  const x0 = Math.round(Math.max(X_MIN, Math.min(X_MAX, X_OUT + cover(want, lt) - tail)) * 10) / 10;
  const D = x0 - X_OUT + tail;
  let trot = null;
  if (lt > 0) { const a = Math.min(D - lt - 4, D * (0.12 + r() * 0.4)); if (a > 2) trot = [Math.round(a * 10) / 10, Math.round((a + lt) * 10) / 10]; }
  const it = {n:HORSES_N, kind:'horses', t:0, count, x0, z:Math.round(z * 100) / 100, trot,
    drift:Math.max(0, Math.min(2.5, shore - WATER_MARGIN - z)), look:[]};
  it.dur = Math.ceil(timeAt(it, D));
  if (it.dur > LATEST) return null; // ne se produit pas (x0 borné) ; garde-fou
  const pick = (a) => a[Math.floor(r() * a.length)];
  for (let i = 0; i < count; i++) it.look.push({coat:pick(COAT_NAMES), blaze:r() < 0.4, socks:r() < 0.3 ? 1 + Math.floor(r() * 2) : 0,
    helmet:pick(HELMETS), top:i === 0 ? '#2b3b4b' : pick(TOPS), pad:pick(PADS), skin:pick(SKIN), hair:pick(HAIR), tail:r() < 0.5, vest:i === 0});
  return it;
}

// ---------- pose ----------
/** Pose à la minute m : {horses:[{i, x, y, z, dir, gait, ph, rise}], lead (x de la tête), sound:'sabots'|null}. */
export function horsePose(it, m) {
  const s = distAt(it, Math.max(0, m)), out = [];
  const [a, b] = it.trot ?? [Infinity, Infinity];
  const trotting = s >= a && s < b;
  for (let i = 0; i < it.count; i++) {
    const si = s - i * GAP, x = it.x0 - si;
    // au trot, la file se rapproche de l'eau (drift), en douceur sur 6 m
    const near = it.trot ? sm((si - a + 6) / 6) * (1 - sm((si - b) / 6)) : 0;
    const z = it.z + near * it.drift + 0.22 * Math.sin(si * 0.21 + i * 1.7);
    const ph = (cyclesAt(it, Math.max(0, si)) + i * 0.37) % 1;
    const gait = trotting ? 'trot' : 'walk';
    out.push({i, x, y:SAND, z, dir:-1, gait, ph, rise:gait === 'trot' ? Math.max(0, Math.sin(2 * Math.PI * ph)) : 0});
  }
  const lead = it.x0 - s;
  return {horses:out, lead, sound:lead < 24 && lead > 14 ? 'sabots' : null};
}

// ---------- dessin (unités du sprite : 25 par mètre, pieds en 0, tête du cheval vers +x avant retournement) ----------
const shade = (hex, k) => { const v = parseInt(hex.slice(1), 16), c = (s) => Math.round(((v >> s) & 255) * k);
  return `rgb(${c(16)},${c(8)},${c(0)})`; };
const line = (g, x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const L1 = 12, L2 = 13.4;
// genou par cinématique à deux segments : en avant pour les antérieurs (genou), en arrière pour les postérieurs (jarret)
function knee(hx, hy, fx, fy, front) {
  let dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy) || 1;
  const dc = Math.max(Math.abs(L1 - L2) + 0.01, Math.min(L1 + L2 - 0.01, d)); dx *= dc / d; dy *= dc / d; d = dc;
  const ux = dx / d, uy = dy / d, a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), sg = front ? -1 : 1;
  return [hx + ux * a + sg * -uy * h, hy + uy * a + sg * ux * h, hx + dx, hy + dy];
}
// sabot par rapport à la hanche : appui (recule de +A à −A), puis soutien (revient en levant le pied)
function hoof(ph, trot) {
  const duty = trot ? 0.5 : 0.62, A = trot ? 8.5 : 6.5, lift = trot ? 7 : 4;
  if (ph < duty) return [A - 2 * A * ph / duty, 0];
  const u = (ph - duty) / (1 - duty);
  return [-A + 2 * A * sm(u), -Math.sin(Math.PI * u) * lift];
}
// déphasage des quatre jambes : pas à quatre temps (postérieur gauche, antérieur gauche, postérieur droit, antérieur droit),
// trot à deux temps (diagonaux ensemble)
const OFFS = {walk:{LH:0, LF:0.25, RH:0.5, RF:0.75}, trot:{LF:0, RH:0, RF:0.5, LH:0.5}};

function leg(g, hx, hy, ph, trot, front, C, far, sock) {
  const [dx, lift] = hoof(ph, trot), [kx, ky, fx, fy] = knee(hx, hy, hx + dx, lift, front);
  const up = far ? shade(C.body, 0.72) : C.body, low = far ? shade(C.leg, 0.72) : C.leg;
  line(g, hx, hy, kx, ky, 4.4, up);
  line(g, kx, ky, fx, fy - 1, 2.5, low);
  if (sock) line(g, kx + (fx - kx) * 0.55, ky + (fy - ky) * 0.55, fx, fy - 1, 2.6, far ? '#d8d4cc' : '#f2efe8');
  P(g, fx - 1.7, fy - 1.6, 3.4, 1.6, '#2a2420');
}

/** Cheval et cavalier vus de côté ; q : {gait, ph, rise, dir}. */
export function drawRider(g, lk, q) {
  const C = COATS[lk.coat] || COATS.bai, trot = q.gait === 'trot', ph = q.ph, TAU = Math.PI * 2;
  if (q.dir < 0) g.scale(-1, 1);
  g.lineCap = 'round';
  const bob = (trot ? 1.0 : 0.4) * Math.cos(2 * TAU * ph), nod = (trot ? 0.02 : 0.055) * Math.sin(2 * TAU * ph);
  const off = OFFS[trot ? 'trot' : 'walk'], HF = [12, -24 + bob], HH = [-15, -25 + bob];
  ell(g, -1, 0.2, 25, 2.6, 'rgba(40,35,30,0.22)'); // ombre sur le sable mouillé
  // jambes du côté éloigné, plus sombres
  leg(g, HH[0], HH[1], (ph + off.LH) % 1, trot, false, C, true, lk.socks > 1);
  leg(g, HF[0], HF[1], (ph + off.LF) % 1, trot, true, C, true, false);
  // queue qui se balance
  const sw = 1.6 * Math.sin(TAU * ph + 1), tailC = C.dark;
  poly(g, [[-22, -37 + bob], [-25.5, -35 + bob], [-28.5 + sw, -15], [-25 + sw, -13.5], [-23.5, -30 + bob]], tailC);
  // corps : croupe, ventre, poitrail
  ell(g, -15, -31.5 + bob, 8.6, 8.8, C.body);
  ell(g, -1, -30 + bob, 19, 8.2, C.body);
  ell(g, 12, -31 + bob, 8, 8.4, C.body);
  ell(g, -2, -23.6 + bob, 14, 1.8, shade(C.body, 0.85));
  if (C.dapple) for (const [x, y] of [[-16, -33], [-10, -29], [-4, -33], [3, -29], [9, -33], [-13, -27]]) ell(g, x, y + bob, 1.6, 1.2, C.dapple);
  // encolure et tête (hochement au pas)
  g.save(); g.translate(14, -34 + bob); g.rotate(nod); g.translate(-14, 34 - bob);
  poly(g, [[7, -37 + bob], [18, -26 + bob], [27, -42 + bob], [27.5, -51 + bob], [20, -50 + bob]], C.body);
  poly(g, [[24.5, -53 + bob], [29, -54 + bob], [37.5, -45 + bob], [37.5, -41.8 + bob], [33.5, -40.8 + bob], [26.5, -44 + bob]], C.body);
  ell(g, 35.6, -42.3 + bob, 2.4, 1.9, shade(C.body, 0.7));
  poly(g, [[25.2, -53 + bob], [26.2, -57.5 + bob], [27.8, -53.4 + bob]], shade(C.body, 0.8));
  poly(g, [[7, -38.5 + bob], [19.5, -51 + bob], [26, -54 + bob], [25.5, -50.5 + bob], [19, -47.5 + bob], [8.5, -35.5 + bob]], C.dark); // crinière
  if (lk.blaze) poly(g, [[30.5, -50.5 + bob], [32, -50.5 + bob], [37, -44 + bob], [35.6, -43.4 + bob]], '#f2efe8');
  P(g, 28.6, -50 + bob, 1.3, 1.2, '#111111');
  // bride et rênes
  line(g, 27, -50.5 + bob, 34, -43 + bob, 0.7, '#3a2a1e');
  g.restore();
  // tapis et selle
  rrect(g, -11, -40 + bob, 14, 8, 1.6, lk.pad);
  rrect(g, -9, -42.2 + bob, 11.5, 3.6, 1.6, '#4a2e1a');
  // cavalier : buste un peu penché, se lève à chaque foulée au trot enlevé
  const r = bob - 2.2 * q.rise, lean = trot ? 2.4 : 1;
  const hx = -4, hy = -41 + r, sx = -3 + lean, sy = -55.5 + r;
  line(g, hx, hy, 3, -35.5 + bob, 4.4, '#d9cfb5');            // cuisse (culotte beige)
  line(g, 3, -35.5 + bob, 1.6, -28.5 + bob, 3.4, '#1a1a1a');  // botte
  P(g, -0.6, -27.6 + bob, 4.2, 1, '#9aa0a6');                 // étrier
  poly(g, [[hx - 3, hy], [hx + 3, hy], [sx + 3, sy], [sx - 3.2, sy]], lk.top);
  if (lk.vest) { poly(g, [[hx - 3, hy - 3], [hx + 3, hy - 3], [sx + 3, sy + 1], [sx - 3.2, sy + 1]], '#e6f03a'); line(g, hx - 2.8, hy - 7, hx + 3.2, hy - 7, 1, '#c8cdd2'); }
  const hand = [7.5, -45.5 + bob];
  line(g, sx, sy + 1.5, hand[0], hand[1], 2.6, lk.vest ? '#e6f03a' : lk.top);
  ell(g, hand[0] + 0.4, hand[1], 1.1, 1.1, lk.skin);
  line(g, hand[0] + 1, hand[1], 33, -43.5 + bob, 0.6, '#3a2a1e'); // rênes
  const cx = sx - 0.6, cy = sy - 4.3;
  P(g, cx - 1, sy - 1.5, 2.2, 2, lk.skin);
  if (lk.tail) ell(g, cx - 3.3, cy + 1.6, 1.5, 2.2, lk.hair); // queue de cheval sous le casque
  ell(g, cx, cy, 3, 3.3, lk.skin);
  g.fillStyle = lk.helmet; g.beginPath(); g.ellipse(cx - 0.2, cy - 0.6, 3.6, 3.5, 0, Math.PI, 2 * Math.PI); g.fill();
  P(g, cx + 1.4, cy - 1.1, 3.4, 1, lk.helmet);                 // visière
  P(g, cx + 1.2, cy - 0.2, 0.9, 0.9, '#111111');               // œil
  // jambes du côté proche
  leg(g, HH[0] + 1, HH[1] + 0.5, (ph + off.RH) % 1, trot, false, C, false, lk.socks > 0);
  leg(g, HF[0] + 1, HF[1] + 0.5, (ph + off.RF) % 1, trot, true, C, false, lk.socks > 0);
}

export const RIDER_PX = 70; // hauteur native du sprite (2,8 m : cheval de 1,6 m au garrot et cavalier casqué)
const riderSprite = (pos, lk, q) => ({pos, px:RIDER_PX, h:RIDER_PX * 0.04, bias:0.3, draw:(g) => drawRider(g, lk, q)});

/** Une image : la file de chevaux ; quelques bruits de sabots quand la tête passe au plus près. */
export function drawHorses(it, m, api) {
  const p = horsePose(it, m);
  for (const h of p.horses) if (h.x > -12) api.sprite(riderSprite([h.x, h.y, h.z], it.look[h.i], h));
  if (p.sound && !api.flying?.() && api.once(it, p.sound)) api.sound(p.sound);
}

export const sounds = {
  // pas sur le sable mouillé : sabots sourds, en quatre temps, une douzaine de battues
  sabots:({ctx, out, noise}) => {
    if (!noise) return;
    const t0 = ctx.currentTime;
    for (let k = 0; k < 14; k++) {
      const t = t0 + k * 0.24 + (k % 2 ? 0.05 : 0), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gn = ctx.createGain();
      src.buffer = noise; f.type = 'bandpass'; f.frequency.value = k % 2 ? 520 : 680; f.Q.value = 3;
      const v = 0.05 * Math.sin(Math.PI * (k + 0.5) / 14);
      gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(Math.max(0.001, v), t + 0.008); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(f); f.connect(gn); gn.connect(out); src.start(t, Math.random() * 1.5, 0.09);
    }
  },
};

registerAnimations({id:'horses', plan(day, state, ctx) {
  const it = planHorses(day, state, ctx);
  return it ? [it] : [];
}, draw:drawHorses, sounds});
