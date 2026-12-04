import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initialState, placeOrder, buy, buyAd, stepPrice, deliveryMinuteFor, startDay, endDay,
  checkBankruptcy, finalScore, newSummer, ZERO_ORDER,
} from '../src/sim/game.js';
import { glassesPossible } from '../src/sim/stock.js';
import { simulateDay } from '../src/sim/day.js';
import { supplierPrices, orderCost } from '../src/sim/economy.js';
import { deliveryByFor } from '../src/sim/events.js';

const empty = { lemons: [], sugarKg: 0, iceKg: 0, cups: 0, luxe: 0 };

test('état initial', () => { const s=initialState(1); assert.equal(s.money,50); assert.equal(s.stock.iceKg,3); assert.equal(s.slate,false); assert.equal(glassesPossible(s.stock,'main'),50); });
test('argent jamais négatif en cumulant commande, achat et publicité', () => { let s=initialState(1);
  s=placeOrder(s,{lemonsKg:5,sugarKg:1,iceKg:5,cups100:1}).state; const b=buy(s,'stand1'); const a=buyAd(b.state,'sandwich');
  assert.equal(a.ok,false); assert.ok(a.state.money>=0); });
test('achat livré le lendemain', () => { let s={...initialState(1), money:100}; s=buy(s,'stand1').state; assert.equal(s.equipment.stand,0); s=startDay({...s, day:2}); assert.equal(s.equipment.stand,1); });
test('prix aux bornes, multiples de 0,10', () => { let s=initialState(1); for(let i=0;i<80;i++) s=stepPrice(s,+1); assert.equal(s.price,6);
  for(let i=0;i<80;i++) s=stepPrice(s,-1); assert.equal(s.price,0.5); s=stepPrice(s,+1); assert.equal(s.price,0.6); });
test('fin après le jour 62', () => { let s={...initialState(1), day:62}; s=endDay(s, simulateDay(s,{deliveryMinute:0})); assert.equal(s.over,'finished'); assert.equal(s.day,62); });
test('faillite expliquée', () => { const b=checkBankruptcy({...initialState(1), money:0, stock:empty}); assert.equal(b.bankrupt,true); assert.ok(b.reasons.length>=1); });
test('score et titres', () => { const s={...initialState(1), money:3000, equipmentValue:2000, gifts:100, history:[{revenue:4000}]};
  const f=finalScore(s); assert.equal(f.profit, 3000+1000-50-100); assert.equal(f.title, 'Entrepreneur de l\'été'); });
test('nouvel été', () => assert.notDeepEqual(newSummer(initialState(1)).weather, initialState(1).weather));

test('commande au prix du lendemain, remplaçable dans la soirée', () => {
  const s = initialState(3);
  const prices = supplierPrices(3, 2, s.weather[1].bulletin.pressure === 'hausse');
  const o1 = { lemonsKg: 2, sugarKg: 1, iceKg: 0, cups100: 1 };
  const o2 = { lemonsKg: 1, sugarKg: 0, iceKg: 2, cups100: 0 };
  const a = placeOrder(s, o1);
  assert.equal(a.ok, true);
  assert.ok(Math.abs(a.state.money - (50 - orderCost(o1, prices))) < 1e-9);
  const b = placeOrder(a.state, o2);
  assert.ok(Math.abs(b.state.money - (50 - orderCost(o2, prices))) < 1e-9);
  assert.deepEqual(b.state.order, o2);
  const c = placeOrder(b.state, { lemonsKg: 100, sugarKg: 0, iceKg: 0, cups100: 0 });
  assert.equal(c.ok, false);
  assert.equal(c.reason, 'argent');
  assert.equal(c.state, b.state);
});

