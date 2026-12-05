// Panneaux : titre et crédits, soirée (bulletin, commande, achats, publicité), bilan, bascule de date, faillite, magazine.
import { readTime } from '../lecture.js';
import { placeOrder, buy, buyAd, startDay, itemCost } from '../sim/game.js';
import { supplierPrices, orderCost } from '../sim/economy.js';
import { STANDS, PRESSES, ITEMS, ADS, canBuy } from '../sim/catalog.js';
import { DRONE } from '../sim/drone.js';
import { adviseOrder, helpLevel, categoryOf, quantityText, hasOrder } from '../sim/advisor.js';
import { canPlanSpecial, planSpecial, isSpecial } from '../sim/special.js';
import { VERSION } from '../version.js';
import { bulletinText } from '../sim/weather.js';
import { dateOfDay, longDate } from '../sim/calendar.js';
import { glassesPerKg } from '../sim/stock.js';
import { euros, kgText, lemonText, lowStock, icon, windIcon, seaIcon } from './hud.js';
import { franzLines } from './phone.js';

const round2 = (x) => Math.round(x * 100) / 100;
export const ORDER_KEYS = ['lemonsKg', 'sugarKg', 'iceKg', 'cups100'];
const QTY_MAX = 99;

// ---------- aides pures ----------

/** Prix du primeur pour demain, comme placeOrder (chaleur annoncée par le bulletin). */
export function tomorrowPrices(state) {
  return supplierPrices(state.seed, state.day + 1, state.weather[state.day]?.bulletin?.pressure === 'hausse');
}

/** Quantité ±1, entière, de 0 à 99 ; nouvel objet. */
export function stepQty(order, key, delta) {
  const v = Math.min(QTY_MAX, Math.max(0, (order[key] | 0) + Math.sign(delta)));
  return { ...order, [key]: v };
}

/** Coût de la soirée ; la commande déjà payée ce soir est rendue avant la nouvelle. */
export function eveningCost(state, sel) {
  const prices = tomorrowPrices(state);
  const available = round2(state.money + orderCost(state.order, prices));
  const order = orderCost(sel.order, prices);
  const items = round2(sel.purchases.reduce((s, id) => s + itemCost(id), 0));
  const ads = round2(sel.ads.reduce((s, t) => s + ADS[t].cost, 0));
  const total = round2(order + items + ads);
  return { order, items, ads, total, available, remaining: round2(available - total) };
}

/**
 * Applique la soirée sur une copie : commande, achats, publicité, puis Jour spécial de demain (sel.special, s'il est donné) ;
 * l'état d'origine si un appel échoue (le Jour spécial n'est jamais choisi à moitié).
 */
export function applyEvening(state, sel) {
  let s = state;
  const steps = [() => placeOrder(s, sel.order), ...sel.purchases.map((id) => () => buy(s, id)), ...sel.ads.map((t) => () => buyAd(s, t))];
  for (const step of steps) {
    const r = step();
    if (!r.ok) return { ok: false, state, reason: r.reason };
    s = r.state;
  }
  if (sel.special !== undefined) s = planSpecial(s, sel.special);
  return { ok: true, state: s };
}

/** Case « Jour spécial demain (−30 %) » : cochée si déjà choisi ; avertissement si la semaine de demain en a déjà un. */
export function specialChoice(state) {
  return { checked: isSpecial(state, state.day + 1),
    warning: canPlanSpecial(state).bonus ? '' : 'Déjà un Jour spécial cette semaine : pas de passants en plus.' };
}

/** Ligne du bilan d'un Jour spécial : comparison = specialComparison(history, day) ; vide un jour ordinaire. */
export function specialLine(report, comparison) {
  if (!report.special) return '';
  if (!comparison) return 'Jour spécial : pas encore de jour comparable.';
  const d = comparison.delta, sign = d >= 0 ? '+' : '';
  return `Jour spécial : ${euros(comparison.special)} de bénéfice, contre ${euros(comparison.reference)} `
    + `le ${longDate(comparison.referenceDay).toLowerCase()} (${sign}${euros(d)}).`;
}

