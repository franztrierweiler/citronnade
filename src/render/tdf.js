// Tour de France à Villers (V3, catalogue n° 288 et 290 ; 5 juillet, jour fixe de events.js, demande ×8 même par temps frais (minClass), promeneurs ×15) :
// - n° 288 : dès 11 h, les spectateurs se massent sur les trottoirs de l’avenue du front de mer, derrière la digue, et au bord de la digue côté rue (drapeaux français, jaunes,
//   à pois, normands) ; vers 11 h 30, la caravane publicitaire (chars aux marques inventées, objet géant sur le toit) défile au pas
//   en klaxonnant et lance casquettes et bonbons ; vers 13 h, le peloton passe : motos de la gendarmerie, voiture rouge de la
//   direction de course, moto de la télévision, maillot jaune en tête, une quarantaine de coureurs aux maillots colorés, voitures
//   d'équipe avec les vélos sur le toit, voiture-balai ; l'hélicoptère de la télévision suit au-dessus de la rue.
//   Répliques : « Allez, allez ! », « Le maillot jaune ! », Camille : « Le Tour de France devant mon stand ! ».
// - n° 290 : Camille est un peu dépassé par la foule, mais il tient le coup : il s'essuie le front entre deux verres (geste
//   'brow', camille.js), quelques répliques dans la journée, et le soir « Quelle journée… mais j'ai tenu ! » ; un gros plan
//   de Camille essoufflé (closeups.js, sujet 'puff').
// Véhicules en 3D (tdf-art.js) ; coureurs et spectateurs en sprites. Plan pur, testé sous Node ; générateur propre (registre) :
// ventes et autres animations inchangées. La demande et la foule de la digue sont dans events.js (demand, crowd).
import { BUB } from '../lecture.js';
import { registerAnimations } from './registry.js';
import { eventsOn } from '../sim/events.js';
import { CAMERA } from './camera.js';
import { FLOATS, floatModel, teamCarModel, directorModel, broomModel, motoModel, carPose, modelMeshes, heliMeshes, sideText,
  riderSprite, giftSprite, flagSprite } from './tdf-art.js';

export const TDF_N = 288, CAMILLE_N = 290, TDF_EVENT = 'tour';
export const TDF_TX = {
  press:'Des vues exceptionnelles en drone pour le média Teurgoule TV !',
  cheer:'Allez, allez !', yellow:'Le maillot jaune !', camille:'Le Tour de France devant mon stand !',
  busy:['Ouf, quelle foule !', 'Je n\'ai plus que deux mains !', 'Courage, Camille, tu tiens le coup !'],
  evening:'Quelle journée… mais j\'ai tenu !',
};
export const tdfTexts = () => [TDF_TX.press, TDF_TX.cheer, TDF_TX.yellow, TDF_TX.camille, ...TDF_TX.busy, TDF_TX.evening];

