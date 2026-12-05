// Visites de groupe et clients des animations (remarque de l'oncle : « le CA ne semble pas en phase avec l'activité
// autour du stand »). Chaque animation où quelqu'un commande des verres (cyclistes, scouts et leur pichet, serveuse du
// casino, famille, colonie…) est une vente réelle : cet effet (effects.js) planifie ses visites, de façon déterministe
// d'après la graine, le jour et l'état du matin, sans lire la chronologie (elle n'existe pas encore) ; simulateDay les sert
// (recette, stock, gobelets, glace) et les animations lisent ensuite la chronologie (événement 'group', ventes who 'g:<id>') :
// même minute, même groupe, même quantité. La source de vérité est la simulation.
// Règles de service (day.js) : le groupe commande à la minute t ; Camille sert au plus GROUP_RATE verres par minute, dès
// qu'ils sont pressés, au prix payé du moment (ardoise, Jour spécial −30 %), en espèces ; le groupe attend au plus
// GROUP_WAIT minutes : stock épuisé ou attente dépassée, il repart avec les verres déjà servis (commande en partie servie,
// l'animation le dit et ne montre que les verres servis). Un groupe ne compte ni dans les clients perdus, ni dans la
// réputation, ni dans les remarques. Pendant une fermeture du stand (arrivée de Camille, tour en skate, mini-jeu),
// la visite n'a pas lieu.
import { registerDayEffect } from './effects.js';
import { createRng } from './rng.js';
import { dateOfDay, isWeekend } from './calendar.js';
import { eventsOn, summerEvents, closingMinute } from './events.js';
import { isGreyDay, invitationFor, MINI_MINUTES } from './grey.js';
import { truthOf, asDrawn, keepReal } from './weather.js';

export const GROUP_RATE = 2;   // verres servis par minute au plus (Camille enchaîne le service)
export const GROUP_WAIT = 20;  // minutes d'attente au plus après la commande
export const GROUP_CROWD = 1; // passants en moins par verre de groupe dans l'heure qui suit (le groupe fait partie de la foule) ; 0 : expert « roi » +11 points, 0,75 : +6
export const GROUP_GAP = 80;   // minutes au moins entre deux commandes de groupe (une visite au stand à la fois)
export const CAT_MAX = 1;      // visites vendeuses du catalogue des clients par jour, au plus (2 : expert « roi » 73 % au lieu de 60 %)
export const LIFE_MAX = 1;     // clients du catalogue des passants (familles, enfants) par jour, au plus
export const NEWS_CLEAR = 135;  // à partir du jour 3 : visites libres (catalogues) pas avant 11 h 15 : camion du matin puis marchand de journaux d'abord
export const EXPRESS_CLEAR = 75; // minutes autour de l'arrivée d'un camion express sans visite de groupe (devant du stand)
export const FIRST_DAY = 2;    // jamais le jour 1 (le maire, le policier, M. Ranvel à pied)

const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; };
const rngOf = (...k) => createRng(hash(k.join(':')));

// ---------- conditions du jour ----------
/** Situation du jour (météo, calendrier, équipement, publicité, état du matin) : conditions du catalogue des clients. */
export function condOf(day, state) {
  const w = state.weather[day - 1], eq = state.equipment || {}, d = dateOfDay(day), slots = w?.slots || [];
  const temps = slots.map((s) => s.temp);
  return {day, month:d.month, weekday:d.weekday, weekend:isWeekend(day), eq, stand:eq.stand ?? 0, tpe:!!eq.tpe, temps, maxTemp:Math.max(...temps, 0),
    rep:state.reputation ?? 50, price:state.price ?? 1.5, luxe:(state.stock?.luxe ?? 0) > 0, sugar:state.stock?.sugarKg ?? 99,
    ads:new Set((state.ads || []).filter((a) => a.day === day).map((a) => a.type))};
}
/** Phase d'une animation du catalogue des clients (période fixe) : même formule que l'ancien tirage de catalog-clients.js. */
const phaseOf = (seed, n, period) => hash(`cat${seed | 0}:${n}`) % period;
/** Vrai le jour où l'animation n tombe (hors conditions) : période fixe, phase tirée de la graine. */
export const fires = (seed, def, day) => def.period === 1 || (day + phaseOf(seed, def.n, def.period)) % def.period === 0;

