// V3, tâche A7 : catalogue des animations de clients et d'achats (sections A et J de cdc/animations-passants.md)
// et de Camille au travail (section I). Module du registre (registry.js) : générateur propre.
// Visites vendeuses (cyclistes, casino, scouts et leur pichet, famille…) : leurs jours, leur minute et leur quantité
// viennent de la simulation (src/sim/groups.js, chronologie : événement 'group') ; l'animation se place pour que la
// réponse de Camille tombe à la minute de la commande et ne montre que les verres servis. Les autres visites restent de l'ambiance.
// Une animation d'ambiance ne revient pas avant 3 jours : chacune a une période fixe (4 à 12 jours) et une phase
// tirée de la graine, donc deux passages sont toujours espacés d'au moins 4 jours.
import { bikeMeshes, bikePose } from './bike3d.js';
import { farFrom } from './vehicle-kit.js';
import { BUB as READ_BUB, readTime } from '../lecture.js';
import { registerAnimations } from './registry.js';
import { condOf as simCondOf, fires } from '../sim/groups.js';
import { groupsFor, groupIds, cupsAt, servedAt, numWord, priceWord, saleStep, stepsFor, startFor } from './group-sale.js';
import { clientPos } from './scene.js';
import { drawCamille } from './camille.js';
import { PRESS_POSES } from './gestures.js';
import * as CA from './catalog-clients-art.js';

export const BUB = READ_BUB, VISIT = 12, STAG = 0.6, CLOSE = 720, MAX_VISITS = 3;
const PART_BACK_MAX = 120; // n° 135 : premier passage au plus 2 h avant le retour

