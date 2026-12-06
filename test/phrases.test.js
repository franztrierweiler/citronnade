import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHRASES, SITUATIONS, pickPhrase, phraseAt, allPhrases, langOf } from '../src/render/phrases.js';
import { bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { createRng } from '../src/sim/rng.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { registerDayEffect, unregisterDayEffect } from '../src/sim/effects.js';
import { GROUPS_EFFECT } from '../src/sim/groups.js';

test('au moins 300 répliques, sans doublon', () => {
  const all = allPhrases();
  assert.ok(all.length >= 300, `${all.length}`);
  const seen = new Set();
  for (const s of all) { assert.ok(!seen.has(s), `doublon : ${s}`); seen.add(s); }
});

test('au moins 20 répliques par situation principale', () => {
  for (const [name, kinds] of Object.entries(SITUATIONS)) {
    const n = kinds.reduce((s, k) => s + PHRASES[k].length, 0);
    assert.ok(n >= 20, `${name} : ${n}`);
  }
  // toute liste appartient à une situation
  const listed = new Set(Object.values(SITUATIONS).flat());
  for (const k of Object.keys(PHRASES)) assert.ok(listed.has(k), k);
});

test('chaque réplique tient en 2 lignes de 42 caractères', () => {
  for (const s of allPhrases()) {
    const lines = bubbleLines(s);
    assert.ok(s.trim() === s && s.length > 0, s);
    assert.ok(lines.length <= 2, s);
    for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, `${l.length} > ${BUBBLE_MAX} : ${s}`);
  }
});

test('pickPhrase : jamais deux fois de suite la même réplique', () => {
  for (const kind of [...Object.keys(PHRASES), 'compliment', 'foreign']) {
    const rng = createRng(17), memo = {};
    let prev = null;
    for (let i = 0; i < 200; i++) {
      const s = pickPhrase(kind, rng, {memo});
      assert.notEqual(s, prev, `${kind} : ${s}`);
      prev = s;
    }
  }
  // avec ctx.avoid, sans mémoire
  const rng = createRng(3);
  for (let i = 0; i < 100; i++) assert.notEqual(pickPhrase('price', rng, {avoid:'Trop cher !'}), 'Trop cher !');
});

test('pickPhrase : déterministe à graine égale, varié', () => {
  const run = (seed) => { const r = createRng(seed), memo = {}; return Array.from({length:30}, () => pickPhrase('order', r, {memo})); };
  assert.deepEqual(run(5), run(5));
  assert.notDeepEqual(run(5), run(6));
  assert.ok(new Set(run(5)).size >= 15);
  assert.equal(pickPhrase('inconnu', createRng(1)), '');
});

test('phraseAt et langOf : fixes pour un numéro', () => {
  assert.equal(phraseAt('wait', 3), phraseAt('wait', 3));
  assert.ok(PHRASES.away.includes(phraseAt('away', 12345)));
  assert.ok(['en', 'de', 'nl'].includes(langOf(7)));
});

// valeurs relevées avant le branchement des répliques (commit 3a6925e) : ventes inchangées
test('simulation : mêmes ventes qu\'avant à graine égale', () => {
  const before = [[1, 1, 12, 18], [7, 5, 47, 70.5], [42, 12, 1, 1.5], [123, 30, 13, 19.5], [2024, 45, 5, 7.5]]; // ventes de référence (V2 recalée : 2,25 clients par heure ; graine 7, jour 5 : Tour de France, demande ×8 et classe 2 au moins, stock du matin épuisé)
  for (const [seed, day, glasses, revenue] of before) {
    // ventes des passants : sans les visites de groupe des animations (src/sim/groups.js, test/groups.test.js)
    unregisterDayEffect('groups');
    let r;
    try { r = simulateDay({ ...initialState(seed), day, slate: day > 1 }, { deliveryMinute: 0 }).report; } finally { registerDayEffect(GROUPS_EFFECT); }
    assert.equal(r.glassesSold, glasses, `graine ${seed}`);
    assert.equal(r.revenue, revenue, `graine ${seed}`);
    for (const m of r.remarks) assert.ok(['reproche', 'compliment'].includes(m.kind) && allPhrases().includes(m.text), m.text);
  }
});

test('planDay : répliques variées aux départs, plan des animations inchangé', async () => {
  const { planDay } = await import('../src/render/anims.js');
  const s = { ...initialState(42), day: 12, slate: true, price: 2.5 };
  const { report, timeline } = simulateDay(s, { deliveryMinute: 0 });
  const plan = () => planDay(12, s, report, timeline, { rand: createRng(9), last: new Map() });
  const a = plan(), b = plan();
  assert.deepEqual(a, b); // déterministe
  const all = new Set(allPhrases());
  const said = a.timeline.filter((e) => e.say);
  assert.ok(said.length > 0);
  for (const e of said) assert.ok(all.has(e.say) || e.say === 'Zut, pas de monnaie…', e.say);
  // chaque départ pour une raison connue porte une réplique
  for (const e of a.timeline) if (e.type === 'leave' && ['price', 'stock', 'wait', 'away'].includes(e.reason)) assert.ok(e.say, `client ${e.clientId}`);
});
