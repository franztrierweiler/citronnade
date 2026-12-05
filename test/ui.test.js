import { test } from 'node:test';
import assert from 'node:assert/strict';
import { euros, kgText, lowStock, priceControls, breakEven, stockAt, liveDay, slotAt } from '../src/ui/hud.js';
import { tomorrowPrices, stepQty, eveningCost, applyEvening, catalog, coverText, helpLines, prepareMax, specialChoice, specialLine } from '../src/ui/panels.js';
import { quantityText } from '../src/sim/advisor.js';
import { franzLines } from '../src/ui/phone.js';
import { initialState, placeOrder, buy, buyAd } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { orderCost } from '../src/sim/economy.js';

const NB = ' ';

test('euros : virgule française, espace insécable, milliers', () => {
  assert.equal(euros(1.5), `1,50${NB}€`);
  assert.equal(euros(0.1 + 0.2), `0,30${NB}€`);
  assert.equal(euros(86.4, 0), `86${NB}€`);
  assert.equal(euros(3245.1), `3 245,10${NB}€`);
  assert.equal(euros(-3.2), `−3,20${NB}€`);
  assert.equal(euros(-0.001), `0,00${NB}€`);
});

test('kgText : une décimale, sans ,0', () => {
  assert.equal(kgText(3.5), `3,5${NB}kg`);
  assert.equal(kgText(4), `4${NB}kg`);
  assert.equal(kgText(0.04), `0${NB}kg`);
  assert.equal(kgText(1.96), `2${NB}kg`);
});

test('lowStock : moins de 10 verres, glace < 1 kg au-dessus de 26 °C', () => {
  const ok = { lemons: [{ kg: 0.25, day: 1 }], sugarKg: 0.1, iceKg: 0.5, cups: 10, luxe: 0 };
  assert.deepEqual(lowStock(ok, 'main', 26), { lemons: false, sugar: false, cups: false, ice: false });
  const low = { lemons: [{ kg: 0.2, day: 1 }], sugarKg: 0.09, iceKg: 0.9, cups: 9, luxe: 0 };
  assert.deepEqual(lowStock(low, 'main', 27), { lemons: true, sugar: true, cups: true, ice: true });
  // verres de luxe : les gobelets ne comptent plus ; presse à colonne : 48 verres par kg
  assert.equal(lowStock({ ...low, luxe: 30 }, 'main', 20).cups, false);
  assert.equal(lowStock({ ...low, lemons: [{ kg: 0.2, day: 1 }] }, 'colonne', 20).lemons, true);
  assert.equal(lowStock({ ...low, lemons: [{ kg: 0.21, day: 1 }] }, 'colonne', 20).lemons, false);
});

test('priceControls : + coupé à 6,00 €, − coupé à 0,50 €, centimes flottants', () => {
  assert.deepEqual(priceControls(6), { plus: false, minus: true, text: `6,00${NB}€`, was: null });
  assert.deepEqual(priceControls(0.5), { plus: true, minus: false, text: `0,50${NB}€`, was: null });
  assert.deepEqual(priceControls(0.1 * 3 + 0.2 + 5.5), { plus: false, minus: true, text: `6,00${NB}€`, was: null }); // 6,0000000001
  assert.deepEqual(priceControls(0.49999999), { plus: true, minus: false, text: `0,50${NB}€`, was: null });
  assert.deepEqual(priceControls(1.5), { plus: true, minus: true, text: `1,50${NB}€`, was: null });
  assert.deepEqual(priceControls(NaN), { plus: true, minus: true, text: `1,50${NB}€`, was: null });
});

test('breakEven : part remplie, franchi', () => {
  assert.deepEqual(breakEven(12, 24), { ratio: 0.5, passed: false });
  assert.deepEqual(breakEven(30, 24), { ratio: 1, passed: true });
  assert.deepEqual(breakEven(0, 0), { ratio: 1, passed: true });
});

test('slotAt : tranches 9–13, 13–17, 17–21 h', () => {
  assert.equal(slotAt(0), 0); assert.equal(slotAt(239), 0); assert.equal(slotAt(240), 1); assert.equal(slotAt(480), 2); assert.equal(slotAt(800), 2);
});

