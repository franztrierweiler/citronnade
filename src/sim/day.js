// Simulation d'une journée de vente, minute par minute (0 = 9 h, 720 = 21 h ; 14 juillet : jusqu'à 840 = 23 h).
import { createRng, randInt } from './rng.js';
import { dateOfDay } from './calendar.js';
import { supplierPrices, dayPrices, EXPRESS_FEE } from './economy.js';
import { glassesPossible, consumeGlass, meltIce, addDelivery, icePerGlass } from './stock.js';
import { STANDS, PRESSES, ADS } from './catalog.js';
import { potentialPerHour, referencePrice, drawClient, buys, crowdAt } from './demand.js';
import { demandClass } from './weather.js';
import { isSpecial, hasBonus, specialPrice, SPECIAL_BONUS, SPECIAL_REPUTATION } from './special.js';
import { pickPhrase } from '../render/phrases.js';
import { eventsOn, closingMinute } from './events.js';
import { activeEffects } from './effects.js';
import { GROUP_RATE, GROUP_CROWD } from './groups.js';
import './modules.js'; // effets des modules sur la vente (registerDayEffect)

const SLOT_MINUTES = 240;
const GLASS_LIFE = 30; // minutes avant qu'un verre pressé soit perdu
const MAX_WAIT = 3;
const HELD_WAIT = 10; // tour en skate : un passant qui a attendu le retour de Camille patiente encore le temps du pressage
const TREND_MINUTES = 30; // fenêtre des acheteurs récents pour presser d'avance
const ASK_UNTIL = 300; // jour 1 sans ardoise : « C'est combien ? » avant 14 h
export const FEE_RATE = { cash: 0, card: 0.01, phone: 0.02 };
const EPS = 1e-9;
const round2 = (x) => Math.round(x * 100) / 100;
const lemonKg = (stock) => stock.lemons.reduce((s, l) => s + l.kg, 0);
const clamp = (x) => Math.min(100, Math.max(0, Math.round(x * 1e6) / 1e6));

// Réputation du soir : taux de service visé 90 %, tiède pénalisée ; les refus de prix ne comptent pas.
// La variation est pondérée par le nombre de clients (servis ou perdus) : pleine à partir de REP_CLIENTS clients,
// une petite journée (pluie) bouge peu la jauge.
export const REP_CLIENTS = 30;
export function reputationAfter(rep, c, served) {
  const lost = c.wait + c.stock;
  if (served + lost === 0) return rep; // personne n'a été servi ni perdu
  const weight = Math.min(1, (served + lost) / REP_CLIENTS);
  return clamp(rep + weight * (8 * (served / (served + lost) - 0.9) - (c.lukewarm > 0 ? 2 : 0)));
}

// Loi de Poisson (Knuth), adaptée aux petites intensités.
function poisson(rng, lambda) {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = rng();
  while (p > limit) { k++; p *= rng(); }
  return k;
}

function payMethod(rng, eq) {
  if (eq.tpe && rng() < 0.6) return 'card';
  if (eq.phone && rng() < 0.12) return 'phone';
  return 'cash';
}

// Remarques des clients : reproches selon la cause, sinon compliments ; 3 au plus, la cause la plus lourde d'abord.
// Texte tiré dans phrases.js avec rng, générateur à part : la suite aléatoire des ventes ne change pas.
function remarksOf(c, stand, served, rng) {
  let out = [];
  if (c.arrivals > 0 && c.price / c.arrivals > 0.3) out.push({ kind: 'reproche', say: 'price', w: c.price });
  if (c.lukewarm > 0) out.push({ kind: 'reproche', say: 'lukewarm', w: c.lukewarm });
  if (c.wait >= 3) out.push({ kind: 'reproche', say: 'wait', w: c.wait });
  if (c.stock >= 1) out.push({ kind: 'reproche', say: 'stock', w: c.stock });
  if (out.length === 0) {
    if (c.iced > 0) out.push({ kind: 'compliment', say: 'fresh', w: c.iced });
    if (stand >= 2) out.push({ kind: 'compliment', say: 'stand', w: served });
  }
  out = out.sort((a, b) => b.w - a.w).slice(0, 3); // tri stable : ordre de la liste à égalité
  return out.map(({ kind, say }) => ({ kind, text: pickPhrase(say, rng) }));
}

