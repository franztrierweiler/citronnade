// Téléphone de Camille : messages, liste du soir, conseil de l'oncle Franz avec bouton, vibration.
import { icon, euros } from './hud.js';
import { APP_ICON, MSG_APP } from './toasts.js';
import { quantityText, hasOrder } from '../sim/advisor.js';
import { expressCost, orderCost, EXPRESS_FEE } from '../sim/economy.js';
import { longDate } from '../sim/calendar.js';

/** Messages de l'oncle Franz : 3 lignes au plus. */
export const franzLines = (lines) => lines.slice(0, 3);

// Formulaire de livraison express : citrons au kg, sucre au kg, gobelets par 100, glace au kg.
export const EXPRESS_ROWS = [['lemonsKg', 'lemon', 'Citrons', 'kg'], ['sugarKg', 'sugar', 'Sucre', 'kg'], ['cups100', 'cup', 'Gobelets', '100'], ['iceKg', 'ice', 'Glace', 'kg']];
const EXPRESS_MAX = 20;
const hourText = (m) => `${9 + Math.floor(m / 60)} h ${String(Math.floor(m % 60)).padStart(2, '0')}`; // minute de jeu (0 = 9 h)
/** Totaux du formulaire express : {goods, fee, total, enough}. */
export function expressSums(order, prices, money) {
  const total = expressCost(order, prices);
  return { goods: orderCost(order, prices), fee: EXPRESS_FEE, total, enough: total <= money + 1e-9 };
}

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const isFranz = (from) => /franz/i.test(from);

