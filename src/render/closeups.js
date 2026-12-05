// Gros plans en 2D (n° 279) : de temps en temps, une grande vignette dessinée cadre un geste précis qui se passe à ce moment
// dans la scène (la pièce tendue lors d'un achat, la première gorgée, le client qui trouve ça trop cher et range sa pièce,
// le parapluie qui s'ouvre sous la pluie…), pendant SHOW secondes réelles, puis retour à la vue de jeu. L'horloge du jeu
// continue ; un toucher ferme la vignette. Jamais pendant un vol du drone, un panneau, la pause, un mini-jeu, les explications,
// le parcours rapide (hooks.busy de main.js), ni la nuit ; seulement sur un achat, un départ ou un pressage de la chronologie
// (stand ouvert). Plan pur et testé sous Node, générateur propre (ctx.rng) : ventes et autres animations inchangées.
import { registerAnimations } from './registry.js';
import { drawCloseup, SUBJECT_KEYS, CAMILLE } from './closeups-art.js';
import { eventsOn } from '../sim/events.js';

export const CLOSEUP_N = 279;
export const FIRST_DAY = 2;   // jour 1 : explications, policier et maire
export const GAP = 60;        // minutes de jeu entre deux gros plans, au moins
export const DUR = 4;         // fenêtre de jeu (minutes) où le gros plan peut partir
export const SHOW = 1.6;      // durée réelle (s), entrée et sortie comprises
export const EARLY = 20;      // pas avant 9 h 20
export const MAX = 4;

// tirage des passants de la scène (rndPerson de src/engine/moteur.js, avec rng(id * 101 + jour) comme scene.js) :
// mêmes couleurs que le client dessiné dans la file
const SHIRTS = ['#e23b2e', '#3a7bd5', '#f2b21a', '#2e9d5a', '#ffffff', '#e87ab0', '#7a4fb0', '#f08a24', '#1fb5b5'];
const PANTS = ['#2b3046', '#3a7bd5', '#e8d3a0', '#ffffff', '#5a3a2a', '#c0392b'];
const SKINS = ['#f2c7a5', '#e0ac85', '#c68a5e', '#8d5a3b', '#f6d3b8'];
const HAIRS = ['#2a1a10', '#5e3a1e', '#8a5a32', '#d9b15a', '#cfcfcf', '#1a1a1a'];
function engineRng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
/** Apparence d'un client de la chronologie, comme dans la scène : {skin, hair, shirt, pants, kid, old, long, glasses, hat}. */
export function lookOfClient(id, day) {
  const r = engineRng(id * 101 + day), kid = r() < 0.25;
  r(); // taille
  const o = {skin:pick(r, SKINS), hair:pick(r, HAIRS), shirt:pick(r, SHIRTS), pants:pick(r, PANTS), hat:r() < 0.3, glasses:r() < 0.3, long:r() < 0.35};
  return {...o, kid, old:!kid && o.hair === '#cfcfcf'};
}
const FURS = ['#c98a4b', '#f1e3c8', '#4a3a2e', '#e0b070', '#8a8a8a'], SCOOPS = ['#f6a6c1', '#fff1c9', '#8a5a3a', '#bfe6a0', '#f7d36a'];
const COLLARS = ['#e23b2e', '#2e6bd0', '#2e9d5a', '#f2c230'];

// sujets rares (liés à une situation) tirés de préférence aux gestes de tous les jours
const WEIGHT = {pricey:4, umbrella:4, kidspill:3, kidwow:3, granny:3, cheers:2, tip:3, sweat:2, icecream:2, dog:2, wipe:2, count:2, phonepay:2};
const sunsetMinute = (day) => (22 - 1.25 * (day - 1) / 61 - 9) * 60; // coucher du soleil (scene.js sunsetHour), en minutes depuis 9 h
const slotOf = (t) => Math.min(2, Math.floor(t / 240));