// ---------- textes (2 lignes de 42 caractères au plus) ----------
export const TX = {
  cyclistes:[['v', 'Cinq verres, s\'il te plaît ! On a pédalé 40 km !'], ['c', 'Cinq citronnades, c\'est parti !'], [2, 'Ça fait du bien de s\'arrêter !'], ['v', 'Merci ! Direction Cabourg !']],
  sansSucre:[['v', 'Un verre sans sucre, s\'il te plaît.'], ['c', 'Sans sucre ? Alors, c\'est du citron pur…'], ['v', 'Hum… bon, avec un tout petit peu de sucre.']],
  casino:[['v', 'Six citronnades pour le casino, vite !'], ['c', 'Six ! Je prépare le plateau.'], ['v', 'Merci ! Le patron attend sur la terrasse.']],
  renverse:[['v', 'Oups ! Mon verre est tombé !'], ['c', 'Ce n\'est rien, je t\'en offre un autre.'], ['v', 'Oh, merci, c\'est vraiment gentil !']],
  photo:[['v', 'Quel joli stand ! Je prends une photo.'], ['c', 'Merci ! Un verre avec ça ?'], ['v', 'Avec plaisir ! Je la montre à mes amis.']],
  chien:[['v', 'Il fait si chaud, mon chien n\'en peut plus.'], ['c', 'Tiens, je lui pose une gamelle d\'eau.'], ['v', 'Merci ! Et pour moi, une citronnade !']],
  affiche:[['v', 'J\'ai vu votre affiche ! Une citronnade.'], ['c', 'Avec plaisir, elle est toute fraîche !']],
  tract:[['v', 'Tenez, j\'ai votre tract !'], ['c', 'Ah, merci ! Je vous sers un verre ?'], ['v', 'Volontiers, c\'est écrit « bien frais » !']],
  avion:[['v', 'Regardez, un avion avec une banderole !'], ['c', 'C\'est pour la citronnade !'], ['v', 'Alors je vais en prendre une !']],
  paille:[['v', 'Vous avez des pailles ?'], ['c', 'Bien sûr, une rayée pour un verre de luxe !'], ['v', 'Elle est ravissante, merci !']],
  piece:[['v', 'Oh non, ma pièce ! Elle roule !'], ['c', 'Elle va vers le garde-corps !'], ['v', 'Tant pis, voici une autre pièce.']],
  famille:[['v', 'Une citronnade pour chacun ! On est six.'], ['c', 'Six verres, c\'est parti !'], [2, 'Moi, je veux la plus grande !'], ['v', 'Merci beaucoup, bonne journée !']],
  ado:[['v', 'Salut ! Je filme pour mes abonnés !'], ['c', 'Euh… bonjour ?'], ['v', 'Pouce levé, la meilleure du coin !']],
  allemand:[['v', 'Eins, zwei, drei… Eine Limonade, bitte !'], ['c', '{P} ? Voilà, merci !'], ['v', 'Danke schön ! Sehr lecker !']],
  neerlandaise:[['v', 'Een limonade, alstublieft !'], ['c', 'Voilà, une citronnade bien fraîche !'], ['v', 'Dank je wel ! Tot ziens !']],
  billet:[['v', 'Je n\'ai qu\'un billet de 50 euros…'], ['c', 'Attends, je cherche la monnaie…'], ['v', 'Merci, et désolé pour le dérangement !']],
  livreur:[['v', 'Deux à emporter pour mes collègues !'], ['c', 'Deux citronnades, bien fraîches !'], ['v', 'Merci, je repars en vitesse !']],
  acide:[['v', 'Elle est trop acide, votre citronnade !'], ['c', 'Oh… je vais ajouter du sucre.'], ['v', 'Ce n\'est pas mauvais, mais il en faut !']],
  rendu:[['v', 'Je vous rends votre beau verre !'], ['c', 'Merci ! Je le lave pour le suivant.']],
  mamie:[['v', 'Dix centimes… vingt… trente…'], ['v', 'Quarante… cinquante… soixante…'], ['c', 'Prenez votre temps, madame.'], ['v', 'Voilà, le compte est bon !']],
  maison:[['v', 'C\'est fait maison ?'], ['c', 'Tout frais ! Regardez le presse-agrume.'], ['v', 'Alors là, bravo ! Une pour moi.']],
  scouts:[['v', 'On s\'est cotisés pour en boire plein !'], ['c', '{N} verres ! Je remplis le pichet.'], [3, 'On partage, hein ?'], ['v', 'Merci ! Toujours prêts !']],
  part:[['v', 'Quel prix ! Non, tant pis, je repars.']],
  retour:[['v', 'Finalement… j\'ai trop soif. Un verre !'], ['c', 'Bienvenue de nouveau !']],
  refuse:[['v', 'Je paie par carte, s\'il vous plaît.'], ['c', 'Le terminal dit « Refusé »…'], ['v', 'Zut ! Je paie en pièces, alors.']],
  ombre:[['v', 'Je peux rester à l\'ombre de l\'auvent ?'], ['c', 'Bien sûr, et un verre ?'], ['v', 'Avec plaisir, j\'ai oublié ma casquette !']],
  mot:[['v', 'Une citronnade, merci. Elle est délicieuse !'], ['c', 'Merci beaucoup !'], ['c', 'Elle a laissé un mot sur la serviette.']],
  meme:['La même chose que lui, s\'il vous plaît !', 'Deux fois la même chose, c\'est noté !'],
  // Camille au travail (section I)
  jus:['Aïe ! Ça gicle !', 'Ha ha, dans l\'œil !'],
  gouter:['Hum… un peu acide.', 'Allez, une cuillère de sucre.'],
  bailler:['Haaa… un petit creux, ce n\'est pas de refus.', 'Allez, courage !'],
  casquette:['Quelle chaleur !', 'On fond, ici…'],
  sacs:['Je range les sacs sous la table.', 'Et le filet de citrons.'],
  nappe:['Je plie la nappe soigneusement.'],
  cloche:['Citronnade bien fraîche !', 'Ding ding ! Venez goûter !'],
  klaxon:['Pouet-pouet ! Citronnade !'],
  papi:['Je garde un verre pour Papi.'],
};
// {N} : verres commandés, en lettres ; {P} : prix payé (src/sim/groups.js : la bulle dit ce qui est vendu)
const fill = (text, g) => text.replace('{N}', numWord(g?.qty ?? 8, true)).replace('{P}', priceWord(g?.sales[0]?.price ?? 1.5));
export const catalogTexts = () => [...Object.values(TX).flatMap((v) => (Array.isArray(v) ? v.map((s) => (Array.isArray(s) ? s[1] : s)) : [v]))]
  .map((s) => s.replace('{N}', 'Huit').replace('{P}', '12,50 €'));

// ---------- conditions du jour ----------
/** Situation du jour pour les conditions (météo, calendrier, équipement, publicité). */
export function condOf(day, state) {
  const c = simCondOf(day, state);
  return {...c, press:PRESS_POSES[c.eq.press] || 'press'};
}
const slotWindow = (c, pred, a = 20, b = 200) => { const k = c.temps.findIndex(pred); return k < 0 ? null : [k * 240 + a, k * 240 + b]; };

