// Dessins des grands événements de plage et de sport (events-beach.js) : sprites 2D placés dans la scène 3D.
// Repère d'un sprite : pieds (ou quille, ou base) en 0, y négatif vers le haut ; 1 px = 4 cm (comme anims-art.js).
// Les globaux des moteurs (P, ell, rrect, poly) ne sont lus qu'à l'appel : le module se charge sous Node.

import { paper, vgrad, label as labelText, sun, cableTie, volleyBall as volleyBallArt } from './sign-art.js';

const S = 0.04;
const spr = (pos, px, draw, bias, k = 1) => ({pos, px, h:px * S * k, draw, bias});
const SAND = '#e0b46a', SAND_D = '#b8894a', SAND_W = '#9c7442'; // sable mouillé et tassé, plus sombre que la plage

/** Drapeau des États-Unis (n° 255) en (u, v) ∈ [0, 1]² : 13 bandes, canton bleu étoilé (insigne d'État, CDC § 2). */
export function usFlag(u, v) {
  if (u < 0.4 && v < 7 / 13) {
    const i = u / 0.4 * 6, j = v / (7 / 13) * 5;
    return Math.hypot(i - Math.floor(i) - 0.5, j - Math.floor(j) - 0.5) < 0.22 ? '#ffffff' : '#3c3b6e';
  }
  return Math.floor(v * 13) % 2 ? '#ffffff' : '#b22234';
}
// petit fanion planté au sommet d'un château : us (bandes et canton) ou fr (bleu, blanc, rouge)
function pennant(g, x, y, us) {
  P(g, x - 0.3, y - 9, 0.6, 9, '#6b4423');
  if (us) { for (let k = 0; k < 5; k++) P(g, x + 0.3, y - 9 + k * 0.9, 6, 0.9, k % 2 ? '#ffffff' : '#b22234'); P(g, x + 0.3, y - 9, 2.6, 2.7, '#3c3b6e'); }
  else { P(g, x + 0.3, y - 9, 2, 4.5, '#0055a4'); P(g, x + 2.3, y - 9, 2, 4.5, '#ffffff'); P(g, x + 4.3, y - 9, 2, 4.5, '#ef4135'); }
}
function tower(g, x, w, h, y0 = 0) {
  P(g, x, y0 - h, w, h, SAND); P(g, x + w * 0.7, y0 - h, w * 0.3, h, SAND_D);
  for (let k = 0; k < 3; k++) P(g, x + k * w / 2.5, y0 - h - 2, w / 5, 2, SAND);
  P(g, x + w * 0.4, y0 - h * 0.6, w * 0.2, h * 0.18, SAND_W);
}

/**
 * Château de sable (n° 255), stage de 0 (tas de sable) à 4 (fini, fanions plantés) ; style : 'chateau' | 'cathedrale' | 'tortue'.
 * bucket : couleur du seau posé à côté (la pelle est plantée dans le sable).
 */
