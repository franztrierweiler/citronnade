// Marchand de journaux (V3, catalogue n° 277) : le jour 5, il passe au stand se présenter (« Un entrepreneur doit lire le
// journal tous les jours… ») ; à partir du jour 6, chaque matin dans la première demi-heure après l'ouverture (sinon dès que le
// devant du stand se libère : camion de M. Ranvel, boulanger…), il apporte « Les Échos du business normand » et Camille lui
// offre un verre de citronnade (un geste, pas une vente). Il marche vite (sa tournée l'attend) et dit son dernier mot en
// repartant. Le journal reste plié sur la table jusqu'au soir. La une s'affiche à la remise du journal (src/ui/journal-view.js,
// branché par le hook ui). Visite du stand : place réservée (ctx.reserve), jamais pendant la partie d'un jour gris (ctx.invite).
// Générateur propre (registre) et aucun effet sur la vente : à graine égale, ventes inchangées.
// Dessin du marchand : celui du n° 222 (navy.js : casquette, sacoche, pile de journaux).
import { BUB as READ_BUB } from '../lecture.js';
import { registerAnimations, strHash } from './registry.js';
import { drawCamille } from './camille.js';
import { newsVendorSprite } from './navy.js';
import * as CA from './catalog-clients-art.js';
import { FIRST_DAY } from '../ui/journal.js';
import { mountJournal } from '../ui/journal-view.js';

export const NEWS_N = 277, ARRIVAL_N = 273, INTRO_DAY = FIRST_DAY - 1, WINDOW = 30, CLOSE = 720;
export const BUB = READ_BUB, WALK_IN = 6, WALK_OUT = 9; // minutes de jeu : il arrive deux fois plus vite qu'un client
// répliques (2 lignes de 42 caractères au plus) ; le jour de la présentation, puis une série par matin, tournante ;
// la dernière réplique d'une série du matin est dite en repartant (tail)
export const NEWS_TX = {
  intro:[['v', 'Bonjour ! Je suis le marchand de journaux.'], ['v', 'Un entrepreneur doit lire le journal tous les jours…'],
    ['v', '… pour anticiper ce qui va se passer !'], ['v', 'Je t\'apporte le journal chaque matin, dès demain !'], ['c', 'Super, merci !']],
  daily:[
    [['v', 'Le journal du jour, offert !'], ['c', 'Merci ! Une citronnade pour vous !'], ['v', 'Merci Camille, à demain !']],
    [['v', 'Voici Les Échos, tout chauds !'], ['c', 'Merci ! Un verre de citronnade ?'], ['v', 'Avec plaisir ! Bonne vente !']],
    [['v', 'Bonjour Camille ! Ton journal !'], ['c', 'Merci ! Tenez, une citronnade offerte.'], ['v', 'Délicieuse ! À demain !']],
    [['v', 'Le journal ! Lis bien la une !'], ['c', 'Promis ! Une citronnade pour la route ?'], ['v', 'Volontiers, merci !']],
    [['v', 'Les nouvelles du matin, pour toi !'], ['c', 'Merci ! Je vous sers un verre.'], ['v', 'Elle est bien fraîche, merci !']],
    [['v', 'Bonjour ! Le journal du jour.'], ['c', 'Merci ! Une citronnade, c\'est cadeau !'], ['v', 'Merci, ça donne des forces !']],
    [['v', 'Tiens, ton journal, entrepreneur !'], ['c', 'Merci ! Un petit verre pour vous ?'], ['v', 'Avec joie ! Bonne journée !']],
  ],
};
export const newspaperTexts = () => [...NEWS_TX.intro, ...NEWS_TX.daily.flat()].map((s) => s[1]);

/** Répliques du matin day : séries tournantes (jamais la même deux jours de suite), décalées par la graine. */
export function dailySteps(seed, day) {
  const k = (day + strHash(`news${seed | 0}`)) % NEWS_TX.daily.length;
  return NEWS_TX.daily[k].map(([who, text]) => ({who, text}));
}
/** Durée d'une visite : arrivée, répliques au stand (la dernière dite en repartant si tail), départ. */
export const newsDur = (steps, tail) => WALK_IN + (steps.length - (tail ? 1 : 0)) * BUB + WALK_OUT;
/** Minute de jeu où le marchand tend le journal (milieu de sa première bulle) ; la une s'affiche alors. */
export const giveMinute = (it) => it.t + WALK_IN + (it.hold || 0) + it.bub * 0.5;

