// Galerie des grosses animations (src/galerie.js) : code, liste, chaque animation planifiée au jour et à la minute dits,
// vignette présente et légère.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { GALLERY, GALLERY_CODE, codeOk, typeDigit, thumbOf, itemOf, galleryDay, galleryEntry, whenOf, galleryFlight } from '../src/galerie.js';
import { openDay, planState } from '../src/flow.js';
import { createRng } from '../src/sim/rng.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
if (!globalThis.CAM?.P3) for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
await import('../src/render/modules.js');
const { planDay } = await import('../src/render/anims.js');

test('code : 0109 seulement, quatre chiffres au plus', () => {
  assert.equal(GALLERY_CODE, '0109');
  assert.ok(codeOk('0109'));
  for (const s of ['', '0108', '109', '01090', '1090']) assert.ok(!codeOk(s), s);
  let s = '';
  for (const d of ['0', '1', 'x', '0', '9', '7']) s = typeDigit(s, d);
  assert.equal(s, '0109');
});

test('liste : identifiants uniques, titres courts, scène qui part avant la vignette', () => {
  assert.ok(GALLERY.length >= 30);
  assert.equal(new Set(GALLERY.map((g) => g.id)).size, GALLERY.length);
  for (const g of GALLERY) {
    assert.ok(g.title.length > 3 && g.title.length <= 30, g.title);
    assert.ok(Number.isInteger(g.day) && g.day >= 1 && g.day <= 62, g.id);
    assert.ok(g.from >= 0 && g.from <= g.shot, g.id);
    assert.equal(galleryEntry(g.id), g);
  }
  for (const k of ['repetition', 'interview', 'reportage', 'rafale14', 'a400m', 'nh90-14', 'patrouille', 'coeur', 'photo', 'fanfare', 'flambeaux', 'feu',
    'nh90', 'porte-avions', 'drone', 'motards', 'celebre', 'cirque', 'procession', 'concert', 'rallye', 'tournage', 'maree', 'gros-plan',
    'arrivee', 'ranvel', 'colibri', 'americains', 'voiles', 'caravane', 'peloton', 'essouffle', 'zenith', 'rues', 'foule14', 'patrouilles', 'oncle']) assert.ok(galleryEntry(k), k);
  assert.equal(whenOf(galleryEntry('feu')), '14 juillet, 22 h 30');
  assert.equal(whenOf(galleryEntry('arrivee')), '1er juillet, 9 h 00');
});

test('vignettes : une image JPEG légère par entrée', () => {
  for (const g of GALLERY) {
    const f = new URL(`../${thumbOf(g)}`, import.meta.url);
    assert.ok(existsSync(f), thumbOf(g));
    const size = statSync(f).size;
    assert.ok(size > 1000 && size < 40000, `${thumbOf(g)} : ${size} octets`);
    const b = readFileSync(f);
    assert.ok(b[0] === 0xff && b[1] === 0xd8, `${thumbOf(g)} : JPEG`);
  }
});

test('partie à part : matin du jour demandé, joueur expert avant', () => {
  const {state, prime} = galleryDay(7, 3);
  assert.equal(state.day, 3);
  assert.equal(state.history.length, 2);
  assert.equal(prime.day, 2);
  assert.equal(galleryDay(7, 1).state.day, 1);
  assert.equal(galleryDay(7, 1).prime, null);
});

test('chaque animation est planifiée au jour et à la minute de son entrée (comme la scène lancée par la galerie)', () => {
  const days = new Map(); // un été par graine : les mêmes états que galleryDay
  for (const g of GALLERY) {
    const key = g.seed + ':' + g.day;
    if (!days.has(key)) days.set(key, galleryDay(g.seed, g.day));
    const {state, prime} = days.get(key);
    // comme main.js en mode galerie : plan de la veille, puis le jour ; historique des animations vide, aucun tour en skate
    const fresh = (d) => ({rand:createRng(g.seed * 13 + d), last:new Map(), rides:[]});
    if (prime) planDay(prime.day, prime.state, prime.report, prime.timeline, fresh(prime.day));
    const o = openDay(state), d = o.state.day;
    assert.equal(d, g.day);
    const items = planDay(d, planState(o.day, o.state), o.state.history[o.state.history.length - 1] ?? null, o.day.result.timeline, fresh(d)).items;
    const it = itemOf(items, g);
    if (g.fly) { // vol du drone lancé dès le début de la scène (13 et 14 juillet : aucun drone)
      assert.ok(g.day !== 13 && g.day !== 14 && g.from === (g.flyMin ?? g.at) && g.flyAt > 0, g.id);
      const path = galleryFlight(g, items, d);
      assert.ok(path && path.duration > g.flyAt, `${g.id} : vol de ${path?.duration} s`);
      if (g.fly === 'item') assert.equal(galleryFlight(g, items, d), null, `${g.id} : vol de l'item marqué filmé`);
      if (!g.module && g.n === undefined) { assert.equal(it, null); continue; }
    }
    assert.ok(it, `${g.id} : pas d'item ${g.module ?? g.n}/${g.kind ?? ''} à la minute ${g.at} le jour ${d}`);
    assert.ok(g.from <= it.t + it.dur && g.shot >= it.t && g.shot < it.t + it.dur, `${g.id} : vignette dans l'animation (${it.t}, ${it.dur})`);
  }
});
