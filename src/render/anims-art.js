// Dessins des animations (sprites 2D placés dans la scène 3D, plan rapproché de l'ardoise).
// Repris de cdc/maquettes/galerie.js et nouveautes.html (le camion de M. Ranvel est en 3D : truck.js). Les globaux des moteurs (P, disc, ell, rrect, poly, person,
// camille, rndPerson, text, rng, CAB_COLS, GOLD, RW, RH, hud3) ne sont lus qu'à l'appel : le module se charge sous Node.

import { paper, vgrad, label as labelText, wrapFit, drawLines, sun, waves, cableTie } from './sign-art.js';
import { drawPerson } from './people.js';
import { helmetShape, drawCamilleRide, drawCamilleRain, DECK } from './camille.js';

const S = 0.04; // mètres par pixel des petits objets (comme PX)
const spr = (pos, px, draw, h, bias) => ({pos, px, h:h || px * S, draw, bias});
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

// ---------- personnages ----------
const BASE = {hat:false, glasses:false, long:false, dress:false};
export const POLICE = {...BASE, h:45, shirt:'#1f3a6e', pants:'#1f3a6e', skin:'#e0ac85', hair:'#2a1a10', extra:'kepi'};
export const MAIRE = {...BASE, h:46, shirt:'#2b3046', pants:'#2b3046', glasses:true, hair:'#cfcfcf', extra:'sash'};
export const PAPI = {...BASE, h:44, hair:'#e8e8e8', shirt:'#3a7bd5', pants:'#e8d3a0', glasses:true, cup:true};
export const MAMIE = {...BASE, h:42, hair:'#e8e8e8', dress:true, shirt:'#e87ab0', extra:'basket'};
export const BAKER = {...BASE, h:45, shirt:'#ffffff', pants:'#ffffff', extra:'toque'};
export const FISHER = {...BASE, h:44, hair:'#e8e8e8', shirt:'#2b4a8a', pants:'#5a3a2a', extra:'sailor'};
export const JOGGER = {...BASE, shirt:'#e23b2e', pants:'#1a1a1a', extra:'band'};
export const KID = {...BASE, h:28};
export const RANVEL = {...BASE, h:46, shirt:'#2e9d5a', pants:'#5a3a2a', hair:'#5e3a1e', extra:'apron'};
export const DRIVER = {...BASE, h:45, shirt:'#2a6fb5', pants:'#2b3046', hair:'#3a2a1a'}; // livreur du grossiste (n° 209)

