// Boucle de jeu : titre → matin → journée → 16 h 30 liste du soir → 17 h soirée (temps en pause) → vente jusqu'à 21 h
// → nuit (stand plié) → bilan → faillite éventuelle → sauvegarde → bascule de date ; après le 31 août, magazine et record.
// Parcours rapide : ?parcours=1 (bouton sur l'écran titre), &depuis=N pour n'en voir que la fin. Partie neuve : ?seed=N impose la graine.
// Règles dans src/sim/ ; enchaînement d'une journée dans src/flow.js ; horloge dans src/clock.js.
import { createScene } from './render/scene.js';
import { createAnims } from './render/anims.js';
import { initialState, newSummer, finalScore, placeOrder } from './sim/game.js';
import { adviseOrder, eveningChecklist, orderReminderDue } from './sim/advisor.js';
import { PROFILES } from './sim/strategies.js';
import { createRng } from './sim/rng.js';
import { DAYS } from './sim/calendar.js';
import { saveGame, loadGame, loadRecord, saveRecord, importGame, exportGame, clearDays, resetGame } from './save.js';
import { createHud, slotAt } from './ui/hud.js';
import { createPhone } from './ui/phone.js';
import * as P from './ui/panels.js';
import { createAudio } from './audio.js';
import { step, nightEnd, TIMES } from './clock.js';
import { openDay, closeDay, liveView, planState, slateZoomer, priceStep, slateOpen, adviceRefusal, afterBankruptcy } from './flow.js';
import { createToastQueue, toastText, toastLines, notifHtml, adviceIntro, primeurAck } from './ui/toasts.js';
import { showCarnet } from './ui/carnet.js';
import { showBI } from './ui/bi.js';
import { franzEveningNotes } from './ui/franz.js';
import { eventsOn } from './sim/events.js';
import { resolutionQuery } from './render/dpr.js';
import { createTour, tourDue } from './ui/tour.js';
import { flightPath, autoFlightDue, flightKind } from './render/drone-view.js';
import { eveningNews, suggestionContext, suggestionSteps } from './flow.js';
import { nextSuggestion } from './sim/suggest.js';
import { isSpecial, specialComparison } from './sim/special.js';
import { slateText } from './render/anims.js';

const q = new URLSearchParams(location.search), ui = document.getElementById('ui');
const showError = (msg) => { const p = document.createElement('pre'); p.className = 'error'; p.textContent = msg; ui.appendChild(p); };
addEventListener('error', (e) => showError(String(e.message)));
addEventListener('unhandledrejection', (e) => showError(String(e.reason)));

let storage = null; // localStorage bloqué (navigation privée, réglages) : les fonctions de save.js échouent proprement
try { storage = globalThis.localStorage; } catch { storage = null; }
const round2 = (x) => Math.round(x * 100) / 100;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const canvas = document.getElementById('scene');
const scene = createScene(canvas);
// netteté : canevas à la densité de l'écran (plafonnée à 2), repère interne 960×540
// tout changement de densité (fenêtre déplacée vers un autre écran, zoom) : requête refaite sur la densité courante
let dprQuery = null;
const fit = () => {
  const dpr = globalThis.devicePixelRatio || 1;
  scene.resize(canvas.getBoundingClientRect().width, dpr);
  const q = resolutionQuery(dpr);
  if (dprQuery?.media === q) return;
  dprQuery?.removeEventListener?.('change', fit);
  dprQuery = matchMedia(q);
  dprQuery.addEventListener?.('change', fit);
};
fit();
addEventListener('resize', fit);
let animRand = createRng(1); // tirages des animations, rejoués à l'identique pour un jour donné (replanification)
const anims = createAnims(scene, () => animRand());
const audio = createAudio();
addEventListener('pointerdown', () => audio.unlock(), true);
const hud = createHud(ui);
const phone = createPhone(ui);

