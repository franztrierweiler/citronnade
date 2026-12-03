// Démonstration temporaire de la scène (remplacée par la boucle de jeu, tâche 16).
// Paramètres d'adresse : ?h=21.5 (heure figée), &stand=0..5, &day=1..62, &w=sun|cloud|rain, &fps=1 (mesures), &bench=1 (banc d'essai), &clients=0 (sans file).
// Animations : &seed=N (journée simulée par le moteur, avec ses animations), &anim=N (force l'animation N et fige l'heure sur elle),
// &at=M (minute dans l'animation forcée), &order=0 (rien commandé la veille).
// Interface : ?ui=bar|dashboard|evening|phone|report|flip|bankrupt|end|title|portrait (voir uiDemo en bas du fichier).
import { createScene } from './render/scene.js';
import { createAnims } from './render/anims.js';
import { initialState } from './sim/game.js';
import { simulateDay } from './sim/day.js';
import { createRng } from './sim/rng.js';

const q = new URLSearchParams(location.search), ui = document.getElementById('ui');
const showError = (msg) => { const p = document.createElement('pre'); p.style.cssText = 'color:#f55;background:#000c;margin:0;padding:4px'; p.textContent = msg; ui.appendChild(p); };
addEventListener('error', (e) => showError(String(e.message)));
addEventListener('unhandledrejection', (e) => showError(String(e.reason)));

const SLOTS = {sun:{temp:28, rain:false}, cloud:{temp:18, rain:false}, rain:{temp:17, rain:true}};
const slot = SLOTS[q.get('w')] || SLOTS.sun;
let weather = {slots:[slot, slot, slot]};
const UI_HOUR = {bar:16.08, dashboard:16.08, evening:17.1, phone:17.75, report:21.2, flip:21.5, bankrupt:21.2, end:16, title:11, portrait:12};
let fixed = q.has('h') ? (Number(q.get('h')) - 9) * 60 : UI_HOUR[q.get('ui')] ? (UI_HOUR[q.get('ui')] - 9) * 60 : null;
let day = Number(q.get('day')) || (q.has('ui') ? 8 : 1);
const stand = Number(q.get('stand')) || 0;

// chronologie factice de 20 clients : arrivées toutes les 3 minutes, service de 6 minutes, un sur cinq repart
function fakeTimeline(m0) {
  const ev = [], reasons = ['price', 'stock', 'wait']; let free = 0;
  for (let i = 0; i < 20; i++) {
    const t = m0 - 40 + i * 3; ev.push({t, type:'arrive', clientId:i + 1});
    if (i % 5 === 4) ev.push({t:t + 3, type:'leave', clientId:i + 1, reason:reasons[(i / 5 | 0) % 3]});
    else { free = Math.max(free, t) + 6; ev.push({t:free, type:'buy', clientId:i + 1, qty:1}); }
  }
  return ev.sort((a, b) => a.t - b.t);
}

// Situation qui remplit la condition de chaque animation forcée (?anim=N), et minute montrée par défaut.
const SUN = (t) => ({temp:t, rain:false}), RAIN = {temp:16, rain:true};
const SCEN = {
  1:{at:3}, 2:{price:4, at:1}, 3:{hot:true, prepare:0, busy:true, at:1}, 4:{rep:90, at:3}, 5:{luxe:true, at:1}, 8:{price:4, at:1}, 9:{at:1}, 15:{day:40, at:3}, 20:{day:8, at:4},
  21:{at:9}, 36:{at:31}, 39:{at:6}, 42:{bad:true, at:24}, 48:{at:10}, 61:{day:1, at:9}, 62:{hot:true, at:9}, 65:{at:9}, 66:{bad:true, at:9},
  72:{at:9}, 73:{slots:[SUN(22), RAIN, RAIN], at:3}, 76:{hot:true, at:2}, 78:{at:12}, 80:{day:50, at:16}, 81:{day:20, at:3.5}, 100:{at:7},
  103:{at:3}, 104:{at:2}, 106:{at:9}, 109:{at:4}, 110:{day:3, at:0.5}, 112:{stockOut:true, at:2}, 256:{day:1, at:9},
};