export function createPhone(root) {
  const wrap = document.createElement('div');
  wrap.className = 'phone-wrap';
  wrap.innerHTML = `<button type="button" class="phone-btn" aria-label="Téléphone">${icon('phone')}<span class="badge" hidden></span></button>`
    + '<div class="phone" hidden><div class="phone-screen"><header>' + APP_ICON + '<span class="app-name">' + MSG_APP + '</span><button type="button" class="close" aria-label="Fermer">×</button></header>'
    + '<button type="button" class="express-btn" hidden>Livraison express</button>'
    + '<div class="checklist" hidden></div><div class="msgs"></div><div class="express" hidden></div></div></div>';
  root.appendChild(wrap);
  const btn = wrap.querySelector('.phone-btn'), phone = wrap.querySelector('.phone'), badge = wrap.querySelector('.badge');
  const msgs = wrap.querySelector('.msgs'), list = wrap.querySelector('.checklist');
  let unread = 0, folded = false, lastItems = [];
  // Liste du soir ; repliée en une ligne une fois le conseil arrivé (un toucher la déplie)
  const drawList = () => {
    list.hidden = lastItems.length === 0 || xpShown();
    const done = lastItems.filter((it) => it.done).length;
    list.classList.toggle('folded', folded);
    list.innerHTML = folded
      ? `<h4>Ce soir : ${done} / ${lastItems.length} fait${done > 1 ? 's' : ''} <span>▾</span></h4>`
      : '<h4>Ce soir</h4><ul>' + lastItems.map((it) => `<li class="${it.done ? 'done' : ''}"><i>${it.done ? '✓' : ''}</i>${esc(it.label)}</li>`).join('') + '</ul>';
  };
  list.addEventListener('click', () => { if (list.dataset.foldable) { folded = !folded; drawList(); } });

  // Livraison express : provider() -> null (pas de bouton) ou {open, why, prices, money} ; submit(order) -> {ok, why}
  const xpEl = wrap.querySelector('.express'), xpBtn = wrap.querySelector('.express-btn');
  let xpProvider = null, xpSubmit = null, xpOrder = null;
  const xpShown = () => !xpEl.hidden;
  const drawExpress = () => {
    const info = xpProvider?.();
    if (!info) { showExpress(false); return; }
    const s = expressSums(xpOrder, info.prices, info.money);
    xpEl.innerHTML = `<h4>Livraison express</h4><p class="xp-hint">M. Ranvel passera vers ${hourText(info.arrival)}.</p>`
      + '<table>' + EXPRESS_ROWS.map(([k, ic, label, unit]) => `<tr data-k="${k}"><td>${icon(ic)}</td><td>${label}<small>${euros(info.prices[k])} ${unit === 'kg' ? 'le kg' : 'les 100'}</small></td>`
        + `<td class="qty"><button type="button" class="step" data-d="-1" ${xpOrder[k] <= 0 ? 'disabled' : ''}>−</button>`
        + `<b>${unit === 'kg' ? `${xpOrder[k]} kg` : xpOrder[k] * 100}</b><button type="button" class="step" data-d="1" ${xpOrder[k] >= EXPRESS_MAX ? 'disabled' : ''}>+</button></td></tr>`).join('')
      + `</table><dl><dt>Marchandises</dt><dd>${euros(s.goods)}</dd><dt>Supplément express</dt><dd>${euros(s.fee)}</dd>`
      + `<dt class="total">Total</dt><dd class="total">${euros(s.total)}</dd><dt>Ton argent</dt><dd>${euros(info.money)}</dd></dl>`
      + `<p class="why" ${info.why || !s.enough ? '' : 'hidden'}>${esc(info.why ?? (s.enough ? '' : 'Pas assez d’argent : enlève quelque chose.'))}</p>`
      + `<div class="row"><button type="button" class="back">Retour</button><button type="button" class="send" ${info.open ? '' : 'disabled'}>Commander</button></div>`;
  };
  function showExpress(on, preset = {}) {
    if (on && !xpShown()) xpOrder = { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0, ...preset };
    xpEl.hidden = !on; msgs.hidden = on; list.hidden = on || lastItems.length === 0;
    if (on) drawExpress();
    else if (list.hidden === false) drawList();
    refreshExpressBtn();
  }
  function refreshExpressBtn() { xpBtn.hidden = xpShown() || !xpProvider?.(); }
  xpBtn.addEventListener('click', () => showExpress(true));
  xpEl.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.matches('.back')) return showExpress(false);
    if (t.matches('.step')) {
      const k = t.closest('tr').dataset.k;
      xpOrder = { ...xpOrder, [k]: Math.min(EXPRESS_MAX, Math.max(0, xpOrder[k] + Number(t.dataset.d))) };
      return drawExpress();
    }
    if (t.matches('.send')) {
      const r = xpSubmit?.({ ...xpOrder });
      if (r?.ok) { showExpress(false); return; }
      const why = xpEl.querySelector('.why');
      why.hidden = false; why.textContent = r?.why ?? 'Commande impossible.';
      xpEl.scrollTop = xpEl.scrollHeight;
    }
  });

  const open = (on) => {
    phone.hidden = !on;
    if (on) { unread = 0; badge.hidden = true; btn.classList.remove('alert'); msgs.scrollTop = msgs.scrollHeight; refreshExpressBtn(); }
    else if (xpShown()) showExpress(false);
  };
  btn.addEventListener('click', () => open(phone.hidden));
  wrap.querySelector('.close').addEventListener('click', () => open(false));

  // date et heure de chaque message : stamp() -> {day, minute} (setStamp) ; séparateur au changement de jour
  let stamp = null, lastDay = null;
  const add = (from, lines) => {
    const now = stamp?.();
    if (now && now.day !== lastDay) {
      lastDay = now.day;
      const sep = document.createElement('div'); sep.className = 'msg-day';
      const d = longDate(now.day); sep.textContent = `Jour ${now.day} · ${d[0].toUpperCase()}${d.slice(1)}`;
      msgs.appendChild(sep);
    }
    const m = document.createElement('div');
    m.className = 'msg' + (isFranz(from) ? ' franz' : '');
    const body = isFranz(from) ? franzLines(lines) : lines;
    const when = now ? `<time>${hourText(Math.max(0, now.minute))}</time>` : '';
    m.innerHTML = `<b>${esc(from)}${when}</b>${body.map((l) => `<p>${esc(l)}</p>`).join('')}`;
    msgs.appendChild(m);
    if (phone.hidden) { unread++; badge.textContent = String(unread); badge.hidden = false; }
    msgs.scrollTop = msgs.scrollHeight;
    return m;
  };

  let onArrive = null;
  return {
    el: wrap,
    /** Arrivée d'un message (bip, bandeau, Camille regarde son téléphone) : cb(from, lines, phoneOpen). */
    onMessage(cb) { onArrive = cb; },
    /** Date et heure affichées sur chaque message : fn() -> {day, minute} (minute de jeu, 0 = 9 h) ou null. */
    setStamp(fn) { stamp = fn; },
    get isOpen() { return !phone.hidden; },
    open() { open(true); },
    close() { open(false); },
    message(from, lines) { add(from, lines); onArrive?.(from, lines, !phone.hidden); },
    /** Message posté sans bip ni bandeau (l'appelant montre lui-même le bandeau : message de 17 h). */
    post(from, lines) { add(from, lines); },
    /** Liste du soir (16 h 30) : items = eveningChecklist(...) ; ouvre le téléphone (mise à jour sans rouvrir une fois repliée).
     *  fresh : nouvelle soirée, liste dépliée et téléphone ouvert. */
    checklist(items, fresh = false) {
      if (fresh) { folded = false; delete list.dataset.foldable; }
      lastItems = items;
      drawList();
      if (!folded) open(true);
    },
    /** Conseil du soir : advice = adviseOrder(state) ; le bouton reporte advice.order (onApply renvoie false si refusé).
     *  Les boutons des conseils précédents sont désactivés. Bip et bandeau à la charge de l'appelant (adviceIntro) ;
     *  opts.open = false : le téléphone reste fermé. */
    advice(advice, onApply, opts = {}) {
      for (const old of msgs.querySelectorAll('button.apply')) old.disabled = true;
      const m = add('Oncle Franz', advice.text);
      if (hasOrder(advice.order)) { // « Rien à commander » : pas de bouton
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'apply'; b.textContent = 'Reprendre ces quantités';
        const qty = document.createElement('small');
        qty.className = 'advice-qty'; qty.textContent = quantityText(advice.order); // quantités à côté du bouton
        const hint = document.createElement('small');
        hint.textContent = 'Tu peux les modifier ensuite dans la commande.';
        // onApply -> 'placed' (commande passée), 'filled' (quantités mises dans le bon de commande, à valider) ou false (refusé)
        b.addEventListener('click', () => {
          const r = onApply(advice.order); if (r === false) return;
          b.disabled = true;
          if (r === 'placed') { b.textContent = 'Commande passée ✓'; hint.textContent = 'M. Ranvel livre demain matin.'; }
          else { b.textContent = 'Quantités mises dans ta commande ✓'; hint.textContent = 'N’oublie pas de valider ta commande avant 18 h !'; m.classList.add('to-validate'); }
        });
        m.append(b, qty, hint);
      }
      folded = true; list.dataset.foldable = '1'; drawList();
      if (opts.open !== false) open(true);
    },
    /** Livraison express : provider() -> null (bouton caché) ou {open, why, prices, money} ; submit(order) -> {ok, why}. */
    express(provider, submit) { xpProvider = provider; xpSubmit = submit; refreshExpressBtn(); },
    /** Téléphone ouvert sur le formulaire express, quantités préremplies (suggestion « Plus que 10 gobelets ! »). */
    openExpress(preset) { open(true); showExpress(true, preset); },
    /** Formulaire express affiché (horloge arrêtée) ; refresh() le redessine (heure, argent). */
    get expressOpen() { return !phone.hidden && xpShown(); },
    refreshExpress() { if (xpShown()) drawExpress(); else refreshExpressBtn(); },
    /** Rappel de 17 h 45 : le téléphone vibre et son voyant s'allume. */
    vibrate() {
      btn.classList.add('alert');
      for (const e of [btn, phone]) { e.classList.remove('buzz'); void e.offsetWidth; e.classList.add('buzz'); }
      navigator.vibrate?.([200, 100, 200]);
    },
  };
}
