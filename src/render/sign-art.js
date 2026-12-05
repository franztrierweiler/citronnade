// Outils de dessin des affiches, pancartes et panneaux de la scène (sprites 2D, unités du dessin, y vers le haut négatif).
// Canevas natif seulement (pas de globaux des moteurs) : se charge et se trace sous Node avec un canevas factice
// (measureText ou createLinearGradient absents : largeur estimée, couleur unie).
// Découpage des lignes : wrapWords de src/lecture.js (ponctuation double jamais rejetée en début de ligne).

import { wrapWords, frSpaces } from '../lecture.js';

export const SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
export const HAND = '"Segoe Print", "Comic Sans MS", "Segoe UI", cursive';

const fontOf = (weight, size, family) => `${weight} ${Math.round(size * 100) / 100}px ${family}`;
/** Largeur d'un texte à la police courante (estimée sans measureText). */
export function widthOf(g, s, size) {
  const w = typeof g.measureText === 'function' ? g.measureText(s)?.width : undefined;
  return Number.isFinite(w) ? w : String(s).length * size * 0.56;
}
/** Taille de police (au plus size) pour que s tienne dans maxW ; la police est posée sur g. */
export function fitSize(g, s, weight, size, maxW, family = SANS) {
  g.font = fontOf(weight, size, family);
  const w = widthOf(g, s, size);
  if (w > maxW && w > 0) { size *= maxW / w; g.font = fontOf(weight, size, family); }
  return size;
}
/**
 * Texte d'une ligne, centré par défaut, réduit pour tenir dans maxW (jamais déformé).
 * o : {size, weight, color, maxW, family, align, base}
 */
export function label(g, s, x, y, o) {
  s = frSpaces(s);
  g.save();
  g.fillStyle = o.color; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'alphabetic';
  const size = fitSize(g, s, o.weight ?? 700, o.size, o.maxW ?? Infinity, o.family || SANS);
  g.fillText(s, x, y);
  g.restore();
  return size;
}
/**
 * Lignes d'un texte dans une boîte maxW × maxH : la plus grande taille (de size à size × 0,5) pour laquelle
 * le découpage de wrapWords tient en maxLines lignes ; renvoie {lines, size, lead}.
 */
export function wrapFit(g, text, o) {
  const {maxW, maxH, maxLines = 3, weight = 800, family = SANS, lead = 1.12} = o;
  let size = o.size, best = null;
  for (let k = 0; k < 14; k++, size *= 0.94) {
    g.font = fontOf(weight, size, family);
    const est = Math.max(4, Math.floor(maxW / (size * 0.5)));
    for (let n = est; n >= 4; n--) {
      const lines = wrapWords(text, n);
      if (lines.length > maxLines) break;
      if (lines.every((l) => widthOf(g, l, size) <= maxW) && lines.length * size * lead <= maxH) { best = {lines, size, lead}; break; }
    }
    if (best) return best;
  }
  const lines = wrapWords(text, Math.max(4, Math.floor(maxW / (size * 0.5)))).slice(0, maxLines);
  return {lines, size, lead};
}
/** Trace des lignes centrées verticalement autour de cy (résultat de wrapFit). */
export function drawLines(g, fit, cx, cy, color, weight = 800, family = SANS, maxW = Infinity) {
  const step = fit.size * fit.lead, top = cy - (fit.lines.length * step) / 2;
  g.save(); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = fontOf(weight, fit.size, family);
  fit.lines.forEach((l, i) => (Number.isFinite(maxW) ? g.fillText(l, cx, top + step * (i + 0.5), maxW) : g.fillText(l, cx, top + step * (i + 0.5))));
  g.restore();
}

// ---------- supports ----------
/** Dégradé vertical (couleur unie sans createLinearGradient). */
export function vgrad(g, y0, y1, c0, c1) {
  const gr = typeof g.createLinearGradient === 'function' ? g.createLinearGradient(0, y0, 0, y1) : null;
  if (!gr || typeof gr.addColorStop !== 'function') return c0;
  gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  return gr;
}
export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, r);
  else { g.moveTo(x + r, y); g.arcTo?.(x + w, y, x + w, y + h, r); g.arcTo?.(x + w, y + h, x, y + h, r); g.arcTo?.(x, y + h, x, y, r); g.arcTo?.(x, y, x + w, y, r); g.closePath(); }
}
/** Ombre portée douce : deux aplats translucides décalés (moins coûteux que shadowBlur, tracé à chaque image). */
export function dropShadow(g, x, y, w, h, r, d = 1.5, a = 0.16) {
  g.fillStyle = `rgba(20,24,30,${a * 0.6})`; roundRect(g, x + d * 0.4, y + d * 0.6, w + d * 0.8, h + d * 0.8, r + d * 0.5); g.fill();
  g.fillStyle = `rgba(20,24,30,${a})`; roundRect(g, x + d * 0.7, y + d, w, h, r); g.fill();
}
/**
 * Feuille de papier collée : dégradé, coin bas droit décollé (curl en unités), bord fin.
 * Rectangle [x, y, w, h], y vers le bas.
 */
