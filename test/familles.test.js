import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAMILIES, MEMBERS, CARDS, newFamilles, ask, botTurn, askPhrase, cardOf, canAsk } from '../src/games/familles.js';

const BUBBLE_MAX = 42;
const allCards = (g) => [...g.deck, ...g.players.flatMap((p) => [...p.hand, ...p.families.flatMap((f) => MEMBERS.map((_, m) => f * 6 + m))])];

// Partie fabriquée à la main : mains et pioche connues.
function rigged(hands, deck) {
  const g = newFamilles(1);
  g.players.forEach((p, i) => { p.hand = hands[i]; p.families = []; });
  g.deck = deck; g.turn = 0; g.turns = 0; g.over = false;
  return g;
}

test('7 familles de 6 membres, aux couleurs de Villers', () => {
  assert.deepEqual(FAMILIES.map((f) => f.name), ['Citron', 'Pêcheur', 'Primeur', 'Paléontologue', 'Maître-nageur', 'Glacier', 'Plagiste']);
  assert.deepEqual(MEMBERS.map((m) => m.name), ['grand-père', 'grand-mère', 'père', 'mère', 'fils', 'fille']);
  assert.equal(CARDS, 42);
  assert.deepEqual(cardOf(1 * 6 + 5), { family: 1, member: 5 });
});

test('42 cartes distribuées', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const g = newFamilles(seed);
    assert.equal(g.players.length, 4);
    g.players.forEach((p) => assert.equal(p.hand.length, 7));
    assert.equal(g.deck.length, 14);
    assert.deepEqual(allCards(g).sort((a, b) => a - b), [...Array(42).keys()]);
    assert.equal(g.players[0].name, 'Camille');
  }
  assert.notDeepEqual(newFamilles(1).players[0].hand, newFamilles(2).players[0].hand);
  assert.deepEqual(newFamilles(7), newFamilles(7));
});

test('demande réussie : on rejoue', () => {
  const g = rigged([[6, 7], [11, 20], [21], [22]], [30, 31]);
  const r = ask(g, 0, 1, 1, 5); // Camille demande la fille Pêcheur au joueur 1
  assert.equal(r.got, true);
  assert.equal(r.replay, true);
  assert.deepEqual(r.game.players[0].hand.sort((a, b) => a - b), [6, 7, 11]);
  assert.deepEqual(r.game.players[1].hand, [20]);
  assert.equal(r.game.turn, 0);
  assert.equal(r.game.turns, 1);
  assert.deepEqual(g.players[0].hand, [6, 7], 'la partie de départ reste intacte');
});

test('pioche', () => {
  const g = rigged([[6, 7], [20], [21], [22]], [30, 31]);
  const r = ask(g, 0, 1, 1, 5);
  assert.equal(r.got, false);
  assert.equal(r.replay, false);
  assert.equal(r.drawn, 30);
  assert.deepEqual(r.game.players[0].hand.sort((a, b) => a - b), [6, 7, 30]);
  assert.deepEqual(r.game.deck, [31]);
  assert.equal(r.game.turn, 1);
  // bonne pioche : la carte piochée est celle demandée, on rejoue
  const lucky = ask(rigged([[6, 7], [20], [21], [22]], [11, 31]), 0, 2, 1, 5);
  assert.equal(lucky.got, false);
  assert.equal(lucky.lucky, true);
  assert.equal(lucky.replay, true);
  assert.equal(lucky.game.turn, 0);
  // pioche vide : la main passe sans piocher
  const empty = ask(rigged([[6, 7], [20], [21], [22]], []), 0, 1, 1, 5);
  assert.equal(empty.drawn, undefined);
  assert.equal(empty.game.turn, 1);
});

test('demande interdite : famille absente de la main, carte déjà tenue, soi-même', () => {
  const g = rigged([[6, 7], [11, 20], [21], [22]], [30]);
  assert.equal(canAsk(g, 0, 1, 0, 0), false); // pas de Citron en main
  assert.equal(canAsk(g, 0, 1, 1, 0), false); // grand-père Pêcheur déjà tenu
  assert.equal(canAsk(g, 0, 0, 1, 5), false);
  assert.equal(canAsk(g, 0, 1, 1, 5), true);
  const r = ask(g, 0, 1, 0, 0);
  assert.equal(r.ok, false);
  assert.equal(r.game, g);
});

