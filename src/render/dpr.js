// Netteté : le canevas est dessiné à la densité réelle de l'écran (densité plafonnée à 2),
// le repère interne reste 960×540 (contexte mis à l'échelle).
export const RW = 960, RH = 540;
const density = (dpr) => Math.min(2, Number.isFinite(dpr) && dpr > 0 ? dpr : 1);

/** Taille du canevas en pixels réels : largeur = arrondi(largeur affichée × densité), jamais sous 960 ; échelle = largeur / 960. */
export function backingSize(cssWidth, dpr) {
  const width = cssWidth > 0 ? Math.max(RW, Math.round(cssWidth * density(dpr))) : RW;
  return {scale:width / RW, width, height:Math.round(width * RH / RW)};
}
/** Échelle du contexte (largeur réelle / 960). */
export const backingScale = (cssWidth, dpr) => backingSize(cssWidth, dpr).scale;

/** Requête média vraie tant que la densité de l'écran ne change pas (déplacement de fenêtre, zoom). */
export const resolutionQuery = (dpr) => `(resolution: ${Number.isFinite(dpr) && dpr > 0 ? dpr : 1}dppx)`;
