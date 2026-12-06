// Galerie des grosses animations (bouton « F » en bas à droite, code 0109) : chaque entrée rejoue une partie à part
// (profil expert jusqu'au matin du jour, jamais sauvegardée), placée quelques minutes de jeu avant l'animation.
// Entrée : {id, title, seed, day, module, kind | n, at (minute de début de l'item planifié), from (minute de départ de la scène),
// shot (minute de la vignette, capturée par tools/galerie-shots.js), overlay ? (image plein écran ajoutée à la vignette :
// 'photo', 'cockpit', 'closeup'), fly ? (vol du drone lancé dès le début de la scène : 'zenith', 'survol', 'est', ou 'item' : le
// vol de l'item de l'entrée ; flyAt : seconde du vol de la vignette)}. Pur : vérifié sous Node (test/galerie.test.js).
import { initialState } from './sim/game.js';
import { openDay, closeDay, planState } from './flow.js';
import { decideEvening } from './sim/strategies.js';
import { dateOfDay } from './sim/calendar.js';
import { flightPath } from './render/drone-view.js';
import { flightRegistered } from './render/registry.js';

export const GALLERY_CODE = '0109';
export const CODE_LEN = 4;
/** Le code saisi ouvre-t-il la galerie ? */
export const codeOk = (s) => String(s) === GALLERY_CODE;
/** Chiffre ajouté au code en cours (au plus CODE_LEN chiffres). */
export const typeDigit = (s, d) => (s.length < CODE_LEN && /^[0-9]$/.test(String(d)) ? s + d : s);

const LEAD = 4; // minutes de jeu avant l'animation
const SEED = 7;
const e = (id, title, day, module, kind, at, o = {}) => ({id, title, seed:SEED, day, module, kind, at, from:Math.max(0, at - LEAD), shot:at + 4, ...o});

