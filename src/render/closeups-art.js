// Gros plans en 2D (n° 279) : dessins façon bande dessinée d'un geste précis, animé de k = 0 (début) à k = 1 (fin).
// Pur : n'utilise que le contexte 2D reçu (aucun global des moteurs), donc testable sous Node avec un faux contexte.
// Chaque sujet dessine dans une vignette de PW × PH ; drawCloseup place la vignette dans le repère RW × RH (entrée et sortie).
// look : {skin, hair, shirt, pants, kid, old, long, glasses, hat} (client de la scène : lookOfClient de closeups.js).
// env : {rain, eve (soir orangé), hot}.
// data.gear : matériel du stand ce jour-là ({press, caisse, tpe, phone, luxe}, voir closeups.js) : le geste prend le bon outil
// (presse achetée, caisse enregistreuse ou boîte à monnaie, terminal ou chevalet à code QR) ; verres à pied si luxe.

export const PW = 600, PH = 380;
const INK = '#1b1b1f', LW = 4;
const FONT = '"Comic Sans MS", "Segoe Print", "Trebuchet MS", cursive';
export const CAMILLE = {skin:'#f2c7a5', hair:'#8a5a32', shirt:'#f2c230', pants:'#3a7bd5', kid:true, camille:true};
const GLASS = 'rgba(225,242,250,0.55)', LEMONADE = '#f7e04a', LEMONADE_D = '#e8c22a', GOLD = '#e8b923', GOLD_D = '#b98a12';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const seg = (k, a, b) => ease((k - a) / (b - a)); // 0 avant a, 1 après b, doux entre les deux
const mix = (a, b, t) => a + (b - a) * t;
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, '0')).join('');
}

// ---------- primitives : aplat cerné de noir ----------
function ink(g, fill, path, w = LW) {
  g.beginPath(); path();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
const ell = (g, x, y, rx, ry, fill, w, rot = 0) => ink(g, fill, () => g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2), w);
const box = (g, x, y, w, h, r, fill, lw) => ink(g, fill, () => g.roundRect(x, y, w, h, r), lw);
const poly = (g, pts, fill, w) => ink(g, fill, () => { g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); }, w);
function line(g, pts, w = LW, col = INK) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
  g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
function curve(g, x0, y0, cx, cy, x1, y1, w = LW, col = INK) {
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.stroke();
}
function flat(g, fill, path) { g.beginPath(); path(); g.fillStyle = fill; g.fill(); }

// ---------- fonds : stand, digue et mer, ciel ; soir orangé, pluie ----------
function sky(g, env) {
  const gr = g.createLinearGradient(0, 0, 0, PH);
  const cols = env.eve ? ['#f08a4b', '#f6b26b', '#fbe0a6'] : env.rain ? ['#7d8a96', '#a3adb6', '#c6ccd1'] : ['#4f9ee0', '#8cc4ef', '#d8eefa'];
  cols.forEach((c, i) => gr.addColorStop(i / 2, c));
  g.fillStyle = gr; g.fillRect(0, 0, PW, PH);
}
function bgSea(g, env, horizon = 0.55) {
  sky(g, env);
  const y = PH * horizon;
  g.fillStyle = env.eve ? '#c96f4a' : env.rain ? '#5f7686' : '#2f7fb8'; g.fillRect(0, y, PW, PH * 0.14);
  g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 9; i++) g.fillRect((i * 83 + 20) % PW, y + 8 + (i % 3) * 12, 34, 3);
  g.fillStyle = env.rain ? '#8a7a6a' : '#e3cf9c'; g.fillRect(0, y + PH * 0.14, PW, PH * 0.06); // plage
  g.fillStyle = '#9c4f46'; g.fillRect(0, y + PH * 0.2, PW, PH); // promenade de briques de la digue
  g.fillStyle = '#86413a'; for (let r = 0; r < 6; r++) g.fillRect(0, y + PH * 0.2 + r * 22, PW, 2);
  if (!env.rain && !env.eve) { g.fillStyle = 'rgba(255,255,255,0.9)'; ell(g, 90, 60, 40, 14, '#ffffff', 0); ell(g, 120, 52, 30, 14, '#ffffff', 0); }
  if (env.eve) ell(g, PW * 0.78, y - 6, 34, 34, '#ffd27a', 0);
}
function bgStand(g, env) { // sous l'auvent : rayures jaunes et blanches en haut, table en bois en bas
  sky(g, env);
  g.fillStyle = env.eve ? '#c96f4a' : env.rain ? '#5f7686' : '#2f7fb8'; g.fillRect(0, PH * 0.42, PW, PH * 0.12);
  g.fillStyle = '#9c4f46'; g.fillRect(0, PH * 0.54, PW, PH);
  for (let i = 0; i < 9; i++) {
    const x = i * 72 - 8; flat(g, i % 2 ? '#ffffff' : '#f2c230', () => { g.moveTo(x, 0); g.lineTo(x + 72, 0); g.lineTo(x + 72, 34); g.arc(x + 36, 34, 36, 0, Math.PI); g.closePath(); });
  }
  line(g, [[0, 2], [PW, 2]], 3);
}
function table(g, y) { box(g, -10, y, PW + 20, PH - y + 10, 0, '#c8915a'); g.fillStyle = '#b07a46'; for (let i = 0; i < 3; i++) g.fillRect(0, y + 18 + i * 26, PW, 3); }
function speedLines(g, cx, cy, n = 22, a = 0.18) {
  g.save(); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 6;
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, r0 = 120 + (i % 3) * 30; g.beginPath(); g.moveTo(cx + Math.cos(t) * r0, cy + Math.sin(t) * r0); g.lineTo(cx + Math.cos(t) * 700, cy + Math.sin(t) * 700); g.stroke(); }
  g.restore();
}
function rain(g, k, n = 40) {
  g.save(); g.strokeStyle = 'rgba(230,240,250,0.75)'; g.lineWidth = 2.5; g.beginPath();
  for (let i = 0; i < n; i++) { const x = (i * 67 + k * 260) % (PW + 60) - 30, y = (i * 113 + k * 900) % (PH + 40) - 20; g.moveTo(x, y); g.lineTo(x - 7, y + 22); }
  g.stroke(); g.restore();
}

