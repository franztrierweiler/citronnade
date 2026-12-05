import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { demandClass } from '../src/sim/weather.js';
import { saveGame, loadGame, loadDay, saveRecord, loadRecord, exportGame, importGame, clearDays, previousSnapshot, resetGame, migrate, SAVE_KEY } from '../src/save.js';

const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

test('aller-retour', () => { const st = mem(), s = initialState(4); assert.deepEqual(saveGame(st, s), { ok: true, snapshot: true }); assert.deepEqual(loadGame(st), s); });
test('instantané par jour', () => { const st = mem(); saveGame(st, { ...initialState(4), day: 3 }); assert.equal(loadDay(st, 3).day, 3); });
test('stockage indisponible', () => { const broken = { getItem() { throw 0; }, setItem() { throw 0; } }; assert.deepEqual(saveGame(broken, initialState(1)), { ok: false, snapshot: false }); assert.equal(loadGame(broken), null); assert.equal(loadDay(broken, 1), null); assert.equal(saveRecord(broken, { profit: 1 }), false); assert.equal(loadRecord(broken), null); });
test('meilleur record gardé', () => { const st = mem(); saveRecord(st, { profit: 2000 }); assert.equal(saveRecord(st, { profit: 1500 }), true); assert.equal(loadRecord(st).profit, 2000); });
test('export/import', () => { const s = initialState(8); assert.deepEqual(importGame(exportGame(s)), s); assert.throws(() => importGame('{"version":9}'), /invalide/); });
test('import invalide', () => {
  for (const t of ['pas du json', 'null', '[]', JSON.stringify({ ...initialState(1), weather: [] }), JSON.stringify({ ...initialState(1), money: 'x' }), JSON.stringify({ ...initialState(1), stock: null })])
    assert.throws(() => importGame(t), /Fichier de partie invalide/);
});
test('données absentes ou illisibles', () => { const st = mem(); assert.equal(loadGame(st), null); st.setItem('citronnade.v2', '{x'); assert.equal(loadGame(st), null); assert.equal(loadDay(st, 2), null); assert.equal(loadRecord(st), null); });

test('instantané en échec, partie sauvegardée : échec signalé à part', () => {
  const st = mem(), set = st.setItem;
  st.setItem = (k, v) => { if (k !== SAVE_KEY) throw new Error('plein'); set(k, v); };
  const s = { ...initialState(4), day: 5 };
  assert.deepEqual(saveGame(st, s), { ok: true, snapshot: false });
  assert.deepEqual(loadGame(st), s);
});
test('7 derniers instantanés gardés ; effacés pour un nouvel été', () => {
  const st = mem();
  for (let day = 1; day <= 12; day++) saveGame(st, { ...initialState(4), day });
  for (let day = 1; day <= 5; day++) assert.equal(loadDay(st, day), null, `jour ${day}`);
  for (let day = 6; day <= 12; day++) assert.equal(loadDay(st, day).day, day);
  clearDays(st);
  for (let day = 1; day <= 12; day++) assert.equal(loadDay(st, day), null);
  assert.equal(loadGame(st).day, 12); // la partie elle-même reste
});
test('forme complète exigée à l’import et au chargement', () => {
  const s = initialState(3);
  const bad = [
    { ...s, messages: null }, { ...s, ads: [1] }, { ...s, pending: [3] }, { ...s, order: { lemonsKg: 1 } },
    { ...s, stock: { ...s.stock, cups: 'x' } }, { ...s, stock: { ...s.stock, lemons: [{ kg: 1 }] } },
    { ...s, equipment: { ...s.equipment, press: 2 } }, { ...s, equipment: { ...s.equipment, tpe: 'non' } },
    { ...s, history: [null] }, { ...s, history: ['x'] }, { ...s, day: 70 }, { ...s, weather: Array(62).fill(1) },
  ];
  for (const b of bad) {
    assert.throws(() => importGame(JSON.stringify(b)), /Fichier de partie invalide/);
    const st = mem(); st.setItem(SAVE_KEY, JSON.stringify(b));
    assert.equal(loadGame(st), null);
  }
});
test('jour de repli : instantané de la même partie, sinon null', () => {
  const st = mem(), s = { ...initialState(4), day: 10 };
  assert.equal(previousSnapshot(st, s), null);
  saveGame(st, { ...initialState(5), day: 6 });  // autre partie
  assert.equal(previousSnapshot(st, s), null);
  saveGame(st, { ...initialState(4), day: 6 });
  saveGame(st, { ...initialState(4), day: 8 });  // trop récent (3 jours avant au plus tôt)
  assert.equal(previousSnapshot(st, s).day, 6);
});

