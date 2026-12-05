// Dessins des grands événements de la ville (events-town.js) : sprites 2D placés dans la scène, comme anims-art.js.
// Les globaux des moteurs (P, ell, rrect, poly, PX) ne sont lus qu'à l'appel : le module se charge sous Node.
// Aucune vraie marque : voitures anciennes sans logo, camionnette du cirque inventé, magazine inventé.
import { drawCamille, drawCamilleRide } from './camille.js';
import { dropShadow, vgrad, roundRect, label as labelText } from './sign-art.js';

const S = 0.04; // mètres par pixel (comme anims-art.js)
const spr = (pos, px, draw, h, bias) => ({pos, px, h:h || px * S, draw, bias});
const PETALS = ['#e23b2e', '#f2c230', '#ffffff', '#b98be0', '#f28bb5', '#3a7bd5'];

// ---------- personnages ----------
// accessoires par-dessus person() (pieds en 0, tête vers y négatif, corps de -5 à 5) ; o.add : sorte d'accessoire
function addOn(g, o) {
  const y0 = -o.h, y1 = y0 + 6.3, tH = Math.round(o.h * 0.3), y2 = y1 + tH, hy = y0 + 3.1, aB = y1 + tH + 1.1, sk = o.skin || '#f2c7a5';
  switch (o.add) {
    case 'cap': rrect(g, -2.9, y0 - 0.9, 5.8, 2.3, 0.9, o.capC || '#2a6fb5'); if (!o.back) P(g, 0.8, y0 + 0.9, 3.6, 0.7, o.capC || '#2a6fb5'); break;
    case 'jacket': if (!o.back) {
      poly(g, [[-3.7, y1 + 0.3], [-0.9, y1 + 0.3], [-0.5, y2 + 1.2], [-3.5, y2 + 1.2]], '#3d4f73'); poly(g, [[0.9, y1 + 0.3], [3.7, y1 + 0.3], [3.5, y2 + 1.2], [0.5, y2 + 1.2]], '#3d4f73');
      P(g, -4.1, y1 + 0.5, 1.4, tH, '#3d4f73'); P(g, 2.7, y1 + 0.5, 1.4, tH, '#3d4f73'); } break;
    case 'shades': if (!o.back) { P(g, -2.5, hy - 0.6, 5, 1.2, '#111111'); P(g, -1.9, hy - 0.4, 1.2, 0.4, '#555555'); } break;
    case 'camera': if (!o.back) { rrect(g, -2.4, y1 + 1.4, 4.8, 3, 0.6, '#222222'); ell(g, 0, y1 + 2.9, 1.2, 1.2, '#6a7a8a'); ell(g, 0, y1 + 2.9, 0.6, 0.6, '#0a0a0a'); P(g, 1.2, y1 + 1, 1, 0.5, '#444444'); }
      P(g, -2.6, y1 + 0.2, 0.4, 1.6, '#111111'); P(g, 2.2, y1 + 0.2, 0.4, 1.6, '#111111'); break;
    case 'notebook': P(g, 3.4, aB - 3.2, 2.6, 3.2, '#ffffff'); P(g, 3.4, aB - 3.2, 2.6, 0.5, '#d8312f'); for (let k = 0; k < 3; k++) P(g, 3.8, aB - 2.3 + k * 0.8, 1.8, 0.25, '#9aa0a6'); break;
    case 'robe': poly(g, [[-3.6, y1 + 0.4], [3.6, y1 + 0.4], [4.4, -1.4], [-4.4, -1.4]], '#f4f1e8');
      if (!o.back) { P(g, -1.7, y1 + 0.4, 0.9, tH + 6, '#d4af37'); P(g, 0.8, y1 + 0.4, 0.9, tH + 6, '#d4af37'); } break;
    case 'vest': P(g, -3.5, y1 + 0.7, 7, tH - 0.4, o.vestC || '#f2e13a'); P(g, -3.5, y1 + tH * 0.5, 7, 0.8, '#d8d8d8'); P(g, -3.5, y1 + tH * 0.8, 7, 0.6, '#d8d8d8'); break;
    case 'beret': ell(g, 0.5, y0 - 0.2, 3.4, 1.3, '#1a1a1a'); P(g, 0.3, y0 - 1.8, 0.5, 0.8, '#1a1a1a'); break;
    case 'guitar': g.save(); g.translate(0.5, y2 - 0.8); g.rotate(-0.5); P(g, -1, -9, 1, 9, '#5a3a1a'); ell(g, -0.5, 1.2, 2.8, 2.4, '#b0602a'); ell(g, -0.5, 1.2, 0.8, 0.8, '#3a2210'); g.restore(); break;
    case 'mic': P(g, 3.6, hy + 0.6, 0.5, 4.2, '#333333'); ell(g, 3.85, hy + 0.5, 0.8, 0.8, '#8a8f96'); break;
    case 'nose': if (!o.back) ell(g, 0, hy + 0.8, 1, 1, '#e23b2e'); break;
    case 'towel': P(g, -3.8, y1, 2.2, tH + 2, '#4aa0d8'); P(g, -3.8, y1 + 2, 2.2, 0.6, '#ffffff'); break;
    case 'banner': P(g, -7.6, y0 - 15, 0.6, 15 + tH + 6, '#8a5a32'); P(g, 7, y0 - 15, 0.6, 15 + tH + 6, '#8a5a32');
      P(g, -7.3, y0 - 14.5, 14.6, 8, '#1f3a6e'); P(g, -7.3, y0 - 7, 14.6, 0.8, '#d4af37');
      P(g, -0.3, y0 - 13.5, 0.6, 5, '#ffffff'); P(g, -1.6, y0 - 12.8, 3.2, 0.5, '#ffffff'); poly(g, [[-2, y0 - 9.2], [2, y0 - 9.2], [0, y0 - 8.2]], '#ffffff'); break;
    case 'flowers': for (const [dx, dy, c] of [[-1.2, -2.6, 0], [0, -3.4, 1], [1.2, -2.4, 2], [0.4, -4.4, 4]]) { P(g, 4.2 + dx * 0.3, aB + dy + 0.6, 0.3, -dy, '#3f8f3a'); ell(g, 4.2 + dx, aB + dy, 0.9, 0.9, PETALS[c]); } break;
    case 'newspaper': if (!o.back) { P(g, -3.8, y1 + 1, 7.6, 5.4, '#f1ede2'); P(g, -3.4, y1 + 1.5, 3, 2.4, '#8a9aa8'); for (let k = 0; k < 4; k++) P(g, 0, y1 + 1.6 + k * 0.9, 3.2, 0.3, '#7a7a7a'); P(g, -3.4, y1 + 4.6, 6.6, 0.3, '#7a7a7a'); } break;
  }
  if (o.clapping && !o.back) { ell(g, -0.5, y1 + 1.8, 0.9, 0.9, sk); ell(g, 0.5, y1 + 1.6, 0.9, 0.9, sk); }
  if (o.carry) { P(g, -6.5, y1 - 1.2, 13, 1.6, '#8a8f96'); P(g, -6.5, y1 - 1.2, 13, 0.4, '#b8bcc2'); }
  if (o.bag) { // bénévole : sac poubelle et pince de ramassage (penché : la pince touche le sable)
    ell(g, -5.2, aB + 2, 1.9, 2.4, '#2a3a5a'); P(g, -5.6, aB - 0.6, 0.8, 0.8, '#2a3a5a');
    g.save(); g.translate(4, aB); g.rotate(o.bend ? -0.15 : -0.6); P(g, -0.2, 0, 0.45, -aB + (o.bend ? 0 : -3), '#9aa0a6'); g.restore();
  }
}
/** Personnage d'un événement : personSprite des animations, accessoires de l'événement ; Dickey, la mascotte, à part. */
export function townPerson(art, look, key) {
  if (look.kind === 'dickey') return mascot(look);
  const s = art.personSprite(look, key), base = s.draw;
  s.draw = (g) => { g.save(); if (s.o.sway) g.translate(s.o.sway * 0.8, 0); base(g); addOn(g, s.o); g.restore(); };
  return s;
}
// n° 267 : Dickey, goéland jovial en peluche (personnage inventé) : bonnet de bain rayé, lunettes de plongée sur le front, maillot rayé du club
function mascot(look) {
  const o = {h:look.h, walk:false, back:false};
  const px = globalThis.PX ?? 0.034;
  return {pos:[0, 0, 0], h:o.h * px, px:o.h, o, draw:(g) => {
    const bob = o.walk ? -0.8 : 0, wave = o.walk ? 0 : Math.sin(performance.now() / 160) * 0.5;
    g.save(); g.translate(0, bob);
    for (const [x, st] of [[-3.6, o.walk ? 1 : 0], [1.4, o.walk ? -1 : 0]]) { P(g, x + st, -10, 2.2, 9, '#f2a21a'); ell(g, x + st + 1.6, -0.8, 3.2, 1.2, '#f2a21a'); }
    ell(g, 0, -21, 9.5, 12.5, '#ffffff');                                                       // corps dodu
    rrect(g, -8, -27, 16, 14, 4, '#1f5ab0'); for (let k = 0; k < 3; k++) P(g, -8, -24.5 + k * 4, 16, 1.6, '#ffffff'); // maillot rayé
    g.save(); g.fillStyle = '#d8312f'; g.font = '800 3.2px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('DICKEY', 0, -15.3); g.restore();
    g.save(); g.translate(-8.5, -26); g.rotate(0.5); ell(g, -1, 5, 2.6, 6.5, '#c9d0d6'); g.restore(); // aile gauche
    g.save(); g.translate(8.5, -26); g.rotate(-2.2 - wave); ell(g, 1, 5, 2.6, 6.5, '#c9d0d6'); g.restore(); // aile droite : grand signe
    ell(g, 0, -41, 7.5, 7, '#ffffff');                                                          // tête
    rrect(g, -7.2, -50, 14.4, 6.5, 3, '#ffffff'); P(g, -7.2, -48.5, 14.4, 1.4, '#2a6fb5'); P(g, -7.2, -45.8, 14.4, 1.4, '#2a6fb5'); // bonnet rayé
    P(g, -6.8, -44.4, 13.6, 0.8, '#1a1a1a'); ell(g, -2.8, -44, 2.2, 1.7, '#7fd0f0'); ell(g, 2.8, -44, 2.2, 1.7, '#7fd0f0'); // lunettes sur le front
    ell(g, -2.6, -40, 1.3, 1.5, '#1a1a1a'); ell(g, 2.6, -40, 1.3, 1.5, '#1a1a1a'); ell(g, -2.2, -40.5, 0.4, 0.4, '#ffffff'); ell(g, 3, -40.5, 0.4, 0.4, '#ffffff');
    poly(g, [[-2.8, -37.5], [2.8, -37.5], [0, -33.6]], '#f2a21a'); ell(g, 0, -36.2, 0.6, 0.6, '#d8312f'); // bec
    g.restore();
  }};
}
// n° 201 : Camille le dernier soir (à pied, puis de dos face à la mer)
export const camilleEvening = (mode, m) => (mode === 'sea' ? (g) => drawCamille(g, 'sea', 0, m, null, null, {ground:true}) : (g) => drawCamilleRide(g, 'walk', m, 1, false, false));