// accessoires dessinés par-dessus person() (repère : pieds en 0, tête vers y négatif, corps de -5 à 5)
function extra(g, o) {
  const y0 = -o.h, y1 = y0 + 6.3, tH = Math.round(o.h * 0.3), y2 = y1 + tH, hy = y0 + 3.1;
  switch (o.extra) {
    case 'bouquet': bouquet(g, 3.6, y1 + tH * 0.7); break; // n° 274 : petit bouquet tenu devant elle
    case 'kepi': rrect(g, -2.9, y0 - 2.4, 5.8, 2.8, 0.6, '#1f3a6e'); P(g, -2.9, y0 - 0.7, 5.8, 0.5, '#d4af37'); P(g, -3.4, y0 + 0.1, 6.8, 0.7, '#111111'); P(g, 1.6, y1 + 1.6, 1.2, 1.2, '#d4af37'); break;
    case 'sash': poly(g, [[-3.6, y1 + 0.4], [-2.4, y1 + 0.4], [3.6, y2 - 0.6], [3.6, y2 + 0.6]], '#ffffff');
      poly(g, [[-3.6, y1 + 0.4], [-3.0, y1 + 0.4], [3.6, y2 - 0.1], [3.6, y2 + 0.6]], '#1f5ab0'); poly(g, [[-2.8, y1 + 0.4], [-2.4, y1 + 0.4], [3.6, y2 - 0.6], [3.6, y2 - 0.2]], '#d8312f'); break;
    case 'basket': P(g, 6.2, y2 - 1.5, 4.2, 3, '#c79a52'); P(g, 6.2, y2 - 1.5, 4.2, 0.6, '#8a6a2a'); P(g, 7, y2 - 2.2, 2.6, 0.8, '#e0a040'); break;
    case 'toque': rrect(g, -2.6, y0 - 4.6, 5.2, 4.4, 1.4, '#ffffff'); P(g, -2.6, y0 - 0.8, 5.2, 0.6, '#dddddd'); ell(g, 9.6, y2 - 0.8, 2.2, 1.1, '#e0a040'); ell(g, 9.6, y2 - 1.1, 1.4, 0.5, '#f0c060'); break;
    case 'sailor': rrect(g, -2.9, y0 - 1.9, 5.8, 2.2, 0.6, '#1f2a44'); P(g, -3.3, y0 + 0.1, 6.6, 0.6, '#111111'); P(g, 1.6, hy + 1.3, 3, 0.6, '#5e3a1e'); P(g, 4.4, hy + 0.5, 1, 1.2, '#5e3a1e'); break;
    case 'band': P(g, -2.9, y0 + 1.5, 5.8, 0.9, '#ffffff'); break;
    case 'usa': // touriste américain du 4 juillet (n° 289) : casquette à étoiles, appareil photo au cou, petit drapeau étoilé
      rrect(g, -3, y0 - 1.7, 6, 2.4, 0.9, '#1f3a8a'); P(g, 1.2, y0 + 0.2, 3.6, 0.7, '#c8202f'); ell(g, -1, y0 - 0.7, 0.45, 0.45, '#ffffff'); ell(g, 0.6, y0 - 0.9, 0.45, 0.45, '#ffffff');
      g.strokeStyle = '#222'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(-1.6, y1 + 0.2); g.lineTo(0, y1 + 3.2); g.lineTo(1.6, y1 + 0.2); g.stroke();
      rrect(g, -1.6, y1 + 2.6, 3.2, 2.2, 0.4, '#1d1f24'); ell(g, 0, y1 + 3.7, 0.8, 0.8, '#6c7a88');
      flag(g, 5.4, y2 - 1, 'us', o.wave || 0); break;
    case 'flag': flag(g, 5.4, y2 - 1, o.flag || 'fr', o.wave || 0, o.high); break; // spectateur du Tour de France (n° 288) : drapeau brandi
    case 'apron': P(g, -2.6, y1 + 2.2, 5.2, tH - 1, '#ece4cf'); rrect(g, -2.9, y0 - 1.5, 5.8, 1.9, 0.8, '#6b5a3a'); break;
    case 'biker': { // n° 268 : blouson à manches longues, fermeture éclair, casque à visière
      const aT = y1 + 1.5, aB = y1 + tH + 0.8, st = o.walk ? 0.9 : 0;
      poly(g, [[-2.6 - st, y2], [-0.2 - st, y2], [-0.8 - st, -1.2], [-2.2 - st, -1.2]], o.pants); // pantalon long
      poly(g, [[0.2 + st, y2], [2.6 + st, y2], [2.2 + st, -1.2], [0.8 + st, -1.2]], o.pants);
      poly(g, [[-4.1, aT], [-2.9, aT], [-3.3, aB - 0.6], [-4.5, aB - 0.6]], o.shirt); poly(g, [[2.9, aT], [4.1, aT], [4.5, aB - 0.6], [3.3, aB - 0.6]], o.shirt);
      P(g, -0.15, y1 + 1.4, 0.3, tH - 1.2, '#c8ccd0');
      ell(g, 0, hy - 1, 3.4, 3.2, o.helmet); P(g, -2.7, hy - 0.7, 5.4, 1.7, '#26303a'); P(g, -2, hy - 0.5, 1.4, 0.5, '#8fa3b5');
      break;
    }
  }
  if (o.jacket) { P(g, -5.5, y0 - 1.8, 11, 3, '#e23b2e'); P(g, -5.5, y0 + 1.2, 1.5, 3, '#e23b2e'); P(g, 4, y0 + 1.2, 1.5, 3, '#e23b2e'); }
}
// petit drapeau tenu à la main (x, y : main ; kind : 'us', 'fr', 'jaune' (maillot jaune), 'pois' (maillot à pois), 'normandie') ;
// wave : phase de l'ondulation ; high : bras levé, drapeau au-dessus de la tête
const FLAGS = {fr:['#1f4fb0', '#ffffff', '#d8312f'], jaune:['#f6d12a'], normandie:['#d8312f']};
function flag(g, x, y, kind, wave, high) {
  const top = high ? y - 30 : y - 16, w = 7, h = 4.6, k = Math.sin(wave) * 0.8;
  g.strokeStyle = '#6b4a2a'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, top); g.stroke();
  const quad = (u0, u1, v0, v1, c) => { g.fillStyle = c; g.beginPath();
    g.moveTo(x + u0 * w, top + v0 * h + k * u0); g.lineTo(x + u1 * w, top + v0 * h + k * u1); g.lineTo(x + u1 * w, top + v1 * h + k * u1); g.lineTo(x + u0 * w, top + v1 * h + k * u0); g.fill(); };
  if (kind === 'us') {
    for (let i = 0; i < 7; i++) quad(0, 1, i / 7, (i + 1) / 7, i % 2 ? '#ffffff' : '#c8202f');
    quad(0, 0.45, 0, 4 / 7, '#1f3a8a');
    g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(x + 0.6 + i * 1.1, top + 0.5 + j * 1.2 + k * 0.1, 0.4, 0.4);
  } else if (kind === 'pois') {
    quad(0, 1, 0, 1, '#ffffff'); g.fillStyle = '#d8312f';
    for (const [u, v] of [[0.2, 0.25], [0.55, 0.3], [0.85, 0.2], [0.35, 0.7], [0.75, 0.72]]) { g.beginPath(); g.arc(x + u * w, top + v * h + k * u, 0.7, 0, 7); g.fill(); }
  } else if (kind === 'normandie') {
    quad(0, 1, 0, 1, '#d8312f'); g.fillStyle = '#f2c230'; g.fillRect(x + 1.6, top + 1.2 + k * 0.3, 1.4, 0.9); g.fillRect(x + 4, top + 2.4 + k * 0.6, 1.4, 0.9);
  } else { const c = FLAGS[kind] || FLAGS.fr; c.forEach((col, i) => quad(i / c.length, (i + 1) / c.length, 0, 1, col)); }
}
export function personSprite(look, key) {
  const o = Object.assign(rndPerson(rng(hash(key)), {}), {walk:false, cup:false, umbrella:false, back:false}, look);
  return {pos:[0, 0, 0], h:o.h * PX, px:o.h, o, draw:(g) => {
    if (o.gear) drawPerson(g, o, o.gear); else person(g, -5, 0, o);
    if (!o.back && !o.gear) extra(g, o);
    if (o.crate) { const y = -o.h * 0.6; P(g, -6, y - 4, 12, 7, '#c79a52'); P(g, -6, y - 4, 12, 1, '#8a6a2a'); for (const dx of [-4, -0.5, 3]) lemon(g, dx - 1, y - 6.5); }
  }};
}
// Camille debout sur son skate, casque sur la tête (dir : 1 vers la droite de l'écran, -1 vers la gauche)
export const camilleSkate = (m, dir, bag = false) => (g) => drawCamilleRide(g, 'ride', m, dir, true, bag);
// Camille à pied loin de sa table (tour en skate, soir, arrivée du matin) : mode 'walk' | 'stand' | 'stop' ; bag : sac à dos
export const camilleRide = (mode, m, dir, helmet, bag = false) => (g) => drawCamilleRide(g, mode, m, dir, helmet, bag);
// Camille à pied sous la pluie (arrivée et départ des jours de pluie) : ciré, parapluie, skate sous le bras
export const camilleRain = (mode, m, dir, umbrella, board) => (g) => drawCamilleRain(g, mode, m, dir, umbrella, board);
// skate debout sur sa queue, un peu penché (on voit le dessous : plateau arrondi, trucks, quatre roues) ; casque posé au sol à côté
export function skateLeaning(pos) {
  return spr(pos, 19, (g) => {
    g.save(); g.rotate(0.28);
    rrect(g, -2.6, -19, 5.2, 19, 2.5, DECK); rrect(g, -1.9, -16.5, 3.8, 14, 1.6, '#f2c230'); // dessous peint : bande jaune
    for (const y of [-15.5, -3.5]) { P(g, -2.4, y - 0.4, 4.8, 0.8, '#9aa0a6'); ell(g, -2.6, y, 0.9, 1.1, '#f0ead0'); ell(g, 2.6, y, 0.9, 1.1, '#f0ead0'); }
    g.restore();
  }, 0.76, 0.2);
}
export function helmetOnGround(pos) { return spr(pos, 5, (g) => helmetShape(g, 0, -0.2, 1.05), 0.2, 0.2); }