// ---------- définitions ----------
// visit : visiteur(s) au bout de la table ; self : Camille seul ; queue : un client de la file.
const V = (n, id, period, win, when, people, extra = {}) => ({type:'visit', n, id, period, win, when, people, steps:TX[id], ...extra});
export const DEFS = [
  V(10, 'cyclistes', 9, [240, 420], (c) => c.weekend && c.maxTemp >= 26, ['cyclist', 'cyclist', 'cyclist', 'cyclist', 'cyclist'], {bike:true, cup:{from:2, all:true}}),
  V(11, 'sansSucre', 5, [40, 600], () => true, ['adult']),
  V(12, 'casino', 7, [240, 420], (c) => c.maxTemp >= 28, ['waitress'], {cam:{1:'give'}}),
  V(13, 'renverse', 6, [60, 600], () => true, ['adult'], {cup:{from:2}}),
  V(14, 'photo', 8, [60, 600], (c) => c.stand >= 3, ['adult']),
  V(16, 'chien', 6, [180, 420], (c) => c.maxTemp >= 28, ['adult']),
  V(17, 'affiche', 5, [60, 540], (c) => c.ads.has('affiches'), ['adult'], {cup:{from:1}}),
  V(18, 'tract', 5, [60, 540], (c) => c.ads.has('tracts100') || c.ads.has('tracts600'), ['adult'], {cup:{from:2}}),
  V(19, 'avion', 4, [60, 420], (c) => c.ads.has('avion'), ['adult'], {cup:{from:2}, plane:true}),
  V(122, 'paille', 6, [60, 600], (c) => c.luxe, ['teen']),
  V(123, 'piece', 7, [60, 600], () => true, ['adult']),
  V(124, 'famille', 6, [180, 480], (c) => c.weekend, ['adult', 'adult', 'kid', 'kid', 'kid', 'kid'], {cup:{from:2, all:true}}),
  V(125, 'ado', 8, [120, 540], (c) => c.rep >= 70, ['teen']),
  V(126, 'allemand', 5, [60, 540], (c) => c.month === 8, ['adult']),
  V(127, 'neerlandaise', 6, [60, 540], (c) => c.month === 8, ['woman'], {bike:true}),
  V(128, 'billet', 6, [60, 540], (c) => !c.tpe, ['adult'], {cam:{1:'count'}}),
  V(129, 'livreur', 7, [150, 230], () => true, ['courier'], {bike:true, cup:{from:2}}),
  V(130, 'acide', 9, [60, 540], (c) => c.sugar <= 1, ['adult']),
  V(131, 'rendu', 8, [60, 540], (c) => c.luxe, ['adult']),
  V(132, 'mamie', 7, [60, 540], () => true, ['mamie'], {cam:{2:'count'}}),
  V(133, 'maison', 6, [60, 540], () => true, ['adult'], {cam:{1:'press'}, cup:{from:2}}),
  V(134, 'scouts', 8, [60, 480], (c) => !c.weekend, ['scout', 'scout', 'scout', 'scout', 'scout'], {cup:{from:2, all:true}}),
  V(137, 'refuse', 8, [60, 540], (c) => c.tpe, ['adult'], {cam:{1:'card'}, sound:{at:0, name:'tpe'}}),
  V(138, 'ombre', 6, [240, 420], (c) => c.maxTemp > 30 && c.stand >= 2, ['hatless'], {cup:{from:2}}),
  V(139, 'mot', 8, [120, 540], (c) => c.rep >= 70, ['woman'], {cup:{from:1}}),
  // deux passages d'un même client : il repart à cause du prix, puis revient plus tard (n° 135)
  {type:'part', n:135, id:'part', period:7, win:[240, 400], when:(c) => c.price >= 2.2 && c.maxTemp >= 30, people:['adult'], steps:TX.part, back:TX.retour, gap:[25, 45], cup:{from:0}},
  {type:'queue', n:140, id:'meme', period:6, win:[60, 600], when: () => true},
  {type:'self', n:102, id:'jus', period:6, dur:4.5, press:true, when: () => true},
  {type:'self', n:105, id:'gouter', period:11, dur:9, win:[40, 90], when: () => true, quiet:true, props:'sugar'},
  {type:'self', n:107, id:'bailler', period:7, dur:8, win:[300, 420], when: () => true, quiet:true},
  {type:'self', n:108, id:'casquette', period:6, dur:8, win:(c) => slotWindow(c, (t) => t > 30), when: (c) => c.maxTemp > 30, quiet:true},
  {type:'self', n:116, id:'sacs', period:8, dur:9, win:[30, 90], when: (c) => c.stand <= 1, quiet:true, props:'sacks'},
  {type:'self', n:117, id:'nappe', period:6, dur:3, when: (c) => c.stand >= 4, fixed:'close'},
  {type:'self', n:118, id:'cloche', period:5, dur:8, win:[120, 540], when: (c) => c.stand >= 4, quiet:true, props:'bell', sound:{at:0.5, name:'cloche'}},
  {type:'self', n:119, id:'klaxon', period:5, dur:5, win:[120, 540], when: (c) => c.stand >= 5, quiet:true, sound:{at:0.5, name:'horn'}},
  {type:'self', n:121, id:'papi', period:1, dur:30, when: () => true, aside:true},
];

