// Bandeau d'état, barre de suivi repliée / tableau de bord, ardoise (prix), voyants ; pictogrammes partagés.
import { glassesPerKg, consumeGlass, addDelivery, meltIce, SUGAR_PER_GLASS } from '../sim/stock.js';
import { supplierPrices } from '../sim/economy.js';
import { ADS } from '../sim/catalog.js';
import { iceForSale, FEE_RATE } from '../sim/day.js';
import { formatDate, longDate } from '../sim/calendar.js';
import { tempText } from './tour.js';
import { tierGauge } from '../sim/challenges.js';
import { isSpecial, specialPrice } from '../sim/special.js';
import { droneStatus } from '../sim/drone.js';

const NB = ' ', THIN = ' ';
const round2 = (x) => Math.round(x * 100) / 100;

// ---------- aides pures ----------

/** 1.5 → « 1,50 € » ; dec = 0 → « 86 € » ; milliers séparés par une espace fine. */
export function euros(x, dec = 2) {
  const v = Number.isFinite(x) ? x : 0;
  let s = Math.abs(v).toFixed(dec);
  const neg = v < 0 && Number(s) !== 0;
  let [int, frac] = s.split('.');
  int = int.replace(/\B(?=(\d{3})+$)/g, THIN);
  return `${neg ? '−' : ''}${int}${frac ? ',' + frac : ''}${NB}€`;
}

/** 3.5 → « 3,5 kg », 4 → « 4 kg ». */
export function kgText(x) {
  const r = Math.round((Number.isFinite(x) ? x : 0) * 10) / 10;
  return `${String(r).replace('.', ',')}${NB}kg`;
}

const lemonKg = (stock) => stock.lemons.reduce((s, l) => s + l.kg, 0);

/** Environ 8 citrons au kilo (CDC § 7) : nombre de citrons pour une masse. */
export const LEMONS_PER_KG = 8;
export const lemonCount = (kg) => Math.round((Number.isFinite(kg) ? kg : 0) * LEMONS_PER_KG);
/** 2.5 → « 20 citrons · 2,5 kg » (1 citron au singulier). */
export function lemonText(kg) {
  const n = lemonCount(kg);
  return `${n}${NB}citron${n > 1 ? 's' : ''} · ${kgText(kg)}`;
}

/** Symboles en rouge : moins de 10 verres de citrons, sucre ou gobelets ; glace < 1 kg au-dessus de 26 °C. */
export function lowStock(stock, press, temp) {
  const EPS = 1e-9;
  return {
    lemons: lemonKg(stock) * glassesPerKg(press) < 10 - EPS,
    sugar: stock.sugarKg / SUGAR_PER_GLASS < 10 - EPS,
    cups: stock.luxe < 1 && stock.cups < 10,
    ice: temp > 26 && stock.iceKg < 1,
  };
}

/** Boutons de l'ardoise : + coupé à 6,00 €, − coupé à 0,50 € (prix lu en centimes entiers).
 *  Jour spécial : text = prix bradé, was = prix affiché (barré) ; sinon was = null. */
export function priceControls(price, special = false) {
  const cents = Number.isFinite(price) ? Math.min(600, Math.max(50, Math.round(price * 100))) : 150;
  return { plus: cents < 600, minus: cents > 50, text: euros(special ? specialPrice(cents / 100) : cents / 100), was: special ? euros(cents / 100) : null };
}

/** Barre du point mort : part remplie et franchissement. */
export function breakEven(glasses, needed) {
  if (needed <= 0) return { ratio: 1, passed: true };
  return { ratio: Math.min(1, glasses / needed), passed: glasses >= needed };
}

/** Paliers de resserrement de la barre repliée (classes fit1 à fit4 de style.css) : 1 sans « /h », 2 et 3 police réduite, 4 sans la recette (lue au tableau de bord). */
export const FIT_MAX = 4;
/**
 * Palier suivant de la barre repliée, d'après l'espace libre (en em) entre le bandeau d'état et la barre ; négatif : chevauchement.
 * fit = {level, gains, before} ; gains[i] : em regagnés en passant du palier i au palier i + 1 (mesurés) ;
 * before : espace libre mesuré avant la dernière montée (null sinon).
 * Monte d'un palier sous `margin` ; redescend seulement si l'espace libre, moins le gain du palier, laisse encore `margin + slack` (hystérésis).
 */
