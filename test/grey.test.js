import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isGreyDay, invitationFor, loyalVisits, markLoyalUsed, clearingAt, miniSession, MINI_MINUTES, BIG_GAMES, INVITES } from '../src/sim/grey.js';
import { initialState } from '../src/sim/game.js';
import { DAYS } from '../src/sim/calendar.js';
import { BUBBLE_MAX } from '../src/render/anims.js';
import { openDay, resimulate } from '../src/flow.js';

const sun = (temp = 24) => ({ temp, rain: false });
const wet = (temp = 16) => ({ temp, rain: true });
const day = (...slots) => ({ slots, bulletin: null });
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const invites = (state) => Array.from({ length: DAYS }, (_, i) => [i + 1, invitationFor(state, i + 1)]).filter(([, v]) => v);

test('jour gris : pluie, ou moins de 18 °C sur au moins deux tranches', () => {
  assert.equal(isGreyDay(day(sun(), sun(), sun())), false);
  assert.equal(isGreyDay(day(sun(), wet(20), sun())), true);
  assert.equal(isGreyDay(day(sun(17), sun(17.9), sun(22))), true);
  assert.equal(isGreyDay(day(sun(17), sun(19), sun(22))), false);
  assert.equal(isGreyDay(undefined), false);
});

test('trois invitations au plus dans l\'été (Scrooble et 7 familles)', () => {
  let total = 0;
  for (const seed of SEEDS) {
    const big = invites(initialState(seed)).filter(([, v]) => BIG_GAMES.includes(v.game));
    assert.ok(big.length <= 3, `graine ${seed} : ${big.length}`);
    total += big.length;
  }
  assert.ok(total >= 20, 'des invitations dans la plupart des étés');
});

test('jamais deux le même jour', () => {
  for (const seed of SEEDS) {
    const days = invites(initialState(seed)).map(([d]) => d);
    assert.equal(new Set(days).size, days.length);
  }
  // le même jour ne rend qu'une invitation, toujours la même
  const s = initialState(3), [d, v] = invites(s)[0];
  assert.deepEqual(invitationFor(s, d), v);
});

test('morpion hors limite', () => {
  let more = 0;
  for (const seed of SEEDS) {
    const all = invites(initialState(seed));
    const morpion = all.filter(([, v]) => v.game === 'morpion').length;
    if (morpion > 0 && all.length > 3) more++;
  }
  assert.ok(more >= 10, 'le morpion s\'ajoute aux trois grandes invitations');
});

test('invitation seulement un jour gris, entre 10 h et 15 h, pendant une tranche grise', () => {
  for (const seed of SEEDS) {
    const s = initialState(seed);
    for (const [d, v] of invites(s)) {
      const w = s.weather[d - 1];
      assert.ok(isGreyDay(w), `graine ${seed}, jour ${d}`);
      assert.ok(v.at >= 60 && v.at <= 360, `heure ${v.at}`);
      const slot = w.slots[Math.floor(v.at / 240)];
      assert.ok(slot.rain || slot.temp < 18);
      if (v.game === 'morpion') assert.ok(slot.rain, 'l’enfant s’abrite de la pluie');
      assert.ok(d >= 3, 'pas pendant les explications des premiers jours');
    }
  }
  // un été sans jour gris : aucune invitation
  const dry = { ...initialState(4), weather: Array(DAYS).fill(day(sun(), sun(), sun())) };
  assert.equal(invites(dry).length, 0);
});

test('messages d\'invitation courts', () => {
  for (const k of ['scrooble', 'familles', 'morpion']) {
    assert.ok(INVITES[k].lines.length <= 3);
    for (const l of INVITES[k].lines) assert.ok(l.length <= BUBBLE_MAX, l);
  }
  const s = initialState(2), [, v] = invites(s)[0];
  assert.deepEqual(v.lines, INVITES[v.game].lines);
  assert.equal(v.from, INVITES[v.game].from);
});

test('parcours rapide sans invitation', () => {
  const s = initialState(2), [d] = invites(s)[0];
  assert.equal(invitationFor({ ...s, parcours: true }, d), null);
});

test('clients fidèles au premier beau jour, une seule fois', () => {
  const s = { ...initialState(1), loyal: [{ who: 'scrooble', used: false }, { who: 'familles', used: true }] };
  assert.deepEqual(loyalVisits(s, 5, [wet(), wet(), sun()]), []); // encore gris
  const v = loyalVisits(s, 6, [sun(), sun(), sun()]);
  assert.equal(v.length, 1);
  assert.equal(v[0].who, 'scrooble');
  assert.equal(v[0].qty, 4);
  assert.ok(v[0].t >= 240 && v[0].t < 480, 'tranche 1');
  const after = markLoyalUsed(s, v);
  assert.deepEqual(after.loyal, [{ who: 'scrooble', used: true }, { who: 'familles', used: true }]);
  assert.deepEqual(loyalVisits(after, 7, [sun(), sun(), sun()]), []);
  assert.deepEqual(loyalVisits({ ...s, loyal: undefined }, 6, [sun(), sun(), sun()]), []); // partie V1.2
});

