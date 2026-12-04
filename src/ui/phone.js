// Téléphone de Camille : messages, liste du soir, conseil de l'oncle Franz avec bouton, vibration.
import { icon } from './hud.js';
import { APP_ICON, MSG_APP } from './toasts.js';
import { quantityText } from '../sim/advisor.js';

/** Messages de l'oncle Franz : 3 lignes au plus. */
export const franzLines = (lines) => lines.slice(0, 3);

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const isFranz = (from) => /franz/i.test(from);

export function createPhone(root) {
  const wrap = document.createElement('div');
  wrap.className = 'phone-wrap';
  wrap.innerHTML = `<button type="button" class="phone-btn" aria-label="Téléphone">${icon('phone')}<span class="badge" hidden></span></button>`
    + '<div class="phone" hidden><div class="phone-screen"><header>' + APP_ICON + '<span class="app-name">' + MSG_APP + '</span><button type="button" class="close" aria-label="Fermer">×</button></header>'
    + '<div class="checklist" hidden></div><div class="msgs"></div></div></div>';
  root.appendChild(wrap);
  const btn = wrap.querySelector('.phone-btn'), phone = wrap.querySelector('.phone'), badge = wrap.querySelector('.badge');
  const msgs = wrap.querySelector('.msgs'), list = wrap.querySelector('.checklist');
  let unread = 0, folded = false, lastItems = [];
  // Liste du soir ; repliée en une ligne une fois le conseil arrivé (un toucher la déplie)
  const drawList = () => {
    list.hidden = lastItems.length === 0;
    const done = lastItems.filter((it) => it.done).length;
    list.classList.toggle('folded', folded);
    list.innerHTML = folded
      ? `<h4>Ce soir : ${done} / ${lastItems.length} fait${done > 1 ? 's' : ''} <span>▾</span></h4>`
      : '<h4>Ce soir</h4><ul>' + lastItems.map((it) => `<li class="${it.done ? 'done' : ''}"><i>${it.done ? '✓' : ''}</i>${esc(it.label)}</li>`).join('') + '</ul>';
  };
  list.addEventListener('click', () => { if (list.dataset.foldable) { folded = !folded; drawList(); } });

  const open = (on) => {
    phone.hidden = !on;
    if (on) { unread = 0; badge.hidden = true; btn.classList.remove('alert'); msgs.scrollTop = msgs.scrollHeight; }
  };
  btn.addEventListener('click', () => open(phone.hidden));
  wrap.querySelector('.close').addEventListener('click', () => open(false));

  const add = (from, lines) => {
    const m = document.createElement('div');
    m.className = 'msg' + (isFranz(from) ? ' franz' : '');
    const body = isFranz(from) ? franzLines(lines) : lines;
    m.innerHTML = `<b>${esc(from)}</b>${body.map((l) => `<p>${esc(l)}</p>`).join('')}`;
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
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'apply'; b.textContent = 'Reprendre ces quantités';
      b.addEventListener('click', () => { if (onApply(advice.order) === false) return; b.textContent = 'Quantités reprises ✓'; b.disabled = true; });
      const qty = document.createElement('small');
      qty.className = 'advice-qty'; qty.textContent = quantityText(advice.order); // quantités à côté du bouton
      const hint = document.createElement('small');
      hint.textContent = 'Tu peux les modifier ensuite dans la commande.';
      m.append(b, qty, hint);
      folded = true; list.dataset.foldable = '1'; drawList();
      if (opts.open !== false) open(true);
    },
    /** Rappel de 17 h 45 : le téléphone vibre et son voyant s'allume. */
    vibrate() {
      btn.classList.add('alert');
      for (const e of [btn, phone]) { e.classList.remove('buzz'); void e.offsetWidth; e.classList.add('buzz'); }
      navigator.vibrate?.([200, 100, 200]);
    },
  };
}
