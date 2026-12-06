// Calendrier des événements de l'été (CDC § 9) : calendrier de référence mélangé dans chaque semaine
// selon la graine, événements tirés au hasard, effets sur la demande, annonces de la veille.
import { createRng, randInt } from './rng.js';
import { dateOfDay, isWeekend, DAYS } from './calendar.js';

/**
 * Événements du calendrier de référence. day : jour de référence ; span : nombre de jours ;
 * fixed : reste à sa date ; ambient : ambiance sur plusieurs jours, peut tomber le jour d'un grand événement ;
 * announce : annoncé la veille (from, text : 3 lignes de 42 caractères au plus) ;
 * demand : multiplicateur des clients potentiels (slots : tranches concernées, toutes si absent) ;
 * weekend : tombe un samedi ou un dimanche ; saturday : multiplicateur un samedi ;
 * reputation : bonus le jour même ; reputationNext : bonus le lendemain ;
 * crowd : promeneurs de la digue multipliés ce jour-là, dès la minute crowdFrom (0 si absent) : src/render/density.js.
 * Effets [Hypothèse], inchangés en C1 (calage par la population de base, src/sim/demand.js).
 */
export const EVENTS = [
  { id: 'arrivee', n: [256], label: 'Arrivée de Camille', day: 1, span: 1, fixed: true, announce: false, demand: 1,
    from: 'Oncle Franz', text: [] },
  { id: 'departs', n: [223], label: 'Grands départs', day: 3, span: 1, fixed: false, announce: true, demand: 1.1,
    from: 'Radio', text: ['Grands départs du week-end :', 'la plage va être pleine demain !'] },
  { id: 'independance', n: [289], label: 'Fête de l\'Indépendance américaine', day: 4, span: 1, fixed: true, ambient: true, announce: true, demand: 1.1,
    from: 'Journal', text: ['Demain, 4 juillet, les touristes', 'américains fêtent l\'Indépendance !'] },
  { id: 'chateaux', n: [255], label: 'Concours de châteaux de sable', day: 4, span: 1, fixed: true, announce: true, demand: 1.15,
    from: 'Radio', text: ['Demain, 4 juillet : grand concours', 'de châteaux de sable sur la plage !'] },
  { id: 'tour', n: [288], label: 'Tour de France', day: 5, span: 1, fixed: true, announce: true, demand: 8, minClass: 2, crowd: 15,
    from: 'Radio', text: ['Demain, 5 juillet : le Tour de France', 'passe à Villers, devant ton stand !'] },
  { id: 'joggeurs', n: [213], label: 'Groupe de joggeurs', day: 6, span: 1, fixed: false, announce: true, demand: 1.15,
    from: 'Oncle Franz', text: ['Un club de joggeurs passe demain', 'matin sur la digue : ils auront soif !'] },
  { id: 'glacier', n: [68], label: 'Glacier concurrent', day: 8, span: 1, fixed: false, announce: true, demand: 0.8,
    from: 'Journal', text: ['Un marchand de glaces s\'installe', 'demain sur la digue.'] },
  { id: 'volley', n: [224], label: 'Tournoi de beach-volley', day: 10, span: 1, fixed: false, announce: true, demand: 1.2,
    from: 'Journal', text: ['Demain, tournoi de beach-volley', 'sur la plage !'] },
  { id: 'colonie', n: [231], label: 'Colonie de vacances', day: 12, span: 1, fixed: false, announce: true, demand: 1.15,
    from: 'Oncle Franz', text: ['Une colonie arrive à l\'hôtel voisin :', 'des enfants sur la plage demain !'] },
  { id: '14juillet', n: [87, 101, 182, 203], label: 'Fête nationale', day: 14, span: 1, fixed: true, announce: true, demand: 6.3, close: 840, crowd: 60, crowdFrom: 120,
    from: 'Radio', text: ['Demain, fête nationale : fanfare,', 'Patrouille de France et feu d\'artifice !'] },
  { id: 'voilier', n: [219], label: 'Voilier échoué', day: 16, span: 1, fixed: false, announce: false, demand: 1.05,
    from: 'Radio', text: [] },
  { id: 'course', n: [170, 234], label: 'Course à pied', day: 18, span: 1, fixed: false, weekend: true, announce: true, demand: 1.2,
    from: 'Oncle Franz', text: ['Il paraît qu\'il y a un marathon', 'demain sur la digue.'] },
  { id: 'greve', n: [207], label: 'Grève du train', day: 20, span: 1, fixed: false, announce: true, demand: 0.95, saturday: 0.92,
    from: 'Radio', text: ['Mouvement de grève demain', 'sur la ligne Paris – Deauville.'] },
  { id: 'regates', n: [236], label: 'Régates', day: 22, span: 1, fixed: false, announce: true, demand: 1.1,
    from: 'Journal', text: ['Régates demain devant la plage', 'de Villers !'] },
  { id: 'reportage', n: [246], label: 'Reportage photo', day: 23, span: 1, fixed: false, announce: true, demand: 1, reputationNext: 5,
    from: 'Journal', text: ['La presse locale fait un reportage', 'sur les commerces de la digue demain.'] },
  { id: 'cerfs', n: [237], label: 'Festival de cerfs-volants', day: 24, span: 1, fixed: false, weekend: true, announce: true, demand: 1.2,
    from: 'Journal', text: ['Demain, festival de cerfs-volants', 'sur la plage !'] },
  { id: 'primeur', n: [209], label: 'Livraison de dépannage', day: 26, span: 1, fixed: false, announce: true, demand: 1,
    from: 'Primeur', text: ['Demain, je ne peux pas livrer :', 'un collègue me remplace.'] },
  { id: 'nh90', n: [220], label: 'Exercice des commandos', day: 27, span: 1, fixed: false, announce: true, demand: 1.1,
    from: 'Radio', text: ['Demain matin, exercice militaire :', 'la plage sera fermée un moment.'] },
  { id: 'rappeur', n: [210], label: 'Rappeur bruyant', day: 29, span: 1, fixed: false, announce: true, demand: 0.9,
    from: 'Oncle Franz', text: ['Il paraît qu\'un rappeur va mettre', 'la musique à fond demain sur la plage.'] },
  { id: 'voitures', n: [239], label: 'Rallye de voitures anciennes', day: 31, span: 1, fixed: false, announce: true, demand: 1.15,
    from: 'Journal', text: ['Demain, rallye de voitures anciennes', 'derrière la promenade !'] },
  { id: 'dickey', n: [214, 267], label: 'Trampolines du club Dickey', day: 33, span: 4, fixed: false, ambient: true, announce: true, demand: 1.1,
    from: 'Club Dickey', text: ['Demain, trampolines sur la plage', 'pour les enfants !'] },
  { id: 'tournage', n: [240], label: 'Tournage d\'un film', day: 35, span: 1, fixed: false, announce: true, demand: 1.1,
    from: 'Journal', text: ['Demain, tournage d\'un film sur la digue :', 'une partie sera fermée une heure.'] },
  { id: 'porteavions', n: [221, 222, 247, 287], label: 'Porte-avions Charles de Gaulle au large', day: 37, span: 4, fixed: false, announce: true, demand: 2, crowd: 3,
    from: 'Journal', text: ['Le porte-avions Charles de Gaulle', 'reste 4 jours au large de Villers :', 'des Rafale tous les jours !'] },
  { id: 'braderie', n: [171], label: 'Braderie', day: 39, span: 1, fixed: false, announce: true, demand: 1.3,
    from: 'Journal', text: ['Grande braderie demain', 'derrière la promenade !'] },
  { id: 'helico', n: [204], label: 'Hélicoptère de secours', day: 41, span: 1, fixed: false, announce: false, demand: 1.05,
    from: 'Radio', text: [] },
  { id: 'concert', n: [232], label: 'Concert près du casino', day: 43, span: 1, fixed: false, announce: true, demand: 1.25, slots: [2],
    from: 'Journal', text: ['Concert gratuit demain soir', 'près du casino !'] },
  { id: 'oncle', n: [71], label: 'Visite de l\'oncle Franz', day: 45, span: 1, fixed: false, announce: true, demand: 1,
    from: 'Oncle Franz', text: ['Demain, je viens te voir à Villers !', 'Garde-moi une citronnade.'] },
  { id: '15aout', n: [181], label: 'Procession du 15 août', day: 46, span: 1, fixed: true, announce: true, demand: 1,
    from: 'Radio', text: ['Demain, 15 août : la procession', 'déposera des fleurs sur la mer.'] },
  { id: 'cirque', n: [211], label: 'Cirque Ringer', day: 47, span: 4, fixed: false, ambient: true, announce: true, demand: 1.05,
    from: 'Journal', text: ['Le cirque Ringer arrive à Villers', 'demain, pour quatre jours !'] },
  { id: 'celebre', n: [92, 141], label: 'Client célèbre', day: 48, span: 1, fixed: false, announce: true, demand: 1.1,
    from: 'Oncle Franz', text: ['Il paraît qu\'une vedette se promènera', 'demain sur la digue, incognito !'] },
  { id: 'peche', n: [238], label: 'Concours de pêche', day: 50, span: 1, fixed: false, announce: true, demand: 1.05,
    from: 'Radio', text: ['Demain matin, concours de pêche', 'en surfcasting sur la plage.'] },
  { id: 'maree', n: [235, 244], label: 'Grande marée', day: 52, span: 1, fixed: false, announce: true, demand: 1.1,
    from: 'Radio', text: ['Grande marée demain :', 'la mer descendra très loin.'] },
  { id: 'petittrain', n: [208], label: 'Panne du petit train', day: 54, span: 1, fixed: false, announce: true, demand: 0.98,
    from: 'Radio', text: ['Demain, le petit train', 'Deauville – Villers ne roulera pas.'] },
  { id: 'nettoyage', n: [242], label: 'Nettoyage de la plage', day: 55, span: 1, fixed: false, announce: true, demand: 1.05,
    from: 'Journal', text: ['Demain matin, nettoyage citoyen', 'de la plage : venez nombreux !'] },
  { id: 'poubelle', n: [205], label: 'Feu de poubelle', day: 57, span: 1, fixed: false, announce: false, demand: 0.98,
    from: 'Radio', text: [] },
  { id: 'maire', n: [241], label: 'Visite du maire', day: 59, span: 1, fixed: false, announce: true, demand: 1, reputation: 3,
    from: 'Journal', text: ['Le maire visitera la digue demain.'] },
  { id: 'cycliste', n: [245], label: 'Course cycliste', day: 60, span: 1, fixed: false, weekend: true, announce: true, demand: 1.2,
    from: 'Journal', text: ['Demain, course cycliste', 'derrière la promenade !'] },
  { id: 'journaliste', n: [200, 201], label: 'Le journaliste du magazine', day: 62, span: 1, fixed: true, announce: true, demand: 1,
    from: 'Oncle Franz', text: ['Demain, dernier jour de l\'été !', 'Un journaliste veut te rencontrer.'] },
];

