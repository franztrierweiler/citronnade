import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSuggestion } from '../src/sim/suggest.js';
import { referencePrice } from '../src/sim/demand.js';

const stock = { lemons: [{ kg: 5, day: 1 }], sugarKg: 2, iceKg: 3, cups: 50, luxe: 0 };
const state = { price: 1.5, reputation: 50, equipment: { stand: 0, press: 'main', caisse: false, tpe: false, phone: false }, stock };
const report = (sold, price) => ({ glassesSold: sold, lostReasons: { price, stock: 0, wait: 0 } });
const mk = (over = {}) => {
  const { view, ...rest } = over;
  return {
    minute: 600, lastMinute: null, day: 10, state, forecastTemp: 22, temp: 22, events: [],
    view: { state, report: report(10, 0), ...view }, ...rest,
  };
};
const withStock = (s) => ({ state: { ...state, stock: { ...stock, ...s } } });

test('chaleur : prix monté si plus de 4 °C au-dessus de la prévision', () => {
  const s = nextSuggestion(mk({ temp: 27 }));
  assert.equal(s.id, 'chaleur');
  assert.deepEqual(s.action, { type: 'price', delta: 0.3 });
});

test('chaleur : rien si le prix est déjà proche du prix de référence', () => {
  const ref = referencePrice({ temp: 27 }, state);
  const st = { ...state, price: ref - 0.2 };
  const s = nextSuggestion(mk({ temp: 27, view: { state: st } }));
  assert.notEqual(s?.id, 'chaleur');
});

test('trop cher : plus de 30 % de clients repartis pour le prix', () => {
  const s = nextSuggestion(mk({ view: { report: report(6, 4) } }));
  assert.equal(s.id, 'trop-cher');
  assert.deepEqual(s.action, { type: 'price', delta: -0.2 });
});

test('trop cher : sur la dernière heure seulement si hourAgo est fourni', () => {
  const ctx = mk({ view: { report: report(16, 4) }, hourAgo: { report: report(10, 4) } });
  assert.equal(nextSuggestion(ctx), null);
  const ctx2 = mk({ view: { report: report(16, 8) }, hourAgo: { report: report(10, 4) } });
  assert.equal(nextSuggestion(ctx2).id, 'trop-cher');
});

test('gobelets', () => {
  const s = nextSuggestion(mk({ view: withStock({ cups: 10 }) }));
  assert.equal(s.id, 'gobelets');
  assert.deepEqual(s.action, { type: 'order' });
});

test('citrons', () => {
  const s = nextSuggestion(mk({ view: withStock({ lemons: [{ kg: 0.4, day: 1 }, { kg: 0.3, day: 2 }] }) }));
  assert.equal(s.id, 'citrons');
  assert.deepEqual(s.action, { type: 'order' });
});

test('affluence : événement fort avant 11 h', () => {
  const ev = [{ id: 'colonie', demand: 1.15 }];
  const s = nextSuggestion(mk({ events: ev }));
  assert.equal(s.id, 'affluence');
  assert.deepEqual(s.action, { type: 'price', delta: 0.2 });
  assert.equal(nextSuggestion(mk({ events: ev, minute: 660 })), null);
  assert.equal(nextSuggestion(mk({ events: [{ id: 'x', demand: 0.9 }] })), null);
});

test('priorité : chaleur avant le reste', () => {
  assert.equal(nextSuggestion(mk({ temp: 28, view: withStock({ cups: 5 }) })).id, 'chaleur');
});

test('une par heure', () => {
  const ctx = mk({ temp: 28 });
  assert.ok(nextSuggestion(ctx));
  assert.equal(nextSuggestion({ ...ctx, minute: 630, lastMinute: 600 }), null);
  assert.ok(nextSuggestion({ ...ctx, minute: 660, lastMinute: 600 }));
});

test('heures limites', () => {
  const ctx = mk({ temp: 28 });
  assert.equal(nextSuggestion({ ...ctx, minute: 9 * 60 + 29 }), null);
  assert.ok(nextSuggestion({ ...ctx, minute: 9 * 60 + 30 }));
  assert.ok(nextSuggestion({ ...ctx, minute: 20 * 60 + 30 }));
  assert.equal(nextSuggestion({ ...ctx, minute: 20 * 60 + 31 }), null);
});

test('textes courts : 2 bulles de 42 caractères au plus', () => {
  const cases = [mk({ temp: 28 }), mk({ view: { report: report(6, 4) } }),
    mk({ view: withStock({ cups: 3 }) }), mk({ view: withStock({ lemons: [] }) }),
    mk({ events: [{ id: 'a', demand: 1.2 }] })];
  for (const c of cases) {
    const s = nextSuggestion(c);
    assert.ok(s, 'suggestion attendue');
    let lines = 1, cur = 0;
    for (const w of s.text.split(' ')) {
      if (cur && cur + 1 + w.length > 42) { lines++; cur = w.length; } else cur += (cur ? 1 : 0) + w.length;
    }
    assert.ok(lines <= 2, s.text);
  }
});

test('questions de Camille : boutons de réponse, « Non » en dernier, citrons et gobelets en express ou ce soir', () => {
  const lem = nextSuggestion(mk({ view: withStock({ lemons: [{ kg: 0.4, day: 1 }] }) }));
  assert.deepEqual(lem.choices.map((c) => c.action.type), ['express', 'express', 'evening', 'none']);
  assert.equal(lem.choices.at(-1).label, 'Non');
  assert.ok(lem.text.endsWith('?'));
  const ev = nextSuggestion(mk({ events: [{ id: 'colonie', demand: 1.15 }] }));
  assert.ok(ev.choices.length >= 2 && ev.choices.at(-1).action.type === 'none');
});
