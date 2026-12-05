// Les 32 animations de la V1 (cdc/animations-passants.md, répliques de cdc/repliques.md).
// planDay et ranvelLines sont pures (testées sous Node) ; createAnims les joue dans la scène (navigateur).
import { buildClients, clientPos, sunsetHour, bubbleLines, avoidBox, LAMPS_X, LAMP_Z, QUEUE_X, QUEUE_DX, QUEUE_Z } from './scene.js';
import { createRng } from '../sim/rng.js';
import * as A from './anims-art.js';
import { truckPose, truckBox, TRUCK, vanMeshes, lettering } from './truck.js';
import { planGestures, gestureAt, planLunch } from './gestures.js';
import { drawCamille, setRainCoat, mealAt } from './camille.js';
import { rainGear } from './people.js';
import { pickPhrase, langOf } from './phrases.js';
import { planRemarks, remarkWalker, REMARK_BUB } from './remarks.js';
import { planRegistered, drawRegistered, idleRegistered, flightsAhead } from './registry.js';
import { groupsOf } from '../sim/groups.js';
import { itemPriority, capFrame, budgetOf } from './density.js';
import { spriteOff } from './fly-render.js';
import './modules.js'; // modules d'animation du registre (motards…)
import { RAMP as TRUCK_RAMP } from './truck.js';
import { RAMP as SLIPWAY } from './east.js';
import { planRides, ridePose, gearAt, SKATE_POS, HELMET_POS, arrivalOf, arrivalPose, ARRIVAL_N, RAIN_SKATE_POS, departOf, departPose, departSpeed, parked } from './skate.js';
import { cartMeshes } from './setup.js';
import { planEast } from './east.js';
import { planFlowers, bouquetOn } from './flowers.js';
import { drawEast, drawEastIdle } from './east-art.js';
import { eventsOn, closingMinute } from '../sim/events.js';
import { isSpecial, specialPrice } from '../sim/special.js';
import { isGreyDay, invitationFor, MINI_MINUTES } from '../sim/grey.js';
import { BUB, readTime } from '../lecture.js';

export const ANIM_NUMBERS = [1, 2, 3, 4, 5, 8, 9, 15, 20, 21, 36, 39, 42, 48, 61, 62, 65, 66, 72, 73, 76, 78, 80, 81, 100, 103, 104, 106, 109, 110, 112, 256];
// animations d'ambiance planifiées : pas deux fois en moins de 3 jours ; forcées après 6 jours d'absence
export const AMBIENT = [21, 36, 39, 48, 61, 62, 65, 78, 80, 81, 103, 104, 106, 109];
const CHANCE = {21:0.6, 36:0.6, 39:0.6, 48:0.5, 61:0.25, 62:0.8, 65:0.35, 78:0.7, 80:0.6, 81:0.7, 103:0.7, 104:0.6, 106:0.7, 109:0.7};
const COOLDOWN = 3, FORCE_GAP = 6, NEVER = -2;
// BUB : durée d'une bulle (minutes de jeu), facteur de lecture READ_SLOW compris (src/lecture.js)
const FOLD = 6;         // n° 100 : objets de la table rangés vers BUB + FOLD / 2 après la fermeture (bouquet, base du drone)
const CLOSE = 720;      // fermeture du stand (21 h) ; 23 h le 14 juillet (closingMinute)
const EVENING_END = 840; // fin de la soirée des jours ordinaires ; n° 100 dure EVENING_END - CLOSE après la fermeture

// ---------- textes ----------
const TX = {
  buy:'Une citronnade, s\'il te plaît !', price:'Trop cher !', wait:'J\'ai assez attendu, je m\'en vais !', friend:'Je t\'avais dit, elle est super !',
  luxe:'Mmm, délicieux !', nochange:'Zut, pas de monnaie…', thanks:'Merci beaucoup !', keep:'Garde la monnaie !',
  en1:'One lemonade, please!', en2:'Two lemonades, please!', usual:'Comme d\'habitude !', lucien:'Bonjour M. Lucien !',
  kid:'Salut Camille !', jog:'Un verre, vite !', papi:'Pas mal, mon grand !', thxPapi:'Merci Papi !',
  gouter:'Je t\'ai apporté un goûter.', cap:'Et ta casquette ?', thxMamie:'Merci Mamie !', lunch:'Ton déjeuner, mon grand !',
  baker:['Pour bien commencer la journée !', 'Un croissant pour le petit commerçant !'],
  fisherRain:'Goélands à terre, tempête en mer.', fisherSky:'Ciel pommelé, femme fardée…',
  rain:'Il pleut… tant pis, je range.', hot:'Quelle chaleur !', open:'C\'est parti !', bye:'À demain !',
  call:'Citronnade fraîche ! Qui veut une citronnade ?', morning:'Ouf, quelle matinée !', empty:'Désolé, il n\'y en a plus !', ask:'C\'est combien ?',
  police:['Bonjour jeune homme ! Un commerçant doit toujours afficher ses prix.', 'Je n\'ai rien pour écrire mes prix…', 'Ce n\'est pas une amende, c\'est un conseil !'],
  sub:'Je remplace le primeur aujourd\'hui !', subReply:'Merci beaucoup !', cut:'Coupure de courant : espèces seulement !',
  maire:['Bonjour Camille ! On m\'a dit qu\'un jeune commerçant s\'installait sur la digue.', 'Voici une ardoise et une craie, pour afficher tes prix.',
    'Merci, monsieur le maire !', 'Villers a besoin de jeunes entrepreneurs comme toi. Bon courage !'],
  // jours gris (n° 258 à 266)
  away:'Fermé ? Je repasserai !', back:'Je reviens vite !', going:'J\'arrive !', splash:'Splash !', accounts:'Je fais mes comptes en attendant.',
  who:{scrooble:'Coucou Camille ! On avait promis !', familles:'Bonjour ! Quatre citronnades !', morpion:'Merci d\'avoir joué avec lui !'},
  morpion:'On fait un morpion ?', won:{o:'Gagné !', x:'Bravo Camille !', nul:'Match nul !', stop:'À une autre fois !'},
};
// vignettes des jours gris : ce qu'on voit derrière les fenêtres d'en face (hors du champ de la caméra de jeu)
export const VIGNETTES = {260:'En face : partie de Scrooble', 261:'Partie d’échecs au bow-window', 262:'Jeu de plateau chez les voisins',
  scrooble:'Camille joue au Scrooble en face', familles:'Camille joue aux 7 familles'};
const WHO_N = {scrooble:264, familles:265, morpion:266};
export const MINI_WALK = 6; // minutes de jeu pour aller chez les voisins (ou revenir)

// M. Ranvel (repliques.md § 10) : [réplique, réponse de Camille]
// jour 1 : il vient à pied, sans camion ni cagettes (rien à livrer), se présenter et raconter son métier
const R_J1 = [
  {who:'v', text:'Bonjour ! Je suis M. Ranvel, le primeur de Villers.'},
  {who:'v', text:'Ah, c\'est toi Camille qui as lancé ton commerce !'},
  {who:'c', text:'Bonjour M. Ranvel ! Vous vendez des citrons ?'},
  {who:'v', text:'Chaque matin, je choisis les plus beaux citrons au marché.'},
  {who:'v', text:'Puis je fais ma tournée en camion : épiceries, hôtels, casino…'},
  {who:'v', text:'Commande avant 18 h, je livre à 9 h !'},
  {who:'c', text:'D\'accord, merci ! À demain !'},
];
const R_LATE1 = ['Désolé pour le retard, mon camion a fait des siennes !', 'Pas grave, merci !'];
const R_LATE2 = ['Encore en retard… Je t\'ai mis un citron de plus pour me faire pardonner.', 'Merci M. Ranvel !'];
const R_RAIN = ['Avec cette pluie, tu vas avoir du mal aujourd\'hui… Courage !', 'Je vais attendre que ça se lève.'];
const R_HOT = ['Il va faire une chaleur ! Tu as bien pris de la glace ?', 'Oui, dix kilos !'];
const R_NONE = ['Pas de commande hier ? Je passe juste te dire bonjour !', 'Bonjour M. Ranvel !'];
const R_BIG = ['Dis donc, tu as vu grand aujourd\'hui !', 'Il va y avoir du monde !'];
const R_TINY = ['Seulement ça ? Tu es prudent, toi.', 'On verra demain !'];
const R_STAND = ['Oh, le beau stand ! Tu deviens un vrai commerçant.', 'Merci !'];
const R_TRI = ['Un triporteur ! Bientôt tu auras un camion comme le mien !', 'Pas tout de suite !'];
// calendrier : seulement les jours dont la V1 montre ce que M. Ranvel annonce
const R_CAL = {
  3:['C\'est le grand week-end des départs, la plage va être pleine !', 'Super !'],
  62:['Dernier jour de l\'été… Tu as fait du bon travail, Camille. À l\'été prochain ?', 'Promis, je reviens !'],
};
const R_DAYS = [
  ['Bonjour Camille ! Tes citrons du jour.', 'Merci M. Ranvel !'],
  ['Ils sont beaux, mes citrons, hein ? Ils viennent d\'Espagne.', 'Ils sentent bon !'],
  ['Ça marche, les affaires ?', 'Ça commence bien !'],
  ['J\'ai pris ton sucre au moulin… non, je plaisante, au supermarché !', 'Ha ha !'],
  ['Tu te lèves tôt pour un garçon de 8 ans !', 'C\'est pour la plage !'],
  ['Ma fille faisait de la citronnade, elle aussi, quand elle était petite.', 'Elle était bonne ?'],
  ['Attention, mes cagettes sont lourdes ce matin !', 'Je vais y arriver !'],
  ['Tu as goûté ma tarte aux pommes ? Ma femme en fait le dimanche.', 'Pas encore !'],
  ['Il paraît que ta citronnade est la meilleure de la digue.', 'C\'est vrai ?'],
  ['Le camion a encore toussé en montant la côte. Il a cinquante ans, tu sais !', 'Il est solide !'],
  ['Tes grands-parents vont bien ?', 'Très bien, merci !'],
  ['Je t\'ai mis les citrons les plus jaunes.', 'Merci !'],
  ['Les goélands m\'ont suivi tout le long de la route !', 'Ils ont faim !'],
  ['Tu comptes ta recette tous les soirs ?', 'Oui, dans mon carnet !'],
  ['Un citron, c\'est plein de vitamine C, tu savais ?', 'Oui !'],
  ['J\'ai livré le casino avant toi, ils adorent mes fraises.', 'Moi je préfère les citrons !'],
  ['Dis, tu me gardes un verre pour ce midi ?', 'Bien sûr !'],
  ['Ça sent bon la mer ce matin.', 'Et les citrons !'],
  ['J\'ai croisé le boulanger, il dit que tu es très sérieux.', 'C\'est gentil !'],
  ['Tu as écouté la météo marine hier soir ?', 'Oui, avec Papi !'],
  ['Quand j\'avais ton âge, je vendais des moules sur le marché.', 'Des moules ?'],
  ['Tes clients sont contents ?', 'Presque tous !'],
  ['Je repasse ce soir si tu as besoin de quelque chose.', 'D\'accord !'],
  ['Garde bien tes citrons à l\'ombre, ils n\'aiment pas le soleil.', 'Sous la table !'],
  ['On m\'a parlé de toi au marché de Dives !', 'Déjà ?'],
  ['Le sucre, ne le laisse pas prendre l\'humidité.', 'D\'accord !'],
  ['Tu sais que mon grand-père livrait déjà à Villers avec une charrette ?', 'Avec un cheval ?'],
  ['Belle journée pour toi, mon garçon.', 'Pour vous aussi !'],
  ['Tu as un beau sourire ce matin !', 'Il fait beau !'],
  ['Attention à ne pas presser trop d\'avance, la citronnade n\'aime pas attendre.', 'Trente minutes, pas plus !'],
  ['J\'ai vu ton stand depuis la route, il se voit de loin !', 'Tant mieux !'],
  ['Les vacanciers parisiens sont arrivés, ça va bouger !', 'Super !'],
  ['Mes clients me demandent si tu fais aussi de l\'orangeade.', 'Peut-être un jour !'],
  ['Un petit conseil : souris toujours, même quand c\'est dur.', 'Promis !'],
  ['J\'ai crevé un pneu hier, mais me voilà !', 'Ouf !'],
  ['Ça te dirait de visiter mon entrepôt un jour ?', 'Oh oui !'],
  ['La citronnade, c\'est comme le commerce : il faut le bon dosage.', 'Pas trop de sucre !'],
  ['Ta glace ne fond pas trop vite ?', 'Un peu, quand il fait chaud.'],
  ['Tu es devenu un habitué de la digue !', 'Tout le monde me connaît !'],
  ['J\'ai écouté la radio : il paraît que la saison est bonne cette année.', 'Tant mieux !'],
  ['Tu me rappelles moi, à ton âge.', 'C\'est vrai ?'],
  ['Je t\'ai mis un petit bouquet de menthe, essaie avec ta citronnade !', 'Merci !'],
  ['Fin du mois, il va falloir faire tes comptes !', 'Je fais ça ce soir !'],
  ['Tu sais où on trouve les meilleurs fossiles ? Aux Vaches Noires !', 'J\'irai voir !'],
  ['Il y a des embouteillages à Deauville, je suis passé par la petite route.', 'Malin !'],
  ['Ton skate, tu le laisses toujours là ? Attention qu\'on ne te le prenne pas !', 'Je le surveille !'],
];
// liste épuisée : répliques de livraison du § 7
const R_SPARE = [['Bonjour Camille ! Tes citrons.', 'Bonjour M. Ranvel !'], ['Livraison du jour !', 'Merci !'], ['Tiens, un citron tout tordu, cadeau !', 'Merci M. Ranvel !']];

