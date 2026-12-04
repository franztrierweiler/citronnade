// Morpion : règles pures. Camille joue les croix (x), l'enfant les ronds (o).
import { createRng } from '../sim/rng.js';

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const WINS_NEEDED = 3;
export const MAX_ROUNDS = 5;

export function newMatch(seed) {
  return {
    seed, round: 1, board: Array(9).fill(null), turn: 'x', moves: 0,
    wins: { x: 0, o: 0 }, draws: 0, level: 0,
    roundOver: false, matchOver: false, winner: null,
  };
}

const free = (board) => board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);

export function lineWinner(board) {
  for (const [a, b, c] of LINES) if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  return null;
}

// Case qui complète une ligne de deux pièces de `who`, sinon -1.
function completing(board, who) {
  for (const l of LINES) {
    const mine = l.filter((i) => board[i] === who).length;
    const empty = l.find((i) => !board[i]);
    if (mine === 2 && empty !== undefined) return empty;
  }
  return -1;
}

// Joue `cell` pour le joueur dont c'est le tour. Coup invalide : match inchangé.
export function play(match, cell) {
  if (match.roundOver || match.matchOver || !(cell >= 0 && cell <= 8) || match.board[cell] !== null) {
    return { match, matchOver: match.matchOver };
  }
  const board = match.board.slice();
  board[cell] = match.turn;
  const m = { ...match, board, moves: match.moves + 1, turn: match.turn === 'x' ? 'o' : 'x' };
  const w = lineWinner(board);
  if (!w && free(board).length) return { match: m, matchOver: false };
  m.roundOver = true;
  if (w) {
    m.wins = { ...m.wins, [w]: m.wins[w] + 1 };
    if (w === 'x') m.level = match.level + 1; // l'enfant joue mieux après une manche perdue
  } else m.draws = m.draws + 1;
  if (m.wins.x >= WINS_NEEDED || m.wins.o >= WINS_NEEDED || m.round >= MAX_ROUNDS) {
    m.matchOver = true;
    m.winner = m.wins.x > m.wins.o ? 'x' : m.wins.o > m.wins.x ? 'o' : 'nul';
  }
  return { match: m, winner: w ?? 'nul', matchOver: m.matchOver };
}

// Manche suivante : plateau vide ; celui qui n'a pas commencé la manche précédente commence.
export function nextRound(match) {
  return { ...match, round: match.round + 1, board: Array(9).fill(null), moves: 0, roundOver: false, turn: match.round % 2 === 0 ? 'x' : 'o' };
}

// Coup de l'enfant. Niveau 0 : au hasard, en bloquant une victoire immédiate une fois sur deux.
// Niveau 1 et plus (après une manche perdue) : bloque toujours, et gagne s'il le peut.
export function childMove(match) {
  const { board, level } = match;
  const rng = createRng(match.seed * 1009 + match.round * 101 + match.moves * 7 + 3);
  if (level >= 1) {
    const win = completing(board, 'o');
    if (win >= 0) return win;
  }
  const block = completing(board, 'x');
  if (block >= 0 && (level >= 1 || rng() < 0.5)) return block;
  const options = free(board);
  return options[Math.floor(rng() * options.length)];
}