test('famille complète posée', () => {
  const g = rigged([[6, 7, 8, 9, 10, 0], [11, 20], [21], [22]], [30]);
  const r = ask(g, 0, 1, 1, 5);
  assert.deepEqual(r.game.players[0].families, [1]);
  assert.deepEqual(r.game.players[0].hand, [0]);
  assert.equal(r.completed, 1);
  // la bonne pioche peut aussi compléter une famille
  const p = ask(rigged([[6, 7, 8, 9, 10], [20], [21], [22]], [11]), 0, 1, 1, 5);
  assert.deepEqual(p.game.players[0].families, [1]);
});

test('main vide : le joueur pioche, puis la main passe à qui a des cartes', () => {
  // Camille pose sa dernière famille et n'a plus de cartes, pioche vide : la main passe
  const g = rigged([[6, 7, 8, 9, 10], [11, 20], [], [22]], []);
  const r = ask(g, 0, 1, 1, 5);
  assert.deepEqual(r.game.players[0].hand, []);
  assert.equal(r.game.turn, 1);
  assert.equal(ask(rigged([[6], [20], [], [22]], []), 0, 1, 1, 5).game.turn, 1);
  // le joueur 2 n'a plus de cartes et la pioche est vide : il est sauté
  assert.equal(ask(rigged([[6], [], [], [22]], []), 0, 3, 1, 5).game.turn, 3);
  // main vide et pioche pleine : il pioche une carte en début de tour
  const d = ask(rigged([[6], [20], [], [22]], [40, 41, 39]), 0, 1, 1, 5); // Camille pioche 40, la main va au joueur 1
  assert.equal(d.game.turn, 1);
  const e = ask(d.game, 1, 3, 3, 0); // le joueur 1 pioche 41, la main va au joueur 2 qui pioche
  assert.equal(e.game.turn, 2);
  assert.equal(e.game.players[2].hand.length, 1);
});

test('fin de partie quand les 7 familles sont posées', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let g = newFamilles(seed), n = 0;
    while (!g.over && n < 200) { g = botTurn(g, g.turn).game; n++; }
    assert.ok(g.over, `graine ${seed} : partie finie en ${n} tours`);
    assert.ok(n < 200);
    assert.equal(g.players.reduce((s, p) => s + p.families.length, 0), 7);
    assert.equal(g.deck.length, 0);
    g.players.forEach((p) => assert.equal(p.hand.length, 0));
    assert.ok(g.winners.length >= 1);
  }
});

test('le joueur automatique demande une carte d\'une famille qu\'il a en main', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let g = newFamilles(seed);
    for (let n = 0; n < 30 && !g.over; n++) {
      const who = g.turn, before = g;
      const { game, ask: a } = botTurn(g, who);
      assert.notEqual(a.target, who);
      assert.ok(before.players[who].hand.some((c) => cardOf(c).family === a.family));
      assert.ok(!before.players[who].hand.includes(a.family * 6 + a.member));
      g = game;
    }
  }
});

test('phrase de la demande : 2 bulles de 42 caractères au plus', () => {
  assert.equal(askPhrase(1, 5), 'Dans la famille Pêcheur, je voudrais la fille !');
  assert.equal(askPhrase(0, 0), 'Dans la famille Citron, je voudrais le grand-père !');
  for (let f = 0; f < 7; f++) for (let m = 0; m < 6; m++) {
    const words = askPhrase(f, m).split(' '), lines = [''];
    for (const w of words) {
      const l = lines.length - 1;
      if (lines[l] && (lines[l] + ' ' + w).length > BUBBLE_MAX) lines.push(w); else lines[l] = lines[l] ? lines[l] + ' ' + w : w;
    }
    assert.ok(lines.length <= 2, askPhrase(f, m));
  }
});

test('cartes dessinées en SVG : famille, membre, dos', async () => {
  const { cardSvg, backSvg } = await import('../src/games/familles-ui.js');
  for (let c = 0; c < 42; c++) {
    const { family, member } = cardOf(c), s = cardSvg(c);
    assert.match(s, /^<svg [^>]*viewBox="0 0 60 86"/);
    assert.ok(s.includes(`>${FAMILIES[family].name}</text>`));
    assert.ok(s.includes(`>${MEMBERS[member].art} ${MEMBERS[member].name}</text>`));
    assert.ok(!s.includes('NaN') && !s.includes('undefined'));
  }
  assert.match(backSvg(), /^<svg [^>]*>.*<\/svg>$/);
});
