// Mini-jeu « Les 7 familles de Villers » : règles pures, sans DOM.
// Une carte est un numéro 0..41 : famille × 6 + membre. Les fonctions ne modifient jamais la partie reçue.
// Règle : on demande à un adversaire une carte d'une famille qu'on a en main, sans l'avoir déjà.
// Carte donnée : on rejoue. Sinon on pioche ; si c'est la carte demandée (bonne pioche), on rejoue.
// Une famille complète (6 cartes) est posée aussitôt. Fin quand les 7 familles sont posées.

export const FAMILIES = [
  {name:'Citron', color:'#f2c318', dark:'#8a6a00'},
  {name:'Pêcheur', color:'#2f7fc1', dark:'#174a78'},
  {name:'Primeur', color:'#4fa83d', dark:'#2a6420'},
  {name:'Paléontologue', color:'#a8743f', dark:'#5e3d1c'},
  {name:'Maître-nageur', color:'#d8402f', dark:'#7d1d13'},
  {name:'Glacier', color:'#e07bb0', dark:'#86345f'},
  {name:'Plagiste', color:'#ef8a2b', dark:'#8a4608'},
];
export const MEMBERS = [
  {name:'grand-père', art:'le'}, {name:'grand-mère', art:'la'}, {name:'père', art:'le'},
  {name:'mère', art:'la'}, {name:'fils', art:'le'}, {name:'fille', art:'la'},
];
export const CARDS = FAMILIES.length * MEMBERS.length;
export const PLAYERS = ['Camille', 'Lou', 'Tom', 'Nina'];
const HAND = 7;
// Probabilité qu'un joueur automatique joue « bien » (mémoire des cartes, famille la plus fournie) :
// assez faible pour qu'un enfant gagne souvent, assez forte pour qu'une partie dure environ 90 demandes.
const MEMORY = 0.8;

export const cardOf = (c) => ({family: Math.floor(c / 6), member: c % 6});
export const cardId = (family, member) => family * 6 + member;
/** « le grand-père » */
export const memberText = (m) => `${MEMBERS[m].art} ${MEMBERS[m].name}`;
/** « Dans la famille Pêcheur, je voudrais la fille ! » */
export const askPhrase = (f, m) => `Dans la famille ${FAMILIES[f].name}, je voudrais ${memberText(m)} !`;

