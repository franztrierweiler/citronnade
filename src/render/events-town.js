// V3, tâche A5 : grands événements de la ville et des fêtes (CDC § 9, cdc/animations-passants.md).
// Jours tirés par src/sim/events.js (eventsOn) : glacier concurrent (68), rappeur (210), rallye de voitures anciennes (239),
// trampolines et mascotte du club Dickey (214, 267), tournage (240), braderie (171), concert près du casino (232),
// camionnette du cirque Ringer (211), procession du 15 août (181), nettoyage citoyen (242), oncle Franz (71),
// client célèbre et file de curieux (92, 141), visite du maire (241), reportage photo et journal du lendemain (246),
// journaliste du magazine et dernier soir (200, 201).
// La demande de ces jours est chiffrée dans events.js ; les visiteurs qui commandent (Dickey et ses copains, bénévoles,
// client célèbre et ses curieux, maire) sont des ventes réelles planifiées par la simulation (src/sim/groups.js) :
// minute de la commande et quantité lues dans la chronologie, verres servis seulement. Plan et poses purs (testés sous Node) ;
// chaque item porte un scénario (acteurs à images clés, objets, bulles, sons) lu par drawTown (events-town-art.js).
import { BUB as READ_BUB } from '../lecture.js';
import { registerAnimations, moduleRng } from './registry.js';
import { eventsOn } from '../sim/events.js';
import { mascotDay } from '../sim/groups.js';
import { groupsFor, saleStep, stepsFor, startFor, cupTime } from './group-sale.js';
import { invitationFor, MINI_MINUTES } from '../sim/grey.js';
import { frameFlight } from './drone-view.js';
import { rainGear } from './people.js';
import { strHash } from './registry.js';
import * as ART from './events-town-art.js';
import { oldCarPose, oldCarMeshes, oldCarDecals, OLDCAR_FAR } from './oldcars.js';
import { farFrom } from './vehicle-kit.js';
import { circusPose, circusMeshes, circusDecals } from './circus-van.js';
import { drawBoat, festoonMesh, flankText, cabinPilot, deckCrew, BOATS } from './boat3d.js';
import { iceCartPose, iceCartMeshes, iceCartDecals } from './icecart.js';

export const TOWN_N = {glacier:68, rappeur:210, rallye:239, trampolines:214, dickey:267, tournage:240, braderie:171, concert:232, cirque:211,
  procession:181, nettoyage:242, benevoles:242, oncle:71, celebre:92, fans:141, maire:241, reportage:246, journal:246, magazine:200, adieu:201};

// repères de la scène (mêmes valeurs que anims.js et decor.js)
const LEFT = -12, LANE = 5.8, SPOT = [0.55, 3.15];  // allée derrière le stand, bout de la table côté file
const SAND = -2.5, STAIR_X = 15;                     // plage ; escalier vers la plage (z 10 à 13,84)
const ROAD = 7.6;                                    // voie des véhicules sur la promenade, derrière le stand
const CLOSE = 720, FOLD = 6;
const stairY = (z) => SAND * Math.min(1, Math.max(0, (z - 10) / 3.84));

// ---------- répliques (cdc/repliques.md) ----------
export const TOWN_TX = {
  glacier:{camille:'Un glacier ! À moi de bien servir.', vendor:['Glaces ! Vanille, fraise, chocolat !', 'Une bonne glace pour la plage ?'],
    client:'Une boule fraise, s\'il vous plaît !'},
  rappeur:{rap:'Yo ! Villers, ça va ou quoi ?', moan:['Baissez le son, on ne s\'entend plus !', 'C\'est la plage, pas une boîte de nuit !'],
    police:'Monsieur, on baisse le son et on me suit.', rapper:'OK, OK… Je range ma musique.', camille:'Ouf, le calme revient !'},
  rallye:{camille:'Waouh, des voitures de collection !', crowd:['Bravo ! Quelle belle carrosserie !', 'Regarde, un camion comme celui du primeur !'],
    driver:'Pouet pouet ! Bonjour la digue !'},
  dickey:[{who:'v', text:'Salut Camille ! Tope là !'}, {who:'k', text:'Maman, c\'est Dickey ! Je peux faire une photo ?'},
    {who:'v', text:'Une citronnade pour Dickey, et une pour tous mes copains !'}, {who:'c', text:'Merci Dickey, à demain aux trampolines !'}],
  trampo:'Plus haut ! Plus haut !',
  tournage:{camille:'Un tournage, ici ? Génial !', action:'Moteur… Action !', cut:'Coupez ! On la refait !', end:'C\'est dans la boîte, merci à tous !',
    actor:'Je t\'attendrai toujours sur cette digue…'},
  braderie:{camille:'La braderie ! Il y a du monde partout.', seller:['Tout à un euro, profitez-en !', 'Regardez, des livres anciens !'],
    buyer:'Vous me le faites à deux euros ?'},
  concert:{worker:'Attention, on monte la scène !', camille:'Un concert ce soir près du casino !', band:'Bonsoir Villers ! On est là pour vous !',
    crowd:'Une autre ! Une autre !'},
  cirque:{speaker:'Ce soir, sous le chapiteau, le cirque Ringer !', kid:'Maman, on peut aller au cirque ?'},
  procession:{lead:'Des fleurs pour les marins disparus.', camille:'C\'est beau, toutes ces fleurs sur l\'eau…'},
  nettoyage:{lead:'Encore une bouteille en plastique !', helper:'Mon sac est déjà plein !'},
  benevoles:[{who:'v', text:'Six citronnades pour les bénévoles !'}, {who:'c', text:'Merci d\'avoir nettoyé la plage !'},
    {who:'b1', text:'Ça donne soif, le ramassage !'}],
  oncle:[{who:'v', text:'Surprise ! Je suis venu de Paris te voir !'}, {who:'c', text:'Oncle Franz ! Une citronnade pour toi ?'},
    {who:'w0', text:'C’est Franz ! Un autographe, s’il vous plaît !'}, {who:'w1', text:'Moi aussi ! Signez ma casquette !'},
    {who:'w2', text:'Dites, Franz… vous êtes marié ?'}, {who:'v', text:'Mesdames, je suis venu voir mon neveu !'},
    {who:'c', text:'Tonton, tu as plein d’admiratrices !'},
    {who:'v', text:'Délicieuse ! Tu tiens bien ton commerce.'}, {who:'v', text:'Un gros pourboire pour ta cagnotte !'}, {who:'c', text:'Merci, tonton !'}],
  celebre:[{who:'v', text:'Une citronnade, s\'il vous plaît. Chut !'}, {who:'c', text:'Mais… vous êtes… ?'},
    {who:'v', text:'Incognito ! Tenez, un autographe.'}, {who:'c', text:'Merci ! Je le garde précieusement !'}],
  fans:{lead:'C\'était elle ! Une citronnade, vite !', other:'Elle a bu ici ? Moi aussi, j\'en veux une !'},
  maire:[{who:'v', text:'Ton ardoise est toujours là, c\'est bien !'}, {who:'c', text:'Bonjour monsieur le maire ! Une citronnade ?'},
    {who:'v', text:'Délicieuse ! Bravo, Camille !'}, {who:'c', text:'Merci, monsieur le maire !'}],
  reportage:[{who:'v', text:'Bonjour ! Presse locale : un reportage sur la digue.'}, {who:'v', text:'Une photo pour le journal ? Souris !'},
    {who:'c', text:'Ouistiti !'}, {who:'v', text:'Merci ! L\'article paraît demain.'}],
  journal:[{who:'v', text:'C\'est toi dans le journal !'}, {who:'c', text:'Oui, c\'est moi ! Une citronnade ?'}],
  journalKid:'Regarde, c\'est le petit garçon qu\'on a vu dans le journal !',
  magazine:[{who:'v', text:'Bonjour Camille ! Je suis journaliste à Cap Éco.'}, {who:'v', text:'Camille, votre secret ?'},
    {who:'c', text:'Bien écouter la météo… et sourire !'}, {who:'p', text:'Une photo pour la couverture ! Souriez !'},
    {who:'v', text:'Bravo pour votre été, Camille !'}],
  adieu:'Quel bel été… Merci, Villers !',
};
/** Toutes les répliques (tests : 2 lignes de 42 caractères au plus). */
export function townTexts() {
  const out = [];
  const walk = (v) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(TOWN_TX);
  return out;
}

