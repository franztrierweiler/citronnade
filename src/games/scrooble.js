// Mini-jeu « Scrooble » : règles pures (grille 9 × 9, cases bonus, 7 lettres en main, 5 tours contre les voisins).
// Une partie est un objet immuable : chaque coup rend une nouvelle partie.
import { createRng } from '../sim/rng.js';
import { MOTS } from './mots.js';

export const SIZE = 9;
export const HAND = 7;
export const MAX_TURNS = 5;
/** Prime quand les 7 lettres de la main sont posées d'un coup. */
export const ALL_TILES_BONUS = 20;

const DICT = new Set(MOTS);
const norm = (w) => String(w).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

/** Le mot est-il dans le dictionnaire (accents et casse ignorés) ? */
export function isWord(w) {
  const n = norm(w);
  return n.length >= 2 && DICT.has(n);
}

/** Points des lettres, à la française. */
const POINTS = {A:1, E:1, I:1, L:1, N:1, O:1, R:1, S:1, T:1, U:1, D:2, G:2, M:2, B:3, C:3, P:3, F:4, H:4, V:4,
  J:8, Q:8, K:10, W:10, X:10, Y:10, Z:10};
export const letterPoints = (l) => POINTS[l] ?? 0;

/** Lettres du sac (100 jetons, sans joker) : beaucoup de lettres faciles, une seule de chaque lettre difficile. */
const BAG = {E:14, A:9, I:8, S:7, O:6, U:6, N:6, R:6, T:6, L:5, D:3, M:3, C:3, P:3, G:2, B:2, F:2, H:2, V:2,
  J:1, Q:1, X:1, Z:1, Y:1};

/** Cases bonus : 'L2' lettre compte double, 'M2' mot compte double, '' case simple. Dessin symétrique propre au jeu. */
export const BONUS = (() => {
  const b = Array.from({length:SIZE}, () => Array(SIZE).fill(''));
  for (const [r, c] of [[0, 0], [0, 8], [8, 0], [8, 8], [2, 2], [2, 6], [6, 2], [6, 6]]) b[r][c] = 'M2';
  for (const [r, c] of [[0, 4], [4, 0], [4, 8], [8, 4], [1, 3], [1, 5], [3, 1], [5, 1], [3, 7], [5, 7], [7, 3], [7, 5]]) b[r][c] = 'L2';
  return b;
})();

/** Mots de départ, posés au centre de la grille. */
const START = ['PLAGE', 'SABLE', 'VAGUE', 'DIGUE', 'SUCRE', 'GLACE', 'CRABE', 'PELLE', 'BALLE', 'MAREE', 'PHARE', 'VOILE'];

const shuffle = (arr, rng) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** Nouvelle partie ; même graine, même partie (mot de départ, sac, lettres des deux joueurs). */
export function newScrooble(seed) {
  const rng = createRng(seed);
  const start = START[Math.floor(rng() * START.length)];
  const board = Array.from({length:SIZE}, () => Array(SIZE).fill(''));
  const c0 = Math.floor((SIZE - start.length) / 2);
  [...start].forEach((l, i) => { board[4][c0 + i] = l; });
  const bag = shuffle(Object.entries(BAG).flatMap(([l, n]) => Array(n).fill(l)), rng);
  return {seed, board, bag:bag.slice(2 * HAND), hands:{camille:bag.slice(0, HAND), voisins:bag.slice(HAND, 2 * HAND)},
    scores:{camille:0, voisins:0}, turn:0, phase:'camille', over:false, last:null, start};
}

const at = (board, r, c) => (r >= 0 && r < SIZE && c >= 0 && c < SIZE ? board[r][c] : '');

/** Mot passant par (r, c) dans la direction (dr, dc) : {word, cells}. */
function wordAt(board, r, c, dr, dc) {
  while (at(board, r - dr, c - dc)) { r -= dr; c -= dc; }
  const cells = [];
  let word = '';
  while (at(board, r, c)) { word += board[r][c]; cells.push([r, c]); r += dr; c += dc; }
  return {word, cells};
}

