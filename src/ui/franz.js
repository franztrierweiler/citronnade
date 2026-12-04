// Messages du soir de l'oncle Franz, après le bilan : défis réussis (CDC § 18, point 8) et commentaire
// d'un graphe de la Business Intelligence (CDC § 16), au plus une fois par semaine. Pur ; testé sous Node.
// Les messages rendus sont ajoutés à state.messages par la boucle de jeu : ils servent aussi de mémoire
// (défi déjà annoncé, date du dernier commentaire), sans champ de sauvegarde en plus.
import { CHALLENGES, newlyDone } from '../sim/challenges.js';
import { biSeries, franzChartComment } from './bi.js';

/** Jours entre deux commentaires de graphe. */
export const CHART_EVERY = 7;
const FROM = 'Oncle Franz';

/**
 * before : état avant le bilan du soir ; after : état après (bilan ajouté à l'historique).
 * Renvoie [{day, from, kind:'defi'|'bi', id?, text}] ; text : 3 lignes de 42 caractères au plus, séparées par '\n'.
 * opts.chart(state, dernier) -> texte | null : commentaire du graphe (par défaut franzChartComment sur la série de l'été, sans répéter le dernier).
 */
export function franzEveningNotes(before, after, { chart = (s, last) => franzChartComment(biSeries(s), { last }) } = {}) {
  const day = after.history.at(-1)?.day ?? after.day;
  const sent = after.messages ?? [];
  const told = new Set(sent.filter((m) => m.kind === 'defi').map((m) => m.id));
  const notes = newlyDone(before, after).filter((id) => !told.has(id)).map((id) => ({
    day, from: FROM, kind: 'defi', id,
    text: `Bravo Camille, défi réussi :\n${CHALLENGES.find((c) => c.id === id).label}\nRegarde ton carnet !`,
  }));
  const bi = sent.filter((m) => m.kind === 'bi');
  const last = bi.reduce((d, m) => Math.max(d, m.day), -Infinity);
  if (day - last >= CHART_EVERY) {
    const text = chart(after, bi.at(-1)?.text ?? null); // pas deux fois de suite le même constat
    if (text) notes.push({ day, from: FROM, kind: 'bi', text });
  }
  return notes;
}