// cagettes de citrons (ice : pains de glace dans la seconde)
export function crates(pos, ice) {
  return spr(pos, 12, (g) => {
    for (let i = 0; i < 2; i++) { const cx = -11 + i * 11; P(g, cx, -6, 10, 6, '#c79a52'); P(g, cx, -6, 10, 1, '#8a6a2a');
      if (ice && i === 1) { P(g, cx + 1, -9, 4, 3, '#d8f2ff'); P(g, cx + 5, -9, 4, 3, '#a9dcf2'); P(g, cx + 3, -12, 4, 3, '#d8f2ff'); }
      else { lemon(g, cx + 1, -9); lemon(g, cx + 5, -9); } }
  }, 0.55, 0.3);
}
// moto vue de côté (n° 268), sans marque, phare vers la droite (flip : vers la gauche) ; rider : {jacket, helmet} du motard en selle
export function moto(pos, color, rider, roll, flip) {
  return spr(pos, rider ? 40 : 26, (g) => {
    if (flip) g.scale(-1, 1);
    for (const wx of [-14, 14]) { // roues : pneu, jante, rayons qui tournent
      ell(g, wx, -6, 6, 6, '#1d1d1d'); ell(g, wx, -6, 4, 4, '#aab0b6'); ell(g, wx, -6, 3, 3, '#3a3d42');
      for (let k = 0; k < 3; k++) { const a = roll + k * 1.05; P(g, wx + Math.cos(a) * 2.6 - 0.4, -6 + Math.sin(a) * 2.6 - 0.4, 0.8, 0.8, '#aab0b6'); }
      ell(g, wx, -6, 1, 1, '#d8dce0');
    }
    poly(g, [[-20, -12], [-9, -12.5], [-9, -10.5], [-19, -10]], color);              // garde-boue arrière
    rrect(g, -18, -7.5, 12, 2.2, 1.1, '#c8ccd0');                                     // échappement chromé
    poly(g, [[-14, -6], [-6, -12], [-4, -11], [-12, -5]], '#3a3d42');                 // bras oscillant
    rrect(g, -6, -12.5, 11, 7.5, 2.5, '#5a5f66'); P(g, -4, -10, 7, 0.8, '#7d838a');   // moteur
    poly(g, [[12.5, -21], [14.5, -21], [15, -6], [13, -6]], '#aab0b6');               // fourche
    ell(g, 2.5, -15, 7.5, 3.8, color); ell(g, 1, -16.3, 4, 1.2, '#ffffff55');          // réservoir arrondi et reflet
    rrect(g, -12.5, -16.2, 11, 3.2, 1.6, '#1a1a1a');                                  // selle
    rrect(g, 9, -23, 7, 1.6, 0.8, '#2a2a2a');                                          // guidon
    ell(g, 16.5, -17.5, 2.4, 2.4, '#3a3d42'); ell(g, 17, -17.5, 1.6, 1.6, '#fff3b0'); // phare
    P(g, -20.5, -13.5, 1.8, 1.2, '#d8312f');                                          // feu arrière
    if (rider) motoRider(g, rider);
  }, rider ? 1.64 : 1.07, 0.2);
}
/** Motard en selle, vu de côté, dans le repère du sprite de moto (pixels de 4 cm, sol en 0, avant vers +x) : peint aussi
 *  dans le plan médian de la moto 3D (moto3d.js). */
export function motoRider(g, rider) {
  const pants = '#1f2533';
  poly(g, [[-9, -16.5], [-2, -17], [3, -13], [1, -11]], pants); rrect(g, 0.6, -13, 2.6, 6.5, 1, pants); rrect(g, -0.2, -7, 4.6, 2, 0.8, '#1a1a1a'); // jambe, botte
  poly(g, [[-9.5, -16], [-2.5, -16.5], [1.5, -28], [-5, -29]], rider.jacket);       // buste penché
  poly(g, [[-3, -27], [-0.5, -28], [12.5, -23], [11.5, -21]], rider.jacket); ell(g, 12.5, -22.3, 1.3, 1.3, '#1a1a1a'); // bras, gant
  P(g, -2.2, -31, 2.2, 2.4, '#e0ac85');                                              // cou
  ell(g, -1, -34, 4, 3.8, rider.helmet); P(g, 0.6, -35, 3.6, 2, '#26303a');         // casque, visière
}
// glacière, vapeur froide qui monte
export function cooler(pos, m) {
  return spr(pos, 14, (g) => {
    P(g, -7, -8, 14, 8, '#3a7bd5'); P(g, -7.5, -9.5, 15, 1.8, '#ffffff'); P(g, -2, -11, 4, 1.5, '#ffffff');
    for (let k = 0; k < 4; k++) { const t = ((m * 3 + k * 4) % 16) / 16; g.globalAlpha = 0.6 * (1 - t); ell(g, -4 + k * 2.6 + Math.sin(t * 6 + k) * 1.2, -11 - t * 14, 1.6 + t * 2.4, 1.2 + t * 1.6, '#f4fbff'); }
    g.globalAlpha = 1;
  });
}