// ---------- objets ----------
function wheel(g, x, y, r, roll) {
  ell(g, x, y, r, r, '#1d1d1d'); ell(g, x, y, r * 0.62, r * 0.62, '#d8dce0'); ell(g, x, y, r * 0.42, r * 0.42, '#9aa0a6');
  for (let k = 0; k < 3; k++) { const a = roll + k * 1.05; P(g, x + Math.cos(a) * r * 0.5 - 0.4, y + Math.sin(a) * r * 0.5 - 0.4, 0.8, 0.8, '#5a5f66'); }
}
// voiture ancienne vue de côté, sans marque, avant vers la droite (flip : vers la gauche) ; style roadster | berline | deuche | van
function oldCar(pos, style, color, roll, flip) {
  const dark = '#2a2a2a', glass = '#bfd9ea', chrome = '#e0e4e8';
  return spr(pos, style === 'van' ? 58 : 38, (g) => {
    if (flip) g.scale(-1, 1);
    if (style === 'van') { // camion à tôle ondulée, comme celui du primeur (sans logo)
      rrect(g, -46, -52, 76, 44, 4, color); for (let x = -43; x < 28; x += 3.2) P(g, x, -50, 1.2, 40, '#8f938e');
      poly(g, [[30, -50], [38, -50], [47, -30], [47, -10], [30, -10]], color); for (let x = 32; x < 46; x += 3.2) P(g, x, -28, 1.2, 16, '#8f938e');
      poly(g, [[31, -47], [37, -47], [44, -32], [31, -32]], glass); ell(g, 39, -39, 2.4, 2.6, '#f4e9c8'); P(g, 45, -16, 3, 3, chrome);
      P(g, -46, -12, 93, 3, dark); wheel(g, -28, -8, 8, roll); wheel(g, 32, -8, 8, roll); ell(g, 34, -35, 2.2, 2.4, '#e0ac85'); return;
    }
    if (style === 'deuche') { // petite voiture ronde à capote
      ell(g, 0, -20, 46, 15, color); P(g, -46, -20, 92, 12, color); ell(g, -6, -30, 26, 14, color); poly(g, [[-26, -32], [-12, -42], [6, -42], [16, -30]], '#5a5f66');
      poly(g, [[4, -40], [14, -40], [22, -29], [4, -29]], glass); poly(g, [[-14, -40], [2, -40], [2, -29], [-20, -29]], glass); ell(g, -6, -33, 2.2, 2.4, '#e0ac85');
      ell(g, 38, -22, 3, 3, '#f4e9c8'); P(g, -46, -10, 92, 2, chrome); wheel(g, -28, -7, 8, roll); wheel(g, 28, -7, 8, roll); return;
    }
    if (style === 'roadster') { // décapotable longue, pare-brise, roue de secours
      poly(g, [[-46, -12], [-44, -24], [-20, -26], [-8, -24], [44, -22], [48, -12]], color); ell(g, 34, -22, 14, 5, color);
      P(g, -8, -36, 1, 12, chrome); poly(g, [[-7, -36], [-4, -36], [-1, -25], [-7, -25]], glass);
      ell(g, -18, -30, 3, 3.2, '#e0ac85'); P(g, -21, -34, 6, 2, '#5e3a1e'); rrect(g, -24, -27, 9, 4, 1.5, '#5a3a24');
      ell(g, -46, -20, 6, 6, '#1d1d1d'); ell(g, -46, -20, 3.6, 3.6, chrome);
      ell(g, 46, -18, 2.6, 2.6, '#f4e9c8'); P(g, -46, -11, 94, 2, chrome); wheel(g, -28, -8, 8.5, roll); wheel(g, 28, -8, 8.5, roll); return;
    }
    // berline des années cinquante, ailes arrondies
    poly(g, [[-48, -10], [-46, -22], [-26, -24], [-18, -38], [16, -38], [26, -24], [46, -22], [48, -10]], color);
    poly(g, [[-15, -35], [-1, -35], [-1, -25], [-22, -25]], glass); poly(g, [[2, -35], [14, -35], [21, -25], [2, -25]], glass);
    ell(g, 8, -30, 2.2, 2.4, '#e0ac85'); P(g, -46, -17, 94, 1.2, chrome); ell(g, 45, -18, 2.4, 2.4, '#f4e9c8'); P(g, -48, -11, 96, 2, chrome);
    wheel(g, -29, -8, 8, roll); wheel(g, 29, -8, 8, roll);
    void dark;
  }, style === 'van' ? 2.3 : 1.5, 0.3);
}
// camionnette du cirque Ringer (inventé) : rouge et jaune, haut-parleurs sur le toit
function circusVan(pos, roll, flip) {
  return spr(pos, 66, (g) => {
    if (flip) g.scale(-1, 1);
    P(g, -16, -66, 2, 10, '#555555'); poly(g, [[-15, -64], [-6, -68], [-6, -58]], '#d8dce0'); poly(g, [[-13, -64], [-22, -68], [-22, -58]], '#d8dce0'); // haut-parleurs
    rrect(g, -48, -56, 74, 44, 5, '#d8312f'); P(g, -48, -36, 74, 6, '#f2c230');
    for (const [x, y] of [[-40, -48], [-14, -50], [10, -46]]) poly(g, [[x, y - 3], [x + 1, y - 0.8], [x + 3.2, y - 0.8], [x + 1.4, y + 0.6], [x + 2, y + 3], [x, y + 1.6], [x - 2, y + 3], [x - 1.4, y + 0.6], [x - 3.2, y - 0.8], [x - 1, y - 0.8]], '#f2c230');
    g.save(); g.fillStyle = '#ffffff'; g.font = '800 7px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('CIRQUE RINGER', -11, -31); g.restore();
    poly(g, [[26, -50], [36, -50], [46, -30], [46, -12], [26, -12]], '#f2c230'); poly(g, [[28, -47], [35, -47], [42, -32], [28, -32]], '#bfd9ea'); ell(g, 33, -37, 2.4, 2.6, '#f2c7a5'); ell(g, 33, -36, 0.9, 0.9, '#e23b2e');
    P(g, -48, -14, 94, 3, '#2a2a2a'); wheel(g, -30, -9, 8, roll); wheel(g, 32, -9, 8, roll);
  }, 2.6, 0.3);
}
function iceCart(pos) {
  return spr(pos, 64, (g) => {
    P(g, -0.4, -64, 0.8, 34, '#8a8f96');
    for (let k = 0; k < 6; k++) poly(g, [[0, -66], [-22 + k * 7.4, -54], [-14.6 + k * 7.4, -54]], k % 2 ? '#ffffff' : '#f28bb5');
    rrect(g, -18, -30, 36, 22, 3, '#ffffff'); P(g, -18, -30, 36, 5, '#f28bb5');
    g.save(); g.fillStyle = '#d8312f'; g.font = '800 6px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('GLACES', 0, -17); g.restore();
    for (const [x, c] of [[-10, '#f7e36a'], [-3, '#f28bb5'], [4, '#8a5a32'], [11, '#9fe0a0']]) ell(g, x, -31, 2.6, 2, c);
    wheel(g, -12, -6, 6, 0); wheel(g, 12, -6, 6, 0); P(g, 18, -26, 6, 1.4, '#5a5f66');
  }, 2.6, 0.2);
}
const boombox = (pos) => spr(pos, 10, (g) => { rrect(g, -9, -9, 18, 9, 1.5, '#2a2a2a'); P(g, -6, -11, 12, 1.2, '#8a8f96'); for (const x of [-5, 5]) { ell(g, x, -4.5, 3, 3, '#555555'); ell(g, x, -4.5, 1.4, 1.4, '#111111'); } P(g, -1.6, -7, 3.2, 2, '#7fd0f0'); }, 0.4, 0.3);
const note = (pos, c) => spr(pos, 8, (g) => { ell(g, -1, -1.5, 1.8, 1.4, c); P(g, 0.5, -8, 0.6, 6.6, c); P(g, 0.5, -8, 3, 1.4, c); }, 0.32, 0.6);
const trampoline = (pos) => spr(pos, 26, (g) => {
  for (const x of [-30, -12, 12, 30]) P(g, x - 1, -18, 2, 18, '#5a5f66');
  ell(g, 0, -18, 36, 8, '#3a7bd5'); ell(g, 0, -18, 31, 6, '#1a1a1a'); ell(g, -6, -19, 12, 2, '#2e2e2e');
}, 1.05, 0.2);
const clubFlag = (pos) => spr(pos, 84, (g) => {
  P(g, -0.6, -84, 1.2, 84, '#d8dce0'); poly(g, [[0.6, -82], [14, -78], [12, -30], [0.6, -26]], '#7fd0f0'); poly(g, [[0.6, -82], [5, -81], [4, -26], [0.6, -26]], '#ffffff');
  g.save(); g.translate(8.5, -54); g.rotate(Math.PI / 2); g.fillStyle = '#1f5ab0'; g.font = '800 6px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('CLUB DICKEY', 0, 2); g.restore();
}, 3.4, 0.2);
const barrier = (pos) => spr(pos, 26, (g) => {
  for (const x of [-22, 20]) { P(g, x, -22, 2, 22, '#d8dce0'); P(g, x - 3, -1.5, 8, 1.5, '#5a5f66'); }
  for (let k = 0; k < 6; k++) P(g, -22 + k * 7.3, -22, 7.3, 6, k % 2 ? '#ffffff' : '#d8312f');
  g.save(); dropShadow(g, -10, -15.5, 20, 7.6, 1, 0.4, 0.2); g.fillStyle = '#1a1a1a'; roundRect(g, -10, -15.5, 20, 7.6, 1); g.fill();
  g.fillStyle = '#f2c230'; roundRect(g, -9.4, -14.9, 18.8, 6.4, 0.7); g.fill();
  labelText(g, 'TOURNAGE', 0, -10.1, {size:4.2, weight:800, color:'#1a1a1a', maxW:16.4}); g.restore();
}, 1.05, 0.2);
const filmCamera = (pos) => spr(pos, 46, (g) => {
  P(g, -0.5, -30, 1, 30, '#2a2a2a'); poly(g, [[0, -28], [-9, 0], [-7.5, 0], [0, -24]], '#2a2a2a'); poly(g, [[0, -28], [9, 0], [7.5, 0], [0, -24]], '#2a2a2a');
  rrect(g, -8, -40, 14, 10, 2, '#1a1a1a'); rrect(g, 6, -38, 7, 6, 1, '#3a3d42'); ell(g, 13, -35, 2.2, 3, '#7fa0c0');
  ell(g, -5, -44, 4, 4, '#3a3d42'); ell(g, 3, -44, 4, 4, '#3a3d42'); ell(g, -5, -44, 1.4, 1.4, '#9aa0a6'); ell(g, 3, -44, 1.4, 1.4, '#9aa0a6');
}, 1.85, 0.2);
const chair = (pos) => spr(pos, 26, (g) => {
  poly(g, [[-7, 0], [7, -14], [8.4, -14], [-5.6, 0]], '#8a5a32'); poly(g, [[7, 0], [-7, -14], [-5.6, -14], [8.4, 0]], '#8a5a32');
  P(g, -8, -15, 16, 2.4, '#1a1a1a'); P(g, -7, -26, 1, 12, '#8a5a32'); P(g, 6, -26, 1, 12, '#8a5a32'); P(g, -7, -25, 14, 5, '#1a1a1a');
  g.save(); g.fillStyle = '#ffffff'; g.font = '700 2.6px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('RÉALISATEUR', 0, -21.6); g.restore();
}, 1.05, 0.2);
const spotLight = (pos) => spr(pos, 56, (g) => {
  P(g, -0.6, -44, 1.2, 44, '#2a2a2a'); poly(g, [[0, -10], [-8, 0], [-6.5, 0], [0, -6]], '#2a2a2a'); poly(g, [[0, -10], [8, 0], [6.5, 0], [0, -6]], '#2a2a2a');
  rrect(g, -12, -56, 24, 14, 2, '#f4f4f0'); P(g, -10.5, -54.5, 21, 11, '#fffbe0');
}, 2.25, 0.2);
const clap = (pos) => spr(pos, 9, (g) => { P(g, -5, -6, 10, 6, '#1a1a1a'); for (let k = 0; k < 4; k++) P(g, -5 + k * 2.6, -8.4, 1.3, 2, '#ffffff'); P(g, -5, -8.6, 10, 0.4, '#1a1a1a'); P(g, -4, -4, 8, 0.4, '#ffffff'); }, 0.36, 0.6);
const STALL_CLOTH = ['#d8312f', '#3a7bd5', '#2e9d5a', '#f2c230', '#8a5ad8', '#f28bb5', '#f28c28', '#5aa0a0'];
function stall(pos, i) {
  return spr(pos, 34, (g) => {
    for (const x of [-22, 20]) P(g, x, -18, 2, 18, '#8a6a4a');
    P(g, -25, -20, 50, 3, STALL_CLOTH[i % 8]); P(g, -25, -17, 50, 5, STALL_CLOTH[i % 8]); for (let x = -24; x < 25; x += 4) P(g, x, -12.5, 2, 1, '#ffffff');
    const goods = i % 4;
    for (let k = 0; k < 6; k++) {
      const x = -21 + k * 7.6, c = PETALS[(i + k) % 6];
      if (goods === 0) { P(g, x, -26, 5.5, 6, c); P(g, x + 0.6, -25.4, 0.8, 5, '#ffffff'); }        // livres
      else if (goods === 1) { ell(g, x + 2.5, -23, 2.6, 3.4, c); P(g, x + 1.5, -28, 2, 2.4, c); }  // vases
      else if (goods === 2) { ell(g, x + 2.5, -22.5, 2.6, 2.6, c); ell(g, x + 2.5, -26.5, 1.8, 1.8, c); } // peluches
      else { P(g, x, -23, 6, 3, c); P(g, x + 1, -25, 4, 2, '#e8e8e8'); }                       // disques, vaisselle
    }
    g.save(); g.strokeStyle = '#6b5a3a'; g.lineWidth = 0.3; g.beginPath(); g.moveTo(11, -33); g.lineTo(15, -36); g.lineTo(19, -33); g.stroke(); // ficelle
    dropShadow(g, 8, -33, 14, 6.4, 0.8, 0.4, 0.2); g.fillStyle = vgrad(g, -33, -26.6, '#ffffff', '#efe8d8'); roundRect(g, 8, -33, 14, 6.4, 0.8); g.fill();
    labelText(g, '1 €', 15, -28.4, {size:4.4, weight:800, color:'#c0262a', maxW:12}); g.restore();
  }, 1.36, 0.2);
}
// scène du concert : charpente montée peu à peu (k de 0 à 1), puis lumières le soir
function stage(pos, k, lit) {
  return spr(pos, 120, (g) => {
    const W = 80;
    if (k > 0) { P(g, -W, -28, 2 * W * Math.min(1, k * 2), 28, '#3a3d42'); P(g, -W, -30, 2 * W * Math.min(1, k * 2), 3, '#5a5f66'); }
    if (k > 0.5) { const h = 90 * Math.min(1, (k - 0.5) * 2); for (const x of [-W, W - 4]) P(g, x, -28 - h, 4, h, '#9aa0a6'); for (let y = -36; y > -28 - h; y -= 10) for (const x of [-W, W - 4]) P(g, x - 1, y, 6, 1, '#7a7f86'); }
    if (k >= 1) {
      P(g, -W, -122, 2 * W, 6, '#9aa0a6'); P(g, -W + 4, -116, 2 * W - 8, 88, '#1a1a1a');
      rrect(g, -40, -112, 80, 14, 2, '#f2c230'); g.save(); g.fillStyle = '#1a1a1a'; g.font = '800 10px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center';
      g.fillText(lit ? 'CONCERT' : 'CONCERT CE SOIR', 0, -101.5); g.restore();
      for (const x of [-W - 14, W + 2]) { rrect(g, x, -52, 12, 24, 1.5, '#2a2a2a'); ell(g, x + 6, -44, 3.6, 3.6, '#555555'); ell(g, x + 6, -34, 2.4, 2.4, '#555555'); }
      if (lit) for (const [x, c] of [[-50, '#f28bb5'], [-16, '#7fd0f0'], [16, '#f2c230'], [50, '#9fe0a0']]) {
        ell(g, x, -114, 4, 3, c); g.globalAlpha = 0.18; poly(g, [[x - 3, -112], [x + 3, -112], [x + 18, -28], [x - 18, -28]], c); g.globalAlpha = 1; }
    }
  }, 4.8, 0.6);
}
function boat(pos, flip) {
  return spr(pos, 60, (g) => {
    if (flip) g.scale(-1, 1);
    poly(g, [[-70, -24], [74, -26], [62, 0], [-62, 0]], '#ffffff'); P(g, -66, -14, 132, 4, '#1f5ab0'); P(g, -64, -4, 126, 4, '#c0392b');
    rrect(g, -34, -50, 34, 26, 2, '#f4f1e8'); P(g, -30, -46, 10, 8, '#7fa0c0'); P(g, -16, -46, 10, 8, '#7fa0c0'); P(g, -22, -60, 2, 10, '#5a5f66');
    P(g, 28, -60, 2, 34, '#8a5a32'); poly(g, [[30, -60], [44, -56], [30, -52]], '#1f3a6e');
    ell(g, 54, -30, 9, 4, '#3f8f3a'); for (let k = 0; k < 8; k++) ell(g, 46 + k * 2.2, -31 + (k % 2) * 2, 1.6, 1.6, PETALS[k % 6]); // couronne de fleurs
  }, 2.4, 0.4);
}
function flowersSea(pos, m, spread) {
  const k = Math.min(1, Math.max(0, (m - spread[0]) / (spread[1] - spread[0])));
  return spr(pos, 10, (g) => {
    const R = 10 + 70 * k;
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = R * (0.35 + ((i * 37) % 10) / 15); ell(g, Math.cos(a) * r * 1.6, -3 + Math.sin(a) * r * 0.12, 2.6, 1.4, PETALS[i % 6]); }
  }, 0.4, -0.5);
}
const petal = (pos, c) => spr(pos, 4, (g) => { ell(g, 0, -2, 1.6, 1.2, PETALS[c % 6]); ell(g, 0, -2, 0.5, 0.5, '#f6d04d'); }, 0.16, 0.6);
const trashBag = (pos) => spr(pos, 16, (g) => { ell(g, 0, -6, 6, 6.5, '#2a3a5a'); poly(g, [[-2, -12], [2, -12], [3, -15], [-3, -15]], '#2a3a5a'); ell(g, -2, -8, 1.5, 2, '#3e5278'); }, 0.64, 0.3);
const jar = (pos) => spr(pos, 7, (g) => { P(g, -3, -7, 6, 7, '#dff1fb'); P(g, -3, -7, 6, 1, '#a8cfe6'); ell(g, -1.2, -2, 1, 1, '#d4af37'); ell(g, 1.2, -2.6, 1, 1, '#d4af37'); ell(g, 0, -4, 1, 1, '#d4af37'); }, 0.22, 0.4);
const coin = (pos) => spr(pos, 3, (g) => ell(g, 0, -1.5, 1.5, 1.5, '#d4af37'), 0.12, 0.6);
const autograph = (pos) => spr(pos, 6, (g) => {
  P(g, -4, -5, 8, 5, '#ffffff'); g.strokeStyle = '#1f3a6e'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(-3, -2); g.bezierCurveTo(-2, -4.5, -1, 0, 0.5, -3); g.bezierCurveTo(1.5, -4.5, 2, -1, 3.2, -2.4); g.stroke();
}, 0.24, 0.5);

