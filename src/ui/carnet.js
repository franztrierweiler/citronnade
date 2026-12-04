// Carnet de bord : bulletins lus la veille à côté du temps observé, aide-mémoire du grand-père (CDC § 8)
// et défis de fin d'été.
import { truthOf } from '../sim/weather.js';
import { longDate } from '../sim/calendar.js';
import { challengeStatus, tierGauge } from '../sim/challenges.js';
import { icon, windIcon, seaIcon } from './hud.js';

const SLOT_NAMES = ['matin', 'midi', 'soir'];

const bulletinIcons = (b) => icon(b.pressure) + icon(b.clouds) + windIcon(b.wind) + seaIcon(b.sea);

function bulletinsHtml(state) {
  const rows = state.history.slice().reverse().map((r) => {
    const w = state.weather[r.day - 1];
    if (!w) return '';
    const slots = w.slots.map((s, i) => `<span class="slot" title="${SLOT_NAMES[i]}">${icon(s.rain ? 'rain' : 'sun')}<b>${Math.round(s.temp)}°</b></span>`).join('');
    return `<li><span class="when">${longDate(r.day)}</span><span class="said" title="Bulletin lu la veille">${bulletinIcons(w.bulletin)}</span>`
      + `<span class="seen" title="Temps observé">${slots}${windIcon(truthOf(w).wind)}${seaIcon(truthOf(w).sea)}</span></li>`;
  }).join('');
  return `<div class="cols"><span></span><span>Bulletin de la veille</span><span>Temps observé</span></div>`
    + (rows ? `<ul class="bulletins">${rows}</ul>` : '<p class="empty">Rien pour le moment : le carnet se remplit chaque soir.</p>');
}

/** Aide-mémoire illustré donné par le grand-père : indices du bulletin -> temps du lendemain (table de weather.js). */
export const MEMO_RULES = [
  { pressure: 'hausse', clouds: 'cumulus', wind: 1, sea: 'calme', text: 'Beau et chaud : sors la glace !' },
  { pressure: 'stable', clouds: 'cumulus', wind: 2, sea: 'peu agitée', text: 'Doux et agréable.' },
  { pressure: 'baisse', clouds: 'cirrus', wind: 3, sea: 'peu agitée', text: 'Plus frais : le temps se gâte.' },
  { pressure: 'baisse', clouds: 'stratus', wind: 4, sea: 'agitée', text: 'Pluie : peu de clients.' },
  { pressure: 'baisse', clouds: 'cumulonimbus', wind: 4, sea: 'agitée', text: 'Orage et averses.' },
];

function memoHtml() {
  const rows = MEMO_RULES.map((r) => `<li><span class="said">${icon(r.pressure)}<i>+</i>${icon(r.clouds)}<i>+</i>${windIcon(r.wind)}<i>+</i>${seaIcon(r.sea)}</span>`
    + `<i class="eq">=</i><span class="means">${r.text}</span></li>`).join('');
  return '<p class="memo-intro">L’aide-mémoire de Papi : pression, nuages, vent et mer.</p>'
    + `<ul class="memo">${rows}</ul><p class="memo-foot">« Ça marche presque toujours… mais pas tout à fait ! »</p>`;
}

function defisHtml(state) {
  const g = tierGauge(state);
  const pct = (x) => `${Math.round(100 * x)}%`;
  const list = challengeStatus(state).map((c) => `<li class="${c.done ? 'done' : ''}"><span class="check">${c.done ? '✔' : ''}</span>`
    + `<span class="lbl">${c.label}</span><span class="gauge" role="progressbar" aria-valuenow="${Math.round(100 * c.progress)}"><i style="width:${pct(c.progress)}"></i></span></li>`).join('');
  return `<ul class="defis">${list}</ul><div class="tier"><b>${g.title}</b>`
    + `<span class="gauge"><i style="width:${pct(g.ratio)}"></i></span>`
    + `<small>${g.next ? `Prochain palier : ${g.next}` : 'Palier le plus haut !'}</small></div>`;
}

/** Carnet à trois onglets (« bulletins », « memo », « defis ») ; résout à la fermeture. */
export function showCarnet(root, state, tab = 'bulletins') {
  const o = document.createElement('div');
  o.className = 'ov carnet';
  o.innerHTML = '<div class="box"><h2>Carnet de bord</h2>'
    + '<div class="tabs"><button type="button" class="tab" data-tab="bulletins">Bulletins</button><button type="button" class="tab" data-tab="memo">Aide-mémoire</button><button type="button" class="tab" data-tab="defis">Défis</button></div>'
    + '<div class="page"></div><button type="button" class="btn close">Fermer</button></div>';
  root.appendChild(o);
  const page = o.querySelector('.page');
  const show = (t) => {
    page.innerHTML = t === 'defis' ? defisHtml(state) : t === 'memo' ? memoHtml() : bulletinsHtml(state);
    o.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  };
  show(['defis', 'memo'].includes(tab) ? tab : 'bulletins');
  o.querySelector('.close').focus();
  return new Promise((resolve) => {
    o.addEventListener('click', (e) => {
      const t = e.target.closest('.tab');
      if (t) { show(t.dataset.tab); return; }
      if (e.target.closest('.close') || !e.target.closest('.box')) { o.remove(); resolve(); }
    });
  });
}