export function paper(g, x, y, w, h, o = {}) {
  const c = o.curl ?? Math.min(w, h) * 0.12, c0 = o.top || '#fffbf2', c1 = o.bottom || '#f1e6c8';
  dropShadow(g, x, y, w, h, 0.4, o.shadow ?? 1.6, 0.18);
  g.fillStyle = vgrad(g, y, y + h, c0, c1);
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x, y + h); g.closePath(); g.fill();
  if (o.edge !== false) { g.strokeStyle = o.edge || 'rgba(120,100,60,0.35)'; g.lineWidth = Math.max(0.25, w * 0.006); g.stroke(); }
  if (c > 0) { // coin décollé : rabat plus clair, ombre dessous
    g.fillStyle = 'rgba(20,24,30,0.18)'; g.beginPath(); g.moveTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x + w - c * 0.2, y + h + c * 0.15); g.closePath(); g.fill();
    g.fillStyle = vgrad(g, y + h - c, y + h, '#fffdf8', '#e4d6b0');
    g.beginPath(); g.moveTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x + w - c * 0.9, y + h - c * 0.9); g.closePath(); g.fill();
  }
}
/** Collier de serrage autour d'un fût (vu de face) : bande sombre, tête de blocage. */
export function cableTie(g, cx, y, w, t = 1.6) {
  g.fillStyle = '#2b2f36'; roundRect(g, cx - w / 2, y - t / 2, w, t, t / 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(cx - w / 2 + t * 0.4, y - t * 0.38, w - t * 0.8, t * 0.22);
  g.fillStyle = '#1c1f24'; roundRect(g, cx - t * 0.8, y - t * 0.8, t * 1.6, t * 1.6, t * 0.3); g.fill(); // tête, sur le fût
}
/** Morceau de ruban adhésif, légèrement tourné. */
export function tape(g, cx, cy, w, h, a = 0) {
  g.save(); g.translate(cx, cy); g.rotate(a);
  g.fillStyle = 'rgba(236,228,200,0.85)'; g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-w / 2, -h / 2, w, h * 0.3);
  g.restore();
}

// ---------- petites illustrations ----------
export function sun(g, x, y, r, rays = true) {
  if (rays) {
    g.strokeStyle = '#f2a516'; g.lineWidth = r * 0.22; g.lineCap = 'round'; g.beginPath();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.moveTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35); g.lineTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75); }
    g.stroke();
  }
  g.fillStyle = vgrad(g, y - r, y + r, '#ffd84a', '#f5a623'); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
/** Vagues stylisées (largeur w, entre y et y + h) : deux rangs. */
export function waves(g, x, y, w, h, c0 = '#2f7fc1', c1 = '#7cc0e8') {
  for (const [dy, c] of [[0, c1], [h * 0.45, c0]]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(x, y + h);
    const n = Math.max(2, Math.round(w / (h * 1.6))), s = w / n;
    g.lineTo(x, y + dy + h * 0.3);
    for (let k = 0; k < n; k++) g.quadraticCurveTo(x + s * (k + 0.5), y + dy - h * 0.15, x + s * (k + 1), y + dy + h * 0.3);
    g.lineTo(x + w, y + h); g.closePath(); g.fill();
  }
}
/** Ballon de volley : jaune et bleu, trois coutures courbes. */
export function volleyBall(g, x, y, r) {
  g.fillStyle = '#f7d23a'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#2a64b8'; g.beginPath(); g.moveTo(x - r, y - r * 0.15); g.quadraticCurveTo(x, y - r * 0.75, x + r, y - r * 0.15); g.lineTo(x + r, y + r * 0.2); g.quadraticCurveTo(x, y - r * 0.35, x - r, y + r * 0.2); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x - r * 0.15, y + r); g.quadraticCurveTo(x - r * 0.75, y + r * 0.1, x - r * 0.3, y - r * 0.45); g.lineTo(x - r * 0.05, y - r * 0.3); g.quadraticCurveTo(x - r * 0.4, y + r * 0.2, x + r * 0.2, y + r); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(40,40,60,0.55)'; g.lineWidth = r * 0.08; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
}
/** Citron entier (petite illustration), légèrement penché. */
export function lemon(g, x, y, r) {
  g.save(); g.translate(x, y); g.rotate(-0.35);
  g.fillStyle = '#f2c230'; g.beginPath(); g.ellipse(0, 0, r * 1.25, r, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(r * 1.25, 0, r * 0.28, r * 0.2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.4, r * 0.45, r * 0.18, -0.3, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#4f9a3a'; g.beginPath(); g.ellipse(-r * 1.15, -r * 0.55, r * 0.5, r * 0.22, -0.6, 0, Math.PI * 2); g.fill();
  g.restore();
}
/** Petit cœur. */
export function heart(g, x, y, r, c = '#e0473a') {
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.1, x, y - r * 0.4);
  g.bezierCurveTo(x + r * 0.7, y - r * 1.1, x + r * 1.4, y - r * 0.1, x, y + r * 0.9); g.fill();
}