// ---------- apparences ----------
const L = {
  vendor:{h:45, shirt:'#ffffff', pants:'#2b3046', hair:'#3a2a1a', add:'cap', capC:'#e87ab0'},
  rapper:{h:45, shirt:'#1a1a1a', pants:'#3a5fa0', hair:'#1a1a1a', skin:'#8a5a3a', add:'cap', capC:'#e23b2e'},
  police:{h:45, shirt:'#1f3a6e', pants:'#1f3a6e', skin:'#e0ac85', hair:'#2a1a10', extra:'kepi'},
  maire:{h:46, shirt:'#2b3046', pants:'#2b3046', glasses:true, hair:'#cfcfcf', extra:'sash'},
  oncle:{h:47, shirt:'#c9b48a', pants:'#2b3046', glasses:true, hair:'#9a9a9a', add:'jacket'},
  star:{h:45, shirt:'#f2f2f2', pants:'#1a1a1a', hair:'#e0b050', long:true, dress:true, glasses:true, hat:true, add:'shades'},
  press:{h:45, shirt:'#7a8f5a', pants:'#5a4a3a', hair:'#5e3a1e', add:'camera'},
  journo:{h:46, shirt:'#2a4f8a', pants:'#2b3046', hair:'#2a1a10', glasses:true, add:'notebook'},
  photo:{h:45, shirt:'#3d3d3d', pants:'#1a1a1a', hair:'#8a5a32', add:'camera'},
  priest:{h:46, shirt:'#f4f1e8', pants:'#f4f1e8', hair:'#cfcfcf', add:'robe'},
  worker:{h:45, shirt:'#f28c28', pants:'#2b3046', hair:'#3a2a1a', add:'vest'},
  volunteer:{h:44, shirt:'#f2e13a', pants:'#2e5f8a', add:'vest', vestC:'#d8f23a'},
  director:{h:45, shirt:'#1a1a1a', pants:'#5a4a3a', hair:'#cfcfcf', add:'beret'},
  crew:{h:44, shirt:'#5a5f66', pants:'#1a1a1a', hair:'#2a1a10', add:'cap', capC:'#1a1a1a'},
  actor:{h:47, shirt:'#7a1f2a', pants:'#1a1a1a', hair:'#1a1a1a'},
  actress:{h:44, shirt:'#f2c230', dress:true, long:true, hair:'#8a3a1a'},
  musician:{h:45, shirt:'#6b2a8a', pants:'#1a1a1a', hair:'#1a1a1a', add:'guitar'},
  singer:{h:45, shirt:'#e23b2e', pants:'#1a1a1a', hair:'#e0b050', long:true, add:'mic'},
  clown:{h:44, shirt:'#f2c230', pants:'#d8312f', hair:'#e23b2e', add:'nose'},
  kid:{h:28}, kidG:{h:27, dress:true, long:true},
  dickey:{kind:'dickey', h:56},
};
const kidLook = (i) => ({...(i % 2 ? L.kidG : L.kid), shirt:['#3a7bd5', '#e87ab0', '#2e9d5a', '#f2c230', '#d8312f', '#8a5ad8'][i % 6]});
// admiratrices de l'oncle Franz (robes, cheveux longs)
const FANS_F = [['#e87ab0', '#5a3a1a'], ['#f2c230', '#2a1a10'], ['#8a5ad8', '#d8a050'], ['#2e9d5a', '#8a3a1a'], ['#ffffff', '#1a1a1a'], ['#d8312f', '#c08040']]
  .map(([shirt, hair]) => ({h:44, shirt, hair, dress:true, long:true}));
const crowdLook = (i) => ({shirt:['#3a7bd5', '#e87ab0', '#2e9d5a', '#f2c230', '#d8312f', '#8a5ad8', '#f28c28', '#ffffff'][i % 8]});

// ---------- scénarios : acteurs à images clés [t, x, y, z] (t relatif au début de l'item) ----------
const lerp = (a, b, k) => a + (b - a) * k;
/** Position à la minute m sur des images clés [[t, x, y, z]…] ; null hors de [premier t, dernier t]. */
export function keyAt(kf, m) {
  if (!kf.length || m < kf[0][0] || m > kf[kf.length - 1][0]) return null;
  for (let i = 1; i < kf.length; i++) {
    const a = kf[i - 1], b = kf[i];
    if (m <= b[0]) {
      const k = b[0] > a[0] ? (m - a[0]) / (b[0] - a[0]) : 1;
      return {x:lerp(a[1], b[1], k), y:lerp(a[2], b[2], k), z:lerp(a[3], b[3], k), walk:Math.hypot(b[1] - a[1], b[3] - a[3]) > 0.05, dx:b[1] - a[1]};
    }
  }
  const e = kf[kf.length - 1];
  return {x:e[1], y:e[2], z:e[3], walk:false, dx:0};
}
// trajet à vitesse v (m par minute de jeu) le long de points [x, y, z], à partir de t0 : images clés
function route(t0, pts, v) {
  const kf = [[t0, ...pts[0]]];
  let t = t0;
  for (let i = 1; i < pts.length; i++) { t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]) / v; kf.push([t, ...pts[i]]); }
  return kf;
}
const endOf = (kf) => kf[kf.length - 1][0];
const wait = (kf, until) => { const e = kf[kf.length - 1]; if (until > e[0]) kf.push([until, e[1], e[2], e[3]]); return kf; };
const join = (kf, more) => { kf.push(...more.slice(kf.length && more[0][0] === kf[kf.length - 1][0] ? 1 : 0)); return kf; };

// visiteur au stand : allée depuis la gauche, attente éventuelle (hold : tour en skate), répliques, départ
function visitorKf(visit, hold, talk, spot = SPOT, lag = 0) {
  const path = [[LEFT - lag, 0, LANE], [spot[0], 0, LANE], [spot[0], 0, spot[1]]];
  const len = Math.abs(spot[0] - LEFT + lag) + Math.abs(LANE - spot[1]), v = len / visit;
  const kf = route(0, path, v), stay = visit + hold + talk;
  wait(kf, stay);
  return join(kf, route(stay, [...path].reverse(), v));
}
function visitorScript(it, look, companions = []) {
  const hold = it.hold || 0, talk = it.steps.length * it.bub, t0 = it.visit + hold;
  const actors = [{id:'v', look, kf:visitorKf(it.visit, hold, talk)}];
  companions.forEach((c, i) => actors.push({id:c.id, look:c.look, kf:visitorKf(it.visit, hold, talk, c.spot, 1.2 * (i + 1))}));
  const lines = it.steps.map((s, k) => ({t:t0 + k * it.bub, dur:it.bub, who:s.who, text:s.text}));
  return {actors, props:[], lines, sounds:[], flashes:[], talk0:t0};
}

