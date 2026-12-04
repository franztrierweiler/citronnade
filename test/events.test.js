import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENTS, summerEvents, eventsOn, eventFactor, announcementsFor, deliveryByFor, lemonPriceFactor, reputationDelta,
} from '../src/sim/events.js';
import { potentialPerHour } from '../src/sim/demand.js';
import { deliveryMinuteFor, initialState } from '../src/sim/game.js';
import { dateOfDay, DAYS } from '../src/sim/calendar.js';
import { franzLines } from '../src/ui/phone.js';
import { BUBBLE_MAX } from '../src/render/anims.js';
import { supplierPrices } from '../src/sim/economy.js';
import { simulateDay } from '../src/sim/day.js';
import { endDay } from '../src/sim/game.js';
import { createRng } from '../src/sim/rng.js';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const big = (e) => !e.ambient;
const dayOf = (seed, id) => summerEvents(seed).find((e) => e.id === id)?.day;
// Lundi = début de semaine (jour 1 = jeudi)
const weekOf = (day) => Math.floor((day + 2) / 7);

test('fixes à leur date', () => {
  for (const s of [1, 2, 3, 4, 5]) {
    assert.ok(eventsOn(s, 14).some((e) => e.id === '14juillet'));
    assert.ok(eventsOn(s, 46).some((e) => e.id === '15aout'));
    assert.ok(eventsOn(s, 1).some((e) => e.id === 'arrivee'));
    assert.ok(eventsOn(s, 4).some((e) => e.id === 'chateaux'));
    assert.ok(eventsOn(s, 62).some((e) => e.id === 'journaliste'));
  }
});

test('chaque événement reste dans sa semaine, une seule fois', () => {
  for (const s of SEEDS) {
    const list = summerEvents(s);
    for (const ref of EVENTS) {
      const placed = list.filter((e) => e.id === ref.id);
      assert.equal(placed.length, 1, ref.id);
      const e = placed[0];
      assert.equal(weekOf(e.day), weekOf(ref.day), `${ref.id} graine ${s}`);
      assert.equal(weekOf(e.day + e.span - 1), weekOf(ref.day), `${ref.id} graine ${s}`);
    }
  }
});

test('cerfs-volants, course à pied et course cycliste un samedi ou un dimanche', () => {
  for (let s = 1; s <= 200; s++) {
    for (const id of ['cerfs', 'course', 'cycliste']) {
      const { weekday } = dateOfDay(dayOf(s, id));
      assert.ok(weekday === 0 || weekday === 6, `${id} graine ${s} : jour de semaine ${weekday}`);
    }
  }
});

test('jamais deux grands le même jour', () => {
  for (const s of SEEDS) for (let d = 1; d <= DAYS; d++) {
    assert.ok(eventsOn(s, d).filter(big).length <= 1, `graine ${s}, jour ${d}`);
  }
});

test('au moins un par semaine', () => {
  for (const s of SEEDS) {
    const weeks = new Set(summerEvents(s).filter(big).map((e) => weekOf(e.day)));
    for (let w = weekOf(1); w <= weekOf(DAYS); w++) assert.ok(weeks.has(w), `graine ${s}, semaine ${w}`);
  }
});

test('même graine, même été', () => {
  assert.deepEqual(summerEvents(7), summerEvents(7));
  assert.notDeepEqual(summerEvents(7).map((e) => e.day), summerEvents(8).map((e) => e.day));
});

test('événements tirés au hasard : une fois, sur un jour sans grand événement', () => {
  for (const s of SEEDS) {
    for (const id of ['coupure', 'hausse', 'marche']) {
      const list = summerEvents(s).filter((e) => e.id === id);
      assert.equal(list.length, 1, id);
      const d = list[0].day;
      assert.ok(d >= 2 && d <= DAYS - 1);
      assert.deepEqual(eventsOn(s, d).filter(big).map((e) => e.id), [id]);
    }
    const cut = summerEvents(s).find((e) => e.id === 'coupure').cut;
    assert.equal(cut.to - cut.from, 120);
    assert.equal(Math.floor(cut.from / 240), Math.floor((cut.to - 1) / 240)); // dans une seule tranche
  }
});

