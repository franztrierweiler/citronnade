import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newScrooble, placeWord, neighbourTurn, passTurn, findMove, isWord, BONUS, SIZE, MAX_TURNS, letterPoints } from '../src/games/scrooble.js';
import { MOTS } from '../src/games/mots.js';

/** Partie sur une grille vide, avec quelques lettres posées et une main choisie. */
function custom(cells, hand) {
  const g = newScrooble(1);
  const board = Array.from({length:SIZE}, () => Array(SIZE).fill(''));
  for (const [r, c, l] of cells) board[r][c] = l;
  return {...g, board, hands:{...g.hands, camille:hand}};
}
/** Mot horizontal posé en (r, c). */
const row = (r, c, w) => [...w].map((l, i) => [r, c + i, l]);

test('mot valide', () => {
  assert.ok(isWord('CHAT'));
  assert.ok(isWord('citron'));
  assert.ok(isWord('été'), 'accents retirés');
  const g = custom(row(4, 2, 'LUNE'), ['S', 'O', 'A', 'E', 'R', 'T', 'I']);
  const res = placeWord(g, [{r:2, c:2, letter:'S'}, {r:3, c:2, letter:'O'}]);
  assert.equal(res.ok, true, res.reason);
  assert.equal(res.word, 'SOL');
  assert.equal(res.game.board[2][2], 'S');
  assert.equal(res.game.hands.camille.length, 7, 'main complétée depuis le sac');
  assert.equal(res.game.scores.camille, res.score);
  assert.equal(res.game.phase, 'voisins');
});

test('mot inconnu refusé', () => {
  assert.equal(isWord('XQZT'), false);
  assert.equal(isWord(''), false);
  const g = custom(row(4, 2, 'LUNE'), ['Z', 'X', 'A', 'E', 'R', 'T', 'I']);
  const res = placeWord(g, [{r:2, c:2, letter:'Z'}, {r:3, c:2, letter:'X'}]);
  assert.equal(res.ok, false);
  assert.match(res.reason, /ZXL/);
  assert.equal(res.game, g, 'partie inchangée');
});

test('lettres alignées et reliées', () => {
  const g = custom(row(4, 2, 'LUNE'), ['S', 'O', 'A', 'E', 'R', 'T', 'I']);
  // en diagonale
  assert.equal(placeWord(g, [{r:2, c:2, letter:'S'}, {r:3, c:3, letter:'O'}]).ok, false);
  // alignées mais avec un trou
  assert.equal(placeWord(g, [{r:1, c:2, letter:'S'}, {r:3, c:2, letter:'O'}]).ok, false);
  // alignées mais loin des lettres posées
  const far = placeWord(g, [{r:0, c:0, letter:'A'}, {r:0, c:1, letter:'S'}]);
  assert.equal(far.ok, false);
  assert.match(far.reason, /toucher/);
  // lettre absente de la main, case occupée, hors grille, rien de posé
  assert.equal(placeWord(g, [{r:3, c:2, letter:'Z'}]).ok, false);
  assert.equal(placeWord(g, [{r:4, c:2, letter:'S'}]).ok, false);
  assert.equal(placeWord(g, [{r:9, c:2, letter:'S'}]).ok, false);
  assert.equal(placeWord(g, []).ok, false);
});

test('score avec bonus', () => {
  assert.equal(BONUS[2][2], 'M2');
  assert.equal(BONUS[1][3], 'L2');
  assert.equal(letterPoints('A'), 1);
  assert.equal(letterPoints('D'), 2);
  // SOL : S sur mot ×2 → (1 + 1 + 1) × 2
  const g1 = custom(row(4, 2, 'LUNE'), ['S', 'O', 'A', 'E', 'R', 'T', 'I']);
  assert.equal(placeWord(g1, [{r:2, c:2, letter:'S'}, {r:3, c:2, letter:'O'}]).score, 6);
  // DOS : D sur lettre ×2 → 2 × 2 + 1 + 1
  const g2 = custom(row(1, 4, 'OS'), ['D', 'O', 'A', 'E', 'R', 'T', 'I']);
  const res = placeWord(g2, [{r:1, c:3, letter:'D'}]);
  assert.equal(res.word, 'DOS');
  assert.equal(res.score, 6);
  // case ordinaire : pas de bonus ; la case mot ×2 (2,2) déjà couverte ne compte plus
  const g3 = custom(row(2, 2, 'OS'), ['D', 'O', 'A', 'E', 'R', 'T', 'I']);
  assert.equal(placeWord(g3, [{r:2, c:1, letter:'D'}]).score, 4, 'pas de bonus en (2,1)');
});

test('la famille joue un mot du dictionnaire', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let g = newScrooble(seed);
    g = passTurn(g);
    assert.equal(g.phase, 'voisins');
    const t = neighbourTurn(g);
    assert.ok(t.word, `graine ${seed} : les voisins ont trouvé un mot`);
    assert.ok(isWord(t.word), `${t.word} est dans le dictionnaire`);
    assert.ok(t.word.length >= 3 && t.word.length <= 5, `${t.word} : 3 à 5 lettres`);
    assert.ok(t.score > 0);
    assert.equal(t.game.scores.voisins, t.score);
    assert.equal(t.game.hands.voisins.length, 7);
    assert.equal(t.game.phase, 'camille');
    assert.equal(t.game.turn, 1);
  }
});

test('cinq tours puis fin', () => {
  assert.equal(MAX_TURNS, 5);
  let g = newScrooble(7);
  for (let i = 0; i < 5; i++) {
    assert.equal(g.over, false);
    const move = findMove(g, 'camille');
    g = move ? placeWord(g, move).game : passTurn(g);
    assert.equal(g.phase, 'voisins');
    g = neighbourTurn(g).game;
    assert.equal(g.turn, i + 1);
  }
  assert.equal(g.over, true);
  assert.equal(g.phase, 'fin');
  assert.equal(placeWord(g, findMove({...g, phase:'camille'}, 'camille') ?? []).ok, false);
  assert.equal(passTurn(g), g);
});

test('mot de départ posé au centre', () => {
  const g = newScrooble(3);
  assert.notEqual(g.board[4][4], '');
  const w = g.board[4].join('');
  assert.ok(isWord(w), w);
  assert.equal(g.hands.camille.length, 7);
  assert.equal(g.hands.voisins.length, 7);
  assert.deepEqual(newScrooble(3), g, 'même graine, même partie');
});

test('dictionnaire', () => {
  assert.ok(MOTS.length > 1500, `${MOTS.length} mots`);
  assert.ok(MOTS.length <= 3000, `${MOTS.length} mots`);
  for (const w of MOTS) assert.match(w, /^[A-Z]{2,}$/, w);
  assert.equal(new Set(MOTS).size, MOTS.length, 'sans doublon');
  for (const w of ['CHATS', 'CHEVAUX', 'BATEAUX', 'GENOUX', 'YEUX', 'MANGE', 'JOUES', 'BLEUS']) assert.ok(isWord(w), w);
  for (const w of ['CHEVALS', 'BATEAUS', 'BLEUX', 'SOURISS']) assert.equal(isWord(w), false, w);
});