test('remise à zéro : nouvel été au jour 1, instantanés effacés, record gardé', () => {
  const st = mem();
  for (let day = 1; day <= 9; day++) saveGame(st, { ...initialState(4), day, money: 300 });
  saveRecord(st, { profit: 2500 });
  assert.equal(resetGame(st, 77), true);
  const s = loadGame(st);
  assert.deepEqual(s, initialState(77));
  for (let day = 2; day <= 9; day++) assert.equal(loadDay(st, day), null, `jour ${day}`);
  assert.equal(loadRecord(st).profit, 2500);
});
test('remise à zéro : stockage indisponible signalé', () => {
  assert.equal(resetGame({ getItem() { throw 0; }, setItem() { throw 0; }, removeItem() { throw 0; } }, 3), false);
});

test('partie V1.2 chargée : même jour, nouveaux champs vides', () => {
  const v12 = { ...initialState(6), day: 12, money: 140 };
  delete v12.specialDays; delete v12.loyal; delete v12.invites;
  v12.history = [{ day: 11, revenue: 30, costs: { goods: 5, ads: 0, fees: 0, total: 5 } }];
  const st = mem(); st.setItem(SAVE_KEY, JSON.stringify(v12));
  const s = loadGame(st);
  assert.ok(s);
  assert.equal(s.day, 12);
  assert.equal(s.money, 140);
  assert.deepEqual([s.specialDays, s.loyal, s.invites], [[], [], []]);
  const slot = v12.weather[10].slots[1];
  assert.deepEqual(s.history[0], { ...v12.history[0], special: false, middle: { temp: slot.temp, demandClass: demandClass(slot) } });
  assert.deepEqual(importGame(JSON.stringify(v12)), s);
  st.setItem(`${SAVE_KEY}.day.9`, JSON.stringify({ ...v12, day: 9 }));
  assert.deepEqual(previousSnapshot(st, s).specialDays, []);
  assert.deepEqual(migrate(s), s);
  assert.equal(migrate(null), null);
});
test('nouveaux champs vérifiés', () => {
  const s = initialState(3);
  for (const b of [{ ...s, specialDays: ['x'] }, { ...s, loyal: [1] }, { ...s, invites: null }])
    assert.throws(() => importGame(JSON.stringify(b)), /Fichier de partie invalide/);
});

// Review Focus 4 (V3) : partie sauvegardée par la V2.0 (fixtures/save-v2.0.json, écrite par le code de la V2.0, commit 993459e,
// au matin du jour 10) : reprise au même jour, drone non acheté, journée et soirée sans erreur.
test('partie V2.0 reprise en V3 : même jour, sans drone, journée jouable', async () => {
  const { readFileSync } = await import('node:fs');
  const { openDay, closeDay } = await import('../src/flow.js');
  const { adviseOrder } = await import('../src/sim/advisor.js');
  const { challengeStatus } = await import('../src/sim/challenges.js');
  const { droneGrounded, droneStatus } = await import('../src/sim/drone.js');
  const text = readFileSync(new URL('./fixtures/save-v2.0.json', import.meta.url), 'utf8'), v20 = JSON.parse(text);
  const st = mem();
  st.setItem(SAVE_KEY, text);
  const s = loadGame(st);
  assert.ok(s, 'partie valide');
  assert.equal(s.day, 10);
  assert.equal(s.money, v20.money);
  assert.ok(!s.equipment.drone, 'drone non acheté');
  assert.equal(droneGrounded(s), null);
  assert.deepEqual(s.history, v20.history);
  assert.deepEqual(importGame(text), s);
  const o = openDay(s);
  assert.equal(o.day.morning.day, 10);
  assert.equal(o.day.result.report.drone, undefined, 'pas de bilan du drone');
  assert.equal(o.day.result.report.costs.drone, undefined);
  assert.equal(droneStatus(o.day.morning, o.day.result.timeline, 300), null);
  const c = closeDay(o.state, o.day.result);
  assert.equal(c.state.day, 11);
  assert.ok(Number.isFinite(c.state.money));
  assert.ok(adviseOrder(c.state).order);
  assert.equal(challengeStatus(c.state).find((x) => x.id === 'drone').progress, 0);
  assert.throws(() => importGame(JSON.stringify({ ...v20, equipment: { ...v20.equipment, drone: 'oui' } })), /invalide/);
});
