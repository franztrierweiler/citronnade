import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, ZERO_ORDER, placeOrder, endDay } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { decideEvening, playSummer } from '../src/sim/strategies.js';
import { openDay, repriceDay, closeDay, liveView, planState, slateZoomer, priceStep, slateOpen, adviceRefusal, afterBankruptcy } from '../src/flow.js';
import { saveGame, loadDay } from '../src/save.js';
import { resimulate, eveningNews, suggestionContext, suggestionSteps } from '../src/flow.js';
import { summerEvents } from '../src/sim/events.js';
import { nextSuggestion } from '../src/sim/suggest.js';

const hot = { slots: [{ temp: 28, rain: false }, { temp: 31, rain: false }, { temp: 27, rain: false }], bulletin: null };
const day6 = () => ({ ...initialState(5), day: 6, slate: true, weather: Array(62).fill(hot),
  stock: { lemons: [{ kg: 3, day: 5 }], sugarKg: 2, iceKg: 0, cups: 200, luxe: 0 }, order: { lemonsKg: 4, sugarKg: 1, iceKg: 5, cups100: 1 } });

test('matin : commande livrée par la simulation puis remise à zéro', () => {
  const { day, state } = openDay(day6());
  assert.deepEqual(state.order, ZERO_ORDER);
  assert.deepEqual(day.morning.order, day6().order);
  assert.ok(day.result.timeline.some((e) => e.type === 'delivery'));
  // la commande du matin n'est plus remboursable par une nouvelle commande du soir
  const r = placeOrder(state, ZERO_ORDER);
  assert.equal(r.state.money, state.money);
});

test('prix changé à 12 h : journée resimulée, passé identique, prix gardé pour demain', () => {
  const { day, state } = openDay(day6());
  const r = repriceDay(day, state, +1, 180.4);
  assert.equal(r.state.price, 1.6);
  assert.deepEqual(r.day.schedule, [{ t: 181, price: 1.6 }]);
  const head = (d) => d.result.timeline.filter((e) => e.t < 181);
  assert.deepEqual(head(r.day), head(day));
  assert.ok(r.day.result.timeline.filter((e) => e.type === 'buy' && e.t >= 181).every((e) => e.price === 1.6));
  // deuxième changement plus tard : le premier reste, le prix suit
  const r2 = repriceDay(r.day, r.state, +1, 400);
  assert.deepEqual(r2.day.schedule, [{ t: 181, price: 1.6 }, { t: 401, price: 1.7 }]);
  assert.deepEqual(head(r2.day), head(day));
  // changements dans la même minute : le dernier gagne
  const r3 = repriceDay(r2.day, r2.state, -1, 400.7);
  assert.deepEqual(r3.day.schedule, [{ t: 181, price: 1.6 }, { t: 401, price: 1.6 }]);
  // le prix passe au lendemain
  const next = closeDay(r3.state, r3.day.result).state;
  assert.equal(next.price, 1.6);
  assert.equal(openDay(next).day.morning.price, 1.6);
});

test('prix à la borne : pas de resimulation', () => {
  const { day, state } = openDay({ ...day6(), price: 6 });
  const r = repriceDay(day, state, +1, 100);
  assert.equal(r.day, day);
  assert.equal(r.state.price, 6);
});

test('vue en direct : argent du soir, stock rejoué, recette au prix de chaque vente', () => {
  const { day, state } = openDay(day6());
  const r = repriceDay(day, state, +5, 200);
  const live = liveView(r.day, r.state, 720);
  assert.equal(live.report.revenue, r.day.result.report.revenue);
  assert.ok(Math.abs(live.state.money - (state.money + r.day.result.report.revenue + r.day.result.report.tips - r.day.result.report.fees)) < 0.011);
  // après les dépenses du soir, l'argent part de state.money
  const evening = { ...r.state, money: r.state.money - 10 };
  assert.ok(Math.abs(liveView(r.day, evening, 720).state.money - (live.state.money - 10)) < 1e-9);
  assert.equal(liveView(r.day, r.state, 0).report.glassesSold, 0);
  assert.equal(planState(r.day, r.state).price, r.state.price);
  assert.deepEqual(planState(r.day, r.state).order, day6().order); // n° 72 et 109 voient la commande livrée
});

test('soir : endDay puis faillite', () => {
  const { day, state } = openDay(day6());
  const c = closeDay(state, day.result);
  assert.deepEqual(c.state, endDay(state, day.result));
  assert.equal(c.bankrupt, false);
  const broke = { ...initialState(5), day: 6, money: 0, weather: Array(62).fill(hot), stock: { lemons: [], sugarKg: 0, iceKg: 0, cups: 0, luxe: 0 } };
  const o = openDay(broke);
  const b = closeDay(o.state, o.day.result);
  assert.equal(b.bankrupt, true);
  assert.equal(b.state.over, 'bankrupt');
  assert.ok(b.reasons.length >= 1);
});