// Matin du jour 4, chaud, commande livrée en retard : stockAt doit rejouer exactement la simulation.
function morning(deliveryMinute) {
  const s = initialState(7);
  const hot = { temp: 30, rain: false };
  s.weather[3] = { ...s.weather[3], slots: [hot, { temp: 33, rain: false }, hot] };
  const state = { ...s, day: 4, price: 1.8, stock: { lemons: [{ kg: 0.6, day: 3 }], sugarKg: 0.5, iceKg: 2, cups: 40, luxe: 0 },
    order: { lemonsKg: 3, sugarKg: 1, iceKg: 5, cups100: 1 }, equipment: { ...s.equipment, tpe: true, phone: true } };
  return { state, ...simulateDay(state, { deliveryMinute }) };
}

test('stockAt(720) = stock de fin de simulation, livraison à l’heure ou en retard', () => {
  for (const dm of [0, 95]) {
    const { state, timeline, stock } = morning(dm);
    assert.deepEqual(stockAt(state, timeline, 720), stock);
  }
});

test('stockAt : avant la livraison tardive, la commande n’est pas là', () => {
  const { state, timeline } = morning(95);
  assert.equal(stockAt(state, timeline, 94).cups <= 40, true);
  assert.equal(stockAt(state, timeline, 95).cups > 100, true);
});

test('liveDay : coûts et point mort en direct, exacts le soir, avec publicité', () => {
  for (const dm of [0, 95]) {
    const { state: s0 } = morning(dm);
    const state = { ...s0, ads: [{ type: 'tracts100', day: 4, eff: 1 }, { type: 'affiches', day: 2, eff: 1 }] };
    const { report, timeline } = simulateDay(state, { deliveryMinute: dm });
    const end = liveDay(state, report, timeline, 720);
    assert.deepEqual(end.report.costs, report.costs);
    assert.equal(end.report.breakEvenGlasses, report.breakEvenGlasses);
    const mid = liveDay(state, report, timeline, 300);
    assert.equal(mid.report.costs.goods < report.costs.goods, true);
    assert.equal(mid.report.costs.total < report.costs.total, true);
    assert.equal(mid.report.costs.ads, 10); // publicité du jour seulement
    assert.equal(mid.report.breakEvenGlasses, Math.ceil(mid.report.costs.total / state.price - 1e-9));
  }
});

test('liveDay : chiffres cumulés jusqu’à la minute, exacts le soir', () => {
  const { state, timeline, report } = morning(0);
  const end = liveDay(state, report, timeline, 720);
  assert.equal(end.report.revenue, report.revenue);
  assert.equal(end.report.glassesSold, report.glassesSold);
  assert.equal(end.report.tips, report.tips);
  assert.equal(end.report.fees, report.fees);
  assert.deepEqual(end.report.lostReasons, report.lostReasons);
  assert.equal(end.report.clientsLost, report.clientsLost);
  assert.equal(end.money, Math.round((state.money + report.revenue + report.tips - report.fees) * 100) / 100);
  const p = end.report.payments;
  assert.equal(Math.round((p.cash + p.card + p.phone) * 100) / 100, report.revenue);
  const mid = liveDay(state, report, timeline, 300);
  const sold = timeline.filter((e) => e.type === 'buy' && e.t <= 300).reduce((s, e) => s + e.qty, 0);
  const hour = timeline.filter((e) => e.type === 'buy' && e.t > 240 && e.t <= 300).reduce((s, e) => s + e.qty, 0);
  assert.equal(mid.report.glassesSold, sold);
  assert.equal(mid.report.lastHour, hour);
  assert.equal(mid.report.perWorkHour, Math.round(sold * 60 / 300));
  const off = liveDay(state, report, timeline, 300, [{from:0, to:25}, {from:120, to:180}, {from:150, to:200}]); // fermetures chevauchées
  assert.equal(off.report.perWorkHour, Math.round(sold * 60 / (300 - 25 - 80)));
  assert.equal(liveDay(state, report, timeline, -5).report.glassesSold, 0);
});

const evening = () => {
  const s = initialState(3);
  return { ...s, day: 6, money: 40 };
};

test('tomorrowPrices : mêmes prix que placeOrder', () => {
  const s = evening();
  const order = { lemonsKg: 2, sugarKg: 1, iceKg: 3, cups100: 1 };
  const r = placeOrder(s, order);
  assert.equal(r.ok, true);
  assert.equal(Math.round((s.money - orderCost(order, tomorrowPrices(s))) * 100) / 100, r.state.money);
});