// Tirage mulberry32 dont l'état est rangé dans la partie (g.rs), pour que la partie reste une simple donnée.
function rand(g) {
  g.rs = (g.rs + 0x6D2B79F5) >>> 0;
  let t = g.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (g, list) => list[Math.floor(rand(g) * list.length)];

const clone = (g) => ({
  ...g,
  deck: [...g.deck],
  players: g.players.map((p) => ({...p, hand: [...p.hand], families: [...p.families]})),
  known: {...g.known},
  hints: g.hints.map((h) => [...h]),
  lacks: g.lacks.map((h) => [...h]),
  winners: [...g.winners],
});

/** Nouvelle partie : 4 joueurs (Camille en 0) de 7 cartes, 14 cartes dans la pioche. */
export function newFamilles(seed) {
  const g = {rs: seed >>> 0, deck: [], players: [], turn: 0, turns: 0, over: false, winners: [], known: {}, hints: [], lacks: []};
  const cards = [...Array(CARDS).keys()];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rand(g) * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  g.players = PLAYERS.map((name, i) => ({name, hand: cards.slice(i * HAND, (i + 1) * HAND), families: []}));
  g.deck = cards.slice(PLAYERS.length * HAND);
  g.hints = PLAYERS.map(() => []);
  g.lacks = PLAYERS.map(() => []);
  // Une main distribuée peut déjà contenir une famille complète (rare) : elle est posée.
  g.players.forEach((p) => layFamilies(p));
  return g;
}

/** Pose les familles complètes d'une main ; renvoie la dernière famille posée (ou undefined). */
function layFamilies(p) {
  let done;
  for (let f = 0; f < FAMILIES.length; f++) {
    if (MEMBERS.every((_, m) => p.hand.includes(cardId(f, m)))) {
      p.hand = p.hand.filter((c) => cardOf(c).family !== f);
      p.families.push(f);
      done = f;
    }
  }
  return done;
}

/** La demande est-elle permise ? */
export function canAsk(g, from, target, family, member) {
  if (g.over || from === target || !g.players[target] || !g.players[target].hand.length) return false;
  const hand = g.players[from].hand;
  return hand.some((c) => cardOf(c).family === family) && !hand.includes(cardId(family, member));
}

// Donne la main au joueur suivant (ou garde-la à `from`) ; un joueur sans carte pioche, ou il est sauté.
function settle(g, from, replay) {
  if (g.players.reduce((s, p) => s + p.families.length, 0) === FAMILIES.length) {
    g.over = true;
    const best = Math.max(...g.players.map((p) => p.families.length));
    g.winners = g.players.map((p, i) => (p.families.length === best ? i : -1)).filter((i) => i >= 0);
    return;
  }
  let i = replay ? from : (from + 1) % g.players.length;
  for (let k = 0; k <= g.players.length; k++) {
    const p = g.players[i];
    if (!p.hand.length && g.deck.length) { p.hand.push(g.deck.shift()); g.lacks[i] = []; layFamilies(p); }
    // il faut des cartes, et au moins un adversaire qui en a
    if (p.hand.length && g.players.some((q, j) => j !== i && q.hand.length)) { g.turn = i; return; }
    i = (i + 1) % g.players.length;
  }
  g.turn = i;
}

/**
 * Demande de `from` à `target` : {ok, game, got, replay, lucky?, drawn?, completed?}.
 * Demande interdite : {ok:false, game} avec la partie inchangée.
 */
export function ask(game, from, target, family, member) {
  if (!canAsk(game, from, target, family, member)) return {ok:false, game, got:false, replay:true};
  const g = clone(game), me = g.players[from], them = g.players[target], card = cardId(family, member);
  g.turns++;
  if (!g.hints[from].includes(family)) g.hints[from].push(family);
  const res = {ok:true, got:false, replay:false};
  // ce que tout le monde sait : qui n'a pas quelle carte (g.lacks), qui tient quelle carte (g.known)
  const lack = (i, c) => { if (!g.lacks[i].includes(c)) g.lacks[i].push(c); };
  if (them.hand.includes(card)) {
    them.hand = them.hand.filter((c) => c !== card);
    me.hand.push(card);
    g.known[card] = from;
    g.lacks[from] = g.lacks[from].filter((c) => c !== card);
    lack(target, card);
    res.got = true; res.replay = true;
  } else {
    lack(target, card);
    lack(from, card);
    if (g.deck.length) {
      const drawn = g.deck.shift();
      me.hand.push(drawn);
      res.drawn = drawn;
      g.lacks[from] = []; // carte piochée inconnue des autres
      if (drawn === card) { res.lucky = true; res.replay = true; g.known[card] = from; }
    }
  }
  const done = layFamilies(me);
  if (done !== undefined) {
    res.completed = done;
    for (const k of Object.keys(g.known)) if (cardOf(+k).family === done) delete g.known[k];
  }
  // les indices « il a cette famille » ne valent plus pour une famille posée
  g.hints = g.hints.map((h, i) => h.filter((f) => g.players[i].hand.some((c) => cardOf(c).family === f)));
  settle(g, from, res.replay);
  return {...res, game:g};
}

/** Choix d'un joueur automatique (sans jouer) : {target, family, member, rs}. */
export function botChoice(game, player) {
  const g = clone(game), hand = g.players[player].hand;
  const others = g.players.map((p, i) => i).filter((i) => i !== player && g.players[i].hand.length);
  const count = {};
  for (const c of hand) count[cardOf(c).family] = (count[cardOf(c).family] || 0) + 1;
  const missing = (f) => MEMBERS.map((_, m) => cardId(f, m)).filter((c) => !hand.includes(c));
  const wanted = Object.keys(count).flatMap((f) => missing(+f));
  // carte dont on se souvient du détenteur
  const remembered = wanted.filter((c) => others.includes(g.known[c]));
  if (remembered.length && rand(g) < MEMORY) {
    const c = pick(g, remembered);
    return {target:g.known[c], ...cardOf(c), rs:g.rs};
  }
  // famille la plus fournie en main (le plus souvent), puis carte et adversaire encore possibles
  const fams = Object.keys(count).map(Number), most = Math.max(...Object.values(count));
  const f = rand(g) < MEMORY ? pick(g, fams.filter((x) => count[x] === most)) : pick(g, fams);
  const possible = (c) => others.filter((i) => !g.lacks[i].includes(c));
  const cards = missing(f).filter((c) => possible(c).length);
  const c = cards.length ? pick(g, cards) : pick(g, missing(f));
  const targets = possible(c).length ? possible(c) : others;
  const hinted = targets.filter((i) => g.hints[i].includes(f));
  const target = hinted.length && rand(g) < MEMORY ? pick(g, hinted) : pick(g, targets);
  return {target, ...cardOf(c), rs:g.rs};
}

/** Tour d'un joueur automatique : {game, ask:{target, family, member, got, lucky, drawn, completed}}. */
export function botTurn(game, player) {
  const {target, family, member, rs} = botChoice(game, player);
  const r = ask({...game, rs}, player, target, family, member);
  return {game:r.game, ask:{target, family, member, got:r.got, replay:r.replay, lucky:!!r.lucky, drawn:r.drawn, completed:r.completed}};
}
