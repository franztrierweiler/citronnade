// Boucle de jeu : titre → matin → journée → 16 h 30 liste du soir → 17 h soirée (temps en pause) → vente jusqu'à 21 h
// → nuit (stand plié) → bilan → faillite éventuelle → sauvegarde → bascule de date ; après le 31 août, magazine et record.
// Parcours rapide : ?parcours=1 (bouton sur l'écran titre), &depuis=N pour n'en voir que la fin. Partie neuve : ?seed=N impose la graine.
// Règles dans src/sim/ ; enchaînement d'une journée dans src/flow.js ; horloge dans src/clock.js.
import { readTime, frenchSpacesLive } from './lecture.js';
import { createScene } from './render/scene.js';
import { standGear } from './render/stands.js';
import { createAnims, MINI_WALK } from './render/anims.js';
import { VIGNETTE_BOX } from './render/anims-art.js';
import { initialState, newSummer, finalScore, placeOrder } from './sim/game.js';
import { adviseOrder, eveningChecklist, orderReminderDue } from './sim/advisor.js';
import { decideEvening } from './sim/strategies.js';
import { createRng } from './sim/rng.js';
import { DAYS, dateOfDay } from './sim/calendar.js';
import { saveGame, loadGame, loadRecord, saveRecord, importGame, exportGame, clearDays, resetGame } from './save.js';
import { createHud, slotAt, icon } from './ui/hud.js';
import { createPhone } from './ui/phone.js';
import * as P from './ui/panels.js';
import { createAudio, gapLimiter } from './audio.js';
import { step, nightEnd, TIMES, clockSpeed } from './clock.js';
import { openDay, closeDay, liveView, planState, slateZoomer, priceStep, slateOpen, slateNow as slateTextOf, adviceRefusal, afterBankruptcy, resimulate } from './flow.js';
import { createToastQueue, toastText, toastLines, notifHtml, adviceIntro, primeurAck } from './ui/toasts.js';
import { showCarnet } from './ui/carnet.js';
import { showBI } from './ui/bi.js';
import { franzEveningNotes } from './ui/franz.js';
import { eventsOn, closingMinute } from './sim/events.js';
import { resolutionQuery } from './render/dpr.js';
import { createTour, tourDue, slateTourDue } from './ui/tour.js';
import { noFly } from './sim/drone.js';
import { flightPath, autoFlightDue, flightKind, yieldToEvent, EVENT_QUIET, serveFlightDue } from './render/drone-view.js';
import { soundRegistered, flightRegistered, nextFlightAt, uiRegistered, nightEndRegistered, nightSpeedRegistered } from './render/registry.js';
import { eveningNews, suggestionContext, suggestionSteps } from './flow.js';
import { nextSuggestion } from './sim/suggest.js';
import { specialComparison } from './sim/special.js';
import { slateText } from './render/anims.js';
import { invitationFor, miniSession, miniOutcome, vignetteInvite, BIG_GAMES, MINI_MINUTES, INVITES } from './sim/grey.js';
import { showScrooble } from './games/scrooble-ui.js';
import { showFamilles } from './games/familles-ui.js';
import { showMorpion } from './games/morpion-ui.js';
import { galleryDay, galleryFlight } from './galerie.js';
import { createGalleryButton, askCode, showGallery, createSceneBar } from './ui/galerie.js';
import { planDay } from './render/anims.js';

const q = new URLSearchParams(location.search), ui = document.getElementById('ui');
frenchSpacesLive(document.body); // espaces insécables avant ! ? : ; » et après « dans tous les textes de l'interface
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
  // hauteur visible réelle (mobile : barre d'adresse, clavier) pour le cadre 16:9 de la scène
  const vv = globalThis.visualViewport;
  document.documentElement.style.setProperty('--vh', `${(vv ? vv.height : innerHeight) / 100}px`);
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
globalThis.visualViewport?.addEventListener('resize', fit); // Chrome Android : la barre d'adresse apparaît ou disparaît
let animRand = createRng(1); // tirages des animations, rejoués à l'identique pour un jour donné (replanification)
const anims = createAnims(scene, () => animRand());
// sons des animations : ceux d'audio.js (motos des motards), sinon ceux des modules du registre (sounds)
anims.onSound = (k) => (typeof audio[k] === 'function' ? audio[k]() : audio.custom(soundRegistered(k)));
const audio = createAudio();
addEventListener('pointerdown', () => audio.unlock(), true);
const hud = createHud(ui);
const phone = createPhone(ui);
phone.setStamp(() => (game ? { day: game.day, minute: clock.minute } : null)); // date et heure des messages

