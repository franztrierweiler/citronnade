import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildClients, clientPos, queueSlot } from '../src/render/scene.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';

// File d'attente devant le stand : places distinctes, ordonnées par arrivée, une place gagnée à chaque service.
test('file : clients en attente les uns derrière les autres, ordonnés, distincts', () => {
  let maxLen = 0, checked = 0;
  for (const seed of [3, 11, 23]) for (const day of [25, 30, 40, 45]) {
    const i0 = initialState(seed), s = {...i0, day, slate:true, price:1.0, order:{lemonsKg:15, sugarKg:3, iceKg:15, cups100:8}};
    const {timeline} = simulateDay(s, {deliveryMinute:0});
    const cs = buildClients(timeline, {queue:true});
    for (let m = 0; m < 720; m += 3) {
      const q = cs.filter((c) => c.arrive <= m && c.end > m).map((c) => ({c, p:clientPos(cs, c, m)})).filter((o) => o.p.state === 'queue');
      maxLen = Math.max(maxLen, q.length);
      q.sort((a, b) => a.c.arrive - b.c.arrive || a.c.id - b.c.id);
      for (let i = 1; i < q.length; i++) {
        assert.ok(q[i].p.x - q[i - 1].p.x > 0.5, `seed ${seed} jour ${day} m ${m} : places ${i - 1} et ${i} confondues`);
        checked++;
      }
    }
  }
  assert.ok(maxLen >= 4 && checked > 50, `file la plus longue : ${maxLen}`);
  assert.equal(queueSlot(2)[0] - queueSlot(1)[0], queueSlot(1)[0] - queueSlot(0)[0]);
});