test('parcours rapide : même été que le profil expert de l’outil', () => {
  for (const seed of [3, 11]) {
    let s = initialState(seed);
    for (;;) {
      const o = openDay(s);
      s = o.state;
      if (s.day < 62) s = decideEvening(s, o.day.result, 'expert').state;
      const c = closeDay(s, o.day.result);
      s = c.state;
      if (s.over) break;
    }
    const ref = playSummer(seed, 'expert').state;
    assert.equal(s.over, ref.over ?? 'finished');
    assert.equal(s.money, ref.money);
    assert.equal(s.history.length, ref.history.length);
  }
});

// minuteries simulées pour le plan rapproché de l'ardoise
const fakeTimers = () => {
  let next = 1; const live = new Map();
  return { setTimer: (f) => { live.set(next, f); return next++; }, clearTimer: (id) => live.delete(id),
    run() { const fs = [...live.values()]; live.clear(); fs.forEach((f) => f()); }, get size() { return live.size; } };
};

test('prix changé en cours de journée : un seul plan rapproché de l’ardoise, au dernier prix', () => {
  const t = fakeTimers(), zooms = [];
  const zoomer = slateZoomer((text) => zooms.push(text), t);
  let { day, state } = openDay(day6());
  for (const d of [1, 1, 1]) ({ day, state } = priceStep(day, state, d, 200, zoomer));
  assert.equal(zooms.length, 0, 'pas pendant les touchers');
  t.run();
  assert.deepEqual(zooms, ['1,80 €']);
  t.run();
  assert.equal(zooms.length, 1);
  // fermeture de l'ardoise : plan rapproché tout de suite ; prix inchangé (plafond) : rien
  ({ day, state } = priceStep(day, state, -1, 300, zoomer));
  zoomer.flush();
  assert.deepEqual(zooms, ['1,80 €', '1,70 €']);
  const top = { ...state, price: 6 };
  assert.equal(priceStep(day, top, 1, 310, zoomer).day, day);
  t.run(); zoomer.flush();
  assert.equal(zooms.length, 2);
});

test('ardoise du jour 1 : réglable une fois fini le plan rapproché du maire', () => {
  const s1 = { ...initialState(2), slate: false };
  const items = [{ n: 256, kind: 'maire', zoom: true, zoomAt: 340 }];
  assert.equal(slateOpen(s1, items, 200, false), false);
  assert.equal(slateOpen(s1, items, 340, true), false, 'pendant le plan rapproché');
  assert.equal(slateOpen(s1, items, 340, false), true);
  assert.equal(slateOpen({ ...s1, day: 2, slate: true }, [], 0, false), true);
});

test('conseil de Franz : refusé hors de la soirée du jour, et le dernier jour', () => {
  const s = { ...initialState(2), day: 20 };
  assert.equal(adviceRefusal(s, 20, 500), null);
  assert.match(adviceRefusal(s, 19, 500), /plus valable/);       // bouton de la veille
  assert.match(adviceRefusal(s, 20, 100), /plus valable/);       // pas encore la soirée
  assert.match(adviceRefusal(s, 20, 545), /Trop tard/);
  assert.match(adviceRefusal({ ...s, day: 62 }, 61, 100), /dernier jour/); // jour 62 : pas de commande pour le 63
  assert.match(adviceRefusal({ ...s, day: 62 }, 62, 500), /dernier jour/);
});

test('faillite : jour précédent repris, sinon nouvel été annoncé', () => {
  const m = new Map(), st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  const broke = { ...initialState(4), day: 10, over: 'bankrupt' };
  const none = afterBankruptcy('reload', broke, st);
  assert.equal(none.state.seed, 5);
  assert.equal(none.notice, 'Aucune journée sauvegardée à reprendre : nouvel été.');
  saveGame(st, { ...initialState(4), day: 6 });
  const back = afterBankruptcy('reload', broke, st);
  assert.equal(back.state.day, 6); assert.equal(back.notice, null);
  const restart = afterBankruptcy('restart', broke, st);
  assert.equal(restart.state.seed, 5); assert.equal(restart.notice, null);
  assert.equal(loadDay(st, 6), null, 'instantanés effacés pour le nouvel été');
});

// ---------- B1 : re-simulation cumulée, annonces du soir, suggestions ----------

test('resimulate cumule prix et visites', () => {
  const { day, state } = openDay(day6());
  const head = (d, t) => d.result.timeline.filter((e) => e.t < t);
  const a = resimulate(day, state, 100.5, { price: 1.8 });
  assert.equal(a.state.price, 1.8);
  assert.deepEqual(a.day.schedule, [{ t: 101, price: 1.8 }]);
  assert.deepEqual(head(a.day, 101), head(day, 101));
  const b = resimulate(a.day, a.state, 200, { visits: [{ t: 230, qty: 3, who: 'morpion' }] });
  assert.deepEqual(b.day.schedule, a.day.schedule, 'le prix reste');
  assert.deepEqual(b.day.visits, [{ t: 230, qty: 3, who: 'morpion' }]);
  assert.deepEqual(head(b.day, 230), head(a.day, 230));
  const v = b.day.result.timeline.filter((e) => e.type === 'buy' && e.who === 'morpion');
  assert.equal(v.reduce((s, e) => s + e.qty, 0), 3);
  assert.ok(v.every((e) => e.price === 1.8), 'la visite paie le prix du moment');
  // un prix ensuite : les visites restent
  const c = resimulate(b.day, b.state, 300, { price: 1.5 });
  assert.deepEqual(c.day.visits, b.day.visits);
  assert.deepEqual(c.day.schedule, [{ t: 101, price: 1.8 }, { t: 301, price: 1.5 }]);
  assert.ok(c.day.result.timeline.some((e) => e.who === 'morpion'));
  // repriceDay garde aussi les visites
  const d = repriceDay(c.day, c.state, +1, 400);
  assert.deepEqual(d.day.visits, b.day.visits);
  assert.equal(d.state.price, 1.6);
});

