// Répétition de la Patrouille de France le 13 juillet (paf13.js) et séquence cockpit (paf13-art.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planPaf13, isRehearsal, rehearsalMinute, rehearsalJets, cockpitLines, PAF13_N, PAF13_DAY, PAF13_TX, CANDIDATES, DUR, GROUP_CLEAR,
  COCKPIT_AT } from '../src/render/paf13.js';
import { drawCockpit, shotAt, COCKPIT, COCKPIT_TOTAL, SHOT } from '../src/render/paf13-art.js';
import { planRegistered, moduleRng } from '../src/render/registry.js';
import { jetAt } from '../src/render/bastille.js';
import { BUB, READ_SLOW } from '../src/lecture.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { groupsOf } from '../src/sim/groups.js';
import { createRng } from '../src/sim/rng.js';

const dayOf = (seed, d) => { const s = {...initialState(seed), day:d, slate:true, price:1.5}; return {s, ...simulateDay(s, {deliveryMinute:0})}; };

test('répétition : le jour 13 seulement, et seulement si le 14 juillet est au programme', () => {
  assert.equal(PAF13_DAY, 13);
  for (const seed of [1, 4, 9]) {
    const s = initialState(seed);
    for (const d of [1, 12, 14, 15, 40]) assert.deepEqual(planPaf13(d, {...s, day:d}, {rng:createRng(1)}), [], `jour ${d}`);
    const its = planPaf13(13, {...s, day:13}, {rng:createRng(seed)});
    assert.equal(its.length, 1); assert.equal(its[0].n, PAF13_N); assert.equal(its[0].dur, DUR);
    assert.ok(its[0].t >= 150 && its[0].t <= 300, 'fin de matinée ou début d’après-midi');
    assert.ok(!its[0].steps, 'pas un visiteur du stand');
    assert.equal(planRegistered(13, {...s, day:13}).filter((it) => it.module === 'paf13').length, 1);
  }
  const noFete = {...initialState(1), seed:NaN, day:13}; // pas d'événements : le 14 juillet n'est pas au programme
  assert.equal(isRehearsal(13, noFete), false);
  assert.deepEqual(planPaf13(13, noFete, {rng:createRng(1)}), []);
});

test('répétition : minute hors des visites de groupe du jour', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const {s, timeline} = dayOf(seed, 13);
    const [it] = planPaf13(13, s, {rng:moduleRng(seed, 13, 'paf13'), timeline});
    for (const g of groupsOf(timeline)) assert.ok(g.t < it.t - GROUP_CLEAR[0] || g.t > it.t + GROUP_CLEAR[1], `graine ${seed} : groupe ${g.id} à ${g.t}, passage à ${it.t}`);
  }
  const m = rehearsalMinute([{type:'group', id:'x', n:1, t:CANDIDATES[0], qty:3, clientId:1}]);
  assert.ok(CANDIDATES.includes(m) && (m < CANDIDATES[0] - GROUP_CLEAR[1] || m > CANDIDATES[0] + GROUP_CLEAR[0]), String(m));
  assert.equal(rehearsalMinute([]), CANDIDATES[0]);
});

test('répétition : 8 Alpha Jet sans fumées (réservées au 14 juillet), passage bas et proche devant le stand', async () => {
  const { trailOf } = await import('../src/render/bastille.js');
  const jets = rehearsalJets();
  assert.equal(jets.length, 8);
  for (const j of jets) for (const m of [2, 8, 14, 20]) assert.deepEqual(trailOf(j, m), [], 'pas de fumée');
  const lead = jetAt(jets[0], COCKPIT_AT).pos;
  assert.ok(Math.abs(lead[0] - 40) < 1, 'le leader passe devant le stand quand la séquence part');
  for (const j of jets) { const p = jetAt(j, COCKPIT_AT).pos; assert.ok(p[1] < 15 && p[2] < 100, 'bas et près de la digue'); }
  assert.ok(COCKPIT_AT + 3 + BUB <= DUR, 'répliques de la digue dans la fenêtre');
});

test('cockpit : trois répliques dans l’ordre, texte exact, chacune lisible assez longtemps', () => {
  assert.deepEqual(cockpitLines().map((l) => l.text), ['On voit Camille, le vendeur de citronnade.', 'Respect à ce petit.', 'C’est un exemple pour tous.']);
  assert.equal(cockpitLines()[0].who, 'lead');
  assert.deepEqual(cockpitLines().slice(1).map((l) => l.who), ['wing', 'wing']);
  assert.ok(SHOT >= 3.3 * READ_SLOW, `${SHOT} s par réplique`);
  assert.equal(COCKPIT_TOTAL, SHOT * 3);
  const seen = [];
  for (let t = 0; t < COCKPIT_TOTAL; t += 0.1) { const sh = shotAt(t); if (seen[seen.length - 1] !== sh.line.text) seen.push(sh.line.text); }
  assert.deepEqual(seen, COCKPIT.map((l) => l.text));
  assert.equal(shotAt(COCKPIT_TOTAL), null);
  assert.equal(PAF13_TX.camille, 'Ils s’entraînent pour demain !');
});

test('cockpit : dessin sans erreur sur un faux contexte 2D (salut animé)', () => {
  const calls = [];
  const fake = new Proxy({}, {get:(o, k) => (k in o ? o[k] : (k === 'measureText' ? (s) => ({width:s.length * 18}) : (...a) => { calls.push(k); return (k === 'createLinearGradient' || k === 'createRadialGradient') ? {addColorStop() {}} : undefined; })), set:(o, k, v) => { o[k] = v; return true; }});
  for (let t = 0; t < COCKPIT_TOTAL; t += 0.37) drawCockpit(fake, t, 960, 540);
  assert.ok(calls.includes('fillText') && calls.includes('ellipse'));
});
