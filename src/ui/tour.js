// Explications du début du jeu : une bulle pointe tour à tour chaque élément, un toucher passe au suivant.
// Trois séries : le matin du jour 1 (« day »), l'ardoise du jour 1 une fois ouverte après le maire (« slate »)
// et le premier soir (« evening ») ; le « ? » rejoue la série du moment.
// SERIES, TOUR, tourDue, nextStep et tempText sont purs ; createTour pose la bulle dans le DOM.
// Étape : {target, text, low?, open?, demo?, below?} ou {center:true, title, text:[phrases]} (carte au milieu de l'écran, sans cible) ; open = conteneur à ouvrir pendant l'étape ('dash', 'slate', 'phone', 'suggest'),
// remis dans son état d'avant ensuite ; below = la bulle se place sous cet élément (pour ne pas cacher les voisins) ; demo = cible normalement cachée à cette heure, montrée le temps de l'étape.
import { helpLevel } from '../sim/advisor.js';

const EV = '.ov.evening ';

// But du jeu, en tout premier le jour 1 (avant le bandeau d'état) : phrases courtes pour un enfant de 8 ans.
export const GOAL = {center:true, title:'Ton but', text:[
  'Devenir le jeune entrepreneur qui réussit le mieux sur toute la Côte Fleurie !',
  'Avec l’argent gagné, tu pourras investir : un plus beau stand, du matériel, de la publicité…',
  'Mais il faudra travailler dur et être rusé !',
]};

export const SERIES = {
  day: [
    GOAL,
    {target:'.status .day', text:'Le jour de l\'été et la date.'},
    {target:'.status .time', text:'L\'heure : le stand ouvre de 9 h à 21 h.'},
    {target:'.status .wx', text:'Le temps qu\'il fait en ce moment.'},
    {target:'.status .temp', text:'La température : plus il fait chaud, plus on a soif !'},
    {target:'.status .money', text:'En jaune : tout l\'argent de ta caisse.'},
    {target:'.it-ca', text:'La pièce : l\'argent gagné aujourd\'hui.'},
    {target:'.it-v', text:'Verres vendus aujourd\'hui · par heure de travail.'},
    {target:'.it-l', text:'Le nombre de citrons qui te restent.'},
    {target:'.it-s', text:'Le sucre qui te reste, en kilos.'},
    {target:'.it-c', text:'Les gobelets qui te restent.'},
    {target:'.it-i', text:'La glace, en kilos : à commander la veille.'},
    {target:'.it-l', text:'En rouge : stock bas, pense à commander !', low:true},
    {target:'.tier-mini', text:'La jauge : ton chemin vers la une du magazine.'},
    {target:'.bar .fold', text:'Touche la barre pour ouvrir le tableau de bord.'},
    {target:'.dash-tools [data-tool="carnet"]', text:'Carnet : les bulletins, les conseils et les défis.', open:'dash'},
    {target:'.dash-tools [data-tool="bi"]', text:'Business Intelligence : des graphiques de ton été.', open:'dash'},
    {target:'.status .price', text:'Ton prix : touche le bandeau pour le changer.'},
    {target:'.slate-ctl .plus', text:'+ et − : le prix d\'un verre, par pas de 10 cents.', open:'slate'},
    {target:'.ctrl .pause', text:'Pause : le jeu s\'arrête, tu peux recommencer l\'été.'},
    {target:'.ctrl .fast', text:'×4 : la journée passe quatre fois plus vite.'},
    {target:'.ctrl .mute', text:'Le haut-parleur coupe ou remet le son.'},
    {target:'.ctrl .drone', text:'Le drone : regarde la digue d\'en haut !'},
    {target:'.phone-btn', text:'Le téléphone : les messages de Franz et des autres.'},
    {target:'.express-btn', text:'Livraison express : M. Ranvel repasse (10 € de plus).', open:'phone', demo:true},
    {target:'.suggest', text:'Camille propose parfois une idée : touche-la.', open:'suggest'},
    {target:'.reorder', text:'Si tu as oublié de commander : ce bouton, avant 18 h.', demo:true},
    {target:'.help-btn', text:'Le « ? » te redonne ces explications.'},
  ],
  // jour 1 : l'ardoise n'apparaît qu'après le plan rapproché du maire, vers 14 h ; ses étapes du matin sont sautées
  slate: [
    {target:'.status .price', text:'Ton prix : touche le bandeau pour le changer.'},
    {target:'.slate-ctl .plus', text:"+ et − : le prix d'un verre, par pas de 10 cents.", open:'slate'},
  ],
  evening: [
    {target:EV + '.bulletin', text:'Le bulletin de 17 h : le temps de demain.'},
    {target:EV + '.bulletin li:nth-child(1)', below:EV + '.bulletin', text:'La pression : haute, beau temps ; basse, pluie.'},
    {target:EV + '.bulletin li:nth-child(2)', below:EV + '.bulletin', text:'Le vent : plus la force est grande, plus il souffle.'},
    {target:EV + '.bulletin li:nth-child(3)', below:EV + '.bulletin', text:'Les nuages : certains annoncent de la pluie.'},
    {target:EV + '.bulletin li:nth-child(4)', below:EV + '.bulletin', text:'La mer : calme, moyenne ou agitée.'},
    {target:EV + '.order tr[data-k] .qty', text:'+ et − : ce que tu commandes pour demain.'},
    {target:EV + '.franz .apply', text:'Franz te conseille : ce bouton prend ses quantités.'},
    {target:EV + '.tabs [data-tab="shop"]', text:'Matériel : de quoi mieux vendre, livré demain.'},
    {target:EV + '.tabs [data-tab="ads"]', text:'Publicité : plus de clients demain.'},
    {target:EV + '.special', text:'Jour spécial : prix −30 % et des passants en plus.'},
    {target:EV + '.validate', text:'Valide avant 18 h : la commande part chez le primeur.'},
  ],
};