// ---------- arrivée d'un message : bip, bandeau sous le bandeau d'état, Camille regarde son téléphone (n° 111) ----------
const TOAST_MS = 4000;
const toasts = createToastQueue(TOAST_MS);
const toastEl = document.createElement('button');
toastEl.type = 'button'; toastEl.className = 'toast'; toastEl.hidden = true;
ui.appendChild(toastEl);
toastEl.addEventListener('click', () => { toasts.dismiss(); toastEl.hidden = true; phone.open(); });
// Tout message attend la fermeture des panneaux ; téléphone ouvert au moment de l'afficher : bip et geste sans bandeau.
phone.onMessage((from, lines) => toasts.push({ from, text: toastText(lines), lines: toastLines(lines) }));
function stepToasts(now) {
  const s = toasts.step(now, panelOpen || zoomWait || tour.active || userPause);
  if (s.started) {
    if (!phone.isOpen) {
      toastEl.innerHTML = notifHtml(s.started); // notification de téléphone (messagerie Papote), texte échappé
      toastEl.hidden = false;
    }
    audio.beep(); anims.phone(s.started.ms ?? TOAST_MS);
  } else if (!toasts.current && !toastEl.hidden) toastEl.hidden = true;
}
const until = (cond) => new Promise((r) => { const t = () => (cond() ? r() : setTimeout(t, 50)); t(); });

// ---------- explications du jour 1 : bandeau d'état et symboles de la barre ; « ? » pour les revoir ----------
const tour = createTour(ui);
const helpBtn = document.createElement('button');
helpBtn.type = 'button'; helpBtn.className = 'help-btn'; helpBtn.textContent = '?'; helpBtn.setAttribute('aria-label', 'Explications');
helpBtn.hidden = true; // seulement pendant une journée du joueur (ni écran titre, ni parcours rapide)
hud.el.appendChild(helpBtn);
helpBtn.addEventListener('click', () => { if (today) { refreshHud(true); tour.start(); } });

// ---------- B2 : carnet et Business Intelligence (barre dépliée), horloge arrêtée pendant ces panneaux ;
// bruitages de la journée ; messages du soir de l'oncle Franz (défis réussis, commentaire d'un graphe) ----------
hud.onTool(async (kind) => {
  if (!game || !today || parcoursOn || panelOpen || tour.active || userPause) return;
  panelOpen = true;
  try {
    if (kind === 'carnet') await showCarnet(ui, liveView(today, game, clock.minute).state);
    else await showBI(ui, game, { eventsOf: (d) => eventsOn(game.seed, d) });
  } finally { panelOpen = false; }
});
const PRESS_GAP_MS = 2000; // presse-agrume : au plus un son toutes les 2 s réelles
let lastPressSound = -Infinity, soundDay = false;
function daySounds(prev, minute, now) {
  for (const e of today.result.timeline) {
    if (e.t <= prev) continue;
    if (e.t > minute) break;
    if (e.type === 'press' && now - lastPressSound >= PRESS_GAP_MS) { lastPressSound = now; audio.press(); }
    else if (e.type === 'buy' && e.pay === 'card') audio.tpe();
  }
  const slot = game.weather[game.day - 1]?.slots[slotAt(minute)];
  audio.rain(soundDay && !!slot?.rain);
}
// Bilan du soir : messages de Franz ajoutés à l'état (mémoire des annonces) puis postés dans le téléphone avec les dons.
const withFranzNotes = (before, c) => ({ ...c, state: { ...c.state, messages: [...c.state.messages, ...franzEveningNotes(before, c.state)] } });

// ---------- commandes : pause, avance rapide, son ; commande de rattrapage avant 18 h ----------
const SPEAKER = '<path d="M-8-3h4l5-5v16l-5-5h-4z" fill="#fff"/>';
const ctrl = document.createElement('div');
ctrl.className = 'ctrl';
ctrl.innerHTML = '<button type="button" class="pause" aria-label="Pause">II</button><button type="button" class="fast" aria-label="Avance rapide">×4</button>'
  + '<button type="button" class="mute" aria-label="Couper le son"><svg class="ico" viewBox="-11 -14 22 26"></svg></button>'
  + '<button type="button" class="drone" aria-label="Vue drone"><svg class="ico" viewBox="-12 -12 24 24"><path d="M-7-7L7 7M7-7L-7 7" stroke="#fff" stroke-width="2"/>'
  + '<rect x="-3.5" y="-3" width="7" height="6" rx="2" fill="#fff"/><g fill="none" stroke="#fff" stroke-width="1.6"><circle cx="-7" cy="-7" r="3.5"/><circle cx="7" cy="-7" r="3.5"/>'
  + '<circle cx="-7" cy="7" r="3.5"/><circle cx="7" cy="7" r="3.5"/></g></svg></button>';