const PRESS_ORDER = ['main', 'manivelle', 'colonne', 'electrique'];
const NAMES = { manivelle: 'Presse à manivelle', colonne: 'Presse à colonne', electrique: 'Presse électrique',
  luxe: 'Verres de luxe (50)', caisse: 'Caisse enregistreuse', tpe: 'Terminal de paiement', phone: 'Paiement par téléphone',
  drone: 'Drone de livraison' };
const nameOf = (id) => (id.startsWith('stand') ? STANDS[Number(id.slice(5))].name : NAMES[id]);

// Équipement de demain, achats de la soirée compris
const tomorrowEq = (state, purchases) => startDay({ ...state, pending: [...state.pending, ...purchases] }).equipment;

// Garde les achats encore possibles dans l'ordre (l'argent est vérifié à part).
function prune(state, purchases) {
  const kept = [];
  for (const id of purchases) {
    const s = { ...state, money: Infinity, pending: [...state.pending, ...kept] };
    if (canBuy({ ...s, equipment: startDay(s).equipment }, id).ok) kept.push(id);
  }
  return kept;
}

/** Conseil de Franz sous le drone (CDC § 14), selon l'équipement de demain : vide s'il n'y a rien à redire. */
export function droneNote(eq) {
  const notes = [];
  if (eq.stand < DRONE.batteryStand) notes.push(`Franz : attends la table de luxe (batterie), sinon ${DRONE.limit} livraisons par jour.`);
  if (!eq.phone) notes.push('Il ne vole pas sans le paiement par téléphone.');
  return notes.join(' ');
}

/** Lignes du catalogue : {id, name, cost, status:'ok'|'pris'|'deja', note?}. */
export function catalog(state, purchases) {
  const base = startDay(state).equipment, all = tomorrowEq(state, purchases);
  const row = (id, status) => ({ id, name: nameOf(id), cost: itemCost(id), status: purchases.includes(id) ? 'pris' : status });
  const rows = purchases.filter((id) => id.startsWith('stand')).sort().map((id) => row(id, 'pris'));
  if (all.stand < 5) rows.push(row(`stand${all.stand + 1}`, 'ok'));
  const bestPress = PRESS_ORDER.indexOf(all.press);
  for (const p of PRESS_ORDER.slice(PRESS_ORDER.indexOf(base.press) + 1)) {
    if (PRESSES[p].needsStand !== undefined && all.stand < PRESSES[p].needsStand) continue;
    rows.push(row(p, PRESS_ORDER.indexOf(p) < bestPress ? 'deja' : 'ok'));
  }
  rows.push(row('luxe', 'ok'));
  for (const id of ['caisse', 'tpe', 'phone']) if (!base[id]) rows.push(row(id, 'ok'));
  if (!base.drone) rows.push({ ...row('drone', 'ok'), note: droneNote(all) });
  return rows;
}

/** Verres pressés d'avance au plus : stand de demain. */
export const prepareMax = (state) => STANDS[startDay(state).equipment.stand].readyMax;

/** Texte de la couverture du magazine ; withRecord = false (parcours rapide) : pas de ligne de record. */
export function coverText(score, record, withRecord = true) {
  const best = record && record.profit >= score.profit;
  const lines = [`Recette de l’été (chiffre d’affaires) : ${euros(score.revenue)}`, `Bénéfice : ${euros(score.profit)}`, `Rentabilité : ${Math.round(score.profitability * 100)} %`];
  if (withRecord) lines.push(best ? `Record : ${euros(record.profit, 0)}` : 'Nouveau record !');
  return { title: score.title, lines };
}

const PAPI = {
  chaud: 'Papi : pression en hausse, il fera chaud.',
  doux: 'Papi : temps stable, ce sera doux.',
  frais: 'Papi : la pression baisse, il fera frais.',
  pluie: 'Papi : vent fort, ciel gris : la pluie.',
};