test('stepQty : bornes 0 et 99, entiers', () => {
  const o = { lemonsKg: 0, sugarKg: 1, iceKg: 0, cups100: 0 };
  assert.equal(stepQty(o, 'lemonsKg', -1).lemonsKg, 0);
  assert.equal(stepQty(o, 'sugarKg', 1).sugarKg, 2);
  assert.equal(stepQty({ ...o, iceKg: 99 }, 'iceKg', 1).iceKg, 99);
  assert.equal(o.sugarKg, 1); // pas de mutation
});

test('eveningCost : total, argent restant, commande déjà payée remboursée', () => {
  const s = evening();
  const p = tomorrowPrices(s);
  const sel = { order: { lemonsKg: 2, sugarKg: 1, iceKg: 0, cups100: 1 }, purchases: ['manivelle'], ads: ['tracts100'] };
  const c = eveningCost(s, sel);
  const oc = orderCost(sel.order, p);
  assert.equal(c.order, oc);
  assert.equal(c.items, 15);
  assert.equal(c.ads, 10);
  assert.equal(c.total, Math.round((oc + 25) * 100) / 100);
  assert.equal(c.remaining, Math.round((40 - oc - 25) * 100) / 100);
  // une commande déjà passée ce soir est rendue avant la nouvelle
  const paid = placeOrder(s, { lemonsKg: 3, sugarKg: 0, iceKg: 0, cups100: 0 }).state;
  assert.equal(eveningCost(paid, sel).remaining, c.remaining);
});

test('applyEvening : refus si le total dépasse l’argent, argent jamais négatif', () => {
  const s = evening();
  const sel = { order: { lemonsKg: 5, sugarKg: 2, iceKg: 5, cups100: 1 }, purchases: ['stand1'], ads: [] };
  assert.equal(eveningCost(s, sel).remaining < 0, true);
  const r = applyEvening(s, sel);
  assert.equal(r.ok, false);
  assert.equal(r.state, s);
  const fine = { order: { lemonsKg: 2, sugarKg: 1, iceKg: 2, cups100: 0 }, purchases: ['manivelle'], ads: ['tracts100'] };
  const g = applyEvening(s, fine);
  assert.equal(g.ok, true);
  let ref = placeOrder(s, fine.order).state;
  ref = buy(ref, 'manivelle').state;
  ref = buyAd(ref, 'tracts100').state;
  assert.deepEqual(g.state, ref);
  assert.equal(g.state.money >= 0, true);
  assert.equal(g.state.money, eveningCost(s, fine).remaining);
});

test('catalog : stand suivant seulement, presses meilleures, achats choisis comptés', () => {
  const s = { ...evening(), money: 1000 };
  const ids = (list) => list.map((r) => r.id);
  const base = catalog(s, []);
  assert.deepEqual(ids(base), ['stand1', 'manivelle', 'colonne', 'luxe', 'caisse', 'tpe', 'phone', 'drone']);
  assert.equal(base[0].name, 'Table avec rallonges');
  assert.equal(base.every((r) => r.status === 'ok'), true);
  const after = catalog(s, ['stand1', 'colonne']);
  assert.deepEqual(ids(after), ['stand1', 'stand2', 'manivelle', 'colonne', 'luxe', 'caisse', 'tpe', 'phone', 'drone']);
  assert.equal(after.find((r) => r.id === 'stand1').status, 'pris');
  assert.equal(after.find((r) => r.id === 'manivelle').status, 'deja');
  // triporteur : presse électrique proposée
  const tri = { ...s, equipment: { ...s.equipment, stand: 5, press: 'colonne' } };
  assert.deepEqual(ids(catalog(tri, [])), ['electrique', 'luxe', 'caisse', 'tpe', 'phone', 'drone']);
  // équipement déjà acquis : absent
  const eq = { ...s, equipment: { ...s.equipment, caisse: true, tpe: true, phone: true } };
  assert.deepEqual(ids(catalog(eq, [])), ['stand1', 'manivelle', 'colonne', 'luxe', 'drone']);
});

test('prepareMax : verres prêts max du stand de demain', () => {
  const s = evening();
  assert.equal(prepareMax(s), 30);
  assert.equal(prepareMax({ ...s, pending: ['stand1'] }), 50);
});

