// Grands événements de plage et de sport (CDC § 9, catalogue cdc/animations-passants.md) : animés le jour prévu par
// events.js (eventsOn), et la veille pour ceux qui s'annoncent par une animation (n° 223, 224, 231, section N).
// - 255 : concours de châteaux de sable du 4 juillet, drapeau américain hissé près du mât français, jury, remise des prix ;
// - 223 : la veille, camping-cars et voitures chargées de vélos dans la rue derrière la promenade ; le jour, plage pleine ;
// - 213 : club de huit joggeurs à l'ouverture ; vers 11 h 15, deux reviennent commander huit verres pour tout le club ;
// - 224 : la veille, affiches du tournoi collées sur un réverbère ; le jour, tournoi de beach-volley sur la plage ;
// - 231 : la veille, la colonie arrive (car dans la rue, enfants sur la promenade) ; le jour, jeux sur la plage et dix verres ;
// - 170, 234 : course à pied sur la digue, spectateurs, un coureur assoiffé au stand ;
// - 236 : régates devant la plage ; 237 : festival de cerfs-volants (presque rien sans vent) ;
// - 238 : concours de pêche en surfcasting, pesée à midi ; 245 : course cycliste dans la rue derrière la promenade ;
// - 289 : 4 juillet, fête de l'Indépendance : des touristes américains (casquettes, drapeaux étoilés, appareils photo) commandent
//   six verres (vente réelle, src/sim/groups.js) ; deux drapeaux américains à côté des drapeaux français sur les réverbères.
// La demande de ces jours est chiffrée dans events.js ; les visiteurs du stand qui commandent (huit verres du club de joggeurs, la colonie
// et ses dix verres, le coureur) sont des ventes réelles planifiées par la simulation (src/sim/groups.js) : minute et
// quantité lues dans la chronologie, place au stand réservée d'avance (anims.js), verres servis seulement.
// Générateur propre (ctx.rng du registre). Pur et testé sous Node (registry.js).
import { BUB as READ_BUB } from '../lecture.js';
import { registerAnimations } from './registry.js';
import { eventsOn } from '../sim/events.js';
import { DAYS, longDate } from '../sim/calendar.js';
import { seaState } from './sea.js';
import { rainGear } from './people.js';
import { isGreyDay } from '../sim/grey.js';
import { frameFlight, flagMesh } from './drone-view.js';
import * as B from './events-beach-art.js';
import { drawVehicle3d, drawCoach3d, drawPeloton, drawEscort3d } from './events-beach-3d.js';
import { groupsFor, cupsAt, stepsFor, startFor } from './group-sale.js';
import { drawBoat, flankText, cabinPilot, deckCrew, committeeFlags, BOATS } from './boat3d.js';

// visiteur qui commande (src/sim/groups.js) : la réponse de Camille (réplique 1) tombe à la minute de la vente ;
// sans visite de groupe ce jour-là (stand fermé, jour gris), il ne vient pas
function buyerVisit(ctx, id, steps0, item, sale = 1) { // sale : indice de la réplique de Camille qui tombe à la minute de la vente
  const g = groupsFor(ctx.timeline, 'events-beach').find((x) => x.id === id);
  if (!g) return null;
  const steps = stepsFor(g, steps0, sale);
  return {...item, kind:'visit', t:startFor(g, VISIT, sale, BUB), dur:ctx.visitDur(steps), steps, g};
}

const CLOSE = 720, BUB = READ_BUB, VISIT = 12; // BUB : src/lecture.js

/** Événements animés ici -> numéros du catalogue (ceux de events.js). */
export const BEACH_IDS = {chateaux:[255], departs:[223], joggeurs:[213], volley:[224], colonie:[231], course:[170, 234],
  regates:[236], cerfs:[237], peche:[238], cycliste:[245], independance:[289]};
/** Événements annoncés aussi par une animation la veille (section N du catalogue). */
export const EVE_IDS = new Set(['departs', 'volley', 'colonie']);

export const TX = {
  castles:{yank:'Happy Fourth of July!', camille:'Joyeux 4 juillet !', yank2:'Your lemonade looks great!',
    build:['Encore une tour, papa !', 'Il faut du sable mouillé !', 'Attention, ça s\'écroule !', 'Plus que les drapeaux !'],
    jury:['Quel beau château ! Bravo.', 'Superbe, ces remparts !', 'Et cette tortue, quel travail !', 'Très joli, les enfants !'],
    prize:(name) => `Premier prix : la famille ${name} !`, cheer:'Hourra ! On a gagné !'},
  departs:{eve:'Que de camping-cars ce soir ! Demain, la plage sera pleine.', day:'La plage est pleine, quel monde !'},
  joggers:{coach:['Un, deux ! Un, deux !', 'On garde le rythme !', 'On respire, les amis !'],
    visit:['Huit citronnades, une pour tout le club !', 'Huit ? Je presse ! Bravo pour la course !', 'Après dix kilomètres, ça fait du bien !']},
  volley:{worker:'Un tournoi de beach-volley demain !', camille:'Super, un tournoi demain sur la plage !',
    play:['Point !', 'Bien joué !', 'Quel smash !', 'Allez, on y croit !'], match:'Balle de match !', win:'Victoire !'},
  colonie:{monitor:'On reste groupés, les enfants !', kid:'On va à la plage demain ?', camille:'Une colonie ! Demain, il y aura des enfants.',
    play:['À toi !', 'Attrape !', 'On fait un relais ?'],
    visit:['Dix citronnades, s\'il te plaît !', 'Dix ? Tout de suite !', 'Merci Camille !']},
  course:{cheer:['Allez, allez !', 'Courage, c\'est bientôt fini !', 'Bravo, les coureurs !'],
    visit:['Une citronnade, vite ! Je repars !', 'Tiens, et bon courage !']},
  regates:{start:'C\'est parti !', spect:['Le voilier rouge est en tête !', 'Regarde, ils virent la bouée !', 'Quel beau spectacle !']},
  cerfs:{ok:['Regarde le dragon !', 'Le poisson vole tout seul !', 'Quelle pieuvre géante !'], calm:'Pas de vent… ils ne décollent pas !'},
  peche:{bite:['Ça mord !', 'Encore un petit !', 'Un bar, peut-être !'], weigh:'3,2 kilos ! Le bar l\'emporte !'},
  cycliste:{cheer:['Voilà le peloton !', 'Allez, allez !'], camille:'Ils roulent drôlement vite !'},
  americains:['Happy Fourth of July!', 'Six lemonades, please!', 'Happy Independence Day ! Six citronnades !', 'Merci beaucoup, young man!'],
};
const FAMILIES = ['Miller', 'Martin', 'Johnson', 'Lefèvre', 'Smith', 'Durand'];

