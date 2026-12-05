// Affichage des « Échos du business normand » (contenu : journal.js). À la remise du journal par le marchand
// (src/render/newspaper.js), la une s'affiche en grand pendant 10 s lues (src/lecture.js), horloge du jeu arrêtée ; un toucher
// la ferme plus tôt. Elle se range alors dans le bouton « journal » en haut à droite, qui rouvre le journal du jour (horloge
// arrêtée pendant la lecture). Rien avant le jour 6, ni pendant le parcours rapide ; la une attend la fermeture des panneaux,
// des explications du jour 1 ; un vol du drone en cours est écourté. Navigateur seulement (branché par le hook ui du registre).
import { readTime } from '../lecture.js';
import { journalOf, FIRST_DAY } from './journal.js';
import { giveMinute } from '../render/newspaper.js';

export const UNE_MS = 10000; // la une reste 10 s (demande de l’oncle), sans facteur de lecture
const FALLBACK = 45; // pas de visite ce matin (partie d'un jour gris) : journal déposé vers 9 h 45

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
const euro = (x) => `${x.toFixed(2).replace('.', ',')} €`;
const ICON = {
  sun:'<circle cx="12" cy="12" r="5" fill="#e0a21b"/><g stroke="#e0a21b" stroke-width="1.6">'
    + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="12" y1="2.5" x2="12" y2="5" transform="rotate(${a} 12 12)"/>`).join('') + '</g>',
  'sun-cloud':'<circle cx="9" cy="9" r="4.2" fill="#e0a21b"/><path d="M7 19h11a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1.5A3 3 0 0 0 7 19z" fill="#9aa4ad"/>',
  cloud:'<path d="M5 18h13a4 4 0 0 0 0-8 6 6 0 0 0-11.3 1.8A3.2 3.2 0 0 0 5 18z" fill="#8a949d"/>',
  shower:'<path d="M5 15h13a4 4 0 0 0 0-8 6 6 0 0 0-11.3 1.8A3.2 3.2 0 0 0 5 15z" fill="#8a949d"/><circle cx="16" cy="6" r="3" fill="#e0a21b" opacity=".8"/><path d="M9 17l-1.2 3M14 17l-1.2 3" stroke="#3b6ea5" stroke-width="1.5"/>',
  rain:'<path d="M5 14h13a4 4 0 0 0 0-8 6 6 0 0 0-11.3 1.8A3.2 3.2 0 0 0 5 14z" fill="#6f7a84"/><path d="M7 16l-1.3 3.5M11 16l-1.3 3.5M15 16l-1.3 3.5M19 16l-1.3 3.5" stroke="#3b6ea5" stroke-width="1.5"/>',
};
const icon = (k) => `<svg class="wx" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ICON.cloud}</svg>`;
const FOLDED = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h14v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#f6ead8" stroke="#2a2a2a" stroke-width="1.2"/>'
  + '<path d="M17 8h3v10a2 2 0 0 1-2 2h-3" fill="#e6d6bf" stroke="#2a2a2a" stroke-width="1.2"/><path d="M5.5 8h9M5.5 10.5h4M5.5 13h4M5.5 15.5h4M5.5 18h9" stroke="#2a2a2a" stroke-width="1"/>'
  + '<rect x="10.5" y="10" width="4" height="5" fill="#c9503c"/></svg>';

/** Courbe du kilo de citrons (jours passés, et prix de la commande du soir en pointillé). */
function spark(series) {
  const W = 132, H = 44, ps = series.map((s) => s.price), lo = Math.min(...ps) - 0.1, hi = Math.max(...ps) + 0.1;
  const x = (i) => 4 + i * (W - 8) / Math.max(1, ps.length - 1), y = (v) => H - 6 - (v - lo) / (hi - lo) * (H - 14);
  const past = series.filter((s) => !s.tonight), pts = past.map((s, i) => `${x(i).toFixed(1)},${y(s.price).toFixed(1)}`).join(' ');
  const t = series.findIndex((s) => s.tonight), n = past.length - 1;
  const dash = t > 0 ? `<line x1="${x(n)}" y1="${y(ps[n])}" x2="${x(t)}" y2="${y(ps[t])}" stroke="#c9503c" stroke-width="1.6" stroke-dasharray="3 2"/>`
    + `<circle cx="${x(t)}" cy="${y(ps[t])}" r="2.6" fill="#c9503c"/>` : '';
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><line x1="0" y1="${H - 3}" x2="${W}" y2="${H - 3}" stroke="#bfae97" stroke-width=".6"/>`
    + `<polyline points="${pts}" fill="none" stroke="#2a2a2a" stroke-width="1.5"/>${dash}</svg>`;
}

