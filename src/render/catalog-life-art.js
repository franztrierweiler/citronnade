// Dessins des animations du catalogue de la V3 (A8 : familles, animaux, sport et loisirs, n° 22 à 60).
// Sprites 2D placés dans la scène 3D, comme anims-art.js : un sprite = {pos, px, h, draw(g), bias} ; le dessin a les pieds en (0, 0),
// la tête vers y négatif, px unités de haut pour h mètres. Les globaux des moteurs (P, ell, poly, rrect) ne sont lus qu'au dessin.

const spr = (pos, px, draw, h, bias) => ({pos, px, h, draw, bias});

/** Couchage d'un sprite de personnage : tombé sur le côté (n° 26). */
export function lying(s) {
  return {pos:s.pos, px:s.px, h:s.h * 0.45, bias:s.bias, o:s.o, draw:(g) => { g.rotate(-Math.PI * 0.46); s.draw(g); }};
}
export const BALLOON_COLORS = ['#e23b2e', '#3a7bd5', '#f2b21a', '#2e9d5a', '#d46ab0'];
export function balloon(pos, color) {
  return spr(pos, 16, (g) => { g.strokeStyle = '#555555'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0.5, 7); g.stroke();
    ell(g, 0, -4, 3.4, 4.4, color); ell(g, -1.1, -5.4, 0.9, 1.3, '#ffffff88'); poly(g, [[-0.6, 0.2], [0.6, 0.2], [0, -0.8]], color); }, 0.7, 0.3);
}
export function scooter(pos, dir = 1) {
  return spr(pos, 12, (g) => { g.scale(dir, 1); P(g, -4, -1.6, 8, 0.9, '#3a3d42'); ell(g, -4, -0.8, 1, 1, '#1a1a1a'); ell(g, 4, -0.8, 1, 1, '#1a1a1a');
    P(g, 4, -9, 0.7, 7.5, '#aab0b6'); P(g, 3, -9.4, 2.6, 0.7, '#e23b2e'); }, 0.45, 0.2);
}
export function skateBoard(pos, tilt = 0) {
  return spr(pos, 10, (g) => { g.rotate(tilt); rrect(g, -4.5, -2, 9, 1.1, 0.5, '#c0392b'); ell(g, -3, -0.7, 0.8, 0.8, '#f2f2f2'); ell(g, 3, -0.7, 0.8, 0.8, '#f2f2f2'); }, 0.3, 0.2);
}
export function pram(pos, arms = false) {
  return spr(pos, 18, (g) => { ell(g, -5, -2, 2, 2, '#222222'); ell(g, 5, -2, 2, 2, '#222222'); P(g, -6, -5, 12, 1, '#555a62');
    rrect(g, -6.5, -10, 13, 5, 2, '#d46ab0'); poly(g, [[-6, -10], [-1, -10], [-1, -15], [-4, -14.5]], '#b4558f'); P(g, 5.8, -14, 0.8, 8, '#555a62'); P(g, 4, -14.3, 3, 0.8, '#555a62');
    ell(g, 1.5, -11, 2.2, 2.2, '#f2c7a5'); if (arms) { P(g, 3.4, -15, 0.9, 3.6, '#f2c7a5'); P(g, 4.6, -15.6, 0.9, 4, '#f2c7a5'); } }, 0.7, 0.2);
}
export function soap(pos, k) { // bulle de savon qui s'éteint (k de 0 à 1)
  return spr(pos, 8, (g) => { g.strokeStyle = `rgba(200,225,255,${0.9 - 0.6 * k})`; g.lineWidth = 0.6; g.beginPath(); g.arc(0, -3, 2.2 + k, 0, 6.3); g.stroke();
    ell(g, -0.8, -4, 0.6, 0.4, `rgba(255,255,255,${0.8 - 0.6 * k})`); }, 0.18, 0.5);
}
export function wand(pos) { return spr(pos, 6, (g) => { P(g, -0.3, -4, 0.6, 4, '#8a6a2a'); g.strokeStyle = '#8a6a2a'; g.lineWidth = 0.4; g.beginPath(); g.arc(0, -5.2, 1.3, 0, 6.3); g.stroke(); }, 0.2, 0.3); }
export function cat(pos, ph) {
  return spr(pos, 10, (g) => { ell(g, 0, -2.4, 4, 2.4, '#3a3a3a'); ell(g, 3.2, -2.8, 1.8, 1.6, '#3a3a3a'); poly(g, [[2.3, -4.1], [2.9, -5.6], [3.6, -4.1]], '#3a3a3a'); poly(g, [[3.4, -4.1], [4.1, -5.4], [4.5, -3.9]], '#3a3a3a');
    P(g, -4.8, -1.2 + Math.sin(ph) * 0.2, 2, 0.9, '#3a3a3a'); P(g, 3.4, -3, 0.9, 0.3, '#cfd8c0'); }, 0.32, 0.3);
}
export function zzz(pos, k) { return spr(pos, 8, (g) => { g.fillStyle = `rgba(60,60,60,${1 - k})`; g.font = `${3 + k * 2}px sans-serif`; g.fillText('z', 0, -k * 4); g.fillText('Z', 2.2, -3 - k * 4); }, 0.3, 0.6); }
export function horse(pos, ph) { // cheval monté, vu de profil, qui avance vers la droite
  const st = Math.sin(ph * 4);
  return spr(pos, 30, (g) => { const c = '#7a4a26', d = '#4a2a14';
    P(g, -9, -17, 18, 6, c); ell(g, 9, -19, 3.4, 3.6, c); poly(g, [[8, -26], [12.5, -19], [14, -16], [11, -16], [7, -22]], c); P(g, 13, -19, 2.6, 2, c); P(g, 7, -26, 1, 3, d);
    poly(g, [[-9, -17], [-13, -14.5], [-12.5, -13], [-9, -15]], d);
    [[-8, st], [-5, -st], [5, st], [8, -st]].forEach(([x, s]) => { P(g, x + s * 1.5, -11, 1.8, 11, c); P(g, x + s * 1.5, -1.4, 1.8, 1.4, d); });
    P(g, -2, -25, 4, 8, '#2a6fb5'); ell(g, 0, -28, 2.1, 2.2, '#f2c7a5'); ell(g, 0, -29.6, 2.5, 1.6, '#222222'); }, 1.9, 0.2);
}
export function butterfly(pos, ph) {
  const w = Math.abs(Math.sin(ph * 9));
  return spr(pos, 6, (g) => { ell(g, -1.6, -3, 1.6, 0.4 + 2 * w, '#f2b21a'); ell(g, 1.6, -3, 1.6, 0.4 + 2 * w, '#f2b21a'); P(g, -0.2, -3.8, 0.4, 1.6, '#3a2a14'); }, 0.12, 0.6);
}
export function wasp(pos, ph) {
  const w = Math.abs(Math.sin(ph * 14));
  return spr(pos, 5, (g) => { ell(g, 0, -2, 1.3, 0.8, '#f2c21a'); P(g, -0.4, -2.7, 0.5, 1.4, '#222222'); P(g, 0.4, -2.7, 0.5, 1.4, '#222222'); ell(g, 0.2, -3.2, 1, 0.3 + w, '#ffffffaa'); }, 0.1, 0.6);
}
export function parrot(pos) {
  return spr(pos, 8, (g) => { ell(g, 0, -3, 1.6, 2.4, '#2e9d5a'); ell(g, 0.6, -5.4, 1.2, 1.2, '#2e9d5a'); P(g, 1.5, -5.6, 1, 0.8, '#f2b21a'); P(g, -1.4, -2, 0.8, 3.4, '#d8312f'); P(g, 0.3, -5.8, 0.4, 0.4, '#111111'); }, 0.2, 0.6);
}
export function kite(pos, color, ph) {
  return spr(pos, 24, (g) => { g.rotate(Math.sin(ph) * 0.25); poly(g, [[0, -9], [4.2, -3], [0, 3], [-4.2, -3]], color); P(g, -0.2, -9, 0.4, 12, '#ffffffaa'); P(g, -4.2, -3.2, 8.4, 0.4, '#ffffffaa');
    g.strokeStyle = '#444444'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, 3);
    for (let i = 1; i <= 5; i++) g.lineTo(Math.sin(ph * 2 + i) * 1.6, 3 + i * 2.4); g.stroke(); }, 2.2, 0.4);
}
export function windsurf(pos, color) {
  return spr(pos, 34, (g) => { rrect(g, -9, -1.5, 18, 1.8, 0.9, '#f2f2f2'); P(g, -0.4, -26, 0.8, 24, '#555a62');
    poly(g, [[0.8, -25], [0.8, -5], [-8, -6]], color); poly(g, [[0.8, -25], [0.8, -17], [-3, -17.5]], '#ffffffaa');
    ell(g, 1, -9, 1.2, 2.6, '#2a6fb5'); ell(g, 1, -12.6, 1.3, 1.3, '#f2c7a5'); }, 3.4, 0.2);
}
export function paddle(pos) {
  return spr(pos, 26, (g) => { rrect(g, -12, -1.2, 24, 1.6, 0.8, '#f2f2f2'); P(g, -12, -0.4, 24, 0.4, '#2a9d8f'); ell(g, 0, -9, 1.4, 4, '#e87a3a'); ell(g, 0, -14.2, 1.5, 1.5, '#f2c7a5');
    g.strokeStyle = '#555a62'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-5, -14); g.lineTo(3, -2); g.stroke(); poly(g, [[3, -2], [4.4, -1.2], [2.6, 0]], '#555a62'); }, 1.3, 0.2);
}
export function net(pos, width) { // filet de beach-volley, large de width mètres
  const u = width * 5;
  return spr(pos, 30, (g) => { P(g, -u / 2 - 0.5, -26, 1, 26, '#c8ccd0'); P(g, u / 2 - 0.5, -26, 1, 26, '#c8ccd0'); P(g, -u / 2, -26, u, 0.9, '#ffffff');
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.25; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-u / 2, -25 + i * 2.2); g.lineTo(u / 2, -25 + i * 2.2); g.stroke(); }
    for (let x = -u / 2; x <= u / 2; x += 2.5) { g.beginPath(); g.moveTo(x, -25); g.lineTo(x, -14); g.stroke(); } }, 2.2, 0.2);
}
export function sack(pos, color) { return spr(pos, 14, (g) => { poly(g, [[-3, -9], [3, -9], [3.4, 0], [-3.4, 0]], color); P(g, -3, -9, 6, 1, '#5a3a1e'); }, 0.45, -0.1); }
export function easel(pos) {
  return spr(pos, 26, (g) => { P(g, -7, -2, 0.8, 2, '#8a6a2a'); poly(g, [[-7, 0], [-5.5, -22], [-4.5, -22], [-5.4, 0]], '#8a6a2a'); poly(g, [[6, 0], [4.7, -22], [3.7, -22], [5.2, 0]], '#8a6a2a'); poly(g, [[0, -8], [0.8, -26], [0, -26]], '#8a6a2a');
    P(g, -6, -22, 12, 11, '#f4efe4'); P(g, -5, -21, 10, 4, '#7fb7e6'); P(g, -5, -17, 10, 4, '#2f7ac0'); P(g, -5, -14, 10, 1.6, '#d8c28a'); }, 1.5, 0.2);
}
export function tray(pos) { return spr(pos, 8, (g) => { rrect(g, -4, -3, 8, 2, 0.6, '#c79a52'); for (const x of [-2.6, -0.6, 1.4]) ell(g, x + 0.6, -4.2, 1.1, 0.9, '#e0a040'); }, 0.3, 0.3); }
export function poles(pos, ph) {
  const s = Math.sin(ph);
  return spr(pos, 14, (g) => { g.strokeStyle = '#2a2a2a'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-1 + s * 2.5, -14); g.lineTo(-3 + s * 5, 0); g.stroke(); g.beginPath(); g.moveTo(1 - s * 2.5, -14); g.lineTo(3 - s * 5, 0); g.stroke(); }, 0.6, 0.45);
}
export function rod(pos) { return spr(pos, 16, (g) => { g.strokeStyle = '#6b4a22'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -4); g.lineTo(9, -16); g.stroke(); }, 0.8, 0.45); }
export function dachshund(pos, ph) { // teckel en gilet de sauvetage orange, tourné vers la droite
  const st = Math.floor(ph * 6) % 2;
  return spr(pos, 10, (g) => { const c = '#7a4a26';
    P(g, -5.5, -4.6, 11, 2.6, c); P(g, 4.5, -6.2, 3, 2.6, c); P(g, 7.4, -5.4, 1.6, 1.1, c); P(g, 4.4, -6.6, 1.1, 2.2, '#4a2a14'); P(g, 6.2, -5.9, 0.5, 0.5, '#111111');
    [-4.5, -2.5 + st, 2.5 - st, 4.2].forEach((k) => P(g, k, -2.2, 1, 2.2, c)); P(g, -7, -5.2, 1.8, 0.7, c); P(g, -1.5, -5.2, 5, 2.3, '#f08a24'); P(g, -1.5, -4, 5, 0.5, '#ffffff'); }, 0.4, 0.3);
}
export function lemon(pos) { return spr(pos, 4, (g) => { ell(g, 0, -1.5, 1.7, 1.3, '#f2d21a'); P(g, 1.2, -1.9, 0.8, 0.5, '#f2d21a'); }, 0.1, 0.7); }
export function flash(pos, k) { // éclair d'appareil photo (k de 0 à 1)
  return spr(pos, 14, (g) => { g.globalAlpha = Math.max(0, 1 - k); ell(g, 0, -7, 5 + 5 * k, 5 + 5 * k, '#ffffff'); P(g, -0.3, -14, 0.6, 14, '#fff6c0'); P(g, -7, -7.3, 14, 0.6, '#fff6c0'); g.globalAlpha = 1; }, 0.5, 0.8);
}
export function card(pos) { return spr(pos, 5, (g) => { rrect(g, -1.6, -4.4, 3.2, 4.4, 0.4, '#f2f2f2'); P(g, -1.2, -4, 2.4, 2.4, '#e87a3a'); }, 0.2, 0.7); }
