// V3, A9 : sections F (météo et heure du jour), G (gags), M (événements, météo, gags) et N (indices de la veille)
// du catalogue cdc/animations-passants.md, hors ce qui est confié aux autres modules (14 juillet, drone, marée et incidents,
// événements datés). Ambiance seulement : aucun effet sur la vente (les effets du catalogue viennent déjà de la météo
// et des événements de events.js). Module du registre (registry.js) ; générateur propre : ventes et autres animations inchangées.
// Les jours d'une animation sont tirés une fois par graine (schedule), indépendamment de l'état de la partie : pur et rejouable.
import { BUB, readTime } from '../lecture.js';
import { createRng } from '../sim/rng.js';
import { truthOf, asDrawn, NEAR_BASTILLE } from '../sim/weather.js';
import { eventsOn, lateMinute } from '../sim/events.js';
import { dateOfDay } from '../sim/calendar.js';
import { registerAnimations } from './registry.js';
import { PHRASES } from './phrases.js';
import { colibriPose, colibriMeshes, colibriDecals } from './colibri.js';
import { marketPose, marketMeshes, marketDecals, marketBox, MARKET } from './market-truck.js';
import { dropShadow, vgrad, roundRect, heart, lemon, label as labelText, HAND } from './sign-art.js';
import { drawBoat, flankText, deckCrew, rescueLight } from './boat3d.js';

export const WEATHER_N = [74, 75, 77, 82, 83, 84, 85, 86, 88, 89, 90, 91, 93, 94, 183, 184, 185, 186, 187, 188, 189, 190, 195, 196, 199,
  207, 208, 212, 225, 227, 230, 233];

const [W_CAP1, W_CAP2, W_PARA, W_STORM_UP, W_HOLD, W_CUPS, W_CUPS2, W_KITE, W_KITE_SORRY, W_KITE_THX, W_GUST, W_PICK] = PHRASES.meteo_wind;
const [G_MIME, G_BRAVO, G_FUNNY, G_MERID, G_SMILE, G_FRAME, G_PALEO1, G_PALEO2, G_PALEO3, G_BOAT, G_TRIP, G_TRIP_C, G_WED1, G_WED2,
  G_DOG1, G_DOG_C, G_DOG2, G_DOG_THX, G_BALLOON, G_BOX1, G_BOX2, G_PRESS, G_LEMON, G_HORN, G_FANS, G_RESCUE] = PHRASES.meteo_gag;
const [X_FOG1, X_FOG2, X_FOG3, X_FOG4, X_RAINBOW, X_SUN, X_STORM1, X_STORM2, X_STORM_C, X_THUNDER, X_SHOWER1, X_SHOWER2, X_SHOWER3,
  X_JOG1, X_JOG_C, X_TRAIN1, X_TRAIN2, X_TRAIN3] = PHRASES.meteo_wx;
const [V_FLAG, V_FLAG_C, V_RADIO, V_RADIO_C, V_MARKET, V_MARKET2, V_SUNSET] = PHRASES.meteo_veille;

const ARRIVAL_N = 273, CLOSE = 720, END = 840;
const SPEED_W = 1.0, SPEED_R = 2.2;          // allure d'un promeneur, d'un coureur (mètres par minute de jeu)
const LANE = 6.6, SAND = -2.5, SKATE_AT = [0.2, 2.6];

// ---------- météo du jour ----------
const wind = (w) => truthOf(w).wind;
const sea = (w) => truthOf(w).sea;
const maxT = (w) => Math.max(...w.slots.map((s) => s.temp));
const dry = (w) => w.slots.every((s) => !s.rain);
const windy = (w) => wind(w) >= 3 && dry(w);
const stormy = (w) => truthOf(w).clouds === 'cumulonimbus' && w.slots.some((s) => s.rain);
const firstRain = (w) => w.slots.findIndex((s) => s.rain);
const saturday = (day) => dateOfDay(day).weekday === 6;
export const sunsetMin = (day) => Math.round((22 - 1.25 * (day - 1) / 61 - 9) * 60); // sunsetHour (scene.js), sans l'importer (cycle)

/**
 * Jours des animations tirés par la météo : {n, from, to (début possible), dur, ok(w, day, nw), p | count, gap, min, not}.
 * p : chance par jour admissible ; count : nombre dans l'été (jours tirés au hasard) ; gap : jours d'écart au moins (3 : règle d'ambiance).
 */
export const SPECS = [
  {n:185, from:0, to:20, dur:150, ok:(w) => w.slots[0].temp <= 15.5 && !w.slots[0].rain, count:2, gap:10, min:2},
  {n:77, from:0, to:10, dur:130, ok:(w) => w.slots[0].temp <= 17.5 && !w.slots[0].rain, p:0.8, gap:3, min:2, not:[185]},
  {n:74, from:120, to:360, dur:40, ok:windy, p:0.6, gap:3, min:2},
  {n:75, from:60, to:560, dur:34, ok:windy, p:0.5, gap:3, min:2},
  {n:184, from:100, to:560, dur:30, ok:windy, p:0.4, gap:4, min:2},
  {n:94, from:120, to:520, dur:40, ok:windy, count:2, gap:10, min:3},
  {n:83, from:120, to:540, dur:70, ok:(w) => dry(w) && w.slots[1].temp >= 22, count:2, gap:15, min:3},
  {n:84, from:60, to:560, dur:44, ok:dry, count:3, gap:8, min:2},
  {n:85, from:120, to:500, dur:76, ok:(w) => dry(w) && w.slots[1].temp >= 20, count:2, gap:12, min:3},
  {n:86, from:90, to:480, dur:56, ok:(w) => sea(w) === 'calme' && dry(w), p:0.35, gap:4, min:2},
  {n:88, from:60, to:540, dur:30, ok:(w) => sea(w) === 'agitée', p:0.7, gap:4, min:2},
  {n:90, from:150, to:500, dur:46, ok:(w, d) => saturday(d) && !w.slots[1].rain, p:0.6, gap:7, min:2},
  {n:91, from:100, to:520, dur:0, ok:dry, count:2, gap:10, min:8},
  {n:188, from:60, to:420, dur:170, ok:(w) => dry(w) && wind(w) <= 2, count:2, gap:15, min:3},
  {n:187, from:0, to:0, dur:CLOSE, ok:(w) => maxT(w) > 32, p:1, gap:1, min:2},
  {n:196, from:0, to:0, dur:0, ok:() => true, count:3, gap:10, min:3},
  {n:227, from:0, to:0, dur:55, ok:(w, d, nw) => !!nw && dry(w) && nw.slots.every((s) => !s.rain) && maxT(nw) >= 27, p:0.6, gap:3, min:2},
  {n:225, from:480, to:540, dur:0, ok:(w, d, nw) => !!nw && wind(nw) >= 4, p:0.9, gap:2, min:2},
  {n:233, from:470, to:540, dur:60, ok:(w, d, nw) => !!nw && maxT(nw) > 32, p:0.9, gap:2, min:2},
  {n:230, from:560, to:590, dur:END - 590, ok:(w, d, nw, seed) => eventsOn(seed, d + 1).some((e) => e.id === 'marche'), p:1, gap:1, min:1}, // jour 1 compris (marché le jour 2)
  {n:212, from:0, to:0, dur:26, ok:(w) => !w.slots[0].rain, p:0.8, gap:2, min:2},
];

