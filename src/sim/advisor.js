// Conseil du soir de l'oncle Franz et aide des premiers jours (CDC § 18).
import { potentialPerHour, referencePrice } from './demand.js';
import { PRESSES } from './catalog.js';
import { glassesPerKg, icePerGlass } from './stock.js';
import { isSpecial, hasBonus, specialPrice, SPECIAL_BONUS } from './special.js';
import { expectedDroneGlasses, equipmentTomorrow } from './drone.js';

const dry = (t) => ({ temp: t, rain: false });
const wet = (t) => ({ temp: t, rain: true });
export const ESTIMATES = {
  chaud: [dry(28), dry(28), dry(28)],
  doux: [dry(22), dry(22), dry(22)],
  frais: [dry(19), wet(17), dry(19)],
  pluie: [wet(15), wet(15), wet(15)],
};
const HEADLINES = {
  chaud: 'Demain, la pression monte : chaud !',
  doux: 'Demain, temps stable : plutôt doux.',
  frais: 'Demain, la pression baisse : frais.',
  pluie: 'Demain, pluie et vent : pas de glace.',
};

// Catégorie du bulletin ; combinaison inconnue : la pression décide.
export function categoryOf({ pressure: p, wind: w, clouds: c, sea }) {
  if (p === 'hausse' && w === 1 && c === 'cumulus' && sea === 'calme') return 'chaud';
  if (p === 'stable' && w === 2 && c === 'cumulus' && sea === 'peu agitée') return 'doux';
  if (p === 'baisse' && w === 3 && c === 'cirrus' && sea === 'peu agitée') return 'frais';
  if (p === 'baisse' && w === 4 && (c === 'stratus' || c === 'cumulonimbus') && sea === 'agitée') return 'pluie';
  if (p === 'hausse') return 'chaud';
  if (p === 'stable') return 'doux';
  return c === 'stratus' || c === 'cumulonimbus' ? 'pluie' : 'frais';
}

// Fonction de répartition de la loi normale (Abramowitz-Stegun 7.1.26).
export function phi(x) {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-z * z);
  return 0.5 * (1 + (x < 0 ? -erf : erf));
}

// Introductions du conseil du soir : une par jour, sans répétition d'un jour sur l'autre (pas de 11, premier avec 30).
export const ADVICE_INTROS = [
  'Salut Camille ! J’ai lu le bulletin :',
  'Coucou ! J’ai regardé la météo marine :',
  'Bonsoir Camille ! Le bulletin dit :',
  'Hello champion ! J’ai écouté la météo :',
  'Coucou Camille ! Bulletin regardé :',
  'Salut ! J’ai regardé le bulletin météo :',
  'Bonsoir ! La radio annonce pour demain :',
  'Coucou mon grand ! J’ai lu la météo :',
  'Salut l’artiste ! Le bulletin est là :',
  'Hello Camille ! Bulletin décodé :',
  'Bonsoir patron ! Côté météo :',
  'Coucou de Paris ! J’ai vu la météo :',
  'Salut Camille ! Petit point météo :',
  'Bonsoir ! J’ai écouté la radio :',
  'Coucou ! Voici ce que dit le bulletin :',
  'Salut capitaine ! Météo marine lue :',
  'Hello ! J’ai jeté un œil au bulletin :',
  'Bonsoir Camille ! J’ai noté la météo :',
  'Coucou ! Le baromètre de Paris m’a dit :',
  'Salut ! Bulletin de 17 h bien reçu :',
  'Bonsoir mon neveu ! Côté ciel :',
  'Coucou Camille ! J’ai suivi la météo :',
  'Salut le roi du citron ! La météo :',
  'Hello ! Les nouvelles du ciel :',
  'Bonsoir ! J’ai étudié le bulletin :',
  'Coucou ! J’ai regardé le ciel :',
  'Salut Camille ! Météo de demain lue :',
  'Bonsoir ! Petit bulletin pour toi :',
  'Coucou champion ! Bulletin décodé :',
  'Salut ! J’ai lu la météo de Villers :',
];
export const adviceIntro = (seed, day) => ADVICE_INTROS[(seed * 7 + day * 11) % ADVICE_INTROS.length];

// Ligne de quantités (40 caractères au plus) : le message de l'oncle Franz tient en 3 lignes,
// après l'introduction et le titre ; trop longue, elle renvoie aux quantités du bouton.
function itemLines(order) {
  for (const de of [' de', '']) {
    const items = [];
    if (order.lemonsKg) items.push(`${order.lemonsKg} kg${de} citrons`);
    if (order.sugarKg) items.push(`${order.sugarKg} kg${de} sucre`);
    if (order.iceKg) items.push(`${order.iceKg} kg${de} glace`);
    if (order.cups100) items.push(`${order.cups100 * 100} gobelets`);
    if (!items.length) return ['Rien à commander, ça ira.'];
    const last = items.length - 1;
    const pieces = items.map((it, i) => (i === last ? (i ? 'et ' : '') + it + '.' : it + ','));
    pieces[0] = 'Je prendrais ' + pieces[0];
    const lines = [];
    for (const p of pieces) {
      const cur = lines[lines.length - 1];
      if (cur !== undefined && (cur + ' ' + p).length <= 40) lines[lines.length - 1] = cur + ' ' + p;
      else lines.push(p);
    }
    if (lines.length <= 1) return lines;
  }
  return ['Voici ma recommandation de commande :'];
}