/** Beau jour des motards : sans pluie, pas gris, au moins 24 °C l'après-midi. */
export const fineDay = (w) => !!w && !isGreyDay(w) && w.slots.every((s) => !s.rain) && w.slots[1].temp >= 24;
/** Jours des motards : une ou deux fois dans l'été, de beaux jours, à 7 jours d'écart au moins et pas la même semaine. */
export function bikerDays(seed, real) {
  const weather = asDrawn(real); // météo tirée (14 juillet fixé) : mêmes jours qu'avant ailleurs
  const r = createRng(((seed | 0) * 2654435 + 268) >>> 0);
  const fine = [];
  for (let d = 3; d <= weather.length; d++) if (fineDay(weather[d - 1])) fine.push(d); // pas pendant les premiers jours
  if (!fine.length) return [];
  const first = fine[Math.floor(r() * fine.length)], week = (d) => Math.floor((d - 1) / 7);
  const days = [first];
  if (r() < 0.6) {
    const far = fine.filter((d) => Math.abs(d - first) >= 7 && week(d) !== week(first));
    if (far.length) days.push(far[Math.floor(r() * far.length)]);
  }
  return keepReal(days, (d) => fineDay(real[d - 1])).sort((a, b) => a - b);
}
/** Jour de la mascotte Dickey (n° 267) pendant les trampolines ; null sans trampolines. */
export function mascotDay(seed) {
  const e = summerEvents(seed).find((x) => x.id === 'dickey');
  if (!e) return null;
  const r = createRng((Math.imul(seed | 0, 0x9e3779b1) ^ hash('events-town') ^ Math.imul(267, 0xc2b2ae3d)) >>> 0);
  return e.day + Math.floor(r() * e.span);
}

// faits du jour pour le catalogue des passants et de la plage (vent et mer réels)
function facts(w, day) {
  const t = truthOf(w), d = dateOfDay(day);
  return {day, wind:t.wind, sea:t.sea, maxT:Math.max(...w.slots.map((s) => s.temp)), dry:w.slots.every((s) => !s.rain), fine:!isGreyDay(w) && w.slots.every((s) => !s.rain),
    weekend:isWeekend(day), weekday:d.weekday, month:d.month};
}

