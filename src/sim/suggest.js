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
 * @returns {{id:string, text:string, action, choices:{label:string, action:{type:'price', delta:number}|{type:'express', preset:object}|{type:'evening'}|{type:'none'}}[]}|null}
 *   choices : boutons de réponse sous la question (« Oui… », une variante, « Non ») ; action : réponse par défaut (premier choix)
 */
/** Réponse « Non » d'une question de Camille. */
export const NO = { label: 'Non', action: { type: 'none' } };

export function nextSuggestion(ctx) {
  const { minute, lastMinute, view, forecastTemp, temp, events = [], hourAgo } = ctx;
  if (minute < FIRST || minute > LAST) return null;
  if (lastMinute != null && minute - lastMinute < 60) return null;
  const st = view.state;
  const stock = st.stock;
  const skip = ctx.skip ?? new Set(); // suggestions déjà faites ce jour : on passe à la suivante
  const ok = (id) => !skip.has(id);

  if (ok('chaleur') && temp - forecastTemp > 4 && st.price < referencePrice({ temp }, st) - 0.30) {
    return { id: 'chaleur', text: 'Il fait plus chaud que prévu : je monte mon prix ?', action: { type: 'price', delta: 0.3 },
      choices: [{ label: 'Oui, +0,30 €', action: { type: 'price', delta: 0.3 } }, { label: '+0,10 €', action: { type: 'price', delta: 0.1 } }, NO] };
  }
  if (ok('trop-cher') && priceLostShare(view, hourAgo) > 0.30) {
    return { id: 'trop-cher', text: 'Trop cher pour eux : je baisse un peu ?', action: { type: 'price', delta: -0.2 },
      choices: [{ label: 'Oui, −0,20 €', action: { type: 'price', delta: -0.2 } }, { label: '−0,10 €', action: { type: 'price', delta: -0.1 } }, NO] };
  }
  if (ok('gobelets') && stock.luxe < 1 && stock.cups <= 10) {
    return { id: 'gobelets', text: 'Plus que 10 gobelets ! J’en recommande ?', action: { type: 'order' },
      choices: [{ label: 'Oui, en express', action: { type: 'express', preset: { cups100: 1 } } }, { label: 'Ce soir', action: { type: 'evening' } }, NO] };
  }
  if (ok('citrons') && lemonKg(stock) < 1) {
    return { id: 'citrons', text: 'Presque plus de citrons ! J’en rachète ?', action: { type: 'order' },
      choices: [{ label: 'Oui, 2 kg en express', action: { type: 'express', preset: { lemonsKg: 2 } } }, { label: '5 kg en express', action: { type: 'express', preset: { lemonsKg: 5 } } }, { label: 'Ce soir', action: { type: 'evening' } }, NO] };
  }
  if (ok('affluence') && minute < 11 * 60 && events.some((e) => (e.demand ?? 1) >= 1.15)) {
    return { id: 'affluence', text: 'Beaucoup de monde aujourd’hui : je monte un peu mon prix ?', action: { type: 'price', delta: 0.2 },
      choices: [{ label: 'Oui, +0,20 €', action: { type: 'price', delta: 0.2 } }, NO] };
  }
  return null;
}
