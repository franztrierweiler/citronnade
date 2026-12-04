import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHRASES } from '../src/render/phrases.js';
import { planRemarks, remarkKinds, remarkWalker, REMARK_GAP, REMARK_BUB } from '../src/render/remarks.js';
import { planDay, bubbleLines, BUBBLE_MAX } from '../src/render/anims.js';
import { buildClients } from '../src/render/scene.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const KINDS = ['nocaisse', 'small', 'kids', 'curious'];

test('remarques : au moins 15 par situation, 20 questions curieuses, deux lignes de 42 caractères', () => {
  for (const k of ['nocaisse', 'small', 'kids']) assert.ok(PHRASES[k].length >= 15, k);
  assert.ok(PHRASES.curious.length >= 20);
  for (const k of KINDS) for (const s of PHRASES[k]) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2, s);
    for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, s);
  }
  assert.ok(PHRASES.nocaisse.includes('C\'est nul, il met l\'argent dans sa poche !'));
  assert.ok(PHRASES.kids.includes('C\'est pas juste, il est obligé de travailler !'));
  assert.ok(PHRASES.curious.includes('Faites-vous du café, jeune homme ?'));
});

test('remarques : selon le matériel (pas de caisse, petite table)', () => {
  const names = (eq) => remarkKinds(eq).map(([k]) => k);
  assert.deepEqual(names({stand:0, caisse:false}).sort(), ['curious', 'kids', 'nocaisse', 'small']);
  assert.ok(!names({stand:0, caisse:true}).includes('nocaisse'));
  assert.ok(names({stand:1, caisse:true}).includes('small'));
  assert.ok(!names({stand:2, caisse:true}).includes('small'));
});

const dayOf = (seed, day, eq) => {
  const s = {...initialState(seed), day, slate:true, price:1.5};
  if (eq) s.equipment = {...s.equipment, ...eq};
  const {report, timeline} = simulateDay(s, {deliveryMinute:0});
  return {s, report, timeline};
};

test('remarques : quelques-unes par jour, espacées, jamais celle de la caisse avec la caisse', () => {
  let total = 0;
  for (let seed = 1; seed <= 30; seed++) for (const eq of [null, {caisse:true, stand:2}]) {
    const {s, timeline} = dayOf(seed, 10, eq);
    const list = planRemarks(10, s, buildClients(timeline), new Set(), () => false);
    total += list.length;
    assert.ok(list.length <= 5);
    const at = list.map((it) => (it.walker ? it.t + (it.dur - REMARK_BUB) / 2 : it.t)).sort((a, b) => a - b);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= REMARK_GAP, `${seed} : ${at}`);
    for (const it of list) {
      assert.ok(PHRASES[it.say].includes(it.text), it.text);
      if (eq) assert.ok(!['nocaisse', 'small'].includes(it.say), it.text);
      if (it.say === 'kids') assert.ok(it.walker?.kid, 'un enfant parle');
    }
  }
  assert.ok(total >= 60 * 2, `${total}`);
});

test('remarques : un promeneur s\'arrête devant le stand le temps de sa bulle', () => {
  const {s, timeline} = dayOf(4, 8);
  const it = planRemarks(8, s, [], new Set(), () => false)[0];
  assert.ok(it.walker);
  const talk = (it.dur - REMARK_BUB) / 2;
  assert.equal(remarkWalker(it, talk + 1).talk, true);
  assert.equal(remarkWalker(it, 0).talk, false);
  assert.ok(Math.abs(remarkWalker(it, 0).x - remarkWalker(it, it.dur).x) > 20);
});

test('remarques : plan des autres animations et répliques inchangés', () => {
  const {s, report, timeline} = dayOf(42, 12);
  const a = planDay(12, s, report, timeline, {rand:createRng(9), last:new Map()});
  assert.ok(a.items.some((it) => it.kind === 'remark'));
  const b = planDay(12, s, report, timeline, {rand:createRng(9), last:new Map()});
  assert.deepEqual(a, b);
  // les clients qui font une remarque ne sont pris par aucune autre animation
  const others = new Set(a.items.filter((it) => it.kind !== 'remark' && it.clientId !== undefined).map((it) => it.clientId));
  for (const it of a.items) if (it.kind === 'remark' && it.clientId !== undefined) assert.ok(!others.has(it.clientId));
});
