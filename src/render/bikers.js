// N° 268 : les motards. Un groupe de 4 à 6 motards arrive en motos, se gare en rang sur la promenade, demande
// des bières au stand ; Camille ne vend que de la citronnade ; ils repartent en râlant gentiment. Un jour de motards sur
// deux, le dernier prend une citronnade : vente réelle planifiée par la simulation (src/sim/groups.js, id 'motard'),
// la réponse de Camille tombe à la minute de la vente. Pur et testé sous Node ; module du registre (registry.js).
import { BUB } from '../lecture.js';
import { createRng } from '../sim/rng.js';
import { registerAnimations } from './registry.js';
import { bikerDays, fineDay } from '../sim/groups.js';
import { motoPose, motoMeshes, motoRiderDecal } from './moto3d.js';
import { farFrom } from './vehicle-kit.js';
import { groupsFor, servedAt, stepsFor } from './group-sale.js';

export const BIKERS_N = 268;
export const BIKER_BUB = BUB; // durée d'une bulle (src/lecture.js)
// phases (minutes de jeu) : arrivée en moto, on descend, marche jusqu'au stand, dialogue, retour, on remonte, départ
export const RIDE = 5, MOUNT = 2, WALK = 10, STAGGER = 0.6;
const FROM_X = 46, TO_X = -48, ROAD_Z = 6.9, PARK_Z = 7.8, PARK_X0 = 3.2, PARK_DX = 2.3;
const AT_FROM = 270, AT_TO = 420;       // arrivée entre 13 h 30 et 16 h

const COUNT = ['', '', '', '', 'Quatre', 'Cinq', 'Six'];
export const BIKER_TX = {
  ask:(n) => `Salut ! ${COUNT[n]} bières bien fraîches, s'il te plaît !`,
  no:'Désolé, je ne vends que de la citronnade !',
  away:'Pas de bière ? Bon, on va ailleurs…',
  grumble:['De la citronnade… Et pourquoi pas du lait ?', 'Une digue sans bière, quelle misère !', 'Bon, tant pis… La route nous attend.',
    'Ah, la jeunesse ! Bonne vente quand même.', 'Même pas une petite bière ? Dommage !'],
  buy:'Moi, je veux bien une citronnade, tiens !', thanks:'Merci, et bonne route !',
};
export const bikerTexts = () => [BIKER_TX.ask(4), BIKER_TX.ask(5), BIKER_TX.ask(6), BIKER_TX.no, BIKER_TX.away, ...BIKER_TX.grumble, BIKER_TX.buy, BIKER_TX.thanks];

// beau jour (sans pluie, pas gris, au moins 24 °C l'après-midi) et jours des motards : src/sim/groups.js
export { fineDay, bikerDays };

/**
 * Animation du jour, ou null : {n, kind:'bikers', t, dur, count, buyer, steps, look:[{jacket, helmet, moto}], g?}.
 * timeline : chronologie du jour ; l'acheteur vient de la visite de groupe 'motard' (src/sim/groups.js), sans elle
 * personne n'achète ; sans chronologie (tests), tirage d'origine.
 */
export function planBikers(day, state, timeline = null) {
  if (!bikerDays(state.seed, state.weather).includes(day)) return null;
  const r = createRng(((state.seed | 0) * 4241 + day * 61 + 17) >>> 0);
  const g = timeline ? groupsFor(timeline, 'bikers')[0] ?? null : null;
  const count = 4 + Math.floor(r() * 3), drawn = r() < 0.5, buyer = timeline ? !!g : drawn;
  const steps = [{who:0, text:BIKER_TX.ask(count)}, {who:'c', text:BIKER_TX.no}, {who:1, text:BIKER_TX.away},
    {who:2, text:BIKER_TX.grumble[Math.floor(r() * BIKER_TX.grumble.length)]}];
  if (buyer) steps.push({who:count - 1, text:BIKER_TX.buy}, {who:'c', text:BIKER_TX.thanks});
  const said = g ? stepsFor(g, steps, steps.length - 1) : steps; // commande en partie servie : Camille s'excuse
  const JACKETS = ['#2a2a2a', '#5a3a24', '#1f2a44', '#3d3d3d', '#6b2a20', '#2b3b2b'];
  const HELMETS = ['#c0392b', '#f2f2f2', '#1a1a1a', '#e2a72e', '#2a6fb5', '#2e9d5a'];
  const MOTOS = ['#c0392b', '#1a1a1a', '#2a6fb5', '#e2a72e', '#7a7f86', '#2e7d4f'];
  const pickC = (a) => a[Math.floor(r() * a.length)];
  const look = Array.from({length:count}, () => ({jacket:pickC(JACKETS), helmet:pickC(HELMETS), moto:pickC(MOTOS)}));
  let t = AT_FROM + Math.floor(r() * (AT_TO - AT_FROM));
  const talk = steps.length * BIKER_BUB;
  if (g) t = g.t - (RIDE + STAGGER * (count - 1) + MOUNT + WALK + (steps.length - 1) * BIKER_BUB); // réponse de Camille à la vente
  return {n:BIKERS_N, kind:'bikers', t, dur:2 * (RIDE + STAGGER * (count - 1) + MOUNT + WALK) + talk, count, buyer, steps:said, look, ...(g ? {g} : {})};
}

const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const parkOf = (i) => [PARK_X0 + i * PARK_DX, PARK_Z];
// place de chacun devant le stand : le meneur au bout de la table, les autres en petit groupe derrière la file
const standOf = (i) => (i === 0 ? [0.7, 4.3] : [0.2 + ((i - 1) % 3) * 1.25, 5.1 + Math.floor((i - 1) / 3) * 0.75]);

