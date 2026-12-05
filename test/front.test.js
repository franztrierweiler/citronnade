// Devant le stand, un seul interlocuteur à la fois : visiteurs (steps), camion de M. Ranvel (n° 72, matin et express),
// visites qui attendent le retour de Camille (tour en skate) ; personne pendant la partie d'un jour gris. 20 étés du profil expert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { planDay, VISIT, MINI_WALK } from '../src/render/anims.js';
import { invitationFor, MINI_MINUTES } from '../src/sim/grey.js';
import { TRUCK } from '../src/render/truck.js';
import { playSummer } from '../src/sim/strategies.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { EXPRESS_AFTER_MORNING } from '../src/flow.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

// minutes où l'item parle au stand : camion, de la descente de M. Ranvel à sa remontée ; visiteur, après sa marche
// et son attente éventuelle (hold), jusqu'à son départ (slot : partie de l'item devant le stand)
const talk = (it) => (it.n === 72 && !it.steps ? [it.t + TRUCK.tIn, it.t + TRUCK.tIn + it.stay]
  : [it.t + (it.walk ?? 0) + VISIT + (it.hold ?? 0), it.t + (it.slot ?? it.dur) + (it.slot ? it.hold ?? 0 : 0) - VISIT]);
const front = (items) => items.filter((it) => (it.steps && it.kind !== 'lunch' && it.kind !== 'ride') || it.n === 72);
const name = (it) => `${it.module ?? 'core'}:${it.kind ?? ''}:${it.n}@${Math.round(it.t)}`;
function clashes(items) {
  const f = front(items), out = [];
  for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) {
    const [a0, a1] = talk(f[i]), [b0, b1] = talk(f[j]);
    if (a0 < b1 - 0.5 && b0 < a1 - 0.5) out.push(`${name(f[i])} + ${name(f[j])}`);
  }
  return out;
}
const ORDER = {lemonsKg:5, sugarKg:1, iceKg:0, cups100:1};

const mini = []; // visiteurs pendant la partie d'un jour gris (Camille chez les voisins)
let invites = 0;
test('devant le stand : aucun chevauchement entre visiteurs, camion du matin et camion express, sur 20 étés', () => {
  const bad = [];
  let held = 0, express = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const ctx = {rand:createRng(seed), last:new Map()};
    let prev = null;
    playSummer(seed, 'expert', (s, opts, result) => {
      const r = planDay(s.day, s, prev, result.timeline, ctx);
      prev = result.report;
      held += r.items.filter((it) => it.hold).length;
      for (const c of clashes(r.items)) bad.push(`graine ${seed}, jour ${s.day} : ${c}`);
      const inv = invitationFor(s, s.day);
      if (inv) {
        invites++;
        const from = inv.at, to = inv.at + 2 * MINI_WALK + MINI_MINUTES[inv.game];
        for (const it of front(r.items)) { const [a, b] = talk(it); if (it.n !== 72 && a < to && b > from) mini.push(`graine ${seed}, jour ${s.day} : ${name(it)}`); }
      }
      if (s.day % 4 === 2 && s.day > 1) { // même journée avec une express (arrivée entre 11 h 30 et 16 h 30, 2 h au moins après le camion du matin), plan à part
        const xt = Math.max(150 + (seed * 37 + s.day * 11) % 300, (opts.deliveryMinute ?? 0) + EXPRESS_AFTER_MORNING);
        const res = simulateDay(s, {...opts, deliveries:[{t:xt, order:ORDER}]});
        const rx = planDay(s.day, s, null, res.timeline, {rand:createRng(seed * 100 + s.day), last:new Map()});
        express += rx.items.filter((it) => it.express).length;
        for (const c of clashes(rx.items)) bad.push(`graine ${seed}, jour ${s.day}, express ${xt} : ${c}`);
      }
    });
  }
  assert.ok(held > 0, 'au moins une visite qui attend le retour de Camille');
  assert.ok(express > 100, `${express} camions express`);
  assert.deepEqual(bad, []);
});

test('jour gris : aucun visiteur au stand pendant la partie chez les voisins (aller, partie, retour), sur 20 étés', () => {
  assert.ok(invites > 20, `${invites} invitations`);
  assert.deepEqual(mini, []);
});