export function sandCastle(pos, stage, style, bucket) {
  return spr(pos, 34, (g) => {
    ell(g, 0, -1, 22, 4, 'rgba(110,80,40,0.45)'); // ombre et sable mouillé autour
    if (stage <= 0) { ell(g, 0, -3, 12, 6, SAND); ell(g, 3, -3, 6, 4, SAND_D); }
    else if (style === 'tortue') { // sculpture : tortue géante, écailles et tête
      ell(g, 0, -5, 16, 7 + stage, SAND); ell(g, 5, -5, 8, 5 + stage, SAND_D);
      if (stage >= 2) { ell(g, 17, -4, 4.5, 3.5, SAND); P(g, 18, -5.5, 1, 1, '#3a2a1a'); for (const dx of [-11, 9]) ell(g, dx, -1.5, 3.5, 2, SAND); }
      if (stage >= 3) for (const [dx, dy] of [[-6, -9], [0, -11], [6, -9], [-3, -5], [3, -5]]) ell(g, dx, dy, 2.4, 1.6, SAND_W);
      if (stage >= 4) { pennant(g, -2, -12 - stage, true); pennant(g, 4, -11 - stage, false); for (let k = 0; k < 5; k++) ell(g, -9 + k * 4.5, -2, 0.8, 0.6, '#f2e6f0'); }
    } else if (style === 'cathedrale') { // flèches pointues en sable dégoulinant
      P(g, -10, -8 - 2 * stage, 20, 8 + 2 * stage, SAND); P(g, 4, -8 - 2 * stage, 6, 8 + 2 * stage, SAND_D);
      if (stage >= 2) for (const [dx, h] of [[-12, 14], [10, 14]]) poly(g, [[dx - 3, -6], [dx + 3, -6], [dx, -6 - h]], SAND);
      if (stage >= 3) { poly(g, [[-4, -8 - 2 * stage], [4, -8 - 2 * stage], [0, -30]], SAND); P(g, -1.5, -6, 3, 6, SAND_W); }
      if (stage >= 4) { pennant(g, 0, -30, true); for (let k = 0; k < 4; k++) ell(g, -8 + k * 5, -12, 0.9, 1.4, SAND_W); }
    } else { // château fort : donjon, tours, remparts, douves
      P(g, -16, -4, 32, 4, SAND_D);
      tower(g, -7, 14, 6 + 3 * stage);
      if (stage >= 2) { tower(g, -18, 7, 9 + stage); tower(g, 11, 7, 9 + stage); }
      if (stage >= 3) { P(g, -11, -8, 22, 4, SAND); for (let k = 0; k < 6; k++) P(g, -11 + k * 4, -10, 2, 2, SAND); P(g, -2, -6, 4, 6, SAND_W); ell(g, 0, -0.6, 21, 1.6, '#7fa9c9'); }
      if (stage >= 4) { pennant(g, 0, -8 - 3 * stage - 2, true); pennant(g, -15, -10 - stage - 2, false); pennant(g, 14, -10 - stage - 2, true); }
    }
    if (bucket) { // seau et pelle
      poly(g, [[-25, -6], [-19, -6], [-20, 0], [-24, 0]], bucket); P(g, -25, -6.6, 6, 1, '#ffffff');
      P(g, 22, -11, 0.8, 9, '#6b4423'); poly(g, [[20.6, -2.6], [24.2, -2.6], [23.6, 1], [21.2, 1]], bucket);
    }
  }, 0.4, 1.5); // châteaux de concours : 1,5 fois la taille réelle d'un dessin à 4 cm le pixel
}

