import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunsetHour, nightLevel, skyKind, lightAt, buildClients, clientPos, queueSlot, SPEED, placeBubbles, bubbleLines, avoidBox } from '../src/render/scene.js';
import { PHRASES } from '../src/render/phrases.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

test('coucher du soleil : 22 h le jour 1, 20 h 45 le jour 62, linéaire', () => {
  near(sunsetHour(1), 22); near(sunsetHour(62), 20.75); near(sunsetHour(31.5), 21.375);
});

test('crépuscule de 45 minutes avant la nuit complète', () => {
  // jour 62 : coucher 20 h 45 = minute 705 depuis 9 h
  near(nightLevel(62, 704), 0); near(nightLevel(62, 705), 0); near(nightLevel(62, 727.5), 0.5); near(nightLevel(62, 750), 1); near(nightLevel(62, 800), 1);
});

test('ciel de la tranche : pluie, nuageux sous 20 °C, soleil', () => {
  assert.equal(skyKind({temp:24, rain:true}), 'rain'); assert.equal(skyKind({temp:17, rain:false}), 'cloud'); assert.equal(skyKind({temp:27, rain:false}), 'sun');
});

const W = {slots:[{temp:27, rain:false}, {temp:30, rain:false}, {temp:17, rain:true}]};

test('lumière : matin doré à 9 h, midi, pluie de la tranche, nuit fin août', () => {
  const m = lightAt(1, W, 0), n = lightAt(1, W, 240), r = lightAt(1, W, 500), night = lightAt(62, W, 750);
  assert.equal(m.phase, 'day'); assert.ok(m.sun && m.glitter); assert.ok(m.shadow < -1); assert.ok(m.ambient < n.ambient);
  assert.equal(n.sun, null); assert.ok(Math.abs(n.shadow) < 0.3);
  assert.equal(r.kind, 'rain'); assert.equal(r.shadow, 0); assert.equal(r.windows, true); assert.equal(r.lamps, false);
  assert.equal(night.phase, 'night'); assert.equal(night.windows, true); assert.equal(night.lamps, true); assert.ok(night.ambient < 0.3);
  assert.equal(lightAt(62, W, 720).phase, 'dusk'); assert.equal(lightAt(1, W, 750).phase, 'day');
});

test('lumière : la clé change au plus une fois par heure de jeu', () => {
  for (const day of [1, 20, 45, 62]) {
    let key = lightAt(day, W, 0).key, last = 0;
    for (let m = 1; m <= 840; m++) {
      const k = lightAt(day, W, m).key;
      if (k !== key) { assert.ok(m - last >= 45, `jour ${day} : changement à ${m} après ${last}`); key = k; last = m; }
    }
  }
});

const EV = [
  {t:100, type:'arrive', clientId:1}, {t:102, type:'arrive', clientId:2}, {t:104, type:'buy', clientId:1, qty:1},
  {t:105, type:'arrive', clientId:3}, {t:107, type:'leave', clientId:3, reason:'price'}, {t:109, type:'buy', clientId:2, qty:1},
  {t:300, type:'press', qty:5},
];

test('clients tirés de la chronologie', () => {
  const cs = buildClients(EV);
  assert.equal(cs.length, 3);
  assert.deepEqual(cs.map((c) => [c.id, c.arrive, c.end, c.outcome]), [[1, 100, 104, 'buy'], [2, 102, 109, 'buy'], [3, 105, 107, 'leave']]);
  assert.equal(cs[2].reason, 'price');
});

test('file : à droite du stand, x = 1,5 + 1,1 × rang, z = 3,4', () => { assert.deepEqual(queueSlot(0), [1.5, 3.4]); near(queueSlot(2)[0], 3.7); });