// scénarios par sorte d'item ; chacun renvoie {actors, props, lines, sounds, flashes, cam?}
const S = {
  glacier(it) { // le marchand pousse son chariot depuis la droite, l'installe, des clients viennent ; il repart le soir
    const X = 16, Z = 7.9, end = it.dur;
    const cart = route(0, [[42, 0, Z], [X, 0, Z]], 3.5), back = route(end - 8, [[X, 0, Z], [42, 0, Z]], 3.5);
    const vendor = join(wait(route(0, [[43.4, 0, Z - 0.3], [X + 1.4, 0, Z - 0.3]], 3.5), end - 8), route(end - 8, [[X + 1.4, 0, Z - 0.3], [43.4, 0, Z - 0.3]], 3.5));
    const actors = [{id:'g', look:L.vendor, kf:vendor}], lines = [{t:12, dur:6, who:'c', text:TOWN_TX.glacier.camille}];
    for (let k = 0, t = 20; t + 14 < end - 10; k++, t += 34) { // un client toutes les 34 minutes
      const id = 'q' + k, from = k % 2 ? [40, 0, 6.3] : [LEFT, 0, 6.3], at = [X - 1.1, 0, Z - 0.5];
      const kf = route(t, [from, at], 4.5); wait(kf, endOf(kf) + 4); join(kf, route(endOf(kf), [at, [k % 2 ? LEFT : 40, 0, 6.3]], 4.5));
      actors.push({id, look:crowdLook(k), kf, cupFrom:endOf(route(t, [from, at], 4.5)) + 3});
      if (k % 3 === 0) lines.push({t:endOf(route(t, [from, at], 4.5)), dur:6, who:id, text:TOWN_TX.glacier.client});
    }
    for (let t = 40, k = 0; t < end - 20; t += 95, k++) lines.push({t, dur:6, who:'g', text:TOWN_TX.glacier.vendor[k % 2]});
    return {actors, props:[{kind:'iceCart', kf:join(wait(cart, end - 8), back)}], lines, sounds:[], flashes:[]};
  },
  rappeur(it) { // il s'installe sur la plage avec son gros poste ; les vacanciers se plaignent ; la police l'emmène
    const R = [5, SAND, 24], play = 9, police0 = 30, rapperIn = route(0, [[34, SAND, 26], R], 3.4);
    const toStairTop = [STAIR_X, 0, 9.4], stairFoot = [STAIR_X, SAND, 14.1];
    const pol = route(police0, [[44, 0, 9.0], [STAIR_X, 0, 9.0], toStairTop], 3.2);
    join(pol, route(endOf(pol), [toStairTop, [STAIR_X, stairY(12), 12], stairFoot, [R[0] + 1.1, SAND, R[2] - 0.2]], 2.2));
    const talk0 = endOf(pol), leave = talk0 + 12;
    wait(pol, leave);
    const out = [[R[0] + 1.1, SAND, R[2] - 0.2], stairFoot, [STAIR_X, stairY(12), 12], toStairTop, [STAIR_X, 0, 9.0], [46, 0, 9.0]];
    join(pol, route(leave, out, 2.6));
    const rap = wait(rapperIn, leave);
    join(rap, route(leave + 0.6, [R, ...out.slice(1).map((p) => [p[0] - 0.9, p[1], p[2]])], 2.6));
    const moan1 = [1.6, SAND, 23.2], moan2 = [8.8, SAND, 25.6];
    const end = endOf(pol);
    const actors = [{id:'r', look:L.rapper, kf:rap}, {id:'p', look:L.police, kf:pol},
      {id:'m1', look:{...crowdLook(2), add:'towel'}, kf:[[0, ...moan1], [end, ...moan1]]}, {id:'m2', look:crowdLook(5), kf:[[0, ...moan2], [end, ...moan2]]}];
    const props = [{kind:'boombox', kf:join(wait([[0, 34.5, SAND, 25.8], [play, R[0] + 0.6, SAND, R[2] - 0.1]], leave), [[leave + 0.6, R[0] + 0.6, SAND, R[2] - 0.1], [leave + 0.7, -999, 0, 0]])}];
    const playing = [play, talk0 + 6];
    for (let t = play; t < talk0 + 6; t += 1.5) props.push({kind:'note', from:t, to:t + 3, pos:[R[0] + 0.3, SAND + 1.2, R[2]], rise:true});
    const sounds = [];
    for (let t = play; t < talk0 + 6; t += 2.5) sounds.push({t, name:'town-beat'});
    const lines = [{t:play + 1, dur:6, who:'r', text:TOWN_TX.rappeur.rap}, {t:play + 9, dur:6, who:'m1', text:TOWN_TX.rappeur.moan[0]},
      {t:play + 18, dur:6, who:'m2', text:TOWN_TX.rappeur.moan[1]}, {t:talk0, dur:6, who:'p', text:TOWN_TX.rappeur.police},
      {t:talk0 + 6, dur:6, who:'r', text:TOWN_TX.rappeur.rapper}, {t:leave + 8, dur:6, who:'c', text:TOWN_TX.rappeur.camille}];
    return {actors, props, lines, sounds, flashes:[], playing};
  },
  rallye(it) { // défilé lent de voitures anciennes sur la promenade, de droite à gauche ; spectateurs le long du muret
    const cars = it.cars, props = [], sounds = [], actors = [];
    cars.forEach((c, i) => {
      const t0 = 2 + i * 2.2, kf = route(t0, [[62, 0, ROAD], [-34, 0, ROAD]], 5.5);
      props.push({kind:'car', kf, style:c.style, color:c.color, roll:true});
      if (i % 2 === 0) sounds.push({t:t0 + 7 + i * 0.3, name:'horn'});
    });
    for (let i = 0; i < 7; i++) { const p = [2 + i * 2.4, 0, 9.9 - (i % 2) * 0.5]; actors.push({id:'s' + i, look:crowdLook(i + 1), kf:[[0, ...p], [it.dur, ...p]], clap:true}); }
    for (let i = 0; i < 3; i++) { const p = [6 + i * 3.1, 0, 5.4]; actors.push({id:'f' + i, look:crowdLook(i + 4), kf:[[0, ...p], [it.dur, ...p]], back:true}); }
    sounds.push({t:12, name:'cheer'}, {t:20, name:'cheer'});
    const lines = [{t:6, dur:6, who:'c', text:TOWN_TX.rallye.camille}, {t:12, dur:6, who:'s1', text:TOWN_TX.rallye.crowd[0]},
      {t:19, dur:6, who:'s4', text:TOWN_TX.rallye.crowd[1]}];
    return {actors, props, lines, sounds, flashes:[]};
  },
  trampolines(it) { // trois trampolines sur la plage, enfants qui sautent ; parents accoudés au muret
    const P = [[3, SAND, 22], [8, SAND, 23.5], [13, SAND, 22]], props = P.map((pos) => ({kind:'trampoline', pos})), actors = [];
    props.push({kind:'clubFlag', pos:[17, SAND, 21]});
    P.forEach((p, i) => { for (let k = 0; k < 2; k++) actors.push({id:`k${i}${k}`, look:kidLook(i * 2 + k), kf:[[0, p[0] - 0.4 + k * 0.8, p[1] + 0.45, p[2]], [it.dur, p[0] - 0.4 + k * 0.8, p[1] + 0.45, p[2]]], bounce:1.6 + k * 0.4 + i * 0.3, dry:true}); });
    actors.push({id:'anim', look:{...L.volunteer, shirt:'#3a7bd5', vestC:'#ffffff'}, kf:[[0, 10.5, SAND, 21.2], [it.dur, 10.5, SAND, 21.2]], dry:true});
    for (let i = 0; i < 3; i++) { const p = [4 + i * 3.5, 0, 10.1]; actors.push({id:'pa' + i, look:crowdLook(i + 2), kf:[[0, ...p], [it.dur, ...p]], back:true, dry:true}); }
    const lines = [];
    for (let t = 25; t < it.dur - 10; t += 80) lines.push({t, dur:6, who:'k10', text:TOWN_TX.trampo, dry:true});
    return {actors, props, lines, sounds:[], flashes:[]};
  },
  dickey(it) { return visitorScript(it, L.dickey, [{id:'k', look:kidLook(1), spot:[1.6, 4.5]}, {id:'k2', look:kidLook(4), spot:[2.4, 4.9]}]); },
  tournage(it) { // barrières le long du muret, caméra, réalisateur ; prises successives : « Action ! » puis « Coupez ! »
    const X0 = 15.5, X1 = 25.5, setup = 12, shoot = it.dur - 22, end = it.dur;
    const props = [{kind:'barrier', pos:[X0, 0, 7.4]}, {kind:'barrier', pos:[X1, 0, 7.4]}, {kind:'barrier', pos:[(X0 + X1) / 2 - 2.6, 0, 7.0]},
      {kind:'barrier', pos:[(X0 + X1) / 2 + 2.6, 0, 7.0]}, {kind:'filmCamera', pos:[20, 0, 7.7]}, {kind:'chair', pos:[17.4, 0, 7.8]}, {kind:'spot', pos:[23.6, 0, 8.0]}];
    for (const p of props) { p.from = 0; p.to = end; }
    const lines = [{t:setup - 6, dur:6, who:'c', text:TOWN_TX.tournage.camille}], actors = [];
    const takes = [];
    for (let t = setup; t + 9 <= setup + shoot; t += 9) takes.push(t);
    const a1 = [], a2 = [];
    for (const t of takes) {
      lines.push({t, dur:3, who:'d', text:TOWN_TX.tournage.action}, {t:t + 6, dur:3, who:'d', text:TOWN_TX.tournage.cut});
      props.push({kind:'clap', from:t - 0.8, to:t + 0.4, pos:[20.6, 1.2, 9.4]});
      a1.push([t, 17.5, 0, 9.8], [t + 5.5, 20.4, 0, 9.8], [t + 9, 17.5, 0, 9.8]);
      a2.push([t, 23.5, 0, 9.8], [t + 5.5, 20.8, 0, 9.8], [t + 9, 23.5, 0, 9.8]);
    }
    if (takes.length > 1) lines.push({t:takes[1] + 3, dur:3, who:'a1', text:TOWN_TX.tournage.actor});
    lines.push({t:setup + shoot + 1, dur:6, who:'d', text:TOWN_TX.tournage.end});
    const stay = (p) => [[0, ...p], [end, ...p]];
    actors.push({id:'d', look:L.director, kf:stay([17.9, 0, 7.4])}, {id:'cr', look:L.crew, kf:stay([20.6, 0, 7.2])}, {id:'cl', look:L.crew, kf:stay([19.2, 0, 8.7])},
      {id:'a1', look:L.actor, kf:[[0, 17.5, 0, 9.8], ...a1, [end, 17.5, 0, 9.8]]}, {id:'a2', look:L.actress, kf:[[0, 23.5, 0, 9.8], ...a2, [end, 23.5, 0, 9.8]]});
    for (let i = 0; i < 4; i++) { const p = [13.6 - (i % 2) * 0.8, 0, 5.6 + i * 0.9]; actors.push({id:'cu' + i, look:crowdLook(i + 3), kf:stay(p), back:true}); }
    return {actors, props, lines, sounds:[], flashes:[]};
  },
  braderie(it) { // étals le long du muret (vus depuis le stand), vendeurs derrière ; chineurs qui flânent d'un étal à l'autre
    const props = [], actors = [], lines = [{t:10, dur:6, who:'c', text:TOWN_TX.braderie.camille}], end = it.dur;
    const XS = [4.5, 11, 16.5, 22, 33], Z = 8.7;
    XS.forEach((x, i) => { props.push({kind:'stall', pos:[x, 0, Z], cloth:i, from:0, to:end}); actors.push({id:'v' + i, look:crowdLook(i + 3), kf:[[0, x + 0.5, 0, Z + 0.7], [end, x + 0.5, 0, Z + 0.7]]}); });
    for (let k = 0; k < 4; k++) { // aller-retour le long des étals, avec des arrêts
      const z = 7.5 - (k % 2) * 0.5, kf = [[0, 6, 0, z]];
      let t = k * 9;
      for (let r = 0; t < end; r++) {
        const seq = r % 2 ? [...XS].reverse() : XS;
        for (const x of seq) { kf.push([t += 2.4, x, 0, z], [t += 4 + (k % 3), x, 0, z]); }
      }
      actors.push({id:'b' + k, look:crowdLook(k), kf:kf.filter((e) => e[0] < end).concat([[end, kf[kf.length - 1][1], 0, z]])});
    }
    for (let t = 30, k = 0; t < end - 20; t += 70, k++) lines.push({t, dur:6, who:'v' + (k % 5), text:TOWN_TX.braderie.seller[k % 2]});
    lines.push({t:52, dur:6, who:'b0', text:TOWN_TX.braderie.buyer});
    return {actors, props, lines, sounds:[], flashes:[]};
  },
  concert(it) { // le matin, des employés montent la scène ; le soir, concert et public
    const SX = 22, SZ = 9.6, build0 = 0, build1 = 90, show = it.show - it.t, end = it.dur;
    const props = [{kind:'stage', pos:[SX, 0, SZ], from:0, to:end, build:[build0, build1], show}];
    const actors = [], lines = [{t:4, dur:6, who:'w0', text:TOWN_TX.concert.worker}, {t:40, dur:6, who:'c', text:TOWN_TX.concert.camille}];
    for (let i = 0; i < 3; i++) { // aller-retour entre la camionnette (hors champ) et la scène
      const kf = [[0, 44 + i, 0, 6.6 + i * 0.4]];
      for (let t = i * 4; t < build1; t += 18) { kf.push([t, 44 + i, 0, 6.6 + i * 0.4], [t + 7, SX + 2 - i * 2, 0, SZ - 1.4], [t + 9, SX + 2 - i * 2, 0, SZ - 1.4], [t + 16, 44 + i, 0, 6.6 + i * 0.4]); }
      actors.push({id:'w' + i, look:L.worker, kf, carry:true});
    }
    const stay = (p) => [[show, ...p], [end, ...p]];
    actors.push({id:'sg', look:L.singer, kf:stay([SX, 1.1, SZ - 0.4])}, {id:'gt', look:L.musician, kf:stay([SX - 1.6, 1.1, SZ - 0.5])},
      {id:'dr', look:{...L.musician, shirt:'#2a6fb5', add:''}, kf:stay([SX + 1.6, 1.1, SZ - 0.6])});
    for (let i = 0; i < 12; i++) { const p = [SX - 5 + (i % 6) * 2, 0, SZ - 2.6 - Math.floor(i / 6) * 1.1 - (i % 2) * 0.3]; actors.push({id:'pu' + i, look:crowdLook(i), kf:[[show + i * 0.8, p[0] + 10, 0, p[2]], [show + 6 + i * 0.8, ...p], [end, ...p]], back:true, sway:true}); }
    const sounds = [];
    for (let t = show + 8; t < end - 2; t += 6) sounds.push({t, name:'town-band'});
    for (let t = show + 8; t < end - 2; t += 1.2) props.push({kind:'note', from:t, to:t + 3.5, pos:[SX + ((t * 7) % 5) - 2.5, 3.2, SZ], rise:true});
    lines.push({t:show + 6, dur:6, who:'sg', text:TOWN_TX.concert.band}, {t:end - 20, dur:6, who:'pu3', text:TOWN_TX.concert.crowd});
    sounds.push({t:end - 21, name:'cheer'});
    return {actors, props, lines, sounds, flashes:[]};
  },
  cirque(it) { // camionnette rouge et jaune, haut-parleur sur le toit, enfants qui courent derrière
    const kf = route(0, [[-34, 0, ROAD], [62, 0, ROAD]], 6);
    const props = [{kind:'circusVan', kf, roll:true}], actors = [];
    for (let i = 0; i < 3; i++) actors.push({id:'k' + i, look:kidLook(i + 2), kf:route(3.2 + i * 0.5, [[-34, 0, ROAD - 0.9 - i * 0.3], [40, 0, ROAD - 0.9 - i * 0.3]], 5.4)});
    const lines = [{t:5, dur:7, who:'van', text:TOWN_TX.cirque.speaker}, {t:12, dur:6, who:'k1', text:TOWN_TX.cirque.kid}];
    actors.push({id:'van', look:L.clown, kf:kf.map(([t, x, y, z]) => [t, x + 0.6, y + 0.7, z - 0.3]), hidden:true});
    return {actors, props, lines, sounds:[{t:4, name:'town-circus'}, {t:11, name:'town-circus'}], flashes:[]};
  },
  procession(it) { // procession sur la promenade jusqu'au muret ; un bateau dépose une couronne de fleurs sur la mer
    const stop0 = 18, stop1 = stop0 + 16, end = it.dur, actors = [], props = [];
    const people = [{id:'pr', look:L.priest}, {id:'bn', look:{...crowdLook(1), add:'banner'}}, ...Array.from({length:7}, (_, i) => ({id:'f' + i, look:{...crowdLook(i + 2), add:'flowers'}}))];
    people.forEach((p, i) => {
      const row = Math.floor(i / 2), side = i % 2, x = 4 + row * 1.3 + side * 0.5, z = 8.2 + side * 0.8, wallZ = 9.9;
      const kf = route(row * 1.2, [[46 + row * 1.3, 0, z], [x, 0, z]], 2.6);
      join(kf, route(Math.max(endOf(kf), stop0), [[x, 0, z], [x, 0, wallZ - side * 0.15]], 1.2)); wait(kf, stop1);
      join(kf, route(stop1, [[x, 0, wallZ - side * 0.15], [x, 0, z], [-30 + row * 1.3, 0, z]], 2.6));
      actors.push({...p, kf, back:(m) => m >= stop0 + 1 && m < stop1});
    });
    const boat = [[0, 30, 0, 78], [stop0, 9, 0, 76], [stop1 + 8, 9, 0, 76], [end, -20, 0, 80]];
    props.push({kind:'boat', kf:boat});
    props.push({kind:'flowersSea', from:stop0 + 2, to:end, pos:[9, 0.05, 74.5], spread:[stop0 + 2, stop1 + 10]});
    for (let i = 0; i < 6; i++) props.push({kind:'petal', from:stop0 + 2 + i * 1.2, to:stop0 + 5 + i * 1.2, pos:[5 + i * 0.9, 1.4, 10.2], fall:true, c:i});
    const lines = [{t:stop0 + 2, dur:6, who:'pr', text:TOWN_TX.procession.lead}, {t:stop0 + 9, dur:6, who:'c', text:TOWN_TX.procession.camille}];
    return {actors, props, lines, sounds:[], flashes:[]};
  },
  nettoyage(it) { // bénévoles en gilet sur la plage : ils se penchent, ramassent, les sacs se remplissent
    const actors = [], props = [], lines = [], end = it.dur;
    for (let i = 0; i < 5; i++) {
      const kf = [], x0 = -2 + i * 4, z0 = 19 + (i % 3) * 2.5;
      for (let t = 0, k = 0; t < end; t += 6, k++) kf.push([t, x0 + ((k * 37 + i * 11) % 9) * 0.5, SAND, z0 + ((k * 23 + i * 7) % 7) * 0.6]);
      kf.push([end, kf[kf.length - 1][1], SAND, kf[kf.length - 1][3]]);
      actors.push({id:'n' + i, look:{...L.volunteer, shirt:crowdLook(i).shirt}, kf, bend:true, bag:true});
    }
    for (let i = 0; i < 4; i++) props.push({kind:'trashBag', from:20 + i * 18, to:end, pos:[STAIR_X - 3 + i * 0.6, SAND, 17.5]});
    lines.push({t:15, dur:6, who:'n1', text:TOWN_TX.nettoyage.lead}, {t:end - 30, dur:6, who:'n3', text:TOWN_TX.nettoyage.helper});
    return {actors, props, lines, sounds:[], flashes:[]};
  },
  benevoles(it) {
    return visitorScript(it, {...L.volunteer, shirt:'#3a7bd5'}, [1, 2, 3, 4, 5].map((i) => ({id:'b' + i, look:{...L.volunteer, shirt:crowdLook(i).shirt},
      spot:[0.4 + ((i - 1) % 3) * 1.15, 4.6 + Math.floor((i - 1) / 3) * 0.75]})));
  },
  oncle(it) { // l'oncle Franz, entouré d'admiratrices qui veulent un autographe (et savoir s'il est marié)
    const sc = visitorScript(it, L.oncle, FANS_F.map((look, i) => ({id:'w' + i, look, spot:[0.9 + (i % 3) * 0.9, 4.7 + Math.floor(i / 3) * 0.75]})));
    const sign = sc.talk0 + 2 * it.bub; // il signe les autographes
    sc.props.push({kind:'autograph', from:sign, to:sign + 2 * it.bub, pos:[0.5, 1.05, 4.2]});
    const tip = sc.talk0 + it.steps.findIndex((s) => /pourboire/.test(s.text)) * it.bub; // le pourboire tombe dans le bocal
    sc.props.push({kind:'jar', from:tip, to:tip + 2 * it.bub, pos:[-0.75, 0.9, 3.35]}, {kind:'coin', from:tip, to:tip + 2.5, kf:[[tip, 0.4, 1.4, 3.3], [tip + 2.5, -0.75, 1.05, 3.35]]});
    sc.sounds.push({t:tip + 2.4, name:'till'});
    return sc;
  },
  celebre(it) {
    const sc = visitorScript(it, L.star);
    const sign = sc.talk0 + 2 * it.bub;
    sc.props.push({kind:'autograph', from:sign, to:sign + 2 * it.bub, pos:[-0.2, 1.05, 3.3]});
    sc.cupFrom = {v:sc.talk0 + it.bub};
    return sc;
  },
  fans(it) { // file de curieux qui accourent après le passage de la vedette
    const actors = [];
    for (let i = 0; i < 6; i++) {
      const at = [1.2 + (i % 3) * 1.1, 0, 5.0 + Math.floor(i / 3) * 0.7];
      const kf = route(i * 0.6, [[LEFT - i, 0, LANE + (i % 2) * 0.4], at], 6.5); wait(kf, it.dur - 10 + i * 0.5); join(kf, route(endOf(kf), [at, [40, 0, 6.6 + (i % 2) * 0.5]], 5));
      actors.push({id:'f' + i, look:crowdLook(i + 1), kf});
    }
    return {actors, props:[], lines:[{t:4, dur:6, who:'f0', text:TOWN_TX.fans.lead}, {t:10, dur:6, who:'f3', text:TOWN_TX.fans.other}], sounds:[], flashes:[]};
  },
  maire(it) {
    const sc = visitorScript(it, L.maire);
    for (let i = 0; i < 4; i++) { const p = [1.5 + i * 1.2, 0, 5.0 + (i % 2) * 0.6]; sc.actors.push({id:'s' + i, look:crowdLook(i + 2), kf:[[sc.talk0 - 2 + i * 0.5, 30, 0, p[2]], [sc.talk0 + 3, ...p], [it.dur - it.visit, ...p], [it.dur, 40, 0, p[2]]], clap:true}); }
    sc.sounds.push({t:sc.talk0 + 2 * it.bub + 1, name:'cheer'});
    sc.cupFrom = {v:sc.talk0 + it.bub + 2};
    return sc;
  },
  reportage(it) {
    const sc = visitorScript(it, L.press), shot = sc.talk0 + 2 * it.bub + 1;
    sc.flashes.push({t:shot, who:'v'}, {t:shot + 1.5, who:'v'});
    sc.sounds.push({t:shot, name:'town-shutter'}, {t:shot + 1.5, name:'town-shutter'});
    return sc;
  },
  journal(it) { // le lendemain du reportage : un passant montre le journal ; plus tard un enfant le reconnaît
    const sc = visitorScript(it, {...crowdLook(6), add:'newspaper'});
    const kidAt = it.kidT - it.t, mom = route(kidAt, [[40, 0, 5.2], [-20, 0, 5.2]], 2.4), kid = route(kidAt, [[39.2, 0, 4.9], [-20.8, 0, 4.9]], 2.4);
    if (kidAt < it.dur) {
      sc.actors.push({id:'mo', look:crowdLook(3), kf:mom}, {id:'kd', look:kidLook(3), kf:kid});
      sc.lines.push({t:kidAt + (39 - 2) / 2.4, dur:6, who:'kd', text:TOWN_TX.journalKid});
    }
    return sc;
  },
  magazine(it) { // le journaliste de Cap Éco et son photographe ; flashs pour la couverture
    const sc = visitorScript(it, L.journo, [{id:'p', look:L.photo, spot:[1.7, 4.4]}]), shot = sc.talk0 + 3 * it.bub + 2;
    for (let k = 0; k < 3; k++) { sc.flashes.push({t:shot + k * 1.3, who:'p'}); sc.sounds.push({t:shot + k * 1.3, name:'town-shutter'}); }
    return sc;
  },
  adieu(it) { // n° 201 : dernier soir, Camille va au muret et regarde la mer, le stand plié à côté
    const from = it.bub + FOLD, kf = route(from, [[-1.3, 0, 4.3], [-1.3, 0, 6.2], [-1.0, 0, 9.9]], 2.0);
    return {actors:[], props:[], lines:[{t:endOf(kf) + 1, dur:8, who:'c', text:TOWN_TX.adieu}], sounds:[], flashes:[], camKf:wait(kf, it.dur)};
  },
};