// ---------- arrivée d'un message : bip, bandeau sous le bandeau d'état, Camille regarde son téléphone (n° 111) ----------
const TOAST_MS = readTime(4000); // bandeaux : facteur de lecture (src/lecture.js)
const toasts = createToastQueue(TOAST_MS);
const toastEl = document.createElement('button');
toastEl.type = 'button'; toastEl.className = 'toast'; toastEl.hidden = true;
ui.appendChild(toastEl);
toastEl.addEventListener('click', () => { toasts.dismiss(); toastEl.hidden = true; phone.open(); });
// Tout message attend la fermeture des panneaux ; téléphone ouvert au moment de l'afficher : bip et geste sans bandeau.
phone.onMessage((from, lines) => toasts.push({ from, text: toastText(lines), lines: toastLines(lines) }));
function stepToasts(now) {
  const s = toasts.step(now, panelOpen || modHold || zoomWait || tour.active || userPause || mini?.phase === 'play' || galleryOn);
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
const tour = createTour(ui, {
  phone: () => { if (phone.isOpen) return () => {}; phone.open(); return () => phone.close(); },
  suggest: () => { // bulle d'exemple près de Camille, le temps de l'étape
    if (!suggestEl.hidden || !placeSuggest()) return () => {};
    suggestEl.textContent = 'Bientôt plus de gobelets : commande !'; suggestEl.hidden = false;
    return () => { suggestEl.hidden = true; };
  },
});
const helpBtn = document.createElement('button');
helpBtn.type = 'button'; helpBtn.className = 'help-btn'; helpBtn.textContent = '?'; helpBtn.setAttribute('aria-label', 'Explications');
helpBtn.hidden = true; // seulement pendant une journée du joueur (ni écran titre, ni parcours rapide)
hud.el.appendChild(helpBtn);
helpBtn.addEventListener('click', () => { if (today && !galleryOn) { refreshHud(true); tour.start('day'); } });

// ---------- B2 : carnet et Business Intelligence (barre dépliée), horloge arrêtée pendant ces panneaux ;
// bruitages de la journée ; messages du soir de l'oncle Franz (défis réussis, commentaire d'un graphe) ----------
hud.onTool(async (kind) => {
  if (!game || !today || parcoursOn || galleryOn || panelOpen || modHold || tour.active || userPause) return;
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
    if (userPause && today && !parcoursOn && !galleryOn) P.showPause(ui).then((c) => (c === 'restart' ? restartSummer() : setPause(false)));
  }
  if (b.matches('.fast')) { fast = !fast; b.classList.toggle('on', fast); }
  if (b.matches('.mute')) { audio.setMuted(!audio.muted); drawMute(); }
  if (b.matches('.drone')) { if (scene.flying) scene.land(); else if (!flightBlocked()) startFlight(flights % 2 ? 'est' : 'survol'); } // survols de l'ouest et de l'est en alternance
});

// ---------- vue drone : bouton, vol automatique au plus une fois par 2 heures de jeu ; un toucher l'abrège ----------
// vol d'événement (module du registre) : horloge à ×1 pendant le vol (clockSpeed) ; il efface un vol automatique en cours,
// et aucun vol automatique ne part dans les EVENT_QUIET minutes qui le précèdent
let lastFlight = 0, flights = 0, served = 0, eventFlight = false, flewBefore = false; // lastFlight : minute du départ, puis de la fin du dernier vol
const flightBlocked = () => !today || parcoursOn || zoomWait || anims.zooming || panelOpen || modHold || userPause || tour.active || portrait.matches || miniBusy();
function startFlight(kind) {
  lastFlight = clock.minute; flights++;
  scene.fly(flightPath(kind, game.day, kind === 'camille' ? { focus: rideFocus, bubbles: !!rideNow() } : {})); // plan rapproché : suit Camille (tour en skate)
}
function startEventFlight(path) { lastFlight = clock.minute; flights++; eventFlight = true; scene.fly(path); }
const droneBtn = ctrl.querySelector('.drone');
function stepFlight() {
  const grounded = !!game && noFly(game.day); // écran titre : pas encore de partie ; 13 et 14 juillet : aucun drone, ni vue drone ni vol automatique (src/sim/drone.js)
  droneBtn.hidden = !today || parcoursOn || grounded;
  if (grounded) { if (scene.flying) scene.land(); audio.drone(false); return; }
  droneBtn.classList.toggle('on', scene.flying);
  audio.drone(scene.flying);
  const canEvent = today && !flightBlocked() && !phone.isOpen;
  if (scene.flying) {
    flewBefore = true;
    if (flightBlocked()) scene.land(); // plan rapproché, panneau, pause : retour à la vue de jeu
    else if (yieldToEvent({ flying: true, eventFlight, eventNow: canEvent && nextFlightAt(anims.items, clock.minute, game.day, 0.5) !== null })) { scene.land(); eventFlight = true; } // retour express à ×1, puis le vol de l’événement
    return;
  }
  if (flewBefore) { flewBefore = false; lastFlight = clock.minute; } // deux heures de jeu comptées depuis la fin du vol (en ×4, un survol dure près de deux heures)
  eventFlight = false;
  const asked = canEvent ? flightRegistered(anims.items, clock.minute, game.day) : null; // événement d'un module
  const nextEvent = today && clock.minute - lastFlight >= AUTO_EVERY ? nextFlightAt(anims.items, clock.minute, game.day, EVENT_QUIET) : null;
  if (asked) startEventFlight(asked);
  else if (today && autoFlightDue({ minute: clock.minute, lastFlight, zooming: zoomWait || anims.zooming, panelOpen: panelOpen || phone.isOpen, nextEvent,
    paused: userPause || portrait.matches, tourActive: tour.active, miniGame: miniBusy(), parcours: parcoursOn, night: night || clock.minute >= TIMES.close }))
    startFlight(rideNow() ? 'camille' : flightKind(flights)); // pendant un tour en skate : plan rapproché sur Camille
  else if (rideFlightDue()) startFlight('camille');
  else if (today && serveFlightDue({ minute: clock.minute, lastFlight, served, timeline: today.result.timeline, close: TIMES.close, riding: !!rideNow(), night,
    blocked: flightBlocked() || phone.isOpen || nextFlightAt(anims.items, clock.minute, game.day, EVENT_QUIET) !== null })) { served++; startFlight('camille'); } // Camille au service, vu de près
}
canvas.addEventListener('pointerdown', () => scene.land());