/** Grosses animations, dans l'ordre de l'été (graine 7). */
export const GALLERY = [
  e('arrivee', 'Camille arrive, jour 1', 1, null, null, 0, {n:273, from:0, shot:9}),
  e('ranvel', 'Le camion de M. Ranvel', 2, null, null, 0, {n:72, from:0, shot:7}),
  e('journal', 'Le marchand de journaux', 3, 'newspaper', 'intro', 53, {shot:60}),
  e('colibri', 'La camionnette Colibri', 24, 'catalog-weather', 'w189', 40, {shot:62}),
  e('parachute', 'Le parachutiste', 12, 'incidents', 'para', 317, {shot:344}),
  e('repetition', 'Répétition de la Patrouille', 13, 'paf13', 'repetition', 195, {shot:198}),
  e('cockpit', 'Dans le cockpit', 13, 'paf13', 'repetition', 195, {from:196, shot:199, overlay:'cockpit'}),
  e('interview', 'Interview télé de Camille', 13, 'tv13', 'tv-interview', 333, {shot:343}),
  e('reportage', 'Reportage télé du matin', 14, 'tv13', 'tv-news', 2, {from:0, shot:8}),
  e('rafale14', '14 juillet : Rafale', 14, 'bastille', 'rafales', 60, {shot:73.5}),
  e('a400m', '14 juillet : A400M', 14, 'bastille', 'transport', 72, {shot:80}),
  e('nh90-14', '14 juillet : quatre NH90', 14, 'bastille', 'helicos', 122, {shot:142}),
  e('patrouille', 'Patrouille de France', 14, 'bastille', 'patrouille', 250, {shot:256}),
  e('photo', 'La photo de la Patrouille', 14, 'bastille', 'patrouille', 250, {from:256, shot:260, overlay:'photo'}),
  e('coeur', 'Le cœur dans le ciel', 14, 'bastille', 'coeur', 290, {shot:300}),
  e('fanfare', 'La fanfare', 14, 'bastille', 'fanfare', 300, {shot:320}),
  e('flambeaux', 'Retraite aux flambeaux', 14, 'bastille', 'flambeaux', 765, {shot:780}),
  e('feu', 'Feu d’artifice', 14, 'bastille', 'feu', 810, {shot:825}),
  e('motards', 'Les motards', 17, 'bikers', 'bikers', 333, {shot:352}),
  e('course', 'Course en sac', 18, 'events-beach', 'race', 30, {shot:45}),
  e('regate', 'La régate', 20, 'events-beach', 'regatta', 82, {shot:220}),
  e('rallye', 'Rallye de voitures anciennes', 27, 'events-town', 'rallye', 372, {shot:385}),
  e('drone', 'Drone de livraison', 31, 'delivery-drone', 'delivery', 76, {shot:81}),
  e('rappeur', 'Le rappeur', 31, 'events-town', 'rappeur', 276, {shot:300}),
  e('nh90', 'Hélicoptère NH90', 32, 'navy', 'nh90', 39, {shot:60}),
  e('porte-avions', 'Porte-avions et Rafale', 34, 'navy', 'rafale', 63, {shot:64}),
  e('appontage', 'Rafale qui appontent', 34, 'navy', 'deck', 148, {shot:155}),
  e('tournage', 'Tournage d’un film', 38, 'events-town', 'tournage', 170, {shot:200}),
  e('helico', 'Hélicoptère de secours', 40, 'incidents', 'helico', 334, {shot:350}),
  e('oncle', 'Visite de l’oncle Franz', 42, 'events-town', 'oncle', 326, {shot:345}),
  e('concert', 'Concert près du casino', 45, 'events-town', 'concert', 60, {from:596, shot:615}),
  e('procession', 'Procession du 15 août', 46, 'events-town', 'procession', 102, {shot:124}),
  e('maree', 'Marée exceptionnelle', 50, 'tides', 'surge', 653, {shot:683}),
  e('celebre', 'Le client célèbre', 51, 'events-town', 'celebre', 389, {shot:410}),
  e('cirque', 'La camionnette du cirque', 52, 'events-town', 'cirque', 316, {shot:324}),
  e('americains', 'Américains du 4 juillet', 4, 'events-beach', 'visit', 212, {shot:225}),
  e('voiles', 'Voiliers de la baie, Le Havre', 4, 'sails', 'decor', 231, {n:'voiles-vol', from:231, shot:231, fly:'item', flyAt:5}),
  e('teurgoule', 'Teurgoule TV et son drone', 5, 'tdf', 'crowd', 120, {from:147, shot:153}),
  e('caravane', 'Tour de France : la caravane', 5, 'tdf', 'caravan', 158, {from:160, shot:160, fly:'item', flyMin:160, flyAt:9}),
  e('peloton', 'Tour de France : le peloton', 5, 'tdf', 'peloton', 261, {from:263, shot:263, fly:'item', flyMin:263, flyAt:6}),
  e('essouffle', 'Camille essoufflé, 5 juillet', 5, 'tdf', 'brow', 318, {from:316, shot:319}),
  e('zenith', 'Drone à 100 m sur le stand', 6, null, null, 150, {from:150, shot:150, fly:'zenith', flyAt:7}),
  e('rues', 'Rues de Villers vues du drone', 6, null, null, 151, {from:151, shot:151, fly:'zenith', flyAt:11.5}),
  e('foule14', 'Foule du feu d’artifice', 14, 'bastille', 'flambeaux', 765, {shot:805}),
  e('patrouilles', 'Charles de Gaulle : Rafale', 34, 'navy', 'patrol', 301, {shot:319}),
  e('gros-plan', 'Gros plan au stand', 3, 'closeups', 'closeup', 534, {from:530, shot:535, overlay:'closeup'}),
].sort((a, b) => a.day - b.day); // tri stable : ordre de la journée gardé
/** Date et heure de l'animation : « 14 juillet, 13 h 10 ». */
export function whenOf(entry) {
  const {date, month} = dateOfDay(entry.day), m = Math.round(entry.at);
  return `${date === 1 ? '1er' : date} ${month === 7 ? 'juillet' : 'août'}, ${9 + Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}
/** Image de la vignette (assets/galerie/, 240×135). */
export const thumbOf = (entry) => `assets/galerie/${entry.id}.jpg`;
export const galleryEntry = (id) => GALLERY.find((g) => g.id === id) ?? null;

/** L'item planifié qui porte l'animation d'une entrée (même module et même genre, ou même numéro), ou null. */
export function itemOf(items, entry) {
  if (!entry.module && entry.n === undefined) return null; // vol seul (fly), sans animation
  return items.find((it) => (entry.module ? it.module === entry.module && it.kind === entry.kind && (entry.n === undefined || it.n === entry.n)
    : !it.module && it.n === entry.n) && Math.round(it.t) === entry.at) ?? null;
}
/** Vol du drone d'une entrée (fly), lancé au début de la scène, ou null ; un vol d'item est marqué filmé (pas de second vol). */
export function galleryFlight(entry, items, day) {
  if (!entry.fly) return null;
  if (entry.fly !== 'item') return flightPath(entry.fly, day);
  const it = itemOf(items, entry);
  return it ? flightRegistered([it], entry.flyMin ?? Math.max(entry.from, it.t), day) : null; // flyMin : minute du vol (course sur l’avenue, hors de la vue de jeu)
}

/** Partie à part : état au matin du jour (avant openDay), le joueur expert aux jours précédents ; prime : plan de la veille
 *  ({day, state, report, timeline} pour planDay), à faire avant celui du jour (achats d'équipement de la veille, n° 189). */
export function galleryDay(seed, day) {
  let s = initialState(seed), prime = null;
  while (s.day < day) {
    const o = openDay(s);
    if (o.state.day === day - 1) prime = {day:day - 1, state:planState(o.day, o.state), report:o.state.history[o.state.history.length - 1] ?? null, timeline:o.day.result.timeline};
    const c = closeDay(decideEvening(o.state, o.day.result, 'expert').state, o.day.result);
    if (c.bankrupt || c.state.over) break;
    s = c.state;
  }
  return {state:s, prime};
}