test('annonce la veille', () => {
  for (const s of SEEDS) {
    for (const e of summerEvents(s)) {
      const msgs = announcementsFor(s, e.day - 1);
      const found = msgs.some((m) => m.lines.join(' ') === e.text.join(' '));
      if (e.announce) assert.ok(found, `${e.id} graine ${s}`);
      if (['voilier', 'helico', 'poubelle'].includes(e.id)) {
        assert.equal(e.announce, false);
        assert.ok(!found);
      }
    }
    for (let d = 0; d <= DAYS; d++) for (const m of announcementsFor(s, d)) {
      assert.ok(typeof m.from === 'string' && m.from.length > 0);
      assert.ok(m.lines.length > 0);
    }
  }
});

test('retard du primeur annoncé la veille', () => {
  for (const s of SEEDS) for (let d = 2; d <= DAYS; d++) {
    const late = deliveryMinuteFor({ seed: s, day: d }) > 0 && deliveryByFor({ seed: s, day: d }) === 'ranvel';
    const said = announcementsFor(s, d - 1).some((m) => m.from === 'Primeur' && /retard/.test(m.lines.join(' ')));
    assert.equal(said, late, `graine ${s}, jour ${d}`);
  }
});

test('effet sur la demande : grève', () => {
  const slot = { temp: 24, sky: 'sun', rain: 0, wind: 1 };
  for (const s of SEEDS) {
    const d = dayOf(s, 'greve');
    const state = { ...initialState(s), day: d };
    const other = SEEDS.map((x) => x + 100).find((x) => eventsOn(x, d).length === 0);
    const ratio = potentialPerHour(slot, d, 1, state) / potentialPerHour(slot, d, 1, { ...state, seed: other });
    const expected = dateOfDay(d).weekday === 6 ? 0.92 : 0.95;
    assert.ok(Math.abs(ratio - expected) < 1e-9, `graine ${s} : ${ratio}`);
    assert.equal(eventFactor(s, d, 0), expected);
  }
});

test('effet sur la demande : tranches et cumul', () => {
  for (const s of SEEDS) {
    const c = dayOf(s, 'concert');
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    assert.ok(near(eventFactor(s, c, 2) / eventFactor(s, c, 0), 1.25) && near(eventFactor(s, c, 1), eventFactor(s, c, 0)));
    const m = dayOf(s, 'marche'); // une ambiance (Dickey, cirque) peut s'y ajouter
    assert.ok(near(eventFactor(s, m, 0) / eventFactor(s, m, 1), 1.15) && near(eventFactor(s, m, 2), eventFactor(s, m, 1)));
    // Cirque (ambiance) et client célèbre peuvent tomber le même jour : les effets se multiplient
    for (let d = 1; d <= DAYS; d++) {
      const expected = eventsOn(s, d).reduce((f, e) => f * (e.slots && !e.slots.includes(1) ? 1 : e.demand), 1);
      if (!eventsOn(s, d).some((e) => e.id === 'greve')) assert.ok(Math.abs(eventFactor(s, d, 1) - expected) < 1e-9);
    }
  }
  assert.equal(eventFactor(1, 0, 0), 1);
});

test('primeur absent : camionnette du grossiste, livraison entre 9 h 30 et 10 h 30 (plus un retard éventuel)', () => {
  for (const s of SEEDS) {
    const d = dayOf(s, 'primeur');
    const m = deliveryMinuteFor({ seed: s, day: d });
    assert.ok(Number.isInteger(m) && m >= 30 && m <= 90 + 180);
    assert.equal(deliveryByFor({ seed: s, day: d }), 'grossiste');
    assert.equal(deliveryByFor({ seed: s, day: d === 26 ? 27 : 26 }), 'ranvel');
  }
});

