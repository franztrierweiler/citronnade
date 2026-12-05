// Outil d'équilibrage : node tools/simulate-summer.js [n] [profil…] — joue n étés par profil (défaut 200, tous les profils).
import { playSummer, PROFILES } from '../src/sim/strategies.js';
import { finalScore } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { challengeStatus } from '../src/sim/challenges.js';
import { specialComparison, isSpecial } from '../src/sim/special.js';

const n = Number(process.argv[2] ?? 200);
const only = process.argv.slice(3);
const dayProfit = (r) => r.revenue + (r.tips ?? 0) - r.costs.total;
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

// Centile p (0..1) d'une liste, par rang le plus proche.
function quantile(list, p) {
  if (list.length === 0) return null;
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
}

const pct = (k) => `${((100 * k) / n).toFixed(1)} %`;
const euros = (x) => `${Math.round(x)} €`;

for (const profile of Object.keys(PROFILES).filter((p) => !only.length || only.includes(p))) {
  const runs = [];
  // Jour spécial, à journée égale : bénéfice de la journée jouée moins celui de la même journée sans Jour spécial
  // (même état, même stock, même prix affiché) ; « chaud » : plus de 26 °C l'après-midi.
  const paired = { chaud: [], autre: [] };
  const onDay = (s, opts, result) => {
    if (!isSpecial(s, s.day)) return;
    const plain = simulateDay({ ...s, specialDays: s.specialDays.filter((d) => d !== s.day) }, opts);
    paired[result.report.middle.temp > 26 ? 'chaud' : 'autre'].push(dayProfit(result.report) - dayProfit(plain.report));
  };
  for (let seed = 1; seed <= n; seed++) runs.push(playSummer(seed, profile, onDay));
  const profits = runs.map((r) => finalScore(r.state).profit);
  const tri = runs.filter((r) => r.triporteurDay !== null).map((r) => r.triporteurDay);
  const day = quantile(tri, 0.5);
  const done = runs.map((r) => challengeStatus(r.state).filter((c) => c.done).length);
  const total = challengeStatus(runs[0].state).length;
  // Jour spécial : écart de bénéfice avec le jour comparable (src/sim/special.js), moyenne sur tous les étés
  // (« chaud » : plus de 26 °C l'après-midi)
  const comps = runs.flatMap((r) => (r.state.specialDays ?? []).map((d) => {
    const c = specialComparison(r.state.history, d);
    return c && { delta: c.delta, hot: r.state.history.find((h) => h.day === d).middle.temp > 26 };
  }).filter(Boolean));
  const deltas = comps.map((c) => c.delta);
  const hot = comps.filter((c) => c.hot).map((c) => c.delta);
  // drone de livraison (CDC § 14) : achat, gain net par jour (avec ou sans batterie d'appoint), défi « Drone remboursé »
  const droneDays = runs.map((r) => r.purchases.find((p) => p.item === 'drone')?.day).filter((d) => d !== undefined);
  const droneNet = (battery) => mean(runs.flatMap((r) => r.state.history.filter((h) => h.drone && (h.drone.limit === null) === battery).map((h) => h.drone.net)));
  const droneDone = runs.filter((r) => challengeStatus(r.state).find((c) => c.id === 'drone')?.done).length;
  const drone = droneDays.length ? ` | drone ${pct(droneDays.length)} (jour médian ${quantile(droneDays, 0.5)}, net ${droneNet(true).toFixed(1)} €/j`
    + ` avec batterie), remboursé ${pct(droneDone)}` : '';
  const pair = (k) => `${k} ${paired[k].length} × ${mean(paired[k]).toFixed(1)} €`;
  const special = deltas.length ? ` | Jour spécial ${deltas.length} × ${mean(deltas).toFixed(1)} €, chaud ${hot.length} × ${mean(hot).toFixed(1)} €`
    + ` (même jour sans : ${pair('chaud')}, ${pair('autre')})` : '';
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
  ].join(' | ') + drone + special);
}
