import { test } from 'node:test';
import assert from 'node:assert/strict';
import { truckPose, TRUCK, RAMP, rampHeight, truckBox, vanModel, vanMeshes, HY } from '../src/render/truck.js';
import '../src/engine/poly3d.js';
import { CAMERA, queueSlot } from '../src/render/scene.js';

const {tIn, tOut} = TRUCK, stay = 20;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// projection de la caméra de jeu (même calcul que T.camera / T.project de src/engine/poly3d.js, image 960×540)
const view = (() => {
  const [px, py, pz] = CAMERA.pos, d = CAMERA.target.map((v, i) => v - CAMERA.pos[i]);
  const yaw = Math.atan2(d[0], d[2]), pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])), f = 480 / Math.tan(CAMERA.fov * Math.PI / 360);
  return ([x, y, z]) => {
    const dx = x - px, dy = y - py, dz = z - pz, x1 = dx * Math.cos(yaw) - dz * Math.sin(yaw), z1 = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const y2 = dy * Math.cos(pitch) - z1 * Math.sin(pitch), z2 = dy * Math.sin(pitch) + z1 * Math.cos(pitch);
    return z2 < 0.05 ? null : [480 + f * x1 / z2, 270 - f * y2 / z2];
  };
})();
// le camion entier (coins au sol et au toit) est dans l'image
const seen = (p) => truckBox(p).corners.every(([x, z]) => [0, 2.45].every((h) => { const q = view([x, p.y + h, z]); return q && q[0] >= 0 && q[0] <= 960 && q[1] >= 0 && q[1] <= 540; }));

test('camion : arrive de la rue, hors champ, puis se gare le long de la promenade, derrière le stand', () => {
  const p0 = truckPose(0, stay);
  assert.equal(p0.phase, 'arrive'); assert.ok(p0.z < -6, 'dans la rue');
  assert.ok(truckBox(p0).corners.every(([x, z]) => { const q = view([x, 0, z]); return !q || q[0] > 960 || q[1] > 540; }), 'hors champ');
  for (const m of [tIn, tIn + stay / 2, tIn + stay - 0.01]) {
    const p = truckPose(m, stay);
    assert.equal(p.phase, 'parked');
    assert.ok(Math.abs(p.x - TRUCK.park[0]) < 1e-6 && Math.abs(p.z - TRUCK.park[1]) < 1e-6);
    assert.ok(Math.abs(p.yaw - Math.PI) < 1e-9, 'garé vers l\'ouest, étal et inscription vers la caméra et le stand');
    assert.equal(p.pitch, 0); assert.equal(p.y, 0);
    assert.ok(seen(p), 'garé dans le champ');
  }
  assert.ok(TRUCK.park[1] - 1 > 4.5 && TRUCK.park[1] + 1.3 < 8.45, 'derrière Camille, avant les bancs');
});

test('camion : la rampe d\'accès est côté ville, dans le champ de la caméra', () => {
  for (const x of [RAMP.up[0], RAMP.down[1]]) for (const z of [RAMP.z0, RAMP.z1]) {
    const q = view([x, 0, z]); assert.ok(q && q[0] > 0 && q[0] < 960 && q[1] > 0 && q[1] < 540, `coin ${x}, ${z}`);
  }
  assert.ok(RAMP.z1 < queueSlot(0)[1] - 1, 'avant la file');
});