const memo = new Map();
/** Jours de chaque animation météo : Map(n -> Set(jours)), pour une graine et sa météo. */
export function schedule(seed, real) {
  const key = `${seed}`;
  if (memo.has(key) && memo.get(key).weather === real) return memo.get(key).days;
  const days = new Map(), weather = asDrawn(real); // météo tirée (14 juillet fixé) : les autres jours restent ceux d'avant
  for (const s of SPECS) {
    const r = createRng(((seed | 0) * 7919 + s.n * 104729 + 31) >>> 0), got = [];
    const taken = (d) => got.some((x) => Math.abs(x - d) < s.gap) || (s.not || []).some((n) => days.get(n)?.has(d));
    const elig = [];
    for (let d = s.min ?? 2; d <= weather.length; d++) if (s.ok(weather[d - 1], d, weather[d], seed)) elig.push(d);
    if (s.count !== undefined) {
      for (let i = elig.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [elig[i], elig[j]] = [elig[j], elig[i]]; }
      for (const d of elig) if (got.length < s.count && !taken(d)) got.push(d);
    } else for (const d of elig) if (!taken(d) && r() < s.p) got.push(d);
    days.set(s.n, new Set(got));
  }
  // autour du 14 juillet, un jour retenu sur la météo tirée n'est gardé que si la vraie météo le permet encore
  for (const s of SPECS) for (const d of NEAR_BASTILLE) if (days.get(s.n).has(d) && !s.ok(real[d - 1], d, real[d], seed)) days.get(s.n).delete(d);
  memo.clear(); memo.set(key, {weather:real, days});
  return days;
}

// ---------- achats d'équipement (n° 189, 190) : la veille n'est pas dans l'état, on garde le jour précédent ----------
const equipMemo = new Map();
const equipKey = (state, day) => `${state.seed}:${day}`;
function equipBought(state, day) {
  const prev = equipMemo.get(equipKey(state, day - 1)), cur = {value:state.equipmentValue ?? 0, press:state.equipment?.press};
  equipMemo.set(equipKey(state, day), cur);
  if (equipMemo.size > 400) equipMemo.delete(equipMemo.keys().next().value);
  if (!prev) return null;
  return {any:cur.value > prev.value, press:cur.press !== prev.press};
}

// ---------- plan ----------
const rint = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const BOX_AT = 40; // le livreur de colis arrive vers 9 h 40

/** Items du jour (puis registre : item.module ajouté). ctx : {rng, items, timeline, reserve, visitDur, VISIT, BUB}. */
export function planWeather(day, state, ctx) {
  const w = state.weather[day - 1], nw = state.weather[day], seed = state.seed, r = ctx.rng, out = [];
  const arr = (ctx.items || []).find((it) => it.n === ARRIVAL_N)?.arrival;
  const opening = Math.ceil(arr ? arr.end : 20), days = schedule(seed, state.weather);
  const has = (n) => days.get(n)?.has(day);
  const add = (n, t, dur, extra = {}) => { const it = {n, kind:`w${n}`, t:Math.max(0, Math.round(t)), dur, ...extra}; out.push(it); return it; };
  const stand = state.equipment?.stand ?? 0;
  const at = (s, a = s.from, b = s.to) => a + Math.floor(r() * (Math.max(a, b) - a + 1));
  const spec = (n) => SPECS.find((s) => s.n === n);
  const events = eventsOn(seed, day).map((e) => e.id);
  // visiteur au bout de la table : un à la fois, évite les tours en skate et la partie d'un jour gris (ctx.invite, réservée) ;
  // pas de visite qui finirait après la fermeture
  const visit = (n, t, steps, extra = {}) => {
    const dur = ctx.visitDur ? ctx.visitDur(steps) : 2 * 12 + BUB * steps.length, u = ctx.reserve ? ctx.reserve(t, dur) : t;
    const [a, b] = ctx.invite ?? [0, 0];
    if (u + dur > (ctx.CLOSE ?? CLOSE) - 10 || (u < b && u + dur > a)) return null;
    return add(n, u, dur, {steps, visit:ctx.VISIT ?? 12, ...extra});
  };

  if (day === 1) add(89, opening + 70, 46, {look:r()});
  for (const n of [185, 77]) if (has(n)) add(n, 0, spec(n).dur);
  if (has(74)) add(74, at(spec(74)), 40);
  if (has(75)) add(75, at(spec(75)), 34);
  if (has(184)) add(184, at(spec(184)), 30);
  if (has(94) && stand >= 2) add(94, at(spec(94)), 50);
  for (const n of [83, 84, 85, 86, 88, 90, 188]) if (has(n)) add(n, at(spec(n)), spec(n).dur, {side:r() < 0.5 ? 1 : -1});
  if (has(91)) visit(91, at(spec(91)), [{who:'c', text:G_DOG1}, {who:'c', text:G_DOG_C}, {who:'v', text:G_DOG2}, {who:'v', text:G_DOG_THX}]);
  if (has(187)) add(187, 0, CLOSE, {temps:w.slots.map((x) => Math.round(x.temp))});
  if (has(212)) add(212, opening + 1, 26);
  if (has(227)) add(227, sunsetMin(day) - 40, 55);
  if (has(225)) visit(225, at(spec(225)), [{who:'v', text:V_FLAG}, {who:'c', text:V_FLAG_C}], {look:r()});
  if (has(233)) add(233, at(spec(233)), 60);
  if (has(230)) add(230, at(spec(230)), END - 590);
  // rain: arc-en-ciel à la fin d'une pluie, orage, averse sous l'auvent
  w.slots.forEach((s, k) => { if (s.rain && k < 2 && !w.slots[k + 1].rain) add(82, (k + 1) * 240 + 4, 44); });
  if (stormy(w)) {
    const k = firstRain(w), t0 = k * 240;
    add(93, Math.max(2, t0 - 70 + rint(r, 0, 20)), 50);
    add(186, t0 + 12 + rint(r, 0, 20), 30);
  }
  const showers = w.slots.filter((s) => s.rain).length;
  if (showers === 1 && stand >= 2) add(183, firstRain(w) * 240 + 30, 32);
  // événements du jour : grève du train (207), panne du petit train (208)
  if (events.includes('greve')) add(207, rint(r, 30, 120), 40);
  if (events.includes('petittrain')) add(208, rint(r, 60, 200), 52);
  // livraisons : klaxon du primeur en retard (195), citron tordu (196)
  const sub = events.includes('primeur'), deliv = (ctx.timeline || []).find((e) => e.type === 'delivery');
  if (deliv && day > 1 && !sub && lateMinute(seed, day) > 0) add(195, Math.max(0, deliv.t - 3), 8);
  if (has(196) && deliv && day > 1 && !sub && !lateMinute(seed, day)) add(196, Math.max(opening, deliv.t) + 26, CLOSE - Math.max(opening, deliv.t) - 26);
  // équipement acheté la veille : camionnette de colis (189), déballage du presse (190)
  const eq = equipBought(state, day);
  if (eq && (eq.any || eq.press)) add(189, BOX_AT, 70, {press:eq.press, visit:ctx.VISIT ?? 12});
  // réputation au maximum : pancarte « Bravo Camille ! » (un jour sur trois au plus)
  if ((state.reputation ?? 0) >= 85 && (day + (seed | 0)) % 3 === 0 && r() < 0.7 && !w.slots[1].rain) add(199, rint(r, 150, 450), 46);
  return out;
}