export { fires }; // période fixe, phase tirée de la graine (src/sim/groups.js)
// visites vendeuses : planifiées par la simulation (src/sim/groups.js) ; 'part' : son retour (id 'retour') achète
const SOLD = groupIds('catalog-clients');
const defOfGroup = (id) => DEFS.find((d) => d.id === (id === 'retour' ? 'part' : id));

/** Durée d'une visite de n personnes qui disent steps. */
export const visitDur = (n, steps) => 2 * VISIT + 2 * STAG * (n - 1) + steps.length * BUB;

const pickIn = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));

/** Plan du jour : items {n, kind:'cat', def, t, dur, …}. */
export function planCatalog(day, state, ctx) {
  const c = condOf(day, state), r = ctx.rng, out = [];
  const spans = (ctx.clients || []).map((x) => [x.arrive - 1, Math.min(CLOSE, x.end) + 1]);
  const busy = (a, b) => spans.some(([s, e]) => a < e && b > s);
  const inv = ctx.invite ?? null; // partie d'un jour gris (anims.js) : Camille chez les voisins, créneau déjà réservé
  const away = (a, b) => !!inv && a < inv[1] && b > inv[0];
  const blocked = (a, b) => away(a, b) || (ctx.items || []).some((it) => (it.kind === 'lunch' || it.n === 72 || it.n === 100 || it.zoom) && a < it.t + it.dur && b > it.t);
  const queueAt = (t) => spans.reduce((k, [s, e]) => k + (t >= s && t < e ? 1 : 0), 0);
  const dry = (a, b) => !ctx.rainAt || (!ctx.rainAt(a) && !ctx.rainAt(b));
  let visits = 0;
  // visites de groupe de la simulation : la réponse de Camille à la commande tombe à la minute de la vente ; place
  // réservée d'avance au stand (anims.js), elles ne se décalent pas
  for (const g of groupsFor(ctx.timeline, 'catalog-clients')) {
    const def = defOfGroup(g.id), steps0 = def.type === 'part' ? def.back : def.steps, sale = saleStep(steps0);
    const n = def.type === 'part' ? 1 : def.people.length, raw = steps0.map((s) => [s[0], fill(s[1], g)]);
    const steps = stepsFor(g, raw, sale).map((s) => ({who:s[0], text:s[1]}));
    const t = startFor(g, VISIT + STAG * (n - 1), sale, BUB), dur = visitDur(n, steps0);
    if (def.type === 'part') { // d'abord le passage où il repart à cause du prix
      // place devant le stand réservée (anims.js) : en reculant de 5 en 5 minutes à partir de l'écart tiré, la première
      // libre (un visiteur déjà planifié, la grand-mère d'un jour de chaleur, garde la sienne)
      const d1 = visitDur(1, def.steps), g0 = pickIn(r, def.gap);
      let t1 = -1;
      for (let k = g0; k <= PART_BACK_MAX && t1 < 0; k += 5) { const u = t - d1 - k; if (u < 30) break; if (!ctx.peek || ctx.peek(u, d1) === u) t1 = u; }
      if (t1 >= 30 && ctx.reserve) ctx.reserve(t1, d1);
      if (t1 >= 30) out.push({n:def.n, kind:'cat', def:def.id, t:t1, dur:d1, steps:def.steps.map((s) => ({who:s[0], text:s[1]})), people:def.people, press:c.press});
      out.push({n:def.n, kind:'cat', def:def.id, t, dur, steps, people:def.people, press:c.press, again:true, g});
    } else out.push({n:def.n, kind:'cat', def:def.id, t, dur, steps, people:def.people, press:c.press, g});
    visits++;
  }
  for (const def of DEFS) {
    if (SOLD.has(def.id) || def.id === 'part' || !fires(state.seed, def, day) || !def.when(c)) continue;
    const win = typeof def.win === 'function' ? def.win(c) : def.win;
    if (def.type === 'visit' || def.type === 'part') {
      if (visits >= MAX_VISITS || !win) continue;
      const dur = visitDur(def.people.length, def.steps), want = pickIn(r, win);
      const t = ctx.peek ? ctx.peek(want, dur) : want; // pluie et fermeture vérifiées avant de réserver la place
      if (t + dur > CLOSE - 10 || !dry(t, t + dur)) continue;
      ctx.reserve(t, dur);
      visits++;
      const it = {n:def.n, kind:'cat', def:def.id, t, dur, steps:def.steps.map((s) => ({who:s[0], text:s[1]})), people:def.people, press:c.press};
      out.push(it);
      if (def.type === 'part') { // retour du même client, un peu plus tard
        const d2 = visitDur(1, def.back), want2 = t + dur + pickIn(r, def.gap), t2 = ctx.peek ? ctx.peek(want2, d2) : want2;
        if (t2 + d2 <= CLOSE - 10 && dry(t2, t2 + 12)) { ctx.reserve(t2, d2); out.push({...it, t:t2, dur:d2, steps:def.back.map((s) => ({who:s[0], text:s[1]})), again:true}); }
      }
    } else if (def.type === 'queue') {
      // un acheteur qui arrive derrière au moins deux personnes (les clients sont servis en une ou deux minutes) :
      // sa bulle dès son arrivée, la réponse de Camille ensuite
      const cands = (ctx.clients || []).filter((x) => x.arrive >= win[0] && x.arrive <= win[1] && x.outcome === 'buy' && queueAt(x.arrive) >= 3);
      if (!cands.length) continue;
      const cl = cands[Math.floor(r() * cands.length)];
      out.push({n:def.n, kind:'cat', def:def.id, t:cl.arrive, dur:BUB, clientId:cl.id, cs:ctx.clients, text:TX.meme[0], reply:TX.meme[1]});
    } else if (def.type === 'self') {
      let t = null; const dd = readTime(def.dur); // gestes et bulles de Camille allongés du facteur de lecture (src/lecture.js)
      if (def.fixed === 'close') t = CLOSE + (ctx.BUB ?? BUB);
      else if (def.press) { const ps = (ctx.timeline || []).filter((e) => e.type === 'press' && e.t > 40 && e.t < 600 && !busy(e.t, e.t + dd)); if (ps.length) t = ps[Math.floor(r() * ps.length)].t; }
      else if (def.aside) { const pp = (ctx.items || []).find((it) => it.n === 61 && it.steps); if (pp) t = Math.max(0, pp.t - 20); }
      else if (win) for (let k = 0; k < 14 && t === null; k++) { const x = pickIn(r, win); if ((!def.quiet || !busy(x, x + dd)) && !blocked(x, x + dd) && dry(x, x + dd)) t = x; }
      if (t === null) continue;
      out.push({n:def.n, kind:'cat', def:def.id, t, dur:dd, press:c.press});
    }
  }
  return out;
}