ui.appendChild(ctrl);
const reorder = document.createElement('button');
reorder.type = 'button'; reorder.className = 'btn reorder'; reorder.textContent = 'Commander avant 18 h'; reorder.hidden = true;
ui.appendChild(reorder);

let userPause = false, fast = false;
function setPause(on) {
  userPause = on;
  const b = ctrl.querySelector('.pause');
  b.textContent = on ? '▶' : 'II'; b.classList.toggle('on', on);
}
const portrait = matchMedia('(orientation: portrait)'); // écran « Tourne ta tablette » : temps en pause
const drawMute = () => {
  ctrl.querySelector('.mute svg').innerHTML = SPEAKER + (audio.muted ? '<path d="M4-4l6 7M10-4l-6 7" stroke="#ff6b5a" stroke-width="2"/>'
    : '<path d="M4-4q3 4 0 8M7-7q5 7 0 14" stroke="#fff" stroke-width="1.6" fill="none"/>');
  ctrl.querySelector('.mute').classList.toggle('off', audio.muted);
};
drawMute();
ctrl.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.matches('.pause')) {
    if (ui.querySelector('.ov.pause')) return; // menu déjà ouvert (Espace ou Entrée sur le bouton caché)
    setPause(!userPause);
    if (userPause && today && !parcoursOn) P.showPause(ui).then((c) => (c === 'restart' ? restartSummer() : setPause(false)));
  }
  if (b.matches('.fast')) { fast = !fast; b.classList.toggle('on', fast); }
  if (b.matches('.mute')) { audio.setMuted(!audio.muted); drawMute(); }
  if (b.matches('.drone')) { if (scene.flying) scene.land(); else if (!flightBlocked()) startFlight('survol'); }
});

// ---------- vue drone : bouton, vol automatique au plus une fois par 2 heures de jeu ; un toucher l'abrège ----------
let lastFlight = 0, flights = 0;
const flightBlocked = () => !today || parcoursOn || zoomWait || anims.zooming || panelOpen || userPause || tour.active || portrait.matches;
function startFlight(kind) {
  lastFlight = clock.minute; flights++;
  scene.fly(flightPath(kind, game.day));
}
const droneBtn = ctrl.querySelector('.drone');
function stepFlight() {
  droneBtn.hidden = !today || parcoursOn;
  droneBtn.classList.toggle('on', scene.flying);
  audio.drone(scene.flying);
  if (scene.flying) { if (flightBlocked()) scene.land(); return; } // plan rapproché, panneau, pause : retour à la vue de jeu
  if (today && autoFlightDue({ minute: clock.minute, lastFlight, zooming: zoomWait || anims.zooming, panelOpen: panelOpen || phone.isOpen,
    paused: userPause || portrait.matches, tourActive: tour.active, miniGame: false, parcours: parcoursOn, night }))
    startFlight(flightKind(flights));
}
canvas.addEventListener('pointerdown', () => scene.land());

// ---------- état de la boucle ----------
let game = null;          // GameState de la partie en cours (ou du parcours rapide)
let today = null;         // journée simulée : {morning, deliveryMinute, schedule, result}
let prevReport = null;    // bilan de la veille (animations)
let clock = { minute: 180, target: null, speed: 1, paused: false };
let resolveClock = null, zoomWait = false, panelOpen = false, night = false, parcoursOn = false, hudKey = null;
let flags = {}, panelSetOrder = null, warned = false;

/** Fait tourner l'horloge jusqu'à la minute visée. */
function runTo(target) {
  clock = { ...clock, target: Math.max(clock.minute, target) };
  return new Promise((r) => { resolveClock = r; });
}

function save(state) {
  if (parcoursOn) return; // le parcours rapide ne touche pas à la partie du joueur
  const r = saveGame(storage, state);
  if (!r.ok && !warned) { warned = true; P.saveWarning(ui); }
  else if (r.ok && !r.snapshot) console.warn(`Instantané du jour ${state.day} non sauvegardé`); // partie sauvegardée : pas de bandeau
}

// Nouvel été : instantanés de l'été précédent effacés.
function summer(state) {
  if (!parcoursOn) clearDays(storage);
  return state;
}

