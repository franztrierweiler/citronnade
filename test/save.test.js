import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/sim/game.js';
import { saveGame, loadGame, loadDay, saveRecord, loadRecord, exportGame, importGame } from '../src/save.js';

const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

test('aller-retour', () => { const st = mem(), s = initialState(4); assert.equal(saveGame(st, s), true); assert.deepEqual(loadGame(st), s); });
test('instantané par jour', () => { const st = mem(); saveGame(st, { ...initialState(4), day: 3 }); assert.equal(loadDay(st, 3).day, 3); });
test('stockage indisponible', () => { const broken = { getItem() { throw 0; }, setItem() { throw 0; } }; assert.equal(saveGame(broken, initialState(1)), false); assert.equal(loadGame(broken), null); assert.equal(loadDay(broken, 1), null); assert.equal(saveRecord(broken, { profit: 1 }), false); assert.equal(loadRecord(broken), null); });
test('meilleur record gardé', () => { const st = mem(); saveRecord(st, { profit: 2000 }); assert.equal(saveRecord(st, { profit: 1500 }), true); assert.equal(loadRecord(st).profit, 2000); });
test('export/import', () => { const s = initialState(8); assert.deepEqual(importGame(exportGame(s)), s); assert.throws(() => importGame('{"version":9}'), /invalide/); });
test('import invalide', () => {
  for (const t of ['pas du json', 'null', '[]', JSON.stringify({ ...initialState(1), weather: [] }), JSON.stringify({ ...initialState(1), money: 'x' }), JSON.stringify({ ...initialState(1), stock: null })])
    assert.throws(() => importGame(t), /Fichier de partie invalide/);
});
test('données absentes ou illisibles', () => { const st = mem(); assert.equal(loadGame(st), null); st.setItem('citronnade.v2', '{x'); assert.equal(loadGame(st), null); assert.equal(loadDay(st, 2), null); assert.equal(loadRecord(st), null); });
