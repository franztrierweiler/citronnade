import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journalOf, frontPages, uneThemes, FIRST_DAY, NATIONAL } from '../src/ui/journal.js';
import { UNES, allUnes, uneCount } from '../src/ui/journal-unes.js';
import { initialState } from '../src/sim/game.js';
import { DAYS } from '../src/sim/calendar.js';
import { eventsOn, summerEvents } from '../src/sim/events.js';
import { dayPrices } from '../src/sim/economy.js';
import { createRng } from '../src/sim/rng.js';

// été joué en gros : bilans plausibles (recette, verres, réputation, drone de temps en temps)
function played(seed, upto = DAYS) {
  const s = initialState(seed), r = createRng(seed + 99);
  s.history = [];
  for (let d = 1; d < upto; d++) {
    const glasses = Math.floor(r() * 120);
    s.history.push({day:d, revenue:Math.round(glasses * 1.6 * 100) / 100, tips:0, glassesSold:glasses, reputationEnd:30 + Math.floor(r() * 60),
      costs:{goods:10, ads:0, fees:0, total:10, drone:r() < 0.2 ? 3 : 0}});
  }
  s.specialDays = [9, 20, 33];
  s.day = upto;
  return s;
}

test('unes : au moins 300, sans doublon, titre et chapeau', () => {
  const all = allUnes();
  assert.ok(uneCount() >= 300, `${uneCount()}`);
  assert.equal(new Set(all.map((u) => u.title)).size, all.length, 'titres en double');
  for (const u of all) assert.ok(u.title && u.lead && u.title.length <= 70 && u.lead.length <= 160, u.title);
  assert.ok(UNES.ambiance.length >= DAYS, 'assez d\'unes d\'ambiance pour un été sans donnée');
});

test('unes : jamais deux fois la même dans un été, pour plusieurs graines', () => {
  for (const seed of [1, 7, 42, 123, 2027, 99991]) {
    const pages = frontPages(played(seed), DAYS);
    assert.equal(pages.length, DAYS - FIRST_DAY + 1);
    assert.equal(new Set(pages.map((p) => p.title)).size, pages.length, `graine ${seed}`);
    // une part d'ambiance et une part liée aux données
    assert.ok(pages.some((p) => p.theme === 'ambiance') && pages.some((p) => p.theme !== 'ambiance'), `graine ${seed}`);
  }
});

test('journal : rien avant le jour 6, déterministe ensuite, rubriques présentes', () => {
  const s = played(11);
  for (let d = 1; d < FIRST_DAY; d++) assert.equal(journalOf(s, d), null, `jour ${d}`);
  assert.equal(journalOf(s, DAYS + 1), null);
  for (const d of [FIRST_DAY, 14, 30, 46, DAYS]) {
    const j = journalOf(s, d);
    assert.deepEqual(j, journalOf(played(11), d), `jour ${d} : déterministe`);
    assert.equal(j.number, d - FIRST_DAY + 1);
    assert.ok(j.title === 'Les Échos du business normand' && /2027$/.test(j.date));
    assert.ok(j.une.title && j.une.lead);
    assert.ok(j.lemons.series.length >= 2 && j.lemons.advice, 'cours des citrons');
    assert.ok(j.weather.length >= 1 && j.tourists.length >= 2 && j.harvest.length === 2, 'météo, touristes, récoltes');
    assert.ok(j.local.length >= 3 && j.national.length === 3 && j.stand.length >= 1, 'local, national, stand');
    for (const n of j.national) assert.ok(NATIONAL.includes(n));
  }
  assert.notDeepEqual(journalOf(s, 20).national, journalOf(s, 21).national);
});

test('journal : la météo annoncée est celle qui arrive', () => {
  for (const seed of [3, 8, 51]) {
    const s = played(seed);
    for (let d = FIRST_DAY; d <= DAYS; d++) {
      const j = journalOf(s, d);
      assert.equal(j.weather.length, Math.min(3, DAYS - d + 1));
      for (const w of j.weather) {
        const real = s.weather[w.day - 1];
        assert.equal(w.max, Math.round(Math.max(...real.slots.map((x) => x.temp))), `graine ${seed} jour ${w.day}`);
        assert.equal(w.rain, real.slots.some((x) => x.rain), `pluie, graine ${seed} jour ${w.day}`);
      }
      // une météo seulement si le temps du jour le dit
      const t = j.une.theme, real = s.weather[d - 1].slots, max = Math.max(...real.map((x) => x.temp)), rains = real.filter((x) => x.rain).length;
      if (t === 'canicule') assert.ok(max >= 31 && rains === 0);
      if (t === 'pluie') assert.ok(rains >= 2);
      if (t === 'chaud') assert.ok(max >= 27 && rains === 0);
    }
  }
});

test('journal : événements du jour et de demain conformes au calendrier, prix des citrons exacts', () => {
  const s = played(5);
  for (let d = FIRST_DAY; d <= DAYS; d++) {
    const j = journalOf(s, d);
    if (j.une.theme.startsWith('ev_')) assert.ok(eventsOn(s.seed, d).some((e) => `ev_${e.id}` === j.une.theme && e.day === d), `jour ${d}`);
    if (j.une.theme === 'fete14') assert.equal(d, 14);
    if (j.une.theme === 'aout15') assert.equal(d, 46);
    for (const e of summerEvents(s.seed).filter((x) => x.announce && x.day === d + 1 && !['oncle', 'journaliste', 'hausse', 'primeur'].includes(x.id)))
      assert.ok(j.local.includes(e.text.join(' ')), `jour ${d} : annonce de demain (${e.id})`);
    // aucune annonce d'un événement surprise (non annoncé) ni d'un événement d'après-demain
    for (const e of summerEvents(s.seed).filter((x) => x.day === d + 2 && x.announce && x.text.length))
      assert.ok(!j.local.includes(e.text.join(' ')) || summerEvents(s.seed).some((x) => x.day === d + 1 && x.text.join(' ') === e.text.join(' ')), `jour ${d}`);
    assert.equal(j.lemons.today, dayPrices(s, d).lemonsKg);
    assert.equal(j.lemons.tonight, d < DAYS ? dayPrices(s, d + 1).lemonsKg : null);
  }
});

test('journal : brève du stand d\'après le bilan de la veille', () => {
  const s = played(9);
  const j = journalOf(s, 21), y = s.history.find((r) => r.day === 20);
  assert.ok(j.stand.join(' ').includes(String(y.glassesSold)) || y.glassesSold === 0);
  assert.ok(j.stand.join(' ').includes(String(Math.round(y.reputationEnd))));
  // thèmes de la veille : vrais seulement si le bilan le dit
  const th = uneThemes(s, 21);
  assert.equal(th.mild.includes('drone'), y.costs.drone > 0);
  assert.equal(th.strong.includes('special'), false);
  assert.ok(uneThemes(s, 9).strong.includes('special'));
});
