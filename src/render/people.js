// Tenues de pluie des passants et clients (d'après cdc/maquettes/nouveautes.html, scène 8) :
// ciré jaune, rouge ou bleu, capuche parfois, bottes pour une partie, quelques parapluies.
// rainGear est pur ; drawPerson lit les globaux des moteurs (person, face, poly, rrect, ell, P, shade) à l'appel.
import { createRng } from '../sim/rng.js';

export const COATS = ['#f2c230', '#e23b2e', '#2e6bd0'];
const BOOTS = ['#f2c230', '#2e7d4a', '#1f2a44', '#e23b2e'];

/** Tenue de pluie d'une personne, stable pour un identifiant donné. */
export function rainGear(id) {
  let h = Math.imul((id | 0) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; // graines voisines bien mélangées
  const r = createRng(h >>> 0);
  const coat = COATS[Math.floor(r() * 3)], umbrella = r() < 0.25, hood = !umbrella && r() < 0.42, boots = r() < 0.5;
  return {coat, umbrella, hood, boots, bootColor:BOOTS[Math.floor(r() * BOOTS.length)]};
}

/** Personne (repère de person : pieds en 0, corps de -5 à 5) ; gear = rainGear(...) ou null par temps sec. */
export function drawPerson(g, o, gear) {
  if (!gear) { person(g, -5, 0, o); return; }
  const c = gear.coat, d = shade(c, 0.8), x = -5, by = 0, h = o.h, y0 = by - h, hy = y0 + 3.1;
  const tH = Math.round(h * 0.3), sH = Math.round(h * 0.14), y1 = y0 + 6.3, y2 = y1 + tH, y3 = y2 + sH, lH = by - 1 - y3, st = o.walk ? 0.9 : 0;
  person(g, x, by, {...o, shirt:c, pants:c, dress:false, umbrella:gear.umbrella, hat:o.hat && !gear.hood});
  // pans du ciré jusqu'aux genoux, manches longues, boutons
  poly(g, [[x + 1.7, y2 - 0.6], [x + 8.3, y2 - 0.6], [x + 8.9, y3 + lH * 0.3], [x + 1.1, y3 + lH * 0.3]], c);
  P(g, x + 4.85, y1 + 1.4, 0.3, y3 + lH * 0.3 - y1 - 1.4, d);
  for (let k = 0; k < 3; k++) ell(g, x + 5.6, y1 + 2.5 + k * tH * 0.3, 0.3, 0.3, d);
  const armTop = y1 + 1.5, armBot = y1 + tH + 0.8;
  poly(g, [[x + 0.7, armTop - 1], [x + 2.2, armTop - 1], [x + 1.8, armBot - 0.4], [x + 0.4, armBot - 0.4]], c);
  poly(g, [[x + 7.8, armTop - 1], [x + 9.3, armTop - 1], [x + 9.6, armBot - 0.4], [x + 8.2, armBot - 0.4]], c);
  if (gear.hood) { // capuche autour du visage
    ell(g, 0, hy - 0.4, 3.5, 3.4, c); ell(g, 0, hy + 0.2, 2.75, 2.85, d);
    face(g, 0, hy + 0.2, o, false);
    poly(g, [[-2.8, hy - 0.8], [-2.2, hy - 2.6], [2.2, hy - 2.6], [2.8, hy - 0.8], [0, hy - 1.7]], c);
  }
  if (gear.boots) { // bottes de pluie
    const top = by - lH * 0.55, b = gear.bootColor;
    rrect(g, x + 2.3 - st, top, 2.6, by - top, 0.5, b); rrect(g, x + 5.3 + st, top, 2.6, by - top, 0.5, b);
    P(g, x + 2.3 - st, top, 2.6, 0.5, shade(b, 1.2)); P(g, x + 5.3 + st, top, 2.6, 0.5, shade(b, 1.2));
  }
}
