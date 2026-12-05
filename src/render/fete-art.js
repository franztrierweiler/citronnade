// Images plein cadre en 2D de la fête nationale : la photo de la Patrouille de France prise par un touriste (14 juillet,
// bastille.js) et le gros plan de l'interview de Camille par l'équipe de télévision (13 juillet, tv13.js). Façon bande
// dessinée, comme closeups-art.js. Pur : n'utilise que le contexte 2D reçu, testable sous Node avec un faux contexte.
import { drawJetSide } from './paf13-art.js';
import { wrapWords, frSpaces } from '../lecture.js';

export const PHOTO_SHOW = 2;      // secondes réelles de la photo plein écran
export const INTERVIEW_SHOW = 3.6; // secondes réelles du gros plan de l'interview
export const CHANNEL = {name:'CANAL MOUETTE', short:'CM', color:'#1d6fd1', color2:'#f2b21a'}; // chaîne inventée

const INK = '#15171d', LW = 3.5;
const FONT = '"Comic Sans MS", "Segoe Print", "Trebuchet MS", cursive';
const SMOKE = {white:'#f6f6f6', blue:'#3a66d8', red:'#e0403a'};
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => a + (b - a) * t;
function ink(g, fill, path, w = LW) {
  g.beginPath(); path();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
const ell = (g, x, y, rx, ry, fill, w = LW, rot = 0) => ink(g, fill, () => g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2), w);
function line(g, pts, w = LW, col = INK) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
  g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}

// ---------- logo de la chaîne inventée : mouette dans un carré bleu ----------
export function channelLogo(g, x, y, s = 1) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = CHANNEL.color; g.beginPath(); g.roundRect(-22, -22, 44, 44, 8); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-14, -2); g.quadraticCurveTo(-7, -11, 0, -1); g.quadraticCurveTo(7, -11, 14, -2); g.stroke(); // mouette
  g.fillStyle = CHANNEL.color2; g.beginPath(); g.arc(9, 10, 5, 0, Math.PI * 2); g.fill(); // soleil
  g.restore();
}