const cache = new WeakMap();
function scriptOf(it) {
  let sc = cache.get(it);
  if (!sc) {
    sc = S[it.kind](it);
    if (it.g) { // vente réelle : verre de chacun à la minute où il est servi (src/sim/groups.js)
      const buyers = sc.actors.filter((a) => /^(v|k\d?|b\d|f\d)$/.test(a.id));
      sc.cupFrom = {};
      buyers.forEach((a, i) => { delete a.cupFrom; sc.cupFrom[a.id] = cupTime(it.g, i, buyers.length) - it.t; });
    }
    cache.set(it, sc);
  }
  return sc;
}
const slotOf = (m) => Math.min(2, Math.max(0, Math.floor(m / 240)));

/**
 * Image d'un item à la minute m depuis son début (pur) :
 * {actors:[{id, look, x, y, z, walk, back, cup, flip, clap, bend, bounce}], props:[{kind, pos, …}], says:[{who, text}], sound, flashes:[{who, k}], cam}.
 */
export function townPose(it, m) {
  const sc = scriptOf(it), abs = it.t + m, wet = !!it.wet?.[slotOf(abs)];
  const actors = [], props = [], says = [], flashes = [];
  for (const a of sc.actors) {
    if (a.dry && wet) continue;
    const p = keyAt(a.kf, m);
    if (!p) continue;
    const back = typeof a.back === 'function' ? a.back(m) : !!a.back;
    const cup = (a.cupFrom !== undefined && m >= a.cupFrom) || (sc.cupFrom?.[a.id] !== undefined && m >= sc.cupFrom[a.id]);
    let y = p.y;
    if (a.bounce) y += 0.9 * Math.abs(Math.sin(m * a.bounce));
    actors.push({id:a.id, look:a.look, x:p.x, y, z:p.z, walk:p.walk && Math.floor(m * 4) % 2 === 0, back, cup, flip:p.dx < 0, hidden:!!a.hidden,
      clap:!!a.clap && Math.floor(m * 5) % 2 === 0, bend:!!a.bend && !p.walk && Math.floor(m / 1.5) % 2 === 0, sway:a.sway ? Math.sin(m * 3 + a.id.length) : 0,
      carry:!!a.carry, bag:!!a.bag});
  }
  for (const pr of sc.props) {
    if (pr.from !== undefined && (m < pr.from || m >= pr.to)) continue;
    let pos = pr.pos;
    if (pr.kf) { const p = keyAt(pr.kf, m); if (!p || p.x < -900) continue; pos = [p.x, p.y, p.z]; }
    const k = pr.from !== undefined ? (m - pr.from) / (pr.to - pr.from) : 0;
    if (pr.rise) pos = [pos[0] + 0.4 * Math.sin(k * 6), pos[1] + 1.6 * k, pos[2]];
    if (pr.fall) pos = [pos[0], pos[1] - 3.6 * k, pos[2] + 1.6 * k];
    const out = {kind:pr.kind, pos, k, m};
    for (const key of ['style', 'color', 'cloth', 'c', 'build', 'show', 'spread', 'roll']) if (pr[key] !== undefined) out[key] = pr[key];
    if (pr.kf) { const nx = keyAt(pr.kf, m + 0.1); out.flip = (nx?.x ?? pos[0]) < pos[0]; out.moving = !!nx && Math.hypot(nx.x - pos[0], nx.z - pos[2]) > 1e-3; }
    props.push(out);
  }
  for (const l of sc.lines) if (m >= l.t && m < l.t + l.dur && !(l.dry && wet) && (l.who === 'c' || actors.some((a) => a.id === l.who))) says.push({who:l.who, text:l.text});
  let sound = null;
  for (const s of sc.sounds) if (m >= s.t && m < s.t + 0.6) { sound = s.name; break; }
  for (const f of sc.flashes) if (m >= f.t && m < f.t + 0.5) flashes.push({who:f.who, k:(m - f.t) / 0.5});
  let cam = null;
  if (sc.camKf) { const p = keyAt(sc.camKf, m); if (p) cam = {x:p.x, z:p.z, mode:p.walk ? 'walk' : 'sea', dir:1}; }
  return {actors, props, says, wet, sound, soundKey:sound && sc.sounds.findIndex((s) => m >= s.t && m < s.t + 0.6), flashes, cam};
}