test('commande et achat du soir conservés par endDay', () => {
  let s = { ...initialState(4), money: 100 };
  const result = simulateDay(s, { deliveryMinute: 0 });
  s = { ...s, order: ZERO_ORDER }; // la boucle vide la commande livrée
  s = placeOrder(s, { lemonsKg: 2, sugarKg: 1, iceKg: 0, cups100: 1 }).state;
  s = buy(s, 'stand1').state;
  const spent = 100 - s.money;
  assert.ok(spent > 40);
  const e = endDay(s, result);
  const r = result.report;
  assert.ok(Math.abs(e.money - e.gifts - (100 - spent + r.revenue + r.tips - r.fees)) < 1e-6);
  assert.deepEqual(e.order, { lemonsKg: 2, sugarKg: 1, iceKg: 0, cups100: 1 });
  assert.deepEqual(e.pending, ['stand1']);
  assert.equal(e.day, 2);
  assert.equal(e.slate, true);
  assert.equal(e.stock.iceKg, 0);
  assert.equal(e.history.length, 1);
  assert.ok(e.history[0].wasted.iceKg >= result.stock.iceKg);
});

test('publicité : rang dégressif, pour le lendemain', () => {
  let s = { ...initialState(1), money: 100 };
  s = buyAd(s, 'tracts100').state;
  s = buyAd(s, 'tracts100').state;
  assert.deepEqual(s.ads.map((a) => [a.day, a.eff]), [[2, 1], [2, 0.7]]);
  assert.equal(s.money, 80);
});

test('livraison tardive : 0 ou 60–180, déterministe (hors jour de dépannage, voir events.test.js)', () => {
  let late = 0;
  for (let seed = 1; seed <= 200; seed++) for (let day = 1; day <= 62; day++) {
    if (deliveryByFor({ seed, day }) === 'grossiste') continue;
    const m = deliveryMinuteFor({ seed, day });
    assert.ok(m === 0 || (m >= 60 && m <= 180));
    if (m > 0) late++;
  }
  assert.ok(late > 300 && late < 950); // ≈ 5 % de 12 400
  assert.equal(deliveryMinuteFor({ seed: 9, day: 5 }), deliveryMinuteFor({ seed: 9, day: 5 }));
});

test('dons : 4 à 6 dans l\'été, 10 à 30 €', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let s = initialState(seed);
    const base = simulateDay(s, { deliveryMinute: 0 });
    for (let d = 1; d <= 62; d++) {
      s = endDay({ ...s, money: 0 }, { ...base, report: { ...base.report, day: d, revenue: 0, tips: 0, fees: 0 } });
    }
    assert.ok(s.messages.length >= 4 && s.messages.length <= 6);
    for (const m of s.messages) {
      const amount = Number(m.text.match(/(\d+) €/)[1]);
      assert.ok(amount >= 10 && amount <= 30 && amount % 5 === 0);
      assert.ok(['Mamie', 'Papi', 'Oncle Franz'].includes(m.from));
    }
    assert.equal(s.over, 'finished');
  }
});

test('pas de faillite si un verre est possible ou rachetable', () => {
  assert.equal(checkBankruptcy(initialState(1)).bankrupt, false);
  assert.equal(checkBankruptcy({ ...initialState(1), stock: empty, money: 20 }).bankrupt, false);
  assert.equal(checkBankruptcy({ ...initialState(1), stock: empty, money: 0, order: { lemonsKg: 1, sugarKg: 1, iceKg: 0, cups100: 1 } }).bankrupt, false);
  assert.equal(checkBankruptcy({ ...initialState(1), stock: empty, money: 0, over: 'finished' }).bankrupt, false);
});

test('faillite : raisons tirées de l\'historique', () => {
  const day = (o) => ({ revenue: 10, tips: 0, glassesSold: 5, clientsLost: 0, lostReasons: { price: 0, stock: 0, wait: 0 },
    costs: { goods: 1, ads: 0, fees: 0, total: 1 }, breakEvenGlasses: 1, wasted: { glasses: 0, lemonsKg: 0, iceKg: 0, luxe: 0 }, ...o });
  const s = { ...initialState(1), money: 0, stock: empty, day: 4, equipmentValue: 100,
    history: [day({}), day({ wasted: { glasses: 0, lemonsKg: 6, iceKg: 0, luxe: 0 }, costs: { goods: 1, ads: 50, fees: 0, total: 51 }, breakEvenGlasses: 30 }),
      day({ clientsLost: 20, lostReasons: { price: 20, stock: 0, wait: 0 }, breakEvenGlasses: 30 })] };
  const b = checkBankruptcy(s);
  assert.equal(b.bankrupt, true);
  assert.deepEqual(b.reasons, [
    'Du stock perdu : verres pas frais, citrons abîmés, glace fondue',
    'Prix trop bas : le point mort n\'était pas atteint',
    'Prix trop élevé : beaucoup de clients sont repartis',
  ]);
  assert.deepEqual(checkBankruptcy({ ...s, history: [], equipmentValue: 0 }).reasons, ['La caisse est vide']);
});