/** Points d'un mot : bonus des seules cases couvertes à ce coup. */
function scoreWord(board, cells, fresh) {
  let sum = 0, mult = 1;
  for (const [r, c] of cells) {
    const p = letterPoints(board[r][c]);
    const b = fresh.has(r * SIZE + c) ? BONUS[r][c] : '';
    sum += b === 'L2' ? 2 * p : p;
    if (b === 'M2') mult *= 2;
  }
  return sum * mult;
}

/** Retire de la main les lettres posées ; null si une lettre manque. */
function takeLetters(hand, letters) {
  const rest = [...hand];
  for (const l of letters) {
    const i = rest.indexOf(l);
    if (i < 0) return null;
    rest.splice(i, 1);
  }
  return rest;
}

const refuse = (game, reason) => ({ok:false, game, score:0, reason});

/** Pose de lettres par un joueur ('camille' ou 'voisins'), sans changer de tour ; {ok, game, score, word?, words?, reason?}. */
function applyMove(game, placements, who) {
  if (game.over) return refuse(game, 'La partie est finie.');
  if (game.phase !== who) return refuse(game, 'Ce n\'est pas ton tour.');
  if (!placements?.length) return refuse(game, 'Pose au moins une lettre.');
  const seen = new Set();
  for (const {r, c, letter} of placements) {
    if (!(r >= 0 && r < SIZE && c >= 0 && c < SIZE)) return refuse(game, 'Pose les lettres dans la grille.');
    if (game.board[r][c] || seen.has(r * SIZE + c)) return refuse(game, 'Cette case est déjà prise.');
    if (!/^[A-Z]$/.test(letter)) return refuse(game, 'Lettre inconnue.');
    seen.add(r * SIZE + c);
  }
  const rest = takeLetters(game.hands[who], placements.map((p) => p.letter));
  if (!rest) return refuse(game, 'Tu n\'as pas cette lettre.');
  const rows = new Set(placements.map((p) => p.r)), cols = new Set(placements.map((p) => p.c));
  if (rows.size > 1 && cols.size > 1) return refuse(game, 'Les lettres doivent être sur une même ligne.');

  const board = game.board.map((line) => [...line]);
  for (const {r, c, letter} of placements) board[r][c] = letter;
  // direction du mot : celle des lettres posées ; une seule lettre : le plus long des deux mots formés
  let horiz = rows.size === 1 && cols.size > 1;
  if (placements.length === 1) {
    const {r, c} = placements[0];
    horiz = wordAt(board, r, c, 0, 1).word.length >= wordAt(board, r, c, 1, 0).word.length;
  }
  const [dr, dc] = horiz ? [0, 1] : [1, 0];
  const main = wordAt(board, placements[0].r, placements[0].c, dr, dc);
  if (main.cells.filter(([r, c]) => seen.has(r * SIZE + c)).length !== placements.length) {
    return refuse(game, 'Les lettres doivent se suivre, sans trou.');
  }
  const words = [];
  if (main.word.length >= 2) words.push(main);
  for (const {r, c} of placements) {
    const cross = wordAt(board, r, c, dc, dr);
    if (cross.word.length >= 2) words.push(cross);
  }
  const touches = words.some((w) => w.cells.some(([r, c]) => !seen.has(r * SIZE + c)));
  if (!touches) return refuse(game, 'Le mot doit toucher une lettre déjà posée.');
  const wrong = words.find((w) => !DICT.has(w.word));
  if (wrong) return refuse(game, `« ${wrong.word} » n'est pas dans le dictionnaire.`);

  let score = words.reduce((s, w) => s + scoreWord(board, w.cells, seen), 0);
  if (placements.length === HAND) score += ALL_TILES_BONUS;
  const need = HAND - rest.length;
  const hand = [...rest, ...game.bag.slice(0, need)];
  const next = {...game, board, bag:game.bag.slice(need), hands:{...game.hands, [who]:hand},
    scores:{...game.scores, [who]:game.scores[who] + score},
    last:{who, word:main.word.length >= 2 ? main.word : words[0].word, score, cells:placements.map(({r, c}) => [r, c])}};
  return {ok:true, game:next, score, word:next.last.word, words:words.map((w) => w.word)};
}