/** Véhicule vu de côté, vers la droite (dir 1) ou la gauche : 'auto' (vélos sur le toit si bikes), 'campingcar', 'car' (autocar), 'suiveuse'. */
export function vehicle(pos, kind, color, dir, bikes, roll = 0) {
  const big = kind === 'car' ? 2 : kind === 'campingcar' ? 1 : 0, L = [52, 80, 140][big], H = [34, 70, 82][big];
  return spr(pos, H + (bikes ? 18 : 0), (g) => {
    if (dir < 0) g.scale(-1, 1);
    const wheel = (x) => { ell(g, x, -6, 6, 6, '#1d1d1d'); ell(g, x, -6, 3.4, 3.4, '#aab0b6'); P(g, x + Math.cos(roll) * 2 - 0.5, -6 + Math.sin(roll) * 2 - 0.5, 1, 1, '#3a3d42'); };
    if (kind === 'campingcar') {
      rrect(g, -L, -H, 2 * L, H - 6, 6, '#f4f2ec'); P(g, -L, -H * 0.42, 2 * L, 5, color); // cellule, bande de couleur
      rrect(g, -L + 6, -H + 4, 2 * L - 30, 6, 3, '#e8e4da'); // capucine
      for (const x of [-L + 14, -L + 44]) rrect(g, x, -H + 20, 18, 12, 2, '#5d7487');
      rrect(g, L - 26, -H + 22, 20, 16, 3, '#9fc0d8'); P(g, L - 50, -H + 24, 14, 32, '#e2ded4'); // pare-brise, porte
      if (bikes) for (const bx of [-L - 6, -L - 2]) { ell(g, bx, -28, 5, 5, 'rgba(30,30,30,0.85)'); ell(g, bx, -12, 5, 5, 'rgba(30,30,30,0.85)'); P(g, bx - 0.5, -28, 1, 16, '#c0392b'); }
      wheel(-L + 22); wheel(L - 22);
    } else if (kind === 'car') { // autocar de la colonie, sans marque
      rrect(g, -L, -H, 2 * L, H - 6, 8, color); P(g, -L, -H + 30, 2 * L, 4, '#ffffff');
      for (let k = 0; k < 8; k++) rrect(g, -L + 10 + k * 30, -H + 8, 24, 20, 3, '#5d7487');
      rrect(g, L - 18, -H + 6, 14, 40, 3, '#9fc0d8');
      g.save(); if (dir < 0) g.scale(-1, 1); // texte à l'endroit
      g.fillStyle = '#ffffff'; g.font = '800 11px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('COLONIE DE VACANCES', 0, -H + 50); g.restore();
      wheel(-L + 26); wheel(L - 34);
    } else { // automobile ; la voiture suiveuse porte des vélos de rechange et un gyrophare
      poly(g, [[-L, -8], [-L, -20], [-L + 10, -22], [-L + 22, -H], [L - 22, -H], [L - 10, -22], [L, -18], [L, -8]], color);
      rrect(g, -L + 24, -H + 3, 20, 10, 2, '#9fc0d8'); rrect(g, -L + 48, -H + 3, 20, 10, 2, '#9fc0d8');
      P(g, -L, -12, 2 * L, 2, 'rgba(0,0,0,0.18)');
      if (bikes) for (const bx of [-10, 6]) { ell(g, bx - 7, -H - 7, 5, 5, 'rgba(30,30,30,0.85)'); ell(g, bx + 7, -H - 7, 5, 5, 'rgba(30,30,30,0.85)');
        poly(g, [[bx - 7, -H - 7], [bx, -H - 14], [bx + 7, -H - 7]], kind === 'suiveuse' ? '#f2c230' : '#2a6fb5'); P(g, bx - 9, -H - 2, 18, 2, '#3a3d42'); }
      if (kind === 'suiveuse') { P(g, -4, -H - (bikes ? 20 : 4), 8, 4, '#f29a30'); }
      wheel(-L + 12); wheel(L - 12);
    }
  }, 0.3);
}

/** Coureur cycliste vu de côté (dir 1 : vers la droite) ; ph : phase de pédalage (radians). */
export function cyclist(pos, jersey, helmet, dir, ph) {
  return spr(pos, 44, (g) => {
    if (dir < 0) g.scale(-1, 1);
    for (const wx of [-10, 10]) { g.strokeStyle = '#1d1d1d'; g.lineWidth = 1.2; g.beginPath(); g.arc(wx, -7, 6.5, 0, 7); g.stroke(); }
    g.strokeStyle = '#c8ccd0'; g.lineWidth = 1; g.beginPath(); g.moveTo(-10, -7); g.lineTo(-2, -7); g.lineTo(7, -16); g.lineTo(-4, -17); g.lineTo(-2, -7); g.moveTo(10, -7); g.lineTo(7, -18); g.stroke();
    const px = Math.cos(ph) * 3.5, py = Math.sin(ph) * 3.5;
    P(g, -6, -19, 5, 1.4, '#1a1a1a'); // selle
    poly(g, [[-4, -19], [-1, -19], [-2 + px, -7 + py], [-4 + px, -7 + py]], '#1a1a1a'); // jambe (cuissard)
    poly(g, [[-5, -19], [-1, -20], [9, -28], [5, -31]], jersey); // buste couché sur le vélo
    poly(g, [[5, -29], [7, -30], [9, -18], [7.5, -18]], jersey);
    ell(g, 8, -33, 3.2, 2.8, '#e0ac85'); ell(g, 7.5, -35, 4, 2.6, helmet); P(g, 9, -33.5, 2.6, 1, '#1a1a1a');
  }, 0.2);
}