/** Toutes les répliques (tests : longueur des bulles). */
export function beachTexts() {
  const out = [];
  const walk = (v) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(TX);
  for (const f of FAMILIES) out.push(TX.castles.prize(f));
  return out;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * clamp01(k);
const pick = (r, a) => a[Math.floor(r() * a.length)];
const frac = (v) => v - Math.floor(v);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const SHIRTS = ['#e23b2e', '#3a7bd5', '#2e9d5a', '#f2c230', '#e87ab0', '#ffffff', '#f29a30', '#7a4fb5'];
const SAILS = ['#d8312f', '#2a6fb5', '#f2c230', '#2e9d5a', '#f29a30', '#7a4fb5', '#ffffff'];
const COLORS = ['#c0392b', '#2a6fb5', '#e8e4da', '#3d3d3d', '#2e7d4f', '#7a7f86', '#f2c230'];

// ---------- plan ----------

const PLOTS = [[14, 40], [20, 45], [26, 40], [31, 47], [34, 38], [40, 44]]; // parcelles du concours, dans le champ de la caméra de jeu (au-delà des cabines)
const STYLES = ['chateau', 'cathedrale', 'tortue'];
const BUCKETS = ['#d8312f', '#2a6fb5', '#f2c230', '#2e9d5a', '#e87ab0'];

function planCastles(r, wind) {
  const plots = PLOTS.map(([x, z], i) => ({x, z, style:STYLES[(i + Math.floor(r() * 3)) % 3], bucket:pick(r, BUCKETS), lag:Math.floor(r() * 40),
    family:FAMILIES[i], kid:r() < 0.7}));
  const castles = {n:255, kind:'castles', event:'chateaux', t:0, dur:CLOSE, plots, winner:Math.floor(r() * plots.length), juryAt:360, prizeAt:425};
  const tourists = {n:255, kind:'tourists', event:'chateaux', t:100 + Math.floor(r() * 150), dur:62,
    says:[{who:0, text:TX.castles.yank}, {who:'c', text:TX.castles.camille}, {who:1, text:TX.castles.yank2}]};
  return [castles, {n:255, kind:'usflag', event:'chateaux', t:0, dur:CLOSE, wind}, tourists];
}
/** Étape d'un château (0 : tas de sable, 4 : fini) à la minute m depuis le début du concours. */
export function castleStage(it, m, i) {
  const u = m - 30 - it.plots[i].lag;
  return u < 0 ? 0 : Math.min(4, 1 + Math.floor(u / 80));
}

function planTraffic(r) {
  const t = 470 + Math.floor(r() * 20), vehicles = [];
  for (let i = 0; i < 16; i++) {
    const camper = r() < 0.4, dir = r() < 0.75 ? -1 : 1;
    vehicles.push({at:i * 5 + Math.floor(r() * 4), kind:camper ? 'campingcar' : 'auto', color:pick(r, COLORS), bikes:camper ? r() < 0.6 : true, dir});
  }
  return {n:223, kind:'traffic', event:'departs', eve:true, t, dur:110, vehicles, says:[{who:'c', text:TX.departs.eve}]};
}
function planBeachFull(r, rainy) {
  const spots = [], n = rainy ? 8 : 26;
  for (let i = 0; i < n; i++) spots.push({x:Math.round((10 + r() * 50) * 10) / 10, z:Math.round((36 + r() * 24) * 10) / 10, color:pick(r, SHIRTS),
    parasol:r() < 0.45 ? pick(r, ['#e23b2e', '#3a7bd5', '#f2b21a', '#2e9d5a', '#ffffff']) : null, at:10 + Math.floor(r() * 180), until:480 + Math.floor(r() * 200)});
  return {n:223, kind:'beachfull', event:'departs', t:0, dur:CLOSE, spots, says:[{who:'c', text:TX.departs.day}], sayAt:150};
}

const JOG_V = 1.4, JOG_FROM = 48, JOG_TO = -45;
function planJoggers(r, ctx) {
  const count = 8, t = 14 + Math.floor(r() * 12);
  const shirts = Array.from({length:count}, () => pick(r, SHIRTS));
  const group = {n:213, kind:'joggers', event:'joggeurs', t, dur:Math.ceil((JOG_FROM - JOG_TO + count / 2 * 1.2) / JOG_V) + 2, count, shirts, says:TX.joggers.coach.map((text) => ({who:'coach', text}))};
  const out = [group];
  const steps = [{who:0, text:TX.joggers.visit[0]}, {who:'c', text:TX.joggers.visit[1]}, {who:1, text:TX.joggers.visit[2]}];
  // après la course et le vol automatique du drone de 11 h, vers 11 h 15 : fenêtre de src/sim/groups.js
  const v = buyerVisit(ctx, 'joggeurs', steps, {n:213, event:'joggeurs', who:[{...JOGGER, shirt:shirts[0]}, {...JOGGER, shirt:shirts[1], long:true}]});
  if (v) out.push(v);
  return out;
}
const JOGGER = {hat:false, glasses:false, dress:false, pants:'#1a1a1a', extra:'band'};

// --- 289 : touristes américains du 4 juillet : ils commandent six verres (vente réelle), puis drapeaux sur les réverbères ---
const USA = [{shirt:'#ffffff', pants:'#2b3a6b', extra:'usa'}, {shirt:'#c8202f', pants:'#e8d3a0', extra:'usa', long:true},
  {shirt:'#1f3a8a', pants:'#e8d3a0', extra:'usa'}, {shirt:'#ffffff', pants:'#c8202f', extra:'usa', h:30}];
export const USA_STEPS = TX.americains.map((text, i) => ({who:i === 2 ? 'c' : i === 3 ? 1 : 0, text}));
function planAmericans(ctx) {
  const out = [{n:289, kind:'usflags', event:'independance', t:0, dur:CLOSE}];
  const v = buyerVisit(ctx, 'americains', USA_STEPS, {n:289, event:'independance', who:USA}, 2);
  if (v) out.push(v);
  return out;
}

function planPosters(r, eventDay, eve) {
  const date = longDate(eventDay).toUpperCase();
  if (!eve) return {n:224, kind:'posters', event:'volley', t:0, dur:CLOSE, date, glue:-1};
  const t = 300 + Math.floor(r() * 60);
  return {n:224, kind:'posters', event:'volley', eve:true, t, dur:CLOSE - t, date, glue:12,
    says:[{who:'worker', text:TX.volley.worker}, {who:'c', text:TX.volley.camille}]};
}
function planVolley(r) {
  const shirts = [pick(r, SHIRTS), pick(r, SHIRTS)];
  if (shirts[0] === shirts[1]) shirts[1] = shirts[0] === '#e23b2e' ? '#3a7bd5' : '#e23b2e';
  return {n:224, kind:'volley', event:'volley', t:60, dur:540, shirts, crowd:Array.from({length:8}, () => pick(r, SHIRTS)),
    says:[...TX.volley.play, TX.volley.match, TX.volley.win].map((text) => ({who:'player', text}))};
}

const COLO_V = 1.1, COLO_CAP = '#f29a30';
function planColonyEve(r) {
  const kids = 10, t = 420 + Math.floor(r() * 60);
  return {n:231, kind:'colonyEve', event:'colonie', eve:true, t, dur:Math.ceil((46 + 45 + kids / 2 + 3) / COLO_V), kids, bags:Array.from({length:kids}, () => pick(r, BUCKETS)),
    says:[{who:'monitor', text:TX.colonie.monitor}, {who:'kid', text:TX.colonie.kid}, {who:'c', text:TX.colonie.camille}]};
}
function planColony(r, ctx) {
  const out = [];
  if (!ctx.rainAt(60)) out.push({n:231, kind:'colonyBeach', event:'colonie', t:30, dur:120, kids:10, center:[22, -2.5, 42],
    says:TX.colonie.play.map((text) => ({who:'kid', text}))});
  const steps = [{who:0, text:TX.colonie.visit[0]}, {who:'c', text:TX.colonie.visit[1]}, {who:1, text:TX.colonie.visit[2]}];
  const v = buyerVisit(ctx, 'colonie', steps, {n:231, event:'colonie', group:6,
    who:[{hat:false, glasses:false, dress:false, shirt:COLO_CAP, pants:'#2b3046'}, ...Array.from({length:6}, (_, i) => ({h:28, hat:false, glasses:false, dress:false, shirt:COLO_CAP, long:i % 2 === 1}))]});
  if (v) out.push(v);
  return out;
}

const RACE_FROM = -46, RACE_TO = 50;
function planRace(r, ctx) {
  const runners = [];
  for (let i = 0; i < 28; i++) runners.push({s:Math.round(r() * 100 * 10) / 10, v:1.6 + r(), z:6.6 + r() * 2.2, shirt:pick(r, SHIRTS), num:100 + i * 3 + Math.floor(r() * 3), long:r() < 0.4});
  const crowd = Array.from({length:6}, (_, i) => ({x:3 + i * 4.2 + r() * 1.5, shirt:pick(r, SHIRTS)}));
  const race = {n:170, kind:'race', event:'course', t:30, dur:170, runners, crowd, says:TX.course.cheer.map((text) => ({who:'crowd', text}))};
  const out = [race];
  const steps = [{who:0, text:TX.course.visit[0]}, {who:'c', text:TX.course.visit[1]}];
  const v = buyerVisit(ctx, 'coureur', steps, {n:234, event:'course', who:[{...JOGGER, shirt:runners[0].shirt, bib:runners[0].num}]});
  if (v) out.push(v);
  return out;
}

// parcours des régates : triangle de bouées devant la plage
const MARKS = [[12, 118], [112, 134], [72, 168]];
function planRegatta(r) {
  const boats = SAILS.map((sail, i) => ({sail, off:-i * 3 - r() * 3, v:2.2 + r() * 0.8}));
  return {n:236, kind:'regatta', event:'regates', t:60 + Math.floor(r() * 30), dur:360, startAt:20, boats,
    crowd:Array.from({length:7}, () => pick(r, SHIRTS)), says:[TX.regates.start, ...TX.regates.spect].map((text) => ({who:'crowd', text}))};
}

const KITES = ['dragon', 'poisson', 'pieuvre', 'losange', 'delta', 'poisson', 'losange'];
const FLYERS = [[10, 40], [18, 44], [26, 39], [34, 48], [16, 52], [30, 55], [42, 50]];
function planKites(r, wind) {
  const kites = FLYERS.map(([x, z], i) => ({kind:KITES[i], x, z, h:6 + r() * 4, ph:r() * 6}));
  return {n:237, kind:'kites', event:'cerfs', t:60, dur:540, wind, kites, says:[...TX.cerfs.ok, TX.cerfs.calm].map((text) => ({who:'flyer', text}))};
}
/** Cerfs-volants en l'air à la minute m : lancés un par un, deux au plus sans vent (vent de force 1). */
export function kitesUp(it, m) {
  const n = it.wind >= 2 ? it.kites.length : Math.min(2, it.kites.length);
  return Math.max(0, Math.min(n, Math.floor(m / 4) + 1));
}

const WEIGH = 40; // pesée à midi, sur la promenade en haut de l'escalier (minutes)
function planFishing(r) {
  const rods = [];
  for (let i = 0; i < 10; i++) rods.push({x:20 + i * 4 + r() * 0.8, z:57, shirt:pick(r, SHIRTS)});
  return {n:238, kind:'fishing', event:'peche', t:0, dur:180 + WEIGH + 10 * 3 + 2, rods, weighAt:180, says:[...TX.peche.bite, TX.peche.weigh].map((text) => ({who:'angler', text}))};
}

const CYCLE_V = 6, CYCLE_FROM = -100, CYCLE_LEN = 52;
function planCycling(r) {
  const riders = [];
  for (let i = 0; i < 3; i++) riders.push({d:20 + i * 2.2, z:-8 + (i - 1) * 0.6, jersey:pick(r, SHIRTS)});
  for (let i = 0; i < 20; i++) riders.push({d:56 + Math.floor(i / 4) * 2.4 + r() * 1.2, z:-9.3 + (i % 4) * 0.9 + r() * 0.3, jersey:pick(r, SHIRTS)});
  return {n:245, kind:'cycling', event:'cycliste', t:180 + Math.floor(r() * 60), dur:170, passes:[10, 120], riders,
    crowd:Array.from({length:6}, (_, i) => ({x:3 + i * 2.2 + r() * 0.6, shirt:pick(r, SHIRTS)})), says:[...TX.cycliste.cheer.map((text) => ({who:'crowd', text})), {who:'c', text:TX.cycliste.camille}]};
}
/** Passage du peloton à la minute m : {k (numéro du passage), x (tête de course)} ou null entre les passages. */
export function cyclingPass(it, m) {
  for (let k = 0; k < it.passes.length; k++) { const u = m - it.passes[k]; if (u >= 0 && u < CYCLE_LEN) return {k, u, x:CYCLE_FROM + CYCLE_V * u}; }
  return null;
}

/** Items du jour (module du registre) : événements de plage du jour, et animations de la veille (section N). */
export function planBeach(day, state, ctx) {
  const seed = state.seed;
  if (!Number.isFinite(seed)) return [];
  const r = ctx.rng, w = state.weather?.[day - 1], wind = w ? seaState(w).wind : 2;
  const c = {rainAt:() => false, reserve:(t) => t, visitDur:(steps) => 2 * VISIT + steps.length * BUB, ...ctx};
  // jour gris : Camille peut partir jouer chez les voisins (mini-jeux, grey.js) ; aucun visiteur de ce module au stand
  c.visitOk = (t) => !(w && isGreyDay(w)) && !c.rainAt(t);
  const out = [];
  if (day < DAYS) for (const e of eventsOn(seed, day + 1)) {
    if (e.day !== day + 1 || !EVE_IDS.has(e.id)) continue;
    if (e.id === 'departs') out.push(planTraffic(r));
    else if (e.id === 'volley') out.push(planPosters(r, e.day, true));
    else if (e.id === 'colonie') out.push(planColonyEve(r));
  }
  for (const e of eventsOn(seed, day)) {
    switch (e.id) {
      case 'chateaux': out.push(...planCastles(r, wind)); break;
      case 'departs': out.push(planBeachFull(r, !!w && w.slots.filter((s) => s.rain).length >= 2)); break;
      case 'joggeurs': out.push(...planJoggers(r, c)); break;
      case 'volley': out.push(planPosters(r, e.day, false), planVolley(r)); break;
      case 'colonie': out.push(...planColony(r, c)); break;
      case 'course': out.push(...planRace(r, c)); break;
      case 'regates': out.push(planRegatta(r)); break;
      case 'cerfs': out.push(planKites(r, wind)); break;
      case 'peche': out.push(planFishing(r)); break;
      case 'cycliste': out.push(planCycling(r)); break;
      case 'independance': out.push(...planAmericans(c)); break;
      default: break;
    }
  }
  return out;
}

// ---------- dessin ----------

// dans le champ de la caméra (vue de jeu) ; en vol, la scène écarte elle-même ce qui est loin
function inView(api, p) {
  if (api.flying()) return true;
  const q = api.project(p);
  return !!q && q[0] > -160 && q[0] < 1120 && q[1] > -220 && q[1] < 720;
}
// personne de l'animation (apparence stable par clé) ; ciré et bottes sous la pluie. Au-delà de FAR mètres dans la vue de
// jeu (plage), silhouette simplifiée : quelques aplats au lieu du dessin complet, qui ne fait là que quelques pixels.
const FAR = 40;
function person(api, key, look, pos, o = {}) {
  const wet = !!api.scene?.raining, spr = api.actor(`eb-${key}${wet ? '-w' : ''}`, () => api.art.personSprite(wet ? {...look, gear:rainGear(hashKey(key))} : look, `eb-${key}`));
  spr.pos = pos; spr.o.walk = !!o.walk; spr.o.back = !!o.back; spr.o.cup = !!o.cup;
  if (api.flying()) { api.sprite(spr, o.keep); return spr; }
  const q = api.project(pos);
  if (!q || q[0] < -160 || q[0] > 1120 || q[1] < -220 || q[1] > 720) return spr;
  if (q[2] > FAR && !o.keep) { const far = api.actor(`eb-${key}${wet ? '-w' : ''}-far`, () => B.farPerson(spr)); far.pos = pos; far.walk = spr.o.walk; api.sprite(far); }
  else api.sprite(spr, o.keep);
  return spr;
}
const hashKey = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const head = (spr) => [spr.pos[0], spr.pos[1] + spr.h + 0.35, spr.pos[2]];
const say = (api, spr, text, who) => { if (spr) api.bubble(head(spr), text, who); };
const camSay = (api, text) => api.bubble(api.camHead(), text, 'camille');
const step = (m, k = 3) => Math.floor(m * k) % 2 === 0;
const SANDY = -2.5;

// --- 255 : châteaux de sable ---
// cordes des parcelles : calque (quelques traits), moins cher que des maillages fins
const ropeLines = (plots) => plots.map((p) => [[p.x - 2.2, p.z - 2], [p.x + 2.2, p.z - 2], [p.x + 2.2, p.z + 2], [p.x - 2.2, p.z + 2]].map(([x, z]) => [x, SANDY + 0.32, z]));
function drawCastles(it, m, api) {
  const lines = ropeLines(it.plots);
  api.overlay((g, project) => {
    g.save(); g.strokeStyle = 'rgba(120,96,64,0.8)'; g.lineWidth = 0.9; g.beginPath();
    for (const pts of lines) { const q = pts.map(project); if (q.some((v) => !v)) continue; g.moveTo(q[3][0], q[3][1]); for (const v of q) g.lineTo(v[0], v[1]); }
    g.stroke(); g.restore();
  });
  const building = m >= 20 && m < it.prizeAt + 20, adults = [];
  it.plots.forEach((p, i) => {
    const stage = castleStage(it, m, i), pos = [p.x, SANDY, p.z];
    if (inView(api, pos)) api.sprite(B.sandCastle(pos, stage, p.style, building ? p.bucket : null));
    if (!building) return;
    const dig = stage < 4 && step(m + i, 2);
    const adult = adults[i] = person(api, `castle-a${i}`, {hat:i % 2 === 0}, [p.x - 1.5, SANDY, p.z - 1.2], {walk:dig});
    if (p.kid) person(api, `castle-k${i}`, {h:28}, [p.x + 1.4, SANDY, p.z - 1.0], {walk:!dig});
    const k = Math.floor((m + i * 37) / 45);
    if (stage > 0 && stage < 4 && frac((m + i * 37) / 45) < 0.12 && k % 3 === i % 3) say(api, adult, TX.castles.build[(k + i) % TX.castles.build.length], `castle-a${i}`);
  });
  // jury en chapeaux de paille, de parcelle en parcelle, puis remise des prix devant le château gagnant
  if (m >= it.juryAt && m < it.prizeAt + 20) {
    const per = (it.prizeAt - it.juryAt) / it.plots.length, idx = m < it.prizeAt ? Math.floor((m - it.juryAt) / per) : it.winner;
    const p = it.plots[idx], walk = m < it.prizeAt && frac((m - it.juryAt) / per) < 0.25;
    const jury = [0, 1, 2].map((j) => person(api, `jury${j}`, {hat:true, shirt:['#ffffff', '#3a7bd5', '#e8d3a0'][j], pants:'#e8d3a0'},
      [p.x - 1 + j * 1.1, SANDY, p.z - 2.8 - (j % 2) * 0.3], {walk}));
    if (m < it.prizeAt) { if (frac((m - it.juryAt) / per) > 0.3 && frac((m - it.juryAt) / per) < 0.75) say(api, jury[1], TX.castles.jury[idx % TX.castles.jury.length], 'jury'); }
    else {
      const u = m - it.prizeAt;
      if (u < BUB) say(api, jury[1], TX.castles.prize(it.plots[it.winner].family), 'jury');
      else if (u < 2 * BUB) say(api, adults[it.winner], TX.castles.cheer, 'winner');
      if (api.once(it, 'bravo')) api.sound('plage_bravo');
    }
  }
}
function drawUsFlag(it, m, api) { // vu en vol seulement : le mât est à l'ouest du stand, derrière la caméra de jeu
  const T = globalThis.T;
  if (!api.flying() || !T?.box) return;
  const x = -77.6, z = 9.7, h = 7.2;
  api.mesh(T.box([x - 0.07, 0, z - 0.07], [x + 0.07, h, z + 0.07], '#f2f2f2'));
  api.mesh(flagMesh(T, B.usFlag, x + 0.07, h - 0.05, z, it.wind, (it.t + m) * 0.42, {cols:10, rows:7, len:2.1, hgt:1.1}));
}
function drawTourists(it, m, api) {
  const x = 40 - m * 1.0, z = 6.3, walk = step(m, 3);
  const a = person(api, 'yank0', {hat:true, shirt:'#3a7bd5', pants:'#e8d3a0'}, [x, 0, z], {walk});
  const b = person(api, 'yank1', {shirt:'#d8312f', long:true, glasses:true}, [x + 0.8, 0, z + 0.5], {walk});
  if (m >= 28 && m < 34) say(api, a, it.says[0].text, 'yank0');
  else if (m >= 34 && m < 40) camSay(api, it.says[1].text);
  else if (m >= 40 && m < 46) say(api, b, it.says[2].text, 'yank1');
}

// --- 223 : grands départs ---
const ROAD = {'-1':-6.4, 1:-10.2};
const BUS_X = -22; // car de la colonie garé devant l'hôtel voisin, à l'ouest du casino
function drawTraffic(it, m, api) {
  for (const v of it.vehicles) {
    const u = m - v.at; if (u < 0) continue;
    const x = v.dir > 0 ? -90 + 3.5 * u : 90 - 3.5 * u; if (Math.abs(x) > 92) continue;
    const pos = [x, 0, ROAD[v.dir]];
    if (inView(api, pos)) drawVehicle3d(api, pos, v.kind, v.color, v.dir, v.bikes, v.at); // voitures à vélos, camping-cars en 3D
  }
  if (m >= 10 && m < 10 + BUB) camSay(api, it.says[0].text);
}
function drawBeachFull(it, m, api) {
  const now = it.t + m;
  it.spots.forEach((s, i) => {
    if (now < s.at || now >= s.until) return;
    const pos = [s.x, SANDY, s.z];
    if (!inView(api, pos)) return;
    api.sprite(B.towel(pos, s.color, s.parasol));
    person(api, `full${i}`, {shirt:s.color}, [s.x + 0.7, SANDY, s.z - 0.3]);
  });
  if (m >= it.sayAt && m < it.sayAt + BUB) camSay(api, it.says[0].text);
}

// --- 213 : joggeurs ---
function drawJoggers(it, m, api) {
  let lead = null;
  for (let i = 0; i < it.count; i++) {
    const row = Math.floor(i / 2), x = JOG_FROM - JOG_V * m + row * 1.2;
    if (x > JOG_FROM + 1 || x < JOG_TO) continue;
    person(api, `jog${i}`, {...JOGGER, shirt:it.shirts[i], long:i % 3 === 1}, [x, 0, i % 2 ? 8.1 : 7.3], {walk:step(m + i * 0.17, 5)});
  }
  const cx = JOG_FROM - JOG_V * m - 0.6;
  if (cx <= JOG_FROM + 1 && cx >= JOG_TO) lead = person(api, 'coach', {shirt:'#1f3a6e', pants:'#1f3a6e', extra:'band', hat:true}, [cx, 0, 6.5], {walk:step(m, 5)});
  if (lead && cx > -6 && cx < 40 && frac(m / 9) < 0.55) say(api, lead, it.says[Math.floor(m / 9) % it.says.length].text, 'coach');
}

// --- visiteurs du stand (joggeurs, colonie, coureur) : entrée par l'allée, dialogue au bout de la table, départ ---
function visitPose(it, m, P) {
  const path = [[P.LEFT, P.LANE], [P.SPOT[0], P.LANE], P.SPOT], L = path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
  const speed = L / VISIT, hold = it.hold || 0, talk = it.steps.length * BUB;
  const along = (d) => { for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; d -= l; } return path[path.length - 1]; };
  let d, k = -1;
  if (m < VISIT) d = m * speed;
  else if (m < VISIT + hold + talk) { d = L; if (m >= VISIT + hold) k = Math.floor((m - VISIT - hold) / BUB); }
  else d = L - (m - VISIT - hold - talk) * speed;
  const walking = m < VISIT || m >= VISIT + hold + talk;
  return {at:(i) => { const dd = Math.max(0, d - i * 0.9); if (walking || i === 0) return along(dd); return [P.SPOT[0] + 0.5 + (i % 3) * 0.75, P.SPOT[1] + 1.1 + Math.floor((i - 1) / 3) * 0.7]; },
    walking, step:it.steps[k] ?? null};
}
function drawVisit(it, m, api) {
  const p = visitPose(it, m, api.pos), sprs = [];
  it.who.forEach((look, i) => {
    const q = p.at(i), spr = person(api, `visit-${it.event}-${i}`, look, [q[0], 0, q[1]], {walk:p.walking && step(m + i * 0.3, 3), cup:it.g ? cupsAt(it.g, it.t + m, it.who.length) > i : p.walking && m > VISIT, keep:true});
    if (look.bib && inView(api, spr.pos)) api.sprite(B.bib(spr.pos, spr.px, look.bib), true);
    sprs.push(spr);
  });
  if (!p.step) return;
  if (p.step.who === 'c') camSay(api, p.step.text); else say(api, sprs[p.step.who], p.step.text, `visit-${it.event}-${p.step.who}`);
}