const scene = createScene(document.getElementById('scene'));
let anims = null, forced = null;
if (q.has('anim') || q.has('seed')) {
  const seed = Number(q.get('seed')) || 1, n = q.has('anim') ? Number(q.get('anim')) : undefined, sc = SCEN[n] || {};
  if (!q.has('day')) day = sc.day || (n === undefined ? 1 : 2); // jour 2 par défaut : hors du scénario du jour 1
  const base = initialState(seed);
  const slots = sc.slots || (sc.hot ? [SUN(31), SUN(34), SUN(33)] : q.has('w') ? weather.slots : n !== undefined ? [SUN(25), SUN(27), SUN(26)] : base.weather[day - 1].slots);
  base.weather[day - 1] = {...base.weather[day - 1], slots};
  if (sc.bad) base.weather[day] = {...base.weather[day], slots:[RAIN, RAIN, SUN(19)]};
  const history = Array.from({length:day - 1}, (_, i) => ({day:i + 1, glassesSold:30, deliveryMinute:0, reputationEnd:sc.rep || 60}));
  const state = {...base, day, history, price:sc.price || 1.5, reputation:sc.rep || 60, slate:day > 1, prepareTarget:sc.prepare ?? 10,
    stock:sc.stockOut ? {lemons:[{kg:0.4, day}], sugarKg:1, iceKg:1, cups:40, luxe:0} : {lemons:[{kg:20, day}], sugarKg:10, iceKg:10, cups:500, luxe:sc.luxe ? 30 : 0},
    order:q.get('order') === '0' ? {lemonsKg:0, sugarKg:0, iceKg:0, cups100:0} : {lemonsKg:sc.stockOut ? 0 : 3, sugarKg:1, iceKg:4, cups100:1}, equipment:{...base.equipment, stand},
    ads:sc.busy ? [{type:'avion', day, eff:1}, {type:'voiture', day, eff:1}] : []};
  weather = base.weather[day - 1];
  const {timeline} = simulateDay(state, {deliveryMinute:0});
  scene.setDay(weather, stand, day);
  anims = createAnims(scene, createRng(seed * 13 + 1));
  if (n === 110) anims.plan(day, {...state, price:2}, null, timeline); // la veille du changement : ardoise à 2,00 €
  const items = anims.plan(day, state, null, timeline, n);
  if (n !== undefined) {
    forced = items.find((i) => i.n === n);
    if (!forced) showError(`animation ${n} non planifiée`);
    else if (fixed === null) fixed = forced.t + (q.has('at') ? Number(q.get('at')) : sc.at ?? 2);
  }
} else {
  scene.setDay(weather, stand, day);
  scene.setTimeline(q.get('clients') === '0' ? [] : fakeTimeline(fixed ?? 300));
}