// ---------- repères ----------
export const ROAD_Z = -11;                     // axe de la course : avenue du front de mer, derrière la digue (chaussée de z −14 à −8, streets.js AVENUE)
export const SIDE_SEA = -7.4, SIDE_TOWN = -14.5, DIGUE_EDGE = -1.6; // trottoirs de l'avenue, bord de la digue côté rue
export const X_FROM = 85, X_TO = -55;          // de l'est (au loin à droite) vers l'ouest
export const CAR_V = 3, PEL_V = 6;             // mètres par minute de jeu : caravane au pas, peloton (une minute = 0,42 s)
export const CROWD_FROM = 120;
export const JOURNALIST = [10, 0, 1.2];          // journaliste de Teurgoule TV, au bord de la digue côté rue, à droite du stand
export const PRESS_LEAD = BUB + 1;               // sa réplique finit une minute avant l'entrée de la course (décollage du drone)
export const CHEER_X = 45;                     // la foule crie quand la tête de course entre dans la vue de jeu                 // spectateurs en place dès 11 h
export const CARAVAN_GAP = 15;                 // mètres entre deux chars
export const SAY_AT = [95, 330, 450];          // répliques de Camille dans la journée (minutes depuis 9 h)
export const EVENING_AT = 688;                 // le soir, avant de plier le stand
export const BROW_AT = [85, 205, 318, 440, 560], BROW_DUR = 3; // il s'essuie le front
const SHIRTS = ['#e23b2e', '#3a7bd5', '#2e9d5a', '#f2c230', '#ffffff', '#e87ab0', '#f08a24', '#7a4fb5', '#1f2a44'];
// équipes inventées : maillot, bande, couleur du cadre et de la voiture
export const TEAMS = [{jersey:'#1f5ab0', stripe:'#ffffff', car:'#1f5ab0', name:'Équipe Marée Haute'}, {jersey:'#e23b2e', stripe:'#f6d12a', car:'#e23b2e', name:'Équipe Galette'},
  {jersey:'#2e9d5a', stripe:'#ffffff', car:'#2e9d5a', name:'Équipe Bocage'}, {jersey:'#f08a24', stripe:'#1f2a44', car:'#f08a24', name:'Équipe Goéland'},
  {jersey:'#1f2a44', stripe:'#e87ab0', car:'#1f2a44', name:'Équipe Phare'}, {jersey:'#7a4fb5', stripe:'#ffffff', car:'#7a4fb5', name:'Équipe Mouette'}];
const pick = (r, a) => a[Math.floor(r() * a.length)];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * clamp01(k);

// ---------- plan ----------
function planCrowd(r) {
  const side = (z0, xs, back) => xs.map((x) => ({x:Math.round((x + (r() - 0.5) * 0.4) * 100) / 100, z:z0 + (r() - 0.5) * 0.25, back, shirt:pick(r, SHIRTS),
    kid:r() < 0.2, flag:r() < 0.55 ? pick(r, ['fr', 'fr', 'jaune', 'pois', 'normandie']) : null, ph:r() * 6}));
  const range = (a, b, step, skip) => { const out = []; for (let x = a; x <= b; x += step) if (!skip || !skip(x)) out.push(x); return out; };
  // trottoir côté digue : deux rangs ; trottoir côté ville : un rang ; bord de la digue côté rue : un rang tourné vers l'avenue
  // (face à la caméra de jeu), hors de l'emprise du stand
  // foule dense : trois rangs serrés côté digue, deux côté ville, deux au bord de la digue
  return [...side(SIDE_SEA, range(-60, 90, 0.7), true), ...side(SIDE_SEA + 0.45, range(-59.6, 90, 0.75), true), ...side(SIDE_SEA + 0.9, range(-59.3, 90, 0.85), true),
    ...side(SIDE_TOWN, range(-60, 90, 0.7), false), ...side(SIDE_TOWN - 0.45, range(-59.6, 90, 0.8), false),
    ...side(DIGUE_EDGE, range(-40, 70, 0.8, (x) => x > -8.5 && x < 8.5), false), ...side(DIGUE_EDGE - 0.5, range(-39.6, 70, 0.9, (x) => x > -8.5 && x < 8.5), false)];
}
function planCaravan(r, t) {
  const floats = [...FLOATS].sort(() => r() - 0.5), list = [...floats, floats[0], floats[1]];
  const cars = list.map((f, i) => ({f:f.id, d:i * CARAVAN_GAP, throws:[18, 6, -6].map((x) => ({x:x + (r() - 0.5) * 3, side:r() < 0.5 ? -1 : 1, color:pick(r, SHIRTS)}))}));
  return {n:TDF_N, kind:'caravan', event:TDF_EVENT, t, dur:Math.ceil((X_FROM + cars[cars.length - 1].d - X_TO) / CAR_V), cars};
}
// composition de la course (d : mètres derrière la tête ; z : écart à l'axe)
function planPeloton(r, t) {
  const riders = [{d:0, z:0, jersey:'#f6d12a', stripe:null, helmet:'#f6d12a', yellow:true}];
  const special = [{jersey:'#ffffff', stripe:'#d8312f', helmet:'#ffffff'}, {jersey:'#3fb04a', stripe:null, helmet:'#3fb04a'}]; // pois, vert
  for (let i = 0; i < 44; i++) {
    const row = Math.floor(i / 4), team = pick(r, TEAMS), sp = i === 2 ? special[0] : i === 5 ? special[1] : null;
    riders.push({d:1.9 + row * 1.7 + r() * 0.6, z:-0.85 + (i % 4) * 0.57 + (r() - 0.5) * 0.2, jersey:sp?.jersey ?? team.jersey, stripe:sp ? sp.stripe : team.stripe,
      helmet:sp?.helmet ?? (r() < 0.5 ? '#ffffff' : team.jersey), frame:team.car, ph:r() * 6});
  }
  const teams = [...TEAMS].sort(() => r() - 0.5).slice(0, 4);
  const vehicles = [
    {kind:'moto', d:-26, z:-0.4, look:'gendarme'}, {kind:'moto', d:-23, z:0.45, look:'gendarme'},
    {kind:'director', d:-16, z:0}, {kind:'moto', d:-7, z:0.7, look:'tv'},
    ...teams.map((tm, i) => ({kind:'team', d:28 + i * 9, z:0, team:TEAMS.indexOf(tm)})),
    {kind:'moto', d:65, z:0.4, look:'gendarme'}, {kind:'broom', d:73, z:0}];
  const last = Math.max(...vehicles.map((v) => v.d));
  return {n:TDF_N, kind:'peloton', event:TDF_EVENT, t, dur:Math.ceil((X_FROM + last - X_TO) / PEL_V) + 4, riders, vehicles, heli:true};
}