/** Drapeaux du 4 juillet (n° 289) sur un réverbère : drapeau français et drapeau américain sur deux hampes inclinées, à 3,4 m. */
export function lampFlags(pos, ph) {
  return spr(pos, 120, (g) => {
    const flagAt = (dir, draw) => { g.save(); g.translate(0, -86); g.rotate(dir * 0.55); P(g, -0.5, -26, 1, 26, '#8a8f96');
      const w = Math.sin(ph) * 1.2; g.translate(dir > 0 ? 0.5 : -0.5, -26); g.scale(dir, 1); draw(w); g.restore(); };
    flagAt(-1, (w) => { const c = ['#1f4fb0', '#ffffff', '#d8312f']; c.forEach((col, i) => poly(g, [[i * 5, 0 + w * i * 0.3], [(i + 1) * 5, w * (i + 1) * 0.3], [(i + 1) * 5, 10 + w * (i + 1) * 0.3], [i * 5, 10 + w * i * 0.3]], col)); });
    flagAt(1, (w) => { for (let i = 0; i < 7; i++) poly(g, [[0, i * 10 / 7], [15, i * 10 / 7 + w], [15, (i + 1) * 10 / 7 + w], [0, (i + 1) * 10 / 7]], i % 2 ? '#ffffff' : '#c8202f');
      poly(g, [[0, 0], [6.5, w * 0.43], [6.5, 5.7 + w * 0.43], [0, 5.7]], '#1f3a8a');
      g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.fillRect(0.9 + i * 2, 0.9 + j * 1.6 + w * 0.15, 0.6, 0.6); });
  }, 0.4);
}

/** Voilier de régate (n° 236) : coque, grand-voile et foc colorés, gîte selon le vent ; dir 1 : cap vers la droite. */
export function sailboat(pos, sail, dir, heel) {
  return spr(pos, 190, (g) => {
    if (dir < 0) g.scale(-1, 1);
    g.save(); g.rotate(heel * 0.18);
    poly(g, [[-40, -14], [44, -14], [34, 0], [-34, 0]], '#f4f2ec'); P(g, -38, -5, 76, 2, '#2a6fb5');
    P(g, -1.5, -190, 3, 176, '#d8d8d8');
    poly(g, [[-3, -186], [-3, -18], [-46, -20]], sail); poly(g, [[-3, -186], [-30, -60], [-3, -60]], 'rgba(255,255,255,0.18)');
    poly(g, [[2, -170], [2, -20], [40, -18]], '#f6f3e6');
    g.restore();
    g.globalAlpha = 0.5; ell(g, 0, 0, 52, 4, '#ffffff'); g.globalAlpha = 1;
  }, 0.5);
}
/** Bouée de parcours, orange et conique. */
export function buoy(pos) { return spr(pos, 34, (g) => { poly(g, [[-12, 0], [12, 0], [3, -32], [-3, -32]], '#f29a30'); P(g, -9, -14, 18, 4, '#ffffff'); }, 0.5); }
/** Bateau du comité de course : vedette blanche, cabine, pavillons de course. */
export function committeeBoat(pos, flagUp) {
  return spr(pos, 120, (g) => {
    poly(g, [[-80, -22], [80, -22], [66, 0], [-70, 0]], '#f4f2ec'); P(g, -76, -10, 150, 4, '#1f3a6e');
    rrect(g, -30, -50, 54, 28, 4, '#e8e4da'); for (let k = 0; k < 3; k++) rrect(g, -24 + k * 16, -44, 12, 10, 2, '#5d7487');
    P(g, 30, -120, 2, 98, '#cfcfcf');
    if (flagUp) { P(g, 32, -118, 22, 14, '#2a6fb5'); P(g, 38, -114, 10, 6, '#ffffff'); }
    P(g, 32, -100, 22, 14, '#f2c230'); P(g, 32, -100, 22, 7, '#d8312f');
  }, 0.5);
}

