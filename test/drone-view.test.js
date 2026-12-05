import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/engine/poly3d.js';
import { flightPath, landingPath, autoFlightDue, flightKind, flagMasts, flagMeshes, lifeguardFlag, beachLife, AUTO_EVERY } from '../src/render/drone-view.js';
import { CAMERA } from '../src/render/scene.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const T = globalThis.CAM.P3;

for (const kind of ['survol', 'est', 'camille', 'zenith']) {
  test(`trajet continu (${kind}) : pas de saut de plus de 5 m entre deux pas de 1/30 s`, () => {
    for (const day of [1, 17, 62]) {
      const p = flightPath(kind, day);
      let prev = p.at(0), worst = 0;
      for (let t = 1 / 30; t <= p.duration + 1e-9; t += 1 / 30) {
        const q = p.at(t);
        worst = Math.max(worst, dist(q.pos, prev.pos), dist(q.target, prev.target));
        for (const v of [...q.pos, ...q.target, q.fov]) assert.ok(Number.isFinite(v));
        prev = q;
      }
      assert.ok(worst <= 5, `${kind} jour ${day} : saut de ${worst.toFixed(2)} m`);
    }
  });

  test(`retour à la caméra de jeu (${kind}) : at(duration) égale CAMERA`, () => {
    const p = flightPath(kind, 5), e = p.at(p.duration);
    assert.deepEqual(e, {pos:CAMERA.pos, target:CAMERA.target, fov:CAMERA.fov});
    assert.deepEqual(p.at(p.duration + 3), e);
  });
}

test('durées : survol de 10 à 12 s, plan Camille de 8 s (le temps de le voir servir)', () => {
  const s = flightPath('survol', 1).duration, c = flightPath('camille', 1).duration;
  assert.ok(s >= 10 && s <= 12, `survol ${s}`);
  assert.equal(c, 8);
});

test('survol : départ au large face au stand, regard vers l’ouest puis vers l’est, retour le long de la digue', () => {
  for (const day of [1, 3, 40]) {
    const p = flightPath('survol', day), a = p.at(0);
    assert.ok(a.pos[2] > 150 && a.pos[1] > 30 && Math.abs(a.pos[0]) < 400, 'départ au-dessus de la mer, à quelques centaines de mètres du stand');
    const look = (t) => { const q = p.at(t), dx = q.target[0] - q.pos[0]; return dx / Math.hypot(dx, q.target[2] - q.pos[2]); }; // -1 ouest, 1 est
    assert.ok(look(0) < -0.9 && look(1.5) < -0.9, 'd’abord vers l’ouest (les Vaches Noires)');
    let west = -1, east = -1, digue = false;
    for (let t = 0; t < p.duration; t += 0.1) {
      if (look(t) < -0.9 && east < 0) west = t;
      if (look(t) > 0.9 && east < 0) east = t;
      const q = p.at(t); if (t > east && east > 0 && q.pos[2] < 80 && q.pos[2] > 10) digue = true;
    }
    assert.ok(east > west && east > 2, `puis vers l’est (Deauville) à ${east.toFixed(1)} s`);
    assert.ok(digue, 'retour le long de la digue');
    assert.ok(Math.max(...[0, 3, 6, 9].map((t) => p.at(t).pos[0])) < 400, 'reste face à Villers');
  }
});

test('plan Camille : le drone s’approche du stand et filme Camille', () => {
  const p = flightPath('camille', 3), mid = p.at(2.5);
  const camille = [-1.3, 1, 4.3];
  assert.ok(dist(mid.pos, camille) < 6, `à ${dist(mid.pos, camille).toFixed(1)} m de Camille`);
  assert.ok(dist(mid.target, camille) < 1.5);
});

test('vol abrégé : retour en douceur à la caméra de jeu', () => {
  const from = flightPath('survol', 1).at(4), p = landingPath(from);
  assert.ok(p.duration > 0 && p.duration <= 1);
  assert.deepEqual(p.at(0).pos, from.pos);
  assert.deepEqual(p.at(p.duration), {pos:CAMERA.pos, target:CAMERA.target, fov:CAMERA.fov});
});

test('pas de vol interdit : jamais pendant un plan rapproché, un panneau, la pause, les explications, un mini-jeu, le parcours', () => {
  const ok = {minute:300, lastFlight:100};
  assert.equal(AUTO_EVERY, 120);
  assert.equal(autoFlightDue(ok), true);
  for (const k of ['zooming', 'panelOpen', 'paused', 'tourActive', 'miniGame', 'parcours', 'flying']) assert.equal(autoFlightDue({...ok, [k]:true}), false, k);
  assert.equal(autoFlightDue({minute:219, lastFlight:100}), false, 'moins de 2 heures depuis le dernier vol');
  assert.equal(autoFlightDue({minute:220, lastFlight:100}), true);
  assert.equal(autoFlightDue({minute:119, lastFlight:0}), false, 'pas avant 11 h');
  assert.equal(autoFlightDue({minute:120}), true, 'premier vol à 11 h');
});