// Glace d'une vente : glacée si la glace couvre un verre ; on prend au plus ce qui reste.
export function iceForSale(iceKg, qty, frigo) {
  const perGlass = icePerGlass(frigo);
  if (iceKg + EPS < perGlass) return { iced: false, kg: 0 };
  return { iced: true, kg: Math.min(iceKg, perGlass * qty) };
}

/**
 * opts = {deliveryMinute, priceSchedule?:[{t, price}], visits?:[{t, qty, who}], closed?:[{from, to}]}.
 * priceSchedule : prix affiché à partir de la minute t (triés par t) ; sans calendrier, state.price toute la journée.
 * Un Jour spécial (state.specialDays), le prix payé vaut le prix affiché × 0,7 ; les ventes portent le prix payé (buy.price).
 * visits : acheteurs sûrs (prix sans importance), servis dès que leurs verres sont prêts, tant qu'il reste du stock ;
 * en espèces, sauf {pay} ; {extra} : supplément par verre ; {remote:true} : client absent du stand, sans événement 'arrive'
 * (commande livrée par le drone : pay 'phone', extra 1 €, src/sim/drone.js).
 * {group:{id, n}, until} : visite de groupe d'une animation (src/sim/groups.js) : événement 'group' au lieu de 'arrive',
 * au plus GROUP_RATE verres servis par minute dès qu'ils sont prêts, en espèces au prix payé ; à until (attente dépassée)
 * ou stock épuisé, le groupe repart avec ce qui est servi ; ni clients perdus, ni réputation, ni remarques. Le groupe fait
 * partie de la foule du jour : dans l'heure qui suit sa commande, qty × GROUP_CROWD passants de moins.
 * closed : stand fermé de from (compris) à to (exclu) ; ni pressage ni vente, les passants repartent (motif 'away')
 * sans compter dans clientsLost ni dans la réputation ; les visites attendent la réouverture.
 * Fermeture {from, to, hold:true, until?} (tour en skate, n° 'balade') : les passants arrivés de from à to attendent
 * la réouverture à until (to par défaut), même pendant une fermeture suivante ; s'ils ne sont pas servis dans les
 * HELD_WAIT minutes après, ils repartent (motif 'away'). Fermeture {ride:true} (suite du tour) : les passants repartent.
 * Avec ces fermetures, la réputation du soir n'est jamais plus basse que celle de la même journée sans elles.
 * Coupure d'électricité du calendrier (n° 243, cut:{from, to}) : TPE sans effet, ni ses clients en plus ni paiement par carte.
 * deliveries : livraisons express [{t, order}] (au plus une par jour), ajoutées au stock à la minute t (événement 'express') ;
 * leur supplément va dans report.costs.express (les marchandises comptent comme les autres, à la consommation), la commande dans report.express.
 * Fermeture : 21 h (minute 720), ou plus tard un jour d'événement en soirée (closingMinute, 14 juillet : 840) ; après 21 h,
 * météo, publicité et événements de la tranche 17 h – 21 h, sans nouvelle fonte de la glace ; report.perHour a une case par heure ouverte.
 * @returns {{stock, money:number, reputation:number, report:DayReport, timeline:TimelineEvent[]}}
 */
const rideSpan = (c) => !!(c.hold || c.ride); // fermetures d'un tour en skate (src/render/skate.js)