// ---------- état de la boucle ----------
let game = null;          // GameState de la partie en cours (ou du parcours rapide)
let today = null;         // journée simulée : {morning, deliveryMinute, schedule, result}
let prevReport = null;    // bilan de la veille (animations)
let clock = { minute: 180, target: null, speed: 1, paused: false };
let resolveClock = null, zoomWait = false, panelOpen = false, modHold = false, night = false, parcoursOn = false, galleryOn = false, hudKey = null;
let flags = {}, panelSetOrder = null, warned = false;
/** Fermeture du stand du jour : 21 h, 23 h le 14 juillet (vente pendant la retraite aux flambeaux et le feu d'artifice). */
const closeMin = () => (game ? closingMinute(game.seed, game.day) : TIMES.close);

// éléments d'interface des modules du registre (registry.js, ui(hooks)) : points d'accroche
// busy() : un panneau, une question, les explications, un plan rapproché, la pause ou la nuit occupent l'écran ;
// hold(on) : horloge arrêtée pendant un panneau de module (journal du matin, src/ui/journal-view.js)
uiRegistered({ root: ui, ctrl, scene, audio, anims, phone, game: () => game, today: () => today, minute: () => clock.minute,
  fly: (path) => { if (!today || flightBlocked() || phone.isOpen || scene.flying) return false; startEventFlight(path); return true; },
  parcours: () => parcoursOn, gallery: () => galleryOn, flying: () => scene.flying, hold: (on) => { modHold = !!on; },
  busy: () => !today || flightBlocked() || panelOpen || modHold || zoomWait || anims.zooming || tour.active || userPause || asking || mini?.phase === 'play' || night
    || portrait.matches || phone.isOpen || phone.expressOpen || !!ui.querySelector('.ov:not(.journal)') }); // busy : pas d'image plein écran (une du journal, gros plans de closeups.js)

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
// Jour 1 : explications de l'ardoise dès qu'elle s'ouvre (après le maire), horloge arrêtée pendant la série.
let slateTourShown = false;
function stepSlateTour() {
  if (!today || tour.active || zoomWait || anims.zooming || panelOpen || modHold || asking || mini?.phase === 'play' || userPause || night) return;
  if (!slateTourDue(game.day, parcoursOn || galleryOn, slateReady(), slateTourShown)) return;
  slateTourShown = true;
  refreshHud(true); // ardoise visible avant la bulle
  tour.start('slate');
}

// statut de la commande de demain, sous la jauge du palier : passée (date de livraison), à passer avant 18 h, ou rien à faire
const orderStatus = document.createElement('div');
orderStatus.className = 'order-status'; orderStatus.hidden = true;
hud.el.appendChild(orderStatus);
function refreshOrderStatus() {
  const show = !!today && !!game && !parcoursOn && !galleryOn && game.day < DAYS;
  let text = '', cls = '';
  if (show) {
    const d = dateOfDay(game.day + 1), dd = String(d.date).padStart(2, '0'), mm = String(d.month).padStart(2, '0');
    if (ordered(game.order)) { text = `Commande passée pour le ${dd}/${mm}/27`; cls = 'ok'; }
    else if (clock.minute >= TIMES.checklist && clock.minute < TIMES.orderClose) { text = 'Commande à passer avant 18 h'; cls = 'todo'; }
    else if (clock.minute >= TIMES.orderClose) { text = `Pas de commande pour le ${dd}/${mm}/27`; cls = 'none'; }
  }
  const html = text ? `${icon('lemon')}<span>${text}</span>` : '';
  if (orderStatus.dataset.html !== html) { orderStatus.dataset.html = html; orderStatus.innerHTML = html; orderStatus.className = `order-status ${cls}`; }
  orderStatus.hidden = !text;
}
function refreshHud(force) {
  refreshOrderStatus();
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
  if (!today || parcoursOn || galleryOn || !slateReady() || clock.minute >= closeMin()) return;
  const r = priceStep(today, game, delta, clock.minute, slateZoom);
  if (r.day === today) return;
  today = r.day; game = r.state;
  replan();
  refreshHud(true);
});
const slateCtl = hud.el.querySelector('.slate-ctl'); // fermeture du réglage du prix : plan rapproché de l'ardoise sans attendre
for (const b of [slateCtl.querySelector('.slate'), hud.el.querySelector('.status')]) b.addEventListener('click', () => { if (!slateCtl.hidden && !slateCtl.classList.contains('open')) slateZoom.flush(); });
hud.el.querySelector('.bar').addEventListener('click', () => { flags.checkedStock = true; });