// --- 224 : beach-volley ---
const LAMP_POSTER = (P) => [P.LAMPS_X[1] - 0.1, 1.3, P.LAMP_Z - 0.12];
function drawPosters(it, m, api) {
  const P = api.pos, at = LAMP_POSTER(P);
  if (it.glue < 0 || m >= it.glue + 3) api.sprite(B.volleyPoster(at, it.date), true);
  if (it.glue < 0 || m >= it.glue + 30) return;
  // l'employé de la mairie arrive de la droite, colle l'affiche, repart
  const x = m < it.glue ? lerp(46, at[0] + 0.6, m / it.glue) : m < it.glue + 6 ? at[0] + 0.6 : lerp(at[0] + 0.6, 46, (m - it.glue - 6) / 18);
  const w = person(api, 'worker', {shirt:'#f29a30', pants:'#2b3046', hat:false}, [x, 0, at[2] - 0.45], {walk:(m < it.glue || m >= it.glue + 6) && step(m, 3), back:m >= it.glue && m < it.glue + 6});
  if (m >= it.glue && m < it.glue + 3) say(api, w, it.says[0].text, 'worker');
  else if (m >= it.glue + 3 && m < it.glue + 3 + BUB) camSay(api, it.says[1].text);
}
const COURT = {x:36, z:44};
/** Échange de beach-volley à la minute m : {ball:[x, y, z] | null, hitter, text}. */
export function volleyPose(it, m) {
  const end = it.dur - 24;
  if (m >= end) return {ball:null, hitter:-1, text:m < end + BUB ? TX.volley.win : null, win:m < end + BUB};
  const k = Math.floor(m / 30), u = m % 30;
  if (u >= 24) return {ball:null, hitter:-1, text:m >= end - 6 ? TX.volley.match : TX.volley.play[k % TX.volley.play.length]};
  const j = Math.floor(u / 3), f = (u % 3) / 3, near = j % 2 === 0;
  const from = PLAYERS[near ? (j / 2) % 2 : 2 + ((j - 1) / 2) % 2], to = PLAYERS[near ? 2 + ((j / 2) % 2) : ((j + 1) / 2) % 2];
  const x = lerp(from[0], to[0], f), z = lerp(from[1], to[1], f), y = SANDY + 2.2 + 4 * Math.sin(Math.PI * f);
  return {ball:[COURT.x + x, y, COURT.z + z], hitter:near ? (j / 2) % 2 : 2 + ((j - 1) / 2) % 2, f, text:null};
}
const PLAYERS = [[-2, -3.2], [2, -3.6], [-2, 3.4], [2, 3.0]];
function drawVolley(it, m, api) {
  const pose = volleyPose(it, m), net = [COURT.x, SANDY, COURT.z];
  if (inView(api, net)) api.sprite(B.volleyNet(net));
  const ps = PLAYERS.map(([dx, dz], i) => {
    const jump = pose.hitter === i && pose.f < 0.15 ? 0.5 * Math.sin(Math.PI * pose.f / 0.15) : 0;
    return person(api, `volley${i}`, {shirt:it.shirts[i < 2 ? 0 : 1], pants:'#1a1a1a', long:i % 2 === 1, hat:false}, [COURT.x + dx, SANDY + jump, COURT.z + dz], {back:i >= 2 ? false : true});
  });
  if (pose.ball && inView(api, pose.ball)) api.sprite(B.volleyBall(pose.ball));
  it.crowd.forEach((c, i) => person(api, `vcrowd${i}`, {shirt:c}, [COURT.x + (i < 4 ? -6.2 : 6.2) + (i % 2) * 0.5, SANDY, COURT.z - 3 + (i % 4) * 1.8]));
  if (pose.text) say(api, ps[pose.win ? 0 : Math.floor(m / 30) % 4], pose.text, 'player');
  if (pose.win && api.once(it, 'bravo')) api.sound('plage_bravo');
}