test('resimulate : stand fermé cumulé, jamais dans le passé', () => {
  const { day, state } = openDay(day6());
  const a = resimulate(day, state, 150, { closed: [{ from: 120, to: 200 }] });
  const [arrive] = day.closed; // arrivée de Camille, gardée
  assert.deepEqual(a.day.closed, [arrive, { from: 151, to: 200 }], 'la fermeture commence après la minute');
  const b = resimulate(a.day, a.state, 300, { closed: [{ from: 310, to: 330 }] });
  assert.deepEqual(b.day.closed, [arrive, { from: 151, to: 200 }, { from: 310, to: 330 }]);
  const shut = (e) => (e.t >= 151 && e.t < 200) || (e.t >= 310 && e.t < 330);
  assert.equal(b.day.result.timeline.filter((e) => e.type === 'buy' && shut(e)).length, 0);
  assert.deepEqual(b.day.result.timeline.filter((e) => e.t < 151), day.result.timeline.filter((e) => e.t < 151));
  assert.equal(resimulate(b.day, b.state, 400, { price: b.state.price }).day, b.day, 'prix inchangé : rien');
});

test('annonce de la veille dans les messages du soir', () => {
  for (const seed of [1, 2, 3]) {
    const greve = summerEvents(seed).find((e) => e.id === 'greve').day;
    const news = eveningNews(seed, greve - 1);
    assert.ok(news.messages.some((m) => m.from === 'Radio' && /grève/i.test(m.lines.join(' '))));
    assert.match(news.line, /Grève du train/);
    assert.ok(news.line.length <= 80);
    // incident sans annonce : rien la veille
    const voilier = summerEvents(seed).find((e) => e.id === 'voilier').day;
    assert.ok(!eveningNews(seed, voilier - 1).line.includes('Voilier'));
  }
  assert.deepEqual(eveningNews(1, 62), { messages: [], line: '' });
});

test('suggestions : contexte du moment, prévision du bulletin du jour', () => {
  const doux = { pressure: 'stable', wind: 2, clouds: 'cumulus', sea: 'peu agitée' };
  const { day, state } = openDay({ ...day6(), weather: Array(62).fill({ ...hot, bulletin: doux }) });
  const ctx = suggestionContext(day, state, 300, null);
  assert.equal(ctx.minute, 840);     // 14 h, en minutes depuis minuit (comme nextSuggestion)
  assert.equal(ctx.forecastTemp, 22); // bulletin « doux »
  assert.equal(ctx.temp, 31);         // tranche de 13 h à 17 h
  assert.ok(ctx.view.report && ctx.hourAgo.report);
  assert.ok(Array.isArray(ctx.events));
  // prix trop haut : la suggestion « trop cher » vient bien en cours de journée (et jamais avant 9 h 30)
  const dear = openDay({ ...day6(), price: 5 });
  assert.equal(nextSuggestion(suggestionContext(dear.day, dear.state, 360, null))?.id, 'trop-cher'); // 15 h : assez de clients (peu le matin)
  assert.equal(nextSuggestion(suggestionContext(dear.day, dear.state, 20, null)), null);
  assert.equal(nextSuggestion(suggestionContext(dear.day, dear.state, 390, 360)), null, 'une par heure');
  // changement de prix suggéré : touchers de 10 centimes
  assert.deepEqual(suggestionSteps(0.3), [1, 1, 1]);
  assert.deepEqual(suggestionSteps(-0.2), [-1, -1]);
});

test('ardoise après un morpion un Jour spécial : prix barré et prix bradé', async () => {
  const { slateNow } = await import('../src/flow.js');
  const s = { ...initialState(2), price: 1.5 };
  assert.equal(slateNow(s), '1,50 €');
  const sp = { ...s, specialDays: [s.day] };
  assert.equal(slateNow(sp), '~1,50 €~ Jour spécial\n1,05 €');
});

test('invitation différée tant que le camion express n\'est pas reparti', async () => {
  const { expressOnRoad } = await import('../src/flow.js');
  const day = { deliveries: [{ t: 300, order: {} }] };
  assert.equal(expressOnRoad(day, 250, 20), true, 'en route');
  assert.equal(expressOnRoad(day, 315, 20), true, 'à quai ou en partance');
  assert.equal(expressOnRoad(day, 320, 20), false, 'reparti');
  assert.equal(expressOnRoad({ deliveries: [] }, 250, 20), false);
  assert.equal(expressOnRoad({}, 250, 20), false);
});