/** HTML de la page du journal j (journalOf). */
export function journalHtml(j) {
  const L = j.lemons, arrow = {hausse:'▲', baisse:'▼', stable:'='}[L.trend], cls = {hausse:'up', baisse:'down', stable:'flat'}[L.trend];
  const price = L.tonight ?? L.today;
  const others = L.others ? `<table class="quotes"><tr><td>Sucre (kg)</td><td>${euro(L.others.sugar)}</td></tr><tr><td>Glace (kg)</td><td>${euro(L.others.ice)}</td></tr>`
    + `<tr><td>Gobelets (100)</td><td>${euro(L.others.cups)}</td></tr></table>` : '';
  const people = (j.tourists[0].match(/\d[\d\s ]*\d/) || [''])[0];
  return `<header class="jm"><div class="jm-top"><span>N° ${j.number}</span><span>${esc(j.date)}</span><span>Offert par votre marchand de journaux</span></div>`
    + `<h1>${esc(j.title.toUpperCase())}</h1><div class="jm-sub">Le quotidien de l'économie de la côte · Villers-sur-Mer · Deauville · Houlgate</div></header>`
    + '<div class="cols">'
    + `<section class="c1"><h3>Cours des citrons</h3><div class="quote"><b>${euro(price)}</b><span class="${cls}">${arrow}</span></div>`
    + `<p class="cap">le kilo ${L.tonight !== null ? 'pour la commande de ce soir' : 'aujourd\'hui'}</p>${spark(L.series)}<p class="cap">7 derniers jours${L.tonight !== null ? ' · ce soir en rouge' : ''}</p>`
    + `${others}<p class="adv">${esc(L.advice)}</p><h3>Récoltes</h3>${j.harvest.map((s) => `<p>${esc(s)}</p>`).join('')}</section>`
    + `<section class="c2"><div class="kicker">À la une</div><h2>${esc(j.une.title)}</h2><p class="lead">${esc(j.une.lead)}</p>`
    + '<div class="sub"><div><h3>Météo et plage</h3><div class="fc">'
    + j.weather.map((w) => `<div class="fd"><span class="fn">${esc(w.name)}</span>${icon(w.icon)}<b>${w.max}°</b></div>`).join('') + '</div>'
    + j.weather.map((w) => `<p><b>${esc(w.name)} :</b> ${esc(w.text[0].toLowerCase() + w.text.slice(1))}</p>`).join('') + '</div>'
    + `<div><h3>Arrivées de touristes</h3>${people ? `<div class="big">${esc(people)}<small>vacanciers à Villers</small></div>` : ''}`
    + j.tourists.map((s) => `<p>${esc(s)}</p>`).join('') + '</div></div></section>'
    + `<section class="c3"><h3>Actualité locale</h3>${j.local.map((s) => `<p>${esc(s)}</p>`).join('')}`
    + `<h3>Économie nationale</h3>${j.national.map((s) => `<p>${esc(s)}</p>`).join('')}`
    + `<div class="stand"><h3>Le jeune entrepreneur de la digue</h3>${j.stand.map((s) => `<p>${esc(s)}</p>`).join('')}</div></section>`
    + '</div>';
}

/** Branche le journal sur la partie (hook ui du registre ; hooks : registry.js et main.js). */
export function mountJournal(hooks) {
  if (typeof document === 'undefined') return;
  const {root} = hooks;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'journal-btn'; btn.hidden = true; btn.setAttribute('aria-label', 'Journal du jour');
  btn.innerHTML = FOLDED;
  root.appendChild(btn);
  let shown = null, ov = null, timer = 0;

  const deliveredAt = () => {
    const it = hooks.anims.items?.find((x) => x.module === 'newspaper' && x.kind === 'news');
    return it ? giveMinute(it) : FALLBACK;
  };
  function close() {
    if (!ov) return;
    clearTimeout(timer);
    const el = ov; ov = null;
    const b = btn.getBoundingClientRect(), p = el.querySelector('.paper').getBoundingClientRect();
    el.classList.add('closing');
    if (b.width && p.width) el.querySelector('.paper').style.transform
      = `translate(${b.left + b.width / 2 - (p.left + p.width / 2)}px, ${b.top + b.height / 2 - (p.top + p.height / 2)}px) scale(0.05)`;
    setTimeout(() => el.remove(), 380);
    hooks.hold(false);
  }
  function open(day, auto) {
    const j = journalOf(hooks.game(), day);
    if (!j || ov) return;
    hooks.hold(true);
    ov = document.createElement('div');
    ov.className = `ov journal${auto ? ' auto' : ''}`;
    ov.innerHTML = `<article class="paper">${journalHtml(j)}<button type="button" class="j-close" aria-label="Fermer">×</button>`
      + `${auto ? '<div class="j-timer"></div>' : ''}</article>`;
    root.appendChild(ov);
    ov.addEventListener('click', close);
    if (auto) { ov.querySelector('.j-timer').style.animationDuration = `${UNE_MS}ms`; timer = setTimeout(close, UNE_MS); }
  }
  btn.addEventListener('click', () => {
    const g = hooks.game();
    if (!g || ov || hooks.busy()) return;
    const day = hooks.minute() >= deliveredAt() ? g.day : g.day - 1;
    open(day, false);
  });

  setInterval(() => {
    const g = hooks.game(), td = hooks.today();
    if (!g || !td || hooks.parcours() || g.day < FIRST_DAY) { btn.hidden = true; return; }
    const delivered = hooks.minute() >= deliveredAt();
    const day = delivered ? g.day : g.day - 1;
    btn.hidden = day < FIRST_DAY || !!root.querySelector('.bar.open') || (!ov && !!root.querySelector('.ov:not(.journal)'));
    if (delivered && shown !== g.day && !ov && !hooks.busy() && !hooks.gallery?.()) { // scène de la galerie : pas de une d'office
      if (hooks.flying()) { hooks.scene.land(); return; } // vol du drone en cours : retour à la vue de jeu, puis la une
      shown = g.day; open(g.day, true);
    }
  }, 150);
}