const KITE_C = {poisson:['#f29a30', '#d8312f'], dragon:['#2e9d5a', '#f2c230'], pieuvre:['#b98be0', '#e87ab0'], losange:['#2a6fb5', '#ffffff'], delta:['#d8312f', '#f2c230']};
/** Cerf-volant géant (n° 237) : 'poisson' | 'dragon' | 'pieuvre' | 'losange' | 'delta' ; ph : ondulation (radians). */
export function kite(pos, kind, ph) {
  const [a, b] = KITE_C[kind] || KITE_C.losange;
  return spr(pos, 120, (g) => {
    const w = Math.sin(ph) * 4;
    if (kind === 'poisson') {
      ell(g, 0, -60, 34, 20, a); poly(g, [[28, -60], [52, -78 + w], [52, -42 + w]], b);
      for (let k = 0; k < 4; k++) ell(g, -10 + k * 12, -60, 4, 12, b);
      ell(g, -22, -64, 5, 5, '#ffffff'); ell(g, -23, -64, 2.4, 2.4, '#1a1a1a');
    } else if (kind === 'dragon') {
      for (let k = 7; k >= 0; k--) ell(g, 10 + k * 12, -60 + Math.sin(ph + k * 0.8) * 7, 9 - k * 0.6, 9 - k * 0.6, k % 2 ? a : b);
      ell(g, -6, -62, 15, 13, a); poly(g, [[-18, -72], [-12, -86], [-6, -72]], b); poly(g, [[0, -72], [6, -86], [10, -72]], b);
      ell(g, -12, -64, 3, 3, '#ffffff'); P(g, -22, -56, 14, 3, '#d8312f');
    } else if (kind === 'pieuvre') {
      ell(g, 0, -80, 28, 24, a);
      for (let k = 0; k < 6; k++) { g.strokeStyle = b; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); const x = -20 + k * 8;
        g.moveTo(x, -62); g.quadraticCurveTo(x + Math.sin(ph + k) * 10, -30, x + Math.sin(ph * 1.3 + k) * 14, -4); g.stroke(); }
      ell(g, -9, -84, 5, 6, '#ffffff'); ell(g, 9, -84, 5, 6, '#ffffff'); ell(g, -9, -83, 2.4, 3, '#1a1a1a'); ell(g, 9, -83, 2.4, 3, '#1a1a1a');
    } else if (kind === 'delta') {
      poly(g, [[0, -110], [44, -50], [-44, -50]], a); poly(g, [[0, -110], [14, -50], [-14, -50]], b);
      g.strokeStyle = b; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -50); g.quadraticCurveTo(w * 3, -25, -w * 2, 0); g.stroke();
    } else {
      poly(g, [[0, -112], [30, -78], [0, -40], [-30, -78]], a); poly(g, [[0, -112], [30, -78], [0, -78]], b); poly(g, [[0, -78], [-30, -78], [0, -40]], b);
      for (let k = 0; k < 5; k++) P(g, -3 + Math.sin(ph + k) * 4, -38 + k * 8, 6, 3, k % 2 ? a : b);
    }
  }, 0, 0.6); // cerf-volant géant : environ 3 m
}