/** Items du jour (pur) : rien hors du Tour de France ; le 5 juillet : foule, caravane, peloton, et les moments de Camille. */
export function planTdf(day, state, r) {
  if (!eventsOn(state.seed, day).some((e) => e.id === TDF_EVENT)) return [];
  const caravan = planCaravan(r, 150 + Math.floor(r() * 10));
  const peloton = planPeloton(r, caravan.t + caravan.dur + 18 + Math.floor(r() * 8));
  const crowd = {n:TDF_N, kind:'crowd', event:TDF_EVENT, t:CROWD_FROM, dur:peloton.t + peloton.dur + 15 - CROWD_FROM, people:planCrowd(r),
    press:[caravan.t - PRESS_LEAD, peloton.t - PRESS_LEAD]}; // le journaliste annonce le drone avant la caravane et avant le peloton
  const out = [crowd, caravan, peloton];
  SAY_AT.forEach((t, i) => out.push({n:CAMILLE_N, kind:'say', t, dur:BUB, text:TDF_TX.busy[i]}));
  out.push({n:CAMILLE_N, kind:'say', t:EVENING_AT, dur:BUB, text:TDF_TX.evening});
  for (const t of BROW_AT) out.push({n:CAMILLE_N, kind:'brow', t, dur:BROW_DUR});
  return out;
}