/** Aide des cinq premiers jours (§ 18) : 3 lignes au plus ; level imposé ou tiré du jour. */
export function helpLines(state, level = helpLevel(state.day)) {
  const b = state.weather[state.day]?.bulletin;
  if (level === 'explications') {
    const first = state.day === 1 && b ? [PAPI[categoryOf(b)]] : ['La glace fond : juste pour demain.'];
    const nothing = !hasOrder(adviseOrder(state).order);
    return [...first, nothing ? 'Ce soir, pas besoin de commander.' : 'Franz a rempli la commande pour toi.', '1 kg de citrons fait 40 verres.'];
  }
  if (level === 'conseils') return ['Lis le bulletin : la pression compte.', 'Compare avec le conseil de Franz.', 'Les citrons se gardent 3 jours.'];
  if (level === 'alertes') {
    const low = lowStock(state.stock, state.equipment.press, 0);
    const out = [];
    if (low.lemons) out.push('Attention : presque plus de citrons.');
    if (low.sugar) out.push('Attention : presque plus de sucre.');
    if (low.cups) out.push('Attention : presque plus de gobelets.');
    return out.length ? out : ['Demain, tu te débrouilles seul !'];
  }
  return [];
}

// ---------- DOM ----------

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function overlay(root, cls, html) {
  const o = document.createElement('div');
  o.className = 'ov ' + cls;
  o.innerHTML = html;
  root.appendChild(o);
  return o;
}

/** Bandeau bref en bas d'écran ; ms = 0 : reste affiché (sinon ms allongé du facteur de lecture, src/lecture.js). */
export function notice(root, text, ms = 4000, cls = '') {
  const n = document.createElement('div');
  n.className = 'notice ' + cls;
  n.textContent = text;
  root.appendChild(n);
  if (ms > 0) setTimeout(() => n.remove(), readTime(ms));
  return n;
}
/** Question oui/non dans le jeu ; résout true sur « Oui ». */
export function confirmBox(root, text, yes = 'Oui', no = 'Non') {
  const o = overlay(root, 'confirm', `<div class="box"><p>${esc(text)}</p><div class="row">`
    + `<button type="button" class="btn alt no">${esc(no)}</button><button type="button" class="btn yes">${esc(yes)}</button></div></div>`);
  o.querySelector('.no').focus();
  return new Promise((resolve) => {
    o.addEventListener('click', (e) => {
      const b = e.target.closest('.yes, .no');
      if (!b) return;
      o.remove(); resolve(b.matches('.yes'));
    });
  });
}

/** Menu de pause ; résout 'restart' si le joueur confirme « Recommencer l'été », 'resume' sinon (toucher hors du menu compris). */
export function showPause(root) {
  const o = overlay(root, 'pause', '<div class="box"><h2>Pause</h2><button type="button" class="btn resume">Reprendre</button>'
    + '<button type="button" class="link restart">Recommencer l’été</button></div>');
  o.querySelector('.resume').focus();
  return new Promise((resolve) => {
    o.addEventListener('click', async (e) => {
      if (e.target.closest('.restart')) {
        o.hidden = true;
        if (await confirmBox(root, 'Effacer la partie et recommencer l’été le 1er juillet ?')) { o.remove(); resolve('restart'); return; }
        o.hidden = false; o.querySelector('.resume').focus(); return;
      }
      if (e.target.closest('.resume') || !e.target.closest('.box')) { o.remove(); resolve('resume'); }
    });
  });
}

export const saveWarning = (root) => notice(root, 'La partie ne pourra pas être sauvegardée sur cet appareil', 0, 'warn');

/**
 * Écran titre ; un toucher (hors crédits et boutons de partie) le ferme.
 * ctx = {onExport(), onImport(file), onNew()} : boutons « Exporter ma partie », « Importer une partie », « Recommencer l’été ».
 */