/** Fin du coup d'un joueur : Camille → voisins ; voisins → tour suivant, ou fin après le 5e tour. */
function endMove(game, who) {
  if (who === 'camille') return {...game, phase:'voisins'};
  const turn = game.turn + 1;
  const over = turn >= MAX_TURNS;
  return {...game, turn, over, phase:over ? 'fin' : 'camille'};
}

/** Coup de Camille : placements [{r, c, letter}] alignés, reliés aux lettres posées, mots du dictionnaire. */
export function placeWord(game, placements) {
  const res = applyMove(game, placements, 'camille');
  return res.ok ? {...res, game:endMove(res.game, 'camille')} : res;
}

/** Camille passe son tour en changeant ses lettres (si le sac en contient assez). */
export function passTurn(game) {
  if (game.over || game.phase !== 'camille') return game;
  return endMove(exchange(game, 'camille'), 'camille');
}

function exchange(game, who) {
  const hand = game.hands[who];
  if (game.bag.length < hand.length) return {...game, last:{who, word:null, score:0, cells:[]}};
  const bag = [...game.bag, ...hand];
  return {...game, bag:bag.slice(hand.length), hands:{...game.hands, [who]:bag.slice(0, hand.length)},
    last:{who, word:null, score:0, cells:[]}};
}

/** Mots de 3 à 5 lettres, que les voisins savent jouer. */
const SIMPLE = MOTS.filter((w) => w.length >= 3 && w.length <= 5);

/**
 * Cherche des coups pour un joueur : mots de 3 à 5 lettres croisant une lettre posée, au moins 2 lettres de la main.
 * Rend un coup tiré parmi les premiers trouvés (jeu simple, pas le meilleur), ou null.
 */
export function findMove(game, who, rng = createRng(game.seed * 31 + game.turn * 7919 + (who === 'voisins' ? 17 : 3))) {
  const hand = game.hands[who];
  const anchors = [];
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (game.board[r][c]) anchors.push([r, c]);
  const found = [];
  const probe = {...game, phase:who, over:false};
  for (const w of shuffle(SIMPLE, rng)) {
    for (const [ar, ac] of anchors) {
      for (let i = 0; i < w.length; i++) {
        if (w[i] !== game.board[ar][ac]) continue;
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          const r0 = ar - i * dr, c0 = ac - i * dc;
          const move = fit(game.board, hand, w, r0, c0, dr, dc);
          if (!move) continue;
          const res = applyMove(probe, move, who);
          if (res.ok && res.word === w) found.push(move);
        }
      }
    }
    if (found.length >= 8) break;
  }
  return found.length ? found[Math.floor(rng() * found.length)] : null;
}

/** Placements du mot w en (r0, c0) selon (dr, dc), ou null s'il ne tient pas avec la main. */
function fit(board, hand, w, r0, c0, dr, dc) {
  const r1 = r0 + (w.length - 1) * dr, c1 = c0 + (w.length - 1) * dc;
  if (r0 < 0 || c0 < 0 || r1 >= SIZE || c1 >= SIZE) return null;
  if (at(board, r0 - dr, c0 - dc) || at(board, r1 + dr, c1 + dc)) return null;
  const left = [...hand], move = [];
  for (let k = 0; k < w.length; k++) {
    const r = r0 + k * dr, c = c0 + k * dc;
    if (board[r][c]) { if (board[r][c] !== w[k]) return null; continue; }
    const j = left.indexOf(w[k]);
    if (j < 0) return null;
    left.splice(j, 1);
    move.push({r, c, letter:w[k]});
  }
  return move.length >= 2 ? move : null;
}

/** Coup de la famille voisine : un mot simple, ou un échange de lettres si aucun mot ne tient. */
export function neighbourTurn(game) {
  if (game.over || game.phase !== 'voisins') return {game, word:null, score:0};
  const move = findMove(game, 'voisins');
  const res = move ? applyMove(game, move, 'voisins') : null;
  if (res?.ok) return {game:endMove(res.game, 'voisins'), word:res.word, score:res.score, cells:res.game.last.cells};
  return {game:endMove(exchange(game, 'voisins'), 'voisins'), word:null, score:0, cells:[]};
}