// ---------- catalogue ----------
// Grands événements de la ville : même sous la pluie (cirés), comme avant ; les autres visites, seulement par temps sec.
// kind : 'cat' (catalogue des clients : période et phase, conditions du jour), 'life' et 'beach' (jours tirés avec une
// probabilité p, au moins 3 jours d'écart), 'town' et 'event' (jour d'événement d'events.js), 'bikers' (jour des motards).
// qty : verres commandés (nombre ou [min, max]) ; win : minutes possibles de la commande (0 = 9 h) ;
// module et n : animation qui la montre (src/render/…) ; say : nombre dit dans la bulle (tests : dit = vendu).
const C = (n, id, period, win, when, qty = 1) => ({kind:'cat', module:'catalog-clients', n, id, period, win, when, qty});
export const GROUPS = [
  // grands événements de la ville (events-town.js) et de la plage (events-beach.js)
  {kind:'town', module:'events-town', n:267, id:'dickey', on:(seed, day) => day === mascotDay(seed), win:[80, 190], qty:5},
  {kind:'town', module:'events-town', n:242, id:'benevoles', event:'nettoyage', win:[180, 230], qty:6},
  {kind:'town', module:'events-town', n:92, id:'celebre', event:'celebre', win:[210, 440], qty:1},
  {kind:'town', module:'events-town', n:141, id:'fans', after:'celebre', qty:6},
  {kind:'town', module:'events-town', n:241, id:'maire', event:'maire', win:[275, 440], qty:1},
  {kind:'event', module:'events-beach', n:213, id:'joggeurs', event:'joggeurs', win:[124, 138], qty:8},
  {kind:'event', module:'events-beach', n:231, id:'colonie', event:'colonie', win:[152, 166], qty:10},
  {kind:'event', module:'events-beach', n:234, id:'coureur', event:'course', win:[72, 88], qty:1},
  // 4 juillet : touristes américains de la fête de l'Indépendance, six verres (n° 289)
  {kind:'event', module:'events-beach', n:289, id:'americains', event:'independance', win:[200, 330], qty:6},
  // motards (bikers.js) : un sur deux des jours de motards, le dernier du groupe prend une citronnade
  {kind:'bikers', module:'bikers', n:268, id:'motard', p:0.5, win:[330, 480], qty:1},
  // catalogue des clients (catalog-clients.js), conditions et périodes de l'ancien plan
  C(10, 'cyclistes', 9, [260, 440], (c) => c.weekend && c.maxTemp >= 26, 5),
  C(11, 'sansSucre', 5, [60, 620], () => true),
  C(12, 'casino', 7, [260, 440], (c) => c.maxTemp >= 28, 6),
  C(14, 'photo', 8, [80, 620], (c) => c.stand >= 3),
  C(16, 'chien', 6, [200, 440], (c) => c.maxTemp >= 28),
  C(17, 'affiche', 5, [80, 560], (c) => c.ads.has('affiches')),
  C(18, 'tract', 5, [80, 560], (c) => c.ads.has('tracts100') || c.ads.has('tracts600')),
  C(19, 'avion', 4, [80, 440], (c) => c.ads.has('avion')),
  C(122, 'paille', 6, [80, 620], (c) => c.luxe),
  C(123, 'piece', 7, [80, 620], () => true),
  C(124, 'famille', 6, [200, 500], (c) => c.weekend, 6),
  C(126, 'allemand', 5, [80, 560], (c) => c.month === 8),
  C(127, 'neerlandaise', 6, [80, 560], (c) => c.month === 8),
  C(128, 'billet', 6, [80, 560], (c) => !c.tpe),
  C(129, 'livreur', 7, [170, 250], () => true, 2),
  C(130, 'acide', 9, [80, 560], (c) => c.sugar <= 1),
  C(132, 'mamie', 7, [90, 570], () => true),
  C(133, 'maison', 6, [80, 560], () => true),
  C(134, 'scouts', 8, [80, 500], (c) => !c.weekend, [8, 10]),
  C(135, 'retour', 7, [330, 500], (c) => c.price >= 2.2 && c.maxTemp >= 30), // n° 135 : il repart à cause du prix, puis revient acheter
  C(137, 'refuse', 8, [80, 560], (c) => c.tpe),
  C(138, 'ombre', 6, [260, 440], (c) => c.maxTemp > 30 && c.stand >= 2),
  C(139, 'mot', 8, [140, 560], (c) => c.rep >= 70),
  // catalogue des passants (catalog-life.js) : familles et enfants qui achètent
  {kind:'life', module:'catalog-life', n:23, id:'poussette', p:0.35, win:[260, 540], when:() => true, qty:1},
  {kind:'life', module:'catalog-life', n:24, id:'pleurs', p:0.4, win:[80, 580], when:(f) => f.maxT >= 27, qty:1},
  {kind:'life', module:'catalog-life', n:32, id:'mouille', p:0.4, win:[110, 560], when:(f) => f.maxT >= 28, qty:1},
  {kind:'life', module:'catalog-life', n:34, id:'jumeaux', p:0.25, win:[80, 620], when:() => true, qty:2},
  {kind:'life', module:'catalog-life', n:35, id:'tirelire', p:0.5, win:[80, 620], when:() => true, today:(s) => s.price <= 1.2, qty:1},
  // catalogue de la plage (catalog-beach.js) : le nageur qui grelotte
  {kind:'beach', module:'catalog-beach', n:157, id:'nageur', p:0.3, win:[130, 370], when:(f) => f.maxT >= 22 && f.fine, qty:1},
];
export const groupDef = (id) => GROUPS.find((g) => g.id === id);