export function showTitle(root, record, ctx = {}) {
  const rec = record ? `<p class="record">Record : ${euros(record.profit, 0)} · ${esc(record.title ?? '')}</p>` : '';
  const o = overlay(root, 'title', `<h1>${icon('lemon')}Citronnade</h1><p class="sub">Un été sur la digue de Villers-sur-Mer</p>`
    + `<p class="go">Touche pour commencer</p>${rec}`
    + '<footer><span>D’après Citronnade, Hebdogiciel 1985 (Exelvision EXL100)</span><button type="button" class="link credits-btn">Crédits</button><span class="version">' + VERSION + '</span>'
    + '<span class="save-tools"><button type="button" class="link export-btn">Exporter ma partie</button>'
    + '<button type="button" class="link import-btn">Importer une partie</button><input type="file" accept=".json,application/json" hidden>'
    + '<button type="button" class="btn alt new-btn">Recommencer l’été</button></span></footer>'
    + '<div class="credits" hidden><h2>Crédits</h2><p>Camille, 8 ans, vient de Nantes passer l’été chez ses grands-parents à Villers-sur-Mer.</p>'
    + '<p>L’oncle Franz, depuis Paris, le conseille par message.</p><p>D’après le programme « Citronnade » paru dans Hebdogiciel en 1985, catégorie Exelvision EXL100.</p>'
    + '<p>Plan des rues de Villers-sur-Mer : © contributeurs OpenStreetMap (licence ODbL).</p>'
    + '<button type="button" class="btn close">Fermer</button></div>');
  const credits = o.querySelector('.credits'), file = o.querySelector('input[type=file]');
  file.addEventListener('change', () => { if (file.files[0]) ctx.onImport?.(file.files[0]); file.value = ''; });
  return new Promise((resolve) => {
    o.addEventListener('click', (e) => {
      if (e.target.closest('.credits-btn')) { credits.hidden = false; return; }
      if (e.target.closest('.export-btn')) { ctx.onExport?.(); return; }
      if (e.target.closest('.import-btn')) { file.click(); return; }
      if (e.target.closest('.new-btn')) { ctx.onNew?.(); return; }
      if (e.target.closest('.save-tools')) return;
      if (e.target.closest('.credits')) { if (e.target.closest('.close')) credits.hidden = true; return; }
      o.remove(); resolve();
    });
  });
}

function bulletinHtml(b) {
  const lines = bulletinText(b);
  const pics = [icon(b.pressure), windIcon(b.wind), icon(b.clouds), seaIcon(b.sea)];
  return lines.map((l, i) => `<li>${pics[i]}<span>${esc(l)}</span></li>`).join('');
}

const UNIT = { lemonsKg: '€/kg', sugarKg: '€/kg', iceKg: '€/kg', cups100: '€ les 100' };
const ROW = { lemonsKg: ['lemon', 'Citrons'], sugarKg: ['sugar', 'Sucre'], iceKg: ['ice', 'Glace'], cups100: ['cup', 'Gobelets'] };
const AD_INFO = {
  tracts100: ['Tracts (100)', '+10 % demain'], tracts600: ['Tracts (600)', '+25 % demain'],
  affiches: ['Affiches (10)', '+15 %, puis moins, 5 jours'], sandwich: ['Homme-sandwich', '+20 % demain'],
  voiture: ['Voiture à haut-parleur', '+35 % de 13 h à 21 h'], avion: ['Avion à banderole', '+60 % de 17 h à 21 h'],
};

/**
 * Soirée : bulletin du lendemain, commande, matériel, publicité.
 * ctx : {help?: niveau d'aide (défaut helpLevel(state.day)), onReady?: ({setOrder}) => void,
 *   news?: rappel des annonces de demain (une ligne), special?: false pour cacher la case du Jour spécial} ;
 * résout {order, purchases, ads, prepareTarget, state} une fois les appels de la simulation réussis sur une copie ;
 * state fait foi : commande, achats, publicité et prepareTarget déjà appliqués.
 */
