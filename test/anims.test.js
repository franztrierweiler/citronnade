import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANIM_NUMBERS, AMBIENT, allTexts, bubbleLines, BUBBLE_MAX, ranvelLines, planDay, priceText } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';

const sunny = (t) => ({temp:t, rain:false});
const rainy = {temp:16, rain:true};

test('les 32 animations de la V1', () => {
  assert.deepEqual(ANIM_NUMBERS, [1, 2, 3, 4, 5, 8, 9, 15, 20, 21, 36, 39, 42, 48, 61, 62, 65, 66, 72, 73, 76, 78, 80, 81, 100, 103, 104, 106, 109, 110, 112, 256]);
});

test('bulles : deux lignes au plus, chacune assez courte pour tenir à l\'écran', () => {
  const texts = allTexts();
  assert.ok(texts.length > 80);
  for (const s of texts) {
    const lines = bubbleLines(s);
    assert.ok(lines.length <= 2, s);
    for (const l of lines) assert.ok(l.length <= BUBBLE_MAX, `${l.length} > ${BUBBLE_MAX} : ${s}`);
  }
});

test('prix de l\'ardoise', () => {
  assert.equal(priceText(1.5), '1,50 €'); assert.equal(priceText(2), '2,00 €');
});

// infos par jour : {late, rain, hot}
const plain = (n) => Array.from({length:n}, () => ({late:false, rain:false, hot:false}));

test('M. Ranvel : jour 1, puis une réplique différente chaque jour pendant 62 jours', () => {
  const infos = plain(62);
  infos[4].late = true; infos[20].late = true; infos[30].late = true;
  infos[6].rain = true; infos[7].rain = true; infos[9].hot = true; infos[11].hot = true;
  const lines = ranvelLines(42, infos);
  assert.equal(lines.length, 62);
  assert.equal(lines[0].say[0], 'Ah, c\'est toi Camille qui as lancé ton commerce !');
  assert.equal(lines[0].say[1], 'Commande avant 18 h, je livre à 9 h !');
  assert.equal(lines[4].say[0], 'Désolé pour le retard, mon camion a fait des siennes !');
  assert.match(lines[20].say[0], /^Encore en retard/);
  assert.match(lines[6].say[0], /^Avec cette pluie/);
  assert.match(lines[9].say[0], /^Il va faire une chaleur/);
  assert.equal(lines[13].say[0], 'Bonne fête nationale ! Ce soir, feu d\'artifice, tu vas vendre jusqu\'à la nuit.');
  assert.match(lines[61].say[0], /^Dernier jour de l'été/);
  // les répliques de situation reviennent quand la situation revient ; les autres ne reviennent jamais
  assert.match(lines[7].say[0], /^Avec cette pluie/); assert.match(lines[11].say[0], /^Il va faire une chaleur/);
  assert.match(lines[30].say[0], /^Encore en retard/);
  const seen = new Set();
  lines.forEach((l, i) => { if (infos[i].late || infos[i].rain || infos[i].hot) return; const k = l.say.join(' '); assert.ok(!seen.has(k), `jour ${i + 1} : ${k}`); seen.add(k); });
  // Camille répond toujours
  for (const l of lines) assert.ok(l.reply.length > 0);
});

test('M. Ranvel : même graine, mêmes répliques ; autre graine, autre ordre', () => {
  const a = ranvelLines(1, plain(30)), b = ranvelLines(1, plain(30)), c = ranvelLines(2, plain(30));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.slice(3).map((l) => l.say[0]), c.slice(3).map((l) => l.say[0]));
});

// ---------- été simulé de 10 jours qui force chaque condition ----------
function summer10() {
  const base = initialState(7);
  base.weather = base.weather.map((w) => ({...w, slots:[sunny(24), sunny(27), sunny(25)]}));
  base.weather[1].slots = [sunny(30), sunny(34), sunny(33)];       // jour 2 : plus de 32 °C
  base.weather[2].slots = [sunny(22), rainy, rainy];                // jour 3 : la pluie commence à 13 h
  base.weather[7].slots = [sunny(17), sunny(17), sunny(19)];        // jour 8 : moins de 18 °C
  const bigStock = {lemons:[{kg:40, day:1}], sugarKg:20, iceKg:30, cups:900, luxe:40};
  return {base, bigStock};
}
function runSummer(days, seed = 3) {
  const {base, bigStock} = summer10();
  const ctx = {rand:createRng(seed), last:new Map(), slateText:null};
  const out = [];
  let history = [], prev = null;
  for (let day = 1; day <= days; day++) {
    const price = day === 4 ? 4 : day === 5 ? 1.8 : 1.5;               // jour 4 : prix trop élevé
    const stock = day === 6 ? {lemons:[{kg:0.3, day:6}], sugarKg:1, iceKg:2, cups:60, luxe:0} : {...bigStock, lemons:[{kg:40, day}]}; // jour 6 : rupture
    const state = {...base, day, price, stock, history, reputation:80, slate:day > 1,
      prepareTarget:day === 2 ? 0 : 10,                                // jour 2 : pressage à la demande, la file s'allonge
      order:{lemonsKg:day === 6 ? 0 : 2, sugarKg:1, iceKg:day % 2 ? 5 : 0, cups100:1}};
    const {timeline, report} = simulateDay(state, {deliveryMinute:day === 5 ? 90 : 0});
    const r = planDay(day, state, prev, timeline, ctx);
    out.push({day, state, timeline, items:r.items});
    history = [...history, report]; prev = report;
  }
  return out;
}

