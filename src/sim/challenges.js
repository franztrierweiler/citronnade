// Défis de fin d'été : l'état est la seule source (aucune sauvegarde de plus).
import { finalScore } from './game.js';
import { ITEMS } from './catalog.js';

// Seuils calés en C1 (tools/simulate-summer.js) : l'expert les atteint tous, l'appliqué au moins deux.
// Couverture visée : « Commerçant prometteur » (2 000 €) depuis le calage V2.
export const GOALS = { recette: 200, cent: 80, reputation: 90, palier: 2000 };

export const CHALLENGES = [
  { id: 'recette', label: `Plus de ${GOALS.recette} € en un jour` },
  { id: 'cent', label: `${GOALS.cent} verres dans la journée` }, // id d'origine (100 verres avant C1)
  { id: 'reputation', label: `Réputation à ${GOALS.reputation}` },
  { id: 'palier', label: 'Couverture « Commerçant prometteur »' },
  { id: 'drone', label: 'Drone remboursé' }, // gains nets du drone (report.drone.net) cumulés sur son prix
];

const TIERS = [
  { from: -Infinity, title: 'Jeune pousse de la digue' },
  { from: GOALS.palier, title: 'Commerçant prometteur' },
  { from: 3700, title: "Entrepreneur de l'été" },
  { from: 5000, title: 'Le roi de la citronnade normande' },
];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const best = (history, f) => history.reduce((m, r) => Math.max(m, f(r) ?? 0), 0);

/** Palier atteint, palier suivant, avancement vers lui (bénéfice provisoire, comme finalScore). */
export function tierGauge(state) {
  const { profit } = finalScore(state);
  let i = TIERS.length - 1;
  while (profit < TIERS[i].from) i--;
  const next = TIERS[i + 1] ?? null;
  const lo = Math.max(0, TIERS[i].from);
  return { title: TIERS[i].title, next: next ? next.title : null, ratio: next ? clamp01((profit - lo) / (next.from - lo)) : 1 };
}

/** État des défis visibles : {id, label, done, progress 0..1}. */
export function challengeStatus(state) {
  const h = state.history;
  const prog = {
    recette: best(h, (r) => r.revenue + (r.tips ?? 0)) / GOALS.recette,
    cent: best(h, (r) => r.glassesSold) / GOALS.cent,
    reputation: best(h, (r) => r.reputationEnd) / GOALS.reputation,
    palier: finalScore(state).profit / GOALS.palier,
    drone: h.reduce((s, r) => s + (r.drone?.net ?? 0), 0) / ITEMS.drone.cost,
  };
  return CHALLENGES.filter((c) => !c.hidden).map(({ id, label }) => {
    const p = prog[id];
    return { id, label, done: p >= 1, progress: clamp01(p) };
  });
}

/** Défis faits dans `after` et pas dans `before`. */
export function newlyDone(before, after) {
  const was = new Set(challengeStatus(before).filter((c) => c.done).map((c) => c.id));
  return challengeStatus(after).filter((c) => c.done && !was.has(c.id)).map((c) => c.id);
}
