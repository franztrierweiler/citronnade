// Explications du jour 1 (aide « explications ») : une bulle pointe tour à tour chaque élément du bandeau d'état
// puis chaque symbole de la barre de suivi repliée ; un toucher passe au suivant ; le « ? » les rejoue.
// TOUR, tourDue et tempText sont purs ; createTour pose la bulle dans le DOM.
import { helpLevel } from '../sim/advisor.js';

export const TOUR = [
  {target:'.status .day', text:'Le jour de l\'été et la date.'},
  {target:'.status .time', text:'L\'heure : le stand ouvre de 9 h à 21 h.'},
  {target:'.status .wx', text:'Le temps qu\'il fait en ce moment.'},
  {target:'.status .temp', text:'La température : plus il fait chaud, plus on a soif !'},
  {target:'.status .money', text:'En jaune : tout l\'argent de ta caisse.'},
  {target:'.it-ca', text:'La pièce : l\'argent gagné aujourd\'hui.'},
  {target:'.it-v', text:'Verres vendus aujourd\'hui · dans l\'heure.'},
  {target:'.it-l', text:'Le nombre de citrons qui te restent.'},
  {target:'.it-s', text:'Le sucre qui te reste, en kilos.'},
  {target:'.it-c', text:'Les gobelets qui te restent.'},
  {target:'.it-i', text:'La glace, en kilos : à commander la veille.'},
  {target:'.it-l', text:'En rouge : stock bas, pense à commander !', low:true},
  {target:'.bar .fold', text:'Touche ici pour ouvrir le tableau de bord.'},
];

/** Explications au début du jour 1 (aide « explications »), jamais dans le parcours rapide. */
export const tourDue = (day, parcours) => day === 1 && helpLevel(day) === 'explications' && !parcours;

/** 21.4 → « 21 °C » (espace fine insécable). */
export const tempText = (t) => `${Math.round(t)} °C`;

/** Bulle d'explication dans root (le #ui) ; start() renvoie une promesse résolue à la fin. */
export function createTour(root) {
  const tip = document.createElement('div');
  tip.className = 'tour'; tip.hidden = true;
  root.appendChild(tip);
  let i = -1, done = null, lowEl = null;
  const show = () => {
    lowEl?.classList.remove('low', 'demo'); lowEl = null;
    if (i >= TOUR.length) { tip.hidden = true; i = -1; const d = done; done = null; d?.(); return; }
    const s = TOUR[i], el = root.querySelector(s.target);
    if (s.low && el && !el.classList.contains('low')) { el.classList.add('low', 'demo'); lowEl = el; }
    tip.innerHTML = `<p>${s.text}</p><small>${i + 1} / ${TOUR.length} · touche pour continuer</small>`;
    tip.hidden = false;
    const r = el?.getBoundingClientRect(), base = root.getBoundingClientRect();
    if (!r) return;
    const cx = r.left + r.width / 2 - base.left, w = tip.offsetWidth;
    const left = Math.max(8, Math.min(base.width - w - 8, cx - w / 2));
    tip.style.left = left + 'px'; tip.style.top = (r.bottom - base.top + 14) + 'px';
    tip.style.setProperty('--arrow', (cx - left) + 'px');
  };
  tip.addEventListener('click', (e) => { e.stopPropagation(); i++; show(); });
  return {
    start() { if (i >= 0) return new Promise((r) => { const d = done; done = () => { d?.(); r(); }; }); i = 0; show(); return new Promise((r) => { done = r; }); },
    get active() { return i >= 0; },
  };
}
