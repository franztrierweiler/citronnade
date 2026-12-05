// N° 274 : une petite fille en robe d'été vient offrir à Camille un petit bouquet acheté au marché (parfois, un parent
// attend un peu plus loin) ; Camille remercie et pose le bouquet dans un gobelet sur la table, où il reste jusqu'au soir.
// Une à trois fois dans l'été, un beau jour, jamais deux fois la même semaine.
// Pur et testé sous Node : générateur propre (ventes et autres animations inchangées) ; anims.js place la visite et dessine.
import { createRng } from '../sim/rng.js';
import { dateOfDay } from '../sim/calendar.js';
import { fineDay } from './bikers.js';
import { asDrawn, keepReal } from '../sim/weather.js';
import { PHRASES } from './phrases.js';

export const FLOWERS_N = 274;
const FIRST_DAY = 2;                 // pas le premier jour (policier, maire)
const AT_FROM = 60, AT_TO = 480;     // visite entre 10 h et 17 h
const DRESSES = ['#f28bb5', '#7cc4ef', '#f6d04d', '#ffffff', '#b98be0', '#8fd19e'];

// semaine du calendrier (lundi → dimanche)
const MONDAY_SHIFT = (dateOfDay(1).weekday + 6) % 7;
export const weekOf = (day) => Math.floor((day - 1 + MONDAY_SHIFT) / 7);

/** Jours des fleurs : une à trois fois dans l'été, de beaux jours, jamais deux fois la même semaine. */
export function flowerDays(seed, real) {
  const weather = asDrawn(real); // météo tirée (14 juillet fixé) : mêmes jours qu'avant ailleurs
  const r = createRng(((seed | 0) * 7919 + 274) >>> 0);
  const fine = [];
  for (let d = FIRST_DAY; d <= weather.length; d++) if (fineDay(weather[d - 1])) fine.push(d);
  const want = 1 + Math.floor(r() * 3), days = [];
  for (let tries = 0; tries < 40 && days.length < want && fine.length; tries++) {
    const d = fine[Math.floor(r() * fine.length)];
    if (!days.some((x) => weekOf(x) === weekOf(d))) days.push(d);
  }
  return keepReal(days, (d) => fineDay(real[d - 1])).sort((a, b) => a - b);
}

/** Visite du jour, ou null : {n, kind:'flowers', t (souhaité), steps, parent, dress}. anims.js fixe t, dur et give. */
export function planFlowers(day, state) {
  if (!flowerDays(state.seed, state.weather).includes(day)) return null;
  const r = createRng(((state.seed | 0) * 6007 + day * 97 + 274) >>> 0);
  const v = PHRASES.fleurs_v[Math.floor(r() * PHRASES.fleurs_v.length)];
  const c = PHRASES.fleurs_c[Math.floor(r() * PHRASES.fleurs_c.length)];
  return {n:FLOWERS_N, kind:'flowers', t:AT_FROM + Math.floor(r() * (AT_TO - AT_FROM)), steps:[{who:'v', text:v}, {who:'c', text:c}],
    parent:r() < 0.6, dress:DRESSES[Math.floor(r() * DRESSES.length)]};
}

/** Bouquet posé dans un gobelet sur la table à la minute : de la réponse de Camille (give) jusqu'au pliage du soir (until). */
export const bouquetOn = (it, minute) => !!it && minute >= it.t + it.give + (it.hold || 0) && minute < it.until; // hold : attente d'un tour en skate