/** Événements tirés au hasard, une fois dans l'été, sur un jour sans grand événement (jour 2 à 61). */
export const RANDOM_EVENTS = [
  { id: 'coupure', n: [243], label: 'Coupure d\'électricité', span: 1, fixed: false, announce: true, demand: 1,
    from: 'Radio', text: ['Coupure d\'électricité demain', 'dans le quartier du casino.'] },
  { id: 'hausse', n: [228], label: 'Hausse du prix des citrons', span: 1, fixed: false, announce: true, demand: 1,
    from: 'Primeur', text: ['Les citrons vont augmenter demain.'] },
  { id: 'marche', n: [230], label: 'Jour de marché', span: 1, fixed: false, announce: true, demand: 1.15, slots: [0],
    from: 'Radio', text: ['Demain, jour de marché :', 'beaucoup de passage le matin !'] },
];

const LATE_TEXT = ['Demain, livraison en retard.'];
const LEMON_HIKE = 1.3;

// Lundi de la semaine d'un jour (jour 1 = jeudi : la semaine 1 commence au jour -2).
const weekStart = (day) => day - ((dateOfDay(day).weekday + 6) % 7);

function shuffle(rng, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Place les événements mobiles d'une semaine : un grand événement par jour au plus, sans sortir de la semaine.
function placeWeek(rng, movable, busy, first, last) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const taken = new Set(busy);
    const placed = [];
    let ok = true;
    // les événements du week-end d'abord, pour qu'un autre ne leur prenne pas le samedi et le dimanche
    for (const e of shuffle(rng, movable).sort((a, b) => Number(!!b.weekend) - Number(!!a.weekend))) {
      const starts = [];
      for (let d = first; d + e.span - 1 <= last; d++) {
        let free = !e.weekend || isWeekend(d);
        if (!e.ambient) for (let k = 0; k < e.span; k++) if (taken.has(d + k)) free = false;
        if (free) starts.push(d);
      }
      if (starts.length === 0) { ok = false; break; }
      const d = starts[Math.floor(rng() * starts.length)];
      if (!e.ambient) for (let k = 0; k < e.span; k++) taken.add(d + k);
      placed.push({ ...e, day: d });
    }
    if (ok) return placed;
  }
  return movable.map((e) => ({ ...e })); // repli : jours de référence
}