/** Sprite d'un objet de townPose (p = {kind, pos, k, m, …}), ou null. */
export function prop(p) {
  switch (p.kind) {
    case 'iceCart': return iceCart(p.pos);
    case 'boombox': return boombox(p.pos);
    case 'note': return note(p.pos, ['#1a1a1a', '#d8312f', '#1f5ab0'][Math.abs(Math.round(p.pos[0] * 7)) % 3]);
    case 'car': return oldCar(p.pos, p.style, p.color, p.m * 6, p.flip);
    case 'circusVan': return circusVan(p.pos, p.m * 6, p.flip);
    case 'trampoline': return trampoline(p.pos);
    case 'clubFlag': return clubFlag(p.pos);
    case 'barrier': return barrier(p.pos);
    case 'filmCamera': return filmCamera(p.pos);
    case 'chair': return chair(p.pos);
    case 'spot': return spotLight(p.pos);
    case 'clap': return clap(p.pos);
    case 'stall': return stall(p.pos, p.cloth);
    case 'stage': { const [b0, b1] = p.build; return stage(p.pos, Math.min(1, Math.max(0, (p.m - b0) / (b1 - b0))), p.m >= p.show); }
    case 'boat': return boat(p.pos, p.flip);
    case 'flowersSea': return flowersSea(p.pos, p.m, p.spread);
    case 'petal': return petal(p.pos, p.c);
    case 'trashBag': return trashBag(p.pos);
    case 'jar': return jar(p.pos);
    case 'coin': return coin(p.pos);
    case 'autograph': return autograph(p.pos);
    default: return null;
  }
}

