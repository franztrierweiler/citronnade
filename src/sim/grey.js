// Jours gris (CDC § 18) : invitations aux mini-jeux, clients fidèles du prochain beau jour, éclaircie,
// et horloge d'une partie (minutes de jeu par tour, attente de la soirée, fermeture à 21 h). Pur, testé sous Node.
import { createRng } from './rng.js';
import { DAYS } from './calendar.js';
import { asDrawn, NEAR_BASTILLE } from './weather.js';

export const GREY_TEMP = 18;
const SLOT = 240;
/** Tranche grise : pluie, ou moins de 18 °C. */
export const greySlot = (s) => !!s && (s.rain || s.temp < GREY_TEMP);

/** Jour gris : pluie sur au moins une tranche, ou moins de 18 °C sur au moins deux tranches. */
export function isGreyDay(w) {
  const s = w?.slots ?? [];
  return s.some((x) => x.rain) || s.filter((x) => x.temp < GREY_TEMP).length >= 2;
}

export const BIG_GAMES = ['scrooble', 'familles'];
const MAX_BIG = 3;              // Scrooble et 7 familles : trois invitations au plus dans l'été
const FIRST_DAY = 3;            // pas pendant les explications des premiers jours
const AT_FROM = 60, AT_TO = 360; // heure tirée entre 10 h et 15 h
const MORPION_CHANCE = 0.5;     // un autre jour gris, un enfant s'abrite sous l'auvent

/** Messages d'invitation (2 lignes de 42 caractères au plus). */
export const INVITES = {
  scrooble: { from: 'Les voisins d’en face', lines: ['Viens jouer au Scrooble avec nous,', 'nous sommes en face !'] },
  familles: { from: 'La cabine voisine', lines: ['On fait une partie de 7 familles', 'dans la cabine, tu viens ?'] },
  morpion: { from: 'Un enfant', lines: ['On fait un morpion sur ton ardoise ?'] },
};

// minutes possibles d'une invitation (par pas de 5) : entre 10 h et 15 h, pendant une tranche grise (ou de pluie : morpion)
function inviteMinutes(w, ok) {
  const out = [];
  for (let t = AT_FROM; t <= AT_TO; t += 5) if (ok(w.slots[Math.floor(t / SLOT)])) out.push(t);
  return out;
}

/** Invitations de l'été, selon la graine et la météo : Map(jour -> {game, at}). */
export function invitePlan(seed, real) {
  const weather = asDrawn(real); // météo tirée : 14 juillet fixé sans changer les invitations des autres jours
  const r = createRng((seed * 31 + 977) >>> 0), plan = new Map();
  const days = [];
  for (let d = FIRST_DAY; d <= Math.min(DAYS, weather.length); d++) {
    const w = weather[d - 1];
    if (!w || !isGreyDay(w)) continue;
    const grey = inviteMinutes(w, greySlot), wet = inviteMinutes(w, (s) => s.rain);
    // morpion : l'enfant s'abrite de la pluie
    if (grey.length) days.push({ d, at: grey[Math.floor(r() * grey.length)], wet: wet.length ? wet[Math.floor(r() * wet.length)] : null });
  }
  // trois jours tirés au hasard pour le Scrooble et les 7 familles, qui alternent
  const pool = [...days];
  let game = BIG_GAMES[Math.floor(r() * 2)];
  for (let k = 0; k < MAX_BIG && pool.length; k++) {
    const { d, at } = pool.splice(Math.floor(r() * pool.length), 1)[0];
    plan.set(d, { game, at });
    game = game === 'scrooble' ? 'familles' : 'scrooble';
  }
  for (const { d, wet } of days) if (!plan.has(d) && wet !== null && r() < MORPION_CHANCE) plan.set(d, { game: 'morpion', at: wet });
  for (const d of NEAR_BASTILLE) {
    const p = plan.get(d), s = real[d - 1]?.slots[Math.floor((p?.at ?? 0) / SLOT)];
    if (p && !(p.game === 'morpion' ? s?.rain : greySlot(s))) plan.delete(d); // le 14 juillet n'est jamais gris
  }
  return plan;
}

/** Invitation du jour : {game, at, from, lines}, ou null (jamais dans le parcours rapide). */
export function invitationFor(state, day) {
  if (state.parcours) return null;
  const p = invitePlan(state.seed, state.weather).get(day);
  return p ? { ...p, from: INVITES[p.game].from, lines: [...INVITES[p.game].lines] } : null;
}

export const LOYAL_QTY = 4;
const LOYAL_T = 270, LOYAL_GAP = 35; // tranche 1 : à partir de 13 h 30, une famille toutes les 35 minutes

/** Visites des clients fidèles un beau jour (tranche 1) : {t, qty, who}[] ; aucune un jour gris. */
export function loyalVisits(state, day, slots) {
  if (isGreyDay({ slots })) return [];
  return (state.loyal ?? []).filter((l) => !l.used).map((l, i) => ({ t: LOYAL_T + i * LOYAL_GAP, qty: LOYAL_QTY, who: l.who }));
}