/**
 * Pose à la minute m depuis le début : {motos:[{x, z, ridden, flip, roll}], riders:[{x, z, walk, cup}], say:{who, text}|null, sound:'in'|'out'|null}.
 * Un motard est à cheval sur sa moto (ridden) ou à pied (riders).
 */
export function bikerPose(it, m) {
  const n = it.count, rideIn = RIDE + STAGGER * (n - 1), talk = it.steps.length * BIKER_BUB;
  const tWalk = rideIn + MOUNT, tTalk = tWalk + WALK, tBack = tTalk + talk, tMount = tBack + WALK, tOut = tMount + MOUNT;
  const motos = [], riders = [];
  let say = null;
  for (let i = 0; i < n; i++) {
    const [px, pz] = parkOf(i), [sx, sz] = standOf(i);
    if (m < rideIn) { // arrivée en file, de la droite, puis on se range
      const k = (m - STAGGER * i) / RIDE;
      if (k < 0) continue;
      const x = lerp(FROM_X, px, k), z = k < 0.8 ? ROAD_Z : lerp(ROAD_Z, pz, (k - 0.8) / 0.2);
      motos.push({i, x, z, ridden:k < 1, flip:true, roll:m * 7});
    } else if (m >= tOut) { // départ vers la gauche, l'un après l'autre
      const k = (m - tOut - STAGGER * i) / RIDE;
      const x = k <= 0 ? px : lerp(px, TO_X, k), z = k < 0.2 ? lerp(pz, ROAD_Z, k / 0.2) : ROAD_Z;
      motos.push({i, x, z, ridden:true, flip:true, roll:m * 7});
    } else {
      const ridden = m < tWalk || m >= tMount;
      motos.push({i, x:px, z:pz, ridden, flip:true, roll:0});
      if (ridden) continue;
      let q, walk = true;
      if (m < tTalk) q = [lerp(px, sx, (m - tWalk) / WALK), lerp(pz - 0.6, sz, (m - tWalk) / WALK)];
      else if (m < tBack) { q = [sx, sz]; walk = false; }
      else q = [lerp(sx, px, (m - tBack) / WALK), lerp(sz, pz - 0.6, (m - tBack) / WALK)];
      const bought = it.g ? i === n - 1 && servedAt(it.g, it.t + m) > 0 : it.buyer && i === n - 1 && m >= tTalk + (it.steps.length - 1) * BIKER_BUB;
      riders.push({i, x:q[0], z:q[1], walk, cup:bought});
    }
  }
  if (m >= tTalk && m < tBack) { const st = it.steps[Math.floor((m - tTalk) / BIKER_BUB)]; if (st) say = st; }
  const sound = m < 1.5 ? 'in' : m >= tOut && m < tOut + 1.5 ? 'out' : null;
  return {motos, riders, say, sound};
}

/** Une image : motos garées en rang, motards au stand ; bruit de moteurs à l'arrivée et au départ (api du registre). */
export function drawBikers(it, m, api) {
  const p = bikerPose(it, m), heads = new Map(), A = api.art, day = api.day();
  for (const mo of p.motos) { // motos en 3D (moto3d.js), motard en selle peint dans le plan de la moto ; sprite sans le moteur 3D
    const lk = it.look[mo.i], sc = api.scene;
    if (!api.mesh || !sc?.project) { api.sprite(A.moto([mo.x, 0, mo.z], lk.moto, mo.ridden ? lk : null, mo.roll, mo.flip)); continue; }
    const pose = motoPose(mo.x, mo.flip ? -1 : 1, mo.z);
    for (const mesh of motoMeshes(lk.moto, pose, sc.sunny, farFrom(sc.camPos, pose) || api.lite?.())) api.mesh(mesh);
    if (mo.ridden && A.motoRider) api.sprite(motoRiderDecal(pose, sc.project, sc.camF, (g) => A.motoRider(g, lk)), true);
  }
  for (const r of p.riders) {
    const lk = it.look[r.i], spr = api.actor(`biker${r.i}`, () => A.personSprite({h:46, hat:false, glasses:false, long:false, dress:false,
      shirt:lk.jacket, pants:'#1f2533', helmet:lk.helmet, extra:'biker'}, `biker${day}-${r.i}`));
    spr.pos = [r.x, 0, r.z]; spr.o.walk = r.walk && Math.floor(m * 3) % 2 === 0; spr.o.cup = r.cup; api.sprite(spr);
    heads.set(r.i, [r.x, spr.h + 0.35, r.z]);
  }
  if (p.say) { const h = p.say.who === 'c' ? api.camHead() : heads.get(p.say.who); if (h) api.bubble(h, p.say.text, p.say.who === 'c' ? 'camille' : `biker${p.say.who}`); }
  if (p.sound && api.once(it, p.sound)) api.sound('motos');
}

registerAnimations({id:'bikers', order:-10, plan(day, state, ctx) { // order -10 : place au stand réservée avant les nouveaux modules
  const bk = planBikers(day, state, ctx.timeline ?? []); // générateur d'origine (graine, jour) ; acheteur : src/sim/groups.js
  if (!bk) return [];
  if (!bk.g) bk.t = ctx.reserve(bk.t, bk.dur); // un visiteur à la fois devant le stand ; avec un acheteur, minute de la vente
  return [bk];
}, draw:drawBikers});