// jours d'une animation tirée avec une probabilité (catalogue des passants et de la plage), 3 jours d'écart au moins
const daysMemo = new WeakMap();
function drawnDays(seed, real, g) {
  let m = daysMemo.get(real);
  if (!m) daysMemo.set(real, m = new Map());
  const weather = asDrawn(real); // météo tirée (14 juillet fixé) : l'écart de 3 jours reste celui d'avant
  const key = `${seed}:${g.id}`;
  if (m.has(key)) return m.get(key);
  const r = rngOf('groups', seed | 0, g.id), out = new Set();
  let last = -99;
  for (let d = FIRST_DAY; d <= weather.length; d++) {
    const roll = r(); // un tirage par jour : indépendant des conditions des autres jours
    if (d - last < 3 || !g.when(facts(weather[d - 1], d)) || roll >= g.p) continue;
    out.add(d); last = d;
  }
  for (const d of [...out]) if (!keepReal([d], (x) => g.when(facts(real[x - 1], x))).length) out.delete(d);
  m.set(key, out);
  return out;
}

// ---------- plan du jour ----------
const slotOf = (t) => Math.min(2, Math.floor(t / 240));
const planMemo = new WeakMap();

/**
 * Visites de groupe du jour, sans tenir compte des fermetures : [{id, n, module, t, qty}] triées par minute.
 * Ne dépend que de la graine, du jour, de l'état du matin (météo, équipement, publicité, stock, prix, réputation)
 * et de la minute de livraison du matin (deliveryMinute : le camion de M. Ranvel occupe le devant du stand).
 */
export function groupPlan(state, deliveryMinute = 0) {
  let byDm = planMemo.get(state);
  if (!byDm) planMemo.set(state, byDm = new Map());
  if (byDm.has(deliveryMinute)) return byDm.get(deliveryMinute);
  const out = computePlan(state, deliveryMinute);
  byDm.set(deliveryMinute, out);
  return out;
}