// --- 231 : colonie de vacances ---
function drawColonyEve(it, m, api) {
  const kidAt = (i) => [46 - COLO_V * m + 1.8 + Math.floor(i / 2) * 1.0, i % 2 ? 7.7 : 7.0];
  let mon = null, kid = null;
  { const x = 46 - COLO_V * m; if (x > JOG_TO && x < 47) mon = person(api, 'colo-m0', {shirt:COLO_CAP, pants:'#2b3046', hat:true}, [x, 0, 6.7], {walk:step(m, 3)}); }
  for (let i = 0; i < it.kids; i++) {
    const [x, z] = kidAt(i); if (x < JOG_TO || x > 47) continue;
    const s = person(api, `colo-k${i}`, {h:28, shirt:COLO_CAP, long:i % 3 === 0}, [x, 0, z], {walk:step(m + i * 0.2, 3)});
    if (inView(api, s.pos)) api.sprite(B.backpack(s.pos, it.bags[i], s.px));
    if (i === 3) kid = s;
  }
  { const x = 46 - COLO_V * m + 1.8 + it.kids / 2 + 1; if (x > JOG_TO && x < 47) person(api, 'colo-m1', {shirt:COLO_CAP, pants:'#2b3046', long:true}, [x, 0, 7.3], {walk:step(m, 3)}); }
  // le car est garé dans la rue derrière la promenade (vu du drone)
  if (api.flying()) drawCoach3d(api, [BUS_X, 0, -10.2], '#2a6fb5', -1); // autocar en 3D
  const lx = 46 - COLO_V * m; // la tête du groupe passe devant le stand
  if (lx < 30 && lx > 22) say(api, mon, it.says[0].text, 'colo-m0');
  else if (lx <= 22 && lx > 14) say(api, kid, it.says[1].text, 'colo-k3');
  else if (lx <= 14 && lx > 6) camSay(api, it.says[2].text);
}
function drawColonyBeach(it, m, api) {
  const [cx, cy, cz] = it.center, holder = Math.floor(m / 2.5) % it.kids;
  const at = (i) => { const a = i / it.kids * Math.PI * 2 + 0.3; return [cx + Math.cos(a) * 3.2, cy, cz + Math.sin(a) * 2.4]; };
  const kids = [];
  for (let i = 0; i < it.kids; i++) kids.push(person(api, `colo-b${i}`, {h:28, shirt:COLO_CAP, long:i % 3 === 0}, at(i), {walk:i === holder && step(m, 4)}));
  person(api, 'colo-mb', {shirt:COLO_CAP, pants:'#2b3046', hat:true}, [cx, cy, cz]);
  const f = frac(m / 2.5), a = at(holder), b = at((holder + 3) % it.kids);
  const ball = [lerp(a[0], b[0], f), cy + 0.9 + 1.6 * Math.sin(Math.PI * f), lerp(a[2], b[2], f)];
  if (inView(api, ball)) api.sprite(api.art.ball ? api.art.ball(ball) : B.volleyBall(ball));
  if (frac(m / 20) < 0.3) say(api, kids[Math.floor(m / 20) % it.kids], it.says[Math.floor(m / 20) % it.says.length].text, 'colo-kid');
}