// ---------- positions ----------
/** Tête de la course (x) à la minute m de l'item ; un véhicule ou un coureur est à x + d (derrière la tête, vers l'est). */
export const headX = (it, m) => X_FROM - (it.kind === 'caravan' ? CAR_V : PEL_V) * m;
/** Position d'un élément à distance d derrière la tête, ou null s'il n'est pas encore entré ou déjà sorti de l’avenue. */
export function along(it, m, d) {
  const x = headX(it, m) + d;
  return x > X_FROM + 1 || x < X_TO - 1 ? null : x;
}
/** Hélicoptère de la télévision : en avant du peloton, au-dessus du bord de la digue, visible de la vue de jeu ; il arrive de l’est, puis repart. */
export function heliPos(it, m) {
  const h = headX(it, m), x = Math.max(X_TO - 60, h + 16), k = clamp01(m / 6), out = clamp01((m - it.dur + 6) / 6);
  return [lerp(x + 120, x, k) - out * 80, 11 + Math.sin(m * 0.7) * 0.4 + out * 20, 2 + Math.cos(m * 0.5) * 0.6];
}
/** Objet lancé par le char c à la minute m : {pos, kind, color, spin} ou null (vol de 1,6 minute vers un spectateur). */
export function giftPose(it, m, c, th) {
  const x0 = along(it, m, c.d); if (x0 === null) return null;
  const tThrow = (X_FROM + c.d - th.x) / CAR_V, u = (m - tThrow) / 1.6; // minute où le char passe en th.x
  if (u < 0 || u > 1) return null;
  const from = [th.x, 2.2, ROAD_Z], to = [th.x - 1.5, 1.0, th.side > 0 ? SIDE_SEA : SIDE_TOWN];
  return {pos:[lerp(from[0], to[0], u), from[1] + (to[1] - from[1]) * u + 2.4 * Math.sin(Math.PI * u), lerp(from[2], to[2], u)], spin:u * 9, color:th.color};
}