export function showEvening(root, state, ctx = {}) {
  const prices = tomorrowPrices(state);
  let advice = adviseOrder(state);
  const help = ctx.help !== undefined ? ctx.help : helpLevel(state.day);
  const sel = {
    order: help === 'explications' ? { ...advice.order } : { ...state.order },
    purchases: [], ads: [], prepareTarget: state.prepareTarget,
  };
  const special = specialChoice(state);
  const b = state.weather[state.day]?.bulletin;
  const helpHtml = helpLines(state, help).map((l) => `<p>${esc(l)}</p>`).join('');
  const stockOf = { lemonsKg: lemonText(state.stock.lemons.reduce((s, l) => s + l.kg, 0)), sugarKg: kgText(state.stock.sugarKg),
    iceKg: 'fond la nuit', cups100: String(state.stock.cups) };
  const o = overlay(root, 'evening', `<div class="sheet">
    <header><h2>Soirée du ${esc(longDate(state.day).toLowerCase())}</h2><span class="hint">Commande avant 18 h, livrée demain vers 9 h</span></header>
    <div class="cols">
      <section class="left">
        <div class="card bulletin"><h3>Bulletin de 17 h · demain</h3><ul>${b ? bulletinHtml(b) : ''}</ul></div>
        ${helpHtml ? `<div class="card help">${helpHtml}</div>` : ''}
        <div class="msg franz"><b>Oncle Franz</b><div class="advice-text">${franzLines(advice.text).map((l) => `<p>${esc(l)}</p>`).join('')}</div>
          <button type="button" class="apply"${hasOrder(advice.order) ? '' : ' hidden'}>Reprendre ces quantités</button><small class="advice-qty">${esc(quantityText(advice.order))}</small></div>
      </section>
      <section class="right">
        <nav class="tabs"><button type="button" data-tab="order" class="on">Commande</button><button type="button" data-tab="shop">Matériel</button><button type="button" data-tab="ads">Publicité</button></nav>
        ${ctx.news ? `<p class="news">${esc(ctx.news)}</p>` : ''}
        <div class="tab" data-tab="order"><table class="order">${ORDER_KEYS.map((k) => `<tr data-k="${k}">
          <td>${icon(ROW[k][0])}</td><td>${ROW[k][1]}<small>stock : ${stockOf[k]}</small></td><td class="unit">${euros(prices[k])}<small>${UNIT[k].replace('€', '').trim()}</small></td>
          <td class="qty"><button type="button" class="step" data-d="-1">−</button><b></b><button type="button" class="step" data-d="1">+</button></td><td class="line"></td></tr>`).join('')}
          <tr class="prep"><td>${icon('glass')}</td><td colspan="2">Verres pressés d’avance<small>au plus ${prepareMax(state)}</small></td>
          <td class="qty"><button type="button" class="step" data-d="-1">−</button><b></b><button type="button" class="step" data-d="1">+</button></td><td></td></tr></table>
          ${ctx.special === false ? '' : `<label class="special"><input type="checkbox" ${special.checked ? 'checked' : ''}> Jour spécial demain (−30 %)</label>
          ${special.warning ? `<p class="small special-warn">${esc(special.warning)}</p>` : ''}`}</div>
        <div class="tab" data-tab="shop" hidden><ul class="shop"></ul><p class="small">Livré demain matin. Le matériel ne se revend pas.</p></div>
        <div class="tab" data-tab="ads" hidden><ul class="ads">${Object.keys(ADS).map((t) => `<li data-t="${t}"><span>${AD_INFO[t][0]}<small>${AD_INFO[t][1]}</small></span>
          <span class="cost">${euros(ADS[t].cost, 0)}</span><span class="qty"><button type="button" class="step" data-d="-1">−</button><b></b><button type="button" class="step" data-d="1">+</button></span></li>`).join('')}</ul>
          <p class="small">Un même support pris deux fois rapporte 30 % de moins.</p></div>
        <footer><div class="sums"></div><button type="button" class="btn validate">Valider</button></footer>
        <p class="why" hidden></p>
      </section>
    </div></div>`);

  const $ = (s) => o.querySelector(s), $$ = (s) => [...o.querySelectorAll(s)];
  const render = () => {
    for (const k of ORDER_KEYS) {
      const tr = o.querySelector(`tr[data-k="${k}"]`), q = sel.order[k];
      tr.querySelector('b').textContent = k === 'cups100' ? String(q * 100) : `${q} kg`;
      tr.querySelector('.line').textContent = euros(round2(q * prices[k]));
      tr.querySelector('[data-d="-1"]').disabled = q <= 0;
    }
    const pm = prepareMax({ ...state, pending: [...state.pending, ...sel.purchases] });
    sel.prepareTarget = Math.min(sel.prepareTarget, pm);
    $('.prep b').textContent = String(sel.prepareTarget);
    $('.prep small').textContent = `au plus ${pm}`;
    $('.prep [data-d="-1"]').disabled = sel.prepareTarget <= 0;
    $('.prep [data-d="1"]').disabled = sel.prepareTarget >= pm;
    $('.shop').innerHTML = catalog(state, sel.purchases).map((r) => `<li class="${r.status}" data-id="${r.id}"><span>${esc(r.name)}${r.note ? `<small class="note">${esc(r.note)}</small>` : ''}</span>`
      + `<span class="cost">${r.cost ? euros(r.cost, 0) : 'gratuit'}</span><button type="button" class="pick" ${r.status === 'deja' ? 'disabled' : ''}>`
      + `${r.status === 'pris' ? 'Annuler' : r.status === 'deja' ? 'Inutile' : 'Acheter'}</button></li>`).join('');
    for (const li of $$('.ads li')) {
      const n = sel.ads.filter((t) => t === li.dataset.t).length;
      li.querySelector('b').textContent = String(n);
      li.querySelector('[data-d="-1"]').disabled = n <= 0;
    }
    const c = eveningCost(state, sel);
    const over = c.remaining < 0;
    $('.sums').innerHTML = `<span>Total <b>${euros(c.total)}</b></span><span>Argent <b>${euros(c.available)}</b></span>`
      + `<span class="left-money ${over ? 'neg' : ''}">Il te restera <b>${euros(c.remaining)}</b></span>`;
    $('.validate').disabled = over;
    const why = $('.why');
    why.hidden = !over;
    why.textContent = over ? 'Pas assez d’argent : enlève quelque chose.' : '';
  };
  const setOrder = (order) => { sel.order = { ...order }; render(); };

  o.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.matches('.tabs button')) {
      for (const x of $$('.tabs button')) x.classList.toggle('on', x === t);
      for (const x of $$('.tab')) x.hidden = x.dataset.tab !== t.dataset.tab;
      return;
    }
    if (t.matches('.apply')) return setOrder(advice.order);
    if (t.matches('.step')) {
      const d = Number(t.dataset.d), tr = t.closest('tr'), li = t.closest('li');
      if (tr?.dataset.k) sel.order = stepQty(sel.order, tr.dataset.k, d);
      else if (tr) sel.prepareTarget = Math.max(0, sel.prepareTarget + d);
      else if (li) {
        if (d > 0) sel.ads.push(li.dataset.t);
        else { const i = sel.ads.lastIndexOf(li.dataset.t); if (i >= 0) sel.ads.splice(i, 1); }
      }
      return render();
    }
    if (t.matches('.pick')) {
      const id = t.closest('li').dataset.id;
      sel.purchases = sel.purchases.includes(id) ? prune(state, sel.purchases.filter((x) => x !== id)) : prune(state, [...sel.purchases, id]);
      return render();
    }
  });

  // Jour spécial coché ou décoché : le conseil de l'oncle Franz est refait (prix bradé, passants de la banderole)
  o.querySelector('.special input')?.addEventListener('change', (e) => {
    advice = adviseOrder(planSpecial(state, e.target.checked));
    $('.advice-text').innerHTML = franzLines(advice.text).map((l) => `<p>${esc(l)}</p>`).join('');
    $('.advice-qty').textContent = quantityText(advice.order);
    $('.franz .apply').hidden = !hasOrder(advice.order); // rien à commander : pas de bouton
  });

  render();
  ctx.onReady?.({ setOrder });
  return new Promise((resolve) => {
    $('.validate').addEventListener('click', () => {
      const box = o.querySelector('.special input');
      const r = applyEvening(state, box ? { ...sel, special: box.checked } : sel);
      if (!r.ok) { const why = $('.why'); why.hidden = false; why.textContent = r.reason === 'argent' ? 'Pas assez d’argent.' : 'Commande impossible.'; return; }
      o.remove();
      resolve({ order: { ...sel.order }, purchases: [...sel.purchases], ads: [...sel.ads], prepareTarget: sel.prepareTarget,
        special: isSpecial(r.state, state.day + 1), state: { ...r.state, prepareTarget: sel.prepareTarget } });
    });
  });
}