export function nextFit(fit, free, margin = 0.3, slack = 0.5) {
  const gains = [...fit.gains];
  if (fit.before !== null && fit.level > 0) gains[fit.level - 1] = free - fit.before; // gain du palier qu'on vient de franchir
  if (free < margin && fit.level < FIT_MAX) return { level: fit.level + 1, gains, before: free };
  const g = gains[fit.level - 1];
  if (fit.level > 0 && g !== undefined && free - g >= margin + slack) return { level: fit.level - 1, gains, before: null };
  return { level: fit.level, gains, before: null };
}
/** Gobelets de la barre repliée : nombre de verres de luxe (pictogramme doré, sans libellé) ou de gobelets. */
export const cupsShort = (stock) => ({ text: String(stock.luxe >= 1 ? stock.luxe : stock.cups), luxe: stock.luxe >= 1 });

/** Tranche météo de la minute (0 = 9 h). */
export const slotAt = (minute) => Math.min(2, Math.max(0, Math.floor(minute / 240)));

// Rejoue la chronologie comme simulateDay : livraison, fonte en début de tranche, pressage, glace des ventes ;
// cumule aussi les quantités consommées et fondues, pour les coûts du jour.
function replay(state, timeline, minute) {
  const frigo = state.equipment.stand === 5, press = state.equipment.press;
  const slots = state.weather[state.day - 1].slots;
  const used = { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups: 0 };
  let stock = state.stock, nextMelt = 0, melted = 0;
  const melt = (until, skip) => {
    while (nextMelt <= until && nextMelt < 720 && !(skip && nextMelt === until)) {
      const m = meltIce(stock, slots[nextMelt / 240].temp, frigo);
      stock = m.stock; melted += m.lostKg;
      nextMelt += 240;
    }
  };
  for (const e of timeline) {
    if (e.t > minute) break;
    const delivery = e.type === 'delivery' || e.type === 'express';
    melt(e.t, delivery);
    if (delivery) { stock = addDelivery(stock, e.type === 'express' ? e.order : state.order, state.day); melt(e.t, false); }
    else if (e.type === 'press') {
      const before = stock;
      stock = consumeGlass(stock, press, false, frigo);
      used.lemonsKg += lemonKg(before) - lemonKg(stock);
      used.sugarKg += before.sugarKg - stock.sugarKg;
      used.cups += before.cups - stock.cups;
    } else if (e.type === 'buy') {
      const { iced, kg } = iceForSale(stock.iceKg, e.qty, frigo);
      if (iced) {
        const before = stock.iceKg;
        stock = { ...stock, iceKg: Math.max(0, Math.round((stock.iceKg - kg) * 1e6) / 1e6) };
        used.iceKg += before - stock.iceKg;
      }
    }
  }
  melt(Math.min(minute, 719), false);
  return { stock, used, melted };
}