export function simulateDay(state, opts) {
  const rng = createRng(state.seed * 1000 + state.day);
  const { day, equipment: eq } = state;
  const schedule = opts.priceSchedule ?? [];
  let price = state.price;
  const slots = state.weather[day - 1].slots;
  const DAY_MINUTES = closingMinute(state.seed, day); // 720, ou 840 le 14 juillet
  const month = dateOfDay(day).month;
  const frigo = eq.stand === 5;
  const iceGlass = icePerGlass(frigo);
  const pressEvery = 60 / PRESSES[eq.press].perHour;
  const readyMax = STANDS[eq.stand].readyMax;
  const aheadMax = Math.min(state.prepareTarget, readyMax);
  const asking = day === 1 && !state.slate;
  const special = isSpecial(state, day);
  const specialBonus = hasBonus(state, day) ? SPECIAL_BONUS : 1;
  const paidFor = (p) => (special ? specialPrice(p) : p);
  let paid = paidFor(price);
  const fx = activeEffects(state, opts); // effets des modules (effects.js) : aucun, journée inchangée
  const visits = fx.length ? [...(opts.visits ?? []), ...fx.flatMap(({ fx: f, rng: r }) => f.visits?.(state, opts, r) ?? [])] : opts.visits ?? [];
  const deliveries = opts.deliveries ?? [];
  const closedSpans = opts.closed ?? [];
  const closedAt = (t) => closedSpans.find((c) => t >= c.from && t < c.to);
  const isClosed = (t) => !!closedAt(t);
  const cut = eq.tpe ? eventsOn(state.seed, day).find((e) => e.cut)?.cut : null;
  const noTpe = cut ? { ...eq, tpe: false } : eq;
  const stateNoTpe = cut ? { ...state, equipment: noTpe } : state;
  let powerOff = false;

  let stock = state.stock;
  const timeline = [];
  const ready = []; // minutes de pressage des verres prêts, du plus ancien au plus récent
  const queue = []; // clients en attente
  const buyTimes = []; // minutes des achats, pour suivre la demande
  const used = { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups: 0 };
  const count = { arrivals: 0, price: 0, stock: 0, wait: 0, away: 0, lukewarm: 0, iced: 0 };
  const perHour = Array(Math.ceil(DAY_MINUTES / 60)).fill(0);
  let pressClock = 0, clientId = 0, sold = 0, served = 0, revenue = 0, tips = 0, fees = 0, wastedGlasses = 0, meltedKg = 0;

  const leave = (t, c, reason) => {
    timeline.push({ t, type: 'leave', clientId: c.id, reason });
    count[reason]++;
  };

  // Vente de qty verres prêts ; une visite paie en espèces, sans pourboire ni tirage (le reste de la journée ne bouge pas).
  const sell = (t, c, qty = Math.min(c.qty, ready.length)) => {
    const { iced, kg } = iceForSale(stock.iceKg, qty, frigo);
    if (!iced && !buys(c, paid, false)) return leave(t, c, 'price');
    if (iced) {
      const before = stock.iceKg;
      stock = { ...stock, iceKg: Math.max(0, Math.round((stock.iceKg - kg) * 1e6) / 1e6) };
      used.iceKg += before - stock.iceKg;
      count.iced++;
    } else count.lukewarm++;
    ready.splice(0, qty);
    const pay = c.who ? c.pay ?? 'cash' : payMethod(rng, powerOff ? noTpe : eq);
    const unit = paid + (c.extra ?? 0); // visite du drone : supplément par verre (src/sim/drone.js)
    timeline.push({ t, type: 'buy', clientId: c.id, foreign: c.foreign, qty, pay, price: unit, ...(c.who ? { who: c.who } : {}) });
    sold += qty;
    perHour[Math.floor(t / 60)] += qty;
    revenue += qty * unit;
    fees += qty * unit * FEE_RATE[pay];
    c.qty -= qty;
    if (c.who) return;
    served++;
    buyTimes.push(t);
    if (rng() < 0.1) {
      const tip = randInt(rng, 2, 10) / 10;
      tips += tip;
      timeline.push({ t, type: 'tip', clientId: c.id, qty: tip });
    }
  };

  let absorb = 0, absorbUntil = -1; // passants remplacés par les groupes (GROUP_CROWD, src/sim/groups.js)
  // Vente à un groupe (src/sim/groups.js) : comme sell, sans compter dans la réputation, les remarques ni la tendance.
  const sellGroup = (t, c, qty) => {
    const { iced, kg } = iceForSale(stock.iceKg, qty, frigo);
    if (iced) {
      const before = stock.iceKg;
      stock = { ...stock, iceKg: Math.max(0, Math.round((stock.iceKg - kg) * 1e6) / 1e6) };
      used.iceKg += before - stock.iceKg;
    }
    ready.splice(0, qty);
    timeline.push({ t, type: 'buy', clientId: c.id, foreign: false, qty, pay: 'cash', price: paid, who: c.who });
    sold += qty;
    perHour[Math.floor(t / 60)] += qty;
    revenue += qty * paid;
    c.qty -= qty;
  };

  for (let t = 0; t < DAY_MINUTES; t++) {
    for (const p of schedule) if (p.t === t) { price = p.price; paid = paidFor(price); }
    const closed = isClosed(t);
    powerOff = !!cut && t >= cut.from && t < cut.to;
    const slotIndex = Math.min(slots.length - 1, Math.floor(t / SLOT_MINUTES)); // après 21 h : tranche 17 h – 21 h
    const slot = slots[slotIndex];
    // Livraison avant la fonte : la glace livrée en début de tranche fond dès cette tranche
    if (t === opts.deliveryMinute) {
      stock = addDelivery(stock, state.order, day);
      timeline.push({ t, type: 'delivery' });
    }
    for (const d of deliveries) {
      if (d.t !== t) continue;
      stock = addDelivery(stock, d.order, day);
      timeline.push({ t, type: 'express', order: d.order });
    }
    if (t % SLOT_MINUTES === 0 && t < slots.length * SLOT_MINUTES) { // fonte en début de tranche (pas à 21 h)
      const melt = meltIce(stock, slot.temp, frigo);
      stock = melt.stock;
      meltedKg += melt.lostKg;
    }
    // Verres trop vieux
    while (ready.length > 0 && ready[0] + GLASS_LIFE <= t) {
      ready.shift();
      wastedGlasses++;
      timeline.push({ t, type: 'waste' });
    }
    // Pressage d'avance selon les acheteurs récents, plus les verres des clients qui attendent
    while (buyTimes.length > 0 && buyTimes[0] <= t - TREND_MINUTES) buyTimes.shift();
    const floor = demandClass(slot) > 0 ? 1 : 0;
    const ahead = Math.min(aheadMax, Math.max(floor, Math.ceil(buyTimes.length / 2)));
    const waiting = queue.reduce((s, c) => s + (c.decided ? c.qty : 0), 0);
    const cap = Math.min(readyMax, ahead + waiting);
    pressClock = Math.min(pressClock + 1, pressEvery + 1);
    while (!closed && pressClock >= pressEvery && ready.length < cap && glassesPossible(stock, eq.press) >= 1) {
      const before = stock;
      stock = consumeGlass(stock, eq.press, false, frigo);
      used.lemonsKg += lemonKg(before) - lemonKg(stock);
      used.sugarKg += before.sugarKg - stock.sugarKg;
      used.cups += before.cups - stock.cups;
      ready.push(t);
      pressClock -= pressEvery;
      timeline.push({ t, type: 'press' });
    }
    // Arrivées
    const n = poisson(rng, potentialPerHour(slot, day, slotIndex, powerOff ? stateNoTpe : state) * specialBonus * crowdAt(t) / 60);
    const ref = referencePrice(slot, state);
    for (let i = 0; i < n; i++) {
      if (absorb >= 1 && t <= absorbUntil) { absorb--; continue; } // passant déjà venu avec un groupe (GROUP_CROWD)
      const c = { id: ++clientId, ...drawClient(rng, ref, month), arrival: t, decided: false };
      c.serveAt = t + (asking && t < ASK_UNTIL ? 1 : 0);
      count.arrivals++;
      timeline.push({ t, type: 'arrive', clientId: c.id, foreign: c.foreign });
      if (c.serveAt > t) timeline.push({ t, type: 'ask', clientId: c.id });
      queue.push(c);
    }
    for (const v of visits) {
      if (v.t !== t || !(v.qty > 0)) continue;
      const c = { id: ++clientId, maxPrice: Infinity, foreign: false, qty: v.qty, who: v.who, pay: v.pay, extra: v.extra, arrival: t, decided: true, serveAt: t };
      if (v.group) { // visite de groupe : dessinée par son animation, pas dans la file
        c.group = true; c.until = v.until ?? Infinity;
        absorb += v.qty * GROUP_CROWD; absorbUntil = t + 60; // le groupe fait partie de la foule de l'heure
        timeline.push({ t, type: 'group', clientId: c.id, id: v.group.id, n: v.group.n, qty: v.qty });
        queue.push(c);
        continue;
      }
      if (!v.remote) timeline.push({ t, type: 'arrive', clientId: c.id, foreign: false, who: v.who }); // remote : pas au stand (drone)
      queue.push(c);
    }
    // Service, client le plus ancien d'abord
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      if (c.group) { // groupe : servi au fil du pressage, il repart à until ou quand le stock est épuisé
        if (!closed && ready.length > 0) sellGroup(t, c, Math.min(c.qty, ready.length, GROUP_RATE));
        if (c.qty <= 0 || t >= c.until || (ready.length === 0 && glassesPossible(stock, eq.press) < 1)) queue.splice(i--, 1);
        continue;
      }
      if (closed) {
        const span = closedAt(t);
        if (span.hold) { c.serveAt = Math.max(c.serveAt, span.until ?? span.to); c.held = true; } // il attend le retour de Camille
        else if (!c.who && !c.held) { leave(t, c, 'away'); queue.splice(i--, 1); }
        continue;
      }
      if (t < c.serveAt) continue;
      if (c.who) {
        // Visite : tous ses verres d'un coup (par plateau de readyMax), ou ce qui reste quand le stock est épuisé
        const empty = glassesPossible(stock, eq.press) < 1;
        const need = Math.min(c.qty, readyMax);
        if (ready.length >= need) sell(t, c, need);
        else if (empty && ready.length > 0) sell(t, c, ready.length);
        else if (empty) { leave(t, c, 'stock'); c.qty = 0; }
        if (c.qty <= 0) queue.splice(i--, 1);
        continue;
      }
      let done = false;
      if (!c.decided) {
        const icedNow = stock.iceKg + EPS >= iceGlass;
        if (!buys(c, paid, icedNow)) { leave(t, c, 'price'); done = true; } else c.decided = true;
      }
      if (!done && ready.length > 0) { sell(t, c); done = true; }
      if (!done && t >= c.serveAt + (c.held ? HELD_WAIT : MAX_WAIT)) {
        leave(t, c, c.held ? 'away' : glassesPossible(stock, eq.press) < 1 ? 'stock' : 'wait');
        done = true;
      }
      if (done) queue.splice(i--, 1);
    }
  }
  // Fin de journée : clients encore en attente partis, verres prêts perdus
  for (const c of queue) if (!c.group) leave(DAY_MINUTES, c, 'wait');
  for (; ready.length > 0; ready.pop()) {
    wastedGlasses++;
    timeline.push({ t: DAY_MINUTES, type: 'waste' });
  }

  const prices = supplierPrices(state.seed, day, false);
  const goods = round2(used.lemonsKg * prices.lemonsKg + used.sugarKg * prices.sugarKg
    + (used.iceKg + meltedKg) * prices.iceKg + used.cups * prices.cups100 / 100);
  const ads = round2(state.ads.filter((a) => a.day === day).reduce((s, a) => s + ADS[a.type].cost, 0));
  revenue = round2(revenue);
  tips = round2(tips);
  fees = round2(fees);
  const xp = dayPrices(state, day);
  // supplément seulement : les marchandises livrées entrent dans « Marchandises » quand elles sont consommées ou perdues
  const express = round2(deliveries.length * EXPRESS_FEE);
  const total = round2(goods + ads + fees + express);

  let reputation = clamp(reputationAfter(state.reputation, count, served) + (special ? SPECIAL_REPUTATION : 0));
  // tour en skate : jamais moins de réputation que la même journée sans le tour
  if (closedSpans.some(rideSpan)) reputation = Math.max(reputation, simulateDay(state, { ...opts, closed: closedSpans.filter((c) => !rideSpan(c)) }).reputation);
  const end = stock;
  const report = {
    day, revenue, glassesSold: sold,
    clientsLost: count.price + count.stock + count.wait,
    lostReasons: { price: count.price, stock: count.stock, wait: count.wait },
    away: count.away,
    tips, fees,
    costs: { goods, ads, fees, express, total },
    express: deliveries.length ? { ...deliveries[0].order } : null,
    breakEvenGlasses: Math.ceil(total / paid - EPS),
    wasted: { glasses: wastedGlasses, lemonsKg: 0, iceKg: Math.round(meltedKg * 1e6) / 1e6, luxe: 0 },
    reputationEnd: reputation,
    remarks: remarksOf(count, eq.stand, served, createRng(state.seed * 7 + state.day)),
    deliveryMinute: opts.deliveryMinute,
    perHour,
    special,
    stockEnd: { lemonsKg: Math.round(lemonKg(end) * 1e6) / 1e6, sugarKg: end.sugarKg, cups: end.cups, iceKg: end.iceKg },
    middle: { temp: slots[1].temp, demandClass: demandClass(slots[1]) },
  };
  let out = { stock, money: state.money + revenue + tips - fees, reputation, report, timeline };
  for (const { fx: f, rng: r } of fx) if (f.after) out = f.after(state, opts, out, r) ?? out;
  return out;
}