test('coverText : titre du palier, chiffres en français, record', () => {
  const score = { revenue: 4120.5, profit: 3890, profitability: 0.944, title: "Entrepreneur de l'été" };
  const c = coverText(score, { profit: 2500 });
  assert.equal(c.title, "Entrepreneur de l'été");
  assert.deepEqual(c.lines, [`Recette de l’été (chiffre d’affaires) : 4 120,50${NB}€`, `Bénéfice : 3 890,00${NB}€`, 'Rentabilité : 94 %', 'Nouveau record !']);
  assert.equal(coverText(score, { profit: 5000 }).lines[3], `Record : 5 000${NB}€`);
  assert.equal(coverText(score, null).lines[3], 'Nouveau record !');
  assert.equal(coverText({ ...score, profit: 100, title: 'Jeune pousse de la digue' }, null).title, 'Jeune pousse de la digue');
  // parcours rapide : pas de ligne de record
  assert.deepEqual(coverText(score, null, false).lines, c.lines.slice(0, 3));
});

test('helpLines : aide dégressive, 3 lignes de 42 caractères au plus', () => {
  const s = evening();
  for (const day of [1, 2, 3, 4, 5, 6]) {
    const lines = helpLines({ ...s, day });
    assert.equal(lines.length <= 3, true);
    for (const l of lines) assert.equal(l.length <= 42, true, l);
  }
  assert.match(helpLines({ ...s, day: 1 })[0], /^Papi/);
  assert.deepEqual(helpLines({ ...s, day: 6 }), []);
  // niveau imposé par ctx.help
  assert.deepEqual(helpLines({ ...s, day: 1 }, null), []);
  assert.deepEqual(helpLines({ ...s, day: 8 }, 'conseils'), helpLines({ ...s, day: 3 }));
});

test('franzLines : 3 lignes au plus', () => {
  assert.deepEqual(franzLines(['a', 'b', 'c', 'd']), ['a', 'b', 'c']);
  assert.deepEqual(franzLines(['a']), ['a']);
});
test('liveDay : recette au prix de chaque vente (prix changé en cours de journée)', async () => {
  const { initialState } = await import('../src/sim/game.js');
  const { simulateDay } = await import('../src/sim/day.js');
  const hot = { slots: [{ temp: 28, rain: false }, { temp: 31, rain: false }, { temp: 27, rain: false }], bulletin: null };
  const s = { ...initialState(5), day: 6, slate: true, weather: Array(62).fill(hot), stock: { lemons: [{ kg: 20, day: 6 }], sugarKg: 10, iceKg: 20, cups: 1000, luxe: 0 } };
  const { report, timeline } = simulateDay(s, { deliveryMinute: 0, priceSchedule: [{ t: 300, price: 2.5 }] });
  const end = liveDay({ ...s, price: 2.5 }, report, timeline, 720);
  assert.equal(end.report.revenue, report.revenue);
  assert.equal(end.report.fees, report.fees);
});

// ---------- B2 : messages du soir de l'oncle Franz (défis, commentaire de la Business Intelligence) ----------
import { franzEveningNotes, CHART_EVERY } from '../src/ui/franz.js';
import { tierGauge } from '../src/sim/challenges.js';
import { dashTools, tierMiniHtml } from '../src/ui/hud.js';

const rap = (day, o = {}) => ({ day, revenue: 40, tips: 0, glassesSold: 30, reputationEnd: 50, ...o });
const avecH = (history, o = {}) => ({ ...initialState(1), history, ...o });

test('message de défi réussi : le défi passé à fait, une seule fois, 3 lignes de 42 caractères au plus', () => {
  const before = avecH([rap(1)]), after = avecH([rap(1), rap(2, { glassesSold: 104 })], { day: 3 });
  const notes = franzEveningNotes(before, after, { chart: () => null });
  assert.equal(notes.length, 1);
  assert.equal(notes[0].from, 'Oncle Franz');
  assert.equal(notes[0].kind, 'defi');
  assert.equal(notes[0].id, 'cent');
  assert.equal(notes[0].day, 2);
  assert.ok(notes[0].text.includes('80 verres dans la journée'));
  const lines = notes[0].text.split('\n');
  assert.ok(lines.length <= 3 && lines.every((l) => l.length <= 42));
  // déjà annoncé (palier qui redescend puis remonte, par exemple) : pas de second message
  const again = franzEveningNotes(before, { ...after, messages: [notes[0]] }, { chart: () => null });
  assert.deepEqual(again, []);
  // rien de neuf : aucun message
  assert.deepEqual(franzEveningNotes(after, after, { chart: () => null }), []);
});