/** Ligne du bilan pour le drone de livraison (report.drone) ; vide sans drone. */
export function droneLine(d) {
  if (!d) return '';
  if (d.grounded === 'wind') return 'Drone : resté au sol, vent trop fort.';
  if (d.grounded === 'fete') return 'Drone : resté au sol, ciel réservé à la Patrouille de France.';
  if (d.grounded === 'phone') return 'Drone : resté au sol, il faut le paiement par téléphone.';
  const full = d.limit !== null && d.deliveries >= d.limit ? ', batterie vide' : '';
  return `Drone : ${d.deliveries} livraison${d.deliveries > 1 ? 's' : ''} (${d.glasses} verre${d.glasses > 1 ? 's' : ''}, ${euros(d.revenue)})${full} ; `
    + `net ${euros(d.net)}.`;
}

/** Bilan du soir ; résout au toucher de « Continuer ». ctx.comparison : specialComparison du jour (Jour spécial). */
export function showReport(root, report, ctx = {}) {
  const special = specialLine(report, ctx.comparison ?? null);
  const lr = report.lostReasons;
  const causes = [[lr.stock, 'rupture'], [lr.price, 'trop cher'], [lr.wait, 'attente']].filter(([n]) => n > 0).map(([n, l]) => `${n} ${l}`).join(', ');
  const profit = round2(report.revenue + report.tips - report.costs.total);
  const w = report.wasted;
  const losses = [w.glasses && `${w.glasses} verres pas frais`, w.lemonsKg > 0 && `${kgText(w.lemonsKg)} de citrons abîmés`,
    w.iceKg > 0 && `${kgText(w.iceKg)} de glace fondue`, w.luxe && `${w.luxe} verres de luxe cassés`].filter(Boolean);
  const minus = (x) => euros(-x);
  const rows = [
    ['Recette (chiffre d’affaires)', euros(report.revenue)], ['Pourboires', euros(report.tips)],
    ['Marchandises', minus(report.costs.goods)], ['Publicité', minus(report.costs.ads)], ['Frais de carte et de téléphone', minus(report.costs.fees)],
  ];
  if (report.costs.express > 0) rows.push(['Livraison express', minus(report.costs.express)]);
  if (report.costs.drone > 0) rows.push(['Électricité du drone', minus(report.costs.drone)]);
  const drone = droneLine(report.drone);
  const be = report.glassesSold >= report.breakEvenGlasses;
  const o = overlay(root, 'report', `<div class="sheet small-sheet"><h2>Bilan du ${esc(longDate(report.day).toLowerCase())}</h2>
    <div class="cols"><section><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}
      <dt class="total">Bénéfice du jour</dt><dd class="total ${profit < 0 ? 'neg' : 'pos'}">${euros(profit)}</dd></dl></section>
    <section><dl><dt>Verres vendus</dt><dd>${report.glassesSold}</dd><dt>Point mort</dt><dd class="${be ? 'pos' : 'neg'}">${report.breakEvenGlasses} verres ${be ? '✓' : '✗'}</dd>
      <dt>Clients perdus</dt><dd>${report.clientsLost}${causes ? ` (${causes})` : ''}</dd><dt>Réputation</dt><dd>${Math.round(report.reputationEnd)} / 100</dd></dl>
      ${losses.length ? `<p class="losses">Pertes : ${losses.join(', ')}</p>` : ''}
      ${special ? `<p class="special-cmp">${esc(special)}</p>` : ''}
      ${drone ? `<p class="special-cmp">${esc(drone)}</p>` : ''}
      ${report.remarks.length ? `<div class="remarks">${report.remarks.map((r) => `<span class="${r.kind}">« ${esc(r.text)} »</span>`).join('')}</div>` : ''}</section></div>
    <button type="button" class="btn ok">Continuer</button></div>`);
  return new Promise((resolve) => o.querySelector('.ok').addEventListener('click', () => { o.remove(); resolve(); }));
}

