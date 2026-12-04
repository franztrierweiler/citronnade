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
import { saveGame, loadGame, loadDay, loadRecord, saveRecord, importGame } from './save.js';
import { createHud } from './ui/hud.js';
import { createPhone } from './ui/phone.js';
import * as P from './ui/panels.js';
import { createAudio } from './audio.js';
import { step, nightEnd, TIMES } from './clock.js';
import { openDay, repriceDay, closeDay, liveView, planState } from './flow.js';

const q = new URLSearchParams(location.search), ui = document.getElementById('ui');
const showError = (msg) => { const p = document.createElement('pre'); p.className = 'error'; p.textContent = msg; ui.appendChild(p); };
addEventListener('error', (e) => showError(String(e.message)));
addEventListener('unhandledrejection', (e) => showError(String(e.reason)));

let storage = null; // localStorage bloqué (navigation privée, réglages) : les fonctions de save.js échouent proprement
try { storage = globalThis.localStorage; } catch { storage = null; }
const round2 = (x) => Math.round(x * 100) / 100;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const scene = createScene(document.getElementById('scene'));
let animRand = createRng(1); // tirages des animations, rejoués à l'identique pour un jour donné (replanification)
const anims = createAnims(scene, () => animRand());
const audio = createAudio();
addEventListener('pointerdown', () => audio.unlock(), true);
const hud = createHud(ui);
const phone = createPhone(ui);

// ---------- commandes : pause, avance rapide, son ; commande de rattrapage avant 18 h ----------
const SPEAKER = '<path d="M-8-3h4l5-5v16l-5-5h-4z" fill="#fff"/>';
const ctrl = document.createElement('div');
ctrl.className = 'ctrl';
ctrl.innerHTML = '<button type="button" class="pause" aria-label="Pause">II</button><button type="button" class="fast" aria-label="Avance rapide">×4</button>'
  + '<button type="button" class="mute" aria-label="Couper le son"><svg class="ico" viewBox="-11 -14 22 26"></svg></button>';
ui.appendChild(ctrl);
const reorder = document.createElement('button');
reorder.type = 'button'; reorder.className = 'btn reorder'; reorder.textContent = 'Commander avant 18 h'; reorder.hidden = true;
ui.appendChild(reorder);

let userPause = false, fast = false;
const drawMute = () => {
  ctrl.querySelector('.mute svg').innerHTML = SPEAKER + (audio.muted ? '<path d="M4-4l6 7M10-4l-6 7" stroke="#ff6b5a" stroke-width="2"/>'
    : '<path d="M4-4q3 4 0 8M7-7q5 7 0 14" stroke="#fff" stroke-width="1.6" fill="none"/>');
  ctrl.querySelector('.mute').classList.toggle('off', audio.muted);
};
drawMute();
ctrl.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.matches('.pause')) { userPause = !userPause; b.textContent = userPause ? '▶' : 'II'; b.classList.toggle('on', userPause); }
  if (b.matches('.fast')) { fast = !fast; b.classList.toggle('on', fast); }
  if (b.matches('.mute')) { audio.setMuted(!audio.muted); drawMute(); }
});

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
  if (!saveGame(storage, state) && !warned) { warned = true; P.saveWarning(ui); }
}

// Animations du jour, rejouées à l'identique (même tirage) après un changement de prix ;
// les plans rapprochés déjà passés ne sont pas rejoués.
function replan() {
  animRand = createRng(game.seed * 13 + game.day);
  anims.plan(game.day, planState(today, game), prevReport, today.result.timeline);
  for (const it of anims.items) if (it.zoom && it.zoomAt <= clock.minute) it.zoomed = true;
}

function refreshHud(force) {
  if (!today) return;
  const k = Math.floor(clock.minute * 2);
  if (!force && k === hudKey) return;
  hudKey = k;
  const l = liveView(today, game, clock.minute);
  hud.update(l.state, l.report, clock.minute);
}

hud.onPriceStep((delta) => {
  if (!today || parcoursOn || !game.slate || clock.minute >= TIMES.close) return;
  const r = repriceDay(today, game, delta, clock.minute);
  if (r.day === today) return;
  today = r.day; game = r.state;
  replan();
  refreshHud(true);
});
hud.el.querySelector('.bar').addEventListener('click', () => { flags.checkedStock = true; });