test('client : arrive de ±40 m à 0,78 m/s, attend, avance dans la file, repart avec un gobelet', () => {
  const cs = buildClients(EV), [c1, c2, c3] = cs;
  near(SPEED, 0.325); // 0,78 m/s, une heure de jeu = 25 s
  const a = clientPos(cs, c1, 100); near(a.x, 1.5); near(a.z, 3.4); assert.equal(a.state, 'queue');
  const start = clientPos(cs, c1, 100 - 120); assert.equal(start.state, 'walk'); assert.ok(start.x < 1.5 - 30); // client impair : vient de l'ouest
  near(start.z, c1.lane); assert.ok(c1.lane >= 5.2); // allée derrière le stand (z > 3,8)
  assert.equal(clientPos(cs, c1, 100 - 140).state, 'hidden');
  near(clientPos(cs, c2, 103).x, 2.6); // rang 1 derrière le client 1
  near(clientPos(cs, c2, 104 + 2.4).x, 1.5); // a avancé d'une place en 2,4 min
  const mid = clientPos(cs, c2, 104 + 1.2).x; assert.ok(mid > 1.5 && mid < 2.6);
  const out = clientPos(cs, c1, 104 + 3 / SPEED); assert.equal(out.state, 'leave'); assert.equal(out.cup, true); near(Math.abs(out.x - 1.5) + Math.abs(out.z - 3.4), 3, 1e-6); // recule vers l'allée puis longe la promenade
  assert.equal(clientPos(cs, c3, 108).cup, false); assert.ok(PHRASES.price.includes(clientPos(cs, c3, 108).bubble)); // réplique du motif (phrases.js)
  assert.equal(clientPos(cs, c1, 104 + 200).state, 'hidden');
});

test('bulles : celles qui se chevauchent montent l\'une au-dessus de l\'autre', () => {
  const out = placeBubbles([{x:500, y:300, text:'Trop cher !'}, {x:520, y:305, text:'J\'ai assez attendu, je m\'en vais !'}, {x:900, y:300, text:'Loin'}]);
  assert.equal(out[0].y, 300);
  assert.ok(out[1].y <= 300 - (bubbleLines('Trop cher !').length * 22.5 + 22) - 4, `y = ${out[1].y}`);
  assert.equal(out[2].y, 300); // assez loin : ne bouge pas
  // les bulles d'une même rangée ne se recouvrent plus
  const many = placeBubbles([0, 1, 2, 3].map((k) => ({x:400 + k * 10, y:300, text:'Quelle chaleur !'})));
  for (let i = 1; i < many.length; i++) assert.ok(many[i].y < many[i - 1].y - 40);
});

test('départ : la réplique imposée (say) remplace celle de la raison', () => {
  const cs = buildClients([{t:0, type:'arrive', clientId:1}, {t:2, type:'leave', clientId:1, reason:'wait', say:'Autre !'}]);
  assert.equal(clientPos(cs, cs[0], 3).bubble, 'Autre !');
});

test('obstacle : promeneurs et clients contournent la boîte interdite (camion garé), sans saut', () => {
  const box = {x0:0.2, x1:4.9, z0:5.2, z1:8.3};
  assert.equal(avoidBox(3, 6, null, -1), 6);
  for (let lane = 4.9; lane <= 8.2; lane += 0.1) {
    const side = lane < 7 ? -1 : 1;
    let prev = null;
    for (let x = -10; x <= 15; x += 0.05) {
      const z = avoidBox(x, lane, box, side);
      if (x > box.x0 - 0.3 && x < box.x1 + 0.3) assert.ok(z < box.z0 - 0.3 || z > box.z1 + 0.3, `voie ${lane} en ${x} : ${z}`);
      if (z > 8.4 && x > box.x0 && x < box.x1) assert.ok(z >= 9.1 && z < 10, 'derrière les bancs, avant le muret');
      if (prev !== null) assert.ok(Math.abs(z - prev) < 0.2, `saut voie ${lane} en ${x}`);
      prev = z;
    }
    assert.equal(avoidBox(-10, lane, box, side), lane); assert.equal(avoidBox(15, lane, box, side), lane);
  }
  // hors de la bande de la boîte : voie inchangée ; vers la ville, jamais plus près de la mer
  assert.equal(avoidBox(2, 3.4, box, -1), 3.4);
  for (let z = 3; z < 9; z += 0.05) assert.ok(avoidBox(2, z, box, -1) <= z);
  // boîte qui touche le muret : contournement côté ville
  assert.ok(avoidBox(2, 8, {x0:0, x1:4, z0:6, z1:9.8}, 1) < 6);
});