// ---------- photo de la Patrouille ----------
// kind : 'formation' (8 Alpha Jet en flèche, fumées tricolores) ou 'heart' (cœur de fumée rouge et flèche) ; t : 0 à PHOTO_SHOW
export function drawPhoto(g, kind, t, W = 960, H = 540) {
  const a = clamp(t / 0.25) * (1 - clamp((t - (PHOTO_SHOW - 0.3)) / 0.3));
  if (a <= 0) return;
  g.save(); g.scale(W / 960, H / 540);
  g.globalAlpha = a * 0.55; g.fillStyle = '#000000'; g.fillRect(0, 0, 960, 540); g.globalAlpha = a;
  const PW = 560, PH = 380, z = 0.9 + 0.1 * ease(t / 0.35);
  g.translate(480, 262); g.rotate(-0.035); g.scale(z, z);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-PW / 2 - 18, -PH / 2 - 14, PW + 50, PH + 100); // ombre
  g.fillStyle = '#fbfaf5'; g.fillRect(-PW / 2 - 24, -PH / 2 - 22, PW + 48, PH + 96); // tirage à bord blanc
  g.save(); g.beginPath(); g.rect(-PW / 2, -PH / 2, PW, PH); g.clip(); g.translate(-PW / 2, -PH / 2);
  const sk = g.createLinearGradient(0, 0, 0, PH); sk.addColorStop(0, '#2d79cc'); sk.addColorStop(0.7, '#7fbcec'); sk.addColorStop(1, '#cfe8f8'); g.fillStyle = sk; g.fillRect(0, 0, PW, PH);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [x, y, r] of [[70, 300, 40], [110, 290, 50], [160, 305, 36], [430, 60, 28], [465, 52, 34], [500, 64, 24]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  if (kind === 'heart') heartPhoto(g, PW, PH); else formationPhoto(g, PW, PH);
  // un bout de lampadaire et de drapeau en bas : prise depuis la digue
  g.fillStyle = '#3a3f46'; g.fillRect(PW - 46, PH - 150, 7, 150); g.beginPath(); g.arc(PW - 42, PH - 152, 12, Math.PI, 0); g.fill();
  [['#2f5fd0', 0], ['#ffffff', 1], ['#d8312f', 2]].forEach(([c, i]) => { g.fillStyle = c; g.fillRect(PW - 39 + i * 14, PH - 140, 14, 26); });
  g.fillStyle = 'rgba(255,240,200,0.12)'; g.fillRect(0, 0, PW, PH); // grain chaud de la photo
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.strokeRect(-PW / 2, -PH / 2, PW, PH);
  g.fillStyle = '#2a2f6a'; g.font = `bold 30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('14 juillet, Villers-sur-Mer', 0, PH / 2 + 38);
  g.restore();
  if (t < 0.18) { g.save(); g.fillStyle = `rgba(255,255,255,${0.9 * (1 - t / 0.18)})`; g.fillRect(0, 0, W, H); g.restore(); } // éclair du déclencheur
}
function formationPhoto(g, PW, PH) {
  // flèche de 8 avions (le leader devant à droite), fumées qui s'étirent vers la gauche
  const F = [[0, 0, 'white'], [-1, -1, 'blue'], [-1, 1, 'red'], [-2, -2, 'blue'], [-2, 2, 'red'], [-3, -3, 'blue'], [-3, 3, 'red'], [-2.3, 0, 'white']];
  for (const [b, l, c] of F) {
    const x = 400 + b * 62 + Math.abs(l) * 6, y = 170 + l * 34 - b * 10, s = 0.085;
    g.save(); g.globalAlpha = 0.85; g.fillStyle = SMOKE[c];
    g.beginPath(); g.moveTo(x - 1000 * s, y - 2); g.quadraticCurveTo(x - 300, y - 8, -40, y + 22); g.lineTo(-40, y + 52); g.quadraticCurveTo(x - 300, y + 14, x - 1000 * s, y + 3); g.closePath(); g.fill();
    g.restore();
  }
  for (const [b, l] of F) drawJetSide(g, {x:400 + b * 62 + Math.abs(l) * 6, y:170 + l * 34 - b * 10, s:0.085, rot:-0.08});
}
function heartPhoto(g, PW, PH) {
  const cx = 290, cy = 190, k = 7.2, pt = (u) => [cx + k * 16 * Math.sin(u) ** 3, cy - k * (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u))];
  g.save(); g.strokeStyle = SMOKE.red; g.globalAlpha = 0.85; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [w, al] of [[30, 0.35], [18, 0.85]]) {
    g.lineWidth = w; g.globalAlpha = al; g.beginPath();
    for (let i = 0; i <= 60; i++) { const [x, y] = pt(i / 60 * Math.PI * 2); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  g.globalAlpha = 0.9; g.strokeStyle = SMOKE.white; g.lineWidth = 14; g.beginPath(); g.moveTo(40, 330); g.lineTo(520, 70); g.stroke(); // la flèche
  g.restore();
  drawJetSide(g, {x:536, y:60, s:0.07, rot:-0.5});
  for (const [x, y, r] of [[cx - 30, cy - 92, 0.6], [cx + 34, cy - 88, -0.6]]) drawJetSide(g, {x, y, s:0.06, rot:r});
}

// ---------- gros plan de l'interview : Camille derrière sa table, micro à bonnette tendu par la journaliste ----------
export function drawInterview(g, t, text, W = 960, H = 540) {
  const a = clamp(t / 0.3) * (1 - clamp((t - (INTERVIEW_SHOW - 0.35)) / 0.35));
  if (a <= 0) return;
  const k = clamp(t / INTERVIEW_SHOW);
  g.save(); g.globalAlpha = a; g.scale(W / 960, H / 540);
  g.beginPath(); g.rect(0, 0, 960, 540); g.clip();
  // fond : auvent rayé jaune et blanc, mer, digue
  const sk = g.createLinearGradient(0, 0, 0, 300); sk.addColorStop(0, '#4f9ee0'); sk.addColorStop(1, '#cfe9fa'); g.fillStyle = sk; g.fillRect(0, 0, 960, 540);
  g.fillStyle = '#2f7fb8'; g.fillRect(0, 250, 960, 70); g.fillStyle = '#e3cf9c'; g.fillRect(0, 320, 960, 30); g.fillStyle = '#9c4f46'; g.fillRect(0, 350, 960, 190);
  for (let i = 0; i < 14; i++) { const x = i * 72 - 8; ink(g, i % 2 ? '#ffffff' : '#f2c230', () => { g.moveTo(x, 0); g.lineTo(x + 72, 0); g.lineTo(x + 72, 44); g.arc(x + 36, 44, 36, 0, Math.PI); g.closePath(); }, 2.5); }
  // Camille : t-shirt jaune, cheveux châtains, grand sourire
  const bob = Math.sin(t * 7) * 2, cx = 400, cy = 290 + bob;
  ink(g, '#f2c230', () => { g.moveTo(cx - 150, 560); g.quadraticCurveTo(cx - 140, cy + 120, cx - 60, cy + 104); g.lineTo(cx + 60, cy + 104); g.quadraticCurveTo(cx + 140, cy + 120, cx + 150, 560); g.closePath(); });
  ink(g, '#f2c7a5', () => g.roundRect(cx - 24, cy + 70, 48, 44, 10)); // cou
  ell(g, cx, cy, 104, 112, '#f2c7a5'); // tête
  ell(g, cx - 104, cy + 10, 18, 26, '#f2c7a5'); ell(g, cx + 104, cy + 10, 18, 26, '#f2c7a5'); // oreilles
  ink(g, '#8a5a32', () => { g.moveTo(cx - 108, cy - 10); g.quadraticCurveTo(cx - 120, cy - 120, cx - 10, cy - 122); g.quadraticCurveTo(cx + 110, cy - 128, cx + 108, cy - 12); g.quadraticCurveTo(cx + 70, cy - 70, cx + 20, cy - 74); g.quadraticCurveTo(cx - 30, cy - 50, cx - 60, cy - 72); g.quadraticCurveTo(cx - 90, cy - 50, cx - 108, cy - 10); g.closePath(); }); // cheveux
  const blink = (t % 1.7) > 1.6;
  for (const s of [-1, 1]) {
    if (blink) line(g, [[cx + s * 40 - 12, cy + 4], [cx + s * 40 + 12, cy + 4]], 4);
    else { ell(g, cx + s * 40, cy + 2, 14, 17, '#ffffff', 3); ell(g, cx + s * 40 + 4, cy + 5, 8, 10, '#3b2a1e', 0); ell(g, cx + s * 40 + 7, cy, 3, 3, '#ffffff', 0); }
    line(g, [[cx + s * 40 - 14, cy - 28], [cx + s * 40 + 14, cy - 32 + (s > 0 ? 2 : 0)]], 5, '#6a4426');
    ell(g, cx + s * 66, cy + 40, 16, 9, 'rgba(240,120,110,0.45)', 0); // joues roses
  }
  const talk = 0.5 + 0.5 * Math.abs(Math.sin(t * 11)); // bouche qui parle
  ink(g, '#8a2a2a', () => { g.moveTo(cx - 34, cy + 50); g.quadraticCurveTo(cx, cy + 50 + 34 * talk, cx + 34, cy + 50); g.quadraticCurveTo(cx, cy + 58, cx - 34, cy + 50); g.closePath(); }, 3);
  // micro à bonnette tendu de la droite, cube au logo de la chaîne
  const mx = mix(700, 610, ease(k * 3)), my = 300;
  line(g, [[960, 470], [mx + 150, my + 110]], 50); line(g, [[960, 470], [mx + 150, my + 110]], 42, '#2a3550'); // bras de la journaliste (veste)
  line(g, [[mx + 140, my + 100], [mx + 30, my + 10]], 24); line(g, [[mx + 140, my + 100], [mx + 30, my + 10]], 17, '#2b2d33'); // manche du micro
  ink(g, '#f0c6a0', () => g.ellipse(mx + 128, my + 92, 30, 22, -0.7, 0, Math.PI * 2)); // main
  for (let i = 0; i < 4; i++) line(g, [[mx + 112 + i * 9, my + 74 + i * 4], [mx + 128 + i * 9, my + 88 + i * 4]], 2, '#c99a78'); // doigts
  g.save(); g.translate(mx + 72, my + 50); g.rotate(-0.7 + Math.PI / 2 - 0.15);
  ink(g, CHANNEL.color, () => g.roundRect(-28, -24, 56, 48, 6)); channelLogo(g, 0, 0, 0.85); g.restore();
  // bonnette : boule de fourrure grise, poils sur le pourtour
  const bx = mx - 6, by = my - 24;
  ell(g, bx, by, 50, 48, '#6a6c73');
  g.strokeStyle = '#8d9097'; g.lineWidth = 2.2; g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { const an = i / 70 * Math.PI * 2, r = 30 + (i * 7 % 17); g.beginPath(); g.moveTo(bx + Math.cos(an) * r * 0.9, by + Math.sin(an) * r * 0.86); g.lineTo(bx + Math.cos(an + 0.08) * (r + 10), by + Math.sin(an + 0.08) * (r + 9)); g.stroke(); }
  g.strokeStyle = '#55575d'; for (let i = 0; i < 26; i++) { const an = i / 26 * Math.PI * 2; g.beginPath(); g.moveTo(bx + Math.cos(an) * 48, by + Math.sin(an) * 46); g.lineTo(bx + Math.cos(an) * 56, by + Math.sin(an) * 53); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(bx - 18, by - 20, 18, 10, -0.6, 0, Math.PI * 2); g.fill();
  // viseur de la caméra : coins, REC, logo
  g.strokeStyle = '#ffffff'; g.lineWidth = 4;
  for (const [x, y, dx, dy] of [[30, 30, 1, 1], [930, 30, -1, 1], [30, 510, 1, -1], [930, 510, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * 40); g.lineTo(x, y); g.lineTo(x + dx * 40, y); g.stroke(); }
  if ((t % 1) < 0.6) { g.fillStyle = '#e8312a'; g.beginPath(); g.arc(62, 62, 10, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ffffff'; g.font = 'bold 24px "Segoe UI", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('REC', 80, 63);
  channelLogo(g, 880, 104, 0.9);
  g.font = 'bold 14px "Segoe UI", Arial, sans-serif'; g.textAlign = 'right'; g.fillText(CHANNEL.name, 852, 104);
  // bandeau de télévision : la réplique de Camille
  if (text) {
    const lines = wrapWords(frSpaces(text), 40);
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(60, 420, 840, 26 + lines.length * 34);
    g.fillStyle = CHANNEL.color; g.fillRect(60, 404, 210, 26); g.fillStyle = '#ffffff'; g.font = 'bold 17px "Segoe UI", Arial, sans-serif'; g.textAlign = 'left'; g.fillText('CAMILLE, VENDEUR', 72, 418);
    g.fillStyle = INK; g.font = `bold 28px ${FONT}`;
    lines.forEach((l, i) => g.fillText(l, 76, 450 + i * 34));
  }
  g.restore();
}

// ---------- mini reportage du matin du 14 : petit téléviseur en vignette (en haut à gauche, place des vignettes d'anims-art.js) ----------
export const TVBOX = {x:12, y:104, w:216, h:150};
/** Téléviseur : journaliste au micro devant la digue de Villers, logo de la chaîne, bandeau « EN DIRECT – VILLERS-SUR-MER » ;
 *  m : minutes de jeu depuis le début (bouche, défilement) ; text : réplique du moment (bulle à droite du téléviseur) ou null. */
export function drawTvNews(g, m, text, a = 1) {
  const {x, y, w, h} = TVBOX, sx = x + 14, sy = y + 12, sw = w - 28, sh = h - 44;
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(x + 3, y + 4, w, h, 14); g.fill();
  ink(g, '#2b2e34', () => g.roundRect(x, y, w, h - 14, 14), 3); // caisse du téléviseur
  ink(g, '#3a3e46', () => g.roundRect(x + w / 2 - 34, y + h - 16, 68, 12, 4), 2.5); // pied
  g.save(); g.beginPath(); g.roundRect(sx, sy, sw, sh, 6); g.clip();
  const sk = g.createLinearGradient(0, sy, 0, sy + sh); sk.addColorStop(0, '#5aa7e6'); sk.addColorStop(1, '#cfe9fa'); g.fillStyle = sk; g.fillRect(sx, sy, sw, sh);
  g.fillStyle = '#2f7fb8'; g.fillRect(sx, sy + sh * 0.42, sw, sh * 0.16); g.fillStyle = '#e3cf9c'; g.fillRect(sx, sy + sh * 0.58, sw, sh * 0.08);
  g.fillStyle = '#9c4f46'; g.fillRect(sx, sy + sh * 0.66, sw, sh); // digue de briques
  g.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) g.fillRect(sx + i * 22 + 4, sy + sh * 0.6, 12, 6); // cabines de plage
  g.strokeStyle = '#e8e8e8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx, sy + sh * 0.66); g.lineTo(sx + sw, sy + sh * 0.66); g.stroke(); // garde-corps
  // journaliste : veste framboise, cheveux bruns, micro au logo de la chaîne
  const jx = sx + sw * 0.38, jy = sy + sh * 0.5, talk = Math.abs(Math.sin(m * 9));
  ink(g, '#c23a5a', () => { g.moveTo(jx - 26, sy + sh); g.quadraticCurveTo(jx - 24, jy + 22, jx, jy + 20); g.quadraticCurveTo(jx + 24, jy + 22, jx + 26, sy + sh); g.closePath(); }, 2);
  ell(g, jx, jy, 13, 15, '#f0c6a0', 2);
  ink(g, '#4a2a1a', () => { g.moveTo(jx - 15, jy + 10); g.quadraticCurveTo(jx - 18, jy - 20, jx, jy - 17); g.quadraticCurveTo(jx + 18, jy - 20, jx + 15, jy + 10); g.quadraticCurveTo(jx + 10, jy - 6, jx, jy - 9); g.quadraticCurveTo(jx - 10, jy - 6, jx - 15, jy + 10); g.closePath(); }, 2);
  g.fillStyle = INK; g.beginPath(); g.arc(jx - 4.5, jy - 1, 1.6, 0, Math.PI * 2); g.arc(jx + 4.5, jy - 1, 1.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#9a2a3a'; g.beginPath(); g.ellipse(jx, jy + 7, 3.5, 1 + 2.4 * talk, 0, 0, Math.PI * 2); g.fill();
  line(g, [[jx + 12, jy + 26], [jx + 9, jy + 13]], 3, '#2b2d33');
  ell(g, jx + 9, jy + 10, 4, 4.4, '#62646b', 1.5); g.fillStyle = CHANNEL.color; g.fillRect(jx + 6, jy + 15, 6, 5);
  channelLogo(g, sx + sw - 16, sy + 15, 0.42);
  // bandeau du direct
  g.fillStyle = '#e8312a'; g.fillRect(sx, sy + sh - 20, 66, 20); g.fillStyle = 'rgba(15,20,40,0.92)'; g.fillRect(sx + 66, sy + sh - 20, sw - 66, 20);
  g.fillStyle = '#ffffff'; g.font = 'bold 10px "Segoe UI", Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  if ((m * 1.5) % 1 < 0.75) { g.beginPath(); g.arc(sx + 7, sy + sh - 10, 3, 0, Math.PI * 2); g.fill(); }
  g.fillText('EN DIRECT', sx + 13, sy + sh - 10);
  g.fillText('– VILLERS-SUR-MER', sx + 70, sy + sh - 10);
  g.restore();
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + sw * 0.4, sy); g.lineTo(sx, sy + sh * 0.7); g.closePath(); g.fill(); // reflet de l'écran
  ink(g, null, () => g.roundRect(sx, sy, sw, sh, 6), 2.5);
  g.fillStyle = '#e8312a'; g.beginPath(); g.arc(x + w - 18, y + h - 22, 2.5, 0, Math.PI * 2); g.fill(); // voyant
  if (text) { // bulle de la journaliste, à droite du téléviseur
    const lines = wrapWords(frSpaces(text), 30);
    g.font = `bold 16px ${FONT}`;
    const bw = Math.max(...lines.map((l) => g.measureText(l).width || l.length * 8)) + 24, bh = lines.length * 20 + 14, bx = x + w + 14, by = y + 18;
    ink(g, '#ffffff', () => { g.moveTo(bx + 4, by + bh / 2 - 8); g.lineTo(jx + 20, jy - 4); g.lineTo(bx + 4, by + bh / 2 + 8); g.closePath(); }, 2.5);
    ink(g, '#ffffff', () => g.roundRect(bx, by, bw, bh, 12), 2.5);
    g.fillStyle = '#ffffff'; g.fillRect(bx - 1, by + bh / 2 - 7, 6, 14);
    g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, bx + 12, by + 17 + i * 20));
  }
  g.restore();
}