// ---------- plan ----------
const VIS_KINDS = new Set(['dickey', 'benevoles', 'oncle', 'celebre', 'maire', 'reportage', 'journal', 'magazine']);
/** Jour de la mascotte Dickey : un des jours des trampolines, tiré de la graine. */
export { mascotDay }; // src/sim/groups.js : Dickey commande pour ses copains
/** Sortes d'items du jour (tests). */
export function townKindsOn(seed, day) {
  const ids = eventsOn(seed, day).map((e) => e.id), out = [];
  const map = {glacier:['glacier'], rappeur:['rappeur'], voitures:['rallye'], dickey:['trampolines'], tournage:['tournage'], braderie:['braderie'],
    concert:['concert'], cirque:['cirque'], '15aout':['procession'], nettoyage:['nettoyage', 'benevoles'], oncle:['oncle'], celebre:['celebre', 'fans'],
    maire:['maire'], reportage:['reportage'], journaliste:['magazine', 'adieu']};
  for (const id of ids) out.push(...(map[id] || []));
  if (day === mascotDay(seed)) out.push('dickey');
  if (eventsOn(seed, day - 1).some((e) => e.id === 'reportage')) out.push('journal');
  return out;
}

const CARS = [{style:'roadster', color:'#c0392b'}, {style:'berline', color:'#1f3a6e'}, {style:'van', color:'#a9ada8'}, {style:'deuche', color:'#e2c35a'},
  {style:'berline', color:'#2e7d4f'}, {style:'roadster', color:'#f2f2f2'}, {style:'deuche', color:'#6aa0d8'}, {style:'berline', color:'#5a1f2a'}];