/** Visite du jour (pur) : [] avant le jour 5 ; jour 5 : présentation ; à partir du jour 6 : journal du matin. */
export function planNewspaper(day, state, ctx) {
  if (day < INTRO_DAY || !state.weather?.[day - 1]) return [];
  const intro = day === INTRO_DAY, tail = !intro;
  const steps = intro ? NEWS_TX.intro.map(([who, text]) => ({who, text})) : dailySteps(state.seed, day);
  const arr = (ctx.items || []).find((it) => it.n === ARRIVAL_N), opening = arr ? Math.ceil(arr.t + arr.dur) : 10; // Camille a ouvert (skate.js)
  const dur = newsDur(steps, tail), want = opening + Math.floor(ctx.rng() * (WINDOW - 10)); // dans la première demi-heure si la place est libre
  const t = ctx.peek ? ctx.peek(want, dur) : want;
  const inv = ctx.invite;
  if (inv && t < inv[1] && t + dur > inv[0]) return []; // Camille joue chez les voisins : pas de visite
  if (t + dur > CLOSE - 10) return [];
  ctx.reserve(t, dur);
  return [{n:NEWS_N, kind:intro ? 'intro' : 'news', t, dur, steps, tail, bub:BUB, give:intro ? -1 : 1}]; // give : réplique où Camille tend le verre
}

// ---------- pose ----------
const along = (pts, d) => {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= l && l > 0) return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * d / l, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * d / l];
    d -= l;
  }
  return pts[pts.length - 1];
};
const plen = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
/** Pose du marchand à la minute m : {x, z, walk, hidden, idx (réplique en cours ou -1), k (avancée de la réplique), T0, T1}. */
export function newsPose(it, m, pos) {
  const path = [[pos.LEFT, pos.LANE], [pos.SPOT[0], pos.LANE], pos.SPOT], L = plen(path);
  const T0 = WALK_IN + (it.hold || 0), talk = it.steps.length - (it.tail ? 1 : 0), T1 = T0 + talk * it.bub;
  let p, walk = false, hidden = false;
  if (m < WALK_IN) { p = along(path, m / WALK_IN * L); walk = true; } else if (m < T1) p = pos.SPOT;
  else { const d = (m - T1) / WALK_OUT * L; p = along([...path].reverse(), d); walk = d < L; hidden = d >= L; }
  let idx = -1, k = 0;
  if (m >= T0 && m < T1) { idx = Math.floor((m - T0) / it.bub); k = ((m - T0) % it.bub) / it.bub; } else if (it.tail && m >= T1 && m < T1 + it.bub) { idx = talk; k = (m - T1) / it.bub; }
  return {x:p[0], z:p[1], walk, hidden, idx, k, T0, T1};
}

// ---------- dessin ----------
const PAPER = '#f3e3cf', INK = '#1f3a5a';
function drawNews(it, m, api) {
  const P = api.pos, f = newsPose(it, m, P);
  const spr = api.actor(`news-${api.day()}`, () => newsVendorSprite(api.art, `news-${api.day()}`));
  if (!f.hidden) {
    spr.pos = [f.x, 0, f.z]; spr.o.walk = f.walk && Math.floor(m * 4) % 2 === 0;
    spr.o.cup = it.give >= 0 && m >= f.T0 && (f.idx > it.give || (f.idx === it.give && f.k > 0.6) || m >= f.T1);
    spr.o.back = m >= f.T1; // il repart vers la gauche
    api.sprite(spr);
  }
  const st = f.idx >= 0 ? it.steps[f.idx] : null;
  if (st && (st.who === 'c' || !f.hidden)) api.bubble(st.who === 'c' ? api.camHead() : [f.x, spr.h + 0.35, f.z], st.text, st.who === 'c' ? 'camille' : 'news-vendor');
  if (it.give >= 0 && f.idx === it.give) api.scene.camille.draw = (g) => drawCamille(g, 'give', Math.min(1, f.k * 1.4), it.t + m);
  if (it.kind === 'news' && f.idx === 0 && f.k < 0.5) api.sprite(CA.paper([f.x + 0.3, spr.h * 0.55, f.z - 0.05], PAPER, INK)); // il tend le journal
}
// journal plié sur la table, de la remise jusqu'au pliage du stand
function idleNews(items, minute, api) {
  for (const it of items) if (it.kind === 'news' && minute >= giveMinute(it) + it.bub * 0.1 && minute < CLOSE + it.bub) api.sprite(CA.paper([0.35, api.pos.TABLE_Y, 3.45], PAPER, INK));
}

registerAnimations({id:'newspaper', order:-5, plan:planNewspaper, draw:drawNews, idle:idleNews, ui:mountJournal});