// ---------- dessin ----------
const along = (pts, d) => {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= l && l > 0) return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * d / l, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * d / l];
    d -= l;
  }
  return pts[pts.length - 1];
};
const plen = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
const groupSpot = (i, spot) => (i === 0 ? spot : [0.2 + ((i - 1) % 3) * 1.25, 5.1 + Math.floor((i - 1) / 3) * 0.75]);
const BIKE_COLORS = ['#c0392b', '#2a6fb5', '#2e9d5a', '#e2a72e', '#7a4aa5'];

/** Apparence d'un type de personnage ; A : api.art. */
export function lookOf(kind, A) {
  switch (kind) {
    case 'kid': return A.KID;
    case 'mamie': return A.MAMIE;
    case 'scout': return {...A.KID, shirt:'#7a8f3a', pants:'#4a3a24', hat:true};
    case 'teen': return {h:38};
    case 'waitress': return {dress:true, long:true, shirt:'#2b2b2b'};
    case 'woman': return {dress:true, long:true};
    case 'cyclist': return {h:44, shirt:'#e2a72e', pants:'#1a1a1a'};
    case 'courier': return {h:44, shirt:'#2e9d5a', pants:'#1a1a1a', hat:true};
    case 'hatless': return {hat:false, shirt:'#e87ab0'};
    default: return {};
  }
}

