import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { quitFlow, quitResult, QUIT_ASK } from '../src/games/quit.js';
import { miniOutcome, vignetteInvite, VIGNETTE_GAMES, INVITES, BIG_GAMES } from '../src/sim/grey.js';
import { newScrooble, passTurn, neighbourTurn } from '../src/games/scrooble.js';
import { newFamilles } from '../src/games/familles.js';
import { newMatch, play } from '../src/games/morpion.js';

test('croix : la question s’ouvre, « Non » reprend la partie sans l’arrêter', () => {
  let quits = 0;
  const f = quitFlow(() => quits++);
  assert.equal(f.asking, false);
  assert.equal(f.cross(), true);
  assert.equal(f.asking, true);
  assert.equal(f.answer(false), false);
  assert.equal(f.asking, false);
  assert.equal(f.done, false);
  assert.equal(quits, 0);
});

test('croix : « Oui » arrête une seule fois, la croix ne rouvre plus de question', () => {
  let quits = 0;
  const f = quitFlow(() => quits++);
  f.cross();
  assert.equal(f.answer(true), true);
  assert.equal(f.done, true);
  assert.equal(f.answer(true), false);
  assert.equal(f.cross(), false);
  assert.equal(quits, 1);
});

test('croix : une réponse sans question ouverte ne fait rien', () => {
  let quits = 0;
  const f = quitFlow(() => quits++);
  assert.equal(f.answer(true), false);
  assert.equal(quits, 0);
  assert.equal(QUIT_ASK, 'Arrêter la partie ?');
});

test('résultat d’un abandon : pas de fin, pas de vainqueur, tours joués comptés', () => {
  assert.deepEqual(quitResult(3), { finished: false, quit: true, turns: 3, winner: null, camilleWon: false });
  assert.equal(quitResult(2, false).quit, false); // fermé de l'extérieur (client, éclaircie, 21 h)
});

test('Scrooble abandonné : ni bravos ni partie gagnée ; clients fidèles seulement si un tour a été joué', () => {
  const g0 = newScrooble(7);
  assert.deepEqual(miniOutcome('scrooble', quitResult(g0.turn)), { cheer: false, loyal: false, visit: false, result: null });
  const g1 = neighbourTurn(passTurn(g0)).game; // un tour joué : Camille change ses lettres, les voisins jouent
  assert.ok(g1.turn > 0);
  const out = miniOutcome('scrooble', quitResult(g1.turn));
  assert.equal(out.cheer, false);
  assert.equal(out.loyal, true);
  assert.equal(miniOutcome('scrooble', { finished: true, turns: 5 }).cheer, true);
});

test('7 familles abandonnées : ni bravos ni famille de l’enfant ; fidèles si une demande a été jouée', () => {
  const g = newFamilles(3);
  assert.equal(g.turns, 0);
  assert.deepEqual(miniOutcome('familles', quitResult(g.turns)), { cheer: false, loyal: false, visit: false, result: null });
  const out = miniOutcome('familles', quitResult(4));
  assert.deepEqual(out, { cheer: false, loyal: true, visit: false, result: null });
});

test('morpion abandonné : l’enfant dit au revoir (stop), pas de bravos même si Camille menait', () => {
  const m = play(newMatch(1), 4).match; // Camille a joué une case
  assert.equal(m.matchOver, false);
  const out = miniOutcome('morpion', quitResult(1));
  assert.deepEqual(out, { cheer: false, loyal: false, visit: true, result: 'stop' });
  assert.deepEqual(miniOutcome('morpion', quitResult(0)), { cheer: false, loyal: false, visit: false, result: 'stop' });
  assert.deepEqual(miniOutcome('morpion', { finished: true, turns: 9, winner: 'x', camilleWon: true }),
    { cheer: true, loyal: false, visit: true, result: 'x' });
  assert.equal(miniOutcome('morpion', { finished: true, turns: 9, winner: 'o', camilleWon: false }).cheer, false);
});

test('chaque mini-jeu affiche la croix et n’a plus de bouton « Arrêter »', () => {
  for (const f of ['scrooble-ui', 'familles-ui', 'morpion-ui']) {
    const src = readFileSync(new URL(`../src/games/${f}.js`, import.meta.url), 'utf8');
    assert.match(src, /addQuitCross\(/, f);
    assert.doesNotMatch(src, />Arrêter</, f);
  }
  assert.deepEqual(BIG_GAMES, ['scrooble', 'familles']);
});

test('vignette des voisins : invitation prévue du jour d’abord, sinon le jeu du dessin', () => {
  const planned = { game: 'familles', at: 300, from: 'La cabine voisine', lines: ['a'] };
  assert.equal(vignetteInvite(260, { day: 5, invite: planned, invites: [] }), planned);
  assert.equal(vignetteInvite(260, { day: 5, invite: { ...planned, sent: true }, invites: [] }).game, 'scrooble');
  assert.equal(vignetteInvite(262, { day: 5, invite: null }).game, 'familles');
  assert.equal(vignetteInvite(261, { day: 5, invite: null }).game, 'morpion');
  assert.deepEqual(vignetteInvite(260, { day: 5 }).lines, INVITES.scrooble.lines);
});

test('vignette des voisins : rien hors des fenêtres d’en face, ni après une partie acceptée ce jour-là', () => {
  assert.equal(vignetteInvite(259, { day: 5 }), null);
  assert.equal(vignetteInvite('familles', { day: 5 }), null); // Camille déjà dans la cabine
  assert.equal(vignetteInvite(260, { day: 5, invites: [{ day: 5, game: 'morpion', accepted: true }] }), null);
  assert.equal(vignetteInvite(260, { day: 5, invites: [{ day: 5, game: 'scrooble', accepted: false }] }).game, 'scrooble');
  assert.equal(vignetteInvite(260, { day: 6, invites: [{ day: 5, game: 'scrooble', accepted: true }] }).game, 'scrooble');
  assert.deepEqual(Object.keys(VIGNETTE_GAMES).sort(), ['260', '261', '262']);
});
