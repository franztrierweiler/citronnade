import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STANDS, PRESSES, ITEMS, ADS, equipmentBonus, refBonus, adMultiplier, canBuy } from '../src/sim/catalog.js';

const eq = { stand: 5, press: 'main', caisse: false, tpe: true, phone: true };
test('bonus additionnés', () => assert.ok(Math.abs(equipmentBonus(eq) - 0.85) < 1e-9));
test('prix de référence', () => assert.ok(Math.abs(refBonus({ ...eq, caisse: true }, 50) - (1.5 + 0.5 + 0.2)) < 1e-9));
test('prix de référence sans luxe ni caisse', () => assert.equal(refBonus({ stand: 2 }, 0), 0.30));
test('affiches décroissantes', () => {
  const a = [{ type: 'affiches', day: 3, eff: 1 }];
  assert.ok(Math.abs(adMultiplier(a, 3, 0) - 1.15) < 1e-9);
  assert.ok(Math.abs(adMultiplier(a, 7, 0) - 1.03) < 1e-9);
  assert.equal(adMultiplier(a, 8, 0), 1);
  assert.equal(adMultiplier(a, 2, 0), 1);
});
test('voiture : deux dernières tranches', () => {
  const a = [{ type: 'voiture', day: 3, eff: 1 }];
  assert.equal(adMultiplier(a, 3, 0), 1);
  assert.ok(Math.abs(adMultiplier(a, 3, 1) - 1.35) < 1e-9);
});
test('avion : dernière tranche, efficacité', () => {
  const a = [{ type: 'avion', day: 3, eff: 0.7 }];
  assert.equal(adMultiplier(a, 3, 1), 1);
  assert.ok(Math.abs(adMultiplier(a, 3, 2) - 1.42) < 1e-9);
});
test('catalogue', () => {
  assert.equal(STANDS.length, 6);
  assert.equal(STANDS[5].cost, 2500);
  assert.equal(PRESSES.electrique.needsStand, 5);
  assert.equal(ITEMS.luxe.qty, 50);
  assert.equal(ADS.avion.slots, 1);
});
test('stand dans l\'ordre, presse électrique avec le triporteur', () => {
  assert.equal(canBuy({ money: 999, equipment: { stand: 0, press: 'main' } }, 'stand2').reason, 'niveau');
  assert.equal(canBuy({ money: 999, equipment: { stand: 3, press: 'main' } }, 'electrique').reason, 'niveau');
  assert.equal(canBuy({ money: 10, equipment: { stand: 0, press: 'main' } }, 'stand1').reason, 'argent');
  assert.deepEqual(canBuy({ money: 40, equipment: { stand: 0, press: 'main' } }, 'stand1'), { ok: true });
});
test('déjà possédé', () => {
  assert.equal(canBuy({ money: 999, equipment: { stand: 0, press: 'manivelle', tpe: true } }, 'tpe').reason, 'deja');
  assert.equal(canBuy({ money: 999, equipment: { stand: 0, press: 'manivelle' } }, 'manivelle').reason, 'deja');
  assert.equal(canBuy({ money: 999, equipment: { stand: 0, press: 'main' } }, 'caisse').ok, true);
});
test('luxe rachetable, argent', () => {
  assert.equal(canBuy({ money: 60, equipment: { stand: 0, press: 'main' } }, 'luxe').ok, true);
  assert.equal(canBuy({ money: 59, equipment: { stand: 0, press: 'main' } }, 'luxe').reason, 'argent');
  assert.equal(canBuy({ money: 10, equipment: { stand: 0, press: 'main' } }, 'colonne').reason, 'argent');
});
test('noms des stands du § 11', () => {
  assert.deepEqual(STANDS.map(s => s.name), ['Table pliante', 'Table avec rallonges', 'Table à roulettes et auvent', 'Table de luxe', 'Très belle table', 'Triporteur de luxe']);
});
test('article inconnu', () => {
  const st = { money: 999, equipment: { stand: 0, press: 'main' } };
  assert.throws(() => canBuy(st, 'toString'), /article inconnu/);
  assert.throws(() => canBuy(st, 'constructor'), /article inconnu/);
});
test('presse inférieure ou égale : deja', () => {
  const st = { money: 999, equipment: { stand: 5, press: 'colonne' } };
  assert.equal(canBuy(st, 'manivelle').reason, 'deja');
  assert.equal(canBuy(st, 'colonne').reason, 'deja');
  assert.equal(canBuy(st, 'electrique').ok, true);
});