/** Sujets possibles pour un événement de la chronologie (pur). f : {rain, temp, iced, buysBefore}. */
export function subjectsFor(e, look, f) {
  if (e.type === 'leave') return e.reason === 'price' ? ['pricey'] : [];
  if (e.type === 'tip') return ['tip'];
  if (e.type === 'press') return ['press'];
  if (e.type !== 'buy' || e.who) return []; // visites des voisins : pas de gros plan
  const out = ['pour', 'straw', 'sip'];
  if (e.pay === 'cash') out.push('coin', 'change');
  else if (e.pay === 'card') out.push('card');
  else if (e.pay === 'phone') out.push('phonepay');
  if (f.iced) out.push('ice');
  if (e.qty >= 2) out.push('cheers');
  if (look.kid) out.push('kidspill', 'kidwow');
  if (look.old) out.push('granny');
  if (f.rain) out.push('umbrella');
  else {
    if (f.temp >= 27) out.push('sweat', 'wipe');
    if (f.temp >= 23) out.push('icecream', 'dog');
  }
  if (f.buysBefore >= 15 && e.t >= 420) out.push('count');
  return out;
}

/** Matériel du stand que montrent les gros plans (presse, caisse, terminal, paiement par téléphone, verres de luxe). */
export function gearOf(state) {
  const eq = state.equipment || {};
  return {press:eq.press || 'main', caisse:!!eq.caisse, tpe:!!eq.tpe, phone:!!eq.phone, luxe:(state.stock?.luxe ?? 0) >= 1};
}

/** Gros plans d'une journée : items {n, kind:'closeup', t, dur, subject, look, env, data, clientId}. */
export function planCloseups(day, state, ctx) {
  const tl = ctx.timeline || [];
  if (day < FIRST_DAY || !tl.length) return [];
  const w = state.weather?.[day - 1]; if (!w) return [];
  const r = ctx.rng, close = ctx.CLOSE ?? 720, sunset = sunsetMinute(day);
  const last = Math.min(close, sunset) - DUR, eve = sunset - 70;
  const rainAt = ctx.rainAt || ((t) => !!w.slots[slotOf(t)]?.rain);
  const iced = (state.stock?.iceKg ?? 0) > 0 || state.equipment?.stand === 5 || (state.order?.iceKg ?? 0) > 0;
  const inv = ctx.invite;
  const gear = gearOf(state);
  const crowd = tl.filter((e) => e.type === 'arrive' && !e.who).length; // affluence du jour : plus de gros plans quand il y a du monde
  const n = Math.min(MAX, crowd >= 70 ? 4 : crowd >= 35 ? 3 : crowd >= 6 ? 2 : crowd ? 1 : 0);
  if (!n) return [];
  // candidats : achats, départs pour prix, pourboires, pressages (stand ouvert à ces minutes-là)
  const cands = [];
  let before = 0;
  for (const e of tl) {
    if (e.type === 'buy' && !e.who) before++;
    if (e.t < EARLY || e.t > last || (inv && e.t >= inv[0] - DUR && e.t < inv[1])) continue;
    if (e.type === 'press' && r() > 0.08) continue; // un pressage sur douze environ : les achats d'abord
    const look = e.clientId !== undefined ? lookOfClient(e.clientId, day) : CAMILLE;
    const subs = subjectsFor(e, look, {rain:rainAt(e.t), temp:w.slots[slotOf(e.t)].temp, iced, buysBefore:before});
    if (subs.length) cands.push({e, look, subs});
  }
  const out = [], used = new Set();
  for (let tries = 0; tries < 80 && out.length < n && cands.length; tries++) {
    const c = cands.splice(Math.floor(r() * cands.length), 1)[0];
    if (out.some((it) => Math.abs(it.t - c.e.t) < GAP)) continue;
    const fresh = c.subs.filter((s) => !used.has(s)), pool = fresh.length ? fresh : c.subs;
    const tot = pool.reduce((s, x) => s + (WEIGHT[x] || 1), 0);
    let x = r() * tot, subject = pool[pool.length - 1];
    for (const s of pool) { x -= WEIGHT[s] || 1; if (x < 0) { subject = s; break; } }
    used.add(subject);
    const rain = rainAt(c.e.t);
    const look = ['wipe', 'count', 'press'].includes(subject) ? CAMILLE
      : {...c.look, fur:pick(r, FURS), scoop:pick(r, SCOOPS), collar:pick(r, COLLARS), umbrella:pick(r, ['#e23b2e', '#2e6bd0', '#2e9d5a']),
        ...(subject === 'cheers' ? (({skin, shirt}) => ({skin2:skin, shirt2:shirt}))(lookOfClient(c.e.clientId + 1000, day)) : {})};
    out.push({n:CLOSEUP_N, kind:'closeup', t:c.e.t, dur:DUR, subject, client:c.e.clientId, look, // client : pas clientId (ce n’est pas une animation du client dans la scène)
      env:{rain, eve:c.e.t >= eve, hot:w.slots[slotOf(c.e.t)].temp >= 27}, data:{price:c.e.type === 'leave' ? state.price : c.e.price, side:r() < 0.5 ? -1 : 1, gear}});
  }
  out.sort((a, b) => a.t - b.t);
  // jour du Tour de France : le deuxième gros plan sur un achat (le premier sinon) montre Camille essoufflé qui tient le coup (n° 290)
  if (out.length && eventsOn(state.seed, day).some((e) => e.id === 'tour')) {
    // sur un achat de la chronologie : celui du gros plan choisi, ou l'achat le plus proche (une demi-heure au plus, écart gardé)
    const onBuy = (x) => x.client !== undefined && x.subject !== 'pricey' && x.subject !== 'tip';
    for (const i of [1, 0, 2, 3].filter((k) => k < out.length)) {
      const it = out[i], others = out.filter((x) => x !== it);
      const ok = (e) => e.type === 'buy' && !e.who && e.t >= EARLY && e.t <= last && Math.abs(e.t - it.t) <= GAP / 2 && others.every((x) => Math.abs(x.t - e.t) >= GAP);
      const e = onBuy(it) ? null : tl.filter(ok).sort((a, b) => Math.abs(a.t - it.t) - Math.abs(b.t - it.t))[0];
      if (!onBuy(it) && !e) continue;
      if (e) Object.assign(it, {t:e.t, client:e.clientId});
      Object.assign(it, {subject:'puff', look:CAMILLE});
      break;
    }
    out.sort((a, b) => a.t - b.t);
  }
  return out;
}