/** Positions des personnes d'une visite à la minute m : [{x, z, walk, phase:'in'|'wait'|'out', hidden}]. */
export function visitPoints(it, m, pos) {
  const n = it.people.length, hold = it.hold || 0, T0 = VISIT + STAG * (n - 1) + hold, T1 = T0 + it.steps.length * BUB, res = [];
  for (let i = 0; i < n; i++) {
    const stop = groupSpot(i, pos.SPOT), path = [[pos.LEFT - i * 0.8, pos.LANE], [stop[0], pos.LANE], stop], speed = plen(path) / VISIT;
    const u = m - STAG * i, v = m - T1 - STAG * i;
    if (u < 0) res.push({hidden:true, x:path[0][0], z:path[0][1], walk:false, phase:'in'});
    else if (u < VISIT) { const p = along(path, u * speed); res.push({x:p[0], z:p[1], walk:true, phase:'in'}); }
    else if (v < 0) res.push({x:stop[0], z:stop[1], walk:false, phase:'wait'});
    else { const p = along([...path].reverse(), v * speed); res.push({x:p[0], z:p[1], walk:v * speed < plen(path), phase:'out', hidden:v * speed >= plen(path)}); }
  }
  return {pts:res, T0, T1, idx:m >= T0 && m < T1 ? Math.floor((m - T0) / BUB) : -1, k:m >= T0 && m < T1 ? ((m - T0) % BUB) / BUB : 0};
}

const camPose = (api, it, pose, k, m) => { api.scene.camille.draw = (g) => drawCamille(g, pose, k, it.t + m); };
const hand = (p, h, dx = 0.3) => [p.x + dx, h * 0.55, p.z - 0.05];

