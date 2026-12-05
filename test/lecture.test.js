import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { READ_SLOW, readTime, BUB, breakAt, frSpaces, words, wrapWords } from '../src/lecture.js';
import { bubbleLines } from '../src/render/scene.js';
import { allTexts } from '../src/render/anims.js';
import { allPhrases } from '../src/render/phrases.js';

const TIGHT = /^[!?:;»]/;
// une ligne ne commence jamais par une ponctuation double, ne finit jamais par « ; aucun mot n'est coupé
const clean = (src, lines) => lines.every((l) => !TIGHT.test(l) && !/«\s*$/.test(l) && l === l.trim())
  && lines.join(' ').replace(/\s+/g, ' ') === src.replace(/\s+/g, ' ');

test('facteur de lecture : bulles et bandeaux 30 % plus longs', () => {
  assert.equal(READ_SLOW, 1.3);
  assert.ok(Math.abs(BUB - 7.8) < 1e-9);
  assert.equal(readTime(4000), 5200);
});

test('bulle : le « ! » reste collé au mot (exemple vu en jeu)', () => {
  assert.deepEqual(bubbleLines('Pardon, monsieur ! Je le range !'), ['Pardon, monsieur !', 'Je le range !']);
  for (const s of ['Bonjour ! Une citronnade bien fraîche ?', 'Attention : la glace fond vite ; dépêche-toi !',
    'Il a dit « Bravo Camille » en partant !', 'Quoi ? Tu vends des citronnades ici ? Super !']) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2 && clean(s, lines), JSON.stringify(lines));
  }
});

test('bulle : espaces insécables (\\u00a0, \\u202f) jamais coupées', () => {
  const s = 'Une citronnade ? Oui, bien sûr ! Tout de suite';
  for (const l of bubbleLines(s)) assert.ok(!l.startsWith('?') && !l.startsWith('!'));
  assert.equal(breakAt('a b', 1), false);
  assert.equal(breakAt('a ! b', 1), false);
  assert.equal(breakAt('« a »', 1), false);
  assert.equal(breakAt('a b', 1), true);
});

test('toutes les répliques du jeu : découpage propre', () => {
  for (const s of [...allTexts(), ...allPhrases()]) assert.ok(clean(s, bubbleLines(s)), s);
});

test('moteur (monde3d.js) : même découpage que bubbleLines', () => {
  const ctx = {};
  vm.createContext(ctx);
  const src = readFileSync(new URL('../src/engine/monde3d.js', import.meta.url), 'utf8');
  const fn = src.match(/function splitBubble\(s\)\{[\s\S]*?return best<0\?\[s\]:\[s\.slice\(0,best\),s\.slice\(best\+1\)\]; \}/)[0];
  vm.runInContext(fn + ';this.splitBubble = splitBubble;', ctx);
  for (const s of ['Pardon, monsieur ! Je le range !', 'Il a dit « Bravo Camille » en partant !', ...allTexts(), ...allPhrases()]) {
    assert.deepEqual([...ctx.splitBubble(s)], bubbleLines(s), s); // tableau de l'autre contexte recopié
  }
});

test('interface : espaces insécables françaises, mots et lignes', () => {
  assert.equal(frSpaces('Bravo ! « Super » : oui ; non ?'), 'Bravo ! « Super » : oui ; non ?');
  assert.equal(frSpaces('17:30 et http://x'), '17:30 et http://x');
  assert.deepEqual(words('Pardon, monsieur ! Je le range !'), ['Pardon,', 'monsieur !', 'Je', 'le', 'range !']);
  const lines = wrapWords('Le soleil brille ! Les clients aiment la citronnade fraîche : vends-en beaucoup ?', 20);
  assert.ok(lines.every((l) => l.length <= 20 && !TIGHT.test(l)), JSON.stringify(lines));
  assert.deepEqual(wrapWords('Anticonstitutionnellement', 10), ['Anticonstitutionnellement']); // jamais de mot coupé
});