/** Fidèles venus (visits de loyalVisits) : used passe à true, une entrée par visite. */
export function markLoyalUsed(state, visits) {
  if (!visits.length) return state;
  const left = visits.map((v) => v.who);
  const loyal = (state.loyal ?? []).map((l) => {
    const k = l.used ? -1 : left.indexOf(l.who);
    if (k < 0) return l;
    left.splice(k, 1);
    return { ...l, used: true };
  });
  return { ...state, loyal };
}

/** Éclaircie : début de la première tranche sèche qui suit une tranche de pluie, dans ]from, to] ; sinon null. */
export function clearingAt(slots, from, to) {
  for (let k = 1; k < slots.length; k++) {
    const t = k * SLOT;
    if (t > from && t <= to && slots[k - 1].rain && !slots[k].rain) return t;
  }
  return null;
}

/** Minutes de jeu d'une partie entière (réparties sur les tours). */
export const MINI_MINUTES = { scrooble: 180, familles: 180, morpion: 60 };
const SCROOBLE_TURNS = 5, FAMILIES = 7, FAMILLES_TURNS = 90, MORPION_STEP = 4;

/**
 * Horloge et règles d'une partie commencée à la minute start.
 * - turn(info) : minutes à ajouter à l'horloge après un tour (Scrooble : {turn} de 0 à 4 ; 7 familles : {turns, posed},
 *   au prorata des familles posées, ou des demandes jouées jusqu’à 80 % ; morpion : {turns}, 4 minutes par coup de Camille), sans dépasser MINI_MINUTES ;
 * - tick(minute) : événements passés depuis le dernier appel : 'clearing' (éclaircie, Scrooble et 7 familles),
 *   'client' (prochain client de la chronologie, morpion) ; chacun une seule fois ;
 * - at(moment) : 'checklist', 'evening' → 'wait' (la soirée attend la fin ou l'arrêt) ; 'close' (21 h) → 'close' ;
 *   'go' une fois la partie finie (end()).
 */
export function miniSession(kind, start, { slots = [], timeline = [] } = {}) {
  const budget = MINI_MINUTES[kind];
  let given = 0, over = false, cleared = false, interrupted = false;
  const clearing = BIG_GAMES.includes(kind) ? clearingAt(slots, start, Infinity) : null;
  const client = kind === 'morpion' ? timeline.find((e) => e.type === 'arrive' && !e.who && e.t > start) : null;
  const give = (total) => { const add = Math.max(0, Math.min(budget, Math.round(total)) - given); given += add; return add; };
  return {
    kind, start,
    turn(info = {}) {
      if (over) return 0;
      if (kind === 'scrooble') return give(budget * Math.min(SCROOBLE_TURNS, (info.turn ?? 0) + 1) / SCROOBLE_TURNS);
      // 7 familles : au prorata des familles posées, sans rester figée en début de partie (environ 90 demandes par partie)
      if (kind === 'familles') return give(budget * Math.max(Math.min(FAMILIES, info.posed ?? 0) / FAMILIES, Math.min(1, (info.turns ?? 0) / FAMILLES_TURNS) * 0.8));
      return give(MORPION_STEP * (info.turns ?? 0));
    },
    tick(minute) {
      if (over) return [];
      const out = [];
      if (clearing !== null && !cleared && minute >= clearing) { cleared = true; out.push('clearing'); }
      if (client && !interrupted && minute >= client.t) { interrupted = true; out.push('client'); }
      return out;
    },
    at(moment) {
      if (over) return 'go';
      return moment === 'close' ? 'close' : 'wait';
    },
    end() { over = true; },
    get over() { return over; },
    get given() { return given; },
  };
}

/** Vignettes des fenêtres d'en face (n° 260 à 262) touchables : jeu proposé selon le dessin (Scrooble, jeu de plateau en famille, échecs). */
export const VIGNETTE_GAMES = { 260: 'scrooble', 262: 'familles', 261: 'morpion' };

/**
 * Invitation ouverte par un toucher sur la vignette n : celle du jour si elle n'est pas encore arrivée, sinon le jeu du dessin ;
 * null si la vignette n'est pas touchable ou si une partie a déjà été acceptée ce jour-là (une partie par jour).
 * invite : invitation prévue du jour ({game, at, from, lines, sent?}) ou null ; invites : GameState.invites.
 */
export function vignetteInvite(n, { day, invite = null, invites = [] }) {
  const kind = VIGNETTE_GAMES[n];
  if (!kind || invites.some((i) => i.day === day && i.accepted)) return null;
  if (invite && !invite.sent) return invite;
  return { game: kind, from: INVITES[kind].from, lines: [...INVITES[kind].lines] };
}

/**
 * Suite d'une partie, fin normale ou arrêt (croix, client, éclaircie, 21 h) : r = {finished, turns, winner?, camilleWon?}.
 * Bravos seulement à la fin normale (morpion : si Camille gagne) ; clients fidèles (Scrooble, 7 familles) ou
 * famille de l'enfant (morpion) dès qu'un tour a été joué, comme avant la croix ; result : vainqueur du morpion, ou 'stop'.
 */
export function miniOutcome(kind, r) {
  const played = (r?.turns ?? 0) > 0, finished = !!r?.finished;
  const big = BIG_GAMES.includes(kind);
  return {
    cheer: finished && (big || !!r.camilleWon),
    loyal: big && played,
    visit: !big && played,
    result: big ? null : finished ? r.winner : 'stop',
  };
}