// ---------- ouverture : portes des cabines visibles ----------
export const CABINS = (() => { const out = [], stairs = [-15, 15];
  for (let x = -980; x < 36; x += 1.9) { if (stairs.some((xs) => Math.abs(x + 0.8 - xs) < 2.2)) continue; if (x > -6 && x < 30) out.push(x); }
  return out; })();
// Les portes donnent sur la mer, invisibles depuis la digue : une cabine ouverte se signale par une serviette
// de couleur posée à cheval sur son faîtage.
export function cabinTowel(i) {
  const x = CABINS[i], col = CAB_COLS[i % CAB_COLS.length];
  return spr([x + 0.8, 0.75, 11.85], 12, (g) => { P(g, -7, -12, 14, 12, col); P(g, -7, -8, 14, 1.5, '#ffffff'); P(g, -7, -4, 14, 1.5, '#ffffff'); }, 0.55, -0.5);
}
// pyramide de verres sur la table (n de 1 à 6)
export function cupPyramid(pos, n) {
  const at = [[-5, 0], [-1.5, 0], [2, 0], [-3.2, -4.2], [0.3, -4.2], [-1.5, -8.4]];
  return spr(pos, 13, (g) => { for (let i = 0; i < n; i++) { const [x, y] = at[i]; P(g, x, y - 4, 3, 4, '#ffffff'); P(g, x, y - 4, 3, 0.8, '#d8d8d8'); P(g, x, y - 1.6, 3, 0.6, '#e23b2e'); } }, 0.5, 0.4);
}
// piles de pièces qui montent
export function coinTowers(pos, n) {
  return spr(pos, 8, (g) => { for (let t = 0; t < n; t++) for (let k = 0; k < 2 + t; k++) { P(g, -6 + t * 3, -k * 1.1 - 1, 2.4, 1, k % 2 ? '#d4af37' : '#f3d36b'); } }, 0.24, 0.4);
}
export function cloth(pos) { return spr(pos, 3, (g) => { P(g, -4, -2, 8, 2, '#4aa0d8'); P(g, -4, -1.2, 8, 0.5, '#ffffff'); }, 0.12, 0.4); }
export function pitcher(pos) {
  return spr(pos, 9, (g) => { P(g, -3, -9, 6, 9, '#cfe8f5'); P(g, -3, -9, 6, 1, '#9fc4d8'); P(g, 3, -7, 2, 1, '#cfe8f5'); P(g, 4, -7, 1, 4, '#cfe8f5'); P(g, 3, -4, 2, 1, '#cfe8f5'); P(g, -2, -1.2, 4, 0.8, '#f7e36a'); }, 0.32, 0.4);
}
// n° 274 : petit bouquet du marché (papier kraft, tiges, fleurs des champs) ; posé dans un gobelet sur la table
const PETALS = ['#e23b2e', '#f2c230', '#ffffff', '#b98be0', '#f28bb5', '#3a7bd5'];
function bouquet(g, x, y) {
  for (const [dx, dy, c] of [[-1.6, -6.2, 0], [0, -7.2, 1], [1.6, -6.0, 2], [-0.8, -8.4, 3], [0.9, -8.6, 4], [0.1, -5.6, 5]]) {
    P(g, x + dx * 0.4 - 0.15, y + dy + 1, 0.3, -dy - 1, '#3f8f3a'); ell(g, x + dx, y + dy, 1.05, 1.05, PETALS[c]); ell(g, x + dx, y + dy, 0.4, 0.4, '#f6d04d');
  }
  poly(g, [[x - 2.2, y - 4.6], [x + 2.2, y - 4.6], [x + 0.6, y + 0.4], [x - 0.6, y + 0.4]], '#c8a070');
}
export function bouquetCup(pos) {
  return spr(pos, 13, (g) => { bouquet(g, 0, -4.2); P(g, -1.8, -4.6, 3.6, 4.6, '#ffffff'); P(g, -1.8, -4.6, 3.6, 0.6, '#d8d8d8'); }, 0.4, 0.4);
}
export function jar(pos) { return spr(pos, 7, (g) => { P(g, -3, -7, 6, 7, '#dff1fb'); P(g, -3, -7, 6, 1, '#a8cfe6'); ell(g, -1.2, -2, 1, 1, '#d4af37'); ell(g, 1.2, -2.6, 1, 1, '#d4af37'); }, 0.22, 0.4); }
export function coin(pos) { return spr(pos, 3, (g) => ell(g, 0, -1.5, 1.5, 1.5, '#d4af37'), 0.12, 0.6); }
export function thumb(pos) { return spr(pos, 5, (g) => { P(g, -1.5, -3, 3, 3, '#f2c7a5'); P(g, -1, -5, 1.1, 2.2, '#f2c7a5'); }, 0.28, 0.2); }
export function fan(pos, ph) {
  return spr(pos, 6, (g) => { g.rotate(Math.sin(ph * 5) * 0.5); poly(g, [[0, 0], [-3, -5], [3, -5]], '#e87ab0'); P(g, -0.3, -1, 0.6, 1.6, '#8a5a32'); }, 0.25, 0.2);
}