/** Flash d'appareil photo au point écran q (k de 0 à 1 : éclat qui s'éteint). */
export function flash(g, q, k) {
  if (!q) return;
  const r = 6 + 22 * (1 - k), grd = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
  grd.addColorStop(0, `rgba(255,255,255,${0.95 * (1 - k)})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.fillStyle = grd; g.beginPath(); g.arc(q[0], q[1], r, 0, Math.PI * 2); g.fill(); g.restore();
}

// ---------- bruitages (audio.custom : {ctx, out, noise, tone}) ----------
function puff(a, t0, dur, type, freq, vol) {
  const s = a.ctx.createBufferSource(), gn = a.ctx.createGain(), f = a.ctx.createBiquadFilter();
  s.buffer = a.noise; f.type = type; f.frequency.value = freq;
  gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.01, dur / 3)); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(gn).connect(a.out); s.start(t0); s.stop(t0 + dur + 0.05);
}
export const SOUNDS = {
  // n° 210 : une mesure de rap qui cogne (grosse caisse, caisse claire, charleston), 1,3 s
  'town-beat'(a) {
    const t = a.ctx.currentTime + 0.02, b = 0.16;
    for (let i = 0; i < 8; i++) {
      if (i % 4 === 0 || i === 5) a.tone(110, t + i * b, 0.18, 'sine', 0.22, 45);
      if (i % 4 === 2) puff(a, t + i * b, 0.12, 'bandpass', 1800, 0.12);
      puff(a, t + i * b, 0.03, 'highpass', 7000, 0.04);
    }
    a.tone(98, t, 1.2, 'sawtooth', 0.025, 92);
  },
  // n° 246, 200 : déclencheur d'appareil photo
  'town-shutter'(a) { const t = a.ctx.currentTime + 0.01; puff(a, t, 0.025, 'highpass', 3000, 0.12); puff(a, t + 0.07, 0.03, 'bandpass', 2200, 0.09); },
  // n° 211 : orgue de foire grésillant dans le haut-parleur (1,6 s)
  'town-circus'(a) {
    const t = a.ctx.currentTime + 0.02;
    [523, 659, 784, 659, 523, 784, 1047, 784].forEach((f, i) => { a.tone(f, t + i * 0.18, 0.17, 'square', 0.04); a.tone(f / 2, t + i * 0.18, 0.17, 'triangle', 0.03); });
    puff(a, t, 1.5, 'bandpass', 2500, 0.012);
  },
  // n° 232 : accord de guitare et basse au loin
  'town-band'(a) {
    const t = a.ctx.currentTime + 0.02;
    [196, 247, 294, 392].forEach((f, i) => a.tone(f, t + i * 0.025, 1.4, 'sawtooth', 0.025));
    a.tone(98, t, 0.5, 'triangle', 0.08); a.tone(98, t + 0.6, 0.5, 'triangle', 0.07); a.tone(110, t, 0.15, 'sine', 0.12, 50);
  },
};