test('vols automatiques : survol depuis le large, survol de l’est, plan rapproché sur Camille, puis vue à 100 m (un sur quatre)', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(flightKind), ['survol', 'est', 'camille', 'zenith', 'survol', 'est', 'camille', 'zenith']);
});

test('vue à 100 m : montée à l’aplomb du stand, Camille au centre et petite, regard relevé, durée comparable aux survols', () => {
  const p = flightPath('zenith', 9), stand = [-1, 0, 5];
  assert.ok(p.duration >= 12 && p.duration <= 18, `durée ${p.duration}`);
  const W = 960, H = 540, view = (q) => T.camera(q.pos, q.target, q.fov); // yaw et pitch (f dépend de l'écran)
  // pause d'aplomb : à 100 m au-dessus du stand, regard vers le bas, le stand au centre de l'image
  let top = 0, turn = [];
  for (let t = 0; t < p.duration; t += 0.1) {
    const q = p.at(t), d = q.target.map((v, i) => v - q.pos[i]), pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180 / Math.PI;
    if (Math.abs(q.pos[1] - 100) < 0.5 && Math.hypot(q.pos[0] - stand[0], q.pos[2] - stand[2]) < 1 && pitch < -88) { top += 0.1; turn.push(Math.atan2(d[0], d[2])); }
  }
  assert.ok(top >= 2.5, `vue d’aplomb pendant ${top.toFixed(1)} s`);
  const swept = Math.abs(turn[turn.length - 1] - turn[0]) * 180 / Math.PI;
  assert.ok(swept > 10 && swept < 60, `lente rotation pendant la vue d’aplomb (${swept.toFixed(0)}°)`);
  const q = p.at(6.5), v = view(q), f = (W / 2) / Math.tan(q.fov * Math.PI / 360);
  const dx = stand[0] - q.pos[0], dy = stand[1] - q.pos[1], dz = stand[2] - q.pos[2];
  const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
  const x1 = dx * cy - dz * sy, z1 = dx * sy + dz * cy, cam = [x1, dy * cp - z1 * sp, dy * sp + z1 * cp]; // repère de poly3d.js (toCam)
  assert.ok(cam[2] > 99, 'stand devant la caméra, à 100 m');
  assert.ok(Math.abs(f * cam[0] / cam[2]) < W * 0.05 && Math.abs(f * cam[1] / cam[2]) < H * 0.05, 'stand au centre de l’image');
  assert.ok(f * 3 / cam[2] < 40, 'stand petit (3 m : moins de 40 pixels)');
  // puis regard relevé vers l'horizon, toujours à 100 m ; jamais sous la promenade ni au-dessus de 101 m
  const h = p.at(12), dh = h.target.map((x, i) => x - h.pos[i]);
  assert.ok(h.pos[1] > 99 && Math.atan2(dh[1], Math.hypot(dh[0], dh[2])) * 180 / Math.PI > -35, 'vue vers l’horizon depuis 100 m');
  for (let t = 0; t <= p.duration; t += 0.05) { const y = p.at(t).pos[1]; assert.ok(y >= 5.2 - 1e-9 && y <= 100 + 1e-9); }
  // un tour complet du cap : vue de la ville, des Vaches Noires et de la mer
  const dirs = new Set();
  for (let t = 0; t < p.duration; t += 0.1) { const r = p.at(t), d = r.target.map((x, i) => x - r.pos[i]); dirs.add(Math.round(((Math.atan2(d[0], d[2]) * 180 / Math.PI) + 360) % 360 / 90) % 4); }
  assert.equal(dirs.size, 4, 'mer, est, ville et ouest');
});

test('drapeaux : 27 mâts, avec le drapeau européen et le drapeau français au centre', () => {
  const m = flagMasts();
  assert.equal(m.length, 27);
  const all = m.flatMap((x) => x.flags);
  assert.equal(all.length, 28, '27 pays et l’Europe');
  assert.equal(new Set(all).size, 28);
  assert.deepEqual(m[13].flags, ['EU', 'FR']);
  assert.ok(m[13].h > m[0].h, 'mât central plus haut');
  // alignés le long de la digue, côté plage, derrière la caméra de jeu (invisibles dans la vue de jeu)
  for (let i = 1; i < m.length; i++) { assert.equal(m[i].z, m[0].z); assert.ok(m[i].x > m[i - 1].x); }
  assert.ok(m[0].z > 8 && m[0].z < 10.1);
  assert.ok(m[26].x < CAMERA.pos[0] - 5);
});