function drawVisit(it, m, api) {
  const A = api.art, P = api.pos, def = DEFS.find((d) => d.id === it.def), day = api.day();
  const {pts, T0, T1, idx, k} = visitPoints(it, m, P), heads = [], sprs = [];
  it.people.forEach((kind, i) => {
    const p = pts[i], spr = api.actor(`cat${it.n}-${i}`, () => A.personSprite(lookOf(kind, A), `cat${it.n}-${day}-${i}`));
    sprs.push(spr); if (p.hidden) { heads.push(null); return; }
    spr.pos = [p.x, 0, p.z]; spr.o.walk = p.walk && Math.floor(m * 3) % 2 === 0;
    spr.o.cup = it.g ? m >= T0 && cupsAt(it.g, it.t + m, it.people.length) > i // visite de groupe : verres servis seulement
      : !!def.cup && (def.id !== 'part' || !!it.again) && (def.cup.all || i === 0) && (idx >= def.cup.from || m >= T1) && m >= T0;
    api.sprite(spr); heads.push([p.x, spr.h + 0.35, p.z]);
    if (def.bike && (kind === 'cyclist' || i === 0)) {
      // vélo poussé à côté du cycliste, côté mer, ou posé derrière lui pendant la visite (bike3d.js ; sprite sans le moteur 3D)
      const bp = p.phase === 'wait' ? [p.x - 0.9, 0, p.z + 0.5] : p.phase === 'out' ? [p.x - 0.5, 0, p.z + 0.35] : [p.x + 0.5, 0, p.z + 0.35];
      const color = BIKE_COLORS[i % BIKE_COLORS.length], flip = p.phase === 'out';
      if (api.mesh) { const pose = bikePose(bp[0], flip ? -1 : 1, bp[2]); for (const mesh of bikeMeshes(color, pose, api.scene?.sunny, farFrom(api.scene?.camPos, pose) || api.lite?.())) api.mesh(mesh); }
      else api.sprite(CA.bike(bp, color, flip));
    }
  });
  const st = idx >= 0 ? it.steps[idx] : null;
  if (st && st.text) {
    const h = st.who === 'c' ? api.camHead() : heads[st.who === 'v' ? 0 : st.who];
    if (h) api.bubble(h, st.text, st.who === 'c' ? 'camille' : `cat${it.n}-${st.who}`);
  }
  if (def.cam && idx >= 0 && def.cam[idx]) camPose(api, it, def.cam[idx] === 'press' ? it.press : def.cam[idx], k, m);
  if (def.sound && m >= T0 + def.sound.at && api.once(it, 'snd')) api.sound(def.sound.name);
  const p0 = pts[0], h0 = sprs[0]?.h || 1.6, TB = P.TABLE_Y;
  if (!p0 || p0.hidden) return;
  const sold = it.g ? servedAt(it.g, it.t + m) : null; // visite de groupe : verres servis jusqu'ici
  const after = (i) => (sold === null || sold > 0) && (idx >= i || m >= T1);
  switch (it.def) {
    case 'casino': if (after(1)) api.sprite(CA.tray(hand(p0, h0, 0.35).map((v, j) => (j === 1 ? h0 * 0.5 : v)), Math.min(6, sold ?? 6))); break;
    case 'renverse': {
      if (idx === 0) api.sprite(CA.fallingGlass([p0.x + 0.3, h0 * 0.5 * (1 - k * k), p0.z - 0.05]));
      if (m >= T0 + BUB * 0.9) api.sprite(CA.spill([p0.x + 0.4, 0, p0.z + 0.2], Math.min(1, (m - T0 - BUB * 0.9) / 1.5)));
      break;
    }
    case 'photo': if (idx >= 0 && idx <= 1) api.sprite(CA.phoneUp([p0.x + 0.15, h0 * 0.85, p0.z - 0.12], idx === 0 ? k : 1)); break;
    case 'chien': {
      const dx = p0.phase === 'out' ? 0.9 : -0.9;
      api.sprite(A.dog([p0.x + dx, 0, p0.z + 0.1], m));
      if (after(1) && p0.phase !== 'out') api.sprite(CA.bowl([p0.x - 0.9, 0, p0.z + 0.5], m));
      break;
    }
    case 'tract': if (idx >= 0 || m >= T1) api.sprite(idx < 1 && m < T0 + BUB ? CA.paper(hand(p0, h0), '#fff7c2') : CA.paper([-0.3, TB, 3.35], '#fff7c2')); break;
    case 'avion': { const u = Math.min(1, m / it.dur), pos = [-30 + 80 * u, 11, 30]; // avion en 3D (plane3d.js), dessin à plat en repli
      if (api.mesh && api.scene?.project) CA.drawAdPlane(api, pos, performance.now() / 1000); else api.sprite(CA.plane(pos, 'CITRONNADE')); break; }
    case 'paille': if (after(1)) api.sprite(CA.strawGlass([-0.3, TB, 3.4])); break;
    case 'piece': if (idx === 0 || idx === 1) { const a = [p0.x + 0.3, 0.05, p0.z + 0.3], b = [p0.x - 3, 0.05, 9.9], u = idx === 0 ? k * 0.5 : 0.5 + k * 0.5;
      api.sprite(CA.rollingCoin(a.map((v, j) => v + (b[j] - v) * u), m)); } break;
    case 'ado': api.sprite(CA.phoneUp([p0.x + 0.2, h0 * 0.85, p0.z - 0.12], 0)); if (idx === 2) api.sprite(A.thumb([p0.x + 0.25, h0 * 0.85, p0.z - 0.05])); break;
    case 'billet': if (idx <= 1 && idx >= 0) api.sprite(CA.paper(hand(p0, h0), '#cfe8c8', '#2e7d4f')); break;
    case 'rendu': if (after(0)) api.sprite(CA.asideGlass([-0.3, TB, 3.4])); break;
    case 'mamie': { const n = idx < 0 ? (m >= T1 ? 12 : 0) : Math.min(12, idx * 4 + Math.floor(k * 4) + 1); if (n) api.sprite(CA.smallCoins([-0.5, TB, 3.4], n)); break; }
    case 'scouts': if (after(1)) api.sprite(A.pitcher([-0.95, TB + 0.25, 3.95])); break;
    case 'ombre': break;
    default: break;
  }
}