export const RANVEL_PLAIN = R_DAYS.map((r) => r[0]);
// Commande : 'none' (rien), 'big' (au moins 10 kg de citrons ou 15 kg de glace),
// 'tiny' (au plus 2 kg en tout, citrons, sucre et glace, et au plus 100 gobelets), sinon null.
export function orderKind(o) {
  if (!o) return null;
  const kg = o.lemonsKg + o.sugarKg + o.iceKg;
  if (kg === 0 && o.cups100 === 0) return 'none';
  if (o.lemonsKg >= 10 || o.iceKg >= 15) return 'big';
  if (kg <= 2 && o.cups100 <= 1) return 'tiny';
  return null;
}
// Répliques de M. Ranvel des jours 1 à infos.length. infos[i] = {late, rain, hot, order, stand} du jour i + 1
// (order : orderKind ; stand : 'new' stand neuf, 'tri' triporteur).
// Priorité : jour 1, retard, calendrier, triporteur, stand neuf, sans commande, pluie, chaleur, grosse ou petite commande ;
// sinon la réplique du jour, tirée sans remise : aucune ne revient. Liste épuisée : répliques de livraison du § 7.
export function ranvelLines(seed, infos) {
  const r = createRng((seed * 7 + 72) >>> 0), order = R_DAYS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let lates = 0, k = 0, spare = 0;
  return infos.map((info, i) => {
    const day = i + 1, one = ([s, reply], situation) => ({say:[s], reply, situation});
    if (day === 1) return {say:R_J1.filter((st) => st.who === 'v').map((st) => st.text), reply:R_J1[R_J1.length - 1].text, steps:R_J1, situation:'j1'};
    if (info.late) return one(++lates === 1 ? R_LATE1 : R_LATE2, 'late');
    if (R_CAL[day]) return one(R_CAL[day], 'calendar');
    if (info.stand === 'tri') return one(R_TRI, 'tri');
    if (info.stand === 'new') return one(R_STAND, 'stand');
    if (info.order === 'none') return one(R_NONE, 'none');
    if (info.rain) return one(R_RAIN, 'rain');
    if (info.hot) return one(R_HOT, 'hot');
    if (info.order === 'big') return one(R_BIG, 'big');
    if (info.order === 'tiny') return one(R_TINY, 'tiny');
    if (k < order.length) return one(R_DAYS[order[k++]], null);
    return one(R_SPARE[spare++ % R_SPARE.length], 'spare');
  });
}

// Une ligne de bulle (bubbleLines, scene.js) tient en 42 caractères au plus.
export { bubbleLines };
export const BUBBLE_MAX = 42;
export function allTexts() {
  const out = [];
  const walk = (v) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk([TX, VIGNETTES, R_J1, R_LATE1, R_LATE2, R_RAIN, R_HOT, R_NONE, R_BIG, R_TINY, R_STAND, R_TRI, R_CAL, R_DAYS, R_SPARE]);
  return out;
}
export const priceText = (p) => p.toFixed(2).replace('.', ',') + ' €';

// ---------- B1 : ardoise du Jour spécial, affiche de l'événement, livraison de dépannage ----------
/**
 * Texte de l'ardoise (lignes séparées par \n ; la dernière en gros ; ~texte~ : barré).
 * mode 'eve' : la veille d'un Jour spécial ; 'special' : le jour même, prix barré et prix bradé ; sinon le prix.
 */
export function slateText(price, mode) {
  if (mode === 'eve') return 'Demain : Jour spécial,\n−30 % !';
  if (mode === 'special') return `~${priceText(price)}~ Jour spécial\n${priceText(specialPrice(price))}`;
  return priceText(price);
}
// pas d'affiche : affaires du primeur, visites privées, incidents sans annonce
const NO_POSTER = new Set(['arrivee', 'hausse', 'primeur', 'oncle', 'celebre', 'journaliste']);
const posterOf = (seed, day) => eventsOn(seed, day).find((e) => e.announce && !NO_POSTER.has(e.id))?.label ?? null;
const substituteDay = (seed, day) => eventsOn(seed, day).some((e) => e.id === 'primeur');

// ---------- planification ----------
const slotOf = (t) => Math.min(2, Math.floor(t / 240));
const badDay = (w) => !!w && w.slots.some((s) => s.rain || s.temp < 18);
// minutes de jeu du coucher du soleil (0 = 9 h)
const sunsetMinute = (day) => Math.round((sunsetHour(day) - 9) * 60);

// Dialogue d'un visiteur : arrivée à pied (VISIT minutes), répliques de BUB minutes, départ.
export const VISIT = 12; // environ 0,8 m/s : on marche sans se presser
// place réservée au stand autour de la commande d'une visite de groupe (minutes avant et après)
export const GROUP_BEFORE = 36, GROUP_AFTER = 40;
// n° 72 : M. Ranvel descend du camion garé, porte les cagettes jusqu'au stand, parle, puis remonte (minutes de jeu)
export const RANVEL_WALK = 3;
export const ranvelStay = (lines) => 2 * RANVEL_WALK + BUB * (lines + 1) + 1;
const dialogueDur = (steps) => 2 * VISIT + steps.reduce((s, st) => s + (st.zoom ? 1 : BUB), 0);

/**
 * Animations d'une journée. ctx = {rand, last:Map(n -> jours), slateText, force?} est mis à jour
 * (jours d'apparition, texte de l'ardoise). Renvoie {items, timeline} : items triés par minute de début,
 * timeline = copie de la chronologie avec les répliques imposées aux départs (say).
 */