test('hausse des citrons : +30 % le surlendemain de l\'annonce', () => {
  for (const s of SEEDS) {
    const d = dayOf(s, 'hausse');
    for (let x = 1; x <= DAYS; x++) assert.equal(lemonPriceFactor(s, x), x === d + 1 ? 1.3 : 1);
  }
});

test('réputation : maire le jour même, reportage le lendemain', () => {
  for (const s of SEEDS) {
    const maire = dayOf(s, 'maire'), rep = dayOf(s, 'reportage');
    assert.equal(reputationDelta(s, maire), 3);
    assert.equal(reputationDelta(s, rep + 1), 5);
    assert.equal(reputationDelta(s, rep), 0);
  }
});

test('messages courts', () => {
  for (const e of EVENTS) {
    assert.ok(e.label.length > 0 && e.label.length <= BUBBLE_MAX, e.id);
    if (e.announce) assert.ok(e.text.length > 0, e.id);
  }
  for (const s of SEEDS) for (let d = 0; d <= DAYS; d++) for (const m of announcementsFor(s, d)) {
    assert.deepEqual(franzLines(m.lines), m.lines);
    for (const l of m.lines) assert.ok(l.length <= BUBBLE_MAX, `${l.length} > ${BUBBLE_MAX} : ${l}`);
  }
});

// ---------- branchement dans la partie (B1) ----------

test('hausse des citrons : prix du primeur +30 % pour la livraison du surlendemain', () => {
  for (const s of [1, 2, 3, 4]) {
    const d = dayOf(s, 'hausse') + 1;
    for (const x of [d - 1, d, d + 1]) {
      const rng = createRng(s * 1000 + x);
      const noise = 1 + (rng() * 0.4 - 0.2);
      const august = dateOfDay(x).month === 8 ? 1.05 : 1;
      const want = Math.round(3 * noise * august * (x === d ? 1.3 : 1) * 100) / 100;
      assert.equal(supplierPrices(s, x, false).lemonsKg, want, `graine ${s}, jour ${x}`);
    }
  }
});

test('réputation : bonus d\'événement ajouté le soir', () => {
  const s = 4;
  const maire = dayOf(s, 'maire');
  const st = { ...initialState(s), day: maire, slate: true };
  const r = simulateDay(st, { deliveryMinute: 0 });
  const next = endDay(st, r);
  assert.equal(next.reputation, Math.min(100, r.reputation + 3));
  assert.equal(next.history.at(-1).reputationEnd, next.reputation);
  const other = { ...st, day: maire - 1 };
  const r2 = simulateDay(other, { deliveryMinute: 0 });
  assert.equal(endDay(other, r2).reputation, Math.min(100, r2.reputation + reputationDelta(s, other.day)));
});

test('coupure d\'électricité : pas de paiement par carte pendant 2 heures', () => {
  for (const s of [1, 2, 3, 4, 5]) {
    const e = summerEvents(s).find((x) => x.id === 'coupure');
    const hot = { slots: [{ temp: 30, rain: false }, { temp: 31, rain: false }, { temp: 30, rain: false }], bulletin: null };
    const st = { ...initialState(s), day: e.day, slate: true, weather: Array(62).fill(hot), reputation: 80,
      equipment: { stand: 2, press: 'electrique', caisse: false, tpe: true, phone: false },
      stock: { lemons: [{ kg: 30, day: e.day }], sugarKg: 10, iceKg: 0, cups: 900, luxe: 0 } };
    const r = simulateDay(st, { deliveryMinute: 0 });
    const buys = r.timeline.filter((x) => x.type === 'buy');
    const during = (x) => x.t >= e.cut.from && x.t < e.cut.to;
    assert.ok(buys.some(during), 'des ventes pendant la coupure');
    assert.equal(buys.filter((x) => during(x) && x.pay === 'card').length, 0);
    assert.ok(buys.some((x) => !during(x) && x.pay === 'card'), 'carte hors coupure');
  }
});
