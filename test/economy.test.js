import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUPPLY_MEAN, supplierPrices, orderCost } from '../src/sim/economy.js';

test('prix du jour bornés', () => { for(let d=1;d<=62;d++){ const p=supplierPrices(9,d,true); for(const k in SUPPLY_MEAN) assert.ok(p[k]>=SUPPLY_MEAN[k]*0.8-1e-9 && p[k]<=SUPPLY_MEAN[k]*1.2*1.1+1e-9); } });
test('déterministe', () => assert.deepEqual(supplierPrices(9,5,false), supplierPrices(9,5,false)));
test('coût', () => assert.equal(orderCost({lemonsKg:2,sugarKg:1,iceKg:10,cups100:1},{lemonsKg:3,sugarKg:1.5,iceKg:1,cups100:5}), 22.5));