export function planDay(day, state, report, timeline, ctx) {
  const rand = ctx.rand, items = [], used = new Set(), says = new Map();
  // répliques des clients (phrases.js) : générateur à part, le plan des animations ne change pas
  const pr = createRng((state.seed | 0) * 13 + day * 7 + 3), memo = {}, ph = (k) => pickPhrase(k, pr, {memo});
  for (const [n, days] of ctx.last) ctx.last.set(n, days.filter((d) => d < day)); // replanifier un jour efface ses traces
  const slots = state.weather[day - 1].slots, tomorrow = state.weather[day];
  const close = closingMinute(state.seed, day); // 720, ou 840 le 14 juillet : stand ouvert pendant les flambeaux et le feu
  const rainAt = (t) => slots[slotOf(t)].rain;
  const clients = buildClients(timeline);
  const byId = new Map(clients.map((c) => [c.id, c]));
  const qty = new Map(timeline.filter((e) => e.type === 'buy').map((e) => [e.clientId, e.qty]));
  const add = (it) => { items.push(it); if (it.clientId !== undefined) used.add(it.clientId); return it; };
  const pick = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const lastDay = (n) => { const d = ctx.last.get(n); return d && d.length ? d[d.length - 1] : NEVER; };
  const mark = (n) => ctx.last.set(n, [...(ctx.last.get(n) || []), day]);
  // animation d'ambiance : délai de 3 jours, tirage, forcée après 6 jours
  const ambient = (n) => {
    const gap = day - lastDay(n);
    if (gap < COOLDOWN) return false;
    const ok = ctx.force === n || gap >= FORCE_GAP || rand() < CHANCE[n];
    if (ok) mark(n);
    return ok;
  };
  // emplacement devant le stand : un visiteur à la fois
  const busy = [];
  const peek = (t, dur) => { for (let k = 0; k < 20; k++) { const c = busy.find(([a, b]) => t < b && t + dur > a); if (!c) break; t = c[1] + 1; } return t; };
  const reserve = (t, dur) => { t = peek(t, dur); busy.push([t, t + dur]); return t; };
  // visites de groupe (src/sim/groups.js) : leur minute vient de la simulation, le devant du stand leur est réservé
  // d'abord ; les autres visiteurs (boulanger, Papi, visiteurs des modules) se décalent, elles ne bougent pas
  for (const g of groupsOf(timeline)) busy.push([g.t - GROUP_BEFORE, g.t + GROUP_AFTER]);
  // invitation d'un jour gris (grey.js) : Camille part jouer chez les voisins (aller, partie, retour, avec une marge)
  const inv = invitationFor(state, day);
  const invite = inv ? [inv.at - 10, inv.at + 2 * MINI_WALK + (MINI_MINUTES[inv.game] ?? 120) + 10] : null;
  const away = (t, dur) => !!invite && t < invite[1] && t + dur > invite[0];
  const visit = (n, kind, t, steps, extra = {}) => {
    const dur = dialogueDur(steps), u = reserve(t, dur);
    if (kind !== 'lunch' && away(u, dur)) return null; // boulanger, grands-parents : pas devant le stand vide
    return add({n, kind, t:u, dur, steps, ...extra});
  };
  // camion de M. Ranvel (n° 72, matin et express) : il occupe le devant du stand de sa descente à sa remontée, sans se décaler
  const truckSlot = (it) => { busy.push([it.t + TRUCK.tIn, it.t + TRUCK.tIn + it.stay]); return it; };

  // chaque matin à 9 h, arrivée de Camille (n° 273, skate.js) : en skate, ou à pied s'il pleut ; il déplie le stand, puis ouvre
  const arrival = arrivalOf(state.weather[day - 1]), opening = Math.ceil(arrival.end);
  add({n:ARRIVAL_N, kind:arrival.foot ? 'foot' : 'skate', t:0, dur:arrival.end, arrival});
  // jour 1 : M. Ranvel à pied (n° 72 sans camion) dès l'ouverture, policier vers 10 h, maire vers 14 h (ardoise)
  const first = day === 1;
  if (first) {
    visit(72, 'ranvel', opening - VISIT, R_J1);
    visit(256, 'police', 60, [{who:'v', text:TX.police[0]}, {who:'c', text:TX.police[1]}, {who:'v', text:TX.police[2]}]);
    visit(256, 'maire', 300, [{who:'v', text:TX.maire[0]}, {who:'v', text:TX.maire[1]}, {who:'c', text:TX.maire[2]}, {zoom:true}, {who:'v', text:TX.maire[3]}],
      {zoom:true, zoomAt:300 + VISIT + 3 * BUB, text:priceText(state.price)});
    let lastAsk = -Infinity; // « C'est combien ? » avant l'ardoise, un toutes les 15 minutes au plus
    for (const e of timeline) if (e.type === 'ask' && e.t >= opening && e.t < 300 && e.t - lastAsk >= 15 && !used.has(e.clientId)) { lastAsk = e.t; add({n:256, kind:'ask', clientId:e.clientId, t:e.t, dur:readTime(4), text:ph('ask')}); }
  }

  // n° 72 : livraison de M. Ranvel, une réplique différente chaque jour
  const delivery = timeline.find((e) => e.type === 'delivery');
  const tR = delivery ? delivery.t : 0;
  // niveau du stand de chaque jour, gardé par ctx (inconnu des jours précédant un rechargement)
  ctx.stands = ctx.stands || new Map(); ctx.stands.set(day, state.equipment?.stand ?? 0);
  const standInfo = (d) => { const a = ctx.stands.get(d - 1), b = ctx.stands.get(d); return a === undefined || b === undefined || b <= a ? null : b === 5 ? 'tri' : 'new'; };
  const orderToday = first ? null : orderKind(state.order); // la commande d'hier, livrée ce matin (avant sa remise à zéro)
  const infos = [];
  for (let d = 1; d <= day; d++) {
    const w = state.weather[d - 1].slots, late = !substituteDay(state.seed, d) && (d === day ? tR > 0 && !first : (state.history?.[d - 1]?.deliveryMinute || 0) > 0);
    infos.push({late, rain:w.some((s) => s.rain), hot:Math.max(...w.map((s) => s.temp)) >= 30, order:d === day ? orderToday : null, stand:standInfo(d)});
  }
  const sub = substituteDay(state.seed, day); // n° 209 : la camionnette du grossiste et son livreur remplacent M. Ranvel
  if (!first) { // le jour 1, il est venu à pied (plus haut)
    const line = sub ? {say:[TX.sub], reply:TX.subReply} : ranvelLines(state.seed, infos)[day - 1];
    const stay = ranvelStay(line.say.length);
    // il arrive pour parler à Camille une fois le stand déplié (les cagettes sont au stock dès tR : stand fermé jusque-là)
    const r72 = truckSlot(add({n:72, t:Math.max(tR, opening - TRUCK.tIn - RANVEL_WALK), dur:TRUCK.tIn + stay + TRUCK.tOut, stay, say:line.say, reply:line.reply, crates:orderToday !== 'none',
      by:sub ? 'grossiste' : 'ranvel'}));
    // n° 109 : glace livrée
    if (state.order?.iceKg > 0 && ambient(109)) add({n:109, t:r72.t + TRUCK.tIn + stay - RANVEL_WALK, dur:12});
  }
  // n° 72 bis : livraison express, même trajet ; cagettes posées à la minute où le stock arrive
  const xp = timeline.find((e) => e.type === 'express');
  if (xp) { const xs = ranvelStay(1); truckSlot(add({n:72, express:true, t:Math.max(0, xp.t - TRUCK.tIn - RANVEL_WALK), dur:TRUCK.tIn + xs + TRUCK.tOut, stay:xs,
    say:['Livraison express ! Ça fait 10 € de plus.'], reply:'Merci, vous me sauvez !', ice:xp.order.iceKg > 0, crates:true, by:'ranvel'})); }

  // ouverture : cabines (78), pyramide de verres (106)
  const open = opening;
  if (ambient(78)) add({n:78, t:open, dur:24});
  if (ambient(106)) add({n:106, t:open + 14, dur:20});
  // matin : boulanger (65), joggeur (48)
  // à partir du jour 3, le marchand de journaux (newspaper.js) passe le premier après le camion : le boulanger vient ensuite
  if (!rainAt(30) && ambient(65)) visit(65, 'baker', day >= 3 ? pick(170, 260) : pick(30, 150), [{who:'v', text:TX.baker[pick(0, 1)]}]);
  if (!rainAt(20) && ambient(48)) add({n:48, t:pick(20, 140), dur:22});
  // grand-père : le 1er juillet, puis de temps en temps
  const papi = [{who:'v', text:TX.papi}, {who:'c', text:TX.thxPapi}];
  if (first) { mark(61); visit(61, 'papi', 420, papi); } else if (ambient(61)) visit(61, 'papi', pick(120, 540), papi);
  // grand-mère : chaleur
  const hottest = [0, 1, 2].reduce((a, k) => (slots[k].temp > slots[a].temp ? k : a), 0);
  if (!slots[hottest].rain && slots[hottest].temp >= 30 && ambient(62))
    visit(62, 'mamie', hottest * 240 + pick(30, 150), [{who:'v', text:TX.gouter}, {who:'v', text:TX.cap}, {who:'c', text:TX.thxMamie}]);
  // passants : enfant au ballon (21), chien (36), mouettes (39), hors pluie
  for (const n of [21, 36, 39]) { const t = pick(60, 600); if (!rainAt(t) && ambient(n)) add({n, t, dur:n === 39 ? 25 : 55}); }

  // queue vide (103) ; caisse de la fin de matinée (104)
  const queueAt = (t) => clients.filter((c) => c.arrive <= t && c.end > t).length;
  if (clients.some((c) => c.outcome === 'buy' && c.end < 240) && ambient(104)) add({n:104, t:240, dur:12});
  {
    const from = pick(30, 400);
    let gap = 0, t103 = null;
    for (let t = from; t < 690 && t103 === null; t++) { gap = queueAt(t) === 0 && !rainAt(t) ? gap + 1 : 0; if (gap >= 12) t103 = t - 10; }
    if (t103 !== null && ambient(103)) add({n:103, t:t103, dur:10});
  }
  // début de pluie (73) ; plus de 32 °C (76)
  slots.forEach((s, k) => {
    if (s.rain && (k === 0 || !slots[k - 1].rain)) add({n:73, t:k * 240 + 2, dur:16});
    if (!s.rain && s.temp > 32) { let best = k * 240 + 60; for (let t = k * 240 + 20; t < k * 240 + 200; t++) if (queueAt(t) > queueAt(best)) best = t; add({n:76, t:best, dur:20, text:ph('hot')}); }
  });
  // rupture de stock (112)
  const out = clients.find((c) => c.outcome === 'leave' && c.reason === 'stock');
  if (out) add({n:112, t:out.end, dur:8});
  // soir : coucher de soleil (80), lampadaires (81), fin de journée (100)
  const sm = sunsetMinute(day);
  if (!slots[2].rain && ambient(80)) add({n:80, t:Math.min(EVENING_END - 40, sm - 30), dur:40});
  if (ambient(81)) add({n:81, t:sm - 4, dur:10});
  add({n:100, t:close, dur:EVENING_END - CLOSE});
  // indices de la veille d'un mauvais temps réel : goélands (42), vieux pêcheur (66)
  if (badDay(tomorrow)) {
    add({n:42, t:560, dur:40});
    add({n:66, t:610, dur:dialogueDur([{}]), text:tomorrow.slots.some((s) => s.rain) ? TX.fisherRain : TX.fisherSky});
  }
  // n° 110 : le prix a changé depuis l'ardoise de la veille, gardée par jour (inconnue après un rechargement :
  // pas de plan rapproché). En jeu, le changement de prix en cours de journée lance n° 110 (main.js).
  ctx.slates = ctx.slates || new Map();
  const special = isSpecial(state, day);
  const txt = slateText(state.price, special ? 'special' : null);
  if (!first) {
    const before = ctx.slates.get(day - 1);
    if (before && before !== txt) add({n:110, t:1, dur:2, zoom:true, zoomAt:1, text:txt});
  }
  ctx.slates.set(day, txt);
  ctx.slateText = txt;
  // Jour spécial : banderole sur le stand ; événement du jour : affiche sur un réverbère ; coupure : espèces seulement
  if (special) add({n:'banderole', kind:'banner', t:0, dur:close});
  const poster = posterOf(state.seed, day);
  if (poster) add({n:'affiche', kind:'poster', t:0, dur:close, text:poster});
  const cut = state.equipment?.tpe ? eventsOn(state.seed, day).find((e) => e.cut)?.cut : null;
  if (cut) add({n:243, t:cut.from, dur:BUB, text:TX.cut});

  // ---------- animations de clients (chronologie) ----------
  const buyers = clients.filter((c) => c.outcome === 'buy' && !used.has(c.id));
  const free = (c) => !used.has(c.id);
  // pourboire (9)
  for (const e of timeline.filter((x) => x.type === 'tip').slice(0, 2)) if (byId.has(e.clientId) && free(byId.get(e.clientId))) add({n:9, clientId:e.clientId, t:e.t, dur:BUB});
  // habitué, après 5 jours de vente (20)
  if ((state.history || []).filter((r) => r.glassesSold > 0).length >= 5) {
    const lucienT = 100 + (state.seed % 60);
    const c = buyers.filter(free).sort((a, b) => Math.abs(a.arrive - lucienT) - Math.abs(b.arrive - lucienT))[0];
    if (c && Math.abs(c.arrive - lucienT) <= 40) add({n:20, clientId:c.id, t:Math.max(0, c.end - BUB), dur:BUB + 3});
  }
  // touriste anglais (15)
  for (const c of buyers.filter((x) => x.foreign && free(x)).slice(0, 2)) add({n:15, clientId:c.id, t:Math.max(0, c.end - 5), dur:BUB, text:ph(langOf(c.id) + (qty.get(c.id) > 1 ? '_order2' : '_order'))});
  // verre de luxe (5)
  if (state.stock?.luxe > 0) { const c = buyers.find(free); if (c) add({n:5, clientId:c.id, t:c.end, dur:BUB, text:ph('taste')}); }
  // réputation haute : un client revient avec un ami (4)
  const rep = report ? report.reputationEnd : state.reputation;
  if (rep >= 70) {
    const c = buyers.find((x) => free(x) && clients.some((d) => d !== x && d.arrive >= x.arrive && d.arrive - x.arrive <= 2)) || buyers.find(free);
    if (c) add({n:4, clientId:c.id, t:Math.max(0, c.end - BUB), dur:BUB});
  }
  // client qui hésite puis achète (1)
  for (const c of buyers.filter(free).filter((_, i) => i % 7 === 3).slice(0, 2)) add({n:1, clientId:c.id, t:Math.max(0, c.end - 5), dur:BUB, text:ph(qty.get(c.id) > 1 ? 'order2' : 'order')});
  // file longue : le dernier abandonne (3)
  const leaves = clients.filter((c) => c.outcome === 'leave' && free(c));
  for (const c of leaves.filter((x) => x.reason === 'wait' && queueAt(x.end - 0.5) >= 3).slice(0, 2)) { add({n:3, clientId:c.id, t:c.end, dur:BUB}); says.set(c.id, ph('wait')); }
  // trop cher (2) ; sans TPE, pas de monnaie (8)
  const pricey = leaves.filter((x) => x.reason === 'price' && free(x));
  if (!state.equipment?.tpe && pricey.length && rand() < 0.5) { const c = pricey.shift(); add({n:8, clientId:c.id, t:c.end, dur:BUB}); says.set(c.id, TX.nochange); }
  for (const c of pricey.slice(0, 3)) { add({n:2, clientId:c.id, t:c.end, dur:BUB}); says.set(c.id, ph('price')); }

  // repas de midi (gestes de Camille) ; certains jours, la grand-mère l'apporte (si elle n'est pas déjà venue)
  const lunch = planLunch(timeline, rand);
  if (lunch.mamie && !items.some((x) => x.n === 62) && day - lastDay(62) >= COOLDOWN) { // pas avant 3 jours, comme l'ambiance
    mark(62);
    const it = visit(62, 'lunch', lunch.t - dialogueDur([{}, {}]) + VISIT, [{who:'v', text:TX.lunch}, {who:'c', text:TX.thxMamie}]);
    lunch.t = Math.max(lunch.t, it.t + it.dur - VISIT);
  } else lunch.mamie = false;
  // jours gris : flaques (258), comptes de Camille (263), fenêtres d'en face (259 à 262) ; passants devant le stand fermé ;
  // visites des voisins (clients fidèles, famille du morpion : 264 à 266)
  // (tirage propre au jour : les tirages des autres animations ne bougent pas)
  if (isGreyDay(state.weather[day - 1])) {
    const gr = createRng((state.seed * 7717 + day * 31) >>> 0), gpick = (a, b) => a + Math.floor(gr() * (b - a + 1));
    const wet = [0, 1, 2].filter((k) => slots[k].rain);
    if (wet.length) {
      add({n:258, t:wet[Math.floor(gr() * wet.length)] * 240 + gpick(20, 160), dur:40});
      add({n:263, t:wet[Math.floor(gr() * wet.length)] * 240 + gpick(30, 170), dur:30});
    }
    const kinds = [260, 261, 262];
    for (let i = 0, t = gpick(30, 120); i < 2 && t < 600; i++) {
      add({n:kinds.splice(Math.floor(gr() * kinds.length), 1)[0], kind:'vignette', t, dur:50});
      t += 50 + gpick(90, 200);
    }
  }
  for (const e of timeline) if (e.type === 'leave' && e.reason === 'away') says.set(e.clientId, TX.away);
  for (const e of timeline) {
    if (e.type !== 'buy' || !e.who || !byId.has(e.clientId)) continue;
    const c = byId.get(e.clientId);
    add({n:WHO_N[e.who] ?? 264, kind:'who', who:e.who, clientId:c.id, t:Math.max(0, c.end - BUB), dur:BUB + 2, text:TX.who[e.who] ?? TX.who.scrooble});
  }
  items.sort((a, b) => a.t - b.t);
  // autres départs : réplique du motif ; un acheteur sur quatre remercie ou parle du temps (un étranger, dans sa langue)
  const windy = (state.weather[day - 1].bulletin?.wind || 0) >= 3;
  for (const c of clients) {
    if (says.has(c.id) || used.has(c.id)) continue;
    if (c.outcome === 'leave' && ['price', 'stock', 'wait', 'away'].includes(c.reason)) says.set(c.id, ph(c.reason));
    else if (c.outcome === 'buy' && pr() < 0.25) {
      const s = slots[slotOf(c.end)], sky = s.temp >= 30 ? 'hot' : s.temp < 20 ? 'cloud' : windy ? 'wind' : 'thanks';
      says.set(c.id, c.foreign ? ph(langOf(c.id) + '_thanks') : ph(!s.rain && pr() < 0.4 ? sky : 'thanks'));
    }
  }
  const annotated = timeline.map((e) => ((e.type === 'leave' || e.type === 'buy') && says.has(e.clientId) ? {...e, say:says.get(e.clientId)} : e));
  // remarques des passants et des clients (remarks.js), planifiées en dernier avec leur propre générateur
  items.push(...planRemarks(day, state, clients, new Set(used), rainAt));
  // invitation d'un jour gris : aucun visiteur des modules ni la petite fille aux fleurs pendant la partie (créneau réservé,
  // passé aux modules : ctx.invite)
  if (invite) busy.push(invite);
  // modules du registre (registry.js, liste dans modules.js) : motards (n° 268)…, chacun avec son générateur
  items.push(...planRegistered(day, state, {report, timeline, clients, rainAt, reserve, peek, visitDur:dialogueDur, items, noEast:ctx.noEast,
    VISIT, BUB, CLOSE:close, FOLD, invite}));
  const fl = planFlowers(day, state); // n° 274 : la petite fille aux fleurs (flowers.js), un visiteur au stand
  if (fl) { fl.dur = dialogueDur(fl.steps); fl.t = reserve(fl.t, fl.dur); fl.give = VISIT + BUB; fl.until = close + BUB + FOLD / 2; items.push(fl); }
  if (!ctx.noEast) items.push(...planEast(day, state)); // n° 270 à 272 : bout est de la digue (east.js), générateur propre
  // tours en skate (skate.js), dans les creux de la chronologie ; ctx.rides : tours déjà fixés (main.js), [] : aucun
  const rides = ctx.rides ?? planRides(day, state, clients, items, lunch, {visit:VISIT});
  const kept = rideAdjust(items, rides);
  kept.push(...rides.map((it) => ({...it})));
  kept.sort((a, b) => a.t - b.t);
  return {items:kept, timeline:annotated, lunch, rides};
}

