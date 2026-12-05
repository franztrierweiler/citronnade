import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCloseups, lookOfClient, subjectsFor, CLOSEUP_N, GAP, FIRST_DAY, MAX, DUR, SHOW, EARLY } from '../src/render/closeups.js';
import { SUBJECTS, SUBJECT_KEYS, drawCloseup, PW, PH, CAMILLE } from '../src/render/closeups-art.js';
import { registered, moduleRng, planRegistered } from '../src/render/registry.js';
import { itemPriority, PRIO } from '../src/render/density.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { closingMinute } from '../src/sim/events.js';
import '../src/render/modules.js';

const sunsetMinute = (day) => (22 - 1.25 * (day - 1) / 61 - 9) * 60;
const dayOf = (seed, day, over = {}) => {
  const state = {...initialState(seed), day, price:1.2 + (seed % 3) * 0.5, equipment:{stand:2, press:'main', caisse:true, tpe:seed % 2 === 0, phone:seed % 4 === 0},
    stock:{lemons:[{kg:40, day}], sugarKg:10, iceKg:seed % 3 ? 8 : 0, cups:400, luxe:0}, ...over};
  const {timeline} = simulateDay(state, {deliveryMinute:0});
  const slots = state.weather[day - 1].slots;
  const rainAt = (t) => slots[Math.min(2, Math.floor(t / 240))].rain;
  return {state, timeline, rainAt, ctx:{rng:moduleRng(seed, day, 'closeups'), timeline, rainAt, CLOSE:closingMinute(seed, day)}};
};
const each = (fn, seeds = 12, step = 1) => { for (let seed = 1; seed <= seeds; seed++) for (let d = 1; d <= 62; d += step) fn(seed, d, dayOf(seed, d)); };

test('gros plans : module enregistré, ambiance pour density.js, au moins 15 sujets', () => {
  assert.ok(registered().some((m) => m.id === 'closeups' && m.draw && m.ui));
  assert.equal(itemPriority({n:CLOSEUP_N, module:'closeups'}), PRIO.ambient);
  assert.ok(SUBJECT_KEYS.length >= 15, `${SUBJECT_KEYS.length} sujets`);
  assert.ok(SHOW >= 1 && SHOW <= 2);
});

test('gros plans : 0 à 4 par jour, souvent 2 à 4, écart d’une heure au moins, déterministe', () => {
  let days = 0, many = 0;
  each((seed, d, {state, ctx}) => {
    const items = planCloseups(d, state, ctx);
    assert.ok(items.length <= MAX);
    if (d < FIRST_DAY) assert.equal(items.length, 0);
    for (let i = 1; i < items.length; i++) assert.ok(items[i].t - items[i - 1].t >= GAP, `graine ${seed} jour ${d}`);
    for (const it of items) { assert.equal(it.n, CLOSEUP_N); assert.equal(it.dur, DUR); assert.ok(SUBJECTS[it.subject], it.subject); }
    assert.deepEqual(planCloseups(d, state, {...ctx, rng:moduleRng(seed, d, 'closeups')}), items);
    if (d >= FIRST_DAY) { days++; if (items.length >= 2) many++; }
  });
  assert.ok(many / days > 0.6, `${many} / ${days} jours avec au moins 2 gros plans`);
});

test('gros plans : plus nombreux quand il y a du monde', () => {
  let lo = [0, 0], hi = [0, 0];
  each((seed, d, {state, timeline, ctx}) => {
    if (d < FIRST_DAY) return;
    const n = planCloseups(d, state, ctx).length;
    const b = timeline.filter((e) => e.type === 'arrive').length >= 40 ? hi : lo; b[0] += n; b[1]++;
  });
  assert.ok(hi[1] && lo[1] && hi[0] / hi[1] > lo[0] / lo[1], `${hi[0] / hi[1]} contre ${lo[0] / lo[1]}`);
});

test('gros plans : ni la nuit, ni avant 9 h 20, ni pendant une fermeture ; sur un événement réel de la chronologie', () => {
  each((seed, d, {state, timeline, ctx}) => {
    for (const it of planCloseups(d, state, ctx)) {
      assert.ok(it.t >= EARLY && it.t + it.dur <= Math.min(sunsetMinute(d), ctx.CLOSE), `graine ${seed} jour ${d} : ${it.t}`);
      const e = timeline.find((x) => x.t === it.t && (it.subject === 'press' ? x.type === 'press' : x.clientId === it.clientId));
      assert.ok(e, `graine ${seed} jour ${d} : ${it.subject} sans événement`);
    }
  }, 6);
  // stand fermé (mini-jeu, tour en skate) : aucun achat donc aucun gros plan dans la fermeture
  const {state} = dayOf(3, 20), closed = [{from:200, to:400}];
  const {timeline} = simulateDay(state, {deliveryMinute:0, closed});
  const items = planCloseups(20, state, {rng:moduleRng(3, 20, 'closeups'), timeline, CLOSE:720});
  for (const it of items) assert.ok(it.t < 200 || it.t >= 400, `${it.t}`);
  // invitation des voisins : Camille absent
  const inv = planCloseups(20, state, {rng:moduleRng(3, 20, 'closeups'), timeline:simulateDay(state, {deliveryMinute:0}).timeline, CLOSE:720, invite:[100, 500]});
  for (const it of inv) assert.ok(it.t < 100 - DUR || it.t >= 500);
});

