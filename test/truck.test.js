import { test } from 'node:test';
import assert from 'node:assert/strict';
import { truckPose, TRUCK, RAMP, rampHeight, truckBox, vanModel, vanMeshes, HY } from '../src/render/truck.js';
import '../src/engine/poly3d.js';
import { CAMERA, queueSlot, avoidBox } from '../src/render/scene.js';
import { PLANTER } from '../src/render/planter.js';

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

// nombre de coins (au sol et au toit) du camion dans l'image
const cornersIn = (p) => truckBox(p).corners.reduce((n, [x, z]) => n + [0, 2.45].filter((h) => { const q = view([x, p.y + h, z]); return q && q[0] >= 0 && q[0] <= 960 && q[1] >= 0 && q[1] <= 540; }).length, 0);
const CURB = [-2.4, -2]; // bordure de la promenade côté ville (src/engine/monde3d.js)

test('camion : la rampe d\'accès franchit la bordure côté ville, au bord de l\'image, en partie hors champ', () => {
  assert.ok(RAMP.up[0] < CURB[0] && RAMP.up[1] <= CURB[0] && RAMP.down[0] >= CURB[1] && RAMP.down[1] < -1, 'de la rue à la promenade, sans avancer sur la promenade');
  assert.ok(RAMP.top > 0.15, 'au-dessus de la bordure');
  const pts = [RAMP.x0, RAMP.x1].flatMap((x) => [RAMP.up[0], RAMP.down[1]].map((z) => view([x, 0, z])));
  const inImg = (q) => q && q[0] >= 0 && q[0] <= 960 && q[1] >= 0 && q[1] <= 540;
  assert.ok(pts.some(inImg) && !pts.every(inImg), 'en partie dans l\'image');
  for (const q of pts) assert.ok(!q || (q[0] > 960 * 0.8 && q[1] > 540 * 0.75), `au bord de l'image (en bas à droite), pas au milieu : ${q}`);
  assert.ok(RAMP.x1 < queueSlot(0)[0] + 6 && RAMP.down[1] < queueSlot(0)[1] - 4, 'loin de la file');
});

