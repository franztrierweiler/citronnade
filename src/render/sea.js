// État de la mer du jour, d'après le temps réel (truthOf : mer et vent), cohérent avec le bulletin lu la veille.
// Pur : la scène s'en sert pour teinter la mer, et la couche animée (sea-layer.js) pour ses vagues, moutons et ressac.
import { truthOf } from '../sim/weather.js';

const LOOK = {
  'calme':      {colors:['#2f7ac0', '#3280c6'], grey:['#76828b', '#79858e'], waves:14, whitecaps:0,  surf:0.25},
  'peu agitée': {colors:['#3a80b8', '#3c84bc'], grey:['#6e7a83', '#717d86'], waves:45, whitecaps:8,  surf:0.55},
  'agitée':     {colors:['#2c5f86', '#2f638a'], grey:['#5d676f', '#606a72'], waves:95, whitecaps:45, surf:1},
};

/** dayWeather = {slots} ; rain = pluie dans la tranche affichée (mer grise).
 *  → {state, wind, colors:[c1, c2], grey, waves, whitecaps, surf, glitter} */
export function seaState(dayWeather, rain = false) {
  const t = truthOf(dayWeather), look = LOOK[t.sea] || LOOK['peu agitée'];
  return {state:t.sea, wind:t.wind, colors:rain ? look.grey : look.colors, grey:!!rain,
    waves:look.waves + (t.sea === 'calme' ? 0 : t.wind * 5), whitecaps:look.whitecaps, surf:look.surf, glitter:t.sea === 'calme' && !rain};
}

// ---------- mouvement de la mer (temps réel, en secondes) ----------
// Les crêtes et les moutons naissent, avancent vers le rivage en dérivant avec le vent, puis s'effacent ;
// le ressac monte sur le sable et se retire par cycles ; les reflets clignotent. Tout est pur : t en secondes.

const MOTION = {
  'calme':      {speed:0.12, drift:0.05, life:11,  period:9,   reach:0.9, glint:0.6, crest:0.45},
  'peu agitée': {speed:0.45, drift:0.25, life:7,   period:7,   reach:2.2, glint:1,   crest:1},
  'agitée':     {speed:1.1,  drift:0.7,  life:4.5, period:5.5, reach:4,   glint:1.6, crest:1.25},
};
/** Amplitude et vitesse du mouvement selon l'état de la mer.
 *  → {speed (m/s vers le rivage), drift (m/s le long de la côte), life (s, vie d'une crête),
 *     period (s, cycle du ressac), reach (m, montée du ressac sur le sable), glint (vitesse des reflets),
 *     crest (opacité relative des crêtes)} */
export function seaMotion(sea) {
  const m = MOTION[sea.state] || MOTION['peu agitée'], w = sea.wind || 0;
  return {...m, speed:m.speed * (1 + w * 0.08), drift:m.drift * (1 + w * 0.15)};
}

const frac = (v) => v - Math.floor(v);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
/** Enveloppe d'apparition sur une vie u ∈ [0, 1[ : 0 au début et à la fin, 1 au milieu, sans à-coup. */
export const fadeEnv = (u) => { const s = Math.sin(Math.PI * u); return s * s; };

/** Éléments de la mer du jour, tirés une fois (r = générateur 0..1) ; positions de base dans le monde (mètres).
 *  → {waves:[{x, z, len, a, ph, seed}], caps:[{x, z, w, ph, seed}], glints:[{x, z, w, ph}]} */
export function seaItems(sea, r) {
  const waves = [], caps = [], glints = [];
  for (let i = 0; i < sea.waves; i++) waves.push({x:-60 + r() * 200, z:76 + r() * r() * 300, len:2.5 + r() * 3.5 + sea.wind * 0.6, a:0.25 + r() * 0.25, ph:r(), seed:i});
  for (let i = 0; i < sea.whitecaps; i++) caps.push({x:-50 + r() * 180, z:76 + r() * r() * 220, w:0.6 + r() * 0.8, ph:r(), seed:1000 + i});
  if (sea.glitter) for (let i = 0; i < 120; i++) glints.push({x:-40 + r() * 160, z:76 + r() * r() * 260, w:0.3 + r() * 0.6, ph:r() * 7});
  return {waves, caps, glints};
}

/** Une crête (ou un mouton, lifeK < 1) à l'instant t : {x, z, alpha}. Elle avance vers le rivage et dérive le long
 *  de la côte ; à chaque nouvelle vie elle renaît ailleurs (décalage tiré du numéro de vie), quand alpha = 0. */
export function crestAt(it, m, t, lifeK = 1) {
  const life = m.life * lifeK, v = t / life + it.ph, n = Math.floor(v), u = v - n, age = u * life;
  const x = it.x + (hash(it.seed * 31 + n) - 0.5) * 24 + m.drift * age, z = it.z + (hash(it.seed * 17 + n) - 0.5) * 10 - m.speed * age;
  return {x, z:Math.max(74, z), alpha:fadeEnv(u)};
}

/** Ressac à l'instant t, vague k parmi rows (déphasées) : {up (m de montée sur le sable, 0..reach), alpha}.
 *  Montée rapide (35 % du cycle), retrait plus lent pendant lequel l'écume s'efface. */
export function surfAt(m, t, k = 0, rows = 1) {
  const u = frac(t / m.period + k / rows + 0.13 * k);
  if (u < 0.35) { const s = u / 0.35, e = 1 - (1 - s) * (1 - s); return {up:m.reach * e, alpha:0.55 + 0.4 * s}; }
  const s = (u - 0.35) / 0.65, e = 0.5 - 0.5 * Math.cos(Math.PI * s);
  return {up:m.reach * (1 - e), alpha:0.95 * (1 - s) * (1 - s) + 0.55 * s * s * s};
}

/** Éclat d'un reflet à l'instant t (0..1) : bref et irrégulier, plus rapide par mer agitée. */
export function glintAt(g, m, t) {
  const a = Math.sin(t * 4 * m.glint + g.ph) * Math.sin(t * 1.3 * m.glint + g.ph * 2.1);
  return a > 0.35 ? Math.min(1, (a - 0.35) * 2.6) : 0;
}

/** Intensité des éléments animés : atténuée au crépuscule et la nuit, et sous la pluie (mer grise). */
export function seaDim(phase, grey) { return (phase === 'night' ? 0.35 : phase === 'dusk' ? 0.7 : 1) * (grey ? 0.75 : 1); }
