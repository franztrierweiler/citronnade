// Remarques des promeneurs et des clients (phrases.js : nocaisse, small, kids, curious), quelques fois par jour.
// Pur et testé sous Node : générateur propre au jour, pour que les ventes et le plan des autres animations ne bougent pas.
import { createRng } from '../sim/rng.js';
import { pickPhrase } from './phrases.js';
import { SPEED } from './scene.js';
import { BUB } from '../lecture.js';

export const REMARK_GAP = 20;   // minutes de jeu au moins entre deux remarques
export const REMARK_BUB = BUB;  // durée de la bulle (src/lecture.js)
const WALK = 14;                // un promeneur parcourt 14 m avant de s'arrêter devant le stand, puis 14 m après
const STOP_X = -2.2, LANES = [5.4, 5.9, 6.4];
const FIRST = 50, LAST = 690;   // bulles entre 9 h 50 et 20 h 30

/** Situations possibles avec ce matériel, avec leur poids : la remarque disparaît quand l'équipement est acheté. */
export function remarkKinds(eq = {}) {
  const out = [['curious', 3], ['kids', 2]];
  if (!eq.caisse) out.push(['nocaisse', 2]);
  const stand = eq.stand ?? 0;
  if (stand === 0) out.push(['small', 2]); else if (stand === 1) out.push(['small', 1]);
  return out;
}

const walkTime = () => WALK / SPEED;

/**
 * Remarques d'une journée : [{n:'remarque', kind:'remark', t, dur, text, say, clientId?} | {..., walker:{dir, z, kid}}].
 * clients : buildClients ; taken : clients déjà occupés par une animation ; rainAt(t) : pluie à la minute t.
 * Un client dans la file parle s'il y en a un de libre (sauf les enfants), sinon un promeneur passe et s'arrête.
 */
export function planRemarks(day, state, clients, taken, rainAt) {
  const r = createRng(((state.seed | 0) * 7919 + day * 104729 + 5) >>> 0), memo = {};
  const kinds = remarkKinds(state.equipment), total = kinds.reduce((s, [, w]) => s + w, 0);
  const kindOf = () => { let x = r() * total; for (const [k, w] of kinds) { if ((x -= w) < 0) return k; } return kinds[0][0]; };
  const n = 2 + Math.floor(r() * 4), times = [];
  for (let tries = 0; tries < 40 && times.length < n; tries++) {
    const t = FIRST + Math.floor(r() * (LAST - FIRST));
    if (times.every((u) => Math.abs(u - t) >= REMARK_GAP + REMARK_BUB)) times.push(t);
  }
  times.sort((a, b) => a - b);
  const out = [];
  for (const tb of times) {
    const kind = kindOf(), text = pickPhrase(kind, r, {memo}), wantClient = kind !== 'kids' && r() < 0.6, dir = r() < 0.5 ? 1 : -1, lane = LANES[Math.floor(r() * LANES.length)];
    const c = wantClient && clients.find((x) => x.arrive <= tb && x.end >= tb + REMARK_BUB && !taken.has(x.id));
    if (c) { taken.add(c.id); out.push({n:'remarque', kind:'remark', t:tb, dur:REMARK_BUB, text, say:kind, clientId:c.id}); continue; }
    if (rainAt(tb)) continue; // pas de promeneur qui s'arrête sous la pluie
    const w = walkTime();
    out.push({n:'remarque', kind:'remark', t:tb - w, dur:2 * w + REMARK_BUB, text, say:kind, walker:{dir, z:lane, kid:kind === 'kids'}});
  }
  return out;
}

/** Promeneur d'une remarque à la minute m depuis le début : {x, z, talk, walk}. */
export function remarkWalker(it, m) {
  const w = walkTime(), {dir, z} = it.walker;
  if (m < w) return {x:STOP_X - dir * (WALK - m * SPEED), z, talk:false, walk:true};
  if (m < w + REMARK_BUB) return {x:STOP_X, z, talk:true, walk:false};
  return {x:STOP_X + dir * (m - w - REMARK_BUB) * SPEED, z, talk:false, walk:true};
}
