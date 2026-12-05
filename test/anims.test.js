import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANIM_NUMBERS, AMBIENT, allTexts, bubbleLines, BUBBLE_MAX, ranvelLines, RANVEL_PLAIN, orderKind, planDay, priceText, slateText } from '../src/render/anims.js';
import { summerEvents, eventsOn } from '../src/sim/events.js';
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
  assert.ok(lines[0].say.includes('Ah, c\'est toi Camille qui as lancé ton commerce !'));
  assert.ok(lines[0].say.includes('Commande avant 18 h, je livre à 9 h !'));
  // jour 1 : dialogue de 5 à 7 bulles, dont 1 ou 2 réponses de Camille
  const st = lines[0].steps, cam = st.filter((x) => x.who === 'c').length;
  assert.ok(st.length >= 5 && st.length <= 7 && cam >= 1 && cam <= 2);
  assert.equal(lines[4].say[0], 'Désolé pour le retard, mon camion a fait des siennes !');
  assert.match(lines[20].say[0], /^Encore en retard/);
  assert.match(lines[6].say[0], /^Avec cette pluie/);
  assert.match(lines[9].say[0], /^Il va faire une chaleur/);
  assert.match(lines[2].say[0], /^C'est le grand week-end des départs/);
  assert.match(lines[61].say[0], /^Dernier jour de l'été/);
  // les répliques de situation reviennent quand la situation revient ; les autres ne reviennent jamais
  assert.match(lines[7].say[0], /^Avec cette pluie/); assert.match(lines[11].say[0], /^Il va faire une chaleur/);
  assert.match(lines[30].say[0], /^Encore en retard/);
  const seen = new Set();
  lines.forEach((l, i) => { if (infos[i].late || infos[i].rain || infos[i].hot || !RANVEL_PLAIN.includes(l.say[0])) return; const k = l.say.join(' '); assert.ok(!seen.has(k), `jour ${i + 1} : ${k}`); seen.add(k); });
  // Camille répond toujours
  for (const l of lines) assert.ok(l.reply.length > 0);
});

test('M. Ranvel : aucune réplique du jour ne revient en 62 jours, même sans situation', () => {
  for (const seed of [1, 2, 3, 99]) {
    const lines = ranvelLines(seed, plain(62));
    const plainSaid = lines.map((l) => l.say[0]).filter((s) => RANVEL_PLAIN.includes(s));
    assert.equal(new Set(plainSaid).size, plainSaid.length);
    assert.equal(plainSaid.length, RANVEL_PLAIN.length);          // la liste entière sert
    assert.ok(lines.every((l) => l.say.length > 0 && l.reply));     // liste épuisée : répliques de livraison du § 7
  }
});

