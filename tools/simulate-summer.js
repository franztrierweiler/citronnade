// Outil d'équilibrage : node tools/simulate-summer.js [n] — joue n étés par profil (défaut 200).
import { playSummer, PROFILES } from '../src/sim/strategies.js';
import { finalScore } from '../src/sim/game.js';
import { challengeStatus } from '../src/sim/challenges.js';
import { specialComparison } from '../src/sim/special.js';

const n = Number(process.argv[2] ?? 200);

// Centile p (0..1) d'une liste, par rang le plus proche.
function quantile(list, p) {
  if (list.length === 0) return null;
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
}

const pct = (k) => `${((100 * k) / n).toFixed(1)} %`;
const euros = (x) => `${Math.round(x)} €`;

for (const profile of Object.keys(PROFILES)) {
  const runs = [];
  for (let seed = 1; seed <= n; seed++) runs.push(playSummer(seed, profile));
  const profits = runs.map((r) => finalScore(r.state).profit);
  const tri = runs.filter((r) => r.triporteurDay !== null).map((r) => r.triporteurDay);
  const day = quantile(tri, 0.5);
  const done = runs.map((r) => challengeStatus(r.state).filter((c) => c.done).length);
  const total = challengeStatus(runs[0].state).length;
  // Jour spécial : écart de bénéfice avec le jour comparable (src/sim/special.js), moyenne sur tous les étés
  const deltas = runs.flatMap((r) => (r.state.specialDays ?? []).map((d) => specialComparison(r.state.history, d)?.delta)
    .filter((x) => x !== undefined));
  const special = deltas.length ? ` | Jour spécial ${deltas.length} × ${(deltas.reduce((a, b) => a + b, 0) / deltas.length).toFixed(1)} €` : '';
  console.log([
    profile.padEnd(10),
    `faillites ${pct(runs.filter((r) => r.bankrupt).length)}`,
    `bénéfice médian ${euros(quantile(profits, 0.5))}`,
    `10e centile ${euros(quantile(profits, 0.1))}`,
    `roi ${pct(profits.filter((p) => p >= 5000).length)}`,
    `entrepreneur ${pct(profits.filter((p) => p >= 3700).length)}`,
    `commerçant ${pct(profits.filter((p) => p >= 2000).length)}`,
    `triporteur ${pct(tri.length)}`,
    `jour médian ${day ?? '-'}`,
    `défis tous ${pct(done.filter((k) => k === total).length)}, 2 et plus ${pct(done.filter((k) => k >= 2).length)}`,
  ].join(' | ') + special);
}