// --- 170, 234 : course à pied ---
function drawRace(it, m, api) {
  it.runners.forEach((rn, i) => {
    const x = RACE_FROM + rn.v * (m - rn.s); if (x < RACE_FROM || x > RACE_TO) return;
    const s = person(api, `run${i}`, {...JOGGER, shirt:rn.shirt, long:rn.long}, [x, 0, rn.z], {walk:step(m + i * 0.13, 6)});
    if (!inView(api, s.pos)) return;
    const q = api.flying() ? null : api.project(s.pos);
    api.sprite(B.bib(s.pos, s.px, rn.num, !q || q[2] < 22));
  });
  const crowd = it.crowd.map((c, i) => person(api, `rcrowd${i}`, {shirt:c.shirt}, [c.x, 0, 9.65]));
  if (m < it.dur - 15 && frac(m / 12) < 0.5) say(api, crowd[Math.floor(m / 12) % crowd.length], it.says[Math.floor(m / 12) % it.says.length].text, 'crowd');
}

// --- 236 : régates ---
const LOOP = [...MARKS, MARKS[0]];
const LOOP_LEN = LOOP.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - LOOP[i][0], p[1] - LOOP[i][1]), 0);
function alongLoop(d) {
  d = ((d % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
  for (let i = 1; i < LOOP.length; i++) { const a = LOOP[i - 1], b = LOOP[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) return {x:a[0] + (b[0] - a[0]) * d / l, z:a[1] + (b[1] - a[1]) * d / l, dir:b[0] >= a[0] ? 1 : -1}; d -= l; }
  return {x:LOOP[0][0], z:LOOP[0][1], dir:1};
}
function drawRegatta(it, m, api) {
  for (const [x, z] of MARKS) { const p = [x, -2.55, z]; if (inView(api, p)) api.sprite(B.buoy(p)); }
  const cb = [MARKS[0][0] + 16, -2.55, MARKS[0][1] - 4]; // bateau du comité, au mouillage sur la ligne de départ (boat3d.js)
  if (inView(api, cb)) {
    if (!api.mesh) api.sprite(B.committeeBoat(cb, m < it.startAt + 4));
    else drawBoat(api, 'committee', cb[0], cb[1], cb[2], -1, {swell:0.45, phase:0.4, extra:[committeeFlags(m < it.startAt + 4, performance.now() / 1000)],
      decals:(p, sc) => [...flankText('committee', p, sc.project, sc.camF, sc.camPos, [{x:6.3, text:'COMITÉ DE COURSE', size:22, w:3.4, color:'#1f3a6e', f:0.4}]),
        cabinPilot('committee', p, sc.project, sc.camF, sc.camPos, {xa:4.6, xb:5.5, yw0:BOATS.committee.free + 0.77, yw1:BOATS.committee.free + 1.27, z0:0.6, z1:BOATS.committee.WID - 0.6}, {coat:'#1f3a6e', hat:'#f2f2f2'}),
        ...deckCrew('committee', p, sc.project, sc.camF, [{x:1.8, y:BOATS.committee.free + 0.02, look:{coat:'#d8312f', hat:'#f2f2f2'}}])]});
  }
  it.boats.forEach((b, i) => {
    let q;
    if (m < it.startAt) q = {x:MARKS[0][0] - 6 + i * 3 + Math.sin(m * 0.2 + i) * 2, z:MARKS[0][1] - 4 + (i % 2) * 2, dir:i % 2 ? 1 : -1};
    else q = alongLoop(b.off + b.v * (m - it.startAt));
    const p = [q.x, -2.55, q.z];
    if (inView(api, p)) api.sprite(B.sailboat(p, b.sail, q.dir, m < it.startAt ? 0.3 : 1));
  });
  if (m >= 10 && m < it.dur - 30) {
    const crowd = it.crowd.map((c, i) => person(api, `sea${i}`, {shirt:c}, [1 + i * 3.1, 0, 9.85], {back:true}));
    if (m >= it.startAt && m < it.startAt + BUB) say(api, crowd[2], it.says[0].text, 'crowd');
    else if (m > it.startAt + 20 && frac(m / 25) < 0.24) say(api, crowd[Math.floor(m / 25) % crowd.length], it.says[1 + Math.floor(m / 25) % (it.says.length - 1)].text, 'crowd');
  }
  if (m >= it.startAt && api.once(it, 'coup')) api.sound('plage_coup');
}

// --- 237 : cerfs-volants ---
function kitePos(it, k, i, m) {
  const up = clamp01((m - 4 * i) / 10) * (it.wind >= 2 ? 1 : 0.3);
  return [k.x + 6 + Math.sin(m * 0.15 + k.ph) * 1.5, SANDY + 1 + k.h * up, k.z + 18 + Math.cos(m * 0.11 + k.ph) * 1];
}
function drawKites(it, m, api) {
  const wet = !!api.scene?.raining, n = wet ? 0 : kitesUp(it, m), lines = [], flyers = []; // sous une averse, on les pose
  it.kites.forEach((k, i) => {
    const f = flyers[i] = person(api, `kite${i}`, {shirt:SHIRTS[i % SHIRTS.length], hat:i % 3 === 0}, [k.x, SANDY, k.z], {back:true});
    if (i >= n) return;
    const p = kitePos(it, k, i, m);
    if (inView(api, p)) api.sprite(B.kite(p, k.kind, m * 0.5 + k.ph));
    lines.push([[k.x + 0.35, SANDY + f.h * 0.75, k.z], [p[0], p[1] + 1.4, p[2]]]);
  });
  if (wet) return;
  if (lines.length) api.overlay((g, project) => {
    g.save(); g.strokeStyle = 'rgba(40,40,40,0.45)'; g.lineWidth = 0.8; g.beginPath();
    for (const [a, b] of lines) { const qa = project(a), qb = project(b); if (qa && qb) { g.moveTo(qa[0], qa[1]); g.quadraticCurveTo((qa[0] + qb[0]) / 2, (qa[1] + qb[1]) / 2 + 12, qb[0], qb[1]); } }
    g.stroke(); g.restore();
  });
  if (it.wind < 2) { if (m >= 15 && m < 15 + BUB) say(api, flyers[0], TX.cerfs.calm, 'flyer'); }
  else if (m >= 20 && frac(m / 30) < 0.2) say(api, flyers[Math.floor(m / 30) % Math.min(n, flyers.length)], TX.cerfs.ok[Math.floor(m / 30) % TX.cerfs.ok.length], 'flyer');
}

// --- 238 : concours de pêche ---
function drawFishing(it, m, api) {
  const n = it.rods.length, packed = it.weighAt + WEIGH;
  it.rods.forEach((rd, i) => {
    if (m >= packed + (n - i) * 3) return; // on remballe, de la droite vers la gauche
    const per = Math.floor(m / 7), bite = m < it.weighAt && hash(i * 13 + per) < 0.14;
    const pos = [rd.x, SANDY, rd.z]; if (inView(api, pos)) api.sprite(B.rod(pos, bite ? 0.5 + 0.3 * Math.sin(m * 6) : 0));
    const a = person(api, `fish${i}`, {shirt:rd.shirt, pants:'#5a3a2a', hat:i % 2 === 0}, [rd.x - 1.2, SANDY, rd.z - 1.4], {walk:bite && step(m, 4)});
    if (bite && frac(m / 7) < 0.6 && i === Math.floor(hash(per) * n)) say(api, a, TX.peche.bite[per % TX.peche.bite.length], 'angler');
  });
  if (m >= it.weighAt && m < packed) {
    const tp = [16, 0, 8.4]; // en haut de l'escalier de la plage
    if (inView(api, tp)) api.sprite(B.weighTable(tp, m >= it.weighAt + 3));
    const judge = person(api, 'judge', {shirt:'#ffffff', pants:'#2b3046', hat:true}, [16, 0, 9.1]);
    person(api, 'fishw0', {shirt:it.rods[3].shirt, pants:'#5a3a2a'}, [14.4, 0, 7.6]); person(api, 'fishw1', {shirt:it.rods[6].shirt, pants:'#5a3a2a', hat:true}, [17.8, 0, 7.5]);
    // annonce du gagnant, répétée : le drone peut passer pendant la pesée
    const u = (m - it.weighAt) % (WEIGH / 2);
    if (u >= 4 && u < 4 + BUB) { say(api, judge, TX.peche.weigh, 'judge'); if (api.once(it, 'bravo')) api.sound('plage_bravo'); }
  }
}

// --- 289 : drapeaux américains à côté des drapeaux français, sur deux réverbères de la digue (le 4 juillet) ---
function drawUsFlags(it, m, api) {
  const P = api.pos;
  for (const x of P.LAMPS_X) {
    const pos = [x + 0.02, 0, P.LAMP_Z];
    if (inView(api, pos)) api.sprite(B.lampFlags(pos, (it.t + m) * 0.9 + x), true);
  }
}

// --- 245 : course cycliste (rue derrière la promenade : vue du drone ; spectateurs sur la promenade) ---
function drawCycling(it, m, api) {
  const crowd = it.crowd.map((c, i) => person(api, `ccrowd${i}`, {shirt:c.shirt}, [c.x, 0, 0.3], {back:true}));
  const pass = cyclingPass(it, m);
  if (!pass) return;
  if (api.once(it, `klaxon${pass.k}`)) api.sound('plage_klaxon');
  if (api.flying()) {
    const X = pass.x;
    // en 3D (events-beach-3d.js) : motos d'escorte, coureurs sur leurs vélos, voiture d'assistance, voiture de fin de course
    for (const [d, z] of [[0, -7.6], [6, -8.8]]) { const x = X - d; if (Math.abs(x) < 140) drawEscort3d(api, x, z, 1, {jacket:'#1f3a6e', helmet:'#ffffff'}); }
    drawPeloton(api, it.riders.map((rd, i) => ({x:X - rd.d, z:rd.z, dir:1, jersey:rd.jersey, helmet:'#ffffff', ph:m * 6 + i})).filter((r) => Math.abs(r.x) < 140));
    for (const [d, kind] of [[92, 'suiveuse'], [100, 'fin']]) { const x = X - d; if (Math.abs(x) < 140) drawVehicle3d(api, [x, 0, -8.4], kind, '#ffffff', 1, kind === 'suiveuse', d); }
  }
  if (pass.x > -40 && pass.x < 0) say(api, crowd[1], TX.cycliste.cheer[0], 'crowd');
  else if (pass.x >= 0 && pass.x < 60) say(api, crowd[4], TX.cycliste.cheer[1], 'crowd2');
  else if (pass.k === 0 && pass.x >= 60 && pass.x < 100) camSay(api, TX.cycliste.camille);
}

const DRAW = {castles:drawCastles, usflag:drawUsFlag, tourists:drawTourists, traffic:drawTraffic, beachfull:drawBeachFull, joggers:drawJoggers,
  visit:drawVisit, posters:drawPosters, volley:drawVolley, colonyEve:drawColonyEve, colonyBeach:drawColonyBeach, race:drawRace,
  regatta:drawRegatta, kites:drawKites, fishing:drawFishing, cycling:drawCycling, usflags:drawUsFlags};
/** Une image d'un item du module (m : minutes depuis son début). */
export function drawBeach(it, m, api) { DRAW[it.kind]?.(it, m, api); }

/** Vol du drone qui cadre l'événement (une fois par item, quand un vol est permis), ou null. */
export function flightBeach(it, m) {
  switch (it.kind) {
    case 'castles': return m >= 270 && m < it.juryAt ? frameFlight([27, SANDY, 42], {from:[22, 24, 20], fov:55, hold:5}) : null;
    case 'traffic': return m >= 14 && m < 60 ? frameFlight([-26, 0, -8], {from:[-40, 13, 16], fov:58, hold:5}) : null;
    case 'colonyEve': return m >= 6 && m < 40 ? frameFlight([BUS_X, 0, -9], {from:[BUS_X - 14, 12, 14], fov:58, hold:4}) : null;
    case 'regatta': return m >= it.startAt + 25 ? frameFlight([62, -2.5, 140], {from:[30, 26, 70], fov:55, hold:6}) : null;
    case 'kites': return m >= 60 && it.wind >= 2 ? frameFlight([22, 6, 40], {from:[6, 9, 6], fov:60, hold:5}) : null;
    case 'cycling': { const p = cyclingPass(it, m); return p && p.x >= -60 && p.x < 0 ? // au premier passage, ou au second si le drone était déjà en l'air
      frameFlight([-26, 0, -8.5], {from:[-38, 10, 12], fov:60, hold:6}) : null; }
    default: return null;
  }
}

// ---------- bruitages (audio.custom : {ctx, out, noise, tone}) ----------
function burst({ctx, out, noise}, t0, dur, freq, vol, type = 'bandpass') {
  if (!ctx || !noise) return;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(out); s.start(t0); s.stop(t0 + dur + 0.05);
}
export const BEACH_SOUNDS = {
  plage_bravo:(a) => { const t = a.ctx.currentTime; for (let k = 0; k < 26; k++) burst(a, t + k * 0.06 + Math.random() * 0.04, 0.05, 1800 + Math.random() * 1500, 0.05); }, // applaudissements
  plage_coup:(a) => { const t = a.ctx.currentTime; burst(a, t, 0.5, 300, 0.4, 'lowpass'); a.tone(70, t, 0.4, 'sine', 0.2, 40); }, // coup de canon du départ
  plage_klaxon:(a) => { const t = a.ctx.currentTime; for (const [f, at] of [[392, 0], [330, 0.32], [392, 0.7]]) a.tone(f, t + at, 0.26, 'square', 0.05); }, // klaxons de la caravane
};

registerAnimations({id:'events-beach', plan:planBeach, draw:drawBeach, flight:flightBeach, sounds:BEACH_SOUNDS});
