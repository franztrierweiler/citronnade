import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { saveGame, loadGame, loadDay, saveRecord, loadRecord, exportGame, importGame, clearDays, previousSnapshot, resetGame, SAVE_KEY } from '../src/save.js';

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
