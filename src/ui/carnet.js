// Carnet de bord : bulletins lus la veille à côté du temps observé, et défis de fin d'été.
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

function defisHtml(state) {
  const g = tierGauge(state);
  const pct = (x) => `${Math.round(100 * x)}%`;
  const list = challengeStatus(state).map((c) => `<li class="${c.done ? 'done' : ''}"><span class="check">${c.done ? '✔' : ''}</span>`
    + `<span class="lbl">${c.label}</span><span class="gauge" role="progressbar" aria-valuenow="${Math.round(100 * c.progress)}"><i style="width:${pct(c.progress)}"></i></span></li>`).join('');
  return `<ul class="defis">${list}</ul><div class="tier"><b>${g.title}</b>`
    + `<span class="gauge"><i style="width:${pct(g.ratio)}"></i></span>`
    + `<small>${g.next ? `Prochain palier : ${g.next}` : 'Palier le plus haut !'}</small></div>`;
}

/** Carnet à deux onglets (« bulletins », « defis ») ; résout à la fermeture. */
export function showCarnet(root, state, tab = 'bulletins') {
  const o = document.createElement('div');
  o.className = 'ov carnet';
  o.innerHTML = '<div class="box"><h2>Carnet de bord</h2>'
    + '<div class="tabs"><button type="button" class="tab" data-tab="bulletins">Bulletins</button><button type="button" class="tab" data-tab="defis">Défis</button></div>'
    + '<div class="page"></div><button type="button" class="btn close">Fermer</button></div>';
  root.appendChild(o);
  const page = o.querySelector('.page');
  const show = (t) => {
    page.innerHTML = t === 'defis' ? defisHtml(state) : bulletinsHtml(state);
    o.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  };
  show(tab === 'defis' ? 'defis' : 'bulletins');
  o.querySelector('.close').focus();
  return new Promise((resolve) => {
    o.addEventListener('click', (e) => {
      const t = e.target.closest('.tab');
      if (t) { show(t.dataset.tab); return; }
      if (e.target.closest('.close') || !e.target.closest('.box')) { o.remove(); resolve(); }
    });
  });
}