// ---------- dessin ----------
const models = new Map();
const modelOf = (key, make) => { let m = models.get(key); if (!m) { m = make(); models.set(key, m); } return m; };
const floatOf = (id) => modelOf(`float-${id}`, () => floatModel(FLOATS.find((f) => f.id === id)));
const MOTO_LOOK = {gendarme:['#f2f4f6', '#1f2f5a', '#1f2f5a', false], tv:['#1f5ab0', '#1f2a44', '#f2f2f2', true]};
function vehicleModel(v) {
  if (v.kind === 'moto') return modelOf(`moto-${v.look}`, () => motoModel(...MOTO_LOOK[v.look]));
  if (v.kind === 'director') return modelOf('director', directorModel);
  if (v.kind === 'broom') return modelOf('broom', broomModel);
  return modelOf(`team-${v.team}`, () => teamCarModel(TEAMS[v.team].car, '#ffffff'));
}
// dans le champ de la caméra (vue de jeu) ; en vol, la scène écarte ce qui est loin
function inView(api, p, margin = 160) {
  if (api.flying()) return true;
  const q = api.project(p);
  return !!q && q[0] > -margin && q[0] < 960 + margin && q[1] > -220 && q[1] < 760;
}
function drawVehicle(api, M, x, z, label) {
  const p = carPose(M.K, x, -1, z);
  if (!inView(api, [x, 1, z], 260)) return;
  for (const mesh of modelMeshes(M, p, !!api.scene?.sunny)) api.mesh(mesh);
  const sc = api.scene;
  if (label && sc?.project && sc.camPos && !api.flying()) api.sprite(sideText(M, p, sc.project, sc.camF, sc.camPos, label.text, label.ink, label.sub), true);
}
// spectateur : apparence stable, il saute un peu et agite son drapeau quand la course passe tout près
function drawSpectator(api, s, i, excite, m) {
  const key = `tdf-fan-${i}`, look = {shirt:s.shirt, ...(s.kid ? {h:28} : {}), ...(s.flag && !s.back ? {extra:'flag', flag:s.flag, high:excite > 0} : {})};
  const spr = api.actor(key, () => api.art.personSprite(look, key));
  const hop = excite > 0 ? Math.abs(Math.sin(m * 9 + s.ph)) * 0.12 * excite : 0;
  spr.pos = [s.x, hop, s.z]; spr.o.back = s.back; spr.o.walk = false; spr.o.wave = m * 6 + s.ph; spr.o.high = excite > 0;
  if (!inView(api, spr.pos)) return null;
  api.sprite(spr, true);
  if (s.back && s.flag) api.sprite(flagSprite([s.x + 0.2, hop + spr.h * 0.92, s.z - 0.02], s.flag, m * 6 + s.ph), true);
  return [s.x, spr.h + 0.35 + hop, s.z];
}
// course en cours (tête de course x) pour l'enthousiasme des spectateurs ; mémorisée au dessin des items du jour
const race = {head:null, len:0};
// journaliste de Teurgoule TV : micro à la main ; il annonce le drone juste avant la caravane et avant le peloton
const drawMic = (g, o) => { const y = -o.h * 0.6; g.strokeStyle = '#2b2d33'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(5, y + 2); g.lineTo(11, y - 4); g.stroke();
  g.fillStyle = '#62646b'; g.beginPath(); g.ellipse(12, y - 6, 2.6, 3, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e8a33a'; g.fillRect(9.6, y - 3.6, 2.6, 2.6); };
/** Réplique du journaliste à la minute du jour, ou null. */
export const pressSay = (it, minute) => (it.press ?? []).some((t) => minute >= t && minute < t + BUB) ? TDF_TX.press : null;
function drawJournalist(it, m, api) {
  const spr = api.actor('tdf-journ', () => { const s = api.art.personSprite({shirt:'#e8a33a', pants:'#2a2f3a', h:41}, 'tdf-journ'), base = s.draw; s.draw = (g) => { base(g); drawMic(g, s.o); }; return s; });
  spr.pos = [...JOURNALIST]; spr.o.walk = false;
  if (!inView(api, spr.pos)) return;
  api.sprite(spr, true);
  const text = pressSay(it, it.t + m);
  if (text) api.bubble([spr.pos[0], spr.h + 0.35, spr.pos[2]], text, 'tdf-press');
}
function drawCrowd(it, m, api) {
  drawJournalist(it, m, api);
  const minute = it.t + m, heads = [];
  it.people.forEach((s, i) => {
    let ex = 0;
    if (race.head !== null && race.day === api.day() && Math.abs(race.at - minute) < 1) { const d = s.x - race.head; if (d > -race.len - 8 && d < 10) ex = 1; }
    heads[i] = drawSpectator(api, s, i, ex, m);
  });
  return heads;
}
const camSay = (api, text) => api.bubble(api.camHead(), text, 'camille');
const nearest = (it, x, heads, side) => { let best = -1, bd = Infinity; if (!it) return -1; it.people.forEach((s, i) => { if (!heads[i] || s.back !== side) return; const d = Math.abs(s.x - x); if (d < bd) { bd = d; best = i; } }); return best; };

function drawCaravan(it, m, api) {
  race.head = headX(it, m); race.len = it.cars[it.cars.length - 1].d; race.at = it.t + m; race.day = api.day();
  for (const c of it.cars) {
    const x = along(it, m, c.d); if (x === null) continue;
    const f = FLOATS.find((q) => q.id === c.f), M = floatOf(c.f);
    drawVehicle(api, M, x, ROAD_Z, {text:f.brand, ink:f.ink, sub:'Caravane du Tour'});
    if (x < 30 && x > -12 && api.once(it, `klaxon-${c.d}`)) api.sound('tdf_horns');
    for (const th of c.throws) { const g = giftPose(it, m, c, th); if (g && inView(api, g.pos)) api.sprite(giftSprite(g.pos, f.gift, g.spin, g.color), true); }
  }
}
function drawPeloton(it, m, api) {
  const h = headX(it, m), minute = it.t + m;
  race.head = h; race.len = 25; race.at = minute; race.day = api.day();
  for (const v of it.vehicles) {
    const x = along(it, m, v.d); if (x === null) continue;
    const label = v.kind === 'team' ? {text:TEAMS[v.team].name, ink:'#ffffff', sub:'Voiture d\'équipe'} : v.kind === 'director' ? {text:'Direction de course', ink:'#ffffff'}
      : v.kind === 'broom' ? {text:'Voiture-balai', ink:'#1f4f8a', sub:'Fin de course'} : null;
    drawVehicle(api, vehicleModel(v), x, ROAD_Z + v.z, label);
  }
  // sens des coureurs à l'écran : vers la gauche dans la vue de jeu, selon la caméra en vol
  const pa = api.project([h, 0, ROAD_Z]), pb = api.project([h - 1, 0, ROAD_Z]), face = pa && pb && pb[0] !== pa[0] ? Math.sign(pb[0] - pa[0]) : FACE;
  it.riders.forEach((rd, i) => {
    const x = along(it, m, rd.d); if (x === null) return;
    const pos = [x, 0, ROAD_Z + rd.z];
    if (inView(api, pos)) api.sprite(riderSprite(pos, rd.jersey, rd.helmet, face, m * 14 + (rd.ph || 0), {stripe:rd.stripe, frame:rd.frame, number:!rd.yellow}), true);
  });
  // hélicoptère de la télévision au-dessus de la plage, avec son bruit de rotor
  const hp = heliPos(it, m);
  if (inView(api, hp, 400)) {
    for (const mesh of heliMeshes(hp, Math.PI, (globalThis.performance?.now() ?? 0) / 1000 * 24)) api.mesh(mesh);
    if (api.once(it, 'rotor' + Math.floor((globalThis.performance?.now() ?? 0) / 3000))) api.sound('nh90far');
  }
  if (h < 35 && api.once(it, 'peloton')) api.sound('tdf_peloton');
  if (h < 20 && api.once(it, 'bravo')) api.sound('plage_bravo');
  // répliques : la foule, puis le maillot jaune, puis Camille
  const heads = drawHeads(api);
  // une bulle à la fois, chacune le temps de la lire : dès que la tête de course entre dans la vue de jeu (x = 45)
  const u = m - (X_FROM - CHEER_X) / PEL_V;
  if (u >= 0 && u < BUB) { const k = nearest(crowdItem, 14, heads, false); if (k >= 0) api.bubble(heads[k], TDF_TX.cheer, 'tdf-cheer'); }
  else if (u >= BUB && u < 2 * BUB) { const k = nearest(crowdItem, 5, heads, false); if (k >= 0) api.bubble(heads[k], TDF_TX.yellow, 'tdf-yellow'); }
  else if (u >= 2 * BUB && u < 3 * BUB) camSay(api, TDF_TX.camille);
}
// têtes des spectateurs de l'image (pour les bulles du peloton) : dessinées par l'item de la foule
let crowdItem = null, crowdHeads = [];
const drawHeads = () => crowdHeads;
/** Sens des coureurs à l'écran par défaut (le peloton roule vers −x : vers la gauche de la vue de jeu). */
export const FACE = -1;

function drawSay(it, m, api) { if (m < BUB) camSay(api, it.text); }

/** Une image d'un item du module. */
export function drawTdf(it, m, api) {
  if (it.kind === 'caravan' || it.kind === 'peloton') live.set(it, m);
  if (it.kind === 'crowd') { crowdItem = it; crowdHeads = drawCrowd(it, m, api); }
  else if (it.kind === 'caravan') drawCaravan(it, m, api);
  else if (it.kind === 'peloton') drawPeloton(it, m, api);
  else if (it.kind === 'say') drawSay(it, m, api);
}

// ---------- vols du drone ----------
// Le drone décolle dès l'entrée de la course (après l'annonce du journaliste), se poste au-dessus de la digue, Camille et son
// stand au premier plan, et suit la caravane puis le peloton le long de l'avenue ; il revient quand la course est passée.
// La minute de la course est lue au dessin de l'item (juste en avance rapide aussi), le temps écoulé à l'horloge réelle.
export const FOLLOW = {
  caravan:{from:2, to:4, lead:14, endHead:-30},  // regard sur les premiers chars (14 m derrière la tête)
  peloton:{from:2, to:4, lead:10, endHead:-35},  // regard sur le gros des coureurs
};
export const FOLLOW_IN = 2.5, FOLLOW_OUT = 2.5, FOLLOW_MAX = 18, FOLLOW_UP = 7.5, FOLLOW_BACK = 15;
const live = new WeakMap();
/** Dernière minute dessinée d'un item de la course (vol qui la suit). */
export const liveMinute = (it) => live.get(it) ?? 0;
const smooth = (u) => { const k = clamp01(u); return k * k * (3 - 2 * k); };
const lerpV = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Pose du drone qui suit la course : point regardé x sur l'avenue, drone au-dessus de la digue, un peu à l'est. */
export const followPose = (x) => ({pos:[x + 6, FOLLOW_UP, ROAD_Z + FOLLOW_BACK], target:[x - 3, 1, ROAD_Z], fov:60});
/** Vol qui suit la course, ou null hors de la fenêtre de décollage. */
export function followFlight(it, clock = () => (globalThis.performance?.now() ?? Date.now()) / 1000, minute = () => liveMinute(it)) {
  const f = FOLLOW[it.kind], G = {pos:[...CAMERA.pos], target:[...CAMERA.target], fov:CAMERA.fov}, start = clock();
  let endT = null;
  const aim = () => Math.max(X_TO, Math.min(X_FROM, headX(it, minute()) + f.lead));
  const pose = (t) => {
    const P = followPose(aim());
    if (t < FOLLOW_IN) { const k = smooth(t / FOLLOW_IN); return {pos:lerpV(G.pos, P.pos, k), target:lerpV(G.target, P.target, k), fov:G.fov + (P.fov - G.fov) * k}; }
    if (endT === null || t < endT) return P;
    const k = smooth((t - endT) / FOLLOW_OUT);
    return {pos:lerpV(P.pos, G.pos, k), target:lerpV(P.target, G.target, k), fov:P.fov + (G.fov - P.fov) * k};
  };
  return {kind:it.kind === 'caravan' ? 'caravane' : 'peloton', follow:true, live:true, at:pose,
    get duration() {
      const el = clock() - start;
      if (endT === null && el >= FOLLOW_IN && (headX(it, minute()) <= f.endHead || el >= FOLLOW_MAX)) endT = el;
      return endT === null ? FOLLOW_MAX + FOLLOW_IN + FOLLOW_OUT : endT + FOLLOW_OUT;
    }};
}
/** Vol qui suit la caravane ou le peloton dès leur entrée, ou null. */
export function tdfFlight(it, m) {
  const f = FOLLOW[it.kind];
  return f && m >= f.from && m < f.to ? followFlight(it) : null;
}

// ---------- sons ----------
const SOUNDS = {
  // klaxons à trois tons et petite ritournelle de la caravane
  tdf_horns({ctx, out, tone}) {
    if (!ctx || !tone) return; const t = ctx.currentTime;
    for (const [f, at] of [[523, 0], [659, 0.18], [784, 0.36], [659, 0.54], [523, 0.9], [523, 1.05]]) tone(f, t + at, 0.16, 'square', 0.04);
    void out;
  },
  // souffle du peloton qui passe : bruit qui monte et retombe, roues libres qui cliquettent
  tdf_peloton({ctx, out, noise}) {
    if (!ctx || !noise) return;
    const t = ctx.currentTime + 0.01, dur = 4, src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; src.loop = true; bp.type = 'bandpass'; bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(1800, t + 1.8); bp.frequency.exponentialRampToValueAtTime(600, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 1.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(out); src.start(t); src.stop(t + dur + 0.05);
  },
};

registerAnimations({id:'tdf', plan:(day, state, ctx) => planTdf(day, state, ctx.rng), draw:drawTdf, sounds:SOUNDS, flight:(it, m) => tdfFlight(it, m)});