test('10 jours simulés : chaque animation apparaît au moins une fois', () => {
  const days = runSummer(10);
  const seen = new Set(days.flatMap((d) => d.items.map((i) => i.n)));
  const missing = ANIM_NUMBERS.filter((n) => !seen.has(n));
  assert.deepEqual(missing, []);
});

test('jour 1 : arrivée en skate, M. Ranvel, policier vers 10 h, maire vers 14 h avec l\'ardoise', () => {
  const [d1] = runSummer(1);
  const j1 = d1.items.filter((i) => i.n === 256);
  assert.ok(j1.some((i) => i.kind === 'skate' && i.t === 0));
  assert.ok(j1.some((i) => i.kind === 'police' && i.t === 60));
  assert.ok(j1.some((i) => i.kind === 'maire' && i.t === 300 && i.zoom));
  const ranvel = d1.items.find((i) => i.n === 72);
  assert.equal(ranvel.say[1], 'Commande avant 18 h, je livre à 9 h !');
  assert.ok(ranvel.ice, 'M. Ranvel offre 3 kg de glace');
  assert.ok(ranvel.t >= j1.find((i) => i.kind === 'skate').t + 8);
  // les clients du jour 1 demandent le prix avant l'ardoise
  assert.ok(j1.some((i) => i.kind === 'ask' && i.t < 300));
  assert.ok(j1.filter((i) => i.kind === 'ask').every((i) => i.t < 300));
  // l'ardoise n'est pas réécrite au jour 1 (le maire l'apporte)
  assert.ok(!d1.items.some((i) => i.n === 110));
});

test('les animations de clients s\'attachent à des clients de la chronologie', () => {
  for (const d of runSummer(10)) {
    const ids = new Set(d.timeline.filter((e) => e.type === 'arrive').map((e) => e.clientId));
    for (const i of d.items.filter((x) => x.n <= 20)) assert.ok(ids.has(i.clientId), `n° ${i.n} jour ${d.day}`);
    // un client ne porte qu'une animation
    const used = d.items.filter((x) => x.clientId !== undefined).map((x) => x.clientId);
    assert.equal(new Set(used).size, used.length);
  }
});

test('conditions : pluie, chaleur, rupture, prix, livraison, réputation, habitué', () => {
  const days = runSummer(10);
  const at = (n) => days.filter((d) => d.items.some((i) => i.n === n)).map((d) => d.day);
  assert.deepEqual(at(73), [3]);                         // début de pluie
  assert.ok(days[2].items.find((i) => i.n === 73).t >= 240);
  assert.deepEqual(at(76), [2]);                         // plus de 32 °C
  assert.ok(at(112).includes(6));                        // rupture
  assert.ok(at(2).includes(4));                          // trop cher
  assert.deepEqual(at(110), [4, 5, 6]);                  // le prix change : 4 €, 1,80 €, 1,50 €
  assert.equal(days[4].items.find((i) => i.n === 72).t, 90); // livraison en retard
  assert.match(days[4].items.find((i) => i.n === 72).say[0], /retard/);
  assert.ok(at(20).every((d) => d >= 6));                // après 5 jours de vente
  assert.ok(at(72).length === 10 && at(100).length === 10); // chaque matin, chaque soir
  for (const n of [42, 66]) assert.deepEqual(at(n), [2, 7]); // veille de pluie (jour 3) et de froid (jour 8)
});

test('une animation d\'ambiance ne revient pas avant 3 jours', () => {
  const days = runSummer(30, 11);
  for (const n of AMBIENT) {
    const ds = days.filter((d) => d.items.some((i) => i.n === n)).map((d) => d.day);
    for (let k = 1; k < ds.length; k++) assert.ok(ds[k] - ds[k - 1] >= 3, `n° ${n} : jours ${ds}`);
    if (n !== 62) assert.ok(ds.length >= 3, `n° ${n} trop rare : ${ds}`); // 62 : seulement par forte chaleur
  }
});

test('animations planifiées dans la journée, durées positives', () => {
  for (const d of runSummer(10)) for (const i of d.items) {
    assert.ok(Number.isFinite(i.t) && i.t >= 0 && i.t <= 840, `n° ${i.n} t=${i.t}`);
    assert.ok(i.dur > 0, `n° ${i.n}`);
  }
});