test('camion : monte tout doucement la rampe d\'accès (capot levé) en entrant dans le champ, puis va se garer', () => {
  let climb = 0, slow = Infinity, partial = 0, top = false, first = null;
  for (let m = 0; m < tIn; m += 0.05) {
    const p = truckPose(m, stay), q = truckPose(m + 0.05, stay);
    if (p.pitch > 0.02) {
      climb++; slow = Math.min(slow, dist(p, q) / 0.05); const n = cornersIn(p); if (n > 0) partial++;
      if (first === null) first = n;
      assert.ok(p.x > RAMP.x0 && p.x < RAMP.x1, 'sur la rampe');
    }
    if (p.pitch > 0.04 && cornersIn(p) >= 4) top = true;
  }
  assert.ok(climb > 20, 'montée pendant plus d\'une minute de jeu');
  assert.ok(first < 8, 'le camion entre dans le champ en montant');
  assert.ok(partial > climb * 0.8, `camion en partie visible pendant la montée : ${partial} / ${climb}`);
  assert.ok(top, 'en haut de la rampe, au moins à moitié dans l\'image');
  assert.ok(slow < 1.2, `vitesse sur la rampe ${slow} m/min`);
  // une fois sur la promenade, le camion reste visible au moins à moitié du temps (demi-tour au bout de la file)
  let after = 0, vis = 0;
  for (let m = 0; m < tIn; m += 0.1) { const p = truckPose(m, stay); if (p.z > 0.5) { after++; if (seen(p)) vis++; } }
  assert.ok(vis > after / 2, `${vis} / ${after}`);
  const mx = (RAMP.x0 + RAMP.x1) / 2, mz = (RAMP.up[1] + RAMP.down[0]) / 2;
  assert.ok(rampHeight(mx, mz) > 0.15 && rampHeight(RAMP.x1 + 0.5, mz) === 0 && rampHeight(mx, RAMP.down[1] + 0.5) === 0 && rampHeight(mx, RAMP.up[0] - 0.5) === 0);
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

// emprise du stand le plus grand (niveau 4, triporteur compris) et de Camille derrière l'étal, de 0 à 2,6 m de haut
const STAND = {x0:-3.1, x1:1.45, z0:2.3, z1:4.55};
const bbox = (pts) => { const q = pts.map(view).filter(Boolean), xs = q.map((v) => v[0]), ys = q.map((v) => v[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const standImg = bbox([STAND.x0, STAND.x1].flatMap((x) => [STAND.z0, STAND.z1].flatMap((z) => [0, 2.6].map((y) => [x, y, z]))));
const truckImg = (p) => bbox(truckBox(p).corners.flatMap(([x, z]) => [0, 2.45].map((h) => [x, p.y + h, z])));
const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

test('camion : repart en marche arrière, lentement, par le chemin de l\'arrivée, et disparaît dans la rue', () => {
  const p = truckPose(tIn + stay + 2, stay), p0 = truckPose(tIn + stay, stay);
  assert.equal(p.phase, 'leave'); assert.ok(p.reverse, 'feux de recul');
  assert.ok(p.x > p0.x && Math.abs(p.yaw - Math.PI) < 1e-9, 'recule vers l\'est, avant vers l\'ouest');
  let down = 0, fast = 0, rampFast = 0;
  for (let m = tIn + stay; m < tIn + stay + tOut; m += 0.05) {
    const q = truckPose(m, stay), r = truckPose(m + 0.05, stay);
    if (!r.visible) break;
    assert.ok(q.reverse, `marche arrière à ${m}`);
    // le camion se déplace à l'opposé de son avant (yaw : avant vers (cos, -sin))
    const mx = r.x - q.x, mz = r.z - q.z, v = Math.hypot(mx, mz) / 0.05;
    if (v > 0.01) assert.ok(mx * Math.cos(q.yaw) - mz * Math.sin(q.yaw) < 0, `recule à ${m}`);
    if (q.z > -2) fast = Math.max(fast, v);
    if (Math.abs(q.pitch) > 0.02) { down++; rampFast = Math.max(rampFast, v); assert.ok(q.x > RAMP.x0 && q.x < RAMP.x1, 'sur la rampe'); }
    // tant qu'il est derrière la file, l'avant reste vers l'ouest : pas de demi-tour devant la caméra
    if (q.z > 6.9 && q.x < 14.2) assert.ok(Math.abs(q.yaw - Math.PI) < 1e-9, `avant vers l'ouest à ${m}`);
  }
  assert.ok(down > 20, 'redescend la rampe en arrière');
  assert.ok(fast < 2, `vitesse sur la promenade ${fast} m/min`); assert.ok(rampFast < 1.2, `vitesse sur la rampe ${rampFast} m/min`);
  assert.ok(tOut > 25 && tOut < 40, `durée du départ ${tOut} min`);
  const last = truckPose(tIn + stay + tOut - 0.01, stay);
  assert.ok(last.z < -6 && cornersIn(last) === 0, 'dans la rue, hors champ');
  assert.equal(truckPose(tIn + stay + tOut, stay).visible, false);
  assert.equal(truckPose(tIn + 1, stay).reverse, false); assert.equal(truckPose(5, stay).reverse, false);
});

test('camion : au départ, ne touche ni le stand ni la jardinière et ne cache ni le stand ni Camille', () => {
  for (let m = tIn + stay; m < tIn + stay + tOut; m += 0.05) {
    const q = truckPose(m, stay), b = truckBox(q), c = Math.cos(q.yaw), sn = Math.sin(q.yaw);
    const over = ([x, z], mg) => { const dx = x - b.cx, dz = z - b.cz; return Math.abs(dx * c - dz * sn) < b.halfLen + mg && Math.abs(dx * sn + dz * c) < b.halfWid + mg; };
    for (let x = STAND.x0; x <= STAND.x1; x += 0.25) for (let z = STAND.z0; z <= STAND.z1; z += 0.25) assert.ok(!over([x, z], 0.1), `stand (${x}, ${z}) à ${m}`);
    for (let x = PLANTER.x0; x <= PLANTER.x1; x += 0.2) for (let z = PLANTER.z0; z <= PLANTER.z1; z += 0.1) assert.ok(!over([x, z], 0.1), `jardinière (${x}, ${z}) à ${m}`);
    // vu de la caméra de jeu, le camion ne recouvre le stand que s'il est tout entier derrière (au-delà de Camille)
    if (overlap(truckImg(q), standImg)) assert.ok(b.z0 > STAND.z1 + 0.3, `devant le stand à l'image à ${m}`);
  }
});

test('camion : les passants le contournent sans descendre dans la rue, même sur la rampe', () => {
  for (let m = 0; m < tIn + stay + tOut; m += 0.25) {
    const p = truckPose(m, stay); if (!p.visible) continue;
    const b = truckBox(p);
    for (let x = b.x0 - 3; x <= b.x1 + 3; x += 0.25) for (const z of [-1.8, 0, 1.5, 4.9, 6, 8.2]) for (const side of [-1, 1]) {
      const z2 = avoidBox(x, z, b, side);
      assert.ok(z2 >= CURB[1] - 1e-9, `dans la rue : ${z} → ${z2} à ${m}`);
      if (x > b.x0 && x < b.x1 && z2 !== z) assert.ok(z2 < b.z0 || z2 > b.z1, `contourné : ${z2} à ${m}`);
    }
  }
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