/** Commande non nulle : sinon (« Rien à commander »), pas de bouton « Reprendre ces quantités ». */
export const hasOrder = (order) => !!order && ['lemonsKg', 'sugarKg', 'iceKg', 'cups100'].some((k) => order[k] > 0);

/** Quantités d'une commande sur une ligne, à côté du bouton « Reprendre ces quantités ». */
export function quantityText(order) {
  const items = [];
  if (order.lemonsKg) items.push(`${order.lemonsKg} kg citrons`);
  if (order.sugarKg) items.push(`${order.sugarKg} kg sucre`);
  if (order.iceKg) items.push(`${order.iceKg} kg glace`);
  if (order.cups100) items.push(`${order.cups100 * 100} gobelets`);
  return items.length ? items.join(' · ') : 'rien à commander';
}

// Marges du conseil (C1, V2) : ruptures et verres tièdes coûtent de la réputation, la glace fond par temps chaud ;
// jamais moins que la moitié d'un jour doux (le bulletin se trompe une fois sur dix, les citrons se gardent).
const ADVICE_MARGIN = 1.4, ICE_MARGIN = 1.5, DOUX_FLOOR = 0.5;

// Verres vendus attendus demain sous les tranches estimées d'une catégorie, plafonnés par la presse ;
// Jour spécial choisi pour demain : prix bradé, et passants de la banderole s'il a son bonus.
function expectedGlasses(state, cat) {
  const press = PRESSES[state.equipment.press].perHour * 4;
  const day = state.day + 1;
  const paid = isSpecial(state, day) ? specialPrice(state.price) : state.price;
  const bonus = hasBonus(state, day) ? SPECIAL_BONUS : 1;
  let e = 0;
  ESTIMATES[cat].forEach((slot, k) => {
    const pBuy = 1 - phi(Math.log(paid / referencePrice(slot, state)) / 0.25);
    e += Math.min(press, 4 * potentialPerHour(slot, day, k, state) * bonus * pBuy);
  });
  return e;
}

/** Conseil de commande pour demain, tiré du bulletin ; les verres que livrera le drone comptent. @returns {{order:import('./game.js').Order, text:string[]}} */
export function adviseOrder(state) {
  const d = state.day;
  const bulletin = state.weather[d]?.bulletin ?? { pressure: 'stable', wind: 2, clouds: 'cumulus', sea: 'peu agitée' };
  const cat = categoryOf(bulletin);
  const slots = ESTIMATES[cat];
  const press = state.equipment.press;
  const drone = expectedDroneGlasses(equipmentTomorrow(state), slots, bulletin); // drone de livraison (src/sim/drone.js)
  const e = ADVICE_MARGIN * (Math.max(expectedGlasses(state, cat), DOUX_FLOOR * expectedGlasses(state, 'doux')) + drone);
  const usable = state.stock.lemons.filter((l) => l.day >= d - 1).reduce((s, l) => s + l.kg, 0);
  const iced = slots.some((s) => !s.rain && s.temp >= 18);
  const order = {
    lemonsKg: Math.max(0, Math.ceil(e / glassesPerKg(press) - usable)),
    sugarKg: Math.max(0, Math.ceil(e * 0.01 - state.stock.sugarKg)),
    iceKg: iced ? Math.ceil(e * icePerGlass(state.equipment.stand === 5) * ICE_MARGIN) : 0,
    cups100: state.stock.luxe >= 1 ? 0 : Math.max(0, Math.ceil((e - state.stock.cups) / 100)),
  };
  return { order, text: [adviceIntro(state.seed, d), HEADLINES[cat], ...itemLines(order)] };
}

/** Niveau d'aide selon le jour : jours 1-2, 3-4, 5, puis rien. */
export function helpLevel(day) {
  if (day <= 2) return 'explications';
  if (day <= 4) return 'conseils';
  return day === 5 ? 'alertes' : null;
}

export function eveningChecklist(state, flags) {
  return [
    { label: 'Écouter la météo de 17 h', done: !!flags.heardBulletin },
    { label: 'Vérifier les stocks', done: !!flags.checkedStock },
    { label: 'Passer la commande avant 18 h', done: !!flags.ordered },
    { label: 'Choisir la publicité de demain', done: !!flags.choseAd },
  ];
}

/** Vrai à partir de 17 h 45 (minute 525) si la commande n'est pas passée et la soirée pas validée. */
export function orderReminderDue(minute, ordered, validated = false) {
  return minute >= 525 && !ordered && !validated;
}