// Animations du jour, rejouées à l'identique (même tirage) après un changement de prix ;
// les plans rapprochés déjà passés ne sont pas rejoués.
function replan() {
  animRand = createRng(game.seed * 13 + game.day);
  anims.plan(game.day, planState(today, game), prevReport, today.result.timeline);
  for (const it of anims.items) if (it.zoom && it.zoomAt <= clock.minute) it.zoomed = true;
}

// Ardoise réglable : dès le jour 2, ou le jour 1 après le plan rapproché du maire (acquis pour la journée).
let slateOn = false;
const slateReady = () => (slateOn ||= slateOpen(game, anims.items, clock.minute, anims.zooming));

function refreshHud(force) {
  if (!today) return;
  const k = Math.floor(clock.minute * 2) * 2 + (slateReady() ? 1 : 0);
  if (!force && k === hudKey) return;
  hudKey = k;
  const l = liveView(today, game, clock.minute);
  hud.update({ ...l.state, slate: slateReady() }, l.report, clock.minute);
}

// n° 110 : plan rapproché de l'ardoise une seconde après le dernier toucher, ou quand l'ardoise se referme ;
// l'horloge s'arrête pendant le plan rapproché (frame).
const slateZoom = slateZoomer(() => { if (today && !parcoursOn) anims.zoom('slate', slateNow()); });
hud.onPriceStep((delta) => {
  if (!today || parcoursOn || !slateReady() || clock.minute >= TIMES.close) return;
  const r = priceStep(today, game, delta, clock.minute, slateZoom);
  if (r.day === today) return;
  today = r.day; game = r.state;
  replan();
  refreshHud(true);
});
const slateBtn = hud.el.querySelector('.slate-ctl .slate');
slateBtn.addEventListener('click', () => { if (!slateBtn.parentElement.classList.contains('open')) slateZoom.flush(); });
hud.el.querySelector('.bar').addEventListener('click', () => { flags.checkedStock = true; });