test('gros plans : sujets cohérents avec la chronologie', () => {
  const seen = new Set();
  each((seed, d, {state, timeline, rainAt, ctx}) => {
    for (const it of planCloseups(d, state, ctx)) {
      seen.add(it.subject);
      const want = it.subject === 'pricey' ? 'leave' : it.subject === 'tip' ? 'tip' : 'buy';
      const e = timeline.find((x) => x.t === it.t && x.clientId === it.clientId && x.type === want);
      if (it.subject === 'pricey') assert.ok(e && e.type === 'leave' && e.reason === 'price', 'trop cher : seulement après un départ pour prix');
      else if (it.subject === 'tip') assert.equal(e?.type, 'tip');
      else if (it.subject !== 'press') assert.equal(e?.type, 'buy', it.subject);
      if (it.subject === 'umbrella') assert.ok(rainAt(it.t), 'parapluie : seulement s’il pleut');
      if (['sweat', 'icecream', 'dog', 'wipe'].includes(it.subject)) assert.ok(!rainAt(it.t), it.subject);
      if (it.subject === 'coin' || it.subject === 'change') assert.equal(e.pay, 'cash');
      if (it.subject === 'card') assert.equal(e.pay, 'card');
      if (it.subject === 'cheers') assert.ok(e.qty >= 2);
      if (it.subject === 'kidspill' || it.subject === 'kidwow') assert.ok(lookOfClient(it.clientId, d).kid);
      if (it.subject === 'granny') assert.ok(lookOfClient(it.clientId, d).old);
      if (['wipe', 'count', 'press'].includes(it.subject)) assert.equal(it.look, CAMILLE);
      else assert.equal(it.look.skin, lookOfClient(it.clientId, d).skin, 'couleurs du client de la scène');
    }
  }, 30, 1);
  assert.ok(seen.size >= 15, `sujets vus : ${[...seen].join(', ')}`);
  assert.deepEqual(subjectsFor({type:'leave', reason:'stock'}, {}, {}), []);
  assert.deepEqual(subjectsFor({type:'leave', reason:'price'}, {}, {}), ['pricey']);
  assert.ok(!subjectsFor({type:'buy', pay:'cash', qty:1, t:100}, {}, {rain:false, temp:30}).includes('umbrella'));
  assert.ok(subjectsFor({type:'buy', pay:'cash', qty:1, t:100}, {}, {rain:true, temp:15}).includes('umbrella'));
  assert.deepEqual(subjectsFor({type:'buy', who:'papi', qty:1}, {}, {}), []);
});

test('gros plans : le plan des autres modules et les ventes ne changent pas', () => {
  const {state, ctx, timeline} = dayOf(5, 14);
  const before = JSON.stringify(simulateDay(state, {deliveryMinute:0}).timeline);
  assert.equal(before, JSON.stringify(timeline));
  const all = planRegistered(14, state, {timeline, rainAt:ctx.rainAt, CLOSE:720, report:null, clients:[], items:[]});
  assert.ok(all.filter((it) => it.module === 'closeups').every((it) => it.subject));
});

// faux contexte 2D : accepte tout, compte les appels, vérifie que les nombres sont finis
function fakeCtx() {
  const calls = {n:0, bad:[]};
  const grad = {addColorStop() {}};
  const target = {calls, measureText:(s) => ({width:String(s).length * 10}), createLinearGradient:() => grad, createRadialGradient:() => grad};
  return new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      return (...args) => { calls.n++; for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) calls.bad.push(String(k)); };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

test('gros plans : chaque sujet se dessine sans exception, du début à la fin, sous toutes les lumières', () => {
  const looks = [lookOfClient(1, 3), lookOfClient(7, 9), {...lookOfClient(2, 2), kid:true, long:true}, {...lookOfClient(4, 5), old:true, long:false, hair:'#cfcfcf'}, CAMILLE];
  for (const s of SUBJECT_KEYS) for (const env of [{}, {rain:true}, {eve:true}, {hot:true}]) for (const look of looks) {
    const g = fakeCtx();
    for (let t = 0; t <= SHOW; t += 0.1) drawCloseup(g, s, t, SHOW, look, env, {price:1.5, side:-1});
    assert.ok(g.calls.n > 50, `${s} : rien dessiné`);
    assert.deepEqual(g.calls.bad, [], `${s} : nombre non fini`);
    const h = fakeCtx(); SUBJECTS[s](h, 0.5, look, env, {}); // sans prix
    assert.deepEqual(h.calls.bad, []);
  }
  assert.ok(PW > PH);
});
