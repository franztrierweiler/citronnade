import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planHorses, horsePose, drawRider, distAt, timeAt, dryMorning, HORSES_N, LATEST, X_OUT, Z_MIN, V_WALK, V_TROT, GAP, COATS, sounds } from '../src/render/horses.js';
import { planRegistered, registered, unregisterAnimations, registerAnimations, moduleRng } from '../src/render/registry.js';
import { minShore } from '../src/render/tides.js';
import { SWEEP } from '../src/render/east.js';
import { itemPriority, PRIO } from '../src/render/density.js';
import { initialState } from '../src/sim/game.js';
import { isGreyDay } from '../src/sim/grey.js';
import '../src/render/modules.js';

const ctxFor = (seed, day, items = []) => ({rng:moduleRng(seed, day, 'horses'), items});
const stateOf = (seed, day) => ({...initialState(seed), day});
const all = (fn) => { for (let seed = 1; seed <= 40; seed++) { const s = initialState(seed); for (let d = 1; d <= s.weather.length; d++) fn(seed, d, s); } };

test('chevaux : module enregistré, ambiance pour density.js', () => {
  const mod = registered().find((m) => m.id === 'horses');
  assert.ok(mod && mod.draw && mod.sounds.sabots === sounds.sabots);
  assert.equal(itemPriority({n:HORSES_N, module:'horses'}), PRIO.ambient);
});

test('chevaux : le matin, de 9 h à 10 h 30 au plus, 3 à 6 chevaux, déterministe', () => {
  all((seed, d) => {
    const it = planHorses(d, stateOf(seed, d), ctxFor(seed, d));
    if (!it) return;
    assert.equal(it.n, HORSES_N);
    assert.ok(it.t === 0 && it.dur > 30 && it.t + it.dur <= LATEST, `graine ${seed} jour ${d} : ${it.t} + ${it.dur}`);
    assert.ok(it.count >= 3 && it.count <= 6 && it.look.length === it.count);
    for (const lk of it.look) assert.ok(COATS[lk.coat]);
    assert.deepEqual(planHorses(d, stateOf(seed, d), ctxFor(seed, d)), it);
  });
});

test('chevaux : jamais sous la pluie du matin, ni à marée haute, ni avec le club de natation', () => {
  all((seed, d, s) => {
    const it = planHorses(d, stateOf(seed, d), ctxFor(seed, d));
    if (!it) return;
    assert.ok(!s.weather[d - 1].slots[0].rain, `graine ${seed} jour ${d}`);
    assert.ok(minShore(seed, d, 0, LATEST) >= it.z + it.drift + 3.4, 'sable mouillé découvert');
  });
  assert.equal(dryMorning({slots:[{rain:false}, {rain:false}, {rain:false}]}, (t) => t === 45), false);
  for (let seed = 1; seed <= 40; seed++) for (let d = 1; d <= 62; d++)
    assert.equal(planHorses(d, stateOf(seed, d), ctxFor(seed, d, [{n:151, t:20, dur:30}])), null);
});

test('chevaux : la plupart des matins secs, pas tous ; moins les jours gris', () => {
  let dry = 0, seen = 0, grey = 0, greySeen = 0;
  all((seed, d, s) => {
    const w = s.weather[d - 1];
    if (w.slots[0].rain) return;
    const it = planHorses(d, stateOf(seed, d), ctxFor(seed, d));
    if (isGreyDay(w)) { grey++; if (it) greySeen++; } else { dry++; if (it) seen++; }
  });
  const k = seen / dry;
  assert.ok(k > 0.4 && k < 0.8, `beaux matins : ${seen} / ${dry}`);
  assert.ok(grey === 0 || greySeen / grey < k, `jours gris : ${greySeen} / ${grey}`);
});

test('chevaux : file au pas (et au trot), du côté est vers la gauche du champ, valeurs finies', () => {
  let trots = 0;
  all((seed, d) => {
    const it = planHorses(d, stateOf(seed, d), ctxFor(seed, d));
    if (!it) return;
    if (it.trot) trots++;
    let prev = null;
    for (let m = 0; m < it.dur; m += 0.5) {
      const p = horsePose(it, m);
      assert.equal(p.horses.length, it.count);
      for (const h of p.horses) {
        for (const v of [h.x, h.y, h.z, h.ph, h.rise]) assert.ok(Number.isFinite(v), `graine ${seed} jour ${d} m ${m}`);
        assert.ok(h.ph >= 0 && h.ph < 1 && h.dir === -1);
        assert.ok(h.z >= Z_MIN - 0.3, 'sur le sable mouillé, côté mer');
        assert.ok(h.z > 62 + 1.3 + 1, 'au large du tracteur cribleur (z ≤ 62)');
      }
      for (let i = 1; i < it.count; i++) assert.ok(Math.abs(p.horses[i].x - p.horses[i - 1].x - GAP) < 1e-9);
      if (prev) { const v = (prev.horses[0].x - p.horses[0].x) / 0.5; assert.ok(v >= V_WALK - 1e-9 && v <= V_TROT + 1e-9, `vitesse ${v}`); }
      prev = p;
    }
    assert.ok(horsePose(it, it.dur).horses[it.count - 1].x <= X_OUT + 1e-9, 'le dernier est sorti du champ');
    assert.ok(Math.abs(timeAt(it, distAt(it, 37)) - 37) < 1e-9);
  });
  assert.ok(trots > 50, `${trots} jours au trot`);
  // tracteur du matin : son trajet reste en deçà de z = 62
  for (let s = 0; s <= SWEEP.len; s += 1) assert.ok(SWEEP.at(s).z <= 62);
});

test('chevaux : dessin sans erreur sur un contexte factice, au pas et au trot', () => {
  const calls = [];
  const g = {save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {}, ellipse() {},
    set strokeStyle(v) { calls.push(v); }, set fillStyle(v) { calls.push(v); }, set lineWidth(v) { assert.ok(Number.isFinite(v)); }, set lineCap(v) {}};
  const old = {P:globalThis.P, ell:globalThis.ell, poly:globalThis.poly, rrect:globalThis.rrect};
  const check = (...a) => { for (const v of a.flat(2)) if (typeof v === 'number') assert.ok(Number.isFinite(v)); };
  Object.assign(globalThis, {P:check, ell:check, poly:check, rrect:check});
  try {
    for (const coat of Object.keys(COATS)) for (const gait of ['walk', 'trot']) for (let ph = 0; ph < 1; ph += 0.05)
      drawRider(g, {coat, blaze:true, socks:2, helmet:'#202020', top:'#c0392b', pad:'#1f3a6e', skin:'#e0ac85', hair:'#3a2a1e', tail:true, vest:ph > 0.5}, {gait, ph, rise:0.5, dir:-1});
  } finally { Object.assign(globalThis, old); }
  assert.ok(calls.length > 100);
});

test('chevaux : générateur propre, le plan des autres modules ne change pas', () => {
  const mod = registered().find((m) => m.id === 'horses');
  for (const seed of [3, 9]) for (const d of [2, 5, 11, 20]) {
    const s = stateOf(seed, d), ctx = {reserve:(t) => t, visitDur:(st) => st.length * 6 + 4, items:[], CLOSE:720};
    const strip = (its) => JSON.stringify(its.filter((it) => it.module !== 'horses'));
    const withH = strip(planRegistered(d, s, ctx));
    unregisterAnimations('horses');
    try { assert.equal(strip(planRegistered(d, s, ctx)), withH); } finally { registerAnimations(mod); }
  }
});