test('commentaire BI au plus une fois par semaine', () => {
  const chart = () => 'Regarde : tes meilleurs jours sont les jours de grand soleil.';
  const at = (day, messages = []) => avecH(Array.from({ length: day }, (_, i) => rap(i + 1)), { day: day + 1, messages });
  const first = franzEveningNotes(at(3), at(4), { chart });
  assert.equal(first.length, 1);
  assert.equal(first[0].kind, 'bi');
  assert.equal(first[0].day, 4);
  const sent = [{ ...first[0] }];
  for (let d = 5; d < 4 + CHART_EVERY; d++) assert.deepEqual(franzEveningNotes(at(d - 1, sent), at(d, sent), { chart }), [], `jour ${d}`);
  assert.equal(franzEveningNotes(at(10, sent), at(4 + CHART_EVERY, sent), { chart }).length, 1);
  assert.equal(CHART_EVERY, 7);
  // pas de commentaire possible (pas assez de jours) : rien
  assert.deepEqual(franzEveningNotes(at(3), at(4), { chart: () => null }), []);
});

test('commentaire BI par défaut : calculé sur la série de l\'été, sans exception sur un été court', () => {
  assert.deepEqual(franzEveningNotes(avecH([]), avecH([rap(1, { costs: { total: 12 }, clientsLost: 0 })], { day: 2 })), []);
});

test('barre dépliée : boutons Carnet et Business Intelligence', () => {
  const h = dashTools();
  assert.ok(h.includes('data-tool="carnet"') && h.includes('>Carnet<'));
  assert.ok(h.includes('data-tool="bi"') && h.includes('>Business Intelligence<'));
});

test('jauge du palier sous la barre repliée : titre, part remplie', () => {
  const s = avecH([rap(1)], { money: 2850 });
  const g = tierGauge(s);
  const h = tierMiniHtml(g);
  assert.ok(h.includes(g.title));
  assert.ok(h.includes(`width:${Math.round(100 * g.ratio)}%`));
});

// ---------- B1 : Jour spécial, quantités du conseil, bilan comparé ----------

test('applyEvening : Jour spécial choisi seulement si toute la soirée passe', () => {
  const s = evening();
  const ok = applyEvening(s, { order: { lemonsKg: 2, sugarKg: 0, iceKg: 0, cups100: 0 }, purchases: [], ads: [], special: true });
  assert.deepEqual(ok.state.specialDays, [7]);
  const off = applyEvening(ok.state, { order: { lemonsKg: 2, sugarKg: 0, iceKg: 0, cups100: 0 }, purchases: [], ads: [], special: false });
  assert.deepEqual(off.state.specialDays, []);
  const refused = applyEvening(s, { order: { lemonsKg: 50, sugarKg: 0, iceKg: 0, cups100: 0 }, purchases: [], ads: [], special: true });
  assert.equal(refused.ok, false);
  assert.deepEqual(refused.state.specialDays, [], 'jamais à moitié');
  assert.deepEqual(applyEvening(s, { order: { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 }, purchases: [], ads: [] }).state.specialDays, []);
});

test('specialChoice : case du Jour spécial et avertissement si le bonus de la semaine est pris', () => {
  const s = evening(); // jour 6 (mardi 6 juillet) : demain mercredi 7
  assert.deepEqual(specialChoice(s), { checked: false, warning: '' });
  const taken = { ...s, specialDays: [5] }; // lundi 5 juillet, même semaine
  assert.match(specialChoice(taken).warning, /déjà/i);
  assert.equal(specialChoice({ ...s, specialDays: [7] }).checked, true);
  assert.equal(specialChoice({ ...s, specialDays: [7] }).warning, '');
});

test('quantités du conseil sur une ligne, à côté du bouton', () => {
  assert.equal(quantityText({ lemonsKg: 4, sugarKg: 1, iceKg: 5, cups100: 2 }), '4 kg citrons · 1 kg sucre · 5 kg glace · 200 gobelets');
  assert.equal(quantityText({ lemonsKg: 0, sugarKg: 0, iceKg: 3, cups100: 0 }), '3 kg glace');
  assert.equal(quantityText({ lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 }), 'rien à commander');
});