// ---------- dessin : petits outils ----------
const spr = (pos, px, draw, h, bias) => ({pos, px, h:h || px * 0.04, draw, bias});
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * clamp01(k);
function along(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L && L > 0) return [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L];
    d -= L;
  }
  return pts[pts.length - 1];
}
const pathLen = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
const person = (a, it, i, look = {}) => a.actor(`cw${it.n}.${i}`, () => a.art.personSprite(look, `cw${a.day()}.${it.n}.${i}`));
function place(a, s, x, z, walk = false, y = 0, back = false) { s.pos = [x, y, z]; s.o.walk = walk; s.o.back = back; a.sprite(s); return s; }
const say = (a, s, text, key, x, z, y = 0) => a.bubble([x, y + s.h + 0.35, z], text, key);
const saySince = (a, s, text, key, p, m, from, len = 6) => { if (m >= from && m < from + readTime(len)) say(a, s, text, key, p[0], p[1]); };
// bulle de m = a à b dans la V3.0, allongée du facteur de lecture (src/lecture.js)
const win = (m, a, b) => m > a && m < a + readTime(b - a);
/** Promeneur qui suit un chemin à l'allure v depuis la minute m0 ; renvoie {p, walking, done}. */
function walker(path, v, m, m0 = 0) {
  const d = Math.max(0, (m - m0) * v), L = pathLen(path);
  return {p:along(path, d), walking:d > 0 && d < L, done:d >= L, d};
}
const W = () => globalThis.RW || 960, H = () => globalThis.RH || 540;

// objets
const parasol = (pos, col, closed) => spr(pos, 24, (g) => {
  P(g, -0.4, -22, 0.8, 22, '#e8dcc0');
  if (closed) poly(g, [[0, -23], [-2.2, -9], [2.2, -9]], col);
  else { ell(g, 0, -20, 10, 4, col); P(g, -10, -20, 20, 1, '#ffffff'); ell(g, 0, -22.5, 1, 1, '#e8dcc0'); }
}, 2.2, 0.3);
const cap = (pos, col) => spr(pos, 5, (g) => { P(g, -2.4, -2.2, 4.8, 2.2, col); P(g, 0.6, -0.9, 3.4, 0.9, '#222'); }, 0.2, 0.2);
const cupSprite = (pos, k) => spr(pos, 5, (g) => { g.save(); g.rotate(k); P(g, -1.4, -4, 2.8, 4, '#f4f9fc'); P(g, -1.4, -4, 2.8, 0.8, '#d8312f'); g.restore(); }, 0.18, 0.2);
const sailboat = (pos, dir, hull = '#f2f2f2', sail = '#ffffff', wob = 0) => spr(pos, 40, (g) => {
  g.scale(dir, 1); g.rotate(wob);
  poly(g, [[-14, -4], [14, -4], [10, 0], [-11, 0]], hull); P(g, -14, -4.6, 28, 0.9, '#d8312f'); P(g, -0.4, -34, 0.8, 30, '#6b5a3a');
  poly(g, [[0.8, -33], [0.8, -7], [12, -7]], sail); poly(g, [[-0.8, -30], [-0.8, -7], [-10, -7]], '#f7e3b0');
}, 8, 0.1);
const rescueBoat = (pos, dir, m) => spr(pos, 24, (g) => {
  g.scale(dir, 1);
  poly(g, [[-14, -5], [14, -5], [16, -7], [10, 0], [-12, 0]], '#e8741a'); P(g, -6, -9, 7, 4, '#f2f2f2'); P(g, -5, -8.4, 5, 2, '#2a3b4f');
  P(g, 4, -8, 0.6, 3, '#555'); P(g, -14, -6, 28, 0.8, '#ffffff');
  const t = Math.floor(m * 6) % 2; P(g, -5, -10.6, 2, 1.6, t ? '#2a6fb5' : '#d8312f');
  poly(g, [[-14, 0], [-30, 1.2], [-30, 0]], '#e9f3f8'); // sillage
}, 4, 0.1);
const balloon = (pos, ph) => spr(pos, 60, (g) => {
  ell(g, 0, -42, 15, 17, '#e8a317'); ell(g, 0, -42, 5, 17, '#d8312f'); ell(g, 0, -42, 11, 17, 'rgba(255,255,255,0.0)');
  for (const k of [-1, 1]) P(g, k * 6 - 0.3, -26, 0.6, 12, '#6b5a3a');
  P(g, -4, -14, 8, 6, '#8a5a32'); g.save(); g.fillStyle = '#ffffff'; g.font = '800 5px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('CITRONS', 0, -40 + Math.sin(ph) * 0.4); g.restore();
}, 12, 0.1);
const dinoCostume = (pos, m, flyer) => spr(pos, 52, (g) => {
  const st = Math.floor(m * 3) % 2;
  P(g, -4 + st, -10, 3, 10, '#3d8a46'); P(g, 1 - st, -10, 3, 10, '#3d8a46');
  ell(g, 0, -24, 11, 13, '#4aa656'); ell(g, 0, -20, 7, 8, '#cfe7a8');
  poly(g, [[-9, -22], [-26, -12], [-22, -22], [-10, -28]], '#4aa656'); // queue
  for (let i = 0; i < 4; i++) poly(g, [[-3 + i * 3, -36 + i * 0.6], [-1 + i * 3, -41 + i * 0.6], [0 + i * 3, -36 + i * 0.6]], '#2f6e38');
  ell(g, 7, -40, 7, 6, '#4aa656'); P(g, 9, -38, 8, 4, '#4aa656'); P(g, 10, -37, 6, 1, '#fff'); ell(g, 6, -42, 1.2, 1.2, '#fff'); ell(g, 6.3, -42, 0.6, 0.6, '#111');
  P(g, 9, -26, 5, 1.6, '#4aa656'); if (flyer) P(g, 13, -29, 4, 5, '#fff4c8');
}, 2.1, 0.2);
const brassLine = (pos) => spr(pos, 14, (g) => { P(g, -12, -0.7, 24, 0.7, '#d4af37'); P(g, -12, -0.7, 24, 0.2, '#fff2a8'); }, 0.5, 0.05);
const confetti = (pos, col, ph) => spr(pos, 3, (g) => { g.rotate(ph); P(g, -0.7, -0.4, 1.4, 0.8, col); }, 0.1, 0.1);
const boxSprite = (pos, open) => spr(pos, 14, (g) => { P(g, -7, -9, 14, 9, '#c79a52'); P(g, -7, -9, 14, 1.2, '#8a6a2a'); P(g, -0.6, -9, 1.2, 9, '#e8dcc0');
  if (open) { poly(g, [[-7, -9], [-9, -13], [-2, -11]], '#b88a44'); poly(g, [[7, -9], [9, -13], [2, -11]], '#b88a44'); } }, 0.55, 0.2);