const memo = new Map();

/** Événements de l'été pour une graine, triés par jour (mémoïsé). */
export function summerEvents(seed) {
  if (memo.has(seed)) return memo.get(seed);
  const rng = createRng(seed * 7727 + 13);
  const list = EVENTS.filter((e) => e.fixed).map((e) => ({ ...e }));
  const weeks = new Map();
  for (const e of EVENTS.filter((x) => !x.fixed)) {
    const w = weekStart(e.day);
    if (!weeks.has(w)) weeks.set(w, []);
    weeks.get(w).push(e);
  }
  for (const [w, movable] of weeks) {
    const first = Math.max(1, w), last = Math.min(DAYS, w + 6);
    const busy = list.filter((e) => !e.ambient && e.day >= first && e.day <= last).map((e) => e.day);
    list.push(...placeWeek(rng, movable, busy, first, last));
  }
  const bigDays = new Set();
  for (const e of list) if (!e.ambient) for (let k = 0; k < e.span; k++) bigDays.add(e.day + k);
  for (const r of RANDOM_EVENTS) {
    const free = [];
    for (let d = 2; d <= DAYS - 1; d++) if (!bigDays.has(d)) free.push(d);
    const day = free[Math.floor(rng() * free.length)];
    bigDays.add(day);
    const e = { ...r, day };
    if (r.id === 'coupure') {
      const from = randInt(rng, 0, 2) * 240 + randInt(rng, 0, 2) * 60; // 2 heures dans une tranche tirée
      e.cut = { from, to: from + 120 };
    }
    list.push(e);
  }
  list.sort((a, b) => a.day - b.day);
  const frozen = Object.freeze(list.map((e) => Object.freeze(e))); // partagé entre appels : lecture seule
  memo.set(seed, frozen);
  return frozen;
}