// Pendant un tour en skate : un visiteur qui arrive au stand attend le retour de Camille (hold : minutes d'attente sur place) ;
// les remarques des passants et les petits gestes de Camille au stand sautent. L'attente allonge la visite : les visiteurs
// suivants qui la croisent sont décalés après elle (et attendent à leur tour s'ils tombent dans un autre tour).
// slot : minutes d'un item devant le stand, quand dur couvre aussi une suite ailleurs (journal du n° 246).
const RIDE_SKIP = new Set([48, 103, 104, 106, 263]);
const frontSpan = (it) => (it.n === 72 && !it.steps ? [it.t + TRUCK.tIn, it.t + TRUCK.tIn + it.stay] : [it.t, it.t + (it.slot ?? it.dur)]);
export function rideAdjust(items, rides) {
  if (!rides.length) return items;
  const during = (a, b) => rides.find((r) => a < r.back && b > r.out);
  // motards : jamais pendant un tour (skate.js) ; visite de groupe (it.g) : minute de la simulation, jamais pendant un tour
  const waits = (it) => it.steps && !it.g && it.kind !== 'lunch' && it.kind !== 'bikers' && it.n !== 72;
  const holdAt = (t) => { const ts = t + VISIT, r = rides.find((x) => ts >= x.out && ts < x.back); return r ? Math.ceil(r.back - ts) + 1 : 0; };
  // camion, repas, passages devant le stand (front : marée basse, tides.js) : ne bougent pas
  const fixed = items.filter((it) => (it.steps || it.n === 72 || it.front) && !waits(it)).map(frontSpan);
  const groups = items.filter((it) => it.g && it.steps).map(frontSpan);
  const placed = [], moved = []; // créneaux des visiteurs déjà vus ; créneaux allongés ou décalés
  const hit = (a, b, list) => list.find(([x, y]) => a < y && b > x);
  const out = [];
  for (const it of [...items].sort((x, y) => x.t - y.t)) {
    if (it.kind === 'remark') { const w = it.walker ? (it.dur - REMARK_BUB) / 2 : 0; if (during(it.t + w, it.t + w + REMARK_BUB)) continue; }
    else if (RIDE_SKIP.has(it.n) && during(it.t, it.t + it.dur)) continue;
    else if (it.n === 243 && during(it.t, it.t + it.dur)) { out.push({...it, t:Math.ceil(during(it.t, it.t + it.dur).back) + 1}); continue; } // coupure : Camille prévient à son retour
    else if (waits(it)) {
      let v = it, [a, b] = frontSpan(v);
      if (hit(a, b, moved)) { // croise une visite allongée : après elle, et après tout ce qui occupe déjà le stand
        let t = v.t;
        for (let k = 0; k < 30; k++) {
          const c = hit(t, t + (b - a) + holdAt(t), [...moved, ...placed, ...fixed]);
          if (c) { t = c[1] + 1; continue; }
          const r = rides.find((x) => t + VISIT < x.out && t + v.dur - VISIT > x.out); // pas de départ en pleine conversation :
          if (r) { t = r.out - VISIT; continue; } // il arrive au départ de Camille et attend son retour
          break;
        }
        v = {...v, t};
        [a, b] = frontSpan(v);
      }
      const hold = holdAt(v.t);
      if (hold) { v = {...v, hold, dur:v.dur + hold}; b += hold; }
      if (hold && hit(a, b, groups)) continue; // l'attente déborderait sur une visite de groupe (minute fixée par la simulation) : il ne vient pas
      if (v !== it) moved.push([a, b]);
      placed.push([a, b]);
      out.push(v);
      continue;
    }
    out.push(it);
  }
  return out.sort((x, y) => x.t - y.t);
}