// ---------- image ----------
let last = 0;
document.addEventListener('visibilitychange', () => { last = 0; }); // retour d'arrière-plan : pas de bond
function frame(now) {
  const dt = last ? now - last : 0;
  last = now;
  clock.speed = night ? 6 : fast ? 4 : 1;
  clock.paused = userPause || zoomWait || panelOpen || tour.active || portrait.matches;
  const prev = clock.minute;
  clock = step(clock, dt);
  if (today) {
    const z = anims.update(clock.minute);
    if (z && !zoomWait) { zoomWait = true; z.then(() => { zoomWait = false; }); }
    if (today.result.timeline.some((e) => e.type === 'buy' && e.t > prev && e.t <= clock.minute)) audio.till();
    daySounds(prev, clock.minute, now);
    refreshHud(false);
  }
  stepToasts(now);
  stepSuggest();
  stepFlight();
  scene.draw(clock.minute);
  if (clock.reached && resolveClock) { const r = resolveClock; resolveClock = null; clock = { ...clock, target: null }; r(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- soirée ----------
const ordered = (o) => o.lemonsKg + o.sugarKg + o.iceKg + o.cups100 > 0;
// Dépense du soir faite sur la vue en direct (recette du jour comprise), reportée sur l'état de la partie
// (endDay ajoute ensuite la recette de toute la journée).
const spend = (view, after) => ({ ...after, stock: game.stock, money: round2(game.money - (view.money - after.money)) });
const checklist = (fresh) => phone.checklist(eveningChecklist(game, flags), fresh);

// intro (17 h) : conseil de Franz en bandeau quelques secondes (temps arrêté), puis la soirée ;
// le bouton du conseil touché pendant ce temps remplit la commande à l'ouverture.
let introAdvice = null;
async function evening(intro = false) {
  flags.heardBulletin = true;
  const adviceDay = game.day;
  if (intro) {
    introAdvice = {};
    await adviceIntro(adviseOrder(liveView(today, game, clock.minute).state),
      { phone, toasts, until, onApply: (order) => applyAdvice(order, adviceDay) });
  }
  const pending = introAdvice?.order;
  introAdvice = null;
  panelOpen = true;
  toasts.dismiss(); toastEl.hidden = true;
  phone.open(); // le conseil reste lisible à côté de la soirée
  const view = liveView(today, game, clock.minute).state;
  const r = await P.showEvening(ui, view, { news: eveningNews(game.seed, game.day).line, onReady: ({ setOrder }) => {
    panelSetOrder = setOrder;
    if (pending) setOrder(pending);
  } });
  panelSetOrder = null;
  game = spend(view, r.state);
  flags.validated = true; // soirée validée, même sans commande : pas de rappel à 17 h 45
  flags.checkedStock = true;
  flags.ordered = ordered(game.order);
  flags.choseAd = r.ads.length > 0 || flags.choseAd;
  checklist(false);
  if (flags.ordered) reorder.hidden = true;
  phone.close(); // la scène reste visible ; la liste et le conseil restent dans le téléphone
  panelOpen = false;
  ackOrder();
  announceSpecial(r.special);
}
// Accusé de réception du primeur (bandeau dès la fermeture du panneau).
function ackOrder() {
  const m = primeurAck(flags.ordered, game.day);
  if (m) phone.message(m.from, m.lines);
}

// Bouton du conseil de Franz (reçu le soir de adviceDay) : dans la soirée ouverte, il remplit la commande ;
// sinon il la passe (avant 18 h). Refusé hors de la soirée du jour et le dernier jour ; false si refusé.
function applyAdvice(order, adviceDay) {
  const why = today && !parcoursOn ? adviceRefusal(game, adviceDay, clock.minute) : 'Ce conseil n’est plus valable';
  if (why) { P.notice(ui, why); return false; }
  if (introAdvice) { introAdvice.order = order; return true; }
  if (panelSetOrder) { panelSetOrder(order); return true; }
  const view = liveView(today, game, clock.minute).state;
  const r = placeOrder(view, order);
  if (!r.ok) { P.notice(ui, 'Pas assez d’argent pour cette commande'); return false; }
  game = spend(view, r.state);
  flags.ordered = ordered(game.order);
  checklist(false);
  reorder.hidden = true;
  P.notice(ui, 'Commande passée pour demain');
  ackOrder();
  return true;
}
reorder.addEventListener('click', () => { if (!panelOpen && clock.minute < TIMES.orderClose) evening(); });

// ---------- journée ----------
function beginDay(state) {
  slateZoom.cancel();
  slateOn = false;
  const o = openDay(state);
  today = o.day; game = o.state;
  prevReport = game.history[game.history.length - 1] ?? null;
  scene.setDay(game.weather[game.day - 1], game.equipment.stand, game.day);
  clock = { ...clock, minute: 0, target: null };
  lastFlight = 0; flights = 0;
  resetDayB1();
  replan();
  refreshHud(true);
  helpBtn.hidden = parcoursOn;
  audio.jingle();
  audio.ambience(true);
  soundDay = true;
  if (prevReport?.bought?.includes('stand5') && !parcoursOn) setTimeout(() => audio.horn(), 2200); // arrivée du triporteur
}

async function playDay() {
  beginDay(game);
  const final = game.day >= DAYS; // pas de lendemain : ni liste, ni soirée
  flags = { heardBulletin: false, checkedStock: false, ordered: false, choseAd: false, validated: false };
  if (tourDue(game.day, parcoursOn)) { await runTo(2); refreshHud(true); await tour.start(); }
  await runTo(TIMES.checklist - 30);
  if (!final) postNews();
  await runTo(TIMES.checklist);
  if (!final) checklist(true);
  await runTo(TIMES.evening);
  if (!final) await evening(true);
  await runTo(TIMES.reminder);
  if (!final && orderReminderDue(clock.minute, flags.ordered, flags.validated)) { phone.vibrate(); reorder.hidden = false; }
  await runTo(TIMES.orderClose);
  reorder.hidden = true;
  await runTo(TIMES.close);
  night = true; // n° 100 : Camille plie le stand ; la nuit tombe
  await runTo(nightEnd(game.day));
  night = false;
  audio.ambience(false);
  soundDay = false; audio.rain(false);

  const before = game.messages.length;
  const c = withFranzNotes(game, closeDay(game, today.result));
  panelOpen = true;
  const report = c.state.history[c.state.history.length - 1];
  await P.showReport(ui, report, { comparison: specialComparison(c.state.history, report.day) });
  for (const m of c.state.messages.slice(before)) phone.message(m.from, m.text.split('
'));
  if (c.bankrupt) {
    const b = afterBankruptcy(await P.showBankruptcy(ui, c.reasons), c.state, storage);
    if (b.notice) P.notice(ui, b.notice, 6000);
    game = b.state;
    save(game);
  } else if (c.state.over === 'finished') {
    game = c.state;
    save(game);
    const score = finalScore(game), record = loadRecord(storage);
    saveRecord(storage, score);
    await P.showEnd(ui, score, record);
    game = summer(newSummer(game));
    save(game);
  } else {
    game = c.state;
    save(game);
    await P.showDateFlip(ui, game.day - 1, game.day);
  }
  panelOpen = false;
}

// ---------- événements, Jour spécial, actions suggérées (V2, B1) ----------
// Texte de l'ardoise : prix, ou prix barré et prix bradé un Jour spécial.
const slateNow = () => slateText(game.price, isSpecial(game, game.day) ? 'special' : null);

// 16 h : annonces des événements de demain (radio, journal, primeur, oncle Franz), avant la commande de 18 h.
function postNews() {
  for (const m of eveningNews(game.seed, game.day).messages) phone.message(m.from, m.lines);
}

// Jour spécial choisi le soir : Camille écrit l'annonce sur l'ardoise (plan rapproché), gardée jusqu'à la nuit ;
// décoché : l'ardoise reprend le prix.
let eveShown = false;
function announceSpecial(on) {
  if (on && !eveShown && !parcoursOn) {
    eveShown = true;
    anims.zoom('slate', slateText(game.price, 'eve')).then(() => anims.setEve(eveShown));
  } else if (!on && eveShown) { eveShown = false; anims.setEve(false); replan(); }
}

// Actions suggérées : bulle de Camille au plus une fois par heure de jeu (chacune une fois par jour) ;
// un toucher fait l'action (prix sur l'ardoise, commande du soir), sinon elle disparaît après 30 minutes de jeu.
const SUGGEST_MIN = 30;
const suggestEl = document.createElement('button');
suggestEl.type = 'button'; suggestEl.className = 'suggest'; suggestEl.hidden = true;
ui.appendChild(suggestEl);
let suggestion = null, lastSuggest = null, suggestMinute = -1;
const suggested = new Set();
function resetDayB1() {
  suggestion = null; lastSuggest = null; suggestMinute = -1; suggested.clear(); suggestEl.hidden = true;
  eveShown = false; anims.setEve(false);
}
function placeSuggest() {
  const q = scene.project([-1.3, 1.75, 4.3]), r = canvas.getBoundingClientRect(), u = ui.getBoundingClientRect();
  if (!q) return false;
  suggestEl.style.left = `${r.left - u.left + q[0] / 960 * r.width}px`;
  suggestEl.style.top = `${r.top - u.top + q[1] / 540 * r.height}px`;
  return true;
}
function stepSuggest() {
  const blocked = !today || parcoursOn || panelOpen || userPause || tour.active || zoomWait || anims.zooming || scene.flying
    || night || portrait.matches || clock.minute >= TIMES.close;
  if (suggestion && (blocked || clock.minute >= suggestion.until)) { suggestion = null; suggestEl.hidden = true; }
  if (blocked || suggestion) return;
  const m = Math.floor(clock.minute);
  if (m === suggestMinute) return;
  suggestMinute = m;
  const s = nextSuggestion(suggestionContext(today, game, m, lastSuggest));
  if (!s || suggested.has(s.id) || (s.action.type === 'price' && !slateReady())) return;
  suggested.add(s.id); lastSuggest = m;
  suggestion = { ...s, until: m + SUGGEST_MIN };
  suggestEl.textContent = s.text;
  suggestEl.hidden = !placeSuggest();
}
suggestEl.addEventListener('click', () => {
  const s = suggestion;
  suggestion = null; suggestEl.hidden = true;
  if (!s || !today || parcoursOn) return;
  if (s.action.type === 'price') {
    if (!slateReady() || clock.minute >= TIMES.close) return;
    for (const d of suggestionSteps(s.action.delta)) {
      const r = priceStep(today, game, d, clock.minute, slateZoom);
      if (r.day !== today) { today = r.day; game = r.state; }
    }
    replan();
    refreshHud(true);
  } else if (s.action.type === 'order') {
    if (!panelOpen && clock.minute >= TIMES.evening && clock.minute < TIMES.orderClose && game.day < DAYS) evening();
    else P.notice(ui, 'Ce soir, avant 18 h : commander plus pour demain.');
  }
});

// ---------- parcours rapide : profil expert, 10 s par jour, sans sauvegarde ----------
const PARCOURS_SCENE_MS = 7800; // + 2,2 s de bascule de date = 10 s par jour
async function parcours(seed, from) {
  parcoursOn = true;
  let s = initialState(seed);
  while (s.day < from) { // ?depuis=N : jours précédents calculés sans affichage (vérification de la fin)
    const o = openDay(s);
    const c = closeDay(PROFILES.expert(o.state), o.day.result);
    if (c.bankrupt || c.state.over) break;
    s = c.state;
  }
  P.notice(ui, 'Parcours rapide : 62 jours, 10 secondes chacun', 5000);
  for (;;) {
    beginDay(s);
    runTo(TIMES.close);
    await wait(PARCOURS_SCENE_MS); // début des animations du jour
    clock = { ...clock, target: null };
    resolveClock = null;
    s = game;
    if (s.day < DAYS) s = PROFILES.expert(s);
    const c = closeDay(s, today.result);
    s = c.state;
    if (c.bankrupt || s.over) break;
    await P.showDateFlip(ui, s.day - 1, s.day);
  }
  audio.ambience(false);
  soundDay = false; audio.rain(false);
  await P.showEnd(ui, finalScore(s), null, false); // pas de record dans le parcours rapide
  today = null; game = null; parcoursOn = false; helpBtn.hidden = true;
}

// ---------- démarrage ----------
const seedParam = Number(q.get('seed'));
const freshSeed = () => (Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 1 + Math.floor(Math.random() * 1e6));

// Partie sauvegardée valide et en cours, sinon nouvel été.
function resumeOrNew() {
  const saved = loadGame(storage);
  if (saved) {
    try {
      const s = importGame(JSON.stringify(saved));
      return s.over ? summer(newSummer(s)) : s;
    } catch { /* partie illisible : nouvel été */ }
  }
  return summer(initialState(freshSeed()));
}

// Écran titre : export et import de la partie sauvegardée, recommencer l'été.
function exportSave() {
  const saved = loadGame(storage);
  if (!saved) { P.notice(ui, 'Aucune partie à exporter'); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([exportGame(saved)], { type: 'application/json' }));
  a.download = 'citronnade-partie.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function importSave(file) {
  let s;
  try { s = importGame(await file.text()); } catch { P.notice(ui, 'Fichier de partie invalide'); return; }
  clearDays(storage);
  if (!saveGame(storage, s).ok) { P.notice(ui, 'La partie ne peut pas être sauvegardée sur cet appareil'); return; }
  P.notice(ui, `Partie importée : jour ${s.day}`);
}
async function newGame() {
  if (!await P.confirmBox(ui, 'Effacer la partie et recommencer l’été le 1er juillet ?')) return;
  if (resetGame(storage, freshSeed())) P.notice(ui, 'Nouvel été prêt');
  else P.notice(ui, 'La partie ne peut pas être sauvegardée sur cet appareil');
}
// Remise à zéro en cours de partie : nouvel été sauvegardé, puis retour à l'écran titre (rechargement de la page).
function restartSummer() {
  if (!resetGame(storage, freshSeed())) { P.notice(ui, 'La partie ne peut pas être effacée sur cet appareil'); setPause(false); return; }
  location.reload();
}

async function title() {
  const p = P.showTitle(ui, loadRecord(storage), { onExport: exportSave, onImport: importSave, onNew: newGame });
  let quick = false;
  if (q.get('parcours') === '1') { // bouton réservé du parcours rapide
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn parcours-btn'; b.textContent = 'Parcours rapide';
    b.addEventListener('click', () => { quick = true; });
    ui.querySelector('.ov.title').appendChild(b);
  }
  await p;
  return quick;
}

async function start() {
  for (;;) {
    if (await title()) { await parcours(freshSeed(), Math.min(DAYS, Math.max(1, Number(q.get('depuis')) || 1))); continue; }
    game = resumeOrNew();
    save(game);
    for (;;) await playDay();
  }
}

// accès en lecture pour les vérifications (console, navigateur piloté)
globalThis.citronnade = { get state() { return game; }, get today() { return today; }, get minute() { return clock.minute; } };
start();