/** Événements en cours le jour day (un événement sur plusieurs jours compte chaque jour). */
export function eventsOn(seed, day) {
  if (!Number.isFinite(seed)) return [];
  return summerEvents(seed).filter((e) => day >= e.day && day < e.day + e.span);
}

/** Minute de fermeture du stand (0 = 9 h) : 720 (21 h), ou plus tard un jour d'événement en soirée (14 juillet : 840, 23 h). */
export const DAY_CLOSE = 720;
export function closingMinute(seed, day) {
  let close = DAY_CLOSE;
  for (const e of eventsOn(seed, day)) if (e.close > close) close = e.close;
  return close;
}

/** Multiplicateur des clients potentiels dû aux événements du jour, pour la tranche slotIndex. */
export function eventFactor(seed, day, slotIndex) {
  let f = 1;
  for (const e of eventsOn(seed, day)) {
    if (e.slots && !e.slots.includes(slotIndex)) continue;
    f *= e.saturday !== undefined && dateOfDay(day).weekday === 6 ? e.saturday : e.demand;
  }
  return f;
}

/** Classe de demande minimale du jour (0 sans événement) : le jour du Tour, la foule achète même par temps frais ou pluvieux. */
export function eventMinClass(seed, day) {
  return Math.max(0, ...eventsOn(seed, day).map((e) => e.minClass ?? 0));
}

/** Retard tiré du camion de M. Ranvel : 5 % des jours, entre 10 h et 12 h (minutes après 9 h). */
export function lateMinute(seed, day) {
  const rng = createRng(seed * 1000 + day + 500);
  return rng() < 0.05 ? randInt(rng, 60, 180) : 0;
}

const isSubstituteDay = (seed, day) => eventsOn(seed, day).some((e) => e.id === 'primeur');

/** Qui livre le matin : M. Ranvel, ou la camionnette du grossiste le jour de dépannage (n° 209). */
export function deliveryByFor(state) {
  return isSubstituteDay(state.seed, state.day) ? 'grossiste' : 'ranvel';
}

/** Minute de livraison du jour : le dépannage arrive entre 9 h 30 et 10 h 30, plus le retard tiré. */
export function deliveryMinute(seed, day) {
  const late = lateMinute(seed, day);
  if (!isSubstituteDay(seed, day)) return late;
  return late + randInt(createRng(seed * 1000 + day + 700), 30, 90);
}

/** Messages à recevoir le soir de day : événements de day + 1 annoncés, retard de livraison du lendemain. */
export function announcementsFor(seed, day) {
  const next = day + 1;
  if (!Number.isFinite(seed) || next < 2 || next > DAYS) return [];
  const msgs = summerEvents(seed).filter((e) => e.announce && e.day === next).map((e) => ({ from: e.from, lines: [...e.text] }));
  if (lateMinute(seed, next) > 0 && !isSubstituteDay(seed, next)) msgs.push({ from: 'Primeur', lines: [...LATE_TEXT] });
  return msgs;
}

/** Multiplicateur du prix des citrons pour une livraison le jour day : +30 % le surlendemain de l'annonce (n° 228). */
export function lemonPriceFactor(seed, day) {
  return eventsOn(seed, day - 1).some((e) => e.id === 'hausse') ? LEMON_HIKE : 1;
}

/** Points de réputation gagnés le jour day : visite du maire le jour même, article du reportage le lendemain. */
export function reputationDelta(seed, day) {
  let r = 0;
  for (const e of eventsOn(seed, day)) r += e.reputation ?? 0;
  for (const e of eventsOn(seed, day - 1)) r += e.reputationNext ?? 0;
  return r;
}