// bulle d'un client de la file (n° 140) ; clientPos donne sa place
function drawQueue(it, m, api) {
  const c = it.cs.find((x) => x.id === it.clientId); if (!c) return;
  const p = clientPos(it.cs, c, it.t + m); if (p.state === 'hidden') return;
  api.bubble([p.x, 1.55 + 0.35, p.z], m < BUB / 2 ? it.text : it.reply, m < BUB / 2 ? `cat${c.id}` : 'camille');
  if (m >= BUB / 2) api.bubble(api.camHead(), it.reply, 'camille');
}

// Camille au travail : bulles, geste, accessoires
const SELF_POSES = {
  jus:(it, m) => (m < 1.25 ? [it.press, m / 1.25] : ['wipe', (m - 1.25) / 3.25]),
  gouter:(it, m) => (m < 5 ? ['drink', m / 5] : ['pour', (m - 5) / 4]),
  bailler:(it, m) => ['stretch', m / it.dur],
  casquette:(it, m) => ['cap', m / it.dur],
  sacs:(it, m) => ['align', m / it.dur],
  nappe:(it, m) => ['align', m / it.dur],
  cloche:(it, m) => ['wave', m / it.dur],
  klaxon:(it, m) => ['wave', m / it.dur],
};
const SELF_SAY = {jus:[[0.3, 0], [2.5, 1]], gouter:[[1, 0], [6, 1]], bailler:[[1, 0], [5, 1]], casquette:[[1, 0], [4.5, 1]], sacs:[[0, 0], [4.5, 1]],
  nappe:[[0, 0]], cloche:[[0.5, 0], [4.5, 1]], klaxon:[[0.5, 0]], papi:[[0, 0]]};

function drawSelf(it, m, api) {
  const P = api.pos, TB = P.TABLE_Y, A = api.art;
  const line = SELF_SAY[it.def]?.filter(([at]) => m >= readTime(at) && m < readTime(at) + BUB).pop();
  if (line) api.bubble(api.camHead(), TX[it.def][line[1]], 'camille');
  const pose = SELF_POSES[it.def]?.(it, m);
  if (pose) camPose(api, it, pose[0], Math.min(1, pose[1]), m);
  const snd = DEFS.find((d) => d.id === it.def)?.sound;
  if (snd && m >= snd.at && api.once(it, 'snd')) api.sound(snd.name);
  switch (it.def) {
    case 'jus': if (m >= 1.2 && m < 3.2) api.sprite(CA.juiceDrops([P.CAMILLE[0] + 0.1, 1.2, P.CAMILLE[2] - 0.2], (m - 1.2) / 2)); break;
    case 'gouter': api.sprite(CA.sugarPot([-0.45, TB, 3.3])); break;
    case 'sacs': { const k = Math.min(1, m / 5); api.sprite(CA.sacks([-1.6, 0, 3.95 - 0.4 * (1 - k)], 2)); break; }
    case 'nappe': api.sprite(CA.tablecloth([-0.9, TB + 0.03, 3.3], Math.max(0, 1 - m / (it.dur - 0.5)))); break;
    case 'cloche': api.sprite(CA.bell([-0.5, TB, 3.35], m)); break;
    case 'papi': if (m >= 0) api.sprite(CA.asideGlass([-0.4, TB, 3.4])); break;
    default: break;
  }
}

export function drawCatalog(it, m, api) {
  if (it.def === 'meme') return drawQueue(it, m, api);
  if (it.people) return drawVisit(it, m, api);
  return drawSelf(it, m, api);
}

// serviette de la cliente du n° 139 : posée sur la table jusqu'au soir, avec son petit mot
function idleCatalog(items, minute, api) {
  for (const it of items) {
    if (it.def === 'mot' && minute >= it.t + visitDur(1, it.steps) / 2 && minute < CLOSE + BUB) api.sprite(CA.napkin([-0.2, api.pos.TABLE_Y, 3.5]));
  }
}

const bellSound = ({ctx, tone}) => { const t = ctx.currentTime + 0.01; for (const d of [0, 0.35]) { tone(1900, t + d, 0.5, 'sine', 0.09); tone(2850, t + d, 0.35, 'sine', 0.045); } };

registerAnimations({id:'catalog-clients', order:5, plan:planCatalog, draw:drawCatalog, idle:idleCatalog, sounds:{cloche:bellSound}});
