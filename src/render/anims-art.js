// Dessins des animations (sprites 2D placés dans la scène 3D, plan rapproché de l'ardoise).
// Repris de cdc/maquettes/galerie.js et nouveautes.html. Les globaux des moteurs (P, disc, ell, rrect, poly, person,
// camille, rndPerson, text, rng, CAB_COLS, GOLD, RW, RH, hud3) ne sont lus qu'à l'appel : le module se charge sous Node.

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

// accessoires dessinés par-dessus person() (repère : pieds en 0, tête vers y négatif, corps de -5 à 5)
function extra(g, o) {
  const y0 = -o.h, y1 = y0 + 6.3, tH = Math.round(o.h * 0.3), y2 = y1 + tH, hy = y0 + 3.1;
  switch (o.extra) {
    case 'kepi': rrect(g, -2.9, y0 - 2.4, 5.8, 2.8, 0.6, '#1f3a6e'); P(g, -2.9, y0 - 0.7, 5.8, 0.5, '#d4af37'); P(g, -3.4, y0 + 0.1, 6.8, 0.7, '#111111'); P(g, 1.6, y1 + 1.6, 1.2, 1.2, '#d4af37'); break;
    case 'sash': poly(g, [[-3.6, y1 + 0.4], [-2.4, y1 + 0.4], [3.6, y2 - 0.6], [3.6, y2 + 0.6]], '#ffffff');
      poly(g, [[-3.6, y1 + 0.4], [-3.0, y1 + 0.4], [3.6, y2 - 0.1], [3.6, y2 + 0.6]], '#1f5ab0'); poly(g, [[-2.8, y1 + 0.4], [-2.4, y1 + 0.4], [3.6, y2 - 0.6], [3.6, y2 - 0.2]], '#d8312f'); break;
    case 'basket': P(g, 6.2, y2 - 1.5, 4.2, 3, '#c79a52'); P(g, 6.2, y2 - 1.5, 4.2, 0.6, '#8a6a2a'); P(g, 7, y2 - 2.2, 2.6, 0.8, '#e0a040'); break;
    case 'toque': rrect(g, -2.6, y0 - 4.6, 5.2, 4.4, 1.4, '#ffffff'); P(g, -2.6, y0 - 0.8, 5.2, 0.6, '#dddddd'); ell(g, 9.6, y2 - 0.8, 2.2, 1.1, '#e0a040'); ell(g, 9.6, y2 - 1.1, 1.4, 0.5, '#f0c060'); break;
    case 'sailor': rrect(g, -2.9, y0 - 1.9, 5.8, 2.2, 0.6, '#1f2a44'); P(g, -3.3, y0 + 0.1, 6.6, 0.6, '#111111'); P(g, 1.6, hy + 1.3, 3, 0.6, '#5e3a1e'); P(g, 4.4, hy + 0.5, 1, 1.2, '#5e3a1e'); break;
    case 'band': P(g, -2.9, y0 + 1.5, 5.8, 0.9, '#ffffff'); break;
    case 'apron': P(g, -2.6, y1 + 2.2, 5.2, tH - 1, '#ece4cf'); rrect(g, -2.9, y0 - 1.5, 5.8, 1.9, 0.8, '#6b5a3a'); break;
  }
  if (o.jacket) { P(g, -5.5, y0 - 1.8, 11, 3, '#e23b2e'); P(g, -5.5, y0 + 1.2, 1.5, 3, '#e23b2e'); P(g, 4, y0 + 1.2, 1.5, 3, '#e23b2e'); }
}
export function personSprite(look, key) {
  const o = Object.assign(rndPerson(rng(hash(key)), {}), {walk:false, cup:false, umbrella:false, back:false}, look);
  return {pos:[0, 0, 0], h:o.h * PX, px:o.h, o, draw:(g) => { person(g, -5, 0, o); if (!o.back) extra(g, o); }};
}
// Camille debout sur son skate
export function camilleSkate(g) {
  camille(g, 0, -3);
  P(g, -9, -3, 18, 1.5, '#2b2b2b'); P(g, -8, -3, 16, 0.6, '#c8a878'); P(g, -10, -3.8, 1, 1, '#2b2b2b'); P(g, 9, -3.8, 1, 1, '#2b2b2b');
  ell(g, -6, -0.9, 0.9, 0.9, '#f0ead0'); ell(g, 6, -0.9, 0.9, 0.9, '#f0ead0');
}

