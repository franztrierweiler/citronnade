// Actions suggérées en journée : au plus une par heure de jeu, entre 9 h 30 et 20 h 30.
// Chaque texte tient en 2 bulles de 42 caractères au plus.
import { referencePrice } from './demand.js';

const FIRST = 9 * 60 + 30;
const LAST = 20 * 60 + 30;
const MIN_CLIENTS = 5; // en dessous, trop peu de clients pour juger le prix

const lemonKg = (stock) => (stock.lemons ?? []).reduce((s, l) => s + l.kg, 0);

// Clients repartis pour le prix / clients venus, sur la dernière heure si `hourAgo` est donné.
function priceLostShare(view, hourAgo) {
  const r = view.report, p = hourAgo?.report;
  const sold = (r.glassesSold ?? 0) - (p?.glassesSold ?? 0);
  const lost = (r.lostReasons?.price ?? 0) - (p?.lostReasons?.price ?? 0);
  const n = sold + lost;
  return n >= MIN_CLIENTS ? lost / n : 0;
}

/**
 * @param {{minute:number, lastMinute:number|null, day:number, state:object, view:{state:object, report:object}, skip?:Set<string>,
 *   forecastTemp:number, temp:number, events:{demand?:number}[], hourAgo?:{report:object}}} ctx
 * @returns {{id:string, text:string, action:{type:'price', delta:number}|{type:'order'}|{type:'none'}}|null}
 */
export function nextSuggestion(ctx) {
  const { minute, lastMinute, view, forecastTemp, temp, events = [], hourAgo } = ctx;
  if (minute < FIRST || minute > LAST) return null;
  if (lastMinute != null && minute - lastMinute < 60) return null;
  const st = view.state;
  const stock = st.stock;
  const skip = ctx.skip ?? new Set(); // suggestions déjà faites ce jour : on passe à la suivante
  const ok = (id) => !skip.has(id);

  if (ok('chaleur') && temp - forecastTemp > 4 && st.price < referencePrice({ temp }, st) - 0.30) {
    return { id: 'chaleur', text: 'Il fait plus chaud que prévu : je pourrais monter mon prix !', action: { type: 'price', delta: 0.3 } };
  }
  if (ok('trop-cher') && priceLostShare(view, hourAgo) > 0.30) {
    return { id: 'trop-cher', text: 'Trop cher pour eux : je baisse un peu ?', action: { type: 'price', delta: -0.2 } };
  }
  if (ok('gobelets') && stock.luxe < 1 && stock.cups <= 10) {
    return { id: 'gobelets', text: 'Plus que 10 gobelets !', action: { type: 'order' } };
  }
  if (ok('citrons') && lemonKg(stock) < 1) {
    return { id: 'citrons', text: 'Presque plus de citrons !', action: { type: 'order' } };
  }
  if (ok('affluence') && minute < 11 * 60 && events.some((e) => (e.demand ?? 1) >= 1.15)) {
    return { id: 'affluence', text: "Beaucoup de monde aujourd'hui : je presse d'avance ?", action: { type: 'none' } };
  }
  return null;
}