// ---------- affichage (navigateur) ----------
let hooks = null, cur = null;
const shown = new WeakSet();
const now = () => globalThis.performance?.now() ?? Date.now();
function stop() { if (!cur) return; removeEventListener('pointerdown', stop, true); removeEventListener('keydown', stop, true); cur = null; }
/** Gros plan en cours ({subject, item}) ou null (tests en jeu, banc). */
export const closeupNow = () => (cur ? {subject:cur.item.subject, item:cur.item} : null);
/** Montre un gros plan tout de suite (planche, essais) ; item : {subject, look, env, data}. */
export function showCloseup(item) {
  stop();
  cur = {item, start:now()};
  addEventListener('pointerdown', stop, true); addEventListener('keydown', stop, true);
}

registerAnimations({
  id:'closeups',
  plan:planCloseups,
  draw(item, m, api) {
    if (!hooks || cur || shown.has(item) || m > DUR - 1 || api.flying() || hooks.busy?.()) return;
    shown.add(item);
    showCloseup({...item, env:{...item.env, rain:!!api.scene?.raining || item.env.rain}});
  },
  ui(h) {
    hooks = h;
    h.scene.overlays.add((g) => {
      if (!cur) return;
      const t = (now() - cur.start) / 1000;
      if (t >= SHOW || h.scene.flying || h.busy?.()) { stop(); return; }
      const it = cur.item;
      drawCloseup(g, it.subject, t, SHOW, it.look, it.env, it.data, globalThis.RW || 960, globalThis.RH || 540);
    }, true);
  },
});

export { SUBJECT_KEYS };