// ---------- camion de M. Ranvel (tôle ondulée, sans logo de marque) ----------
export function truck(pos) {
  return spr(pos, 24, (g) => {
    const x = -24.5, by = 0, c = '#9aa3aa';
    P(g, x, by - 24, 40, 18, c); for (let i = x + 1; i < x + 40; i += 2) P(g, i, by - 24, 0.7, 18, '#7f878e');
    P(g, x + 40, by - 21, 9, 15, c); for (let i = 0; i < 4; i++) P(g, x + 40 + i * 0.5, by - 24 + i, 9 - i, 1, c); P(g, x + 41, by - 20, 7, 5, '#bfe0f5');
    P(g, x + 44, by - 12, 5, 4, '#7f878e'); for (let i = x + 44.5; i < x + 49; i += 1) P(g, i, by - 12, 0.4, 4, '#555555'); ell(g, x + 47, by - 14, 1.3, 1.3, '#fff6c8');
    P(g, x, by - 6, 49, 2, '#5a6066'); [9, 40].forEach((k) => { ell(g, x + k, by - 4, 4, 4, '#1c1c22'); ell(g, x + k, by - 4, 2, 2, '#c8c8d0'); });
    P(g, x + 2, by - 23, 36, 12, '#2e9d5a');
    g.save(); g.translate(x + 4, by - 22); g.scale(0.62, 1); text(g, 'PRIMEUR RANVEL', 0, 0, '#ffffff'); g.restore();
    g.save(); g.translate(x + 3, by - 16); g.scale(0.55, 0.55); text(g, 'VILLERS-SUR-MER', 0, 0, '#ffe9a0'); g.restore();
  }, 2.3);
}
// cagettes de citrons (et pains de glace offerts le jour 1)
export function crates(pos, ice) {
  return spr(pos, 12, (g) => {
    for (let i = 0; i < 2; i++) { const cx = -11 + i * 11; P(g, cx, -6, 10, 6, '#c79a52'); P(g, cx, -6, 10, 1, '#8a6a2a');
      if (ice && i === 1) { P(g, cx + 1, -9, 4, 3, '#d8f2ff'); P(g, cx + 5, -9, 4, 3, '#a9dcf2'); P(g, cx + 3, -12, 4, 3, '#d8f2ff'); }
      else { lemon(g, cx + 1, -9); lemon(g, cx + 5, -9); } }
  }, 0.55, 0.3);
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
export function slate(pos, txt) {
  const lines = String(txt).split('\n'), big = lines[lines.length - 1];
  return spr(pos, 40, (g) => {
    P(g, -1, -30, 2, 30, '#6b4423'); P(g, -9, -2, 18, 2, '#6b4423');
    P(g, -16, -46, 32, 22, '#8a5a32'); P(g, -14, -44, 28, 18, '#2c3436');
    g.save(); g.textAlign = 'center'; g.fillStyle = '#f4f1e8'; g.font = '600 4.6px "Segoe UI", Arial, sans-serif';
    g.fillText(lines.length > 1 ? lines[0] : 'Citronnade', 0, -38.5);
    g.fillStyle = '#ffe46a'; g.font = '800 8px "Segoe UI", Arial, sans-serif'; g.fillText(big, 0, -29.5); g.restore();
  }, 1.3);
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
    g.font = '600 ' + l.size + 'px ' + chalk; g.fillStyle = l.c; g.textAlign = 'center'; g.fillText(l.s, x + w / 2, ly); g.restore();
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