const pressBox = (pos) => spr(pos, 12, (g) => { P(g, -3, -10, 6, 3, '#c9ccd0'); P(g, -1, -12, 2, 2, '#9aa0a6'); P(g, -3.6, -7, 7.2, 2, '#e0a040'); P(g, -2, -5, 4, 5, '#c9ccd0'); }, 0.45, 0.2);
const twistedLemon = (pos) => spr(pos, 6, (g) => { g.rotate(-0.4); ell(g, 0, -2.6, 3.2, 1.8, '#f2d13a'); poly(g, [[2.6, -2.8], [4.6, -4.6], [3.6, -2.2]], '#f2d13a'); poly(g, [[-2.8, -2.4], [-4.4, -0.6], [-2.4, -1.4]], '#f2d13a'); }, 0.22, 0.2);
// pancarte en carton peinte à la main par les clients fidèles (1,8 × 0,6 m) : cœur, texte manuscrit, citron
const signBoard = (pos) => spr(pos, 22, (g) => {
  g.save();
  dropShadow(g, -22, -16.5, 44, 15, 1.2, 0.7, 0.2);
  g.fillStyle = vgrad(g, -16.5, -1.5, '#fffdf6', '#efe4c8'); roundRect(g, -22, -16.5, 44, 15, 1.2); g.fill();
  g.strokeStyle = '#f2c230'; g.lineWidth = 0.9; roundRect(g, -21, -15.5, 42, 13, 0.8); g.stroke();
  heart(g, -17.4, -9.4, 2.3); lemon(g, 17.2, -9.2, 2.1);
  labelText(g, 'Bravo Camille !', -0.2, -6.6, {size:8.5, weight:700, color:'#1f3f7a', maxW:28, family:HAND});
  g.restore();
}, 0.9, 0.3);
const kite = (pos, ph) => spr(pos, 14, (g) => { g.rotate(0.5 + Math.sin(ph) * 0.12); poly(g, [[0, -13], [-5, -6], [0, 0], [5, -6]], '#e23b2e'); poly(g, [[0, -13], [0, 0], [5, -6]], '#f2b21a');
  g.strokeStyle = '#222'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(-4, 8); g.stroke(); }, 0.6, 0.2);
// enseigne de la pharmacie : croix verte et température en chiffres lumineux, sur un mât
const thermo = (pos, txt) => spr(pos, 34, (g) => {
  g.save();
  g.fillStyle = vgrad(g, -26, 0, '#6a7078', '#4a5058'); g.fillRect(-0.9, -25, 1.8, 25);
  dropShadow(g, -11, -36, 22, 12, 1.2, 0.5, 0.2);
  g.fillStyle = '#2a2f36'; roundRect(g, -11, -36, 22, 12, 1.2); g.fill();
  g.fillStyle = '#14181c'; roundRect(g, -10.2, -35.2, 20.4, 10.4, 0.8); g.fill();
  g.fillStyle = '#2fd16a'; g.fillRect(-7.3, -32.8, 2, 6); g.fillRect(-9.3, -30.8, 6, 2); // croix
  labelText(g, txt, 3.2, -27.6, {size:6, weight:700, color:'#ff6a3a', maxW:12});
  g.restore();
}, 1.4, 0.3);
const marketTruck = (pos, open) => spr(pos, 40, (g) => {
  rrect(g, -26, -30, 42, 26, 2, '#e8e0cf'); P(g, -26, -12, 42, 2, '#c0392b'); rrect(g, 16, -22, 14, 18, 2, '#9db9d6'); P(g, 19, -20, 8, 7, '#bfe0f0');
  ell(g, -16, -3, 4.5, 4.5, '#222'); ell(g, 22, -3, 4.5, 4.5, '#222'); ell(g, -16, -3, 2, 2, '#888'); ell(g, 22, -3, 2, 2, '#888');
  if (open) { poly(g, [[-28, -26], [-14, -33], [10, -33], [18, -26]], '#2e9d5a'); P(g, -22, -24, 34, 1.2, '#ffffff'); P(g, -22, -18, 34, 6, '#f2d13a'); }
}, 3.4, 0.2);
const radioSprite = (pos) => spr(pos, 8, (g) => { P(g, -3, -5, 6, 4, '#222'); ell(g, 0, -3, 1.4, 1.4, '#888'); P(g, 1.8, -9, 0.4, 5, '#999'); }, 0.3, 0.2);
// calques
const veil = (g, y0, y1, alpha, rgb = '255,255,255') => {
  if (alpha <= 0.01) return;
  const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, `rgba(${rgb},${alpha * 0.55})`); gr.addColorStop(0.5, `rgba(${rgb},${alpha})`); gr.addColorStop(1, `rgba(${rgb},${alpha * 0.7})`);
  g.fillStyle = gr; g.fillRect(0, y0, W(), y1 - y0);
};
const fogAlpha = (m, dur, top) => Math.min(top, m / 18 * top, Math.max(0, dur - m) / (dur * 0.4) * top);

// ---------- dessin ----------
const D = {};
const Y0 = (project) => { const a = project([0, 14, 130]), b = project([0, SAND, 11]); return [a ? a[1] : 0, b ? b[1] : H()]; };

