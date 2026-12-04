import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, play, nextRound, childMove, LINES } from '../src/games/morpion.js';

function playCells(m, cells) {
  let r = { match: m };
  for (const c of cells) r = play(r.match, c);
  return r;
}
const freeCells = (m) => m.board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);

test('victoire en ligne', () => {
  const r = playCells(newMatch(1), [0, 3, 1, 4, 2]);
  assert.equal(r.winner, 'x');
  assert.equal(r.match.wins.x, 1);
  assert.equal(r.match.roundOver, true);
  assert.equal(LINES.length, 8);
});

test('nul', () => {
  const r = playCells(newMatch(1), [0, 1, 2, 4, 3, 5, 7, 6, 8]);
  assert.equal(r.winner, 'nul');
  assert.equal(r.match.draws, 1);
});

test('case occupée : coup ignoré', () => {
  const a = play(newMatch(1), 0);
  assert.equal(play(a.match, 0).match, a.match);
});

test('fin du match à 3 manches', () => {
  let m = newMatch(2);
  const wonRound = (mm) => { // x gagne la manche : x joue 3 cases d'une ligne libre de o
    const cells = [];
    let cur = mm;
    let r;
    const line = [0, 1, 2];
    while (!cur.roundOver) {
      const cell = cur.turn === 'x' ? line.find((i) => !cur.board[i]) : [3, 5, 7].find((i) => !cur.board[i]);
      r = play(cur, cell); cur = r.match; cells.push(cell);
    }
    return r;
  };
  let r = wonRound(m);
  assert.equal(r.matchOver, false);
  m = nextRound(r.match);
  r = wonRound(m);
  assert.equal(r.matchOver, false);
  m = nextRound(r.match);
  r = wonRound(m);
  assert.equal(r.matchOver, true);
  assert.equal(r.match.winner, 'x');
  assert.equal(r.match.wins.x, 3);
});

test('au plus 5 manches', () => {
  for (let seed = 0; seed < 100; seed++) {
    let m = newMatch(seed);
    let guard = 0;
    while (!m.matchOver && guard++ < 100) {
      const cell = m.turn === 'o' ? childMove(m) : freeCells(m)[(seed + guard) % freeCells(m).length];
      m = play(m, cell).match;
      if (m.roundOver && !m.matchOver) m = nextRound(m);
    }
    assert.ok(m.matchOver);
    assert.ok(m.round <= 5);
    assert.ok(m.wins.x + m.wins.o + m.draws <= 5);
  }
});

test('5 manches sans vainqueur : match nul', () => {
  const m = { ...newMatch(1), round: 5, wins: { x: 1, o: 1 }, draws: 2 };
  const r = playCells(m, [0, 1, 2, 4, 3, 5, 7, 6, 8]);
  assert.equal(r.matchOver, true);
  assert.equal(r.match.winner, 'nul');
});

test("5 manches : le plus de manches gagnées l'emporte", () => {
  const m = { ...newMatch(1), round: 5, wins: { x: 1, o: 1 }, draws: 2 };
  const r = playCells(m, [0, 3, 1, 4, 2]);
  assert.equal(r.matchOver, true);
  assert.equal(r.match.winner, 'x');
});

function blockRate(level) {
  let blocked = 0;
  for (let s = 0; s < 200; s++) {
    const line = LINES[s % 8];
    const board = Array(9).fill(null);
    board[line[0]] = 'x'; board[line[1]] = 'x';
    board[[0, 1, 2, 3, 4, 5, 6, 7, 8].find((i) => !line.includes(i))] = 'o';
    if (childMove({ ...newMatch(s), level, turn: 'o', board, moves: 3 }) === line[2]) blocked++;
  }
  return blocked / 200;
}

test("l'enfant bloque mieux après une défaite", () => {
  const first = blockRate(newMatch(3).level);
  const lost = playCells(newMatch(3), [0, 3, 1, 4, 2]);
  assert.equal(lost.match.level, 1);
  const second = blockRate(lost.match.level);
  assert.ok(second > first, `${second} > ${first}`);
});

test("au niveau 1, l'enfant gagne quand il peut", () => {
  const board = ['o', 'o', null, 'x', 'x', null, null, null, null];
  assert.equal(childMove({ ...newMatch(1), level: 1, turn: 'o', board, moves: 4 }), 2);
});

test('un match nul reste fréquent', () => {
  let draws = 0, rounds = 0;
  for (let seed = 0; seed < 300; seed++) {
    let m = newMatch(seed);
    let guard = 0;
    while (!m.matchOver && guard++ < 200) {
      let cell;
      if (m.turn === 'o') cell = childMove(m);
      else { // joueur simple : gagne s'il peut, sinon au hasard
        const free = freeCells(m);
        const win = free.find((i) => LINES.some((l) => l.includes(i) && l.every((j) => j === i || m.board[j] === 'x')));
        cell = win ?? free[(seed * 7 + guard * 13) % free.length];
      }
      const r = play(m, cell);
      m = r.match;
      if (r.winner) { rounds++; if (r.winner === 'nul') draws++; }
      if (m.roundOver && !m.matchOver) m = nextRound(m);
    }
  }
  assert.ok(draws / rounds >= 0.15, `${draws}/${rounds}`);
});
