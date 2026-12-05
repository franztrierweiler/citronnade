import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOUR, SERIES, GOAL, tourDue, tempText, nextStep } from '../src/ui/tour.js';
import { bubbleLines } from '../src/render/scene.js';

const targets = (k) => SERIES[k].filter((s) => !s.center).map((s) => s.target);
const has = (k, sel) => targets(k).some((t) => t.includes(sel));

test('explications : le but du jeu, puis le bandeau d\'état et chaque symbole de la barre, dans l\'ordre', () => {
  assert.equal(TOUR[0], GOAL);
  assert.deepEqual(TOUR.slice(1, 13).map((s) => s.target), ['.status .day', '.status .time', '.status .wx', '.status .temp', '.status .money',
    '.it-ca', '.it-v', '.it-l', '.it-s', '.it-c', '.it-i', '.it-l']);
  assert.ok(TOUR.find((s) => s.target === '.it-l' && s.low), 'rouge = stock bas');
  assert.match(TOUR[5].text, /caisse/); assert.match(TOUR[6].text, /aujourd/);
});

test('chaque commande présentée : série du matin', () => {
  for (const sel of ['.tier-mini', '.bar .fold', 'data-tool="carnet"', 'data-tool="bi"', '.slate-ctl .slate', '.slate-ctl .plus',
    '.ctrl .pause', '.ctrl .fast', '.ctrl .mute', '.ctrl .drone', '.phone-btn', '.express-btn', '.suggest', '.reorder', '.help-btn']) {
    assert.ok(has('day', sel), sel);
  }
  assert.ok(SERIES.day.find((s) => s.target?.includes('carnet')).open === 'dash', 'barre dépliée pour le carnet');
  assert.equal(SERIES.day.at(-1).target, '.help-btn');
});

test('chaque commande présentée : série du premier soir', () => {
  for (const sel of ['.bulletin', 'li:nth-child(1)', 'li:nth-child(2)', 'li:nth-child(3)', 'li:nth-child(4)', '.order tr[data-k] .qty',
    '.franz .apply', 'data-tab="shop"', 'data-tab="ads"', '.special']) {
    assert.ok(has('evening', sel), sel);
  }
});

test('but du jeu : en tout premier, phrases courtes avec les mots de l\'oncle', () => {
  assert.ok(GOAL.center && !GOAL.target && GOAL.title);
  const all = GOAL.text.join(' ');
  for (const w of ['jeune entrepreneur', 'Côte Fleurie', 'investir', 'travailler dur', 'être rusé']) assert.ok(all.includes(w), w);
  assert.ok(GOAL.text.length <= 4 && GOAL.text.every((t) => t.length <= 100), 'phrases courtes');
});

test('textes courts : deux lignes de 42 caractères au plus', () => {
  for (const k of Object.keys(SERIES)) for (const s of SERIES[k].filter((x) => !x.center)) {
    const lines = bubbleLines(s.text);
    assert.ok(lines.length <= 2 && lines.every((l) => l.length <= 42), s.text);
  }
});

test('cible absente sautée : nextStep', () => {
  const steps = [{ t: 'a' }, { t: 'b' }, { t: 'c' }, { t: 'd' }];
  const only = (...ts) => (s) => ts.includes(s.t);
  assert.equal(nextStep(steps, 0, only('a', 'b', 'c', 'd')), 0);
  assert.equal(nextStep(steps, 0, only('c')), 2);
  assert.equal(nextStep(steps, 1, only('a', 'd')), 3);
  assert.equal(nextStep(steps, 1, only('a')), -1);
  assert.equal(nextStep(steps, 4, () => true), -1);
  assert.equal(nextStep([], 0, () => true), -1);
});

test('explications : le jour 1, aide « explications », hors parcours rapide', () => {
  assert.equal(tourDue(1, false), true); assert.equal(tourDue(2, false), false); assert.equal(tourDue(1, true), false);
});

test('température : une seule espace (insécable) avant °C', () => {
  assert.match(tempText(21.4), /^21\s°C$/u); assert.doesNotMatch(tempText(21), /\s\s/);
});

test('série de l\'ardoise : l\'ardoise puis + et −, lancée le jour 1 une fois l\'ardoise ouverte', async () => {
  const { slateTourDue } = await import('../src/ui/tour.js');
  assert.deepEqual(targets('slate'), ['.slate-ctl .slate', '.slate-ctl .plus']);
  assert.equal(SERIES.slate[1].open, 'slate', "+ et − montrés pendant l'étape");
  assert.equal(slateTourDue(1, false, true, false), true);
  assert.equal(slateTourDue(1, false, false, false), false, 'ardoise encore cachée');
  assert.equal(slateTourDue(1, false, true, true), false, 'déjà montrée');
  assert.equal(slateTourDue(1, true, true, false), false, 'parcours rapide');
  assert.equal(slateTourDue(2, false, true, false), false, 'jour 2');
});