/** Canne de surfcasting plantée dans son pique (n° 238) ; bend de 0 à 1 : le scion plie quand ça mord. */
export function rod(pos, bend) {
  return spr(pos, 100, (g) => {
    P(g, -0.8, -26, 1.6, 26, '#9aa0a6'); // pique
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -10);
    g.quadraticCurveTo(14, -60, 24 + bend * 10, -98 + bend * 18); g.stroke();
    ell(g, 3, -16, 3, 3, '#3a3d42');
    g.strokeStyle = 'rgba(240,240,240,0.7)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(24 + bend * 10, -98 + bend * 18); g.lineTo(80, 0); g.stroke();
    if (bend > 0.3) { ell(g, 24 + bend * 10, -100 + bend * 18, 1.6, 1.6, '#f2c230'); }
  }, 0.2);
}
/** Table de la pesée (n° 238) : balance, poisson, glacière. */
export function weighTable(pos, fish) {
  return spr(pos, 34, (g) => {
    P(g, -24, -20, 48, 3, '#e8e4da'); P(g, -22, -17, 2, 17, '#9a978f'); P(g, 20, -17, 2, 17, '#9a978f');
    P(g, -4, -32, 8, 12, '#c8ccd0'); P(g, -12, -34, 24, 2, '#9aa0a6'); ell(g, 0, -28, 2.6, 2.6, '#ffffff');
    if (fish) { ell(g, 0, -36, 9, 3, '#9fb3c2'); poly(g, [[8, -36], [13, -39], [13, -33]], '#9fb3c2'); P(g, -6, -37, 1, 1, '#1a1a1a'); }
    P(g, 10, -28, 12, 8, '#3a7bd5'); P(g, 10, -29.5, 12, 1.8, '#ffffff');
  }, 0.3);
}

/** Filet de beach-volley (n° 224) tendu face à la caméra, poteaux de 2,4 m. */
export function volleyNet(pos) {
  return spr(pos, 62, (g) => {
    for (const x of [-112, 110]) P(g, x, -62, 2.4, 62, '#e8e4da');
    P(g, -110, -62, 220, 2, '#ffffff'); P(g, -110, -40, 220, 1.2, '#ffffff');
    g.strokeStyle = 'rgba(30,30,30,0.55)'; g.lineWidth = 0.5; g.beginPath();
    for (let x = -110; x <= 110; x += 5) { g.moveTo(x, -60); g.lineTo(x, -40); }
    for (let y = -60; y <= -40; y += 5) { g.moveTo(-110, y); g.lineTo(110, y); }
    g.stroke();
    for (const x of [-112, 110]) { g.strokeStyle = 'rgba(240,240,240,0.7)'; g.beginPath(); g.moveTo(x + 1, -62); g.lineTo(x + (x < 0 ? -24 : 24), 0); g.stroke(); }
  }, 0);
}
/** Ballon de volley, jaune et bleu. */
export function volleyBall(pos) { return spr(pos, 6, (g) => { ell(g, 0, -3, 3, 3, '#f2c230'); P(g, -3, -3.5, 6, 1, '#2a6fb5'); P(g, -0.5, -6, 1, 6, '#2a6fb5'); }, 0); }

/** Affiche du tournoi de beach-volley (n° 224), tenue par deux colliers sur un réverbère (1,04 × 1,5 m) : ciel et soleil,
 *  « BEACH-VOLLEY » en grand, ballon au-dessus du filet et du sable, date, « sur la plage ». 1 unité = 1 cm. */