function computePlan(state, deliveryMinute) {
  const { seed, day, weather } = state, w = weather?.[day - 1];
  if (!w || day < FIRST_DAY) return [];
  const slots = w.slots, close = closingMinute(seed, day), ids = new Set(eventsOn(seed, day).map((e) => e.id));
  const r = rngOf('groups-day', seed | 0, day);
  const inv = invitationFor(state, day); // jour gris : Camille chez les voisins
  const blocked = [[deliveryMinute - 30, deliveryMinute + 60]]; // camion de M. Ranvel au stand
  if (inv) blocked.push([inv.at - 30, inv.at + 2 * 6 + (MINI_MINUTES[inv.game] ?? 120) + 30]);
  const out = [];
  const free = (t, wet = false, fixed = false) => (fixed || day < 3 || t >= NEWS_CLEAR) && (wet || !slots[slotOf(t)]?.rain) && t + 30 < close && !blocked.some(([a, b]) => t > a - 20 && t < b + 20)
    && out.every((v) => Math.abs(v.t - t) >= GROUP_GAP);
  const qtyOf = (g) => (Array.isArray(g.qty) ? g.qty[0] + Math.floor(r() * (g.qty[1] - g.qty[0] + 1)) : g.qty);
  const place = (g, t0 = null) => {
    const qty = qtyOf(g);
    for (let k = 0; k < 12; k++) {
      const t = t0 ?? g.win[0] + Math.floor(r() * (g.win[1] - g.win[0] + 1));
      if (free(t, g.kind === 'town', g.kind === 'town' || g.kind === 'event')) { out.push({id:g.id, n:g.n, module:g.module, t, qty}); return true; }
      if (t0 !== null) return false;
    }
    return false;
  };
  const c = condOf(day, state);
  let cat = 0, life = 0;
  for (const g of GROUPS) {
    switch (g.kind) {
      case 'town':
        if (g.after) { // les curieux accourent après la vedette, 25 minutes plus tard
          const lead = out.find((v) => v.id === g.after);
          if (lead) out.push({id:g.id, n:g.n, module:g.module, t:lead.t + 25, qty:qtyOf(g)});
        } else if (g.on ? g.on(seed, day) : ids.has(g.event)) place(g);
        break;
      case 'event': if (ids.has(g.event) && !isGreyDay(w)) place(g); break;
      case 'bikers':
        if (bikerDays(seed, weather).includes(day) && rngOf('groups-bikers', seed | 0, day)() < g.p) place(g);
        break;
      case 'cat':
        if (cat < CAT_MAX && fires(seed, g, day) && g.when(c) && place(g)) cat++;
        break;
      case 'life':
        if (life < LIFE_MAX && drawnDays(seed, weather, g).has(day) && (!g.today || g.today(state)) && place(g)) life++;
        break;
      case 'beach': if (drawnDays(seed, weather, g).has(day)) place(g); break;
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/**
 * Visites du jour pour simulateDay : {t, qty, who:'g:<id>', group:{id, n}, until} ; aucune pendant une fermeture
 * connue (opts.closed) de la commande à la fin de l'attente, ni à moins de EXPRESS_CLEAR minutes d'un camion express
 * (opts.deliveries : il occupe le devant du stand ; flow.js retarde l'express après un groupe déjà en route).
 */
export function groupVisits(state, opts = {}) {
  const closed = opts.closed ?? [], express = opts.deliveries ?? [];
  const shut = (a, b) => closed.some((c) => a < c.to && b > c.from);
  return groupPlan(state, opts.deliveryMinute ?? 0)
    .filter((v) => !shut(v.t, v.t + GROUP_WAIT) && !express.some((d) => Math.abs(d.t - v.t) < EXPRESS_CLEAR))
    .map((v) => ({t:v.t, qty:v.qty, who:`g:${v.id}`, group:{id:v.id, n:v.n}, until:v.t + GROUP_WAIT}));
}

/**
 * Groupes venus d'après la chronologie : [{id, n, t, qty (commandés), served, sales:[{t, qty, price}], clientId}].
 * Lecture commune de la simulation (rapport du soir) et des animations.
 */
export function groupsOf(timeline) {
  const out = [], byId = new Map();
  for (const e of timeline ?? []) {
    if (e.type === 'group') { const g = {id:e.id, n:e.n, t:e.t, qty:e.qty, served:0, sales:[], clientId:e.clientId}; out.push(g); byId.set(e.clientId, g); }
    else if (e.type === 'buy' && byId.has(e.clientId)) { const g = byId.get(e.clientId); g.served += e.qty; g.sales.push({t:e.t, qty:e.qty, price:e.price}); }
  }
  return out;
}

const round2 = (x) => Math.round(x * 100) / 100;
/** Rapport du soir : report.groups = [{id, n, t, qty, served, revenue}]. */
export function groupsReport(state, opts, out) {
  const groups = groupsOf(out.timeline).map((g) => ({id:g.id, n:g.n, t:g.t, qty:g.qty, served:g.served, revenue:round2(g.sales.reduce((s, x) => s + x.qty * x.price, 0))}));
  return {...out, report:{...out.report, groups}};
}

/** Effet sur la vente (effects.js) ; exporté pour les tests qui le retirent (unregisterDayEffect('groups')). */
export const GROUPS_EFFECT = registerDayEffect({
  id: 'groups',
  active: (state, opts) => groupVisits(state, opts).length > 0,
  visits: (state, opts) => groupVisits(state, opts),
  after: groupsReport,
});