test('drapeaux : flottent selon le vent du jour', () => {
  const tip = (wind) => { const ms = flagMeshes(T, wind, 0); const fr = ms.find((x) => x.flag === 'DE'); return Math.max(...fr.verts.map((v) => v[0])) - Math.min(...fr.verts.map((v) => v[0])); };
  assert.ok(tip(4) > tip(1) + 0.3, 'tendus par vent fort, pendants par vent faible');
  const a = flagMeshes(T, 3, 0).find((x) => x.flag === 'FR'), b = flagMeshes(T, 3, 0.4).find((x) => x.flag === 'FR');
  assert.notDeepEqual(a.verts, b.verts, 'ils ondulent');
  // couleurs du drapeau français : bleu, blanc, rouge du mât vers l'extrémité
  const cols = new Set(a.faces.map((f) => f.c));
  assert.deepEqual([...cols].sort(), ['#0055a4', '#ef4135', '#ffffff'].sort());
});

test('poste de secours : drapeau vert, jaune ou rouge selon la mer ; pas de baignade sous le drapeau rouge', () => {
  assert.equal(lifeguardFlag({state:'calme'}), 'vert');
  assert.equal(lifeguardFlag({state:'peu agitée'}), 'jaune');
  assert.equal(lifeguardFlag({state:'agitée'}), 'rouge');
  const n = (state, beach) => beachLife({state}, beach, 0).filter((x) => x.kind === 'swimmer').length;
  assert.ok(n('calme', 1) >= 6);
  assert.ok(n('peu agitée', 1) > 0 && n('peu agitée', 1) < n('calme', 1));
  assert.equal(n('agitée', 1), 0);
  assert.equal(n('calme', 0), 0, 'plage vide : personne dans l’eau');
  const life = beachLife({state:'calme'}, 1, 0.7);
  for (const s of life.filter((x) => x.kind === 'swimmer')) assert.ok(s.pos[2] > 73, 'dans la mer');
  assert.equal(life.filter((x) => x.kind === 'ball').length, 1);
});

test('vols d’événement : place réservée, vol automatique effacé, horloge à ×1 pendant le vol', async () => {
  const { EVENT_QUIET, yieldToEvent } = await import('../src/render/drone-view.js');
  const reg = await import('../src/render/registry.js');
  const { clockSpeed } = await import('../src/clock.js');
  // pas de vol automatique dans les 20 minutes qui précèdent un vol d'événement prévu
  const due = {minute:300, lastFlight:100};
  assert.equal(autoFlightDue({...due, nextEvent:null}), true);
  assert.equal(autoFlightDue({...due, nextEvent:300 + EVENT_QUIET - 1}), false);
  assert.equal(autoFlightDue({...due, nextEvent:300 + EVENT_QUIET}), true);
  // un vol d'événement efface un vol automatique, jamais un autre vol d'événement
  assert.equal(yieldToEvent({flying:true, eventFlight:false, eventNow:true}), true);
  assert.equal(yieldToEvent({flying:true, eventFlight:true, eventNow:true}), false);
  assert.equal(yieldToEvent({flying:true, eventFlight:false, eventNow:false}), false);
  // ×4 suspendu pendant un vol d'événement (jour et nuit ralentie), repris après
  assert.equal(clockSpeed({fast:true}), 4);
  assert.equal(clockSpeed({fast:true, eventFlight:true}), 1);
  assert.equal(clockSpeed({fast:true, mini:true}), 1);
  assert.equal(clockSpeed({night:true}), 6);
  assert.equal(clockSpeed({night:true, slowNight:0.5, fast:true}), 2);
  assert.equal(clockSpeed({night:true, slowNight:0.5, fast:true, eventFlight:true}), 0.5);
  assert.equal(clockSpeed({slowNight:0.5, fast:true}), 2);
  // nextFlightAt : minute du prochain vol demandé (vols qui suivent une cible compris), sans marquer l'item filmé
  reg.registerAnimations({id:'test-next', plan:() => [], flight:(it, m) => (m >= 10 && m < 14 ? {...flightPath('survol', 1), follow:true} : null)});
  try {
    const it = {n:1, t:100, dur:30, module:'test-next'};
    assert.equal(reg.nextFlightAt([it], 92, 1), 110); // dans les 20 minutes (pas de 0,5 min)
    assert.equal(reg.nextFlightAt([it], 85, 1), null); // dans 25 minutes
    assert.equal(reg.nextFlightAt([it], 110, 1, 0.5), 110); // vol à partir maintenant
    assert.ok(reg.flightRegistered([it], 110, 1)); // l'item était encore à filmer
    assert.equal(reg.nextFlightAt([it], 111, 1), null); // filmé : plus de vol prévu
  } finally { reg.unregisterAnimations('test-next'); }
});
