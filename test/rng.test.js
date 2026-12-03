import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createRng, randInt, gauss } from '../src/sim/rng.js';
test('même graine, même suite', () => { const a=createRng(42), b=createRng(42); for(let i=0;i<5;i++) assert.equal(a(), b()); });
test('valeurs dans [0,1)', () => { const r=createRng(7); for(let i=0;i<1000;i++){ const v=r(); assert.ok(v>=0 && v<1); } });
test('randInt bornes incluses', () => { const r=createRng(1), seen=new Set(); for(let i=0;i<500;i++) seen.add(randInt(r,1,3)); assert.deepEqual([...seen].sort(), [1,2,3]); });
test('gauss centrée', () => { const r=createRng(3); let s=0; for(let i=0;i<5000;i++) s+=gauss(r); assert.ok(Math.abs(s/5000)<0.05); });