const MONTH_TITLE = { 7: 'JUILLET 2027', 8: 'AOÛT 2027' };
function pageHtml(day, cls) {
  const d = dateOfDay(day), weekday = longDate(day).split(' ')[0];
  return `<div class="cal-page ${cls}"><div class="cal-head">${MONTH_TITLE[d.month]}</div><div class="cal-wd">${weekday}</div><div class="cal-num">${d.date}</div></div>`;
}

/** Bascule de date : la page du jour se tourne vers le haut et découvre le lendemain (maquette, scène 7). */
export function showDateFlip(root, fromDay, toDay) {
  let stars = '';
  for (let i = 0; i < 70; i++) stars += `<i style="left:${(i * 37.7) % 100}%;top:${(i * 53.3) % 62}%;opacity:${0.3 + ((i * 7) % 6) / 10}"></i>`;
  const o = overlay(root, 'flip', `<div class="stars">${stars}</div><div class="cal">${pageHtml(toDay, 'new')}
    <div class="cal-old">${pageHtml(fromDay, 'front')}<div class="cal-page back"><span>${esc(longDate(fromDay).split(' ').slice(0, 2).join(' '))}</span></div></div>
    <div class="rings">${'<i></i>'.repeat(6)}</div></div><span class="frrt">« frrrt »</span>`);
  return new Promise((resolve) => setTimeout(() => { o.remove(); resolve(); }, 2200));
}