// ---------- image ----------
let last = 0;
const slowest = (a, b) => (a === null ? b : b === null ? a : Math.min(a, b));
document.addEventListener('visibilitychange', () => { last = 0; }); // retour d'arrière-plan : pas de bond
function frame(now) {
  const dt = last ? now - last : 0;
  last = now;
  // 14 juillet : flambeaux et feu d'artifice ralentis, stand encore ouvert (journée) ou plié (nuit)
  // départ du soir (n° 100) : temps normal pendant que Camille range et s'en va avec sa remorque (gestes doux)
  const slowNight = game && (night || clock.minute >= TIMES.close) ? slowest(nightSpeedRegistered(game.day, clock.minute), anims.departSpeed(clock.minute)) : null;
  clock.speed = clockSpeed({ night, slowNight, fast, mini: !!mini, eventFlight: eventFlight && scene.flying }); // ×4 hors mini-jeu et vol d'événement
  clock.paused = userPause || zoomWait || panelOpen || modHold || tour.active || portrait.matches || asking || mini?.phase === 'play' || phone.expressOpen
    || !!suggestion; // Camille pose une question : l'horloge attend la réponse (Oui, variante, Non)
  const prev = clock.minute;
  clock = step(clock, dt);
  stepMini(dt);
  stepVignetteTap();
  if (today) {
    const z = anims.update(clock.minute);
    if (z && !zoomWait) { zoomWait = true; z.then(() => { zoomWait = false; }); }
    if (today.result.timeline.some((e) => e.type === 'buy' && e.t > prev && e.t <= clock.minute)) audio.till();
    daySounds(prev, clock.minute, now);
    refreshHud(false);
    stepSlateTour();
  }
  stepToasts(now);
  scene.setQuiet(!suggestEl.hidden || !!document.querySelector(".ov.confirm")); // Camille pose une question : les autres bulles se taisent
  stepSuggest();
  stepExpress();
  stepFlight();
  stepGalleryBtn();
  scene.draw(clock.minute);
  if (clock.reached && resolveClock) { const r = resolveClock; resolveClock = null; clock = { ...clock, target: null }; r(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- jours gris : invitations et mini-jeux (Scrooble, 7 familles, morpion) ----------
// L'invitation arrive à son heure (message, ou l'enfant sous l'auvent) ; horloge arrêtée pendant la question.
// Scrooble et 7 familles : Camille part (MINI_WALK minutes), stand fermé, partie (horloge poussée par les tours), retour.
// Morpion : stand ouvert, partie à l'ardoise ; le prochain client l'interrompt ; la famille de l'enfant achète 3 verres.
let invite = null, mini = null, asking = false;
const miniBusy = () => asking || !!mini;
const cardsSound = gapLimiter(3000); // 7 familles : au plus un son de cartes toutes les 3 s réelles
const MINI_RATE = 45; // minutes de jeu par seconde réelle quand un tour pousse l'horloge
const miniBar = document.createElement('div');
miniBar.className = 'mini-bar'; miniBar.hidden = true;
miniBar.innerHTML = '<span class="mini-clock"></span><span class="mini-msg" hidden></span><button type="button" class="btn mini-stop" hidden>Rouvrir le stand</button>';
ui.appendChild(miniBar);
miniBar.querySelector('.mini-stop').addEventListener('click', () => mini?.promise?.close());
const clockText = (m) => `${9 + Math.floor(m / 60)} h ${String(Math.floor(m % 60)).padStart(2, '0')}`;
const SHOW = { scrooble: showScrooble, familles: showFamilles, morpion: showMorpion };
const ASK = {
  scrooble: 'Les voisins d’en face t’invitent au Scrooble. Ton stand sera fermé pendant la partie.',
  familles: 'La famille de la cabine voisine t’invite aux 7 familles. Ton stand sera fermé pendant la partie.',
  morpion: 'Un enfant s’abrite de la pluie sous ton auvent : « On fait un morpion sur ton ardoise ? »',
};

// changement en cours de journée (fermeture, visites) : journée resimulée depuis le matin, animations replanifiées
function changeDay(change) {
  const r = resimulate(today, game, clock.minute, change);
  today = r.day; game = r.state;
  replan();
  refreshHud(true);
}

async function offer(inv) {
  asking = true;
  const kind = inv.game;
  if (kind === 'morpion') anims.mini({ kind, ask: true, from: clock.minute });
  else phone.message(inv.from, inv.lines);
  await wait(1500); // le message (ou la question de l'enfant) d'abord
  const yes = await P.confirmBox(ui, ASK[kind], kind === 'morpion' ? 'D’accord !' : 'J’y vais !', 'Non merci');
  asking = false;
  if (!today) return;
  game = { ...game, invites: [...(game.invites ?? []), { day: game.day, game: kind, accepted: yes }] };
  if (!yes) { anims.mini(null); return; }
  const from = clock.minute;
  mini = { kind, from, phase: 'walk', pending: 0, promise: null, until: null, closedFrom: null,
    session: miniSession(kind, from, { slots: game.weather[game.day - 1].slots, timeline: today.result.timeline }) };
  if (kind === 'morpion') { openGame(); return; }
  mini.closedFrom = Math.floor(from) + 1; // stand fermé dès le départ de Camille, jusqu'à son retour (prévu, puis réel)
  changeDay({ closed: { from: mini.closedFrom, to: Math.min(closeMin(), mini.closedFrom + 2 * MINI_WALK + MINI_MINUTES[kind]) } });
  anims.mini({ kind, from, back: null });
}

function openGame() {
  const kind = mini.kind, session = mini.session;
  mini.phase = 'play';
  if (kind === 'morpion') anims.mini({ kind, from: clock.minute, to: null });
  miniBar.className = `mini-bar ${kind}`; miniBar.hidden = false;
  miniBar.querySelector('.mini-msg').hidden = true; miniBar.querySelector('.mini-stop').hidden = true;
  const onTurn = (a, b) => {
    if (mini?.session !== session) return;
    mini.pending += session.turn(kind === 'scrooble' ? { turn: a } : kind === 'familles' ? { turns: a, posed: b } : { turns: a });
    if (kind === 'morpion') audio.chalk(); else if (kind === 'familles' && cardsSound(performance.now())) audio.cards();
  };
  const p = SHOW[kind](ui, { seed: game.seed * 100 + game.day, onTurn });
  mini.promise = p;
  p.then((r) => { if (mini?.session === session) endGame(r); });
}

function endGame(r) {
  const kind = mini.kind, now = clock.minute;
  mini.session.end(); mini.phase = 'back'; mini.pending = 0;
  miniBar.hidden = true;
  const out = miniOutcome(kind, r);
  if (out.cheer) audio.cheer();
  if (BIG_GAMES.includes(kind)) {
    if (out.loyal) game = { ...game, loyal: [...(game.loyal ?? []), { who: kind, used: false }] }; // clients fidèles au prochain beau jour
    const back = Math.max(now, mini.from + MINI_WALK);
    changeDay({ closed: { from: mini.closedFrom, to: Math.min(closeMin(), Math.floor(back) + MINI_WALK + 1) } });
    anims.mini({ kind, from: mini.from, back });
    mini.until = back + MINI_WALK;
  } else {
    if (out.visit && now < closeMin() - 3) changeDay({ visits: [{ t: Math.floor(now) + 2, qty: 3, who: 'morpion' }] });
    anims.mini({ kind, from: mini.from, to: now, result: out.result });
    mini.until = now + 6; // l'enfant lève les bras ou dit au revoir, puis Camille réécrit son prix
  }
}

function finishMini() {
  const kind = mini.kind;
  mini = null;
  anims.mini(null);
  if (kind === 'morpion' && !night && slateReady()) anims.zoom('slate', slateNow()); // Jour spécial : prix barré et prix bradé
}

// à chaque image : invitation à son heure ; partie : horloge poussée par les tours, éclaircie, client ; retour de Camille
const DT_CAP = 100;
function stepMini(dt) {
  if (!today || parcoursOn) return;
  // invitation différée pendant une livraison express (formulaire ouvert, camion en route ou à quai)
  if (invite && !invite.sent && !mini && !asking && clock.minute >= invite.at && clock.minute < TIMES.checklist
    && !panelOpen && !modHold && !zoomWait && !anims.zooming && !tour.active && !userPause && !night
    && !phone.expressOpen && !expressOnRoad(today, clock.minute, EXPRESS_AWAY)) {
    invite.sent = true;
    offer(invite);
  }
  if (!mini) return;
  if (mini.phase === 'walk' && clock.minute >= mini.from + MINI_WALK) openGame();
  else if (mini.phase === 'play') {
    if (mini.pending > 0 && clock.target !== null && clock.minute < clock.target && !userPause && !portrait.matches) {
      const inc = Math.min(mini.pending, Math.min(DT_CAP, dt) / 1000 * MINI_RATE, clock.target - clock.minute);
      mini.pending -= inc;
      clock = { ...clock, minute: clock.minute + inc, reached: clock.minute + inc >= clock.target };
    }
    for (const e of mini.session.tick(clock.minute)) {
      if (e === 'client') { mini.promise.interrupt?.(); P.notice(ui, 'Un client arrive : la partie s’arrête !'); }
      if (e === 'clearing') { // éclaircie : Camille peut arrêter pour rouvrir le stand
        audio.beep();
        const msg = miniBar.querySelector('.mini-msg');
        msg.textContent = 'Mamie : « Le soleil revient sur la digue ! »'; msg.hidden = false;
        miniBar.querySelector('.mini-stop').hidden = false;
      }
    }
    miniBar.querySelector('.mini-clock').textContent = clockText(clock.minute);
  } else if (mini.phase === 'back' && clock.minute >= mini.until) finishMini();
}

// Vignette des fenêtres d'en face (n° 260 à 262) : un toucher ouvre l'invitation du jour, ou le jeu du dessin.
// Zone DOM posée sur l'encadré du canevas (halo, « Touche pour jouer ») ; pas pendant un panneau, la pause, un vol ou les explications.
const vignetteTap = document.createElement('button');
vignetteTap.type = 'button'; vignetteTap.className = 'vignette-tap'; vignetteTap.hidden = true;
vignetteTap.setAttribute('aria-label', 'Jouer avec les voisins');
vignetteTap.innerHTML = '<span>Touche pour jouer</span>';
ui.appendChild(vignetteTap);
function vignetteOffer() {
  const v = anims.vignette;
  if (!v || !today || !game || parcoursOn || galleryOn || mini || asking || panelOpen || modHold || zoomWait || anims.zooming || tour.active
    || userPause || night || scene.flying || portrait.matches || phone.expressOpen || clock.minute >= TIMES.checklist
    || expressOnRoad(today, clock.minute, EXPRESS_AWAY)) return null;
  return vignetteInvite(v.kind, { day: game.day, invite, invites: game.invites });
}
function stepVignetteTap() {
  const inv = vignetteOffer();
  vignetteTap.hidden = !inv;
  if (!inv) return;
  const r = canvas.getBoundingClientRect(), u = ui.getBoundingClientRect(), k = r.width / 960;
  vignetteTap.style.left = `${r.left - u.left + VIGNETTE_BOX.x * k}px`;
  vignetteTap.style.top = `${r.top - u.top + VIGNETTE_BOX.y * k}px`;
  vignetteTap.style.width = `${VIGNETTE_BOX.w * k}px`;
  vignetteTap.style.height = `${VIGNETTE_BOX.h * k}px`;
}
vignetteTap.addEventListener('click', () => {
  const inv = vignetteOffer();
  vignetteTap.hidden = true;
  if (!inv) return;
  if (inv === invite) invite.sent = true; // l'invitation prévue ne revient pas plus tard
  offer({ ...inv, sent: true });
});

// la soirée attend la fin ou l'arrêt de la partie (et la réponse à une invitation)
const miniPlayed = () => until(() => !asking && (!mini || mini.phase === 'back'));
// 21 h : partie fermée, Camille revient aussitôt
async function closeMini() {
  if (mini?.phase === 'play') { mini.promise.close(); await wait(0); }
  if (mini) finishMini();
}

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
    eveningHelp(); // « ? » du soir ; premier soir : explications d'office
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
// « ? » de la soirée : rejoue la série du soir ; le premier soir (aide « explications »), elle démarre d'elle-même.
function eveningHelp() {
  if (parcoursOn) return;
  const sheet = ui.querySelector('.ov.evening .sheet');
  if (!sheet) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'help-btn ev-help'; b.textContent = '?'; b.setAttribute('aria-label', 'Explications');
  b.addEventListener('click', () => tour.start('evening'));
  sheet.appendChild(b);
  if (tourDue(game.day, parcoursOn)) tour.start('evening');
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
  if (introAdvice) { introAdvice.order = order; return 'filled'; }
  if (panelSetOrder) { panelSetOrder(order); return 'filled'; }
  const view = liveView(today, game, clock.minute).state;
  const r = placeOrder(view, order);
  if (!r.ok) { P.notice(ui, 'Pas assez d’argent pour cette commande'); return false; }
  game = spend(view, r.state);
  flags.ordered = ordered(game.order);
  checklist(false);
  reorder.hidden = true;
  P.notice(ui, 'Commande passée pour demain');
  ackOrder();
  return 'placed';
}
reorder.addEventListener('click', () => { if (!panelOpen && clock.minute < TIMES.orderClose) evening(); });

// ---------- journée ----------
function beginDay(state) {
  slateZoom.cancel();
  slateOn = false; slateTourShown = false;
  const o = openDay(state);
  today = o.day; game = o.state;
  prevReport = game.history[game.history.length - 1] ?? null;
  scene.setDay(game.weather[game.day - 1], standGear(game), game.day, game.seed);
  clock = { ...clock, minute: 0, target: null };
  lastFlight = 0; flights = 0; served = 0; flewBefore = false; eventFlight = false;
  resetDayB1();
  invite = parcoursOn || galleryOn ? null : invitationFor(game, game.day); mini = null; anims.mini(null); miniBar.hidden = true;
  setupRides(); // animations du jour et tours en skate (replan compris)
  refreshHud(true);
  helpBtn.hidden = parcoursOn || galleryOn;
  audio.jingle();
  audio.ambience(true);
  soundDay = true;
  if (prevReport?.bought?.includes('stand5') && !parcoursOn && !galleryOn) setTimeout(() => audio.horn(), 2200); // arrivée du triporteur
}

async function playDay() {
  beginDay(game);
  const final = game.day >= DAYS; // pas de lendemain : ni liste, ni soirée
  flags = { heardBulletin: false, checkedStock: false, ordered: false, choseAd: false, validated: false };
  if (tourDue(game.day, parcoursOn)) { await runTo(2); refreshHud(true); await tour.start('day'); }
  await runTo(TIMES.checklist - 30);
  if (!final) postNews();
  await runTo(TIMES.checklist);
  if (!final) miniPlayed().then(() => checklist(true)); // liste du soir après la partie en cours (rien par-dessus le mini-jeu)
  await runTo(TIMES.evening);
  await miniPlayed(); // la soirée attend la fin ou l'arrêt du mini-jeu
  if (!final) await evening(true);
  await runTo(TIMES.reminder);
  if (!final && orderReminderDue(clock.minute, flags.ordered, flags.validated)) { phone.vibrate(); reorder.hidden = false; }
  await runTo(TIMES.orderClose);
  reorder.hidden = true;
  await runTo(closeMin()); // 21 h ; 23 h le 14 juillet, stand ouvert pendant les flambeaux et le feu d'artifice
  await closeMini(); // fermeture : le mini-jeu encore ouvert est fermé
  night = true; // n° 100 : Camille plie le stand ; la nuit tombe
  await runTo(nightEndRegistered(game.day, nightEnd(game.day, closeMin()))); // 14 juillet : jusqu'à 23 h (modules du registre)
  night = false;
  audio.ambience(false);
  soundDay = false; audio.rain(false);

  const before = game.messages.length;
  const c = withFranzNotes(game, closeDay(game, today.result));
  panelOpen = true;
  const report = c.state.history[c.state.history.length - 1];
  await P.showReport(ui, report, { comparison: specialComparison(c.state.history, report.day) });
  for (const m of c.state.messages.slice(before)) phone.message(m.from, m.text.split('\n'));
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
const slateNow = () => slateTextOf(game);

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
const suggestEl = document.createElement('div'); // question de Camille : texte et boutons de réponse (Oui, variante, Non)
suggestEl.className = 'suggest'; suggestEl.hidden = true;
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
  const blocked = !today || parcoursOn || galleryOn || panelOpen || userPause || tour.active || zoomWait || anims.zooming || scene.flying
    || !!rideNow() || night || portrait.matches || clock.minute >= TIMES.close;
  if (suggestion && (blocked || clock.minute >= suggestion.until)) { suggestion = null; suggestEl.hidden = true; }
  if (blocked || suggestion) return;
  const m = Math.floor(clock.minute);
  if (m === suggestMinute) return;
  suggestMinute = m;
  const s = nextSuggestion({ ...suggestionContext(today, game, m, lastSuggest), skip: suggested });
  if (!s || suggested.has(s.id) || (s.action.type === 'price' && !slateReady())) return;
  suggested.add(s.id); lastSuggest = m;
  suggestion = { ...s, until: m + SUGGEST_MIN };
  suggestEl.innerHTML = '';
  const q = document.createElement('span'); q.className = 'sq'; q.textContent = s.text;
  const row = document.createElement('span'); row.className = 'choices';
  for (const c of s.choices ?? [{ label: 'Oui', action: s.action }, { label: 'Non', action: { type: 'none' } }]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = c.label;
    if (c.action.type === 'none') b.className = 'no';
    b.addEventListener('click', (e) => { e.stopPropagation(); answerSuggest(c.action); });
    row.appendChild(b);
  }
  suggestEl.append(q, row);
  suggestEl.hidden = !placeSuggest();
}
/** Réponse à la question de Camille : action du bouton choisi (prix, livraison express, commande du soir, ou rien). */
function answerSuggest(action) {
  const s = suggestion;
  suggestion = null; suggestEl.hidden = true;
  if (!s || !today || parcoursOn || action.type === 'none') return;
  if (action.type === 'express') {
    if (expressOffer() && !miniBusy()) phone.openExpress(action.preset);
    else P.notice(ui, 'Plus de livraison express aujourd’hui : commande ce soir, avant 18 h.');
    return;
  }
  if (action.type === 'evening') {
    if (!panelOpen && clock.minute >= TIMES.evening && clock.minute < TIMES.orderClose && game.day < DAYS) evening();
    else P.notice(ui, 'D’accord : je commanderai plus ce soir, avant 18 h.');
    return;
  }
  if (action.type === 'price') {
    if (!slateReady() || clock.minute >= closeMin()) return;
    for (const d of suggestionSteps(action.delta)) {
      const r = priceStep(today, game, d, clock.minute, slateZoom);
      if (r.day !== today) { today = r.day; game = r.state; }
    }
    replan();
    refreshHud(true);
  }
}

// ---------- livraison express : M. Ranvel repasse en journée (10 € de plus), une fois par jour, de 9 h 30 à 18 h ----------
// Formulaire dans le téléphone (horloge arrêtée tant qu'il est ouvert) ; argent débité à la commande ;
// camion environ 1 heure plus tard (n° 72), marchandises au stock à son arrivée. Jamais dans le parcours rapide.
import { orderExpress, expressInfo, expressOnRoad, EXPRESS_FROM, EXPRESS_UNTIL } from './flow.js';
import { euros } from './ui/hud.js';
// pendant un mini-jeu : formulaire ouvert, commande refusée avec un message (EXPRESS_BUSY)
const expressHours = () => !!today && !parcoursOn && !galleryOn && !night && clock.minute >= EXPRESS_FROM && clock.minute < EXPRESS_UNTIL;
const expressOffer = () => expressHours() && !(today.deliveries ?? []).length;
phone.express(() => (expressOffer() ? expressInfo(today, game, clock.minute, { busy: miniBusy() }) : null), (order) => { // bouton caché une fois commandée
  if (!expressHours()) return { ok: false, why: 'Pas de livraison express maintenant.' };
  const r = orderExpress(today, game, clock.minute, order, { busy: miniBusy() });
  if (!r.ok) return r;
  today = r.day; game = r.state;
  dropRidesFor(r.t); // tour en skate qui croiserait le camion : annulé
  replan();
  refreshHud(true);
  phone.message('M. Ranvel', [`Bien reçu ! J’arrive vers ${clockText(r.t)}.`, `Ça fait ${euros(r.cost)}, avec les 10 € de l’express.`]);
  return r;
});
let expressMinute = -1;
function stepExpress() {
  const m = Math.floor(clock.minute);
  if (m !== expressMinute) { expressMinute = m; phone.refreshExpress(); }
}

// ---------- tour en skate : un beau jour, dans un creux, Camille fait un tour sur la digue (src/render/skate.js) ----------
// Tours planifiés au matin avec les animations, puis fixés pour la journée ; stand fermé pendant chaque tour (fermeture
// mixte : les passants des 20 premières minutes attendent le retour de Camille, les suivants repartent, sans perte de réputation).
// Jamais dans le parcours rapide, ni un jour gris (mini-jeux), ni pendant la livraison du matin, les motards ou le repas ;
// une livraison express annule le tour qu'elle croise.
import { rideClosures, rideAt, rideTalkAt } from './render/skate.js';
import { AUTO_EVERY } from './render/drone-view.js';
import { TRUCK } from './render/truck.js';
import { ranvelStay, RANVEL_WALK } from './render/anims.js';
let rides = [], rideFlown = new Set();
/** Minutes entre l'arrivée du camion express au stand et son départ de la digue (marge comprise). */
const EXPRESS_AWAY = ranvelStay(1) + TRUCK.tOut + 5;
/** Matin : tours planifiés avec les animations du jour (aucun dans le parcours rapide), fixés, stand fermé pendant chacun. */
function setupRides() {
  anims.setRides(parcoursOn || galleryOn ? [] : undefined);
  replan();
  rides = parcoursOn || galleryOn ? [] : anims.rides.map(({ n, kind, t, dur, out, back, x1, kid, steps }) => ({ n, kind, t, dur, out, back, x1, kid, steps }));
  rideFlown = new Set();
  anims.setRides(rides);
  if (rides.length) changeDay({ closed: rideClosures(rides) });
}
/** Tour en cours (Camille parti du stand), ou null. */
function rideNow() { return today && !parcoursOn && !galleryOn ? rideAt(rides, clock.minute) : null; }
/** Position de Camille, suivie par le plan rapproché du drone. */
function rideFocus() { return scene.camille.pos; }
/** Vol du drone avancé juste avant la discussion d'un tour, s'il était dû dans l'heure : plan rapproché qui suit Camille, bulles comprises. */
function rideFlightDue() {
  const it = rideNow();
  if (!it || rideFlown.has(it.out) || clock.minute < rideTalkAt(it) - 3 || flightBlocked() || phone.isOpen || night) return false;
  rideFlown.add(it.out);
  return clock.minute - lastFlight >= AUTO_EVERY - 60;
}
/** Livraison express arrivant à la minute donnée : un tour pas encore commencé qui croiserait le camion est annulé (stand rouvert). */
function dropRidesFor(arrival) {
  const from = arrival - TRUCK.tIn - RANVEL_WALK - 5, to = arrival + EXPRESS_AWAY;
  const gone = rides.filter((it) => it.out > clock.minute + 1 && it.out < to && it.back > from);
  if (!gone.length) return;
  rides = rides.filter((it) => !gone.includes(it));
  anims.setRides(rides);
  changeDay({ closed: rideClosures(gone).map((c) => ({ ...c, to: c.from })) }); // fermetures vidées
}

// ---------- parcours rapide : profil expert, 10 s par jour, sans sauvegarde ----------
const PARCOURS_SCENE_MS = 7800; // + 2,2 s de bascule de date = 10 s par jour
async function parcours(seed, from) {
  parcoursOn = true;
  let s = initialState(seed);
  while (s.day < from) { // ?depuis=N : jours précédents calculés sans affichage (vérification de la fin)
    const o = openDay(s);
    const c = closeDay(decideEvening(o.state, o.day.result, 'expert').state, o.day.result);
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
    if (s.day < DAYS) s = decideEvening(s, today.result, 'expert').state;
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


// ---------- galerie des grosses animations : bouton « F », code 0109, vignettes (src/galerie.js, src/ui/galerie.js) ----------
// Scène choisie : partie à part (profil expert jusqu'au matin du jour, jamais sauvegardée), quelques minutes de jeu avant
// l'animation ; la journée du joueur est mise de côté (état, horloge, promesse de playDay) et reprise telle quelle.
let galleryRun = 0, kept = null;
const galleryBtn = createGalleryButton(ui, () => openGallery());
const zoomBusy = () => zoomWait || anims.zooming; // un plan rapproché en cours finit avant tout changement de scène
const sceneBar = createSceneBar(ui, { onGallery: () => { if (!zoomBusy()) openGallery(); }, onResume: () => { if (!zoomBusy()) resumePlayer(); } });
const galleryAllowed = () => !!today && !parcoursOn && !panelOpen && !modHold && !tour.active && !zoomBusy() && !miniBusy() && !phone.isOpen
  && !phone.expressOpen && !suggestion && !introAdvice && !portrait.matches && !ui.querySelector('.ov');
function stepGalleryBtn() { galleryBtn.hidden = galleryOn || !galleryAllowed(); }
async function openGallery() {
  if (panelOpen || (!galleryOn && !galleryAllowed())) return;
  panelOpen = true; scene.land();
  try {
    if (!galleryOn && !await askCode(ui)) return; // mauvais code ou annulé : la partie reprend
    sceneBar.hide();
    const entry = await showGallery(ui);
    if (entry) playGallery(entry); else resumePlayer();
  } finally { panelOpen = false; }
}
function keepPlayer() {
  kept = { game, today, prevReport, clock, resolveClock, slateOn, slateTourShown, lastFlight, flights, served, flewBefore, eventFlight, invite,
    rides, rideFlown, flags, lastSuggest, suggestMinute, suggested: [...suggested], eveShown, night, soundDay, memo: anims.memo() };
  resolveClock = null;
}
function playGallery(entry) {
  if (!galleryOn) { keepPlayer(); galleryOn = true; }
  const run = ++galleryRun;
  resolveClock = null; night = false; slateZoom.cancel();
  const { state, prime } = galleryDay(entry.seed, entry.day);
  anims.memo(null); // animations d'ambiance tirées comme au premier jour joué
  if (prime) planDay(prime.day, prime.state, prime.report, prime.timeline, { rand: createRng(entry.seed * 13 + prime.day), last: new Map(), rides: [] }); // la veille (achats d'équipement)
  beginDay(state);
  clock = { ...clock, minute: entry.from, target: null };
  lastFlight = entry.from;
  replan(); // plans rapprochés déjà passés
  refreshHud(true);
  sceneBar.show(entry);
  const path = galleryFlight(entry, anims.items, game.day); // vol du drone de l'entrée (voiliers et Le Havre, vue à 100 m) : tout de suite
  if (path) { // un vol encore en cours (retour en douceur de la scène précédente) finit d'abord
    if (scene.flying) scene.fly(path).then(() => { if (run === galleryRun) startEventFlight(path); }); else startEventFlight(path);
  }
  galleryDayRun(run);
}
async function galleryDayRun(run) {
  await runTo(closeMin());
  if (run !== galleryRun) return;
  night = true;
  await runTo(nightEndRegistered(game.day, nightEnd(game.day, closeMin())));
  if (run !== galleryRun) return;
  night = false;
  audio.ambience(false); soundDay = false; audio.rain(false);
  openGallery(); // fin de la journée : retour à la galerie
}
function resumePlayer() {
  if (!kept) return;
  galleryRun++; galleryOn = false;
  sceneBar.hide(); scene.land(); slateZoom.cancel();
  const k = kept; kept = null;
  ({ game, today, prevReport, clock, resolveClock, slateOn, slateTourShown, lastFlight, flights, served, flewBefore, eventFlight, invite,
    rides, rideFlown, flags, lastSuggest, suggestMinute, eveShown, night, soundDay } = k);
  suggested.clear(); for (const id of k.suggested) suggested.add(id);
  suggestion = null; suggestEl.hidden = true;
  anims.memo(k.memo);
  scene.setDay(game.weather[game.day - 1], standGear(game), game.day);
  anims.mini(null); anims.setRides(rides);
  replan();
  anims.setEve(eveShown);
  hudKey = null; refreshHud(true);
  helpBtn.hidden = false;
  audio.ambience(soundDay); audio.rain(false);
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
globalThis.citronnade = { get state() { return game; }, get today() { return today; }, get minute() { return clock.minute; }, get stats() { return scene.stats; },
  get mini() { return mini && { kind: mini.kind, phase: mini.phase }; }, get gallery() { return galleryOn; }, get invitation() { return invite; }, get rides() { return rides; },
  // vérification : invitation tout de suite (jeu 'scrooble', 'familles' ou 'morpion')
  invite(kind) { if (today && !parcoursOn && !mini && !asking) offer({ game: kind, at: clock.minute, ...INVITES[kind], sent: true }); } };
start();
