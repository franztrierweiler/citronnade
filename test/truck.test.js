import { test } from 'node:test';
import assert from 'node:assert/strict';
import { truckPose, TRUCK, rampHeight } from '../src/render/truck.js';

const {tIn, tOut} = TRUCK, stay = 20;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('camion : arrive de la rue, hors champ, puis se gare le long de la promenade, loin de la file', () => {
  const p0 = truckPose(0, stay);
  assert.equal(p0.phase, 'arrive'); assert.ok(p0.z < -6 && p0.x < 0, 'dans la rue, hors champ');
  for (const m of [tIn, tIn + stay / 2, tIn + stay - 0.01]) {
    const p = truckPose(m, stay);
    assert.equal(p.phase, 'parked');
    assert.ok(Math.abs(p.x - TRUCK.park[0]) < 1e-6 && Math.abs(p.z - TRUCK.park[1]) < 1e-6);
    assert.ok(Math.abs(p.yaw - Math.PI) < 1e-9, 'garé vers l\'ouest, étal et inscription vers la caméra et le stand');
    assert.equal(p.pitch, 0); assert.equal(p.y, 0);
  }
  assert.ok(TRUCK.park[1] - 1 > 4.5 && TRUCK.park[1] + 1.3 < 8.45, 'derrière Camille, avant les bancs');
});

test('camion : monte tout doucement la rampe d\'accès (capot levé), puis redescend à plat', () => {
  let climb = 0, slow = Infinity;
  for (let m = 0; m < tIn; m += 0.05) {
    const p = truckPose(m, stay), q = truckPose(m + 0.05, stay);
    if (p.pitch > 0.02) { climb++; slow = Math.min(slow, dist(p, q) / 0.05); }
  }
  assert.ok(climb > 20, 'montée visible pendant plus d\'une minute de jeu');
  assert.ok(slow < 1.2, `vitesse sur la rampe ${slow} m/min`);
  assert.ok(rampHeight(-2.2) > 0.15 && rampHeight(-6) === 0 && rampHeight(1) === 0);
});

test('camion : trajectoire continue, cap sans à-coup, ralentit avant de se garer', () => {
  for (let m = 0; m < tIn + stay + tOut; m += 0.05) {
    const p = truckPose(m, stay), q = truckPose(m + 0.05, stay);
    if (!q.visible) break;
    assert.ok(dist(p, q) < 0.4, `saut à ${m}`);
    const dy = Math.abs(Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw)));
    assert.ok(dy < 0.08, `cap à ${m}`);
  }
  const late = dist(truckPose(tIn - 0.5, stay), truckPose(tIn, stay));
  const mid = dist(truckPose(tIn - 5, stay), truckPose(tIn - 4.5, stay));
  assert.ok(late < mid);
});

test('camion : repart vers l\'ouest après la livraison et disparaît', () => {
  const p = truckPose(tIn + stay + tOut / 2, stay);
  assert.equal(p.phase, 'leave'); assert.ok(p.x < TRUCK.park[0]);
  assert.equal(truckPose(tIn + stay + tOut, stay).visible, false);
});

test('camion : ne roule jamais sur les cinq premières places de la file', () => {
  const inside = (p, x, z) => { const c = Math.cos(p.yaw), sn = Math.sin(p.yaw), dx = x - p.x, dz = z - p.z;
    const along = dx * c - dz * sn, across = dx * sn + dz * c; return Math.abs(along) < 2.4 && Math.abs(across) < 1.2; };
  for (let m = 0; m < tIn + stay + tOut; m += 0.1) {
    const p = truckPose(m, stay);
    for (let r = 0; r < 5; r++) assert.ok(!inside(p, 1.5 + 1.1 * r, 3.4), `place ${r} à ${m}`);
  }
});
