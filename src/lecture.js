// Lecture par un enfant de 8 ans : durée des bulles de dialogue et découpage du texte français.
// Pur : testé sous Node (test/lecture.test.js).

/**
 * Facteur de lecture : toutes les bulles de la scène (clients, passants, Camille, M. Ranvel, visiteurs des modules,
 * remarques, répliques) et les messages qui disparaissent seuls (bandeaux, téléphone) restent affichés 30 % plus
 * longtemps que dans la V3.0 (remarque de l'oncle : « trop rapide pour un enfant de 8 ans »).
 * Ne change pas la vente : simulateDay ne lit aucune durée de bulle.
 */
export const READ_SLOW = 1.3;
/** Durée lue d'une durée d'origine (minutes de jeu ou millisecondes). */
export const readTime = (d) => d * READ_SLOW;
/** Durée d'une bulle (minutes de jeu) : 6 avant la V3.1, soit 7,8 (environ 3,3 s à vitesse normale). */
export const BUB = readTime(6);

// ---------- découpage ----------
// Ponctuation double française : l'espace qui la précède ne coupe jamais la ligne (pas de « ! » seul en début de ligne).
const TIGHT_AFTER = new Set(['!', '?', ':', ';', '»']);

/** Vrai si la ligne peut être coupée à l'espace d'indice i (espace ordinaire seulement :   et   ne coupent pas). */
export function breakAt(s, i) {
  if (s[i] !== ' ' || i === 0 || i === s.length - 1) return false;
  return !TIGHT_AFTER.has(s[i + 1]) && s[i - 1] !== '«' && s[i - 1] !== ' ';
}

/** Espaces insécables françaises : fine insécable ( ) avant ! ? ; » et :, insécable ( ) après «. */
export function frSpaces(s) {
  return String(s).replace(/ +(?=[!?:;»])/g, ' ').replace(/« +/g, '« ');
}

/** Mots d'un texte, ponctuation double et guillemets collés (coupures permises seulement entre deux mots). */
export function words(s) {
  return frSpaces(s).split(' ').filter((w) => w);
}

/** Coupe un texte en lignes de max caractères au plus (une ligne plus longue seulement pour un mot trop long). */
export function wrapWords(s, max) {
  const lines = []; let cur = '';
  for (const w of words(s)) {
    if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  return lines;
}