/** Items du jour : {n, kind, t, dur, …} ; les visiteurs au stand ont des steps (place réservée, tours en skate écartés). */
export function planTown(day, state, ctx) {
  const seed = state.seed, kinds = townKindsOn(seed, day);
  if (!kinds.length) return [];
  const rng = ctx.rng, VISIT = ctx.VISIT ?? 12, BUB = ctx.BUB ?? READ_BUB, rainAt = ctx.rainAt ?? (() => false);
  const pick = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const wet = (state.weather?.[day - 1]?.slots ?? []).map((s) => !!s.rain);
  // première minute sèche à partir de t (sinon t) pour un spectacle en plein air de durée dur
  const dry = (t, dur, last) => { for (let u = t; u <= last; u += 10) if (!rainAt(u) && !rainAt(u + dur)) return u; return t; };
  // créneaux occupés devant le stand : camion de M. Ranvel, visiteurs déjà planifiés, partie d'un jour gris ;
  // visiteurs de préférence avant la liste du soir (450 : téléphone, puis panneau de la soirée)
  const busy = (ctx.items || []).filter((x) => x.n === 72 || x.steps).map((x) => [x.t, x.t + x.dur]);
  const inv = ctx.invite === undefined && !state.parcours ? invitationFor(state, day) : null; // ctx.invite : fenêtre de la partie (anims.js)
  if (ctx.invite) busy.push(ctx.invite); else if (inv) busy.push([inv.at - 10, inv.at + (MINI_MINUTES[inv.game] ?? 120) + 10]);
  // créneau libre le plus proche de t dans [lo, hi] ; sinon, après les créneaux occupés
  const free = (t, dur, lo, hi) => {
    const ok = (u) => !busy.some(([a, z]) => u < z && u + dur > a);
    for (let d = 0; d <= hi - lo; d += 5) for (const u of [t + d, t - d]) if (u >= lo && u <= hi && ok(u)) return u;
    for (let k = 0; k < 30; k++) { const b = busy.find(([a, z]) => t < z && t + dur > a); if (!b) break; t = b[1] + 1; }
    return t;
  };
  const items = [], groups = groupsFor(ctx.timeline, 'events-town');
  // visiteur qui commande : minute de la simulation (la réponse de Camille tombe à la vente), place réservée d'avance
  // (anims.js) ; sans visite de groupe (fermeture du stand), il ne vient pas
  const buyer = (kind, steps0, extra = {}) => {
    const g = groups.find((x) => x.id === kind);
    if (!g) return null;
    const sale = saleStep(steps0, kind === 'dickey' ? 2 : 0), steps = stepsFor(g, steps0, sale);
    const dur = ctx.visitDur ? ctx.visitDur(steps) : 2 * VISIT + steps.length * BUB, t = startFor(g, VISIT, sale, BUB);
    const it = {n:TOWN_N[kind], kind, t, dur, steps, visit:VISIT, bub:BUB, wet, g, ...extra};
    items.push(it); busy.push([t, t + dur]);
    return it;
  };
  const visitor = (kind, [lo, hi], steps, extra = {}) => {
    const dur = ctx.visitDur ? ctx.visitDur(steps) : 2 * VISIT + steps.length * BUB;
    hi = Math.max(lo, Math.min(hi, 445 - dur));
    let t = ctx.reserve(free(pick(lo, hi), dur, lo, hi), dur);
    if (t + dur > CLOSE) t = Math.max(30, CLOSE - dur - 1);
    const it = {n:TOWN_N[kind], kind, t, dur, steps, visit:VISIT, bub:BUB, wet, ...extra};
    items.push(it); busy.push([t, t + dur]);
    return it;
  };
  for (const kind of kinds) {
    switch (kind) {
      case 'glacier': items.push({n:68, kind, t:30, dur:570}); break;
      case 'rappeur': items.push({n:210, kind, t:dry(pick(270, 360), 80, 560), dur:84}); break;
      case 'rallye': {
        const cars = []; const pool = [...CARS];
        for (let i = 0; i < 7; i++) cars.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
        if (!cars.some((c) => c.style === 'van')) cars[3] = CARS[2]; // un camion à tôle ondulée, comme celui du primeur
        items.push({n:239, kind, t:dry(pick(300, 400), 40, 560), dur:40, cars});
        break;
      }
      case 'trampolines': items.push({n:214, kind, t:30, dur:570, first:eventsOn(seed, day - 1).every((e) => e.id !== 'dickey')}); break;
      case 'dickey': buyer(kind, TOWN_TX.dickey); break;
      case 'tournage': items.push({n:240, kind, t:dry(pick(120, 300), 84, 500), dur:84}); break;
      case 'braderie': items.push({n:171, kind, t:20, dur:620}); break;
      case 'concert': items.push({n:232, kind, t:60, dur:CLOSE - 60, show:600}); break;
      case 'cirque': items.push({n:211, kind, t:pick(240, 480), dur:18}); break;
      case 'procession': items.push({n:181, kind, t:pick(80, 110), dur:62}); break;
      case 'nettoyage': items.push({n:242, kind, t:30, dur:120}); break;
      case 'benevoles': buyer(kind, TOWN_TX.benevoles); break;
      case 'oncle': visitor(kind, [240, 420], TOWN_TX.oncle); break;
      case 'celebre': {
        buyer(kind, TOWN_TX.celebre);
        const g = groups.find((x) => x.id === 'fans'); // les curieux arrivent en 6 minutes et demie, commandent, attendent
        if (g) items.push({n:141, kind:'fans', t:g.t - 7, dur:34, g});
        break;
      }
      case 'maire': buyer(kind, TOWN_TX.maire); break;
      case 'reportage': visitor(kind, [120, 360], TOWN_TX.reportage); break;
      case 'journal': visitor(kind, [60, 300], TOWN_TX.journal, {kidT:pick(330, 520)}); break;
      case 'magazine': visitor(kind, [270, 330], TOWN_TX.magazine); break;
      case 'adieu': items.push({n:201, kind, t:CLOSE, dur:110, bub:BUB}); break;
    }
  }
  for (const it of items) it.wet = wet; // tranches de pluie : cirés (dessin), enfants des trampolines à l'abri
  // l'enfant du journal passe plus tard : l'item du passant couvre jusque-là (slot : minutes du passant devant le stand)
  for (const it of items) if (it.kind === 'journal') { it.slot = it.dur; it.dur = Math.max(it.dur, Math.min(CLOSE - it.t, it.kidT - it.t + 30)); }
  return items;
}