test('matin d\'un beau jour : les fidèles achètent, puis ne reviennent plus', () => {
  const base = { ...initialState(5), day: 6, slate: true, weather: Array(DAYS).fill(day(sun(25), sun(27), sun(25))),
    stock: { lemons: [{ kg: 4, day: 5 }], sugarKg: 2, iceKg: 0, cups: 200, luxe: 0 }, loyal: [{ who: 'familles', used: false }] };
  const o = openDay(base);
  const buys = o.day.result.timeline.filter((e) => e.type === 'buy' && e.who === 'familles');
  assert.equal(buys.reduce((n, e) => n + e.qty, 0), 4);
  assert.deepEqual(o.state.loyal, [{ who: 'familles', used: true }]);
});

test('éclaircie : première tranche sèche après une tranche de pluie, pendant la partie', () => {
  const slots = [wet(), sun(20), wet()];
  assert.equal(clearingAt(slots, 100, 300), 240);
  assert.equal(clearingAt(slots, 100, 200), null);
  assert.equal(clearingAt(slots, 250, 400), null); // déjà sec au départ
  assert.equal(clearingAt([sun(15), sun(16), sun(15)], 100, 400), null); // froid sans pluie : pas d'éclaircie
});

test('horloge des mini-jeux : 180 minutes pour Scrooble et 7 familles, 60 environ pour le morpion', () => {
  const scr = miniSession('scrooble', 120);
  let sum = 0;
  for (let i = 0; i < 5; i++) sum += scr.turn({ turn: i });
  assert.equal(sum, MINI_MINUTES.scrooble);
  assert.equal(sum, 180);
  const fam = miniSession('familles', 120);
  sum = 0;
  for (let turns = 1, posed = 0; posed <= 7; turns++) { sum += fam.turn({ turns, posed }); if (turns % 12 === 0) posed++; }
  assert.equal(sum, 180);
  const mo = miniSession('morpion', 120);
  sum = 0;
  for (let i = 1; i <= 30; i++) sum += mo.turn({ turns: i });
  assert.equal(sum, 60);
  assert.ok(miniSession('morpion', 0).turn({ turns: 1 }) > 0);
  assert.ok(miniSession('familles', 0).turn({ turns: 20, posed: 0 }) > 0, 'l’horloge avance avant la première famille posée');
});

test('mini-jeu ouvert à 17 h, à 21 h ou à l\'éclaircie : la soirée attend, rien ne se superpose', () => {
  const scr = miniSession('scrooble', 120, { slots: [wet(), sun(20), wet()] });
  assert.equal(scr.at('evening'), 'wait');      // la soirée attend la fin ou l'arrêt
  assert.equal(scr.at('checklist'), 'wait');
  assert.equal(scr.at('close'), 'close');       // 21 h : le mini-jeu est fermé
  assert.deepEqual(scr.tick(200), []);
  assert.deepEqual(scr.tick(241), ['clearing']); // une seule fois
  assert.deepEqual(scr.tick(260), []);
  const mo = miniSession('morpion', 120, { slots: [wet(), wet(), wet()], timeline: [{ t: 90, type: 'arrive' }, { t: 130, type: 'arrive', who: 'morpion' }, { t: 150, type: 'arrive' }] });
  assert.deepEqual(mo.tick(140), []);
  assert.deepEqual(mo.tick(150), ['client']);   // le prochain client interrompt la partie
  assert.equal(mo.at('evening'), 'wait');
  // après la fin, plus rien à attendre
  scr.end();
  assert.equal(scr.at('evening'), 'go');
  assert.equal(scr.at('close'), 'go');
  assert.deepEqual(scr.tick(500), []);
});

test('resimulate cumule prix, visites et fermeture depuis l\'état du matin', () => {
  const base = { ...initialState(5), day: 6, slate: true, weather: Array(DAYS).fill(day(sun(26), sun(28), sun(26))),
    stock: { lemons: [{ kg: 5, day: 5 }], sugarKg: 3, iceKg: 10, cups: 300, luxe: 0 } };
  const o = openDay(base);
  const r1 = resimulate(o.day, o.state, 100.5, { price: 1.6 });
  assert.equal(r1.state.price, 1.6);
  assert.deepEqual(r1.day.schedule, [{ t: 101, price: 1.6 }]);
  const r2 = resimulate(r1.day, r1.state, 150, { visits: [{ t: 151, qty: 3, who: 'morpion' }] });
  const r3 = resimulate(r2.day, r2.state, 200, { closed: { from: 201, to: 400 } });
  assert.deepEqual(r3.day.schedule, [{ t: 101, price: 1.6 }]);
  assert.deepEqual(r3.day.visits, [{ t: 151, qty: 3, who: 'morpion' }]);
  assert.deepEqual(r3.day.closed, [o.day.closed[0], { from: 201, to: 400 }]); // arrivée de Camille, puis la partie
  const tl = r3.day.result.timeline;
  assert.ok(tl.some((e) => e.type === 'buy' && e.who === 'morpion'));
  assert.ok(!tl.some((e) => e.type === 'buy' && e.t >= 201 && e.t < 400), 'stand fermé');
  assert.ok(tl.some((e) => e.type === 'leave' && e.reason === 'away'));
  // passé inchangé
  const head = (d) => d.result.timeline.filter((e) => e.t < 101);
  assert.deepEqual(head(r3.day), head(o.day));
  // fermeture raccourcie (retour plus tôt) : même départ, nouvelle fin
  const r4 = resimulate(r3.day, r3.state, 300, { closed: { from: 201, to: 310 } });
  assert.deepEqual(r4.day.closed.slice(1), [{ from: 201, to: 310 }]);
  assert.ok(r4.day.result.timeline.some((e) => e.type === 'buy' && e.t >= 310));
});