/** Série du matin (compatibilité). */
export const TOUR = SERIES.day;

/** Explications au début du jour 1 (aide « explications »), jamais dans le parcours rapide. */
export const tourDue = (day, parcours) => day === 1 && helpLevel(day) === 'explications' && !parcours;

/** Série de l'ardoise : le jour 1, dès que l'ardoise s'ouvre (slate), une seule fois (shown), jamais dans le parcours rapide. */
export const slateTourDue = (day, parcours, slate, shown) => tourDue(day, parcours) && slate && !shown;

/** Indice de la première étape à partir de i (comprise) dont exists(étape) est vrai ; -1 s'il n'y en a plus. */
export function nextStep(steps, i, exists) {
  for (let j = Math.max(0, i); j < steps.length; j++) if (exists(steps[j])) return j;
  return -1;
}

/** 21.4 → « 21 °C » (espace fine insécable). */
export const tempText = (t) => `${Math.round(t)} °C`;

const visible = (el) => !!el && el.getClientRects().length > 0;

/**
 * Bulle d'explication dans root (le #ui) ; start(série) renvoie une promesse résolue à la fin.
 * opens : {phone, suggest, …} → () => fonction de remise en état ; 'dash' est géré ici.
 */
export function createTour(root, opens = {}) {
  const tip = document.createElement('div');
  tip.className = 'tour'; tip.hidden = true;
  const veil = document.createElement('div');
  veil.className = 'tour-veil'; veil.hidden = true;
  root.append(veil, tip);
  const all = {
    dash: () => {
      const bar = root.querySelector('.bar'), dash = root.querySelector('.dash');
      if (!bar || !dash || !dash.hidden) return () => {};
      bar.click();
      return () => { if (!dash.hidden) bar.click(); };
    },
    slate: () => { // + et − de l'ardoise, montrés le temps de l'étape (sans toucher au prix)
      const c = root.querySelector('.slate-ctl');
      if (!c || c.classList.contains('open')) return () => {};
      c.classList.add('open');
      return () => c.classList.remove('open');
    },
    ...opens,
  };
  let steps = null, i = -1, shown = 0, skipped = 0, done = null, undo = [], restoreOpen = {}, hl = null;
  const clean = (keepOpen) => {
    for (const f of undo) f();
    undo = [];
    hl?.classList.remove('tour-hl'); hl = null;
    for (const k of Object.keys(restoreOpen)) if (k !== keepOpen) { restoreOpen[k]?.(); delete restoreOpen[k]; }
  };
  /** Prépare l'étape s (ouvertures, démonstration) et renvoie son élément, ou null si la cible reste absente. */
  const prepare = (s) => {
    if (s.center) return root; // carte du but : pas de cible
    if (s.open && !(s.open in restoreOpen)) restoreOpen[s.open] = all[s.open]?.() ?? (() => {});
    const el = root.querySelector(s.target);
    if (el && s.demo && !visible(el)) {
      const h = el.hidden; el.hidden = false;
      undo.push(() => { el.hidden = h; });
    }
    if (el && s.low && !el.classList.contains('low')) { el.classList.add('low', 'demo'); undo.push(() => el.classList.remove('low', 'demo')); }
    return visible(el) ? el : null;
  };
  const end = () => {
    clean(); tip.hidden = true; veil.hidden = true; steps = null; i = -1;
    const d = done; done = null; d?.();
  };
  const place = (s, el) => {
    shown++;
    const count = `<small>${shown} / ${steps.length - skipped} · touche pour continuer</small>`;
    tip.classList.toggle('goal', !!s.center);
    tip.hidden = false; veil.hidden = false;
    if (s.center) { // au milieu de la scène, sans flèche
      tip.classList.remove('up');
      tip.innerHTML = `<h3>${s.title}</h3>${s.text.map((t) => `<p>${t}</p>`).join('')}${count}`;
      const base = root.getBoundingClientRect();
      tip.style.left = Math.max(8, (base.width - tip.offsetWidth) / 2) + 'px';
      tip.style.top = Math.max(8, (base.height - tip.offsetHeight) / 2) + 'px';
      return;
    }
    hl = el; el.classList.add('tour-hl');
    tip.innerHTML = `<p>${s.text}</p>${count}`;
    const r = el.getBoundingClientRect(), under = (s.below && root.querySelector(s.below)?.getBoundingClientRect()) || r, base = root.getBoundingClientRect();
    const cx = r.left + r.width / 2 - base.left, w = tip.offsetWidth, h = tip.offsetHeight;
    const left = Math.max(8, Math.min(base.width - w - 8, cx - w / 2));
    const up = under.bottom - base.top + 14 + h > base.height - 4; // pas la place dessous : la bulle passe au-dessus
    tip.classList.toggle('up', up);
    tip.style.left = left + 'px';
    tip.style.top = (up ? Math.max(4, r.top - base.top - 14 - h) : under.bottom - base.top + 14) + 'px';
    tip.style.setProperty('--arrow', Math.max(12, Math.min(w - 12, cx - left)) + 'px');
  };
  const show = () => {
    for (;;) {
      clean(steps[i]?.open); // l'étape précédente est remise en état avant l'examen de la suivante
      if (i >= steps.length) return end();
      const el = prepare(steps[i]);
      if (el) return place(steps[i], el);
      if (steps[i].open || steps[i].demo) skipped++; // sautée alors qu'elle était comptée
      i++;
    }
  };
  const next = (e) => { e.stopPropagation(); if (steps) { i++; show(); } };
  tip.addEventListener('click', next);
  veil.addEventListener('click', next);
  return {
    /** series : 'day' | 'slate' | 'evening' ; une série déjà en cours n'est pas relancée. */
    start(series = 'day') {
      if (i >= 0) return new Promise((r) => { const d = done; done = () => { d?.(); r(); }; });
      steps = SERIES[series]; i = 0; shown = 0;
      skipped = steps.filter((s) => !s.center && !s.open && !s.demo && !visible(root.querySelector(s.target))).length; // absentes d'avance : hors du total
      return new Promise((r) => { done = r; show(); });
    },
    get active() { return i >= 0; },
  };
}