// ---------- dessin ----------
/** Une image d'un item (api du registre) : personnages, objets, bulles, flashs, bruitages. */
// sprite dans le champ de la caméra courante (jeu ou drone) ? Rien n'est dessiné hors champ.
const RW = 960, RH = 540;
function onScreen(api, s) {
  const q = api.project?.(s.pos), f = api.scene?.camF;
  if (q === null) return false;
  if (!q || !f || !Number.isFinite(q[2])) return true;
  const h = f * s.h / q[2];
  return q[0] > -2.8 * h - 20 && q[0] < RW + 2.8 * h + 20 && q[1] > -20 && q[1] - 1.2 * h < RH + 20;
}
// véhicules en 3D (maillages et peintures dans le plan des faces), dessinés seulement dans le champ
const inField = (api, pos, r) => onScreen(api, {pos, h:r});
const sheerAt10 = () => BOATS.fishing.free + 0.1; // pont avant du bateau de pêche (le prêtre y bénit la mer)
const PROC_TEXT = [{x:10.2, text:'CN 815', size:42, w:1.8}, {x:2.4, text:'STELLA MARIS', size:26, w:2.6, f:0.35}];
const VEHICLES_3D = {
  boat(p, api) { // bateau de la procession du 15 août (boat3d.js) : bateau de pêche pavoisé, couronne de fleurs à l'avant
    if (!api.mesh) { const s = ART.prop(p); if (s && onScreen(api, s)) api.sprite(s, true); return; }
    const S = BOATS.fishing, y0 = S.free + 0.02;
    drawBoat(api, 'fishing', p.pos[0], -2.55, p.pos[2], -1, {speed:p.moving ? 0.25 : 0, swell:0.35, phase:2.1, extra:[festoonMesh()],
      o:{hull:'#f4f2ec', sheer:'#1f5ab0', boot:'#c0392b'}, decals:(q, sc) => [...flankText('fishing', q, sc.project, sc.camF, sc.camPos, PROC_TEXT),
        cabinPilot('fishing', q, sc.project, sc.camF, sc.camPos, {xa:7.5, xb:8.2, yw0:y0 + 1.15, yw1:y0 + 1.75, z0:1.15, z1:S.WID - 1.15}, {coat:'#2a3b4f', hat:'#1f2a44'}),
        ...deckCrew('fishing', q, sc.project, sc.camF, [{x:10.0, y:sheerAt10(), look:{coat:'#1a1a1a', hat:'#1a1a1a', skin:'#e0ac85'}}])]});
  },
  car(p, api, i) { // voitures anciennes du rallye (oldcars.js)
    if (!api.mesh || !inField(api, p.pos, 2.4)) return;
    const pose = oldCarPose(p.style, p.pos[0], p.flip ? -1 : 1, p.pos[2]), sc = api.scene, far = farFrom(sc?.camPos, pose);
    const veryFar = sc?.camPos && Math.hypot(pose.x - sc.camPos[0], pose.z - sc.camPos[2]) > OLDCAR_FAR; // défilé : sept voitures, la plupart au loin
    for (const mesh of oldCarMeshes(p.style, p.color, pose, sc?.sunny, veryFar ? 2 : far || api.lite?.())) api.mesh(mesh);
    if (sc?.project && sc.camPos && !far) for (const s of oldCarDecals(p.style, p.color, pose, sc.project, sc.camF, sc.camPos, i)) api.sprite(s, true);
  },
  circusVan(p, api) { // camionnette du cirque Ringer (circus-van.js)
    if (!api.mesh || !inField(api, p.pos, 3)) return;
    const pose = circusPose(p.pos[0], p.flip ? -1 : 1, p.pos[2]), sc = api.scene;
    for (const mesh of circusMeshes(pose, sc?.sunny, farFrom(sc?.camPos, pose) || api.lite?.())) api.mesh(mesh);
    if (sc?.project && sc.camPos) for (const s of circusDecals(pose, sc.project, sc.camF, sc.camPos)) api.sprite(s, true);
  },
  iceCart(p, api) { // chariot du glacier (icecart.js) : guidon vers l'est, côté du marchand (à l'aller comme au retour)
    if (!api.mesh || !inField(api, p.pos, 2.5)) return;
    const pose = iceCartPose(p.pos[0], -1, p.pos[2]), sc = api.scene;
    for (const mesh of iceCartMeshes(pose, sc?.sunny, farFrom(sc?.camPos, pose) || api.lite?.())) api.mesh(mesh);
    api.obstacle?.({x0:p.pos[0] - 0.9, x1:p.pos[0] + 1.3, z0:p.pos[2] - 0.55, z1:p.pos[2] + 0.55}); // garé ou poussé : contourné par les passants
    if (sc?.project && sc.camPos) for (const s of iceCartDecals(pose, sc.project, sc.camF, sc.camPos)) api.sprite(s, true);
  },
};
export function drawTown(it, m, api) {
  const f = townPose(it, m), heads = new Map(), day = api.day?.() ?? 0;
  f.props.forEach((p, i) => {
    if (VEHICLES_3D[p.kind]) { VEHICLES_3D[p.kind](p, api, i); return; }
    const s = ART.prop(p); if (s && onScreen(api, s)) api.sprite(s, true);
  });
  for (const a of f.actors) {
    const key = `town${day}-${it.kind}-${Math.round(it.t)}-${a.id}${f.wet ? '-w' : ''}`; // sous la pluie : ciré, capuche ou parapluie
    const spr = api.actor(key, () => ART.townPerson(api.art, f.wet && !a.look.kind ? {...a.look, gear:rainGear(strHash(key))} : a.look, key));
    spr.pos = [a.x, a.y, a.z];
    Object.assign(spr.o, {walk:a.walk, back:a.back, cup:a.cup, clapping:a.clap, bend:a.bend, sway:a.sway, carry:a.carry, bag:a.bag, flip:a.flip});
    heads.set(a.id, [a.x, a.y + spr.h + 0.35, a.z]);
    if (!a.hidden && onScreen(api, spr)) api.sprite(spr, true);
  }
  if (f.cam && api.scene?.camille) { // n° 201 : après le pliage du stand (n° 100), Camille au muret
    const cam = api.scene.camille;
    cam.pos = [f.cam.x, 0, f.cam.z];
    cam.draw = ART.camilleEvening(f.cam.mode, m);
  }
  for (const s of f.says) {
    const h = s.who === 'c' ? api.camHead() : heads.get(s.who);
    if (h) api.bubble(h, s.text, s.who === 'c' ? 'camille' : `town-${it.kind}-${s.who}`);
  }
  if (f.flashes.length) {
    const pts = f.flashes.map((fl) => ({pt:heads.get(fl.who), k:fl.k})).filter((x) => x.pt);
    api.overlay((g, project) => { for (const {pt, k} of pts) ART.flash(g, project([pt[0] + 0.2, pt[1] - 0.45, pt[2] - 0.1]), k); });
  }
  if (f.sound && api.once(it, `${f.sound}-${f.soundKey}`)) api.sound(f.sound);
}

/** Vol du drone qui cadre l'événement : trampolines (premier jour, bien visibles d'en haut), défilé, procession et bateau. */
const CLOSE_UP = {from:[-6.5, 3.6, -3.2], fov:46, hold:8};
export function townFlight(it, m) {
  // visiteur au stand : plan rapproché sur la table pendant la conversation (il écarte aussi le prochain survol automatique)
  if (VIS_KINDS.has(it.kind) && m >= it.visit - 3 && m < it.visit + (it.hold || 0) + (it.steps.length - 1) * it.bub) return {...frameFlight([0, 1.1, 3.7], CLOSE_UP), bubbles:true};
  if (it.kind === 'trampolines' && it.first && m >= 90 && m < 100) return frameFlight([8, SAND, 22.5], {dist:34, height:16, hold:5});
  if (it.kind === 'rallye' && m >= 9 && m < 12) return frameFlight([12, 0.6, ROAD], {dist:30, height:12, hold:5});
  if (it.kind === 'procession' && m >= 21 && m < 24) return frameFlight([9, 0, 60], {from:[2, 20, 2], dist:50, height:18, hold:5});
  return null;
}

registerAnimations({id:'events-town', plan:planTown, draw:drawTown, sounds:ART.SOUNDS, flight:townFlight});