/** Faillite : causes tirées de l'historique ; recommencer l'été ou reprendre un jour sauvegardé. */
export function showBankruptcy(root, reasons) {
  const o = overlay(root, 'bankrupt', `<div class="sheet small-sheet"><h2>Faillite !</h2>
    <p>Camille n’a plus de quoi vendre demain, et plus assez d’argent pour racheter.</p>
    <ul>${reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    <div class="row"><button type="button" class="btn" data-v="restart">Recommencer l’été</button><button type="button" class="btn alt" data-v="reload">Reprendre un jour précédent</button></div></div>`);
  return new Promise((resolve) => o.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (b) { o.remove(); resolve(b.dataset.v); }
  }));
}

/** Couverture du magazine (31 août) : portrait de Camille, titre du palier, chiffres de l'été. */
export function showEnd(root, score, record, withRecord = true) {
  const c = coverText(score, record, withRecord);
  const o = overlay(root, 'end', `<div class="cover"><div class="mast">CAP ÉCO</div><div class="issue">Septembre 2027 · Le magazine des jeunes patrons</div>
    <canvas width="200" height="230"></canvas><div class="kicker">Villers-sur-Mer · Camille, 8 ans</div><h2>${esc(c.title)}</h2>
    <ul>${c.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>
    <button type="button" class="btn ok">Rejouer l’été</button>`);
  drawPortrait(o.querySelector('canvas'));
  return new Promise((resolve) => o.querySelector('.ok').addEventListener('click', () => { o.remove(); resolve('replay'); }));
}

// Portrait : Camille (sprite des moteurs) devant un ciel d'été, avec un verre.
function drawPortrait(cv) {
  const g = cv.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, cv.height);
  sky.addColorStop(0, '#3f8fd8'); sky.addColorStop(0.7, '#bfe0f2'); sky.addColorStop(0.7, '#e8d3a0'); sky.addColorStop(1, '#d9bf86');
  g.fillStyle = sky; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#ffd34e'; g.beginPath(); g.arc(160, 40, 22, 0, 7); g.fill();
  if (typeof globalThis.camille === 'function') {
    g.save(); g.translate(100, 226); g.scale(6.6, 6.6); globalThis.camille(g, 0, 0); g.restore();
  }
}