export function volleyPoster(pos, date) {
  const W = 104, H = 150, x0 = -W / 2, y0 = -H;
  return {pos, px:H, h:H / 100, bias:0.3, draw:(g) => {
    g.save();
    paper(g, x0, y0, W, H, {curl:9, top:'#ffffff', bottom:'#f2efe6'});
    const ix = x0 + 5, iw = W - 10;
    // ciel, soleil, titre
    g.fillStyle = vgrad(g, y0 + 5, y0 + 92, '#2f7fd0', '#8fd0f2'); g.fillRect(ix, y0 + 5, iw, 87);
    sun(g, x0 + W - 22, y0 + 60, 7);
    labelText(g, 'TOURNOI', 0, y0 + 21, {size:12, weight:700, color:'#ffffff', maxW:iw - 10});
    labelText(g, 'BEACH-VOLLEY', 0, y0 + 38, {size:19, weight:900, color:'#ffffff', maxW:iw - 8});
    // filet, sable, ballon
    g.fillStyle = vgrad(g, y0 + 80, y0 + 92, '#f0cf8a', '#ddb267'); g.fillRect(ix, y0 + 80, iw, 12);
    g.fillStyle = '#ffffff'; g.fillRect(x0 + 18, y0 + 66, 1.4, 20); g.fillRect(x0 + W - 19.4, y0 + 66, 1.4, 20);
    g.fillStyle = '#ffffff'; g.fillRect(x0 + 18, y0 + 66, W - 36, 1.6);
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.5; g.beginPath();
    for (let x = x0 + 22; x < x0 + W - 18; x += 4) { g.moveTo(x, y0 + 67.6); g.lineTo(x, y0 + 74); }
    g.moveTo(x0 + 18, y0 + 71); g.lineTo(x0 + W - 18, y0 + 71); g.moveTo(x0 + 18, y0 + 74); g.lineTo(x0 + W - 18, y0 + 74); g.stroke();
    volleyBallArt(g, -8, y0 + 56, 8.5);
    // date et lieu
    labelText(g, date, 0, y0 + 108, {size:12, weight:800, color:'#1f2a44', maxW:iw - 6});
    g.fillStyle = vgrad(g, y0 + 118, y0 + 138, '#f5a03a', '#e5821f'); g.fillRect(ix, y0 + 118, iw, 20);
    labelText(g, 'SUR LA PLAGE', 0, y0 + 132.5, {size:12, weight:800, color:'#ffffff', maxW:iw - 10});
    cableTie(g, 0, y0 + 2.6, 26, 2); cableTie(g, 0, -4.5, 26, 2);
    g.restore();
  }};
}
/** Sac à dos (enfants de la colonie) porté dans le dos : dessiné par-dessus la personne. */
export function backpack(pos, color, h) {
  return spr(pos, h, (g) => { rrect(g, -6.5, -h * 0.68, 4, h * 0.26, 1.2, color); }, -0.01);
}
/** Dossard d'un coureur (n° 170) : carré blanc et numéro, dessiné sur le ventre ; numéro écrit seulement de près (text). */
export function bib(pos, h, num, text = true) {
  return spr(pos, h, (g) => {
    P(g, -2.4, -h * 0.58, 4.8, 3.4, '#ffffff');
    if (!text) { P(g, -1.6, -h * 0.58 + 1.2, 3.2, 1, '#d8312f'); return; }
    g.fillStyle = '#d8312f'; g.font = '700 2.6px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(String(num), 0, -h * 0.58 + 2.7);
  }, 0.01);
}
/** Serviette et parasol posés sur le sable (plage pleine, n° 223). */
export function towel(pos, color, parasol) {
  return spr(pos, parasol ? 52 : 4, (g) => {
    P(g, -12, -2, 24, 3, color); P(g, -12, -1, 24, 0.8, '#ffffff');
    if (parasol) { P(g, -0.6, -48, 1.2, 48, '#e8e4da'); g.fillStyle = parasol; g.beginPath(); g.moveTo(-26, -40); g.quadraticCurveTo(0, -58, 26, -40); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.moveTo(-8, -43); g.quadraticCurveTo(0, -56, 8, -43); g.closePath(); g.fill(); }
  }, 0.2);
}

/** Silhouette simplifiée d'une personne vue de loin (quelques aplats) : mêmes couleurs et même taille que full (personSprite). */
export function farPerson(full) {
  const o = full.o, h = o.h, wet = o.gear?.coat;
  const far = {pos:full.pos, h:full.h, px:full.px, walk:false, draw:(g) => {
    const st = far.walk ? 0.8 : 0, top = wet || o.shirt, low = wet || (o.dress ? o.shirt : o.pants), leg = o.gear?.boots ? o.gear.bootColor : o.skin;
    P(g, -2.6 - st, -h * 0.36, 2, h * 0.36, leg); P(g, 0.6 + st, -h * 0.36, 2, h * 0.36, leg);
    P(g, -3, -h * 0.5, 6, h * 0.16, low); P(g, -3.6, -h * 0.79, 7.2, h * 0.31, top);
    P(g, -1.4, -h * 0.84, 2.8, 1.4, o.skin); P(g, -2.6, -h + 0.6, 5.2, 4.6, o.skin);
    P(g, -2.8, -h, 5.6, o.back ? 4.6 : 2, o.hat ? '#e8d3a0' : o.hair);
  }};
  return far;
}