// ---------- image ----------
let last = 0;
document.addEventListener('visibilitychange', () => { last = 0; }); // retour d'arrière-plan : pas de bond
function frame(now) {
  const dt = last ? now - last : 0;
  last = now;
  clock.speed = night ? 6 : fast ? 4 : 1;
  clock.paused = userPause || zoomWait || panelOpen;
  const prev = clock.minute;
  clock = step(clock, dt);
  if (today) {
    const z = anims.update(clock.minute);
    if (z && !zoomWait) { zoomWait = true; z.then(() => { zoomWait = false; }); }
    if (today.result.timeline.some((e) => e.type === 'buy' && e.t > prev && e.t <= clock.minute)) audio.till();
    refreshHud(false);
  }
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

async function evening() {
  panelOpen = true;
  flags.heardBulletin = true;
  const view = liveView(today, game, clock.minute).state;
  const r = await P.showEvening(ui, view, { onReady: ({ setOrder }) => {
    panelSetOrder = setOrder;
    phone.advice(adviseOrder(view), applyAdvice);
  } });
  panelSetOrder = null;
  panelOpen = false;
  game = spend(view, r.state);
  flags.checkedStock = true;
  flags.ordered = ordered(game.order);
  flags.choseAd = r.ads.length > 0 || flags.choseAd;
  checklist(false);
  if (flags.ordered) reorder.hidden = true;
  phone.el.querySelector('.close').click(); // la scène reste visible ; la liste et le conseil restent dans le téléphone
}

// Bouton du conseil de Franz : dans la soirée ouverte, il remplit la commande ; sinon il la passe (avant 18 h).
function applyAdvice(order) {
  if (panelSetOrder) return panelSetOrder(order);
  if (clock.minute >= TIMES.orderClose) return P.notice(ui, 'Trop tard : le primeur ne prend plus de commande après 18 h');
  const view = liveView(today, game, clock.minute).state;
  const r = placeOrder(view, order);
  if (!r.ok) return P.notice(ui, 'Pas assez d’argent pour cette commande');
  game = spend(view, r.state);
  flags.ordered = ordered(game.order);
  checklist(false);
  reorder.hidden = true;
  P.notice(ui, 'Commande passée pour demain');
}
reorder.addEventListener('click', () => { if (!panelOpen && clock.minute < TIMES.orderClose) evening(); });

// ---------- journée ----------
function beginDay(state) {
  const o = openDay(state);
  today = o.day; game = o.state;
  prevReport = game.history[game.history.length - 1] ?? null;
  scene.setDay(game.weather[game.day - 1], game.equipment.stand, game.day);
  clock = { ...clock, minute: 0, target: null };
  replan();
  refreshHud(true);
  audio.jingle();
  audio.ambience(true);
}

// Jour de repli après une faillite : un instantané quelques jours plus tôt, de la même partie.
function previousSnapshot(state) {
  for (let n = Math.max(1, state.day - 3); n >= 1; n--) {
    const s = loadDay(storage, n);
    if (!s || s.seed !== state.seed) continue;
    try { return importGame(JSON.stringify(s)); } catch { /* instantané abîmé : jour d'avant */ }
  }
  return null;
}

async function playDay() {
  beginDay(game);
  const final = game.day >= DAYS; // pas de lendemain : ni liste, ni soirée
  flags = { heardBulletin: false, checkedStock: false, ordered: false, choseAd: false };
  await runTo(TIMES.checklist);
  if (!final) checklist(true);
  await runTo(TIMES.evening);
  if (!final) await evening();
  await runTo(TIMES.reminder);
  if (!final && orderReminderDue(clock.minute, flags.ordered)) { phone.vibrate(); reorder.hidden = false; }
  await runTo(TIMES.orderClose);
  reorder.hidden = true;
  await runTo(TIMES.close);
  night = true; // n° 100 : Camille plie le stand ; la nuit tombe
  await runTo(nightEnd(game.day));
  night = false;
  audio.ambience(false);

  const before = game.messages.length;
  const c = closeDay(game, today.result);
  panelOpen = true;
  await P.showReport(ui, c.state.history[c.state.history.length - 1]);
  for (const m of c.state.messages.slice(before)) phone.message(m.from, [m.text]);
  if (c.bankrupt) {
    const v = await P.showBankruptcy(ui, c.reasons);
    game = (v === 'reload' && previousSnapshot(c.state)) || newSummer(c.state);
    save(game);
  } else if (c.state.over === 'finished') {
    game = c.state;
    save(game);
    const score = finalScore(game), record = loadRecord(storage);
    saveRecord(storage, score);
    await P.showEnd(ui, score, record);
    game = newSummer(game);
    save(game);
  } else {
    game = c.state;
    save(game);
    await P.showDateFlip(ui, game.day - 1, game.day);
  }
  panelOpen = false;
}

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
  await P.showEnd(ui, finalScore(s), loadRecord(storage));
  today = null; game = null; parcoursOn = false;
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
      return s.over ? newSummer(s) : s;
    } catch { /* partie illisible : nouvel été */ }
  }
  return initialState(freshSeed());
}

async function title() {
  const p = P.showTitle(ui, loadRecord(storage));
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