// ---------- passants ----------
export function ball(pos) { return spr(pos, 5, (g) => { ell(g, 0, -2.5, 2.5, 2.5, '#ffffff'); P(g, -2, -3, 4.5, 1, '#e23b2e'); P(g, -0.5, -4.5, 1, 4.5, '#3a7bd5'); }, 0.24); }
export function dog(pos, m) {
  return spr(pos, 10, (g) => { const c = '#d9b15a', st = Math.floor(m * 6) % 2;
    g.scale(-1, 1); P(g, -6, -6, 10, 4, c); P(g, 2, -9, 4, 4, c); P(g, 2, -10, 1.5, 2.5, '#5e3a1e'); P(g, 6, -7.5, 1.5, 1.5, c); P(g, 7, -7.5, 0.8, 0.8, '#1a1a1a');
    [-5, -2.5 + st, 0.5 - st, 2.5].forEach((k) => P(g, k, -2, 1.5, 2, c)); P(g, -8, -7, 2.5, 1, c); }, 0.45);
}
// goéland : 0 et 1 ailes hautes ou basses, 2 posé
export function gull(pos, mode) {
  if (mode === 2) return spr(pos, 8, (g) => { P(g, -3, -4, 6, 3, '#ffffff'); P(g, -2, -4, 4, 1.5, '#7f8890'); P(g, 2, -6, 2, 2, '#ffffff'); P(g, 4, -5.5, 1.5, 0.8, '#f2b21a'); P(g, -1, -1, 0.5, 1, '#f2b21a'); P(g, 1, -1, 0.5, 1, '#f2b21a'); P(g, -4, -3.5, 1.5, 1, '#333333'); }, 0.6, 0.3);
  return spr(pos, 10, (g) => { const w = mode ? 1.5 : -2.5; g.strokeStyle = '#ffffff'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-5, -5 + w); g.lineTo(0, -5); g.lineTo(5, -5 + w); g.stroke(); P(g, -1, -5.5, 2.5, 1.5, '#ffffff'); P(g, -5.2, -5.4 + w, 1, 1, '#555555'); P(g, 4.4, -5.4 + w, 1, 1, '#555555'); }, 1.1);
}

// ---------- ardoise ----------
// Ligne écrite à la craie, centrée en cx, réduite pour tenir dans maxW ; ~texte~ : barré (prix du Jour spécial).
export function chalkLine(g, s, cx, y, maxW) {
  const parts = String(s).split('~'), widths = parts.map((t) => g.measureText(t).width), total = widths.reduce((a, b) => a + b, 0);
  const k = total > maxW ? maxW / total : 1, h = parseFloat(/([\d.]+)px/.exec(g.font)?.[1] ?? '10');
  g.save(); g.translate(cx, y); g.scale(k, 1); g.textAlign = 'left';
  let x = -total / 2;
  parts.forEach((t, i) => {
    g.fillText(t, x, 0);
    if (i % 2 === 1 && t) g.fillRect(x, -h * 0.32, widths[i], Math.max(0.5, h * 0.09));
    x += widths[i];
  });
  g.restore();
}
export function slate(pos, txt) {
  const lines = String(txt).split('\n'), big = lines[lines.length - 1];
  return spr(pos, 40, (g) => {
    P(g, -1, -30, 2, 30, '#6b4423'); P(g, -9, -2, 18, 2, '#6b4423');
    P(g, -16, -46, 32, 22, '#8a5a32'); P(g, -14, -44, 28, 18, '#2c3436');
    g.save(); g.fillStyle = '#f4f1e8'; g.font = '600 4.6px "Segoe UI", Arial, sans-serif';
    chalkLine(g, lines.length > 1 ? lines[0] : 'Citronnade', 0, -38.5, 26);
    g.fillStyle = '#ffe46a'; g.font = '800 8px "Segoe UI", Arial, sans-serif'; chalkLine(g, big, 0, -29.5, 26); g.restore();
  }, 1.3);
}

// affiche de l'événement du jour, tenue par deux colliers sur le premier réverbère (0,92 × 1,28 m, sous la plaque
// « Villers-sur-Mer » de town-sign.js) : bandeau rouge « AUJOURD'HUI », texte en trois lignes au plus, soleil et vagues
export const POSTER_W = 0.92, POSTER_H = 1.28;
export function poster(pos, label) {
  const W = 92, H = 128, x0 = -W / 2, y0 = -H; // 1 unité = 1 cm
  return spr(pos, H, (g) => {
    g.save();
    paper(g, x0, y0, W, H, {curl:9});
    // bandeau rouge, filet clair
    g.fillStyle = vgrad(g, y0 + 6, y0 + 30, '#e23a32', '#c4262a'); g.fillRect(x0 + 5, y0 + 6, W - 10, 24);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x0 + 5, y0 + 6, W - 10, 1.2);
    labelText(g, 'AUJOURD’HUI', 0, y0 + 23.5, {size:15, weight:800, color:'#ffffff', maxW:W - 16});
    // texte de l'événement (découpage de src/lecture.js)
    const fit = wrapFit(g, label, {size:20, maxW:W - 14, maxH:58, maxLines:3, weight:800});
    drawLines(g, fit, 0, y0 + 64, '#1f2a44', 800);
    // filet, puis soleil et vagues en bas
    g.fillStyle = '#d8312f'; g.fillRect(-12, y0 + 95, 24, 1.4);
    sun(g, 22, y0 + 108, 6);
    waves(g, x0 + 5, y0 + 106, W - 10, 14);
    // colliers autour du fût, dans les marges haute et basse
    cableTie(g, 0, y0 + 3, 26, 2); cableTie(g, 0, -4, 26, 2);
    g.restore();
  }, POSTER_H, 0.3);
}
// banderole du Jour spécial, tendue sur le devant de la table
export function banner(pos) {
  return spr(pos, 10, (g) => {
    P(g, -16, -10, 32, 10, '#d8312f'); P(g, -16, -10, 32, 1.2, '#ffd34e'); P(g, -16, -1.2, 32, 1.2, '#ffd34e');
    g.save(); g.fillStyle = '#ffffff'; g.font = '800 5px "Segoe UI", Arial, sans-serif'; chalkLine(g, 'JOUR SPÉCIAL −30 %', 0, -3.3, 29); g.restore();
  }, 0.4, 0.2);
}