test('titres par palier', () => {
  const t = (money) => finalScore({ ...initialState(1), money, history: [{ revenue: 100, tips: 0 }] }).title;
  assert.equal(t(2049), 'Jeune pousse de la digue');
  assert.equal(t(2050), 'Commerçant prometteur');
  assert.equal(t(5050), 'Le roi de la citronnade normande');
  assert.equal(finalScore({ ...initialState(1), history: [] }).profitability, 0);
});

test('achats du soir : le matériel en attente compte', () => {
  const s = { ...initialState(1), money: 5000 };
  const a = buy(s, 'stand1');
  assert.equal(buy(a.state, 'stand1').ok, false);
  assert.equal(buy(a.state, 'stand2').ok, true);
  const top = { ...s, equipment: { ...s.equipment, stand: 5 } };
  const e = buy(top, 'electrique');
  assert.equal(e.ok, true);
  assert.equal(buy(e.state, 'manivelle').ok, false);
  assert.equal(buy(buy(s, 'luxe').state, 'luxe').ok, true);
});

test('faillite : seuls les éléments manquants sont à racheter', () => {
  const noCups = { ...initialState(1), money: 6, stock: { lemons: [{ kg: 2, day: 1 }], sugarKg: 1, iceKg: 0, cups: 0, luxe: 0 } };
  assert.equal(checkBankruptcy(noCups).bankrupt, false);
  assert.equal(checkBankruptcy({ ...noCups, money: 2 }).bankrupt, true);
});

test('commande : quantités entières et positives seulement', () => {
  const s = initialState(1);
  const neg = placeOrder(s, { lemonsKg: -1, sugarKg: 0, iceKg: 0, cups100: 0 });
  assert.equal(neg.ok, false); assert.equal(neg.reason, 'quantite'); assert.equal(neg.state, s);
  const nan = placeOrder(s, { lemonsKg: 1, sugarKg: NaN, iceKg: 0, cups100: 0 });
  assert.equal(nan.ok, false); assert.equal(nan.reason, 'quantite');
  assert.equal(placeOrder(s, { lemonsKg: 1.5, sugarKg: 0, iceKg: 0, cups100: 0 }).reason, 'quantite');
});

test('prix : NaN ramené à 1,50 €, delta par son signe', () => {
  assert.equal(stepPrice({ ...initialState(1), price: NaN }, +1).price, 1.6);
  assert.equal(stepPrice(initialState(1), 5).price, 1.6);
  assert.equal(stepPrice(initialState(1), NaN).price, 1.5);
});

test('commande : +5 % chez le primeur si le bulletin généré de demain annonce la hausse', () => {
  const base = initialState(1);
  const day = base.weather.findIndex((w, i) => i >= 1 && w.bulletin.pressure === 'hausse');
  assert.ok(day >= 1, 'aucun bulletin en hausse dans l\'été');
  const s = { ...base, day, money: 500 };
  const o = { lemonsKg: 20, sugarKg: 0, iceKg: 0, cups100: 0 };
  const a = placeOrder(s, o);
  assert.ok(Math.abs(a.state.money - (500 - orderCost(o, supplierPrices(1, day + 1, true)))) < 1e-9);
  assert.notEqual(orderCost(o, supplierPrices(1, day + 1, true)), orderCost(o, supplierPrices(1, day + 1, false)));
});

test('report.bought : achats d’équipement du soir gardés dans le bilan du jour (repère de la BI)', () => {
  const s0 = { ...initialState(1), money: 500 };
  const s = buy(s0, 'tpe').state;
  const e = endDay(s, simulateDay(s, { deliveryMinute: 0 }));
  assert.deepEqual(e.history.at(-1).bought, ['tpe']);
  const e2 = endDay(s0, simulateDay(s0, { deliveryMinute: 0 }));
  assert.deepEqual(e2.history.at(-1).bought, []);
});