D[74] = (it, m, a) => { // parasols qui se ferment un à un
  const cols = ['#e23b2e', '#3a7bd5', '#f2b21a', '#2e9d5a', '#e87ab0'], xs = [3, 8.5, 14, 19.5, 25], zs = [14, 17.5, 15, 18.5, 14.5];
  xs.forEach((x, i) => a.sprite(parasol([x, SAND, zs[i]], cols[i], m > 4 + i * 5)));
  const s = person(a, it, 0, {}); place(a, s, xs[0] - 1.6, zs[0] - 1, false, SAND);
  saySince(a, s, m < 12 ? W_PARA : W_STORM_UP, 'cw74', [xs[0] - 1.6, zs[0] - 1], m, 3, 7);
  if (m >= 26) saySince(a, s, W_STORM_UP, 'cw74', [xs[0] - 1.6, zs[0] - 1], m, 26, 7);
};
D[75] = (it, m, a) => { // casquette envolée
  const k = clamp01((m - 10) / 12), capCol = '#2a6fb5';
  const o = m < 10 ? -6 + SPEED_W * m : m < 14 ? 4 + SPEED_R * (m - 10) : m < 22 ? 12.8 : 12.8 + SPEED_W * (m - 22);
  const s = person(a, it, 0, {}); place(a, s, o, LANE, (m < 14 || m >= 22) && Math.floor(m * 3) % 2 === 0);
  if (m < 10) a.sprite(cap([o + 0.05, s.h - 0.1, LANE], capCol));
  else if (k < 1) a.sprite(cap([4 + 9 * k, 1.5 + 2.6 * Math.sin(Math.PI * k) - 3.9 * k, LANE + 9.4 * k], capCol));
  else a.sprite(cap([13, SAND + 0.02, 16], capCol));
  saySince(a, s, W_CAP1, 'cw75', [o, LANE], m, 10);
  saySince(a, s, W_CAP2, 'cw75', [o, LANE], m, 16);
};
D[77] = (it, m, a) => { // brume du matin qui se lève
  const al = fogAlpha(m, it.dur, 0.75);
  a.overlay((g, project) => { const [y0, y1] = Y0(project); veil(g, y0, y1, al); });
  if (al < 0.4) { a.sprite(sailboat([30, 0, 90], 1, '#f2f2f2', '#ffffff', Math.sin(m / 3) * 0.03)); a.sprite(sailboat([-6, 0, 105], -1, '#2a6fb5', '#f7e3b0')); }
  const s = person(a, it, 0, {}), w = walker([[-12, LANE], [30, LANE]], SPEED_W, m, 14);
  if (!w.done) { place(a, s, w.p[0], w.p[1], w.walking && Math.floor(m * 3) % 2 === 0); saySince(a, s, X_FOG2, 'cw77', w.p, m, 22); if (al < 0.5) saySince(a, s, X_FOG3, 'cw77', w.p, m, 70, 8); }
};
D[185] = (it, m, a) => { // brouillard épais : seules des silhouettes passent
  const al = fogAlpha(m, it.dur, 0.62);
  a.overlay((g) => { veil(g, 0, H(), al); });
  for (let i = 0; i < 4; i++) {
    const s = person(a, it, i, {}), dir = i % 2 ? -1 : 1, path = dir > 0 ? [[-12, LANE + i * 0.5], [40, LANE + i * 0.5]] : [[40, LANE + i * 0.5], [-12, LANE + i * 0.5]];
    const w = walker(path, SPEED_W * 0.8, m, 8 + i * 22); if (!w.done && w.d > 0) place(a, s, w.p[0], w.p[1], Math.floor(m * 3) % 2 === 0);
  }
  if (win(m, 24, 31)) a.bubble(a.camHead(), X_FOG1, 'camille');
};
D[82] = (it, m, a) => { // arc-en-ciel après l'averse
  const al = Math.min(1, m / 6, (it.dur - m) / 10) * 0.55;
  a.overlay((g, project) => {
    const l = project([-40, 0, 190]), r = project([75, 0, 190]), t = project([17, 60, 190]);
    if (!l || !r || !t) return;
    const cx = (l[0] + r[0]) / 2, rx = (r[0] - l[0]) / 2, fy = (l[1] + r[1]) / 2, ry = fy - t[1];
    g.save(); g.lineWidth = Math.max(2, rx * 0.012);
    ['#e23b2e', '#f28a1f', '#f2d13a', '#4cae4f', '#3a8fd8', '#4a4fbf', '#8a4fbf'].forEach((c, i) => {
      g.strokeStyle = c; g.globalAlpha = al; g.beginPath(); g.ellipse(cx, fy, rx - i * g.lineWidth, ry - i * g.lineWidth * 0.9, 0, Math.PI, 2 * Math.PI); g.stroke();
    });
    g.restore();
  });
  for (let i = 0; i < 3; i++) {
    const s = person(a, it, i, {}), w = walker([[-12, LANE + i * 0.6], [30, LANE + i * 0.6]], SPEED_W, m, 3 + i * 6);
    if (!w.done && w.d > 0) { place(a, s, w.p[0], w.p[1], Math.floor(m * 3) % 2 === 0); if (i === 0) saySince(a, s, X_RAINBOW, 'cw82', w.p, m, 9 + 5, 7); if (i === 2) saySince(a, s, X_SUN, 'cw82', w.p, m, 22, 7); }
  }
};
D[212] = (it, m, a) => { // le joggeur de l'ouverture
  const s = person(a, it, 0, {...a.art.JOGGER, shirt:'#2a6fb5'}), w = walker([[-12, 5.9], [42, 5.9]], SPEED_R, m);
  if (w.done) return;
  place(a, s, w.p[0], w.p[1], Math.floor(m * 4) % 2 === 0);
  if (Math.abs(w.p[0] + 1.3) < 3) { saySince(a, s, X_JOG1, 'cw212', w.p, m, w.d / SPEED_R - 1, 3); if (m > w.d / SPEED_R - 1) a.bubble(a.camHead(), X_JOG_C, 'camille'); }
};
D[83] = (it, m, a) => { // le mime imite Camille
  const spot = [-4.3, 4.7], inM = 12, s = person(a, it, 0, {hat:true, h:44, shirt:'#f2f2f2', pants:'#111111', skin:'#f6f6f6'}), w = walker([[-12, 5.8], [spot[0], 5.8], spot], SPEED_W, m);
  place(a, s, w.p[0], w.p[1], !w.done && Math.floor(m * 3) % 2 === 0 || (w.done && m > inM && Math.floor(m * 1.2) % 2 === 0));
  for (let i = 0; i < 2; i++) { const v = person(a, it, 1 + i, {}), vx = -7.4 - i * 1.4; if (m > inM + 4 + i * 3) place(a, v, vx, 5.5); }
  if (m > inM + 4) a.bubble(a.camHead(), G_MIME, 'camille');
  if (m > inM + 14) { const v = person(a, it, 1, {}); say(a, v, G_BRAVO, 'cw83b', -7.4, 5.5); }
  if (m > inM + 28) { const v = person(a, it, 2, {}); say(a, v, G_FUNNY, 'cw83c', -8.8, 5.5); }
};
D[84] = (it, m, a) => { // photo à cheval sur le méridien
  const x = 15, tour = person(a, it, 0, {}), ph = person(a, it, 1, {});
  a.sprite(brassLine([x, 0.01, 7.4]));
  const w = walker([[-12, LANE], [x - 0.4, LANE], [x, 7.4]], SPEED_W * 1.3, m);
  place(a, tour, w.p[0], w.p[1], !w.done && Math.floor(m * 3) % 2 === 0);
  place(a, ph, x - 3.2, 5.6, false);
  if (w.done) {
    saySince(a, tour, G_MERID, 'cw84', [x, 7.4], m, 12, 8); saySince(a, ph, G_SMILE, 'cw84p', [x - 3.2, 5.6], m, 21, 6);
    if (m > 28 && m < 29.5) a.overlay((g, project) => { const q = project([x - 3.2, 1.4, 5.6]); if (!q) return; const R = 40; const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], R);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(q[0] - R, q[1] - R, 2 * R, 2 * R); });
    if (m > 29.5) saySince(a, ph, G_FRAME, 'cw84q', [x - 3.2, 5.6], m, 30, 7);
  }
};
D[85] = (it, m, a) => { // dinosaure du Paléospace
  const stop = 28, x = m < stop ? 36 - m * (30 / stop) : m < stop + 20 ? 6 : 6 - (m - stop - 20) * 1.1;
  a.sprite(dinoCostume([x, 0, 6.3], m, m > stop - 2 && m < stop + 24));
  const kid = person(a, it, 0, a.art.KID), w = walker([[-12, 5.9], [4.2, 5.9]], SPEED_W, m, 8);
  place(a, kid, w.p[0], w.p[1], w.walking && Math.floor(m * 3) % 2 === 0); if (w.done) kid.pos[0] = 4.2 - Math.max(0, m - stop - 24) * 0.9;
  if (m >= stop - 8 && m < stop - 8 + BUB) a.bubble([x, 2.7, 6.3], G_PALEO1, 'cw85');
  if (m >= stop && m < stop + readTime(7)) a.bubble([x, 2.7, 6.3], G_PALEO2, 'cw85');
  if (m >= stop + 8 && m < stop + 8 + readTime(7)) a.bubble([kid.pos[0], kid.h + 0.35, kid.pos[2]], G_PALEO3, 'cw85k');
};
D[86] = (it, m, a) => { // voilier qui tire un bord près de la plage
  const dir = it.side > 0 ? -1 : 1, x = dir < 0 ? 44 - 0.9 * m : -14 + 0.9 * m;
  a.sprite(sailboat([x, 0, 78], dir, '#f2f2f2', '#ffffff', Math.sin(m / 4) * 0.04));
  if (win(m, 18, 26)) a.bubble([x, 5, 78], G_BOAT, 'cw86');
};
D[88] = (it, m, a) => { // bateau des sauveteurs à toute allure
  const dir = it.side > 0 ? -1 : 1, x = dir < 0 ? 44 - 2.4 * m : -14 + 2.4 * m;
  if (!a.mesh) a.sprite(rescueBoat([x, 0, 88], dir, m));
  else { // canot pneumatique des sauveteurs en 3D (boat3d.js) : boudins, console, gyrophare qui clignote, sillage
    const t = performance.now() / 1000;
    drawBoat(a, 'rescue', x, -2.55, 88, dir, {speed:1, swell:1, phase:0.7, extra:[rescueLight(Math.floor(t * 4) % 2)], decals:(p, sc) => [
      ...flankText('rescue', p, sc.project, sc.camF, sc.camPos, [{x:4.6, text:'SAUVETAGE', size:24, w:2.4, f:0.62}]),
      ...deckCrew('rescue', p, sc.project, sc.camF, [{x:3.3, y:0.3, look:{coat:'#e8741a', hat:'#f2f2f2'}}, {x:1.6, y:0.3, look:{coat:'#f2c230', hat:'#f2f2f2'}}])]});
  }
  const s = person(a, it, 0, {}); place(a, s, 12, 7.2, false, 0, true); if (win(m, 6, 14)) say(a, s, G_RESCUE, 'cw88', 12, 7.2);
};
D[89] = (it, m, a) => { // un passant trébuche sur le skate de Camille (jour 1)
  const path = [[-12, 3.9], [SKATE_AT[0] - 1.3, 2.9], [SKATE_AT[0] - 0.3, 2.65]], s = person(a, it, 0, {}), v = SPEED_W, tTrip = pathLen(path) / v, tm = m - tTrip;
  let x, z, y = 0, walk = true;
  if (tm < 0) [x, z] = along(path, m * v);
  else if (tm < 10) { [x, z] = path[2]; walk = false; y = tm < 3 ? 0.18 * Math.sin(Math.PI * tm / 3) : 0; x += 0.3 * clamp01(tm / 3); }
  else { x = path[2][0] + 0.3 + (tm - 10) * v; z = 2.5 + (tm - 10) * 0.2; }
  place(a, s, x, z, walk && Math.floor(m * 3) % 2 === 0, y);
  saySince(a, s, G_TRIP, 'cw89', [x, z], m, tTrip, 6);
  if (tm > readTime(6) && tm < readTime(12)) a.bubble(a.camHead(), G_TRIP_C, 'camille');
};
D[90] = (it, m, a) => { // mariage : pluie de confettis sur la digue
  const path = [[-12, LANE + 0.4], [10, LANE + 0.4]], w = walker(path, 0.5, m), bride = person(a, it, 0, {dress:true, long:true, shirt:'#ffffff', hair:'#6a4a2a', h:40});
  const groom = person(a, it, 1, {shirt:'#222a3a', pants:'#222a3a', h:46});
  place(a, bride, w.p[0], w.p[1], !w.done && Math.floor(m * 2) % 2 === 0); place(a, groom, w.p[0] - 0.9, w.p[1], !w.done && Math.floor(m * 2) % 2 === 0);
  for (let i = 0; i < 4; i++) { const gs = person(a, it, 2 + i, {}); place(a, gs, w.p[0] - 2.2 - i * 0.9, w.p[1] + (i % 2) * 0.5, !w.done && Math.floor(m * 2 + i) % 2 === 0); }
  const cols = ['#e23b2e', '#f2d13a', '#3a8fd8', '#4cae4f', '#ffffff', '#e87ab0'], t0 = 14, d = m - t0;
  if (d > 0 && d < 24) for (let i = 0; i < 26; i++) {
    const ph = (i * 0.618) % 1, fall = (d * 0.12 + ph) % 1, dx = (i % 7 - 3) * 0.45 + Math.sin(d + i) * 0.3;
    a.sprite(confetti([w.p[0] - 0.3 + dx, 2.4 * (1 - fall) + 0.1, w.p[1] - 0.6 + (i % 5) * 0.3], cols[i % cols.length], d + i));
  }
  if (win(m, 10, 17)) say(a, groom, G_WED1, 'cw90', w.p[0] - 0.9, w.p[1]); if (win(m, 22, 29)) { const g0 = person(a, it, 2, {}); say(a, g0, G_WED2, 'cw90b', w.p[0] - 2.2, w.p[1]); }
};
D[93] = (it, m, a) => { // orage au loin sur Le Havre : les gens regardent l'horizon
  for (let i = 0; i < 3; i++) { const s = person(a, it, i, {}); place(a, s, 4 + i * 1.7, 9.2, false, 0, true); }
  a.overlay((g, project) => { const q = project([60, 6, 220]); if (!q) return; const f = Math.floor(m * 2) % 7 === 0 ? 0.5 : 0.1; const R = 150;
    const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); gr.addColorStop(0, `rgba(255,255,230,${f})`); gr.addColorStop(1, 'rgba(255,255,230,0)'); g.fillStyle = gr; g.fillRect(q[0] - R, q[1] - R, 2 * R, 2 * R); });
  const s0 = person(a, it, 0, {}); saySince(a, s0, X_STORM1, 'cw93', [4, 9.2], m, 6); saySince(a, person(a, it, 1, {}), X_STORM2, 'cw93b', [5.7, 9.2], m, 20);
};
D[186] = (it, m, a) => { // l'orage éclate : éclairs, Camille se dépêche
  const k = Math.floor(m * 3) % 11;
  if (k === 0 || k === 2) a.overlay((g) => { g.fillStyle = k === 0 ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.22)'; g.fillRect(0, 0, W(), H()); });
  if (m < 1 || (m > 14 && m < 15)) a.sound('tonnerre');
  if (win(m, 2, 9)) a.bubble(a.camHead(), X_STORM_C, 'camille');
  if (win(m, 14, 21)) a.bubble(a.camHead(), X_THUNDER, 'camille');
};
D[183] = (it, m, a) => { // averse soudaine : tout le monde sous l'auvent
  const spots = [[-3.2, 4.9], [-2.2, 5.3], [-0.9, 5.2], [0.3, 5.0]];
  spots.forEach(([x, z], i) => {
    const s = person(a, it, i, {}), w = walker([[-12, LANE + 0.3 * i], [x, z]], SPEED_R, m, i * 2.4);
    if (w.d > 0) place(a, s, w.p[0], w.p[1], !w.done && Math.floor(m * 5) % 2 === 0);
    if (w.done && i === 1) saySince(a, s, X_SHOWER1, 'cw183', w.p, m, 8 + i, 6);
    if (w.done && i === 3) saySince(a, s, X_SHOWER2, 'cw183b', w.p, m, 16, 6);
  });
  if (win(m, 22, 28)) a.bubble(a.camHead(), X_SHOWER3, 'camille');
};
D[184] = (it, m, a) => { // le vent emporte les gobelets
  if (m < 3) a.sprite(cupSprite([-0.6, 0.95, 3.4], 0));
  for (let i = 0; i < 4; i++) {
    const d = m - 3 - i * 0.6; if (d < 0 || d > 20) continue;
    const x = -0.6 + 1.8 * d, z = 3.4 + 0.15 * d * (i % 2 ? 1 : -1) + 0.2 * Math.sin(d), y = Math.max(0.03, 0.95 + 1.2 * Math.sin(Math.min(1, d / 5) * Math.PI) - 0.2 * d);
    a.sprite(cupSprite([x, y, z], d * 2.5 + i));
  }
  if (win(m, 3, 9)) a.bubble(a.camHead(), W_CUPS, 'camille'); if (win(m, 14, 20)) a.bubble(a.camHead(), W_CUPS2, 'camille');
};
D[94] = (it, m, a) => { // cerf-volant pris dans l'auvent
  const kid = person(a, it, 0, a.art.KID), k = clamp01(m / 14), caught = m >= 14;
  place(a, kid, lerp(-9, -5.2, k), 5.7, !caught && Math.floor(m * 3) % 2 === 0);
  a.sprite(kite(caught ? [-1.7, 2.05, 3.4] : [lerp(-9, -2, k), 3.2 + Math.sin(m) * 0.4, lerp(7, 3.4, k)], m));
  const k1 = 14 + readTime(6), k2 = k1 + readTime(7) + 2, k3 = k2 + readTime(7); // bulles à la suite, puis il repart (21,8 ; 32,9 ; 42)
  if (m > 14 && m < k1) a.bubble(a.camHead(), W_KITE, 'camille'); if (m > k1 && m < k1 + readTime(7)) say(a, kid, W_KITE_SORRY, 'cw94', -5.2, 5.7);
  if (m > k2 && m < k3) say(a, kid, W_KITE_THX, 'cw94b', -5.2, 5.7);
  if (m > k3) kid.pos[0] -= (m - k3) * SPEED_W;
};
D[187] = (it, m, a) => { // thermomètre de la pharmacie
  a.sprite(thermo([29.5, 0, 7.3], `${it.temps[Math.min(2, Math.floor(m / 240))]} °C`), true);
};
D[188] = (it, m, a) => { // montgolfière publicitaire
  const dir = it.side > 0 ? -1 : 1, x = dir < 0 ? 60 - m * 0.8 : -26 + m * 0.8;
  a.sprite(balloon([x, 20 + Math.sin(m / 9) * 1.2, 95], m / 5));
  if (win(m, 30, 37)) { const s = person(a, it, 0, {}); place(a, s, 14, 8.6, false, 0, true); say(a, s, G_BALLOON, 'cw188', 14, 8.6); }
};
// camionnette Colibri en 3D (colibri.js) : maillages, logo du flanc et chauffeur derrière les vitres (dir : sens de marche)
function colibriVan(a, x, dir, driver) {
  const p = colibriPose(x, dir), sc = a.scene;
  if (!a.mesh || !sc) return p;
  for (const m of colibriMeshes(p, sc.sunny)) a.mesh(m);
  if (sc.project && sc.camPos) for (const s of colibriDecals(p, sc.project, sc.camF, sc.camPos, driver)) a.sprite(s, true);
  return p;
}
D[189] = (it, m, a) => { // camionnette de colis, livreur au stand, puis le presse déballé
  const park = 14, tIn = 14, tOut = 14, v = SPEED_W * 1.6, path = [[park - 1.4, 6.9], [park - 2, LANE], [-3, LANE], [-3, 4.9]], L = pathLen(path), tStay = tIn + L / v;
  // freine en arrivant, démarre doucement en repartant (mêmes positions aux mêmes minutes)
  const kIn = clamp01(m / tIn), kOut = clamp01((m - it.dur + tOut) / tOut);
  const vx = m < tIn ? lerp(46, park, 1 - (1 - kIn) * (1 - kIn)) : m < it.dur - tOut ? park : lerp(park, -16, kOut * kOut);
  const dr = person(a, it, 0, {shirt:'#e8741a', pants:'#2b3046', hair:'#3a2a1a'});
  const t1 = tStay + readTime(6), t2 = tStay + readTime(12); // fin de sa réplique, de celle de Camille
  const go = m < t2 ? walker(path, v, m, tIn) : walker([...path].reverse(), v, m, t2);
  colibriVan(a, vx, -1, m < tIn || (m > t2 && go.done));
  if (m >= tIn && !(m > t2 && go.done)) { place(a, dr, go.p[0], go.p[1], go.walking && Math.floor(m * 3) % 2 === 0); dr.o.crate = m < tStay; }
  if (m >= tStay && m < t1) say(a, dr, G_BOX1, 'cw189', -3, 4.9);
  if (m >= t1 && m < t2) a.bubble(a.camHead(), G_BOX2, 'camille');
  if (m >= tStay) a.sprite(boxSprite([-0.2, 0.9, 3.35], m > tStay + 20));
  if (it.press && m > tStay + readTime(24)) { a.sprite(pressBox([-1.2, 0.9, 3.4])); if (m < tStay + readTime(31)) a.bubble(a.camHead(), G_PRESS, 'camille'); }
};
D[195] = (it, m, a) => { // le primeur en retard klaxonne
  if (a.once(it, 'horn')) a.sound('klaxon');
  if (win(m, 1, 7)) a.bubble([a.pos.TRUCK_PARK[0] ?? 24, 3, a.pos.TRUCK_PARK[1] ?? 7], G_HORN, 'cw195');
};
D[196] = (it, m, a) => { // citron tout tordu offert par le primeur
  a.sprite(twistedLemon([-1.5, 0.92, 3.3]));
  if (m < readTime(7)) a.bubble(a.camHead(), G_LEMON, 'camille');
};
D[199] = (it, m, a) => { // clients fidèles : pancarte « Bravo Camille ! »
  const xs = [-5.4, -3.6, -1.8], zs = 5.6;
  for (let i = 0; i < 3; i++) {
    const s = person(a, it, i, {}), w = walker([[-12, 6.1], [xs[i], zs]], SPEED_W * 1.2, m, i * 1.5), left = m > it.dur - 12;
    const pp = left ? [xs[i] - (m - it.dur + 12) * SPEED_W, zs] : w.p;
    place(a, s, pp[0], pp[1], (!w.done || left) && Math.floor(m * 3) % 2 === 0);
  }
  if (m > 12 && m < it.dur - 10) a.sprite(signBoard([-3.6, 1.3, zs - 0.1]));
  if (win(m, 14, 21)) { const s = person(a, it, 1, {}); say(a, s, G_FANS, 'cw199', -3.6, zs); }
};
D[207] = (it, m, a) => { // grève du train
  const s = person(a, it, 0, {}), w = walker([[-12, LANE], [34, LANE]], SPEED_W, m);
  place(a, s, w.p[0], w.p[1], !w.done && Math.floor(m * 3) % 2 === 0); if (Math.abs(w.p[0] - 0) < 5) saySince(a, s, X_TRAIN1, 'cw207', w.p, m, w.d / SPEED_W - 4, 8);
};
D[208] = (it, m, a) => { // panne du petit train : une famille arrive avec ses sacs
  const look = [{}, {dress:true}, a.art.KID, a.art.KID];
  look.forEach((l, i) => { const s = person(a, it, i, l), w = walker([[-12, LANE + 0.2 * i], [30, LANE + 0.2 * i]], SPEED_W * 0.85, m, i * 1.2);
    place(a, s, w.p[0], w.p[1], !w.done && Math.floor(m * 3) % 2 === 0); s.o.crate = false;
    if (i === 0 && Math.abs(w.p[0] - 1) < 6) saySince(a, s, X_TRAIN2, 'cw208', w.p, m, w.d / (SPEED_W * 0.85) - 5 + i, 7);
    if (i === 1 && Math.abs(w.p[0] - 1) < 6) saySince(a, s, X_TRAIN3, 'cw208b', w.p, m, w.d / (SPEED_W * 0.85) - 5 + 1.2, 7); });
};
D[91] = (it, m, a) => { // le petit chien du n° 36 revient seul, puis son maître le retrouve
  const spot = [0.3, 3.0], tIn = it.visit ?? 12, path = [[-12, 5.8], [spot[0], 5.8], spot], v = pathLen(path) / tIn, stayEnd = it.dur - tIn;
  const w = m < stayEnd ? walker(path, v, m) : walker([...path].reverse(), v, m, stayEnd);
  a.sprite(a.art.dog([w.p[0], 0, w.p[1]], w.walking ? m : 0));
  if (m > tIn) a.sprite(spr([spot[0] + 0.5, 0, spot[1] + 0.3], 6, (g) => { ell(g, 0, -1.6, 3, 1.6, '#c9ccd0'); ell(g, 0, -2, 2.2, 0.9, '#7ec8e8'); }, 0.2, 0.2));
  const tOwner = stayEnd - 14, ow = walker([[-12, 5.8], [spot[0] - 2, 5.8]], SPEED_R, m, tOwner), owner = person(a, it, 0, {});
  if (ow.d > 0) { const gone = m > it.dur - 8; place(a, owner, gone ? ow.p[0] - (m - it.dur + 8) * SPEED_W : ow.p[0], ow.p[1], Math.floor(m * 4) % 2 === 0); }
  const d1 = tIn + 1 + readTime(5), d2 = stayEnd - 5 + readTime(6);
  if (m >= tIn + 1 && m < d1) a.bubble(a.camHead(), G_DOG1, 'camille');
  if (m >= d1 && m < d1 + readTime(6)) a.bubble(a.camHead(), G_DOG_C, 'camille');
  if (m >= stayEnd - 5 && m < d2) a.bubble([spot[0] - 2, 2.2, 5.8], G_DOG2, 'cw91');
  if (m >= d2 && m < d2 + readTime(6)) a.bubble(a.camHead(), G_DOG_THX, 'camille');
};
D[225] = (it, m, a) => { // le maître-nageur prévient pour le drapeau rouge
  const spot = [0.55, 3.15], tIn = it.visit ?? 12, path = [[-12, 5.8], [spot[0], 5.8], spot], talk = it.steps.length * BUB;
  const s = person(a, it, 0, {shirt:'#d8312f', pants:'#f2f2f2', hair:'#e2c070', h:46});
  let p, walking = true, idx = -1;
  if (m < tIn) p = along(path, m * pathLen(path) / tIn);
  else if (m < tIn + talk) { p = spot; walking = false; idx = Math.floor((m - tIn) / BUB); } else p = along([...path].reverse(), (m - tIn - talk) * pathLen(path) / tIn);
  place(a, s, p[0], p[1], walking && Math.floor(m * 3) % 2 === 0);
  const st = it.steps[idx]; if (st) { if (st.who === 'c') a.bubble(a.camHead(), st.text, 'camille'); else say(a, s, st.text, 'cw225', p[0], p[1]); }
};
D[227] = (it, m, a) => { // coucher de soleil rouge
  const al = Math.min(1, m / 15, (it.dur - m) / 12) * 0.32;
  a.overlay((g, project) => { const [y0, y1] = Y0(project); const gr = g.createLinearGradient(0, y0 - 80, 0, y1); gr.addColorStop(0, 'rgba(255,90,40,0)'); gr.addColorStop(0.7, `rgba(255,90,40,${al})`); gr.addColorStop(1, `rgba(255,140,60,${al * 0.6})`);
    g.fillStyle = gr; g.fillRect(0, Math.max(0, y0 - 80), W(), y1 - y0 + 80); });
  const s = person(a, it, 0, {}); place(a, s, 3.2, 9.4, false, 0, true); saySince(a, s, V_SUNSET, 'cw227', [3.2, 9.4], m, 14, 8);
};
D[230] = (it, m, a) => { // le camion du marché s'installe derrière la promenade
  const x = lerp(46, 20, 1 - (1 - clamp01(m / 20)) ** 2), open = m > 24, sc = a.scene; // freine en arrivant
  if (a.mesh && sc && typeof T !== 'undefined') { // camion 3D (market-truck.js)
    const p = marketPose(x, open);
    for (const mesh of marketMeshes(p, sc.sunny)) a.mesh(mesh);
    if (m > 20) a.obstacle?.(marketBox(p));
    if (sc.project && sc.camPos) for (const s of marketDecals(p, sc.project, sc.camF, sc.camPos, m < 22)) a.sprite(s, true);
  } else a.sprite(marketTruck([x, 0, MARKET.z], open), true);
  if (win(m, 26, 34)) a.bubble([20, 3.6, 7.6], V_MARKET, 'cw230');
  if (win(m, 40, 48)) { const s = person(a, it, 0, {}); place(a, s, 14.5, LANE, false); say(a, s, V_MARKET2, 'cw230b', 14.5, LANE); }
};
D[233] = (it, m, a) => { // la radio annonce la canicule
  const s = person(a, it, 0, {}), spot = [3.8, 5.4], path = [[-12, 5.8], [spot[0], 5.8], spot], w = walker(path, SPEED_W * 1.2, m);
  const stay = pathLen(path) / (SPEED_W * 1.2), leaving = m > stay + 22, p = leaving ? [spot[0] - (m - stay - 22) * SPEED_W, spot[1]] : w.p;
  place(a, s, p[0], p[1], (!w.done || leaving) && Math.floor(m * 3) % 2 === 0); if (m >= stay) a.sprite(radioSprite([p[0] + 0.3, 0.9, p[1]]));
  saySince(a, s, V_RADIO, 'cw233', p, m, stay + 1, 9); if (m > stay + 1 + readTime(9) && m < stay + 1 + readTime(16)) a.bubble(a.camHead(), V_RADIO_C, 'camille');
};

/** Une image d'une animation météo (api du registre). */
export function drawWeather(it, m, a) { const f = D[it.n]; if (f) f(it, m, a); }

registerAnimations({id:'catalog-weather', plan:planWeather, draw:drawWeather,
  sounds:{
    klaxon:({ctx, out, tone}) => { const t = ctx.currentTime; tone(420, t, 0.22, 'square', 0.12); tone(420, t + 0.3, 0.3, 'square', 0.12); },
    tonnerre:({ctx, out, noise}) => {
      const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 260; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 2.5);
    },
  }});