// halo d'un lampadaire qui s'allume (q = point projeté [x, y, profondeur])
export function lampGlow(g, q) {
  if (!q) return; const R = 1.6 * 800 / q[2];
  g.save(); g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); gr.addColorStop(0, 'rgba(255,230,150,0.8)'); gr.addColorStop(0.25, 'rgba(255,210,110,0.3)'); gr.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = gr; g.fillRect(q[0] - R, q[1] - R, 2 * R, 2 * R); g.restore();
}

// ---------- plan rapproché : Camille écrit à la craie (d'après nouveautes.html, scène 1) ----------
// p de 0 à 1 : la main trace les lignes jusqu'à 0,7, puis Camille recule pour vérifier.
export function closeUp(g, lines, p) {
  const r = rng(77), font = '"Segoe UI", "Trebuchet MS", Arial, sans-serif', chalk = '"Segoe Print", "Comic Sans MS", cursive';
  const sk = g.createLinearGradient(0, 0, 0, RH * 0.75); ['#e98a4f', '#f4b56a', '#f7d8a0'].forEach((c, i) => sk.addColorStop(i / 2, c));
  g.save(); g.fillStyle = sk; g.fillRect(0, 0, RW, RH); g.fillStyle = '#4f7fa6'; g.fillRect(0, RH * 0.52, RW, RH * 0.1); g.fillStyle = '#7a3b33'; g.fillRect(0, RH * 0.62, RW, RH * 0.38);
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e8b820'; g.fillRect(i * 80, 0, 80, 46); g.beginPath(); g.arc(i * 80 + 40, 46, 40, 0, Math.PI); g.fill(); }
  const back = Math.max(0, (p - 0.7) / 0.3); // recul : Camille rapetisse un peu
  g.save(); g.translate(650 + 40 * back, 560); g.scale(14 - 2 * back, 14 - 2 * back); camille(g, 0, 0); g.restore();
  // ardoise et texte révélé de gauche à droite
  const x = 170, y = 170, w = 380, h = 250;
  g.fillStyle = '#8a5a32'; g.beginPath(); g.roundRect(x - 8, y - 8, w + 16, h + 16, 6); g.fill();
  g.fillStyle = '#2c3436'; g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill();
  g.globalAlpha = 0.08; g.fillStyle = '#ffffff'; for (let i = 0; i < 30; i++) g.fillRect(x + r() * w, y + r() * h, 20 + r() * 40, 1); g.globalAlpha = 1;
  const rows = lines.length > 1 ? lines.map((s, i) => ({s, size:i ? 54 : 40, c:i ? '#ffe46a' : '#f4f1e8'})) : [{s:'Citronnade', size:40, c:'#f4f1e8'}, {s:lines[0], size:78, c:'#ffe46a'}];
  const step = h / (rows.length + 0.4), reveal = Math.min(1, p / 0.7) * rows.length;
  let hand = null;
  rows.forEach((l, i) => {
    const k = Math.max(0, Math.min(1, reveal - i)); if (k <= 0) return;
    const ly = y + step * (i + 0.85);
    g.save(); g.beginPath(); g.rect(x, ly - l.size, 40 + (w - 80) * k + 40, l.size * 1.4); g.clip();
    g.font = '600 ' + l.size + 'px ' + chalk; g.fillStyle = l.c; chalkLine(g, l.s, x + w / 2, ly, w - 30); g.restore();
    if (k < 1) hand = [x + 40 + (w - 80) * k, ly - l.size * 0.3];
  });
  if (!hand && back === 0) hand = [x + w - 40, y + h - 40];
  if (hand) { // bras tendu, main et craie
    g.strokeStyle = '#f2c7a5'; g.lineCap = 'round'; g.lineWidth = 24; g.beginPath(); g.moveTo(598, 290); g.quadraticCurveTo(560, hand[1] + 10, hand[0] + 8, hand[1] + 12); g.stroke();
    g.save(); g.translate(hand[0], hand[1]); g.rotate(-0.5); rrect(g, -8, -38, 16, 40, 4, '#ffffff'); ell(g, 0, 10, 22, 18, '#f2c7a5'); ell(g, -14, 0, 8, 11, '#f2c7a5'); g.restore();
  }
  g.font = '500 16px ' + font; g.fillStyle = 'rgba(255,255,255,0.8)'; g.textAlign = 'right'; g.fillText('toucher pour passer', RW - 24, RH - 20);
  g.restore();
}