// ---------- lecture dans la scène ----------
const CAM_POS = [-1.3, 0, 4.3];                 // Camille derrière la table
const SPOT = [0.55, 3.15];                      // visiteur au bout de la table, côté file
const LANE = 5.8, LEFT = -12;                  // allée derrière le stand, entrée hors champ à gauche
const SLATE_POS = [-3.2, 0, 3.4];
const TABLE_Y = 0.9;
const BOUQUET_POS = [-2.3, TABLE_Y, 3.5];         // n° 274 : bouquet dans un gobelet, au bout de la table côté ardoise
const CRATES_POS = [-0.05, 0, 3.75];           // cagettes posées au bout de la table, côté file
const POSTER_POS = [LAMPS_X[0] - 0.1, 1.3, LAMP_Z - 0.12]; // affiche du jour sur le premier réverbère
const BANNER_POS = [-1.3, 0.26, 3.04];          // banderole du Jour spécial, sur le devant de la table
// camionnette du grossiste (n° 209) : même gabarit que le camion de M. Ranvel, repeinte en blanc, étal bleu
const WHITE = {'#a9ada8':'#eeeeea', '#b4b8b3':'#f7f7f3', '#a0a49f':'#e2e2dc', '#959993':'#d2d2cc', '#2e9d5a':'#2a6fb5', '#24804a':'#205a94'};
const repaint = (m) => ({...m, faces:m.faces.map((f) => (WHITE[f.c] ? {...f, c:WHITE[f.c]} : f))});
const GROSSISTE = {top:'NORMANDIE PRIMEURS', sub:'Grossiste · Caen', ink:'#205a94'};

// point à la distance d le long d'une ligne brisée de points [x, z]
function along(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L && L > 0) return [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L];
    d -= L;
  }
  return pts[pts.length - 1];
}
const pathLen = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