test('bilan du Jour spécial : bénéfice comparé à un jour comparable', () => {
  assert.equal(specialLine({ special: false }, null), '');
  assert.match(specialLine({ special: true }, null), /pas encore de jour comparable/);
  const l = specialLine({ special: true }, { special: 42, reference: 35.5, delta: 6.5, referenceDay: 12 });
  assert.match(l, /42,00/); assert.match(l, /35,50/); assert.match(l, /12 juillet/); assert.match(l, /\+6,50/);
  assert.match(specialLine({ special: true }, { special: 20, reference: 30, delta: -10, referenceDay: 40 }), /−10,00|-10,00/);
});

test('citrons comptés : nombre dans la barre, nombre et masse ailleurs', async () => {
  const { lemonCount, lemonText } = await import('../src/ui/hud.js');
  assert.equal(lemonCount(2), 16);
  assert.equal(lemonCount(2.5), 20);
  assert.match(lemonText(2.5), /^20\scitrons · 2,5\skg$/u);
  assert.match(lemonText(0.1), /^1\scitron · /u);
});

test('petite ardoise un Jour spécial : prix barré et prix bradé', () => {
  const pc = priceControls(1.5, true);
  assert.equal(pc.was, euros(1.5));
  assert.equal(pc.text, euros(1.05));
  assert.equal(priceControls(1.5).was, null);
  assert.equal(priceControls(1.5).text, euros(1.5));
});

test('« Reprendre ces quantités » seulement si la commande conseillée n\'est pas nulle', async () => {
  const { hasOrder } = await import('../src/sim/advisor.js');
  assert.equal(hasOrder({ lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 }), false);
  assert.equal(hasOrder({ lemonsKg: 0, sugarKg: 1, iceKg: 0, cups100: 0 }), true);
  assert.equal(hasOrder(null), false);
});

test('barre repliée : paliers de resserrement selon l’espace libre, avec hystérésis', async () => {
  const { nextFit, FIT_MAX } = await import('../src/ui/hud.js');
  let f = { level: 0, gains: [], before: null };
  assert.deepEqual(nextFit(f, 3), { level: 0, gains: [], before: null }); // place largement suffisante
  f = nextFit(f, -1.2); // chevauchement : on resserre
  assert.equal(f.level, 1);
  f = nextFit(f, 0.1); // gain mesuré 1,3 em, encore trop juste : palier suivant
  assert.equal(f.level, 2);
  assert.ok(Math.abs(f.gains[0] - 1.3) < 1e-9);
  f = nextFit(f, 2); // gain 1,9 em, assez de place : on reste
  assert.equal(f.level, 2);
  assert.equal(f.before, null);
  assert.equal(nextFit(f, 2.5).level, 2); // 2,5 − 1,9 = 0,6 < 0,8 : pas de retour (pas d'oscillation)
  assert.equal(nextFit(f, 2.8).level, 1); // 2,8 − 1,9 = 0,9 : retour au palier 1
  let g = { level: FIT_MAX, gains: [1, 1, 1], before: null };
  assert.equal(nextFit(g, -3).level, FIT_MAX); // plafond
});

test('barre repliée : gobelets de luxe sans libellé', async () => {
  const { cupsShort } = await import('../src/ui/hud.js');
  assert.deepEqual(cupsShort({ cups: 120, luxe: 49 }), { text: '49', luxe: true });
  assert.deepEqual(cupsShort({ cups: 120, luxe: 0 }), { text: '120', luxe: false });
});

test('heures de travail : fermetures retirées, moyenne nulle avant un quart d\'heure', async () => {
  const { workedMinutes, perWorkHour } = await import('../src/ui/hud.js');
  assert.equal(workedMinutes(60, [{from:0, to:25}]), 35);
  assert.equal(workedMinutes(60, [{from:0, to:25}, {from:10, to:30}, {from:200, to:260}]), 30);
  assert.equal(workedMinutes(20, [{from:0, to:25}]), 0);
  assert.equal(perWorkHour(10, 10), 0);
  assert.equal(perWorkHour(30, 90), 20);
});