// ---------- jours gris (n° 258 à 266) ----------
// flaque sur la promenade (n° 258) et éclaboussure quand l'enfant retombe dedans
export function puddle(pos, w) {
  return spr(pos, 8, (g) => { ell(g, 0, -w * 0.3, w, w * 0.3, 'rgba(110,130,150,0.6)'); ell(g, -w * 0.3, -w * 0.38, w * 0.35, w * 0.08, 'rgba(230,240,250,0.5)'); }, undefined, 0.6);
}
export function splash(pos, k) {
  return spr(pos, 8, (g) => { for (let i = 0; i < 6; i++) { const a = Math.PI * (0.15 + 0.7 * i / 5), r = 2 + 6 * k;
    ell(g, Math.cos(a) * r * (i % 2 ? 1 : -1), -1 - Math.sin(a) * r * (1 - k * 0.6), 0.7, 0.9, 'rgba(210,228,245,0.85)'); } }, 0.3, 0.6);
}
// carnet de comptes ouvert sur la table (n° 263)
export function notebook(pos) {
  return spr(pos, 6, (g) => { P(g, -4, -2, 8, 2, '#2e6b9e'); P(g, -3.7, -2.6, 3.6, 2.2, '#fbf8ef'); P(g, 0.1, -2.6, 3.6, 2.2, '#fbf8ef');
    for (let k = 0; k < 3; k++) { P(g, -3.2, -2.3 + k * 0.6, 2.6, 0.18, '#7a8aa0'); P(g, 0.5, -2.3 + k * 0.6, 2.6, 0.18, '#7a8aa0'); } }, 0.16, 0.5);
}
// Camille qui marche (ou court) sous la pluie, avec son parapluie
export function camilleWalk(umbrella) {
  return (g) => {
    camille(g, 0, 0);
    if (!umbrella) return;
    P(g, 4.6, -34, 0.6, 22, '#3a3a3a');
    g.fillStyle = '#e23b2e'; g.beginPath(); g.moveTo(-9, -33); g.quadraticCurveTo(5, -48, 19, -33); g.closePath(); g.fill();
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(1, -35.5); g.quadraticCurveTo(5, -46, 9, -35.5); g.closePath(); g.fill();
  };
}
// ardoise effacée, grille de morpion à la craie (n° 266) : marks = 9 cases '', 'x' ou 'o'
export function slateGrid(pos, marks) {
  return spr(pos, 40, (g) => {
    P(g, -1, -30, 2, 30, '#6b4423'); P(g, -9, -2, 18, 2, '#6b4423');
    P(g, -16, -46, 32, 22, '#8a5a32'); P(g, -14, -44, 28, 18, '#2c3436');
    g.save(); g.strokeStyle = '#f4f1e8'; g.lineWidth = 0.6; g.lineCap = 'round';
    const x0 = -7.5, y0 = -43.5, c = 5;
    g.beginPath();
    for (const k of [1, 2]) { g.moveTo(x0 + k * c, y0 + 0.3); g.lineTo(x0 + k * c, y0 + 3 * c - 0.3); g.moveTo(x0 + 0.3, y0 + k * c); g.lineTo(x0 + 3 * c - 0.3, y0 + k * c); }
    g.stroke();
    marks.forEach((v, i) => {
      const cx = x0 + (i % 3 + 0.5) * c, cy = y0 + (Math.floor(i / 3) + 0.5) * c;
      g.beginPath();
      if (v === 'x') { g.strokeStyle = '#ffe46a'; g.moveTo(cx - 1.5, cy - 1.5); g.lineTo(cx + 1.5, cy + 1.5); g.moveTo(cx + 1.5, cy - 1.5); g.lineTo(cx - 1.5, cy + 1.5); }
      else if (v === 'o') { g.strokeStyle = '#f4f1e8'; g.arc(cx, cy, 1.6, 0, 7); }
      g.stroke();
    });
    g.restore();
  }, 1.3);
}