export function createAnims(scene, rng) {
  const rand = rng || Math.random;
  const ctx = {rand, last:new Map(), slateText:null, force:undefined};
  let items = [], clients = [], day = 1, slateOn = false, lastMinute = 0, zoomState = null, bubbles = [], extras = [], sprites = [];
  const cam = scene.camille;
  let fixedRides; // tours en skate fixés pour la journée (setRides)
  let eve = false; // veille d'un Jour spécial annoncée : l'ardoise l'affiche jusqu'à la fin de la journée
  let gestures = [], phoneUntil = 0, meshes = [], obstacle = null, fixed = new Set(); // obstacle : emprise du camion ; fixed : sprites qui ne le contournent pas
  const people = new Map(); // apparence des visiteurs, par animation
  let soundHook = null; // bruitage demandé par une animation (main.js : anims.onSound = (k) => audio[k]?.())

  function plan(d, state, report, timeline, force) {
    day = d; ctx.force = force; ctx.rides = fixedRides;
    const r = planDay(d, state, report, timeline || [], ctx);
    items = r.items.map((it) => ({...it}));
    clients = buildClients(r.timeline);
    scene.setTimeline(r.timeline);
    // gestes de Camille d'après la chronologie, ses animations (103, 104, 106) et son repas
    // 290 : Camille s'essuie le front, jour du Tour de France (tdf.js) : geste bref, devant le service
    const POSES = {103:'wipe', 104:'count', 106:'align', 263:'count', 290:'brow'};
    gestures = planGestures(r.timeline, {rand:createRng(d * 7919 + 13), lunch:r.lunch, equipment:state.equipment, close:closingMinute(state.seed, d),
      actions:items.filter((it) => POSES[it.n] && (it.n !== 290 || it.kind === 'brow')).map((it) => ({t0:it.t, t1:it.t + it.dur, pose:POSES[it.n], top:it.n === 290}))});
    slateOn = !!state.slate || d > 1;
    people.clear();
    return items;
  }

  // apparence stable d'un acteur
  const actor = (key, make) => { let s = people.get(key); if (!s) { s = make(); people.set(key, s); } return s; };
  const clientH = (id) => rndPerson(globalThis.rng(id * 101 + day), {}).h * PX;
  const camHead = () => [cam.pos[0], 31 * PX + 0.35, cam.pos[2]];
  const say = (pos, text, who) => bubbles.push({pos, text, who});
  const eastApi = {scene, say, actor, sprite:(s) => { fixed.add(s); extras.push(s); }, mesh:(m) => meshes.push(m)};
  // api des modules du registre (registry.js) : sprites de l'image (fixed : ne contournent pas le camion), maillages, bulles, calques
  let modOverlays = [];
  const onceDone = new WeakMap();
  const modApi = {scene, art:A, actor, camHead, project:(pt) => scene.project(pt), day:() => day, flying:() => scene.flying,
    sprite:(s, keep) => { if (keep) fixed.add(s); extras.push(s); }, mesh:(m) => meshes.push(m), bubble:say, overlay:(f) => modOverlays.push(f),
    obstacle:(box) => { if (!obstacle && box) obstacle = box; }, // emprise d'un véhicule garé (camion du marché…), contournée comme le camion
    sound:(k) => soundHook?.(k), lite:() => !!scene.stats?.slow, particles:() => budgetOf(scene.stats?.slow).particles,
    once:(it, key) => { let s = onceDone.get(it); if (!s) onceDone.set(it, s = new Set()); if (s.has(key)) return false; s.add(key); return true; },
    rng:(it, salt = 0) => createRng(((day * 7919) ^ Math.imul(Math.round(it.t * 4) + 1, 2654435761) ^ (it.n | 0) * 97 ^ salt) >>> 0),
    pos:{CAMILLE:CAM_POS, SPOT, LANE, LEFT, SLATE:SLATE_POS, TABLE_Y, QUEUE:{x:QUEUE_X, dx:QUEUE_DX, z:QUEUE_Z}, TRUCK_RAMP, SLIPWAY, LAMPS_X, LAMP_Z, TRUCK_PARK:TRUCK.park}};

  // visiteur : entre par l'allée, parle au bout de la table, repart ; renvoie l'étape en cours
  function visitor(it, m, spr, steps) {
    const path = [[LEFT, LANE], [SPOT[0], LANE], SPOT], tIn = VISIT, speed = pathLen(path) / VISIT;
    const talk = steps.reduce((s, st) => s + (st.zoom ? 1 : BUB), 0), hold = it.hold || 0; // hold : il attend le retour de Camille
    let p, stepIdx = -1, walking = true;
    if (m < tIn) p = along(path, m * speed);
    else if (m < tIn + hold) { p = SPOT; walking = false; }
    else if (m < tIn + hold + talk) {
      p = SPOT; walking = false;
      let acc = tIn + hold; for (let k = 0; k < steps.length; k++) { const d = steps[k].zoom ? 1 : BUB; if (m < acc + d) { stepIdx = k; break; } acc += d; }
    } else p = along([...path].reverse(), (m - tIn - hold - talk) * speed);
    spr.pos = [p[0], 0, p[1]]; spr.o.walk = walking && Math.floor(m * speed / 0.6) % 2 === 0;
    extras.push(spr);
    const st = steps[stepIdx];
    if (st && st.text) say(st.who === 'c' ? camHead() : [p[0], spr.h + 0.35, p[1]], st.text, st.who === 'c' ? 'camille' : it.n);
    return {stepIdx, step:st};
  }

  // dessin d'une animation à la minute m depuis son début ; peut renvoyer une promesse de plan rapproché
  function render(it, m) {
    if (it.module) { drawRegistered(it, m, modApi); return; } // module du registre (registry.js)
    const k = it.kind;
    if (it.n === ARRIVAL_N) { // arrivée du matin avec la remorque, puis il installe le stand (skate.js, setup.js)
      const p = arrivalPose(it.arrival, m);
      standK = p.k; cartPose = p.cart;
      if (p.cam) camAway(p.cam, m, k === 'foot');
      return;
    }
    if (k === 'ride') return rideRender(it, m);
    if (it.n === 256 && k === 'ask') { const c = clients.find((x) => x.id === it.clientId); if (c) { const p = clientPos(clients, c, it.t + m); if (p.state !== 'hidden') say([p.x, clientH(c.id) + 0.35, p.z], it.text || TX.ask, c.id); } return; }
    if (it.n === 256 && (k === 'police' || k === 'maire')) {
      const spr = actor(it, () => A.personSprite(k === 'police' ? A.POLICE : A.MAIRE, k));
      visitor(it, m, spr, it.steps);
      return;
    }
    if (k === 'poster') { extras.push(A.poster(POSTER_POS, it.text)); return; }
    if (k === 'banner') { extras.push(A.banner(BANNER_POS)); return; }
    if (it.n === 243) { if (m < BUB) say(camHead(), it.text, 'camille'); return; }
    if (k === 'vignette') { if (!miniInfo) vignetteNow = {kind:it.n, m}; return; } // pas pendant une partie
    if (k === 'who' || (k === 'remark' && it.clientId !== undefined)) return whoSay(it, m);
    if (k === 'remark') return remarkSay(it, m);
    if (k === 'flowers') return flowerVisit(it, m);
    if (k === 'east') return drawEast(it, m, eastApi);
    if (it.steps) { // visiteurs : grand-père, grand-mère, boulanger
      const look = {papi:A.PAPI, mamie:A.MAMIE, lunch:A.MAMIE, baker:A.BAKER, ranvel:A.RANVEL}[k];
      visitor(it, m, actor(it, () => A.personSprite(look, k)), it.steps);
      return;
    }
    switch (it.n) {
      case 72: return ranvel(it, m);
      case 109: { extras.push(A.cooler([-0.7, TABLE_Y, 3.3], m)); return; }
      case 78: { const n = Math.min(A.CABINS.length, Math.floor(m / 2) + 1); for (let i = 0; i < n; i++) extras.push(A.cabinTowel(i)); if (m < BUB) say(camHead(), TX.open, 'camille'); return; }
      case 106: { extras.push(A.cupPyramid([-1.05, TABLE_Y, 3.25], Math.min(6, 1 + Math.floor(m / 2)))); return; }
      case 104: { extras.push(A.coinTowers([-1.95, TABLE_Y, 3.25], Math.min(5, 1 + Math.floor(m / 2)))); if (m < BUB) say(camHead(), TX.morning, 'camille'); return; }
      case 103: { extras.push(A.cloth([-1.9 + 0.55 * (1 + Math.sin(m * 1.6)), TABLE_Y, 3.3])); if (m < BUB) say(camHead(), TX.call, 'camille'); return; }
      case 112: { extras.push(A.pitcher([-0.95 + 0.06 * Math.sin(m * 9), TABLE_Y + 0.25, 3.95])); say(camHead(), TX.empty, 'camille'); return; }
      case 100: { // « À demain ! », Camille range le stand dans sa remorque, puis rentre avec (skate.js, setup.js)
        if (m < BUB) say(camHead(), TX.bye, 'camille');
        const p = departPose(departure(), m, !!scene.raining);
        standK = p.k; cartPose = p.cart;
        if (p.cam) camAway(p.cam, m, footDay());
        return;
      }
      case 48: return jogger(it, m);
      case 21: return kid(it, m);
      case 36: return dogWalk(it, m);
      case 39: { for (let i = 0; i < 5; i++) { const a = m * 0.28 + i * 1.26; extras.push(A.gull([4 + 5 * Math.cos(a), 7 + i * 0.6 + Math.sin(a * 2) * 0.4, 14 + 4 * Math.sin(a)], Math.floor(m * 3 + i) % 2)); } return; }
      case 42: { // goélands qui rentrent de la mer et se posent sur le muret
        for (let i = 0; i < 7; i++) {
          const k2 = Math.min(1, m / 20), land = [-1 + i * 1.3, 1.1, 10.25], from = [land[0] + 6, 14 + i * 0.5, 70];
          const p = from.map((v, j) => v + (land[j] - v) * k2);
          extras.push(A.gull(p, k2 < 1 ? Math.floor(m * 3 + i) % 2 : 2));
        }
        return;
      }
      case 66: {
        const spr = actor(it, () => A.personSprite(A.FISHER, 'fisher'));
        visitor(it, m, spr, [{who:'v', text:it.text}]);
        return;
      }
      case 73: { // averse : passants qui courent sous leur parapluie
        for (let i = 0; i < 4; i++) {
          const spr = actor(it.n * 10 + i, () => A.personSprite({gear:{...rainGear(day * 10 + i), umbrella:i % 2 === 0, hood:i % 2 === 1}}, 'rain' + i));
          const dir = i % 2 ? -1 : 1, x = dir > 0 ? LEFT + m * 3.2 - i * 3 : 34 - m * 3.2 + i * 3;
          spr.pos = [x, 0, 5 + i * 0.8]; spr.o.walk = Math.floor(m * 6) % 2 === 0; extras.push(spr);
        }
        if (m < BUB) say(camHead(), TX.rain, 'camille');
        return;
      }
      case 76: { // forte chaleur : on s'évente dans la file, sinon des passants s'éventent
        let firstQ = null;
        for (const c of clients) { if (c.arrive > it.t + m || c.end <= it.t + m) continue; const p = clientPos(clients, c, it.t + m); if (p.state !== 'queue') continue;
          const h = clientH(c.id); extras.push(A.fan([p.x + 0.12, h * 0.72, p.z - 0.05], m + c.id)); if (!firstQ) firstQ = [p.x, h + 0.35, p.z]; }
        if (!firstQ) for (let i = 0; i < 3; i++) {
          const spr = actor(it.n * 10 + i, () => A.personSprite({}, 'fan' + i)), x = 1.5 + i * 1.7 + m * 0.3, z = 5.3 + i * 0.5;
          spr.pos = [x, 0, z]; spr.o.walk = Math.floor(m * 2) % 2 === 0; extras.push(spr);
          extras.push(A.fan([x + 0.12, spr.h * 0.72, z - 0.05], m + i)); if (!firstQ) firstQ = [x, spr.h + 0.35, z];
        }
        if (m < BUB + 2) say(firstQ, it.text || TX.hot, 76);
        return;
      }
      case 80: { // coucher de soleil : des promeneurs s'arrêtent face à la mer
        for (let i = 0; i < 4; i++) {
          const spr = actor(it.n * 10 + i, () => A.personSprite({}, 'sunset' + i)), to = [1 + i * 1.6, 9.6], from = [to[0] + 14, 7.2];
          const k2 = Math.min(1, m / 11), p = [from[0] + (to[0] - from[0]) * k2, from[1] + (to[1] - from[1]) * k2];
          spr.pos = [p[0], 0, p[1]]; spr.o.back = k2 >= 1; spr.o.walk = k2 < 1 && Math.floor(m * 4) % 2 === 0; extras.push(spr);
        }
        return;
      }
      case 258: return puddles(it, m);
      case 263: { extras.push(A.notebook([-0.75, TABLE_Y, 3.35])); if (m < BUB) say(camHead(), TX.accounts, 'camille'); return; }
      case 81: { glows = []; LAMPS_X.forEach((x) => [x - 1.05, x + 1.05].forEach((hx) => glows.push([hx, 7.2, LAMP_Z + 0.08]))); glowCount = Math.min(glows.length, Math.floor(m / 1.2) + 1); return; }
      default: return clientAnim(it, m);
    }
  }
  let glows = [], glowCount = 0;
  // stand en cours d'installation ou de rangement (standK, 0 à 1 : ardoise rangée tant qu'il n'est pas complet) ; remorque
  let standK = 1, cartPose = null;
  const footDay = () => items.some((it) => it.n === ARRIVAL_N && it.kind === 'foot'); // venu à pied sous la pluie
  let departMemo = null;
  const departure = () => { const foot = footDay(); if (!departMemo || departMemo.foot !== foot) departMemo = departOf(foot, BUB); return departMemo; };
  // Camille loin de sa place (arrivée, aller-retour à la remorque, départ) : en skate, à pied, ou sous la pluie
  function camAway(c, m, foot) {
    cam.pos = [c.x, 0, c.z];
    cam.draw = c.mode === 'ride' ? A.camilleSkate(m, c.dir, true)
      : foot && c.bag ? A.camilleRain(c.mode, m, c.dir, c.umbrella, c.board)
      : A.camilleRide(c.mode, m, c.dir, c.helmet, c.bag);
  }

  // ---------- tour en skate (skate.js) ----------
  function rideRender(it, m) {
    const p = ridePose(it, it.t + m);
    if (p.cam) { cam.pos = [p.cam.x, 0, p.cam.z]; cam.draw = p.cam.mode === 'ride' ? A.camilleSkate(m, p.cam.dir) : A.camilleRide(p.cam.mode, m, p.cam.dir, p.cam.helmet); }
    if (p.walker) {
      const spr = actor(it, () => A.personSprite(it.kid ? A.KID : {}, `ride${day}-${it.out}`));
      spr.pos = [p.walker.x, 0, p.walker.z]; spr.o.walk = p.walker.walk && Math.floor(m * 3) % 2 === 0; extras.push(spr);
      if (p.say) say(p.say.who === 'c' ? camHead() : [p.walker.x, spr.h + 0.35, p.walker.z], p.say.text, p.say.who === 'c' ? 'camille' : `ride${it.out}`);
    } else if (p.say && p.say.who === 'c') say(camHead(), p.say.text, 'camille');
  }
  // skate et casque posés : visibles hors des tours, de l'arrivée du matin au départ du soir (pas de casque venu à pied)
  function gearSprites(minute) {
    const rides = items.filter((it) => it.kind === 'ride');
    const a = items.find((it) => it.n === ARRIVAL_N)?.arrival, foot = !!a?.foot, eve = items.find((it) => it.n === 100);
    const g = gearAt(rides, minute);
    if (a && minute < a.end) { const p = arrivalPose(a, minute); g.skate = p.skate; g.helmet = p.helmet; }
    if (eve && minute >= eve.t) { const p = departPose(departure(), minute - eve.t); g.skate &&= p.skate; g.helmet &&= p.helmet; }
    if (g.skate) extras.push(A.skateLeaning(foot ? RAIN_SKATE_POS : SKATE_POS));
    if (g.helmet && !foot) extras.push(A.helmetOnGround(HELMET_POS));
  }

  // ---------- jours gris ----------
  let miniInfo = null, vignetteNow = null;
  // n° 258 : flaques sur la promenade, un enfant en ciré saute à pieds joints dans chacune
  const PUDDLES = [-3, 1.5, 6, 10.5], PUDDLE_Z = 6.4, HOP = 4.5;
  function puddles(it, m) {
    PUDDLES.forEach((x, i) => extras.push(A.puddle([x, 0.01, PUDDLE_Z + (i % 2) * 0.4], 14 + (i % 2) * 4)));
    const kid = actor(it, () => A.personSprite({...A.KID, gear:{...rainGear(day * 31 + 258), hood:true, umbrella:false, boots:true}}, 'puddlekid'));
    const x = -8 + m * 0.6, hopping = x > PUDDLES[0] - HOP && x < PUDDLES[PUDDLES.length - 1];
    const ph = (((x - PUDDLES[0]) / HOP) % 1 + 1) % 1, y = hopping ? 0.3 * Math.sin(Math.PI * ph) : 0;
    kid.pos = [x, y, PUDDLE_Z + 0.1]; kid.o.walk = !hopping && Math.floor(m * 3) % 2 === 0; extras.push(kid);
    const near = PUDDLES.findIndex((px) => x >= px && x - px < 0.9);
    if (near >= 0) { extras.push(A.splash([PUDDLES[near], 0.02, PUDDLE_Z + (near % 2) * 0.4], (x - PUDDLES[near]) / 0.9)); if (near === 0) say([x, kid.h + 0.35, PUDDLE_Z], TX.splash, 258); }
  }
  // remarque d'un promeneur (ou d'un enfant) qui s'arrête un instant devant le stand
  function remarkSay(it, m) {
    const p = remarkWalker(it, m), spr = actor(it, () => A.personSprite(it.walker.kid ? A.KID : {}, `remark${day}-${it.t}`));
    spr.pos = [p.x, 0, p.z]; spr.o.walk = p.walk && Math.floor(m * 3) % 2 === 0; extras.push(spr);
    if (p.talk) say([p.x, spr.h + 0.35, p.z], it.text, `remark${it.t}`);
  }
  // n° 274 : la petite fille tend son bouquet ; un parent attend un peu plus loin dans l'allée
  function flowerVisit(it, m) {
    const girl = actor(it, () => A.personSprite({...A.KID, h:26, dress:true, long:true, shirt:it.dress, extra:'bouquet'}, `fleurs${day}`));
    girl.o.extra = m < it.give + (it.hold || 0) ? 'bouquet' : null;
    visitor(it, m, girl, it.steps);
    if (!it.parent) return;
    const mom = actor(`parent${it.t}`, () => A.personSprite({}, `parent${day}`)), wait = [SPOT[0] - 3.4, LANE];
    const path = [[LEFT, LANE], wait], k = Math.min(1, m / VISIT, Math.max(0, (it.dur - m) / VISIT)), p = along(path, k * pathLen(path));
    mom.pos = [p[0], 0, p[1]]; mom.o.walk = k < 1 && Math.floor(m * 3) % 2 === 0; extras.push(mom);
  }
  // n° 264 à 266 : visite des voisins (clients fidèles, famille du morpion)
  function whoSay(it, m) {
    const c = clients.find((x) => x.id === it.clientId); if (!c) return;
    const p = clientPos(clients, c, it.t + m); if (p.state === 'hidden') return;
    say([p.x, clientH(c.id) + 0.35, p.z], it.text, c.id);
  }
  // Camille traverse la promenade vers la villa d'en face (n° 264, hors champ côté ville) ou court jusqu'à la cabine (n° 265, escalier de la plage)
  const MINI_PATHS = {scrooble:[[-1.3, 0, 4.3], [-1.3, 0, 2.4], [-6, 0, -1.5], [-9.5, 0, -5.5]],
    familles:[[-1.3, 0, 4.3], [0.6, 0, 6.6], [14, 0, 9.4], [15, 0, 10.3], [15.4, -1.8, 11.3]]};
  const HIDDEN = [-200, 0, -200];
  function along3(pts, k) {
    const L = pts.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((v, j) => v - pts[i][j])), 0);
    let d = Math.max(0, Math.min(1, k)) * L;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(...b.map((v, j) => v - a[j]));
      if (d <= l && l > 0) return a.map((v, j) => v + (b[j] - v) * d / l);
      d -= l;
    }
    return pts[pts.length - 1];
  }
  // grille de morpion de l'ardoise : coups tracés au fil de la partie (deux marques par coup de Camille, 4 minutes de jeu)
  function morpionMarks(from, minute) {
    const n = Math.max(0, Math.floor((minute - from) / 2)), round = Math.floor(n / 8), k = n % 8;
    const r = createRng((Math.floor(from) * 13 + round * 7 + 1) >>> 0), cells = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = 8; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    const marks = Array(9).fill('');
    for (let i = 0; i < k; i++) marks[cells[i]] = i % 2 ? 'o' : 'x';
    return marks;
  }
  // partie en cours (main.js : mini()) ; renvoie le texte ou la grille de l'ardoise, ou null
  function renderMini(minute) {
    const mi = miniInfo;
    if (mi.kind === 'morpion') { // n° 266 : l'enfant s'abrite sous l'auvent, à côté de l'ardoise
      const kid = actor('morpion-kid', () => A.personSprite({...A.KID, gear:{...rainGear(day * 17 + 266), hood:true, umbrella:false, boots:true}}, 'morpionkid'));
      kid.pos = [-4.3, 0, 3.1]; extras.push(kid);
      const head = [kid.pos[0], kid.h + 0.35, kid.pos[2]];
      if (mi.ask) { say(head, TX.morpion, 266); return null; }
      if (mi.to == null) return {grid:morpionMarks(mi.from, minute)};
      if (minute < mi.to + BUB) { say(head, TX.won[mi.result] ?? TX.won.stop, 266); return {grid:morpionMarks(mi.from, mi.to)}; }
      return null;
    }
    const path = MINI_PATHS[mi.kind], slate = TX.back.replace(' vite', '\nvite'), t = minute - mi.from;
    if (!path || t < 0) return null;
    const walk = (k) => { const p = along3(path, k); cam.pos = p; cam.draw = A.camilleWalk(scene.raining); };
    if (t < MINI_WALK) { walk(t / MINI_WALK); if (t < BUB) say(camHead(), TX.going, 'camille'); return {slate}; }
    if (mi.back == null || minute < mi.back) { cam.pos = [...HIDDEN]; vignetteNow = {kind:mi.kind, m:t - MINI_WALK}; return {slate}; }
    const tb = minute - mi.back;
    if (tb < MINI_WALK) { walk(1 - tb / MINI_WALK); return {slate}; }
    return null;
  }
  /** Partie d'un mini-jeu montrée dans la scène, ou null : {kind:'scrooble'|'familles', from, back} (départ, retour),
   *  {kind:'morpion', ask:true, from} (l'enfant demande), {kind:'morpion', from, to, result} (en jeu, puis fin). */
  function mini(info) { miniInfo = info || null; }

  // n° 72 : le camion monte la rampe, se gare ; M. Ranvel apporte les cagettes, parle, remonte ; le camion repart
  function ranvel(it, m) {
    const p = truckPose(m, it.stay), sub = it.by === 'grossiste';
    if (p.visible) {
      meshes.push(...(sub ? vanMeshes(p, scene.sunny).map(repaint) : vanMeshes(p, scene.sunny)));
      const l = lettering(p, scene.project, scene.camF, scene.camPos, sub ? GROSSISTE : undefined); fixed.add(l); extras.push(l);
      if (p.reverse && it.beep !== Math.floor(m / 2)) { it.beep = Math.floor(m / 2); soundHook?.('reverse'); } // bip de recul
    }
    // M. Ranvel descend côté stand, juste devant l'étal ouvert
    const u = m - TRUCK.tIn - 0.5, talk = BUB * (it.say.length + 1), door = [TRUCK.park[0] - 0.6, TRUCK.park[1] - 2.05], spot = [0.9, 4.6];
    const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    if (u >= 0 && u < 2 * RANVEL_WALK + talk) {
      const man = sub ? actor('grossiste', () => A.personSprite(A.DRIVER, 'grossiste')) : actor('ranvel', () => A.personSprite(A.RANVEL, 'ranvel'));
      let q, walking = true;
      if (u < RANVEL_WALK) q = lerp(door, spot, u / RANVEL_WALK);
      else if (u < RANVEL_WALK + talk) { q = spot; walking = false; }
      else q = lerp(spot, door, (u - RANVEL_WALK - talk) / RANVEL_WALK);
      man.pos = [q[0], 0, q[1]]; man.o.walk = walking && Math.floor(u * 3) % 2 === 0; man.o.crate = it.crates && u < RANVEL_WALK;
      fixed.add(man); extras.push(man);
      if (!walking) { const k = Math.floor((u - RANVEL_WALK) / BUB); if (k < it.say.length) say([q[0], man.h + 0.35, q[1]], it.say[k], 72); else say(camHead(), it.reply, 'camille'); }
    }
    if (it.crates && u >= RANVEL_WALK) extras.push(A.crates(CRATES_POS));
  }
  function jogger(it, m) {
    const spr = actor(it, () => A.personSprite(A.JOGGER, 'jog')), path = [[LEFT, 5.3], [10, 5.3], [SPOT[0], 5.3], SPOT], L = pathLen(path), tRun = L / 4;
    let p, walk = true;
    if (m < tRun) p = along(path, m * 4);
    else if (m < tRun + BUB) { p = SPOT; walk = false; say([p[0], spr.h + 0.35, p[1]], TX.jog, 48); }
    else { p = along([SPOT, [SPOT[0], 5.3], [LEFT, 5.3]], (m - tRun - BUB) * 4); spr.o.cup = true; }
    spr.pos = [p[0], 0, p[1]]; spr.o.walk = walk && Math.floor(m * 8) % 2 === 0; extras.push(spr);
  }
  function kid(it, m) {
    const spr = actor(it, () => A.personSprite(A.KID, 'kid')), x = LEFT + m * 0.8, z = 5.0;
    spr.pos = [x, 0, z]; spr.o.walk = Math.floor(m * 3) % 2 === 0; extras.push(spr);
    extras.push(A.ball([x + 0.45, Math.abs(Math.sin(m * 2.2)) * 0.35, z - 0.1]));
    if (x > -4 && x < 2) say([x, spr.h + 0.35, z], TX.kid, 21);
  }
  function dogWalk(it, m) {
    const man = actor(it, () => A.personSprite({}, 'dogman')), stopX = 0.9, x0 = 30, v = 0.65, tStop = (x0 - stopX) / v;
    let x, dog;
    if (m < tStop) { x = x0 - m * v; dog = [x - 0.9, 5.0]; }
    else if (m < tStop + 5) { x = stopX; const k2 = Math.sin(Math.PI * (m - tStop) / 5); dog = [stopX - 0.9 + (-0.15 - stopX + 0.9) * k2, 5.0 + (3.5 - 5.0) * k2]; }
    else { x = stopX - (m - tStop - 5) * v; dog = [x - 0.9, 5.0]; }
    man.pos = [x, 0, 5.0]; man.o.walk = !(m >= tStop && m < tStop + 5) && Math.floor(m * 3) % 2 === 0; extras.push(man);
    extras.push(A.dog([dog[0], 0, dog[1]], m));
    leash = [[x + 0.3, man.h * 0.55, 5.0], [dog[0] + 0.25, 0.3, dog[1]]];
  }
  let leash = null;

  // animations attachées à un client de la chronologie
  function clientAnim(it, m) {
    const c = clients.find((x) => x.id === it.clientId); if (!c) return;
    const p = clientPos(clients, c, it.t + m); if (p.state === 'hidden') return;
    const head = [p.x, clientH(c.id) + 0.35, p.z];
    switch (it.n) {
      case 1: say(head, it.text || TX.buy, c.id); return;
      case 4: say(head, TX.friend, c.id); return;
      case 5: say(head, it.text || TX.luxe, c.id); extras.push(A.thumb([p.x + 0.25, clientH(c.id) * 0.85, p.z - 0.05])); return;
      case 9: say(camHead(), TX.thanks, 'camille'); if (m < 2.5) extras.push(A.coin([p.x + (-1.0 - p.x) * m / 2.5, TABLE_Y + 0.6 * Math.sin(Math.PI * m / 2.5), 3.4])); extras.push(A.jar([-0.75, TABLE_Y, 3.35])); return;
      case 15: say(head, it.text, c.id); return;
      case 20: if (m < BUB) say(head, TX.usual, c.id); if (m >= 3) say(camHead(), TX.lucien, 'camille'); return;
      default: return; // 2, 3, 8 : réplique portée par la scène (say), au départ du client
    }
  }

  // plafond des animations dans le champ (density.js) : ambiance écartée au-delà du budget de l'image (événements et
  // visiteurs d'abord ; moins sur un appareil lent), avec ses sprites, bulles, maillages et calques
  const capState = new Map();
  let aheadMinute = -1;
  function capAnimations(spans) {
    if (!scene.project || !spans.length) return;
    const f = scene.camF, W = globalThis.RW || 960, H = globalThis.RH || 540, entries = [];
    for (const sp of spans) {
      let inField = 0;
      for (let k = sp.s0; k < sp.s1; k++) {
        const s = extras[k], q = s.pos && scene.project(s.pos);
        if (q && !spriteOff(s, q[0], q[1], f * (s.h / s.px) / q[2], W, H)) inField++;
      }
      entries.push({key:sp.it, prio:itemPriority(sp.it), inField, t:sp.it.t, ord:sp.i});
    }
    const drop = capFrame(entries, budgetOf(scene.stats?.slow), capState);
    if (scene.stats) scene.stats.capped = drop.size;
    if (!drop.size) return;
    const cut = (arr, a, b) => { for (let k = a; k < b; k++) arr[k] = null; };
    for (const sp of spans) if (drop.has(sp.it)) { cut(extras, sp.s0, sp.s1); cut(bubbles, sp.b0, sp.b1); cut(meshes, sp.m0, sp.m1); cut(modOverlays, sp.o0, sp.o1); }
    extras = extras.filter(Boolean); bubbles = bubbles.filter(Boolean); meshes = meshes.filter(Boolean); modOverlays = modOverlays.filter(Boolean);
  }

  function clearSprites() { for (const s of sprites) scene.sprites.remove(s); sprites = []; for (const m of meshes) scene.meshes.remove(m); meshes = []; }

  // une image : acteurs et bulles des animations actives à la minute donnée
  function update(minute) {
    if (zoomState) minute = zoomState.minute; // temps de jeu suspendu pendant le plan rapproché
    lastMinute = minute;
    clearSprites(); bubbles = []; extras = []; fixed = new Set(); leash = null; glowCount = 0; vignetteNow = null; modOverlays = [];
    standK = 1; cartPose = parked(0); // stand installé, remorque vide garée derrière (sauf arrivée et départ)
    // n° 72 : emprise du camion (arrivée, stationnement, départ), que promeneurs, clients et visiteurs contournent
    obstacle = null;
    for (const it of items) if (it.n === 72 && !it.steps && minute >= it.t && minute < it.t + it.dur) { const p = truckPose(minute - it.t, it.stay); if (p.visible) obstacle = truckBox(p); }
    scene.setObstacle?.(obstacle);
    cam.pos = [...CAM_POS];
    // Camille n'est jamais immobile : geste du moment (chronologie), ou il regarde son téléphone (n° 111)
    // pendant le repas, il pose son sandwich ou sa salade sur la table dès qu'il fait autre chose, puis le reprend
    setRainCoat(scene.raining); // ciré jaune citron sous la pluie
    { const gs = gestureAt(gestures, minute), phone = performance.now() < phoneUntil, meal = mealAt(gestures, minute), held = meal && meal.on === 'hand' && !phone;
      const table = meal && !held ? {food:meal.food, on:'table'} : null;
      cam.draw = phone ? (g) => drawCamille(g, 'phone', 0, minute, null, table) : gs ? (g) => drawCamille(g, gs.pose, gs.k, minute, gs.food, table, gs) : (g) => drawCamille(g, 'ready', 0, minute, null, table); }
    // plans rapprochés : dès que la minute est atteinte, une seule fois
    for (const it of items) if (it.zoom && !it.zoomed && minute >= it.zoomAt) { it.zoomed = true; zoom('slate', it.text); }
    drawEastIdle(items, minute, eastApi); // tracteur garé, panneau de la cale, boules au repos
    idleRegistered(items, minute, modApi); // dessins permanents des modules du registre
    const spans = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (minute < it.t || minute >= it.t + it.dur) continue;
      const s0 = extras.length, b0 = bubbles.length, m0 = meshes.length, o0 = modOverlays.length;
      render(it, minute - it.t);
      spans.push({it, i, s0, s1:extras.length, b0, b1:bubbles.length, m0, m1:meshes.length, o0, o1:modOverlays.length});
    }
    capAnimations(spans);
    // vols prévisibles des modules : liste des maillages préparée par la scène pendant les images de jeu (prefly)
    if (scene.prefly && !scene.flying && Math.floor(minute) !== aheadMinute) { aheadMinute = Math.floor(minute); for (const p of flightsAhead(items, minute, day)) scene.prefly(p); }
    gearSprites(minute);
    scene.setStandMode(standK >= 1 ? 'open' : 'build', standK);
    if (cartPose && cartPose.x > -14 && typeof T !== 'undefined') for (const m of cartMeshes(cartPose)) meshes.push(m); // hors champ au-delà
    const fl = items.find((it) => it.kind === 'flowers'); if (bouquetOn(fl, minute)) extras.push(A.bouquetCup(BOUQUET_POS)); // n° 274
    const maire = items.find((x) => x.kind === 'maire'); // jour 1 : l'ardoise existe dès que Camille l'a écrite
    if (maire && minute >= maire.t + VISIT + 3 * BUB) slateOn = true;
    const mg = miniInfo ? renderMini(minute) : null; // jours gris : Camille chez les voisins, morpion à l'ardoise
    if (standK < 1) { /* ardoise rangée dans la remorque */ } else if (slateOn && mg?.grid) extras.push(A.slateGrid(SLATE_POS, mg.grid));
    else if (slateOn && mg?.slate) extras.push(A.slate(SLATE_POS, mg.slate));
    else if (slateOn && ctx.slateText) extras.push(A.slate(SLATE_POS, eve && !zoomState ? slateText(0, 'eve') : ctx.slateText));
    // une seule bulle à la fois par personnage : la plus récente
    const byWho = new Map(); for (const b of bubbles) byWho.set(b.who, b); bubbles = [...byWho.values()];
    scene.setObstacle?.(obstacle); // un module a pu poser l'emprise d'un véhicule garé
    if (obstacle) for (const s of extras) if (!fixed.has(s) && s.pos) s.pos = [s.pos[0], s.pos[1], avoidBox(s.pos[0], s.pos[2], obstacle, s.pos[2] < 7 ? -1 : 1)];
    for (const s of extras) { scene.sprites.add(s); sprites.push(s); }
    for (const m of meshes) scene.meshes.add(m);
    for (const b of bubbles) scene.bubbles.add(b.pos, b.text);
    return zoomState ? zoomState.promise : undefined; // tant que dure le plan rapproché
  }

  // calques : laisse et halos sous les bulles (placées par la scène), plan rapproché par-dessus
  // vignette des jours gris (fenêtres d'en face, cabine), pas vue du drone
  scene.overlays.add((g) => { if (vignetteNow && !scene.flying) A.vignette(g, vignetteNow.kind, vignetteNow.m, scene.raining, VIGNETTES[vignetteNow.kind]); });
  scene.overlays.add((g, project) => { for (const f of modOverlays) f(g, project); }); // calques des modules (api.overlay)
  scene.overlays.add((g, project) => {
    if (leash) { const a = project(leash[0]), b = project(leash[1]); if (a && b) { g.save(); g.strokeStyle = '#d8312f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.restore(); } }
    for (let i = 0; i < glowCount; i++) A.lampGlow(g, project(glows[i]));
  });
  scene.overlays.add((g) => { if (zoomState) A.closeUp(g, zoomState.lines, Math.min(1, (performance.now() - zoomState.start) / 2500)); }, true);

  // plan rapproché sur l'ardoise : 2,5 s ou un toucher ; le temps de jeu ne s'écoule pas
  function zoom(kind, text) {
    if (zoomState) return zoomState.promise;
    let resolve; const promise = new Promise((r) => { resolve = r; });
    const lines = String(text).split('\n');
    zoomState = {kind, lines, start:performance.now(), minute:lastMinute, promise};
    ctx.slateText = String(text); ctx.slates?.set(day, ctx.slateText);
    const end = () => { if (!zoomState) return; clearTimeout(timer); removeEventListener('pointerdown', end); removeEventListener('keydown', end); zoomState = null; resolve(); };
    const timer = setTimeout(end, readTime(2500));
    addEventListener('pointerdown', end); addEventListener('keydown', end);
    return promise;
  }

  /** n° 111 : Camille sort son téléphone et le regarde pendant ms millisecondes (temps réel). */
  function phone(ms) { phoneUntil = performance.now() + ms; }

  /** Veille d'un Jour spécial : on = true après le plan rapproché de l'annonce ; false au matin. */
  function setEve(on) { eve = !!on; }

  /** Tours en skate : undefined (planifiés avec la journée), [] (aucun : parcours rapide) ou liste fixée (main.js). */
  function setRides(list) { fixedRides = list; }

  /** Vitesse de l'horloge pendant le départ du soir à la minute donnée (skate.js departSpeed), ou null. */
  function departSpeedAt(minute) { const it = items.find((x) => x.n === 100); return it ? departSpeed(departure(), minute - it.t) : null; }

  /** Mémoire des jours déjà joués (délais des animations d'ambiance, niveau du stand) : copie, puis remise (galerie de main.js) ;
   *  memo(null) la vide (partie à part). */
  function memo(m) {
    if (m === undefined) return {last:new Map(ctx.last), stands:new Map(ctx.stands ?? [])};
    ctx.last = new Map(m?.last ?? []); ctx.stands = new Map(m?.stands ?? []);
  }

  return {plan, update, zoom, phone, setEve, mini, setRides, memo, departSpeed:departSpeedAt, set onSound(f) { soundHook = f; }, get items() { return items; },
    get rides() { return items.filter((it) => it.kind === 'ride'); }, get zooming() { return !!zoomState; }, get vignette() { return vignetteNow; }, get gestures() { return gestures; }};
}