const label = document.createElement('div'); label.style.cssText = 'position:absolute;left:8px;top:8px;font:14px monospace;background:#0008;padding:2px 6px'; ui.appendChild(label);
label.hidden = q.has('ui');
// ?bench=1 : 300 images dessinées d'affilée, temps moyen par image (horloge murale)
if (q.has('bench')) {
  const m0 = fixed ?? 300; scene.draw(m0); const w0 = Date.now();
  for (let i = 0; i < 300; i++) scene.draw(m0 + (i % 30) / 10);
  const p = document.createElement('div'); p.style.cssText = 'position:absolute;left:8px;top:30px;font:14px monospace;background:#000a;padding:2px 6px';
  p.textContent = `banc : ${((Date.now() - w0) / 300).toFixed(2)} ms par image`; ui.appendChild(p);
}
const t0 = performance.now();
function frame(now) {
  // sans heure figée : de 9 h à 23 h en 60 secondes
  const minute = fixed ?? ((now - t0) / 60000 * 840) % 840;
  if (anims) anims.update(minute);
  scene.draw(minute);
  const h = 9 + minute / 60, s = scene.stats;
  label.textContent = `jour ${day} · stand ${stand} · ${Math.floor(h)} h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')}` + (forced ? ` · animation ${forced.n}` : '')
    + (q.has('fps') ? ` · ${s.fps.toFixed(0)} img/s · ${s.drawMs.toFixed(1)} ms/image · décor ${s.bgMs.toFixed(0)} ms${s.slow ? ' · lent' : ''}` : '');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ?ui=… : démonstration des panneaux sur un état du jour 8 (&day, &money, &price, &stand, &low=1 stocks bas,
// &slate=open boutons de l'ardoise, &apply=1 conseil repris, &tab=shop|ads, &buy=stand1 achat, &at=0.6 bascule figée, &profit=N, &nosave=1).
async function uiDemo(kind) {
  const H = await import('./ui/hud.js'), P = await import('./ui/panels.js'), T = await import('./ui/phone.js');
  const G = await import('./sim/game.js'), A = await import('./sim/advisor.js');
  const s0 = initialState(3), d = Number(q.get('day')) || 8, minute = fixed ?? 425;
  let morning = {...s0, day:d, money:Number(q.get('money') ?? 64.2), price:Number(q.get('price') ?? 1.8), slate:true,
    stock:q.has('low') ? {lemons:[{kg:0.4, day:d - 1}], sugarKg:0.3, iceKg:0, cups:60, luxe:0} : {lemons:[{kg:2.5, day:d - 1}], sugarKg:1.2, iceKg:3, cups:120, luxe:0},
    order:q.has('low') ? {...G.ZERO_ORDER} : {lemonsKg:3, sugarKg:1, iceKg:5, cups100:1}, equipment:{...s0.equipment, stand, tpe:true, phone:true}};
  const {report, timeline} = simulateDay(morning, {deliveryMinute:0});
  const live = () => { const l = H.liveDay(morning, report, timeline, minute); return {state:{...morning, stock:l.stock, money:q.has('money') ? morning.money : l.money, order:{...G.ZERO_ORDER}}, report:l.report}; };
  if (q.has('nosave')) P.saveWarning(ui);
  if (kind === 'portrait') return document.getElementById('portrait').classList.add('force');
  if (kind === 'title') return P.showTitle(ui, {profit:2340, title:'Commerçant prometteur'});
  if (['bar', 'dashboard', 'phone', 'evening'].includes(kind)) {
    const hud = H.createHud(ui);
    const refresh = () => { const l = live(); hud.update(l.state, l.report, minute); };
    hud.onPriceStep((delta) => { morning = G.stepPrice(morning, delta); refresh(); });
    refresh();
    if (kind === 'dashboard') hud.el.querySelector('.bar').click();
    if (q.get('slate') === 'open') hud.el.querySelector('.slate-ctl').classList.add('open');
    if (kind === 'phone') {
      const phone = T.createPhone(ui), st = live().state;
      phone.checklist(A.eveningChecklist(st, {heardBulletin:true, checkedStock:true}));
      phone.message('M. Ranvel', ['Citrons à 2,90 € demain.', 'Commande avant 18 h !']);
      phone.advice(A.adviseOrder(st), (order) => P.notice(ui, `Quantités reprises : ${order.lemonsKg} kg de citrons`));
      phone.vibrate();
    }
    if (kind === 'evening') {
      const r = await P.showEvening(ui, live().state, {onReady:({setOrder}) => {
        if (q.has('apply')) ui.querySelector('.evening .apply').click();
        if (q.has('tab')) ui.querySelector(`.tabs [data-tab="${q.get('tab')}"]`).click();
        for (const id of q.getAll('buy')) ui.querySelector(`.shop [data-id="${id}"] .pick`)?.click();
      }});
      P.notice(ui, `Validé : il reste ${H.euros(r.state.money)}`);
    }
    return;
  }
  if (kind === 'report') return P.showReport(ui, report);
  if (kind === 'flip') {
    for (;;) {
      const p = P.showDateFlip(ui, d, d + 1);
      if (q.has('at')) for (const e of ui.querySelectorAll('.flip .cal-old, .flip .frrt')) { e.style.animationDelay = `-${q.get('at')}s`; e.style.animationPlayState = 'paused'; }
      await p;
    }
  }
  if (kind === 'bankrupt') return P.notice(ui, await P.showBankruptcy(ui, ['Du stock perdu : verres pas frais, citrons abîmés, glace fondue', "Prix trop bas : le point mort n'était pas atteint"]));
  if (kind === 'end') {
    const profit = Number(q.get('profit') ?? 3890);
    const score = G.finalScore({history:[{revenue:profit * 1.06, tips:0}], money:profit + 50, equipmentValue:0, gifts:0});
    return P.showEnd(ui, score, {profit:2500});
  }
}
if (q.has('ui')) uiDemo(q.get('ui'));