/** Minutes de travail de 9 h à la minute : stand ouvert, fermetures [{from, to}] retirées (même chevauchées). */
export function workedMinutes(minute, closed = []) {
  const spans = closed.map((c) => [Math.max(0, c.from), Math.min(minute, c.to)]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  let off = 0, end = 0;
  for (const [a, b] of spans) { if (b > end) { off += b - Math.max(a, end); end = b; } }
  return Math.max(0, minute - off);
}

/** Verres par heure de travail, arrondis ; 0 avant un quart d'heure d'ouverture (moyenne pas encore parlante). */
export const perWorkHour = (glasses, worked) => (worked < 15 ? 0 : Math.round(glasses * 60 / worked));

/** Stock à la minute. state = état du matin (stock de la veille, commande à livrer dans state.order). */
export const stockAt = (state, timeline, minute) => replay(state, timeline, minute).stock;

/**
 * Chiffres de la journée jusqu'à la minute, pour la barre de suivi ; renvoie {report, stock, money}.
 * state = état du MATIN seulement (stock de la veille, commande pas encore remise à zéro), avec le prix affiché (point mort) ;
 * report = rapport complet du jour (seuls day, remarques et pertes en sont repris) ; coûts et point mort calculés en direct.
 * closed = fermetures du stand [{from, to}] (arrivée du matin, tours en skate, parties) : exclues des heures de travail.
 */
export function liveDay(state, report, timeline, minute, closed = []) {
  const price = state.price;
  let revenue = 0, glasses = 0, tips = 0, fees = 0, lastHour = 0;
  const lost = { price: 0, stock: 0, wait: 0 }, payments = { cash: 0, card: 0, phone: 0 };
  for (const e of timeline) {
    if (e.t > minute) break;
    if (e.type === 'buy') {
      const amount = e.qty * (e.price ?? price); // prix de la vente (changé en cours de journée)
      revenue += amount; glasses += e.qty; fees += amount * FEE_RATE[e.pay]; payments[e.pay] += amount;
      if (e.t > minute - 60) lastHour += e.qty;
    } else if (e.type === 'tip') tips += e.qty;
    else if (e.type === 'leave') lost[e.reason]++;
  }
  revenue = round2(revenue); tips = round2(tips); fees = round2(fees);
  for (const k in payments) payments[k] = round2(payments[k]);
  // coûts comme simulateDay : marchandises consommées et glace fondue aux prix du jour, publicité du jour, frais
  const { stock, used, melted } = replay(state, timeline, minute);
  const p = supplierPrices(state.seed, state.day, false);
  const goods = round2(used.lemonsKg * p.lemonsKg + used.sugarKg * p.sugarKg + (used.iceKg + melted) * p.iceKg + used.cups * p.cups100 / 100);
  const ads = round2(state.ads.filter((a) => a.day === state.day).reduce((s, a) => s + ADS[a.type].cost, 0));
  const express = report.costs?.express ?? 0; // livraison express : payée à la commande
  const drone = report.costs?.drone ?? 0; // électricité du drone de livraison : la journée entière
  const total = round2(goods + ads + fees + express + drone);
  return {
    report: { ...report, revenue, glassesSold: glasses, tips, fees, lostReasons: lost,
      clientsLost: lost.price + lost.stock + lost.wait, lastHour, perWorkHour: perWorkHour(glasses, workedMinutes(minute, closed)), payments,
      costs: { goods, ads, fees, express, ...(drone ? { drone } : {}), total }, breakEvenGlasses: Math.ceil(total / price - 1e-9),
      droneNow: droneStatus(state, timeline, minute) }, // état du drone à la minute (report.drone : bilan du soir)
    stock,
    money: round2(state.money + revenue + tips - fees - drone),
  };
}

// ---------- pictogrammes (SVG, d'après nouveautes.html) ----------

const ICONS = {
  coin: '<circle r="9" fill="#d4af37"/><circle r="6.5" fill="#f3d36b"/><text y="4" font-size="10" font-weight="800" text-anchor="middle" fill="#9a7a1a" font-family="sans-serif">€</text>',
  glass: '<path d="M-6-9H6L4.5 9h-9z" fill="#fff"/><path d="M-5.4-4h10.8L4.5 9h-9z" fill="#f7e36a"/><rect x="2" y="-13" width="1.4" height="10" fill="#e23b2e"/>',
  lemon: '<ellipse rx="9" ry="7" fill="#f5d614"/><ellipse cx="9" rx="2" ry="1.6" fill="#d1b10c"/><ellipse cx="-3" cy="-2" rx="3" ry="1.6" fill="#fff59a"/><rect x="-1" y="-9" width="2" height="3" fill="#3f8a2e"/>',
  sugar: '<path d="M-7-3 0-7l7 4-7 4z" fill="#fff"/><path d="M-7-3 0 1v8l-7-4z" fill="#e2e2e2"/><path d="M7-3 0 1v8l7-4z" fill="#cfcfcf"/>',
  cup: '<path d="M-6-8H6L4 9h-8z" fill="#f2ece0"/><rect x="-5.5" y="-3" width="11" height="3" fill="#e23b2e"/>',
  ice: '<path d="M-7-3 0-7l7 4-7 4z" fill="#d8f2ff"/><path d="M-7-3 0 1v8l-7-4z" fill="#a9dcf2"/><path d="M7-3 0 1v8l7-4z" fill="#8cc9e6"/><rect x="-3" y="-4" width="3" height="1.2" fill="#fff"/>',
  sun: '<g stroke="#f2a51a" stroke-width="2" stroke-linecap="round"><path d="M0-10v3M0 7v3M-10 0h3M7 0h3M-7-7l2 2M5 5l2 2M-7 7l2-2M5-5l2-2"/></g><circle r="5" fill="#ffc93a"/>',
  cloud: '<path d="M-8 5a4 4 0 0 1 1-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 4 9z" fill="#dfe6ee" stroke="#9aa6b4"/>',
  rain: '<path d="M-8 2a4 4 0 0 1 1-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 4 9z" fill="#b9c3cf" stroke="#7d8896"/><g stroke="#3d7fd0" stroke-width="1.6" stroke-linecap="round"><path d="M-5 5l-1 4M0 5l-1 4M5 5l-1 4"/></g>',
  drone: '<g stroke="#4a5058" stroke-width="1.6"><path d="M0-1-7-6M0-1 7-6M0-1-6 3M0-1 6 3"/></g><g fill="rgba(200,210,220,.8)"><ellipse cx="-7" cy="-7" rx="4" ry="1"/><ellipse cx="7" cy="-7" rx="4" ry="1"/><ellipse cx="-6" cy="2" rx="4" ry="1"/><ellipse cx="6" cy="2" rx="4" ry="1"/></g><rect x="-3.5" y="-3.5" width="7" height="5" rx="2" fill="#eee"/><path d="M-1.5 3h3l-.5 5h-2z" fill="#f7e36a"/>',
  phone: '<rect x="-6" y="-10" width="12" height="20" rx="2.5" fill="#15161c"/><rect x="-4.6" y="-7" width="9.2" height="13.5" rx="1" fill="#eef1f4"/><rect x="-2" y="-9" width="4" height="1" rx=".5" fill="#555"/>',
  // pictogrammes du bulletin
  hausse: '<circle r="9" fill="#fff" stroke="#555"/><path d="M0 5V-6M-4-2 0-6l4 4" stroke="#c0392b" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  stable: '<circle r="9" fill="#fff" stroke="#555"/><path d="M-6 0H6M2-4l4 4-4 4" stroke="#555" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  baisse: '<circle r="9" fill="#fff" stroke="#555"/><path d="M0-5V6M-4 2 0 6l4-4" stroke="#2e6bd0" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  cumulus: '<path d="M-8 5a4 4 0 0 1 1-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 4 9z" fill="#fff" stroke="#8a96a6"/>',
  cirrus: '<path d="M-9-4q6-4 12 0t8-1M-9 1q7-3 13 0t6 0M-7 6q5-2 10 0" stroke="#8a96a6" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  stratus: '<rect x="-10" y="-6" width="20" height="5" rx="2.5" fill="#9aa2ab"/><rect x="-8" y="1" width="18" height="5" rx="2.5" fill="#7d858f"/>',
  cumulonimbus: '<path d="M-9 3a4 4 0 0 1 0-7 6 6 0 0 1 6-6 6 6 0 0 1 10 2 5 5 0 0 1 2 11z" fill="#6d7480"/><path d="M1 3-2 8h3l-2 5" stroke="#f2c230" stroke-width="1.8" fill="none"/>',
  wave: '<path d="M-10 2q2.5-4 5 0t5 0 5 0 5 0" stroke="#2e6bd0" stroke-width="2" fill="none"/>',
};
/** Pictogramme SVG en ligne (classe ico). */
export function icon(kind, cls = '') {
  return `<svg class="ico ${cls}" viewBox="-11 -14 22 26" aria-hidden="true">${ICONS[kind] ?? ''}</svg>`;
}
/** Vent : fanion et 0 à 4 traits ; mer : 1 à 3 vagues. */
export function windIcon(force) {
  let s = '<path d="M-8 10V-10" stroke="#555" stroke-width="1.6"/>';
  for (let i = 0; i < force; i++) s += `<path d="M-7 ${-9 + i * 4}h${14 - i * 2}" stroke="#2e6bd0" stroke-width="2" stroke-linecap="round"/>`;
  return `<svg class="ico" viewBox="-11 -14 22 26" aria-hidden="true">${s}</svg>`;
}
export function seaIcon(sea) {
  const n = sea === 'calme' ? 1 : sea === 'agitée' ? 3 : 2;
  let s = '';
  for (let i = 0; i < n; i++) s += `<path d="M-10 ${6 - i * 6}q2.5-${2 + i * 1.5} 5 0t5 0 5 0 5 0" stroke="#2e6bd0" stroke-width="2" fill="none"/>`;
  return `<svg class="ico" viewBox="-11 -14 22 26" aria-hidden="true">${s}</svg>`;
}

/** État du drone de livraison (droneStatus de src/sim/drone.js) : {text, red} ; red : voyant rouge (il ne vole pas). */
export function droneText(dn) {
  if (!dn) return null;
  const n = dn.done, del = `${n}${NB}livraison${n > 1 ? 's' : ''}`;
  if (dn.why === 'wind') return { text: 'au sol : vent trop fort', red: true };
  if (dn.why === 'fete') return { text: 'au sol : ciel réservé aux avions', red: true };
  if (dn.why === 'phone') return { text: 'au sol : sans paiement par téléphone', red: true };
  if (dn.battery === 'vide') return { text: `au sol : batterie vide (${del})`, red: true };
  const phase = { sol: 'au sol', vol: 'en vol', retour: 'en retour' }[dn.phase];
  return { text: `${phase} · ${del}${dn.limit !== null ? ` · batterie ${dn.limit - n}/${dn.limit}` : ''}`, red: false };
}

/** Boutons de la barre dépliée : carnet de bord et Business Intelligence (B2). */
export const dashTools = () => '<div class="dash-tools"><button type="button" class="tool" data-tool="carnet">Carnet</button>'
  + '<button type="button" class="tool" data-tool="bi">Business Intelligence</button></div>';

/** Petite jauge du palier sous la barre repliée ; g = tierGauge(state). */
export const tierMiniHtml = (g) => `<span class="tm-title">${g.title}</span><span class="tm-gauge"><i style="width:${Math.round(100 * g.ratio)}%"></i></span>`;

// ---------- DOM ----------

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const clock = (minute) => { const m = Math.max(0, Math.round(minute)); return `${String(9 + Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const pct = (part, total) => `${Math.round(100 * part / total)}${NB}%`;

/** Bandeau d'état (prix compris : le toucher ouvre + et −), barre de suivi et réglage du prix. update(state, report, minute) : report = liveDay(...).report ou null. */
export function createHud(root) {
  const hud = el('div', 'hud');
  const status = el('div', 'status');
  const bar = el('button', 'bar');
  bar.type = 'button';
  bar.setAttribute('aria-label', 'Tableau de bord');
  const KEYS = [['coin', 'ca'], ['glass', 'v'], ['lemon', 'l'], ['sugar', 's'], ['cup', 'c'], ['ice', 'i']];
  bar.innerHTML = '<span class="voyant"></span>' + KEYS.map(([k, id]) => `<span class="it it-${id}">${icon(k)}<b></b><small></small></span>`).join('')
    + `<span class="it it-d" hidden>${icon('drone')}<i class="dv"></i></span>` + '<span class="fold">▾</span>'; // drone de livraison : voyant
  const dash = el('div', 'dash');
  dash.hidden = true;
  const slate = el('div', 'slate-ctl');
  slate.hidden = true;
  slate.innerHTML = '<button type="button" class="step minus" aria-label="Baisser le prix">−</button><button type="button" class="slate"><span class="chalk"></span></button><button type="button" class="step plus" aria-label="Monter le prix">+</button>';
  const tier = el('div', 'tier-mini');
  tier.hidden = true;
  tier.setAttribute('aria-label', 'Palier de la couverture du magazine');
  hud.append(status, bar, tier, dash, slate);
  root.appendChild(hud);

  let priceCb = null, toolCb = null, last = null, shown = '', statusHtml = '', tierHtml = '', fitKey = '';
  let fitState = { level: 0, gains: [], before: null };
  // la barre repliée ne recouvre jamais le bandeau d'état : largeur bornée à l'espace libre, paliers de resserrement (nextFit)
  const fit = () => {
    if (!status.firstChild) return;
    const em = parseFloat(getComputedStyle(hud).fontSize) || 16;
    const avail = hud.getBoundingClientRect().right - 0.6 * em - status.getBoundingClientRect().right - 0.4 * em;
    bar.style.maxWidth = `${Math.max(0, avail)}px`;
    for (let k = 0; k <= 2 * FIT_MAX; k++) {
      const next = nextFit(fitState, (avail - bar.scrollWidth) / em);
      const changed = next.level !== fitState.level;
      fitState = next;
      if (!changed) break;
      for (let i = 1; i <= FIT_MAX; i++) bar.classList.toggle(`fit${i}`, i <= fitState.level);
    }
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { fitKey = ''; }).observe(hud);
  const render = () => { // ne réécrit le tableau que s'il change
    if (!last || dash.hidden) return;
    const h = dashHtml(...last);
    if (h !== shown) { dash.innerHTML = h; shown = h; }
  };
  bar.addEventListener('click', () => { dash.hidden = !dash.hidden; bar.classList.toggle('open', !dash.hidden); shown = ''; render(); });
  dash.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tool]');
    dash.hidden = true; bar.classList.remove('open');
    if (t) toolCb?.(t.dataset.tool);
  });
  // le prix se change en touchant le bandeau d'état (prix à droite) ; l'ardoise sur pied de la scène l'affiche déjà
  status.addEventListener('click', () => { if (!slate.hidden) slate.classList.toggle('open'); });
  slate.querySelector('.slate').addEventListener('click', () => slate.classList.toggle('open'));
  slate.querySelector('.minus').addEventListener('click', () => priceCb?.(-1));
  slate.querySelector('.plus').addEventListener('click', () => priceCb?.(1));

  const set = (id, value, sub, low) => {
    const it = bar.querySelector('.it-' + id);
    it.querySelector('b').textContent = value;
    it.querySelector('small').textContent = sub ?? '';
    it.classList.toggle('low', !!low);
  };

  return {
    el: hud,
    onPriceStep(cb) { priceCb = cb; },
    /** Bouton de la barre dépliée : cb('carnet' | 'bi'). */
    onTool(cb) { toolCb = cb; },
    update(state, report, minute) {
      const pc = priceControls(state.price, isSpecial(state, state.day));
      const slot = state.weather[state.day - 1]?.slots[slotAt(minute)] ?? { temp: 20, rain: false };
      const wx = slot.rain ? 'rain' : slot.temp < 20 ? 'cloud' : 'sun';
      const [deg, unit] = tempText(slot.temp).split('\u202f');
      const sh = `<span class="day">JOUR ${state.day}<span>${formatDate(state.day)}</span></span><span class="time">${clock(minute)}</span>`
        + `<span class="wx">${icon(wx)}</span><span class="temp">${deg}<span class="deg">\u202f${unit}</span></span><span class="money">${euros(state.money)}</span>`
        + (state.slate ? `<span class="price" title="Changer le prix">${pc.was ? `<s>${pc.was}</s> ` : ''}${pc.text}</span>` : ''); // prix : touche le bandeau pour le changer
      if (sh !== statusHtml) { status.innerHTML = sh; statusHtml = sh; } // réécrit seulement s'il change
      const st = state.stock, low = lowStock(st, state.equipment.press, slot.temp);
      const r = report ?? { revenue: 0, glassesSold: 0, lastHour: 0 };
      set('ca', euros(r.revenue, 0));
      set('v', String(r.glassesSold), `· ${r.perWorkHour ?? 0}/h`); // moyenne par heure de travail
      set('l', String(lemonCount(lemonKg(st))), '', low.lemons); // barre repliée : nombre de citrons
      set('s', kgText(st.sugarKg), '', low.sugar);
      const cs = cupsShort(st), cEl = bar.querySelector('.it-c');
      set('c', cs.text, '', low.cups);
      cEl.classList.toggle('luxe', cs.luxe);
      cEl.title = cs.luxe ? 'Verres de luxe' : 'Gobelets';
      set('i', kgText(st.iceKg), '', low.ice);
      bar.classList.toggle('alert', low.lemons || low.sugar || low.cups || low.ice);
      const dn = droneText(r.droneNow), dEl = bar.querySelector('.it-d');
      dEl.hidden = !dn;
      if (dn) { dEl.classList.toggle('low', dn.red); dEl.classList.toggle('fly', r.droneNow.phase !== 'sol'); dEl.title = `Drone : ${dn.text}`; }
      const th = tierMiniHtml(tierGauge(state));
      if (th !== tierHtml) { tier.innerHTML = th; tierHtml = th; }
      tier.hidden = false;
      const key = `${status.textContent.length}|${bar.textContent}|${dEl.hidden}|${cs.luxe}`; // bandeau en chasse fixe : sa longueur suffit
      if (key !== fitKey) { fitKey = key; fit(); }
      last = [state, r, low];
      render();
      slate.hidden = !state.slate;
      status.classList.toggle('priced', !!state.slate);
      const chalk = slate.querySelector('.chalk');
      if (pc.was) chalk.innerHTML = `<s>${pc.was}</s> ${pc.text}`; // Jour spécial : prix barré, prix bradé
      else chalk.textContent = pc.text;
      slate.querySelector('.plus').disabled = !pc.plus;
      slate.querySelector('.minus').disabled = !pc.minus;
    },
  };
}

function dashHtml(state, r, low) {
  const lost = r.lostReasons ?? { price: 0, stock: 0, wait: 0 };
  const causes = [[lost.stock, 'rupture'], [lost.price, 'trop cher'], [lost.wait, 'attente']].filter(([n]) => n > 0).map(([n, l]) => `${n} ${l}`).join(', ');
  const nLost = lost.price + lost.stock + lost.wait;
  const p = r.payments, eq = state.equipment;
  let pay = '—';
  if (p && r.revenue > 0) {
    const parts = [`espèces ${pct(p.cash, r.revenue)}`];
    if (eq.tpe || p.card > 0) parts.push(`carte ${pct(p.card, r.revenue)}`);
    if (eq.phone || p.phone > 0) parts.push(`tél. ${pct(p.phone, r.revenue)}`);
    pay = parts.join(' · ');
  }
  const be = breakEven(r.glassesSold, r.breakEvenGlasses ?? 0);
  const rows = [
    ['Recette (chiffre d’affaires)', euros(r.revenue)],
    ['Verres vendus', `${r.glassesSold} (${r.perWorkHour ?? 0} par heure de travail)`],
    ['Clients perdus', nLost ? `${nLost} (${causes})` : '0'],
    ['Paiements', pay],
    ['Pourboires', euros(r.tips ?? 0)],
    ['Coûts du jour', r.costs ? euros(r.costs.total) : '—'],
  ];
  const dn = droneText(r.droneNow);
  if (dn) rows.push(['Drone', `<i class="dv ${dn.red ? 'red' : 'green'}"></i> ${dn.text}`]);
  const st = state.stock;
  const stocks = [['lemon', lemonText(lemonKg(st)), low.lemons], ['sugar', kgText(st.sugarKg), low.sugar],
    ['cup', st.luxe >= 1 ? `${st.luxe} luxe` : String(st.cups), low.cups], ['ice', kgText(st.iceKg), low.ice]];
  return `<h3>Tableau de bord – ${longDate(state.day).toLowerCase()}</h3>`
    + `<dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`
    + `<p class="be-label">Point mort : ${r.breakEvenGlasses ?? '—'} verres</p>`
    + `<div class="be ${be.passed ? 'passed' : ''}"><i style="width:${(be.ratio * 100).toFixed(0)}%"></i><span>${be.passed ? 'franchi !' : `${r.glassesSold} / ${r.breakEvenGlasses ?? 0}`}</span></div>`
    + `<p class="be-label">Stocks</p><div class="stocks">${stocks.map(([k, v, l]) => `<span class="${l ? 'low' : ''}">${icon(k)}<b>${v}</b></span>`).join('')}</div>`
    + dashTools()
    + '<p class="fold-up">▴ replier</p>';
}