test('camion : monte tout doucement la rampe d\'accès (capot levé), entièrement visible, puis va se garer', () => {
  let climb = 0, slow = Infinity, hidden = 0, top = false;
  for (let m = 0; m < tIn; m += 0.05) {
    const p = truckPose(m, stay), q = truckPose(m + 0.05, stay);
    if (p.pitch > 0.02) { climb++; slow = Math.min(slow, dist(p, q) / 0.05); if (!seen(p)) hidden++; }
    if (p.y > RAMP.top * 0.7 && seen(p)) top = true;
  }
  assert.ok(climb > 20, 'montée visible pendant plus d\'une minute de jeu');
  assert.equal(hidden, 0, 'tout le camion est dans l\'image pendant la montée');
  assert.ok(top, 'en haut de la rampe, dans l\'image');
  assert.ok(slow < 1.2, `vitesse sur la rampe ${slow} m/min`);
  // du haut de la rampe au stationnement, le camion reste visible au moins à moitié du temps (demi-tour au bout de la file)
  let after = 0, vis = 0;
  for (let m = 0; m < tIn; m += 0.1) { const p = truckPose(m, stay); if (p.x > RAMP.down[1] || p.z > 3) { after++; if (seen(p)) vis++; } }
  assert.ok(vis > after / 2, `${vis} / ${after}`);
  const mid = (RAMP.up[1] + RAMP.down[0]) / 2;
  assert.ok(rampHeight(mid, (RAMP.z0 + RAMP.z1) / 2) > 0.15 && rampHeight(mid, RAMP.z1 + 1) === 0 && rampHeight(RAMP.up[0] - 1, RAMP.z0 + 0.5) === 0);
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

test('camion : ne roule jamais sur la file, même longue (12 places)', () => {
  // client : disque de 0,3 m autour de sa place ; camion : rectangle de truckBox, marge de 0,2 m
  const inside = (p, [x, z]) => { const c = Math.cos(p.yaw), sn = Math.sin(p.yaw), b = truckBox(p), dx = x - b.cx, dz = z - b.cz;
    const along = dx * c - dz * sn, across = dx * sn + dz * c; return Math.abs(along) < b.halfLen + 0.5 && Math.abs(across) < b.halfWid + 0.5; };
  for (let m = 0; m < tIn + stay + tOut; m += 0.1) {
    const p = truckPose(m, stay);
    for (let r = 0; r < 12; r++) assert.ok(!inside(p, queueSlot(r)), `place ${r} à ${m}`);
  }
});

test('camion : emprise au sol (truckBox) qui contient le camion, étal ouvert compris une fois garé', () => {
  const p = truckPose(tIn + 1, stay), b = truckBox(p);
  assert.ok(b.x0 <= TRUCK.park[0] - 2.2 && b.x1 >= TRUCK.park[0] + 2.2);
  assert.ok(b.z0 <= TRUCK.park[1] - 1.6, 'étal et auvent côté caméra'); assert.ok(b.z1 >= TRUCK.park[1] + 1);
  assert.equal(b.corners.length, 4);
  const q = truckPose(tIn + stay + 2, stay), bq = truckBox(q);
  assert.ok(bq.z0 > b.z0, 'volet fermé en roulant');
});

test('camion : maquette de Citroën Type H (tôle ondulée, ailes rondes, phares, calandre, pare-brise en deux vitres)', () => {
  globalThis.T = globalThis.CAM.P3;
  const m = vanModel(), pts = m.body.flatMap((x) => x.verts);
  assert.ok(m.parts.ribs >= 15, `nervures verticales de la caisse : ${m.parts.ribs}`);
  assert.equal(m.parts.fenders, 2); assert.equal(m.parts.headlights, 2);
  assert.ok(m.parts.grilleBars >= 5 && m.parts.hoodRibs >= 4 && m.parts.roofRibs >= 3);
  assert.equal(m.parts.windshieldPillars, 3, 'deux vitres séparées par un montant central');
  const span = (k) => [Math.min(...pts.map((v) => v[k])), Math.max(...pts.map((v) => v[k]))];
  const [x0, x1] = span(0), [, y1] = span(1), low = pts.filter((v) => v[1] < 1.6), z0 = Math.min(...low.map((v) => v[2])), z1 = Math.max(...low.map((v) => v[2])); // largeur hors rétroviseurs
  assert.ok(x1 - x0 > 4.2 && x1 - x0 < 4.6, `longueur ${x1 - x0}`);
  assert.ok(y1 > 2.25 && y1 < 2.45, `hauteur ${y1}`);
  assert.ok(z1 - z0 > 1.95 && z1 - z0 < 2.2, `largeur ${z1 - z0}`);
  assert.ok(HY.frontAxle - HY.rearAxle > 2.4 && HY.frontAxle - HY.rearAxle < 2.7, 'empattement d\'environ 2,5 m');
  assert.ok(HY.wheel < 0.36, 'petites roues');
  // capot court tombant vers l'avant : le nez est plus bas que le pied du pare-brise
  const hood = pts.filter((v) => v[2] > 0.7 && v[2] < 1.3 && v[0] > 3.7);
  const top = (xa, xb) => Math.max(...hood.filter((v) => v[0] >= xa && v[0] <= xb).map((v) => v[1]));
  assert.ok(top(3.7, 3.9) > 1.35 && top(4.3, 4.4) < 1.05);
  for (const p of [truckPose(5, 20), truckPose(TRUCK.tIn + 1, 20)]) {
    const faces = vanMeshes(p, true).reduce((s, x) => s + x.faces.length, 0);
    assert.ok(faces < 1300, `coût de rendu : ${faces} faces`);
  }
});
