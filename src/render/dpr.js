// Netteté : le canevas est dessiné à la densité réelle de l'écran (densité plafonnée à 2),
// le repère interne reste 960×540 (contexte mis à l'échelle).
export const RW = 960, RH = 540;
const round2 = (x) => Math.round(x * 100) / 100;

/** Échelle du canevas : largeur affichée (px CSS) × densité (plafonnée à 2) / 960, jamais sous 1. */
export function backingScale(cssWidth, dpr) {
  const d = Math.min(2, Number.isFinite(dpr) && dpr > 0 ? dpr : 1);
  if (!(cssWidth > 0)) return 1;
  return Math.max(1, round2(cssWidth * d / RW));
}
/** Taille du canevas en pixels réels. */
export function backingSize(cssWidth, dpr) {
  const scale = backingScale(cssWidth, dpr);
  return {scale, width:Math.round(RW * scale), height:Math.round(RH * scale)};
}