// ---------- éléments ----------
function sleeve(g, x0, y0, x1, y1, w, shirt, skin) { // avant-bras dans sa manche, de (x0, y0) vers la main (x1, y1)
  line(g, [[x0, y0], [x1, y1]], w + LW * 2); line(g, [[x0, y0], [x1, y1]], w, skin);
  const mx = mix(x0, x1, 0.35), my = mix(y0, y1, 0.35);
  line(g, [[x0, y0], [mx, my]], w + 14 + LW * 2); line(g, [[x0, y0], [mx, my]], w + 14, shirt);
}
// main (paume vue de profil) ; open : doigts tendus (paume ouverte), sinon poing qui tient ; s : échelle ; flip : main gauche
function hand(g, x, y, s, skin, {rot = 0, open = false, flip = 1} = {}) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s * flip, s);
  if (open) {
    for (let i = 3; i >= 0; i--) box(g, 8 + i * 2, -14 + i * 7, 40 - Math.abs(i - 1.2) * 5, 11, 5.5, skin, 3); // doigts tendus, paume vers le haut
    ink(g, skin, () => { g.moveTo(-32, -16); g.quadraticCurveTo(-4, -22, 16, -14); g.lineTo(16, 14); g.quadraticCurveTo(-8, 22, -32, 14); g.closePath(); });
    ell(g, -2, -20, 15, 7, skin, 3, -0.35); // pouce
    curve(g, -18, 0, -2, 6, 12, 0, 2.5, shade(skin, 0.7)); // pli de la paume
  } else {
    ell(g, 0, 0, 30, 24, skin);
    for (let i = 0; i < 3; i++) curve(g, 14, -14 + i * 11, 26, -9 + i * 11, 14, -3 + i * 11, 2.5);
    ell(g, -4, -20, 16, 9, skin, LW, -0.3);
  }
  g.restore();
}
function coin(g, x, y, r = 16, rot = 0) {
  g.save(); g.translate(x, y); g.scale(Math.max(0.15, Math.abs(Math.cos(rot))), 1);
  ell(g, 0, 0, r, r, GOLD); ell(g, 0, 0, r * 0.62, r * 0.62, '#f3d25a', 2);
  g.fillStyle = GOLD_D; g.font = `bold ${Math.round(r * 0.9)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', 0, 1);
  g.restore();
}
// gobelet de citronnade : fill de 0 à 1 ; lemon : rondelle sur le bord ; ice : glaçons ; straw : paille enfoncée (0 à 1) ou -1 sans
// stem : verre de luxe à pied (pied et jambe sous le verre ; par défaut, selon le matériel du gros plan en cours)
let GEAR = {};
function glass(g, x, y, s, {fill = 0.8, lemon = true, ice = 2, straw = -1, tilt = 0, bend = true, stem = !!GEAR.luxe} = {}) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
  const top = -120, w0 = 46, w1 = 36;
  if (stem) { box(g, -6, -2, 12, 34, 4, GLASS, 3); ell(g, 0, 34, 40, 8, GLASS, 3); line(g, [[-20, 32], [8, 30]], 3, 'rgba(255,255,255,0.8)'); }
  if (straw >= 0) { const sy = mix(-190, -150, straw); box(g, 6, sy, 12, 150, 3, '#ffffff', 3); for (let i = 0; i < 6; i++) flat(g, '#e23b2e', () => g.rect(7, sy + 6 + i * 22, 10, 9)); if (bend) { line(g, [[18, sy + 2], [34, sy - 16]], 12 + 6); line(g, [[18, sy + 2], [34, sy - 16]], 9, '#ffffff'); } }
  if (fill > 0) {
    const ly = mix(0, top + 10, fill), wl = mix(w1, w0, (ly - 0) / top);
    flat(g, LEMONADE, () => { g.moveTo(-w1 + 3, -3); g.lineTo(w1 - 3, -3); g.lineTo(wl - 3, ly); g.lineTo(-wl + 3, ly); g.closePath(); });
    flat(g, LEMONADE_D, () => { g.moveTo(-w1 + 3, -3); g.lineTo(-w1 + 14, -3); g.lineTo(-wl + 16, ly); g.lineTo(-wl + 3, ly); g.closePath(); });
    line(g, [[-wl + 5, ly], [wl - 5, ly]], 3, '#fff7c0');
    for (let i = 0; i < ice; i++) { const iy = Math.min(-26, ly + 22 + i * 26); box(g, -22 + i * 18, iy, 24, 22, 5, 'rgba(240,250,255,0.85)', 3); }
    for (let i = 0; i < 4; i++) ell(g, -14 + i * 10, mix(-14, ly + 16, (i * 0.37) % 1), 3, 3, 'rgba(255,255,255,0.8)', 0);
  }
  ink(g, GLASS, () => { g.moveTo(-w1, 0); g.lineTo(w1, 0); g.lineTo(w0, top); g.lineTo(-w0, top); g.closePath(); });
  line(g, [[-w0 + 10, top + 10], [-w1 + 8, -12]], 5, 'rgba(255,255,255,0.8)');
  if (lemon) { ell(g, w0 - 4, top + 4, 24, 24, '#f7e04a'); ell(g, w0 - 4, top + 4, 17, 17, '#fff4a8', 2); for (let i = 0; i < 6; i++) line(g, [[w0 - 4, top + 4], [w0 - 4 + Math.cos(i) * 16, top + 4 + Math.sin(i) * 16]], 2); }
  g.restore();
}
function pitcher(g, x, y, s, rot, level = 0.7) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  ink(g, 'rgba(225,242,250,0.6)', () => { g.moveTo(-50, 0); g.lineTo(50, 0); g.lineTo(56, -150); g.lineTo(78, -170); g.lineTo(-52, -165); g.closePath(); });
  flat(g, LEMONADE, () => { const ly = mix(-4, -150, level); g.moveTo(-46, -4); g.lineTo(46, -4); g.lineTo(52, ly); g.lineTo(-50, ly); g.closePath(); });
  for (let i = 0; i < 3; i++) ell(g, -20 + i * 22, -50 - i * 18, 13, 13, '#f7e04a', 2);
  ink(g, null, () => { g.moveTo(-50, -130); g.bezierCurveTo(-100, -130, -100, -30, -50, -30); }, 10);
  ink(g, null, () => { g.moveTo(-50, 0); g.lineTo(50, 0); g.lineTo(56, -150); g.lineTo(78, -170); g.lineTo(-52, -165); g.closePath(); });
  g.restore();
}
// ---------- matériel du stand ----------
// caisse enregistreuse posée sur la table (pied en y) : clavier, afficheur client (prix), tiroir ouvert de open (0 à 1)
function register(g, x, y, open = 0, price = '') {
  if (open > 0) { // tiroir sorti vers le bas : casiers à pièces
    const dy = open * 30;
    box(g, x + 10, y - 30 + dy, 200, 50, 4, '#41474f');
    for (let i = 0; i < 4; i++) box(g, x + 20 + i * 46, y - 22 + dy, 40, 30, 3, '#22262b', 2.5);
    for (let i = 0; i < 4; i++) { ell(g, x + 40 + i * 46, y - 4 + dy, 11, 5, GOLD, 2); ell(g, x + 34 + i * 46, y - 8 + dy, 9, 4, '#f3d25a', 2); }
  }
  box(g, x, y - 70, 220, 70, 8, '#c9ccd1');
  poly(g, [[x + 70, y - 70], [x + 214, y - 70], [x + 200, y - 118], [x + 84, y - 118]], '#4b525b');
  const KEYS = ['#ececec', '#ececec', '#f2c230', '#ececec', '#ececec', '#e23b2e', '#ececec', '#ececec', '#2e9d5a'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) box(g, x + 96 + c * 34 + r * 3, y - 112 + r * 14, 26, 10, 3, KEYS[r * 3 + c], 2);
  box(g, x + 8, y - 112, 56, 42, 6, '#3a4048'); poly(g, [[x + 18, y - 112], [x + 52, y - 112], [x + 56, y - 150], [x + 22, y - 146]], '#fbfbf6', 2.5); // ticket
  box(g, x + 136, y - 160, 14, 44, 2, '#2b2f33');
  box(g, x + 92, y - 196, 104, 42, 6, '#2b2f33'); box(g, x + 100, y - 189, 88, 28, 3, '#6fdc7c', 2.5);
  if (price) { g.fillStyle = '#1d5a2a'; g.font = `bold 20px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(price, x + 144, y - 174); }
  box(g, x + 90, y - 40, 40, 10, 3, '#c8ccd2', 2); // poignée du tiroir
}
// boîte à monnaie en fer (pas de caisse enregistreuse) : couvercle relevé de open (0 à 1)
function cashTin(g, x, y, open = 1) {
  box(g, x, y - 60, 170, 60, 8, '#2e7d4a'); box(g, x + 10, y - 54, 150, 22, 4, '#1f5a35', 3);
  for (let i = 0; i < 5; i++) ell(g, x + 26 + i * 30, y - 44, 11, 5, GOLD, 2);
  const h = mix(14, 70, open); poly(g, [[x, y - 60], [x + 170, y - 60], [x + 160, y - 60 - h], [x + 10, y - 60 - h]], '#3a9a5e');
}
// terminal de paiement (comme sur le stand) : corps sombre, écran bleu (vert : payé), touches et rangée rouge, jaune, verte
function terminal(g, x, y, ok) {
  box(g, x, y, 130, 200, 18, '#30343c'); box(g, x + 16, y + 16, 98, 64, 8, ok ? '#7ee08a' : '#a8d8e8', 3);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) box(g, x + 20 + c * 32, y + 94 + r * 26, 24, 18, 4, '#5a606c', 2.5);
  ['#e23b2e', '#f2c230', '#2e9d5a'].forEach((col, c) => box(g, x + 20 + c * 32, y + 172, 24, 14, 4, col, 2.5));
  if (ok) line(g, [[x + 45, y + 48], [x + 60, y + 62], [x + 88, y + 32]], 7, '#1d7a33');
}
// chevalet du paiement par téléphone : panneau bleu, code QR, pictogramme
const QR = ['1110101', '1010011', '1110110', '0001010', '1101011', '0110100', '1011101'];
function qrStand(g, x, y) {
  poly(g, [[x + 10, y], [x + 150, y], [x + 160, y + 230], [x, y + 230]], '#1f5ab0');
  box(g, x + 22, y + 52, 116, 116, 6, '#ffffff', 3);
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (QR[r][c] === '1') flat(g, INK, () => g.rect(x + 30 + c * 14.3, y + 60 + r * 14.3, 14.3, 14.3));
  box(g, x + 66, y + 12, 28, 34, 5, '#7fc4f0', 3);
  g.fillStyle = '#ffffff'; g.font = `bold 20px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Scannez', x + 80, y + 196);
}
function shoulders(g, cx, y, w, shirt) { ink(g, shirt, () => { g.moveTo(cx - w, PH + 10); g.quadraticCurveTo(cx - w, y, cx, y - 6); g.quadraticCurveTo(cx + w, y, cx + w, PH + 10); g.closePath(); }); }
// tête vue de face : eyes 'open'|'closed'|'wide'|'star'|'happy'|'squint' ; mouth 'smile'|'grin'|'o'|'frown'|'flat'|'open'|'wavy'|'sip'
function head(g, cx, cy, R, look, {eyes = 'open', mouth = 'smile', brows = 'none', blush = false, tilt = 0, look: gaze = [0, 0]} = {}) {
  g.save(); g.translate(cx, cy); g.rotate(tilt);
  const hair = look.hair || '#5e3a1e', skin = look.skin || '#f2c7a5';
  if (look.long) ink(g, hair, () => { g.moveTo(-R * 1.08, -R * 0.2); g.quadraticCurveTo(-R * 1.25, R * 1.1, -R * 0.7, R * 1.25); g.lineTo(R * 0.7, R * 1.25); g.quadraticCurveTo(R * 1.25, R * 1.1, R * 1.08, -R * 0.2); g.closePath(); });
  ell(g, -R * 0.98, R * 0.08, R * 0.2, R * 0.26, skin); ell(g, R * 0.98, R * 0.08, R * 0.2, R * 0.26, skin);
  ell(g, 0, 0, R, R * 1.05, skin);
  // cheveux : calotte et mèche ; chignon pour une mamie, cheveux blancs pour un papi (dégarni)
  if (look.old && !look.long) {
    flat(g, hair, () => { g.ellipse(-R * 0.82, -R * 0.2, R * 0.28, R * 0.42, 0.3, 0, Math.PI * 2); g.ellipse(R * 0.82, -R * 0.2, R * 0.28, R * 0.42, -0.3, 0, Math.PI * 2); });
  } else {
    ink(g, hair, () => { g.moveTo(-R * 1.02, -R * 0.05); g.quadraticCurveTo(-R * 1.1, -R * 1.25, 0, -R * 1.12); g.quadraticCurveTo(R * 1.1, -R * 1.25, R * 1.02, -R * 0.05); g.quadraticCurveTo(R * 0.7, -R * 0.62, R * 0.1, -R * 0.5); g.quadraticCurveTo(-R * 0.4, -R * 0.75, -R * 1.02, -R * 0.05); g.closePath(); });
    if (look.camille) for (let i = 0; i < 3; i++) poly(g, [[-R * 0.3 + i * R * 0.25, -R * 1.05], [-R * 0.2 + i * R * 0.25, -R * 1.38], [-R * 0.05 + i * R * 0.25, -R * 1.04]], hair, 3);
  }
  if (look.long && look.old) ell(g, 0, -R * 1.18, R * 0.4, R * 0.3, hair);
  if (look.hat && !look.old) { ell(g, 0, -R * 0.78, R * 1.35, R * 0.22, '#f1d79a'); ink(g, '#f1d79a', () => { g.moveTo(-R * 0.75, -R * 0.8); g.quadraticCurveTo(-R * 0.75, -R * 1.5, 0, -R * 1.5); g.quadraticCurveTo(R * 0.75, -R * 1.5, R * 0.75, -R * 0.8); g.closePath(); }); flat(g, '#c0392b', () => g.rect(-R * 0.74, -R * 0.98, R * 1.48, R * 0.14)); }
  // sourcils
  const ex = R * 0.38, ey = -R * 0.08, gx = gaze[0] * R * 0.08, gy = gaze[1] * R * 0.08;
  const bw = R * 0.22;
  if (brows === 'frown') { line(g, [[-ex - bw, ey - R * 0.38], [-ex + bw, ey - R * 0.22]], 6); line(g, [[ex + bw, ey - R * 0.38], [ex - bw, ey - R * 0.22]], 6); }
  else if (brows === 'up') { curve(g, -ex - bw, ey - R * 0.3, -ex, ey - R * 0.5, -ex + bw, ey - R * 0.32, 5); curve(g, ex - bw, ey - R * 0.32, ex, ey - R * 0.5, ex + bw, ey - R * 0.3, 5); }
  else if (brows === 'worry') { line(g, [[-ex - bw, ey - R * 0.24], [-ex + bw, ey - R * 0.4]], 5); line(g, [[ex + bw, ey - R * 0.24], [ex - bw, ey - R * 0.4]], 5); }
  // yeux
  for (const sx of [-1, 1]) {
    const x = sx * ex;
    if (eyes === 'closed' || eyes === 'happy') curve(g, x - R * 0.17, ey + (eyes === 'happy' ? 4 : -2), x, ey + (eyes === 'happy' ? -R * 0.18 : R * 0.12), x + R * 0.17, ey + (eyes === 'happy' ? 4 : -2), 5);
    else if (eyes === 'squint') line(g, [[x - R * 0.15, ey], [x + R * 0.15, ey]], 5);
    else {
      const big = eyes === 'wide' || eyes === 'star' ? 1.35 : 1;
      ell(g, x, ey, R * 0.15 * big, R * 0.2 * big, '#ffffff', 3);
      if (eyes === 'star') { g.save(); g.translate(x + gx, ey + gy); star(g, 0, 0, R * 0.16, R * 0.07, '#f2c230', 2); g.restore(); }
      else { ell(g, x + gx, ey + gy + 2, R * 0.08 * big, R * 0.1 * big, INK, 0); ell(g, x + gx + 3, ey + gy - 3, 2.5, 2.5, '#ffffff', 0); }
    }
  }
  if (look.glasses) { ell(g, -ex, ey, R * 0.27, R * 0.24, 'rgba(255,255,255,0.15)', 3.5); ell(g, ex, ey, R * 0.27, R * 0.24, 'rgba(255,255,255,0.15)', 3.5); line(g, [[-ex + R * 0.27, ey], [ex - R * 0.27, ey]], 3.5); }
  if (look.old) { curve(g, -ex - R * 0.3, ey + R * 0.1, -ex - R * 0.36, ey + R * 0.18, -ex - R * 0.26, ey + R * 0.24, 2.5); curve(g, ex + R * 0.3, ey + R * 0.1, ex + R * 0.36, ey + R * 0.18, ex + R * 0.26, ey + R * 0.24, 2.5); }
  // joues, nez, bouche
  if (blush) { g.save(); g.globalAlpha = 0.55; ell(g, -R * 0.6, R * 0.32, R * 0.2, R * 0.12, '#ff7b8a', 0); ell(g, R * 0.6, R * 0.32, R * 0.2, R * 0.12, '#ff7b8a', 0); g.restore(); }
  curve(g, -R * 0.05, R * 0.12, R * 0.12, R * 0.26, -R * 0.06, R * 0.32, 3.5);
  const my = R * 0.55;
  if (mouth === 'smile') curve(g, -R * 0.3, my - 4, 0, my + R * 0.2, R * 0.3, my - 4, 5);
  else if (mouth === 'grin' || mouth === 'open') ink(g, '#7a2230', () => { g.moveTo(-R * 0.32, my - 6); g.quadraticCurveTo(0, my + R * (mouth === 'open' ? 0.42 : 0.32), R * 0.32, my - 6); g.closePath(); }, 4);
  else if (mouth === 'o') ell(g, 0, my + 2, R * 0.12, R * 0.16, '#7a2230', 4);
  else if (mouth === 'frown') curve(g, -R * 0.26, my + 8, 0, my - R * 0.14, R * 0.26, my + 8, 5);
  else if (mouth === 'wavy') line(g, [[-R * 0.25, my], [-R * 0.12, my - 5], [0, my], [R * 0.12, my - 5], [R * 0.25, my]], 4);
  else if (mouth === 'sip') ell(g, 0, my, R * 0.1, R * 0.08, '#7a2230', 4);
  else line(g, [[-R * 0.2, my], [R * 0.2, my]], 5);
  if (look.old && !look.long) curve(g, -R * 0.3, my - 12, 0, my - 22, R * 0.3, my - 12, 9, look.hair || '#e8e8e8'); // moustache du papi
  g.restore();
}
function star(g, x, y, R, r, fill, w = 3) {
  ink(g, fill, () => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); }, w);
}
function heart(g, x, y, s, a = 1) {
  g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(s, s);
  ink(g, '#ff5a6e', () => { g.moveTo(0, 8); g.bezierCurveTo(-18, -4, -10, -18, 0, -8); g.bezierCurveTo(10, -18, 18, -4, 0, 8); g.closePath(); }, 3 / s);
  g.restore();
}
function drop(g, x, y, s, fill = '#8fd3ff') { ink(g, fill, () => { g.moveTo(x, y - 14 * s); g.quadraticCurveTo(x + 10 * s, y, x, y + 6 * s); g.quadraticCurveTo(x - 10 * s, y, x, y - 14 * s); g.closePath(); }, 3); }
function sparkle(g, x, y, s) { star(g, x, y, 14 * s, 4 * s, '#fff6b0', 2.5); }
// onomatopée façon BD : lettres jaunes cernées de noir, légèrement penchées ; a : apparition 0 à 1
export function onoma(g, text, x, y, size, a = 1, rot = -0.12, fill = '#ffe14a') {
  if (a <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); const s = 0.6 + 0.4 * ease(a) + (a < 1 ? 0.15 * Math.sin(a * Math.PI) : 0); g.scale(s, s);
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = size * 0.22; g.strokeStyle = INK; g.strokeText(text, 0, 0);
  g.fillStyle = fill; g.fillText(text, 0, 0);
  g.restore();
}
// petite bulle de dialogue ; tail : [x, y] de la pointe
export function bubble(g, text, x, y, tail, a = 1, size = 30) {
  if (a <= 0) return;
  g.save(); g.globalAlpha *= clamp(a * 2); g.font = `bold ${size}px ${FONT}`;
  const w = g.measureText(text).width + size * 1.1, h = size * 1.7;
  ink(g, '#ffffff', () => { g.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2); });
  flat(g, '#ffffff', () => { g.moveTo(x - 14, y + h / 2 - 8); g.lineTo(tail[0], tail[1]); g.lineTo(x + 14, y + h / 2 - 8); g.closePath(); });
  line(g, [[x - 14, y + h / 2 - 4], [tail[0], tail[1]], [x + 14, y + h / 2 - 5]], 4);
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1);
  g.restore();
}

// ---------- sujets ----------
// Chaque sujet : (g, k, look, env, data) ; data : {price (« trop cher »), qty}.
const CAM = CAMILLE;
export const SUBJECTS = {
  // la main du client tend la pièce, qui tombe dans la paume ouverte de Camille
  coin(g, k, look, env) {
    bgStand(g, env); speedLines(g, 300, 210);
    table(g, 300);
    if (GEAR.caisse) register(g, 360, 330, 0, priceLabel(GEAR.price)); else cashTin(g, 400, 330, 0.3);
    const t = seg(k, 0.1, 0.55), fall = seg(k, 0.55, 0.75);
    sleeve(g, -40, 330, 150, 250, 36, CAM.shirt, CAM.skin); hand(g, 190, 250, 1.6, CAM.skin, {open:true});
    const hx = mix(680, 330, t), hy = mix(150, 160, t);
    sleeve(g, hx + 260, hy + 60, hx + 40, hy + 10, 40, look.shirt, look.skin);
    hand(g, hx, hy, 1.7, look.skin, {flip:-1});
    const cx = mix(hx - 40, 220, fall), cy = mix(hy + 26, 222, fall) - Math.sin(fall * Math.PI) * 40;
    coin(g, cx, cy, 22, fall * 6);
    if (fall >= 1) { onoma(g, 'Tiens !', 420, 80, 40, seg(k, 0.72, 0.85), -0.1, '#ffffff'); for (let i = 0; i < 3; i++) sparkle(g, 200 + i * 30, 190 - (i % 2) * 20, 0.8); }
  },
  // Camille rend la monnaie : trois pièces tombent une à une dans la paume du client
  change(g, k, look, env) {
    bgStand(g, env); table(g, 310);
    const op = seg(k, 0.0, 0.12);
    if (GEAR.caisse) { register(g, -30, 300, op); onoma(g, 'Ding !', 110, 230, 30, op - seg(k, 0.3, 0.4), -0.15, '#ffffff'); } else cashTin(g, 10, 330, op);
    sleeve(g, PW + 40, 340, 400, 270, 40, look.shirt, look.skin); hand(g, 360, 265, 1.7, look.skin, {open:true, flip:-1});
    const hx = mix(-60, 190, seg(k, 0.05, 0.25)), hy = 120;
    sleeve(g, hx - 260, hy + 40, hx - 40, hy + 6, 36, CAM.shirt, CAM.skin);
    hand(g, hx, hy, 1.6, CAM.skin, {rot:0.5});
    for (let i = 0; i < 3; i++) {
      const f = seg(k, 0.25 + i * 0.15, 0.4 + i * 0.15);
      if (f <= 0) { coin(g, hx + 28, hy + 18, 16); continue; }
      const x = mix(hx + 28, 330 + i * 26, f), y = mix(hy + 18, 236 - i * 6, f * f);
      coin(g, x, y, 16, f * 7);
      if (f >= 1) onoma(g, 'tink', 330 + i * 26, 200 - i * 34, 26, 1, -0.2 + i * 0.15, '#ffffff');
    }
    bubble(g, 'Et voilà !', 150, 50, [180, 95], seg(k, 0.7, 0.8));
  },
  // la carte bancaire approche du terminal : bip et coche verte
  card(g, k, look, env) {
    bgStand(g, env); table(g, 290);
    terminal(g, 120, 150, seg(k, 0.55, 0.6) > 0);
    const t = seg(k, 0.1, 0.55), x = mix(620, 300, t), y = mix(120, 190, t);
    g.save(); g.translate(x, y); g.rotate(-0.25); box(g, -70, -44, 140, 88, 10, '#2a6fb5'); flat(g, '#1f4f8a', () => g.rect(-70, -26, 140, 16)); box(g, -52, 0, 30, 22, 4, '#e8c547', 2.5); g.restore();
    sleeve(g, x + 300, y + 80, x + 70, y + 20, 40, look.shirt, look.skin); hand(g, x + 48, y + 10, 1.5, look.skin, {flip:-1});
    if (t >= 1) { for (let i = 0; i < 3; i++) curve(g, 262 + i * 18, 150, 272 + i * 18, 130, 262 + i * 18, 110, 4, '#ffffff'); onoma(g, 'BIP !', 300, 70, 52, seg(k, 0.58, 0.7)); }
  },
  // paiement par téléphone : le téléphone s'approche du terminal, ondes et bip
  phonepay(g, k, look, env) {
    bgStand(g, env); table(g, 290);
    const ok = seg(k, 0.58, 0.62) > 0, qr = !GEAR.tpe; // sans terminal : le chevalet à code QR du paiement par téléphone
    if (qr) qrStand(g, 100, 120); else terminal(g, 110, 160, ok);
    const t = seg(k, 0.1, 0.5), x = mix(640, 330, t), y = mix(110, 170, t);
    g.save(); g.translate(x, y); g.rotate(0.15); box(g, -38, -72, 76, 144, 12, '#202228'); box(g, -30, -60, 60, 112, 6, qr && ok ? '#7ee08a' : '#7fc4f0', 2.5);
    if (qr && ok) line(g, [[-14, -6], [-2, 6], [18, -16]], 6, '#1d7a33');
    g.restore();
    sleeve(g, x + 300, y + 90, x + 50, y + 30, 40, look.shirt, look.skin); hand(g, x + 30, y + 30, 1.4, look.skin, {flip:-1});
    if (t >= 1) for (let i = 0; i < 3; i++) { const a = seg(k, 0.5 + i * 0.05, 0.62 + i * 0.05); if (a > 0) curve(g, 270 - i * 14, 120 - i * 10, 250 - i * 18, 170, 270 - i * 14, 220 + i * 10, 4, '#ffffff'); }
    onoma(g, 'BIP !', 360, 60, 52, seg(k, 0.6, 0.72));
  },
  // le pichet se penche, le verre se remplit
  pour(g, k, look, env) {
    bgStand(g, env); table(g, 320);
    const tilt = seg(k, 0.05, 0.3) - seg(k, 0.8, 0.95), fill = seg(k, 0.25, 0.82);
    glass(g, 330, 330, 1.25, {fill:fill * 0.85, ice:fill > 0.4 ? 2 : 0, lemon:false});
    if (tilt > 0.7 && fill < 1) { line(g, [[262, 108], [300, 160], [326, mix(320, 200, fill)]], 22); line(g, [[262, 108], [300, 160], [326, mix(320, 200, fill)]], 15, LEMONADE); }
    const px = mix(170, 200, tilt), py = mix(260, 230, tilt), pr = tilt * 1.15, hx0 = -86 * 1.05, hy0 = -80 * 1.05;
    const hx = px + hx0 * Math.cos(pr) - hy0 * Math.sin(pr), hy = py + hx0 * Math.sin(pr) + hy0 * Math.cos(pr);
    sleeve(g, -60, hy + 120, hx - 10, hy + 6, 36, CAM.shirt, CAM.skin);
    pitcher(g, px, py, 1.05, pr, 0.7 - fill * 0.3);
    hand(g, hx, hy, 1.3, CAM.skin, {rot:pr});
    onoma(g, 'Glou glou', 470, 110, 40, seg(k, 0.35, 0.5) - seg(k, 0.85, 0.95), 0.12);
  },
  // un glaçon tombe dans le verre : plouf et éclaboussures
  ice(g, k, look, env) {
    bgStand(g, env); table(g, 320); speedLines(g, 300, 200, 18, 0.14);
    glass(g, 300, 330, 1.3, {fill:0.72, ice:1, lemon:true});
    const f = seg(k, 0.1, 0.5);
    if (f < 1) { g.save(); g.translate(300, mix(-30, 190, f * f)); g.rotate(f * 3); box(g, -22, -20, 44, 40, 8, 'rgba(235,248,255,0.95)', 4); line(g, [[-10, -10], [4, -12]], 4, '#ffffff'); g.restore(); }
    const s = seg(k, 0.5, 0.8);
    if (s > 0 && s < 1) for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.15 + 0.7 * i / 5); drop(g, 300 + Math.cos(a) * 90 * s, 200 + Math.sin(a) * 110 * s + 60 * s * s, 1.1, LEMONADE); }
    hand(g, mix(340, 420, seg(k, 0.0, 0.2)), 40, 1.4, CAM.skin, {rot:2.6});
    onoma(g, 'PLOUF !', 450, 150, 54, seg(k, 0.5, 0.62));
  },
  // la paille s'enfonce dans le verre, entre les glaçons
  straw(g, k, look, env) {
    bgStand(g, env); table(g, 330);
    const p = seg(k, 0.15, 0.6);
    glass(g, 300, 340, 1.35, {fill:0.8, ice:2, lemon:true, straw:p});
    const sy = mix(-190, -150, p) * 1.35 + 340;
    hand(g, 330, sy + 30, 1.4, look.skin, {flip:-1, rot:-0.2});
    sleeve(g, 640, sy + 120, 380, sy + 50, 38, look.shirt, look.skin);
    if (p >= 1) for (let i = 0; i < 5; i++) ell(g, 290 + (i % 3) * 14, 260 - seg(k, 0.6, 0.95) * 80 - i * 14, 5, 5, 'rgba(255,255,255,0.9)', 2);
    onoma(g, 'Hop !', 150, 100, 50, seg(k, 0.58, 0.7));
  },
  // la première gorgée : la paille aux lèvres, les yeux se ferment, joues roses, « Mmm ! »
  sip(g, k, look, env) {
    bgSea(g, env);
    const sw = seg(k, 0.35, 0.55);
    shoulders(g, 260, 250, 150, look.shirt);
    head(g, 260, 150, 95, look, {eyes:sw > 0.5 ? 'closed' : 'open', mouth:'sip', blush:sw > 0.3, brows:sw > 0.5 ? 'up' : 'none'});
    const level = 0.85 - seg(k, 0.3, 0.9) * 0.35;
    sleeve(g, 540, PH + 30, 340, 330, 38, look.shirt, look.skin);
    glass(g, 248, 398, 1.25, {fill:level, ice:2, straw:1, bend:false, lemon:true}); // haut de la paille aux lèvres
    hand(g, 318, 322, 1.5, look.skin, {flip:-1});
    if (sw > 0.2) for (let i = 0; i < 3; i++) ell(g, 263, 212 + ((k * 600 + i * 14) % 40), 3, 5, LEMONADE, 0); // la citronnade monte dans la paille // la citronnade monte dans la paille // la citronnade monte dans la paille
    if (sw > 0.6) { heart(g, 400, 190 - seg(k, 0.55, 1) * 50, 1.6, seg(k, 0.55, 0.65)); heart(g, 450, 230 - seg(k, 0.6, 1) * 40, 1.1, seg(k, 0.6, 0.7)); }
    bubble(g, 'Mmm !', 470, 70, [380, 150], seg(k, 0.5, 0.6), 36);
  },
  // deux verres s'entrechoquent : Tchin !
  cheers(g, k, look, env) {
    bgSea(g, env); speedLines(g, 300, 150, 20, 0.2);
    const t = seg(k, 0.1, 0.45), back = seg(k, 0.55, 0.85) * 0.25;
    const lx = mix(60, 245, t - back), rx = mix(540, 355, t - back);
    glass(g, lx, 330, 1.2, {fill:0.75, tilt:0.25, lemon:false});
    glass(g, rx, 330, 1.2, {fill:0.75, tilt:-0.25, lemon:true});
    hand(g, lx - 20, 290, 1.5, look.skin, {}); sleeve(g, lx - 260, 380, lx - 40, 300, 38, look.shirt, look.skin);
    const other = {skin:look.skin2 || '#e0ac85', shirt:look.shirt2 || '#3a7bd5'};
    hand(g, rx + 20, 290, 1.5, other.skin, {flip:-1}); sleeve(g, rx + 260, 380, rx + 40, 300, 38, other.shirt, other.skin);
    if (t >= 1) { const s = seg(k, 0.45, 0.6); star(g, 300, 170, 50 * s, 20 * s, '#fff6b0'); for (let i = 0; i < 5; i++) drop(g, 300 + (i - 2) * 30 * s * 2, 170 - 40 * s + 50 * s * s * (i % 2 + 1), 0.9, LEMONADE); }
    onoma(g, 'Tchin !', 300, 70, 56, seg(k, 0.45, 0.58));
  },
  // l'enfant renverse son verre : il bascule, la citronnade gicle, « Oups ! »
  kidspill(g, k, look, env) {
    bgSea(g, env);
    const tip = seg(k, 0.25, 0.55);
    shoulders(g, 190, 300, 120, look.shirt);
    head(g, 190, 200, 95, look, {eyes:tip > 0.4 ? 'wide' : 'open', mouth:tip > 0.4 ? 'o' : 'smile', brows:tip > 0.4 ? 'up' : 'none', look:[1, 0.5]});
    const gx = mix(330, 350, tip), gy = mix(320, 335, tip);
    glass(g, gx, gy, 1.05, {fill:0.75 - tip * 0.5, ice:1, tilt:tip * 1.5, lemon:true});
    hand(g, mix(330, 340, tip), 300, 1.4, look.skin, {flip:-1, rot:tip * 0.6});
    if (tip > 0.6) {
      const s = seg(k, 0.5, 0.9);
      const a = tip * 1.5, rx = gx + Math.sin(a) * 120 * 1.05, ry = gy - Math.cos(a) * 120 * 1.05, fx = rx + 40 + 30 * s;
      line(g, [[rx, ry], [fx, ry + 20], [fx + 10, PH - 18]], 22); line(g, [[rx, ry], [fx, ry + 20], [fx + 10, PH - 18]], 14, LEMONADE);
      ell(g, fx + 10, PH - 16, 30 + 70 * s, 8 + 10 * s, LEMONADE, 3);
      box(g, fx + 30 * s, ry + 30 + 120 * s, 26, 24, 6, 'rgba(235,248,255,0.95)', 3);
      for (let i = 0; i < 3; i++) drop(g, fx - 30 + i * 30, PH - 40 - 40 * Math.sin(s * Math.PI) * (1 + i % 2), 0.8, LEMONADE);
    }
    bubble(g, 'Oups !', 130, 60, [160, 110], seg(k, 0.55, 0.65), 34);
  },
  // un enfant émerveillé : le verre arrive devant lui, yeux en étoiles, bouche grande ouverte
  kidwow(g, k, look, env) {
    bgSea(g, env); speedLines(g, 300, 200, 26, 0.22);
    const t = seg(k, 0.1, 0.45), wow = seg(k, 0.4, 0.55);
    shoulders(g, 300, 320, 130, look.shirt);
    head(g, 300, 210, 100, look, {eyes:wow > 0.5 ? 'star' : 'open', mouth:wow > 0.5 ? 'open' : 'smile', blush:true, brows:wow > 0.5 ? 'up' : 'none', look:[0, 1]});
    glass(g, mix(-60, 300, t), 470, 1.2, {fill:0.85, ice:2, straw:1});
    sleeve(g, mix(-300, 60, t), 420, mix(-120, 240, t), 400, 34, CAM.shirt, CAM.skin);
    for (let i = 0; i < 4; i++) sparkle(g, 300 + Math.cos(i * 1.7 + k * 4) * 170, 170 + Math.sin(i * 2.1 + k * 4) * 110, wow);
    onoma(g, 'Waouh !', 470, 70, 46, seg(k, 0.5, 0.62), 0.1);
  },
  // une mamie (ou un papi) reçoit son verre et sourit, les yeux plissés
  granny(g, k, look, env) {
    bgSea(g, env);
    const t = seg(k, 0.1, 0.45), sm = seg(k, 0.4, 0.55);
    shoulders(g, 250, 310, 150, look.shirt);
    if (look.long) { for (let i = 0; i < 7; i++) ell(g, 250 + (i - 3) * 30, 330 + Math.abs(i - 3) * 6, 9, 9, '#ffffff', 2.5); } // collier de perles
    head(g, 250, 190, 105, look, {eyes:sm > 0.5 ? 'happy' : 'open', mouth:sm > 0.5 ? 'grin' : 'smile', blush:sm > 0.5});
    glass(g, mix(640, 420, t), 420, 1.1, {fill:0.8, ice:2, straw:1});
    hand(g, mix(660, 440, t) - 30, 360, 1.4, look.skin, {flip:-1});
    heart(g, 380, 90 - seg(k, 0.55, 1) * 40, 1.5, seg(k, 0.55, 0.65));
    bubble(g, 'Merci, mon grand !', 380, 50, [320, 100], seg(k, 0.6, 0.7), 26);
  },
  // trop cher : il lit l'ardoise, fronce les sourcils, range sa pièce et secoue la tête
  pricey(g, k, look, env, data = {}) {
    bgStand(g, env);
    box(g, 30, 70, 210, 150, 6, '#8a5a32'); box(g, 42, 82, 186, 126, 3, '#2c3436', 3);
    g.fillStyle = '#ffe46a'; g.font = `bold 54px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(priceLabel(data.price), 135, 150);
    const shake = seg(k, 0.55, 0.95), dx = Math.sin(shake * Math.PI * 4) * 14 * (shake > 0 && shake < 1 ? 1 : 0);
    const fr = seg(k, 0.15, 0.3);
    shoulders(g, 420 + dx * 0.3, 320, 140, look.shirt);
    head(g, 420 + dx, 200, 100, look, {eyes:fr > 0.5 ? 'squint' : 'open', mouth:fr > 0.5 ? 'frown' : 'flat', brows:fr > 0.5 ? 'frown' : 'none', look:[-1, -0.3]});
    // porte-monnaie : la pièce y retourne
    const put = seg(k, 0.35, 0.6);
    box(g, 250, 300, 100, 66, 14, '#8e4a7a'); line(g, [[256, 316], [344, 316]], 3);
    coin(g, 300, mix(250, 320, put), 18, put * 4);
    if (put < 1) hand(g, 300, mix(232, 292, put), 1.2, look.skin, {rot:Math.PI / 2});
    onoma(g, 'Grrr…', 560, 330, 30, seg(k, 0.4, 0.5), 0.2, '#ffffff');
    bubble(g, 'Trop cher !', 450, 52, [430, 92], seg(k, 0.55, 0.65), 30);
  },
  // le parapluie s'ouvre au-dessus de la tête, les gouttes rebondissent dessus
  umbrella(g, k, look, env) {
    bgSea(g, {...env, rain:true});
    rain(g, k);
    shoulders(g, 270, 330, 130, look.shirt);
    head(g, 270, 236, 80, look, {eyes:'open', mouth:seg(k, 0.5, 0.6) ? 'smile' : 'flat', look:[0, -1]});
    const o = seg(k, 0.15, 0.5), cols = ['#e23b2e', '#ffffff'];
    const R = mix(30, 230, o), top = 70, rim = mix(180, 130, o), CX = 375;
    line(g, [[CX, top - 30], [CX, 372]], 8); curve(g, CX, 372, CX, 392, CX + 18, 390, 8);
    for (let i = 0; i < 6; i++) {
      const a0 = mix(-R, R, i / 6), a1 = mix(-R, R, (i + 1) / 6);
      ink(g, cols[i % 2] === '#ffffff' ? '#ffffff' : (look.umbrella || '#e23b2e'), () => { g.moveTo(CX, top); g.lineTo(CX + a0, rim); g.quadraticCurveTo(CX + (a0 + a1) / 2, rim - 14 * o, CX + a1, rim); g.closePath(); }, 3.5);
    }
    if (o >= 1) for (let i = 0; i < 6; i++) { const f = (k * 3 + i * 0.17) % 1; drop(g, 195 + i * 72 + f * 20 * (i < 3 ? -1 : 1), 70 + Math.abs(i - 2.5) * 22 - f * 30, 0.8); }
    hand(g, CX, 350, 1.2, look.skin, {rot:-Math.PI / 2});
    onoma(g, 'Flop !', 500, 330, 44, seg(k, 0.45, 0.58), 0.15);
  },
  // en pleine chaleur : une goutte de sueur glisse du front au menton, l'éventail s'agite
  sweat(g, k, look, env) {
    bgSea(g, env); ell(g, 520, 60, 54, 54, '#ffe066'); for (let i = 0; i < 10; i++) line(g, [[520 + Math.cos(i * 0.63) * 66, 60 + Math.sin(i * 0.63) * 66], [520 + Math.cos(i * 0.63) * 90, 60 + Math.sin(i * 0.63) * 90]], 5, '#ffcf3a');
    g.save(); g.globalAlpha = 0.25; for (let i = 0; i < 4; i++) line(g, [[40 + i * 140, PH], [60 + i * 140, PH - 60], [40 + i * 140, PH - 120], [60 + i * 140, PH - 180]], 5, '#ffffff'); g.restore();
    shoulders(g, 260, 310, 140, look.shirt);
    head(g, 260, 195, 105, look, {eyes:'squint', mouth:'wavy', blush:true, brows:'worry'});
    const d = seg(k, 0.1, 0.85);
    drop(g, 330 - d * 10, mix(110, 280, d), 1.5);
    drop(g, 175, 140 + Math.sin(k * 9) * 3, 1);
    const wave = Math.sin(k * Math.PI * 7) * 0.35;
    g.save(); g.translate(430, 300); g.rotate(-0.4 + wave);
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 - 0.8 + i * 0.27; poly(g, [[0, 0], [Math.cos(a) * 130, Math.sin(a) * 130], [Math.cos(a + 0.27) * 130, Math.sin(a + 0.27) * 130]], i % 2 ? '#7fc4f0' : '#ffffff', 3); }
    g.restore();
    hand(g, 430, 310, 1.3, look.skin, {flip:-1});
    onoma(g, 'Pfff…', 120, 70, 40, seg(k, 0.3, 0.45), -0.1, '#ffffff');
  },
  // la glace fond : une coulure descend du cornet jusque sur les doigts
  icecream(g, k, look, env) {
    bgSea(g, env); speedLines(g, 300, 190, 16, 0.12);
    const scoop = look.scoop || '#f6a6c1';
    sleeve(g, 640, PH + 40, 380, 300, 46, look.shirt, look.skin);
    poly(g, [[250, 170], [370, 170], [310, 360]], '#d9a35a'); for (let i = 0; i < 4; i++) { line(g, [[262 + i * 28, 170], [310, 360]], 2.5, '#a8743a'); }
    hand(g, 320, 300, 1.7, look.skin, {flip:-1});
    ell(g, 310, 140, 78, 66, scoop); ell(g, 285, 120, 20, 14, 'rgba(255,255,255,0.6)', 0);
    flat(g, scoop, () => { g.moveTo(236, 165); for (let i = 0; i <= 8; i++) g.lineTo(236 + i * 18.5, 165 + (i % 2 ? 18 : 6)); g.lineTo(384, 150); g.lineTo(236, 150); g.closePath(); });
    const d = seg(k, 0.15, 0.8);
    ink(g, scoop, () => { g.moveTo(352, 170); g.lineTo(366, 170); g.quadraticCurveTo(370, mix(180, 300, d), 362, mix(185, 310, d)); g.quadraticCurveTo(352, mix(185, 312, d), 352, mix(180, 300, d) - 6); g.closePath(); }, 3);
    if (d >= 1) ell(g, 360, 316, 10 * seg(k, 0.8, 0.95), 6 * seg(k, 0.8, 0.95), scoop, 3);
    bubble(g, 'Oh non !', 140, 80, [230, 150], seg(k, 0.7, 0.8), 32);
  },
  // le chien lape l'eau de sa gamelle : la langue va et vient, l'eau gicle
  dog(g, k, look, env) {
    bgSea(g, env, 0.4);
    const fur = look.fur || '#c98a4b', furD = shade(fur, 0.75);
    ell(g, 300, 330, 150, 34, '#4a8fd8'); ell(g, 300, 318, 120, 20, '#9fd6ff', 3);
    const lap = Math.abs(Math.sin(k * Math.PI * 6)), dip = seg(k, 0.05, 0.2);
    g.save(); g.translate(300, mix(150, 190, dip) + lap * 10);
    ell(g, -120, -10, 34, 70, furD, LW, 0.3); ell(g, 120, -10, 34, 70, furD, LW, -0.3); // oreilles
    ell(g, 0, -20, 110, 95, fur);
    ell(g, 0, 50, 70, 50, shade(fur, 1.15));
    ell(g, 0, 18, 22, 16, INK, 0);
    for (const s of [-1, 1]) { ell(g, s * 45, -40, 15, 17, '#ffffff', 3); ell(g, s * 43, -36, 8, 10, INK, 0); }
    curve(g, -30, 50, 0, 70, 30, 50, 4);
    const tl = 30 + lap * 70;
    ink(g, '#ff7b95', () => { g.moveTo(-18, 62); g.lineTo(18, 62); g.quadraticCurveTo(22, 62 + tl, 0, 66 + tl); g.quadraticCurveTo(-22, 62 + tl, -18, 62); g.closePath(); });
    line(g, [[0, 66], [0, 56 + tl]], 2.5, '#d84d6b');
    flat(g, look.collar || '#e23b2e', () => g.rect(-70, 90, 140, 14));
    g.restore();
    for (let i = 0; i < 4; i++) { const f = (k * 6 + i * 0.25) % 1; drop(g, 300 + (i - 1.5) * 50 * (1 + f), 300 - Math.sin(f * Math.PI) * 60, 0.8); }
    onoma(g, 'Lap lap', 480, 80, 42, seg(k, 0.25, 0.4), 0.12, '#ffffff');
  },
  // Camille s'essuie le front d'un revers de main, des gouttes s'envolent
  wipe(g, k, look, env) {
    bgStand(g, env);
    shoulders(g, 300, 320, 140, CAM.shirt);
    const w = seg(k, 0.2, 0.65);
    head(g, 300, 200, 105, CAM, {eyes:w > 0 && w < 1 ? 'closed' : 'happy', mouth:w >= 1 ? 'grin' : 'flat', blush:true});
    const hx = mix(160, 440, w), hy = 110 + Math.sin(w * Math.PI) * -10;
    sleeve(g, mix(80, 260, w), 420, hx, hy + 30, 32, CAM.shirt, CAM.skin);
    hand(g, hx, hy, 1.3, CAM.skin, {rot:-0.4 + w * 0.8, flip:w > 0.5 ? -1 : 1});
    if (w > 0.6) for (let i = 0; i < 4; i++) { const f = seg(k, 0.6, 0.95); drop(g, 450 + f * (40 + i * 20), 100 - i * 18 + f * f * 60, 1); }
    onoma(g, 'Ouf !', 140, 80, 48, seg(k, 0.65, 0.78), -0.12, '#ffffff');
  },
  // jour du Tour de France (n° 290) : Camille essoufflé, joues rouges, il souffle un grand coup, gouttes de sueur, puis sourit : il tient le coup
  puff(g, k, look, env) {
    bgStand(g, env);
    shoulders(g, 300, 320 + Math.sin(k * 26) * 4, 140, CAM.shirt);                        // il respire vite : les épaules montent et descendent
    const blow = seg(k, 0.15, 0.3) * (1 - seg(k, 0.55, 0.7)), smile = seg(k, 0.7, 0.85);
    head(g, 300, 200 + Math.sin(k * 26) * 3, 105, CAM, {eyes:blow > 0.5 ? 'closed' : smile > 0.5 ? 'happy' : 'squint', mouth:blow > 0.3 ? 'o' : smile > 0.5 ? 'grin' : 'wavy', blush:true});
    for (let i = 0; i < 3; i++) if (blow > 0.2) {                                           // souffle : trois traits qui partent de la bouche
      const d = 30 + blow * 70; line(g, [[330 + d * 0.3, 262 + (i - 1) * 16], [330 + d, 262 + (i - 1) * 26]], 4, 'rgba(40,60,90,0.6)');
    }
    for (let i = 0; i < 3; i++) { const f = (k * 3 + i / 3) % 1; drop(g, 210 + i * 90, 110 + f * 70, 0.9); } // gouttes de sueur sur le front
    onoma(g, 'Pfiou !', 470, 100, 46, seg(k, 0.25, 0.4), 0.12, '#ffffff');
    bubble(g, 'Je tiens le coup !', 150, 60, [220, 130], seg(k, 0.72, 0.8), 26);
  },
  // Camille compte sa caisse : il empile les pièces une à une
  count(g, k, look, env) {
    bgStand(g, env); table(g, 260);
    if (GEAR.caisse) register(g, 10, 250, 1);
    else { box(g, 40, 240, 180, 90, 8, '#2e7d4a'); box(g, 50, 250, 160, 60, 4, '#1f5a35', 3); for (let i = 0; i < 8; i++) coin(g, 70 + (i % 4) * 36, 270 + Math.floor(i / 4) * 22, 13); }
    const n = Math.floor(seg(k, 0.1, 0.85) * 6);
    for (let p = 0; p < 3; p++) for (let i = 0; i < 4 + p; i++) { const h = p === 2 ? Math.min(n, 6) : 4 + p; if (i >= h) break; g.save(); g.translate(320 + p * 80, 330 - i * 12); g.scale(1, 0.4); ell(g, 0, 0, 28, 28, GOLD); g.restore(); }
    const f = (seg(k, 0.1, 0.85) * 6) % 1, cx = mix(130, 480, ease(f)), cy = mix(270, 330 - n * 12 - 30, ease(f)) - Math.sin(f * Math.PI) * 60;
    if (n < 6) coin(g, cx, cy, 16, f * 5);
    hand(g, cx + 6, cy - 22, 1.3, CAM.skin, {rot:2.6});
    sleeve(g, 600, 40, cx + 30, cy - 50, 34, CAM.shirt, CAM.skin);
    bubble(g, `… ${12 + n} !`, 150, 90, [210, 160], seg(k, 0.15, 0.25), 32);
  },
  // le citron pressé avec la presse du stand (data.gear.press) : à la main, à manivelle, à colonne ou électrique
  press(g, k, look, env) {
    bgStand(g, env); table(g, 300);
    (PRESS_ART[GEAR.press] || PRESS_ART.main)(g, k);
  },
  // le pourboire : une pièce tombe dans le bocal, ding, Camille sourit
  tip(g, k, look, env) {
    bgStand(g, env); table(g, 310);
    box(g, 220, 160, 160, 190, 24, 'rgba(225,242,250,0.55)'); box(g, 210, 150, 180, 26, 8, '#c8a050');
    for (let i = 0; i < 9; i++) coin(g, 250 + (i % 4) * 32, 330 - Math.floor(i / 4) * 16, 13);
    box(g, 240, 220, 120, 40, 6, '#ffffff', 3); g.fillStyle = INK; g.font = `bold 20px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Merci !', 300, 241);
    const f = seg(k, 0.15, 0.55);
    const x = mix(560, 300, f), y = mix(60, 300, f * f) - Math.sin(f * Math.PI) * 80;
    coin(g, x, y, 17, f * 8);
    if (f < 0.3) { hand(g, 600, 50, 1.4, look.skin, {flip:-1}); }
    if (f >= 1) { onoma(g, 'DING !', 300, 90, 54, seg(k, 0.55, 0.68)); for (let i = 0; i < 4; i++) sparkle(g, 240 + i * 40, 130 - (i % 2) * 20, seg(k, 0.55, 0.7)); }
  },
};
export const SUBJECT_KEYS = Object.keys(SUBJECTS);

// ---------- les quatre presses ----------
function halfLemon(g, x, y, sq = 0, s = 1) {
  g.save(); g.translate(x, y); g.scale(s * (1 + sq * 0.12), s * (1 - sq * 0.22));
  ink(g, '#f7d93a', () => { g.moveTo(-80, 0); g.bezierCurveTo(-80, -80, 80, -80, 80, 0); g.closePath(); }); // face coupée en bas
  ell(g, -30, -36, 16, 9, '#fff4a8', 0); ell(g, 0, 0, 80, 10, '#fff4a8', 3);
  g.restore();
}
function stream(g, pts, on = 1) { if (on > 0) { line(g, pts, 14); line(g, pts, 8, LEMONADE); } }
/** Outil dessiné pour chaque presse du jeu (PRESSES de src/sim/catalog.js). */
export const PRESS_TOOL = {main:'presse-agrumes en verre', manivelle:'presse à manivelle', colonne:'presse à colonne', electrique:'presse électrique'};
/** Presse que dessine le gros plan d'un pressage pour un matériel donné. */
export const pressToolOf = (gear) => (Object.hasOwn(PRESS_TOOL, gear?.press) ? gear.press : 'main');
const PRESS_ART = {
  // presse-agrumes en verre : la main écrase le demi-citron sur le cône
  main(g, k) {
    glass(g, 300, 330, 1.05, {fill:0.2 + seg(k, 0.3, 0.9) * 0.4, ice:0, lemon:false, stem:false});
    ell(g, 300, 170, 120, 18, '#e8eef2'); poly(g, [[260, 170], [300, 100], [340, 170]], '#e8eef2');
    const sq = Math.abs(Math.sin(seg(k, 0.15, 0.85) * Math.PI * 3));
    halfLemon(g, 300, 110 - sq * 18, sq);
    hand(g, 300, 30 - sq * 18, 1.6, CAM.skin, {rot:Math.PI / 2});
    if (sq > 0.5) for (let i = 0; i < 5; i++) drop(g, 300 + (i - 2) * 50 * sq, 130 - (i % 2) * 30 * sq, 1, LEMONADE);
    line(g, [[300, 185], [300, 210]], 10, LEMONADE);
    onoma(g, 'Squiiich !', 470, 230, 40, seg(k, 0.25, 0.4), 0.15);
  },
  // presse à manivelle : Camille tourne la manivelle rouge, le jus sort du bec
  manivelle(g, k) {
    glass(g, 430, 330, 1.0, {fill:0.2 + seg(k, 0.2, 0.9) * 0.45, ice:0, lemon:false, stem:false});
    box(g, 90, 280, 260, 24, 6, '#4a5058');
    box(g, 130, 110, 180, 172, 24, '#2e9d5a'); box(g, 124, 196, 192, 16, 4, '#1f6e3f', 3);
    ell(g, 220, 112, 92, 18, '#c8ccd2');
    poly(g, [[300, 214], [392, 222], [392, 242], [300, 246]], '#c8ccd2');
    stream(g, [[392, 236], [404, 260], [430, 300]], seg(k, 0.15, 0.25));
    const a = seg(k, 0.05, 0.95) * Math.PI * 6, ex = 220 + Math.cos(a) * 90, ey = 74 + Math.sin(a) * 18;
    line(g, [[220, 110], [220, 74]], 10); line(g, [[220, 74], [ex, ey]], 12); line(g, [[220, 74], [ex, ey]], 6, '#c8ccd2');
    box(g, ex - 12, ey - 44, 24, 44, 8, '#d8312f');
    hand(g, ex, ey - 26, 1.2, CAM.skin, {rot:-Math.PI / 2});
    sleeve(g, -60, -40, ex - 30, ey - 50, 34, CAM.shirt, CAM.skin);
    onoma(g, 'Cric crac !', 470, 120, 40, seg(k, 0.2, 0.35), 0.12);
  },
  // presse à colonne : la main abaisse le levier, la tête écrase le citron sur le cône, le jus coule dans le verre
  colonne(g, k) {
    const down = Math.abs(Math.sin(seg(k, 0.1, 0.9) * Math.PI * 2)), ang = mix(-0.18, 0.1, down);
    const px = 95, py = 60, L = 300, hy = py + Math.sin(ang) * 155, kx = px + Math.cos(ang) * L, ky = py + Math.sin(ang) * L;
    box(g, 60, 290, 340, 22, 6, '#b8261f');
    box(g, 80, 30, 30, 262, 4, '#c8ccd2'); line(g, [[90, 40], [90, 280]], 3, '#ffffff');
    glass(g, 250, 290, 0.75, {fill:0.2 + seg(k, 0.2, 0.9) * 0.5, ice:0, lemon:false, stem:false});
    box(g, 110, 192, 90, 14, 3, '#9aa0a8');
    poly(g, [[180, 186], [320, 186], [280, 214], [220, 214]], '#c8ccd2'); poly(g, [[222, 186], [250, 146], [278, 186]], '#f0f0f0');
    stream(g, [[250, 214], [250, 238]], seg(k, 0.2, 0.3));
    halfLemon(g, 250, 150, down * 0.8, 0.55);
    line(g, [[250, hy], [250, hy + 32]], 12); line(g, [[250, hy], [250, hy + 32]], 6, '#9aa0a8');
    box(g, 196, hy + 30, 108, 40, 14, '#b8261f');
    line(g, [[px, py], [kx, ky]], 18); line(g, [[px, py], [kx, ky]], 10, '#c8ccd2');
    ell(g, px, py, 14, 14, '#9aa0a8');
    ell(g, kx, ky, 26, 26, '#1c1d21'); ell(g, kx - 8, ky - 8, 7, 7, 'rgba(255,255,255,0.5)', 0);
    hand(g, kx + 6, ky - 30, 1.4, CAM.skin, {rot:Math.PI / 2});
    sleeve(g, PW + 80, -60, kx + 30, ky - 50, 34, CAM.shirt, CAM.skin);
    if (down > 0.7) for (let i = 0; i < 4; i++) drop(g, 250 + (i - 1.5) * 60, 150 - (i % 2) * 24, 0.8, LEMONADE);
    onoma(g, 'Squiiich !', 470, 300, 38, seg(k, 0.25, 0.4), 0.15);
  },
  // presse électrique : le cône jaune tourne, la main appuie le demi-citron, le jus sort du bec chromé ; « Vrrrr ! »
  electrique(g, k) {
    glass(g, 450, 330, 1.0, {fill:0.2 + seg(k, 0.2, 0.9) * 0.5, ice:0, lemon:false, stem:false});
    curve(g, 120, 290, 40, 300, -10, 340, 6); // cordon
    box(g, 110, 160, 220, 140, 30, '#f4f4f4'); box(g, 100, 284, 240, 18, 6, '#3a3f45');
    box(g, 130, 210, 120, 16, 4, '#f2c230', 3); ell(g, 290, 220, 9, 9, '#40d860', 3);
    poly(g, [[320, 230], [430, 238], [430, 256], [320, 262]], '#c8ccd2');
    stream(g, [[428, 250], [440, 272], [450, 300]], seg(k, 0.15, 0.25));
    ink(g, 'rgba(191,224,239,0.7)', () => { g.moveTo(90, 160); g.lineTo(350, 160); g.lineTo(330, 120); g.lineTo(110, 120); g.closePath(); }); // bol
    flat(g, LEMONADE, () => g.rect(116, 146, 210, 12));
    ink(g, '#f2c230', () => { g.moveTo(170, 150); g.lineTo(220, 70); g.lineTo(270, 150); g.closePath(); });
    for (let i = 0; i < 4; i++) { const f = (k * 7 + i / 4) % 1; line(g, [[220, 72], [mix(176, 264, f), 148]], 3, '#c48a10'); } // cannelures qui tournent
    const sq = seg(k, 0.1, 0.3) * (0.85 + 0.15 * Math.sin(k * 60));
    halfLemon(g, 220, mix(40, 92, sq), sq * 0.6, 0.75);
    hand(g, 220, mix(-20, 32, sq), 1.4, CAM.skin, {rot:Math.PI / 2});
    for (let i = 0; i < 3; i++) curve(g, 80 - i * 16, 70 + i * 10, 60 - i * 18, 110, 80 - i * 16, 150 - i * 10, 4, '#ffffff');
    onoma(g, 'Vrrrrr !', 470, 120, 46, seg(k, 0.15, 0.3), 0.12);
  },
};

const priceLabel = (p) => (Number.isFinite(p) ? p.toFixed(2).replace('.', ',') + ' €' : '?? €');

// ---------- mise en place : vignette inclinée, entrée (zoom rapide) et sortie (fondu) ----------
// t : secondes depuis le début, total : durée (s) ; IN, OUT : entrée et sortie (s).
export const IN = 0.2, OUT = 0.2;
export function drawCloseup(g, subject, t, total, look, env, data = {}, W = 960, H = 540) {
  const fn = SUBJECTS[subject]; if (!fn) return;
  const a = clamp(t / IN) * (1 - clamp((t - (total - OUT)) / OUT));
  if (a <= 0) return;
  const zin = 0.55 + 0.45 * ease(t / IN), k = clamp((t - IN * 0.5) / (total - IN * 0.5 - OUT * 0.5));
  const s = Math.min(W * 0.66 / PW, H * 0.74 / PH) * zin, side = (data.side ?? 1);
  g.save();
  g.globalAlpha = a * 0.35; g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
  g.globalAlpha = a;
  g.translate(W / 2 + side * W * 0.04, H * 0.47); g.rotate(-0.025 * side); g.scale(s, s); g.translate(-PW / 2, -PH / 2);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(14, 16, PW, PH); // ombre portée
  box(g, -10, -10, PW + 20, PH + 20, 6, '#ffffff', 5); // marge blanche cernée
  g.save(); g.beginPath(); g.rect(0, 0, PW, PH); g.clip();
  GEAR = {...(data.gear || {}), price:data.price};
  fn(g, k, look, env, data);
  GEAR = {};
  if (env.rain && subject !== 'umbrella') rain(g, k, 28);
  if (env.eve) { g.fillStyle = 'rgba(255,140,60,0.12)'; g.fillRect(0, 0, PW, PH); }
  g.restore();
  g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(0, 0, PW, PH);
  g.restore();
}