test('M. Ranvel : commande (rien, grosse, petite), stand neuf, triporteur', () => {
  assert.equal(orderKind({lemonsKg:0, sugarKg:0, iceKg:0, cups100:0}), 'none');
  assert.equal(orderKind({lemonsKg:10, sugarKg:2, iceKg:5, cups100:2}), 'big');
  assert.equal(orderKind({lemonsKg:1, sugarKg:0, iceKg:1, cups100:1}), 'tiny');
  assert.equal(orderKind({lemonsKg:3, sugarKg:1, iceKg:4, cups100:1}), null);
  const infos = plain(10);
  infos[3].order = 'none'; infos[4].order = 'big'; infos[5].order = 'tiny'; infos[6].stand = 'new'; infos[7].stand = 'tri';
  const l = ranvelLines(5, infos);
  assert.match(l[3].say[0], /^Pas de commande hier/); assert.match(l[4].say[0], /^Dis donc, tu as vu grand/);
  assert.match(l[5].say[0], /^Seulement ça/); assert.match(l[6].say[0], /^Oh, le beau stand/); assert.match(l[7].say[0], /^Un triporteur/);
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
      ads:day === 2 ? [{type:'avion', day:2, eff:1}, {type:'voiture', day:2, eff:1}] : [], // jour 2 : foule de l'après-midi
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

test('jour 1 : arrivée en skate, M. Ranvel à pied, policier vers 10 h, maire vers 14 h avec l\'ardoise', () => {
  const [d1] = runSummer(1);
  const j1 = d1.items.filter((i) => i.n === 256);
  const arrive = d1.items.find((i) => i.n === 273); // arrivée du matin (skate.js)
  assert.ok(arrive.kind === 'skate' && arrive.t === 0);
  const police = j1.find((i) => i.kind === 'police');
  assert.ok(police.t >= 60 && police.t <= 100, `${police.t}`); // après M. Ranvel, venu à l'ouverture (bulles lues lentement)
  assert.ok(j1.some((i) => i.kind === 'maire' && i.t === 300 && i.zoom));
  // M. Ranvel vient à pied se présenter : pas de camion, pas de cagettes, pas de glace (n° 109)
  const ranvel = d1.items.filter((i) => i.n === 72);
  assert.equal(ranvel.length, 1);
  assert.equal(ranvel[0].kind, 'ranvel');
  assert.ok(ranvel[0].steps.some((st) => st.text === 'Commande avant 18 h, je livre à 9 h !'));
  assert.ok(!ranvel[0].crates && !ranvel[0].stay, 'sans camion ni cagettes');
  assert.ok(!d1.items.some((i) => i.n === 109));
  assert.ok(ranvel[0].t >= arrive.t + 10);
  assert.ok(ranvel[0].t + ranvel[0].dur <= police.t, 'un visiteur à la fois');
  // les clients du jour 1 demandent le prix avant l'ardoise
  assert.ok(j1.some((i) => i.kind === 'ask' && i.t < 300));
  assert.ok(j1.filter((i) => i.kind === 'ask').every((i) => i.t < 300));
  // l'ardoise n'est pas réécrite au jour 1 (le maire l'apporte)
  assert.ok(!d1.items.some((i) => i.n === 110));
});

test('les animations de clients s\'attachent à des clients de la chronologie', () => {
  for (const d of runSummer(10)) {
    const ids = new Set(d.timeline.filter((e) => e.type === 'arrive').map((e) => e.clientId));
    for (const i of d.items.filter((x) => x.n <= 20 && !x.module)) assert.ok(ids.has(i.clientId), `n° ${i.n} jour ${d.day}`);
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

test('jour sans commande : réplique « pas de commande », pas de cagettes', () => {
  const {base} = summer10();
  const ctx = {rand:createRng(1), last:new Map(), slateText:null};
  const st = (day, order) => ({...base, day, price:1.5, history:[], slate:true, stock:{lemons:[{kg:10, day}], sugarKg:5, iceKg:5, cups:300, luxe:0}, order});
  planDay(1, st(1, {lemonsKg:0, sugarKg:0, iceKg:0, cups100:0}), null, [], ctx);
  const s2 = st(2, {lemonsKg:0, sugarKg:0, iceKg:0, cups100:0});
  const r72 = planDay(2, s2, null, simulateDay(s2, {deliveryMinute:0}).timeline, ctx).items.find((i) => i.n === 72);
  assert.match(r72.say[0], /^Pas de commande hier/); assert.equal(r72.crates, false);
  const s3 = st(3, {lemonsKg:3, sugarKg:1, iceKg:4, cups100:1});
  assert.equal(planDay(3, s3, null, [], ctx).items.find((i) => i.n === 72).crates, true);
});

test('stand neuf : M. Ranvel le remarque', () => {
  const {base} = summer10();
  const ctx = {rand:createRng(1), last:new Map(), slateText:null};
  const st = (day, stand) => ({...base, day, price:1.5, history:[], slate:true, equipment:{...base.equipment, stand}, order:{lemonsKg:3, sugarKg:1, iceKg:4, cups100:1}});
  for (const d of [1, 2, 3]) planDay(d, st(d, 0), null, [], ctx); // jour 3 : réplique du calendrier
  assert.match(planDay(4, st(4, 2), null, [], ctx).items.find((i) => i.n === 72).say[0], /^Oh, le beau stand/);
  assert.match(planDay(5, st(5, 5), null, [], ctx).items.find((i) => i.n === 72).say[0], /^Un triporteur/);
  assert.doesNotMatch(planDay(6, st(6, 5), null, [], ctx).items.find((i) => i.n === 72).say[0], /triporteur/);
});

test('n° 110 : replanifier le jour garde le changement de prix ; pas de plan rapproché après un rechargement', () => {
  const {base} = summer10();
  const ctx = {rand:createRng(1), last:new Map(), slateText:null};
  const st = (day, price, history = []) => ({...base, day, price, history, slate:true});
  planDay(1, st(1, 1.5), null, [], ctx);
  assert.ok(planDay(2, st(2, 2), null, [], ctx).items.some((i) => i.n === 110));
  assert.ok(planDay(2, st(2, 2), null, [], ctx).items.some((i) => i.n === 110), 'replanification');
  // rechargement : ctx neuf, ardoise de la veille inconnue : pas de n° 110 tiré du bilan
  const fresh = {rand:createRng(1), last:new Map(), slateText:null};
  const hist = [{day:1, revenue:45, glassesSold:30, deliveryMinute:0}];
  assert.ok(!planDay(2, st(2, 2, hist), null, [], fresh).items.some((i) => i.n === 110));
  assert.ok(!planDay(2, st(2, 1.5, hist), null, [], {rand:createRng(1), last:new Map(), slateText:null}).items.some((i) => i.n === 110));
});

test('plans rapprochés : minute de déclenchement connue (maire, n° 110)', () => {
  const [d1] = runSummer(1);
  const maire = d1.items.find((i) => i.kind === 'maire');
  assert.ok(maire.zoomAt > maire.t && maire.zoomAt < maire.t + maire.dur);
  for (const d of runSummer(6)) for (const i of d.items.filter((x) => x.n === 110)) assert.equal(i.zoomAt, i.t);
});

// ---------- B1 : Jour spécial, affiche de l'événement, livraison de dépannage, coupure ----------

test('ardoise du Jour spécial : textes de la veille et du jour, 2 lignes au plus', () => {
  const plainText = (s) => s.replace(/~/g, '');
  const eve = slateText(1.5, 'eve'), day = slateText(1.5, 'special'), normal = slateText(1.5);
  assert.equal(normal, '1,50 €');
  assert.equal(plainText(eve).replace('\n', ' '), 'Demain : Jour spécial, −30 % !');
  assert.match(day, /~1,50 €~/);          // prix barré
  assert.match(day, /1,05 €$/);           // prix bradé, en gros
  for (const s of [eve, day]) {
    const lines = s.split('\n');
    assert.ok(lines.length <= 2, s);
    for (const l of lines) assert.ok(plainText(l).length <= BUBBLE_MAX, l);
  }
});

const daySetup = (seed, day, extra = {}) => {
  const {base} = summer10();
  return {...base, seed, day, price:2, history:[], slate:true, reputation:60,
    stock:{lemons:[{kg:20, day}], sugarKg:5, iceKg:5, cups:300, luxe:0}, order:{lemonsKg:3, sugarKg:1, iceKg:4, cups100:1}, ...extra};
};

test('Jour spécial : ardoise réécrite le matin, banderole sur le stand', () => {
  const ctx = {rand:createRng(1), last:new Map(), slateText:null};
  planDay(9, daySetup(7, 9), null, [], ctx);
  const st = daySetup(7, 10, {specialDays:[10]});
  const items = planDay(10, st, null, simulateDay(st, {deliveryMinute:0}).timeline, ctx).items;
  const z = items.find((i) => i.n === 110);
  assert.equal(z.text, slateText(2, 'special'));
  assert.ok(items.some((i) => i.kind === 'banner' && i.t === 0 && i.dur >= 720));
  // jour ordinaire : pas de banderole
  assert.ok(!planDay(11, daySetup(7, 11), null, [], ctx).items.some((i) => i.kind === 'banner'));
});

test('affiche de l\'événement du jour sur un réverbère', () => {
  for (const seed of [1, 2, 3]) {
    const ev = summerEvents(seed);
    const greve = ev.find((e) => e.id === 'greve').day;
    const ctx = {rand:createRng(1), last:new Map(), slateText:null};
    const poster = planDay(greve, daySetup(seed, greve), null, [], ctx).items.find((i) => i.kind === 'poster');
    assert.equal(poster.text, 'Grève du train');
    assert.ok(poster.t === 0 && poster.dur >= 720);
    // incident sans annonce, hausse des citrons (affaire du primeur) : pas d'affiche
    for (const id of ['voilier', 'hausse']) {
      const d = ev.find((e) => e.id === id).day;
      const items = planDay(d, daySetup(seed, d), null, [], {rand:createRng(1), last:new Map(), slateText:null}).items;
      assert.ok(!items.some((i) => i.kind === 'poster' && eventsOn(seed, d).every((e) => e.label !== i.text)), id);
      assert.ok(!items.some((i) => i.kind === 'poster' && i.text === ev.find((e) => e.id === id).label), id);
    }
  }
});

test('livraison de dépannage : la camionnette du grossiste et son livreur', () => {
  for (const seed of [1, 2, 3]) {
    const d = summerEvents(seed).find((e) => e.id === 'primeur').day;
    const ctx = {rand:createRng(1), last:new Map(), slateText:null};
    const st = daySetup(seed, d);
    const r72 = planDay(d, st, null, simulateDay(st, {deliveryMinute:45}).timeline, ctx).items.find((i) => i.n === 72);
    assert.equal(r72.by, 'grossiste');
    assert.deepEqual(r72.say, ['Je remplace le primeur aujourd\'hui !']);
    assert.equal(r72.t, 45);
    // le lendemain, M. Ranvel revient, sans réplique de retard
    const st2 = daySetup(seed, d + 1, {history:Array.from({length:d}, (_, i) => ({day:i + 1, deliveryMinute:i + 1 === d ? 45 : 0}))});
    const next = planDay(d + 1, st2, null, simulateDay(st2, {deliveryMinute:0}).timeline, ctx).items.find((i) => i.n === 72);
    assert.notEqual(next.by, 'grossiste');
    assert.doesNotMatch(next.say[0], /retard/);
  }
});

test('coupure d\'électricité : Camille prévient, espèces seulement (avec le TPE)', () => {
  const seed = 2, e = summerEvents(seed).find((x) => x.id === 'coupure');
  const ctx = {rand:createRng(1), last:new Map(), slateText:null};
  const withTpe = daySetup(seed, e.day, {equipment:{stand:1, press:'main', caisse:false, tpe:true, phone:false}});
  const it = planDay(e.day, withTpe, null, [], ctx).items.find((i) => i.n === 243);
  assert.equal(it.t, e.cut.from);
  assert.ok(allTexts().includes(it.text));
  assert.ok(!planDay(e.day, daySetup(seed, e.day), null, [], ctx).items.some((i) => i.n === 243), 'sans TPE, rien à dire');
});

// ---------- jours gris (n° 258 à 266) ----------
const greyCtx = () => ({rand:createRng(5), last:new Map(), slateText:null});
function greyDay(slots, extra = {}) {
  const {base, bigStock} = summer10();
  const state = {...base, day:12, price:1.5, history:[], slate:true, stock:{...bigStock, lemons:[{kg:40, day:12}]}, order:{lemonsKg:2, sugarKg:1, iceKg:0, cups100:1}};
  state.weather = state.weather.map((w, i) => (i === 11 ? {...w, slots} : w));
  const {timeline} = simulateDay(state, {deliveryMinute:0, ...extra});
  return {state, timeline};
}

test('jour de pluie : flaques et enfant (258), comptes de Camille (263), plus de vue chez les voisins (fenêtres d’en face retirées)', () => {
  const {state, timeline} = greyDay([rainy, rainy, rainy]);
  const items = planDay(12, state, null, timeline, greyCtx()).items;
  assert.ok(items.some((i) => i.n === 258));
  assert.ok(items.some((i) => i.n === 263));
  const v = items.filter((i) => i.kind === 'vignette');
  assert.equal(v.length, 0, 'pas de vue chez les voisins');
  for (let k = 1; k < v.length; k++) assert.ok(v[k].t >= v[k - 1].t + v[k - 1].dur, 'une fenêtre à la fois');
});

test('jour froid sans pluie : pas de vue chez les voisins, ni flaques ni comptes sous la pluie', () => {
  const {state, timeline} = greyDay([sunny(15), sunny(16), sunny(15)]);
  const items = planDay(12, state, null, timeline, greyCtx()).items;
  assert.ok(!items.some((i) => i.kind === 'vignette'));
  assert.ok(!items.some((i) => i.n === 258 || i.n === 263));
});

test('beau jour : aucune animation de jour gris', () => {
  const {state, timeline} = greyDay([sunny(24), sunny(27), sunny(25)]);
  const items = planDay(12, state, null, timeline, greyCtx()).items;
  assert.ok(!items.some((i) => i.n >= 258 && i.n <= 266));
});

test('stand fermé : les passants repartent avec une bulle', () => {
  const {state, timeline} = greyDay([sunny(24), sunny(27), sunny(25)], {closed:[{from:60, to:400}]});
  const r = planDay(12, state, null, timeline, greyCtx());
  const away = r.timeline.filter((e) => e.type === 'leave' && e.reason === 'away');
  assert.ok(away.length > 0);
  assert.ok(away.every((e) => typeof e.say === 'string' && e.say.length > 0));
});

test('visites des voisins (clients fidèles, famille du morpion) : bulle de la famille', () => {
  const {state, timeline} = greyDay([sunny(24), sunny(27), sunny(25)], {visits:[{t:300, qty:4, who:'scrooble'}, {t:200, qty:3, who:'morpion'}]});
  const items = planDay(12, state, null, timeline, greyCtx()).items.filter((i) => i.kind === 'who');
  assert.deepEqual(items.map((i) => i.who).sort(), ['morpion', 'scrooble']);
  for (const i of items) for (const l of bubbleLines(i.text)) assert.ok(l.length <= BUBBLE_MAX, i.text);
});