// Vignette (n° 259 à 262, 264, 265) : ce qui se passe derrière les fenêtres d'en face ou dans la cabine voisine,
// hors du champ de la caméra de jeu ; encadré en haut à gauche, sous le bandeau d'état. m : minutes de jeu depuis le début.
const VX = 12, VY = 104, VW = 216, VH = 132;
/** Encadré de la vignette dans le repère 960×540 (main.js : zone touchable). */
export const VIGNETTE_BOX = {x:VX, y:VY, w:VW, h:VH};
// personnage vu en buste derrière la table : tête, cheveux, épaules ; bras levés (joie) ou posés
function bust(g, x, y, s, look, arms) {
  const sk = look.skin || '#f2c7a5';
  rrect(g, x - 7 * s, y - 2 * s, 14 * s, 13 * s, 4 * s, look.shirt);
  if (arms === 'up') { P(g, x - 9 * s, y - 13 * s, 2.6 * s, 12 * s, look.shirt); P(g, x + 6.4 * s, y - 13 * s, 2.6 * s, 12 * s, look.shirt);
    ell(g, x - 7.7 * s, y - 14 * s, 1.8 * s, 1.8 * s, sk); ell(g, x + 7.7 * s, y - 14 * s, 1.8 * s, 1.8 * s, sk); }
  ell(g, x, y - 7 * s, 4.6 * s, 5 * s, sk);
  ell(g, x, y - 10.5 * s, 4.9 * s, 2.8 * s, look.hair);
  if (look.long) P(g, x - 4.9 * s, y - 10 * s, 2 * s, 7 * s, look.hair), P(g, x + 2.9 * s, y - 10 * s, 2 * s, 7 * s, look.hair);
  P(g, x - 2 * s, y - 7.5 * s, 1 * s, 1 * s, '#2a1a10'); P(g, x + 1 * s, y - 7.5 * s, 1 * s, 1 * s, '#2a1a10');
  if (arms === 'cards') { for (let k = 0; k < 3; k++) { g.save(); g.translate(x + (k - 1) * 2 * s, y + 2 * s); g.rotate((k - 1) * 0.3); rrect(g, -1.6 * s, -4 * s, 3.2 * s, 4.4 * s, 0.5 * s, '#ffffff'); g.restore(); } }
}
const CAMILLE_LOOK = {shirt:'#f2c230', hair:'#8a5a32'};
const FAMILY = [{shirt:'#3a7bd5', hair:'#5e3a1e'}, {shirt:'#e87ab0', hair:'#e0b050', long:true}, {shirt:'#2e9d5a', hair:'#2a1a10'}, {shirt:'#d8312f', hair:'#8a5a32', long:true}];
function windowScene(g, x, y, w, h, m, kind) {
  // intérieur éclairé (fenêtres allumées en pleine journée, n° 259)
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#ffe6a8'); gr.addColorStop(1, '#f0b860');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  P(g, x, y, w, 6, '#e8c890'); // plafond
  ell(g, x + w / 2, y + 12, 7, 3, '#fff6d0'); P(g, x + w / 2 - 0.5, y + 4, 1, 6, '#6b4423'); // lampe
  const table = y + h - 22, mid = x + w / 2;
  const up = Math.floor(m / 3) % 5 === 0; // quelqu'un lève les bras après un beau mot
  if (kind === 260 || kind === 'scrooble') {
    const people = kind === 'scrooble' ? [FAMILY[0], CAMILLE_LOOK, FAMILY[1], FAMILY[2]] : [FAMILY[0], FAMILY[1], FAMILY[2]];
    people.forEach((p, i) => bust(g, x + (i + 0.5) * w / people.length, table - 5, 1.7, p, up && i === (Math.floor(m / 15) % people.length) ? 'up' : null));
    P(g, x + 8, table, w - 16, 26, '#8a5a32'); P(g, x + 8, table, w - 16, 3, '#a8703f');
    // grille de lettres en bois
    P(g, mid - 22, table + 4, 44, 14, '#efe2bf');
    for (let k = 0; k < 6; k++) P(g, mid - 18 + k * 6.4, table + 9, 5, 5, k % 2 ? '#d8b46a' : '#e6c27a');
  } else if (kind === 261) {
    bust(g, x + w * 0.27, table - 5, 1.8, FAMILY[2], null); bust(g, x + w * 0.73, table - 5, 1.8, {shirt:'#5a6a8a', hair:'#cfcfcf'}, null);
    P(g, x + 8, table, w - 16, 26, '#6b4423');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) P(g, mid - 14 + i * 7, table + 3 + j * 4, 7, 4, (i + j) % 2 ? '#2a2a2a' : '#f4f1e8');
    P(g, mid - 9, table - 2, 2, 4, '#2a2a2a'); P(g, mid + 6, table - 3, 2, 5, '#f4f1e8'); // pièces
  } else if (kind === 262) {
    const kids = [FAMILY[3], FAMILY[0], {shirt:'#f29a30', hair:'#2a1a10'}];
    kids.forEach((p, i) => bust(g, x + (i + 0.5) * w / 3, table - 5, 1.6, p, i === 1 && up ? 'up' : null));
    P(g, x + 8, table, w - 16, 26, '#8a5a32');
    P(g, mid - 26, table + 3, 52, 16, '#cfe8c0'); P(g, mid - 24, table + 5, 48, 12, '#e8f4dc');
    ['#d8312f', '#3a7bd5', '#2e9d5a', '#f2c230'].forEach((c, k) => { P(g, mid - 20 + k * 11, table + 7, 4, 3, c); P(g, mid - 19.5 + k * 11, table + 5.5, 3, 1.5, c); });
    P(g, mid + 30, table + 6, 5, 5, '#ffffff'); P(g, mid + 32, table + 8, 1, 1, '#2a2a2a'); // dé
    const wave = Math.sin(m * 2) * 2; // l'un compte ses billets fièrement
    for (let k = 0; k < 3; k++) P(g, x + w / 6 - 8 + k * 3, table - 12 + wave - k, 10, 5, ['#9ad0a0', '#f4d58a', '#a8c8f0'][k]);
  }
  // croisillons de la fenêtre
  P(g, mid - 2, y, 4, h, '#ffffff'); P(g, x, y + h * 0.42, w, 4, '#ffffff');
}
function cabinScene(g, x, y, w, h, m) {
  // planches blanches de la cabine, porte ouverte sur l'intérieur
  P(g, x, y, w, h, '#f4f2ec');
  for (let k = 1; k < 12; k++) P(g, x + k * w / 12, y, 1, h, '#dcd8ce');
  const dx = x + w * 0.16, dw = w * 0.68, dy = y + 8;
  P(g, dx - 4, dy - 4, dw + 8, h, '#1f5ab0');
  const gr = g.createLinearGradient(0, dy, 0, y + h); gr.addColorStop(0, '#c8a070'); gr.addColorStop(1, '#a07848');
  g.fillStyle = gr; g.fillRect(dx, dy, dw, h - 8);
  const table = y + h - 22, people = [FAMILY[0], CAMILLE_LOOK, FAMILY[3], FAMILY[2]];
  people.forEach((p, i) => bust(g, dx + (i + 0.5) * dw / 4, table - 4, 1.45, p, 'cards'));
  P(g, dx + 10, table + 2, dw - 20, 4, '#e8e2d6'); P(g, dx + 14, table + 6, 2, 16, '#9a978f'); P(g, dx + dw - 16, table + 6, 2, 16, '#9a978f'); // table pliante
  if (Math.floor(m / 4) % 3 === 0) { g.save(); g.translate(dx + dw / 2, table - 4); g.rotate(Math.sin(m) * 0.4); rrect(g, -2, -3, 4, 5.5, 0.5, '#ffffff'); P(g, -1, -2, 2, 2, '#d8312f'); g.restore(); }
}
export function vignette(g, kind, m, rain, caption) {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(VX + 3, VY + 4, VW, VH, 10); g.fill();
  g.beginPath(); g.roundRect(VX, VY, VW, VH, 10); g.clip();
  if (kind === 'familles') cabinScene(g, VX, VY, VW, VH, m);
  else {
    P(g, VX, VY, VW, VH, '#a8583a'); // façade de brique
    for (let r = 0; r < 12; r++) P(g, VX, VY + r * 11, VW, 1, '#8e4a30');
    P(g, VX + 22, VY + 10, VW - 44, VH - 34, '#ffffff');
    windowScene(g, VX + 26, VY + 14, VW - 52, VH - 42, m, kind);
    P(g, VX + 16, VY + VH - 26, VW - 32, 5, '#e8e2d6'); // appui de fenêtre
  }
  if (rain) {
    g.strokeStyle = 'rgba(220,232,244,0.7)'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 26; i++) { const px = VX + ((i * 37 + m * 40) % VW), py = VY + ((i * 53 + m * 90) % VH); g.moveTo(px, py); g.lineTo(px - 3, py + 9); }
    g.stroke();
  }
  g.fillStyle = 'rgba(20,22,30,0.62)'; g.fillRect(VX, VY + VH - 20, VW, 20);
  g.fillStyle = '#ffffff'; g.font = '600 12px "Segoe UI", "Trebuchet MS", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(caption, VX + VW / 2, VY + VH - 10);
  g.restore();
  g.save(); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.roundRect(VX, VY, VW, VH, 10); g.stroke(); g.restore();
}
