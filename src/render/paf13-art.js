// Répétition du 13 juillet (paf13.js) : séquence « cockpit » en 2D plein cadre. Vue de côté, depuis un avion qui vole à
// côté de la patrouille, au-dessus de la mer : Alpha Jet bleu à bandes blanche et rouge, verrière, pilote casqué (visière
// teintée, masque à oxygène et son tuyau, gants), fumées tricolores, équipiers au loin. Trois plans, une réplique radio
// chacun : le leader, puis un équipier qui fait le salut militaire (main à la tempe), puis le même équipier.
// Pur : n'utilise que le contexte 2D reçu (aucun global des moteurs), testable sous Node avec un faux contexte.
import { wrapWords, frSpaces } from '../lecture.js';

export const CW = 960, CH = 540;          // repère du dessin (mis à l'échelle de l'écran)
export const SHOT = 4.6;                   // secondes réelles par plan (une réplique lue par plan)
export const FADE = 0.45;                  // fondu d'entrée et de sortie (s)
export const COCKPIT = [
  {who:'lead', call:'Athos Leader', text:'On voit Camille, le vendeur de citronnade.'},
  {who:'wing', call:'Athos 2', text:'Respect à ce petit.'},
  {who:'wing', call:'Athos 2', text:'C’est un exemple pour tous.'},
];
export const COCKPIT_TOTAL = SHOT * COCKPIT.length;

const INK = '#15171d', LW = 3.5;
const FONT = '"Comic Sans MS", "Segoe Print", "Trebuchet MS", cursive';
const JET = {blue:'#1f3c86', blueHi:'#3460b8', blueLo:'#142a62', white:'#f3f4f6', red:'#d8312f', belly:'#dfe4ea', metal:'#8c939c', dark:'#0e1117'};
const SUIT = '#22305c', SUIT_D = '#161f3d', GLOVE = '#c9a77a', GLOVE_D = '#9c7d55', HELMET = '#f5f6f4', MASK = '#4b524b', MASK_D = '#30352f';
const SMOKE = {white:'#f6f6f6', blue:'#3a66d8', red:'#e0403a'};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const seg = (k, a, b) => ease((k - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;

/** Plan à l'instant t (s) : {i, k (0 à 1 dans le plan), local (s depuis son début), line}, ou null une fois fini. */
export function shotAt(t) {
  if (!(t >= 0) || t >= COCKPIT_TOTAL) return null;
  const i = Math.min(COCKPIT.length - 1, Math.floor(t / SHOT)), local = t - i * SHOT;
  return {i, k:local / SHOT, local, line:COCKPIT[i]};
}

// ---------- primitives ----------
function ink(g, fill, path, w = LW) {
  g.beginPath(); path();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
const ell = (g, x, y, rx, ry, fill, w, rot = 0) => ink(g, fill, () => g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2), w);
function line(g, pts, w = LW, col = INK) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
  g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
function vgrad(g, y0, y1, stops) { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); return gr; }

// ---------- fond : ciel, nuages, mer qui défile, voilier à l'horizon ----------
const HZ = 318;
function backdrop(g, t) {
  g.fillStyle = vgrad(g, 0, HZ, ['#2f7fd0', '#62a6e6', '#b8def7']); g.fillRect(0, 0, CW, HZ);
  for (let i = 0; i < 5; i++) { // cumulus qui filent vers la gauche (l'avion va vers la droite)
    const w = 150 + (i % 3) * 50, x = ((i * 263 + 120 - t * (26 + i * 6)) % (CW + 400) + CW + 400) % (CW + 400) - 200, y = 50 + (i * 71) % 150;
    g.fillStyle = 'rgba(255,255,255,0.92)';
    for (const [dx, dy, r] of [[0, 0, 0.26], [0.22, -0.12, 0.3], [0.48, -0.04, 0.24], [0.68, 0.04, 0.18], [0.32, 0.08, 0.22]]) {
      g.beginPath(); g.arc(x + dx * w, y + dy * w, r * w * 0.55, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(160,185,210,0.35)'; g.beginPath(); g.ellipse(x + w * 0.36, y + w * 0.12, w * 0.42, w * 0.05, 0, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = vgrad(g, HZ, CH, ['#5d93bf', '#2f6fa3', '#1b527f']); g.fillRect(0, HZ, CW, CH - HZ);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, HZ, CW, 2);
  const bx = ((700 - t * 9) % (CW + 80) + CW + 80) % (CW + 80) - 40; // voilier au loin
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(bx, HZ - 2); g.lineTo(bx + 7, HZ - 22); g.lineTo(bx + 9, HZ - 2); g.fill();
  g.fillStyle = '#3a3a44'; g.fillRect(bx - 4, HZ - 2, 16, 3);
  g.save(); g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { // écume : défile d'autant plus vite qu'elle est près
    const y = HZ + 6 + ((i * 37) % 100) / 100 * (CH - HZ), near = (y - HZ) / (CH - HZ), v = 60 + near * 900, len = 8 + near * 70;
    const x = ((i * 211 - t * v) % (CW + 120) + CW + 120) % (CW + 120) - 60;
    g.lineWidth = 1 + near * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.stroke();
  }
  g.restore();
}

// ---------- fumée qui sort de la tuyère, vers la gauche ----------
function smoke(g, x, y, s, color, t, len = 1600) {
  g.save(); g.fillStyle = SMOKE[color] || color;
  const N = 28, top = [], bot = [];
  for (let k = 0; k <= N; k++) { // panache continu qui s'élargit et ondule
    const u = k / N, px = x - u * len, r = 9 + u * 60, wob = Math.sin(t * 5 + u * 9) * 6 * u;
    top.push([px, y + wob - r + u * 14]); bot.push([px, y + wob + r + u * 14]);
  }
  g.globalAlpha = 0.8; g.beginPath(); g.moveTo(top[0][0], top[0][1]);
  for (const p of top.slice(1)) g.lineTo(p[0], p[1]);
  for (const p of bot.reverse()) g.lineTo(p[0], p[1]);
  g.closePath(); g.fill();
  g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; // volutes plus claires
  for (let k = 1; k < 9; k++) { const u = k / 9, r = 9 + u * 60; g.beginPath(); g.ellipse(x - u * len, y + u * 14 - r * 0.35 + Math.sin(t * 5 + u * 9) * 6 * u, r * 0.9, r * 0.35, 0, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

// ---------- Alpha Jet de profil (vers la droite) ; repère local : origine au siège avant, y vers le bas ----------
const bodyPath = (g) => {
  g.moveTo(436, 22); g.quadraticCurveTo(330, -16, 200, -40); g.lineTo(-360, -58); g.quadraticCurveTo(-520, -66, -700, -58);
  g.lineTo(-965, -46); g.lineTo(-990, 6); g.quadraticCurveTo(-720, 66, -420, 84); g.lineTo(110, 86); g.quadraticCurveTo(330, 76, 436, 22); g.closePath();
};
const canopyPath = (g) => {
  g.moveTo(200, -40); g.quadraticCurveTo(150, -122, 50, -138); g.quadraticCurveTo(-90, -152, -235, -134); g.quadraticCurveTo(-322, -112, -362, -57); g.closePath();
};
const HEAD = [28, -92], HR = 36; // casque du pilote avant (tête tournée vers nous, aux trois quarts)
const SKIN = '#f1c6a3', SKIN_D = '#d9a07c';

/** Pilote : casque, visière, masque et tuyau ; pose {turn (0 profil, 1 face), tilt (regard vers le bas), visor:'down'|'up',
 *  eyes:'open'|'smile', arm:'down'|'point'|'salute', armK, talk}. */
function pilot(g, p, t) {
  const [hx, hy0] = HEAD, hy = hy0 + (p.tilt || 0) * 3, r = HR, turn = p.turn ?? 0.8;
  ell(g, 0, -36, 64, 32, SUIT); // épaules dans la combinaison bleu marine
  line(g, [[-44, -60], [-10, -20]], 10, '#c8b48a'); line(g, [[44, -58], [18, -20]], 10, '#c8b48a'); // bretelles du harnais
  ink(g, SUIT_D, () => { g.moveTo(hx - 22, hy + 26); g.lineTo(hx + 20, hy + 26); g.lineTo(hx + 24, hy + 46); g.lineTo(hx - 26, hy + 46); g.closePath(); }, 2.5); // col
  g.save(); g.translate(hx, hy); g.rotate((p.tilt || 0) * 0.12);
  const fx = mix(r * 0.42, r * 0.06, turn); // milieu du visage (vers l'avant de profil, au centre de face)
  // coque blanche brillante, bande bleue sur le dessus, petit drapeau sur le côté
  const sh = g.createRadialGradient(-r * 0.35, -r * 0.5, r * 0.15, 0, 0, r * 1.15); sh.addColorStop(0, '#ffffff'); sh.addColorStop(0.65, HELMET); sh.addColorStop(1, '#bfc5cc');
  ell(g, 0, 0, r, r * 1.05, sh);
  g.save(); g.beginPath(); g.ellipse(0, 0, r - 2, r * 1.05 - 2, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = JET.blue; g.fillRect(fx - r * 0.2, -r * 1.2, r * 0.4, r * 0.75);
  g.fillStyle = '#ffffff'; g.fillRect(fx - r * 0.05, -r * 1.2, r * 0.1, r * 0.75);
  g.fillStyle = JET.red; g.fillRect(fx - r * 0.2, -r * 0.47, r * 0.4, r * 0.06);
  const dx = fx - r * 0.95; [['#2f5fd0', 0], ['#ffffff', 1], ['#d8312f', 2]].forEach(([c, i]) => { g.fillStyle = c; g.fillRect(dx + i * 5, -r * 0.05, 5, 10); });
  g.restore();
  // visage (visière relevée) ou visière teintée baissée
  const vw = r * 0.68, top = -r * 0.42, bot = r * 0.14;
  const visorShape = () => { g.moveTo(fx - vw, top); g.quadraticCurveTo(fx, top - r * 0.1, fx + vw, top); g.quadraticCurveTo(fx + vw * 1.04, bot - r * 0.04, fx + vw * 0.6, bot); g.lineTo(fx - vw * 0.6, bot); g.quadraticCurveTo(fx - vw * 1.04, bot - r * 0.04, fx - vw, top); g.closePath(); };
  if (p.visor === 'up') {
    ink(g, SKIN, visorShape, 3);
    const ey = -r * 0.14 + (p.tilt || 0) * 2;
    for (const s of [-1, 1]) {
      const ex = fx + s * r * 0.27;
      if (p.eyes === 'smile') { g.strokeStyle = INK; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.arc(ex, ey + 4, 7, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
      else { ell(g, ex, ey, 6, 7.5, '#ffffff', 2); ell(g, ex + 1.5, ey + 1 + (p.tilt || 0) * 2, 3.6, 4.2, '#3b2a1e', 0); ell(g, ex + 2.6, ey - 0.6, 1.3, 1.3, '#ffffff', 0); }
      line(g, [[ex - 7, ey - 12 + (s < 0 ? 1 : 0)], [ex + 7, ey - 13]], 3, '#5a3a24');
    }
    // visière relevée : bande teintée sous le bord du casque
    const vg = g.createLinearGradient(0, -r * 0.8, 0, -r * 0.4); vg.addColorStop(0, '#2a3242'); vg.addColorStop(1, '#5f7290');
    ink(g, vg, () => { g.moveTo(fx - vw * 1.05, -r * 0.42); g.quadraticCurveTo(fx, -r * 1.0, fx + vw * 1.05, -r * 0.42); g.quadraticCurveTo(fx, -r * 0.56, fx - vw * 1.05, -r * 0.42); g.closePath(); }, 2.5);
    g.strokeStyle = 'rgba(200,230,255,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(fx - vw * 0.5, -r * 0.62); g.quadraticCurveTo(fx, -r * 0.78, fx + vw * 0.5, -r * 0.64); g.stroke();
  } else {
    const vg = g.createLinearGradient(0, top, 0, bot); vg.addColorStop(0, '#1d232c'); vg.addColorStop(0.55, '#36435a'); vg.addColorStop(1, '#7a8faf');
    ink(g, vg, visorShape, 3);
    g.strokeStyle = 'rgba(190,225,255,0.8)'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(fx - vw * 0.6, -r * 0.28); g.quadraticCurveTo(fx, -r * 0.38, fx + vw * 0.7, -r * 0.2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(fx + vw * 0.5, -r * 0.12, 5, 2.6, -0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,214,90,0.5)'; g.beginPath(); g.ellipse(fx - vw * 0.35, -r * 0.05, 7, 3, 0.2, 0, Math.PI * 2); g.fill(); // reflet du soleil
  }
  // masque à oxygène : coque gris-vert, soupape métallique, sangles agrafées au casque
  const my = r * 0.5, mw = r * 0.42;
  for (const s of [-1, 1]) { line(g, [[fx + s * mw * 0.9, my - r * 0.12], [fx + s * r * 0.86, r * 0.02]], 5, '#2a2e2a'); ell(g, fx + s * r * 0.86, r * 0.02, 4.5, 4.5, '#c8ccd2', 2); }
  ink(g, MASK, () => { g.moveTo(fx - mw, my - r * 0.22); g.quadraticCurveTo(fx, my - r * 0.42, fx + mw, my - r * 0.22);
    g.quadraticCurveTo(fx + mw * 0.95, my + r * 0.3, fx, my + r * 0.42); g.quadraticCurveTo(fx - mw * 0.95, my + r * 0.3, fx - mw, my - r * 0.22); g.closePath(); }, 3);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(fx - mw * 0.45, my - r * 0.05, mw * 0.22, r * 0.2, 0.3, 0, Math.PI * 2); g.fill();
  ell(g, fx, my + r * 0.12, r * 0.15, r * 0.15, '#b9bfc6', 2.5);
  ell(g, fx, my + r * 0.12, r * 0.06, r * 0.06, '#5f666f', 0);
  g.restore();
  // tuyau annelé qui descend dans le cockpit
  const tx = hx + fx, ty = hy + r * 0.92;
  const hose = [[tx, ty], [tx + 8, ty + 20], [tx + 4, ty + 40], [tx - 10, ty + 64]];
  line(g, hose, 14); line(g, hose, 9, '#3d423d');
  for (let i = 1; i < 9; i++) { const u = i / 9, a = hose[Math.floor(u * 3)], b = hose[Math.floor(u * 3) + 1], f = u * 3 % 1; const x = mix(a[0], b[0], f), y = mix(a[1], b[1], f); line(g, [[x - 5, y], [x + 5, y + 1]], 1.6, '#5a605a'); }
  if (p.talk) { // ondes radio à côté du masque
    g.save(); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3;
    for (let i = 0; i < 3; i++) { const ph = (t * 2.2 + i / 3) % 1; g.globalAlpha = 1 - ph; g.beginPath(); g.arc(hx + fx + r * 0.55, hy + r * 0.62, 10 + ph * 24, -0.8, 0.8); g.stroke(); }
    g.restore();
  }
}

// bras droit du pilote (côté de la vue) : tête tournée vers nous, sa tempe droite est à gauche du visage à l'écran
function arm(g, p, t) {
  const [hx, hy0] = HEAD, hy = hy0 + (p.tilt || 0) * 3, r = HR, k = ease(p.armK ?? 0), S = [hx - 30, hy + 52];
  const fx = mix(r * 0.42, r * 0.06, p.turn ?? 0.8);
  const poses = {
    down:{E:[S[0] + 10, S[1] + 46], H:[S[0] + 60, S[1] + 64], rot:0.2},
    point:{E:[S[0] + 70, S[1] - 2], H:[S[0] + 132, S[1] - 18], rot:0.45, index:true},
    salute:{E:[hx - r * 1.55, hy + r * 0.55], H:[hx + fx - r * 0.78, hy - r * 0.38], rot:-1.05, open:true},
  };
  const from = poses.down, to = poses[p.arm] || from;
  const E = [mix(from.E[0], to.E[0], k), mix(from.E[1], to.E[1], k)], H = [mix(from.H[0], to.H[0], k), mix(from.H[1], to.H[1], k)];
  const snap = p.arm === 'salute' && k >= 1 ? Math.sin(t * 9) * 0.5 : 0; // main bien raide
  line(g, [S, E], 32); line(g, [S, E], 26, SUIT);
  line(g, [E, H], 28); line(g, [E, H], 22, SUIT);
  const C = [mix(E[0], H[0], 0.78), mix(E[1], H[1], 0.78)];
  line(g, [C, H], 24); line(g, [C, H], 18, GLOVE_D); // manchette du gant
  g.save(); g.translate(H[0], H[1] + snap); g.rotate(mix(from.rot, to.rot, k));
  if (to.open && k > 0.55) { // main à plat, doigts serrés, le bout des doigts au bord du casque : le salut
    ink(g, GLOVE, () => g.roundRect(-6, -10, 46, 20, 9), 3);
    line(g, [[10, -3.5], [38, -3.5]], 1.6, GLOVE_D); line(g, [[10, 3.5], [38, 3.5]], 1.6, GLOVE_D);
    ell(g, 4, 11, 10, 5.5, GLOVE, 2.5, 0.35);
  } else {
    ell(g, 6, 0, 17, 14, GLOVE);
    if (to.index && k > 0.5) ink(g, GLOVE, () => g.roundRect(14, -6, 30, 11, 5.5), 2.5);
    for (let i = 0; i < 3; i++) line(g, [[12, -7 + i * 5], [19, -6 + i * 5]], 1.6, GLOVE_D);
  }
  g.restore();
}

/** Avion vu de côté : o = {x, y, s, num, smoke, pilot (pose ou null : pilote réduit à une silhouette), t}. */
export function drawJetSide(g, o) {
  const {s, t = 0} = o;
  g.save(); g.translate(o.x, o.y); g.rotate(o.rot || 0); g.scale(s, s);
  if (o.smoke) smoke(g, -990, -14, 1, o.smoke, t, o.smokeLen ?? 1800);
  // dérive à chevrons blanc et rouge, plan fixe arrière
  ink(g, JET.blue, () => { g.moveTo(-640, -56); g.lineTo(-860, -250); g.lineTo(-985, -250); g.lineTo(-962, -48); g.closePath(); });
  g.save(); g.beginPath(); g.moveTo(-640, -56); g.lineTo(-860, -250); g.lineTo(-985, -250); g.lineTo(-962, -48); g.closePath(); g.clip();
  [[JET.white, 0], [JET.red, 1], [JET.white, 2]].forEach(([c, i]) => { g.fillStyle = c; g.beginPath(); const x0 = -700 - i * 42; g.moveTo(x0, -60); g.lineTo(x0 - 150, -230); g.lineTo(x0 - 186, -230); g.lineTo(x0 - 36, -60); g.closePath(); g.fill(); });
  g.restore();
  ink(g, JET.blueLo, () => { g.moveTo(-760, -34); g.lineTo(-985, -42); g.lineTo(-985, -28); g.lineTo(-780, -22); g.closePath(); }, 2.5);
  // fuselage : bleu dessus, ventre clair, bandes blanche et rouge qui remontent vers le nez
  const bg = g.createLinearGradient(0, -60, 0, 86); bg.addColorStop(0, JET.blueHi); bg.addColorStop(0.35, JET.blue); bg.addColorStop(0.62, JET.blueLo); bg.addColorStop(1, JET.blueLo);
  ink(g, bg, () => bodyPath(g), 0);
  g.save(); g.beginPath(); bodyPath(g); g.clip();
  g.fillStyle = JET.belly; g.beginPath(); g.moveTo(436, 30); g.quadraticCurveTo(200, 46, -100, 50); g.lineTo(-1000, 30); g.lineTo(-1000, 120); g.lineTo(440, 120); g.closePath(); g.fill();
  const band = (y0, h, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(440, y0 - 30); g.quadraticCurveTo(250, y0 + 4, -60, y0 + 6); g.lineTo(-1000, y0 - 14); g.lineTo(-1000, y0 - 14 + h); g.lineTo(-60, y0 + 6 + h); g.quadraticCurveTo(250, y0 + 4 + h, 440, y0 - 30 + h); g.closePath(); g.fill(); };
  band(14, 16, JET.white); band(30, 13, JET.red);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(430, 14); g.quadraticCurveTo(300, -14, 180, -30); g.lineTo(-700, -46); g.lineTo(-700, -36); g.lineTo(180, -20); g.quadraticCurveTo(300, -4, 430, 18); g.closePath(); g.fill(); // reflet
  g.strokeStyle = 'rgba(10,20,50,0.45)'; g.lineWidth = 1.6; // lignes de panneaux et rivets
  for (const x of [300, 230, -420, -560, -760]) { g.beginPath(); g.moveTo(x, -70); g.lineTo(x - 6, 90); g.stroke(); }
  g.fillStyle = 'rgba(10,20,50,0.35)'; for (let x = -900; x < 380; x += 26) { g.beginPath(); g.arc(x, -50 + (x > 200 ? (x - 200) * 0.12 : 0) + 6, 1.4, 0, Math.PI * 2); g.fill(); }
  g.restore();
  ink(g, null, () => bodyPath(g));
  ink(g, JET.dark, () => { g.moveTo(436, 22); g.lineTo(404, 10); g.quadraticCurveTo(414, 30, 404, 36); g.closePath(); }, 2); // pointe du nez
  line(g, [[436, 22], [482, 20]], 3, '#30343a');
  // entrée d'air, carénage, aile vue par la tranche, cocarde, numéro
  ink(g, '#2a4c9e', () => { g.moveTo(-120, -44); g.quadraticCurveTo(-90, -6, -112, 30); g.lineTo(-520, 26); g.quadraticCurveTo(-560, -10, -520, -46); g.closePath(); }, 2.5);
  ink(g, '#1a1d24', () => g.ellipse(-122, -8, 16, 36, 0, 0, Math.PI * 2), 3);
  ink(g, '#c3c8cf', () => { g.ellipse(-122, -8, 16, 36, 0, -Math.PI / 2, Math.PI / 2); }, 0); g.lineWidth = 5; g.strokeStyle = '#c3c8cf'; g.beginPath(); g.ellipse(-122, -8, 16, 36, 0, -Math.PI / 2, Math.PI / 2); g.stroke();
  ink(g, JET.blueLo, () => { g.moveTo(-330, -54); g.lineTo(-660, -40); g.lineTo(-690, -30); g.lineTo(-360, -40); g.closePath(); }, 2.5);
  ell(g, -380, -6, 25, 25, '#2f5fd0', 2.5); ell(g, -380, -6, 16, 16, '#ffffff', 0); ell(g, -380, -6, 8, 8, '#d8312f', 0);
  if (o.num) { g.font = `bold 46px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = INK; g.strokeText(o.num, 300, 8); g.fillStyle = '#ffffff'; g.fillText(o.num, 300, 8); }
  // cockpit : intérieur sombre, auvent des instruments, sièges éjectables, pilote, verrière
  g.save(); g.beginPath(); canopyPath(g); g.clip();
  g.fillStyle = '#272c36'; g.fillRect(-380, -150, 600, 120);
  ink(g, '#2e3440', () => g.roundRect(-196, -112, 44, 70, 8), 2.5); // siège arrière vide (la patrouille vole seule à bord)
  ink(g, '#e2b42a', () => g.roundRect(-188, -132, 28, 22, 6), 2.5); for (let i = 0; i < 4; i++) line(g, [[-186 + i * 7, -130], [-182 + i * 7, -112]], 2, INK);
  ink(g, '#2e3440', () => g.roundRect(-48, -120, 40, 80, 8), 2.5); // appui-tête du siège avant
  ink(g, '#e2b42a', () => g.roundRect(-42, -138, 28, 20, 6), 2.5);
  if (o.pilot) { pilot(g, o.pilot, t); arm(g, o.pilot, t); } else { ell(g, HEAD[0], HEAD[1], HR, HR, HELMET, 2.5); ell(g, HEAD[0] + 14, HEAD[1] - 4, 16, 10, '#2c3440', 0); }
  ink(g, '#111318', () => { g.moveTo(200, -40); g.lineTo(170, -62); g.quadraticCurveTo(140, -76, 112, -70); g.lineTo(104, -44); g.closePath(); }, 2.5); // auvent
  ink(g, 'rgba(140,230,170,0.35)', () => { g.moveTo(140, -72); g.lineTo(152, -104); g.lineTo(160, -102); g.lineTo(150, -70); g.closePath(); }, 2); // collimateur
  g.restore();
  const cg = g.createLinearGradient(0, -140, 0, -40); cg.addColorStop(0, 'rgba(210,236,252,0.42)'); cg.addColorStop(1, 'rgba(150,200,235,0.16)');
  ink(g, cg, () => canopyPath(g), 0);
  g.save(); g.beginPath(); canopyPath(g); g.clip(); // reflets du ciel sur la verrière
  g.fillStyle = 'rgba(255,255,255,0.45)';
  for (const [x, w] of [[120, 26], [70, 10], [-150, 30], [-205, 9]]) { g.beginPath(); g.moveTo(x, -140); g.lineTo(x + w, -140); g.lineTo(x + w - 70, -40); g.lineTo(x - 70, -40); g.closePath(); g.fill(); }
  g.restore();
  line(g, [[152, -44], [92, -128]], 9, JET.metal); // arceau du pare-brise
  line(g, [[-96, -50], [-100, -146]], 8, JET.metal);
  ink(g, null, () => canopyPath(g), LW);
  line(g, [[200, -40], [-362, -57]], 7, '#3a3f48'); line(g, [[200, -40], [-362, -57]], 2.5, '#9aa1aa'); // rebord de la verrière
  g.restore();
}

// ---------- bulle radio ----------
function radioBubble(g, text, call, tip, pop) {
  const lines = wrapWords(frSpaces(text), 20), fs = 34, lh = 42, pad = 22;
  g.save(); g.font = `bold ${fs}px ${FONT}`;
  const w = Math.max(...lines.map((l) => g.measureText(l).width), 160) + pad * 2, h = lines.length * lh + pad * 1.4;
  const x1 = Math.min(tip[0] - 50, CW - 24), x0 = Math.max(24, x1 - w), y0 = 38, cx = x0 + w / 2;
  g.translate(x1, y0 + h); g.scale(pop, pop); g.translate(-x1, -(y0 + h));
  // queue en éclair (la voix arrive par la radio), du coin bas droit vers le casque
  const bx = x0 + w - 70, by = y0 + h - 3, ex = tip[0] - 8, ey = tip[1] - 8, mx = (bx + ex) / 2, my = (by + ey) / 2;
  ink(g, '#ffffff', () => { g.moveTo(bx - 16, by); g.lineTo(mx - 6, my - 4); g.lineTo(mx - 18, my + 6); g.lineTo(ex, ey); g.lineTo(mx + 14, my - 8); g.lineTo(mx + 26, my - 16); g.lineTo(bx + 22, by); g.closePath(); }, 4);
  ink(g, '#ffffff', () => g.roundRect(x0, y0, w, h, 22), 4.5);
  g.fillStyle = '#ffffff'; g.fillRect(bx - 13, by - 7, 34, 10);
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, cx, y0 + pad * 0.7 + lh / 2 + i * lh));
  // indicatif d'appel
  g.font = 'bold 17px "Segoe UI", Arial, sans-serif';
  const cw = g.measureText(call.toUpperCase()).width + 46;
  ink(g, JET.blue, () => g.roundRect(x0 + 18, y0 - 15, cw, 28, 14), 3);
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.fillText(call.toUpperCase(), x0 + 40, y0 - 1);
  g.strokeStyle = '#ffffff'; g.lineWidth = 2; for (let i = 1; i <= 2; i++) { g.beginPath(); g.arc(x0 + 30, y0 - 1, i * 4, -0.9, 0.9); g.stroke(); }
  g.restore();
}

// ---------- plans ----------
// Chaque plan : avion principal (position, échelle), pose du pilote, équipiers au loin.
function shotLayout(i, k, local, t) {
  const bob = Math.sin(t * 2.3) * 4, drift = (k - 0.5) * -24;
  if (i === 0) return {main:{x:566 + drift, y:486 + bob, s:2.0, num:'1', smoke:'white', smokeLen:900,
    pilot:{turn:0.72, tilt:0.7, visor:'down', arm:'point', armK:seg(k, 0.12, 0.3) * (1 - seg(k, 0.86, 1)), talk:local > 0.3}},
  far:[{x:330 + drift * 0.4, y:182, s:0.17, smoke:'blue'}, {x:150 + drift * 0.4, y:205, s:0.13, smoke:'red'}]};
  const salute = i === 1 ? seg(k, 0.06, 0.24) : 1 - seg(k, 0.72, 0.88);
  const s = i === 1 ? 2.0 : 2.3;
  return {main:{x:600 - 28 * s + drift, y:(i === 1 ? 300 : 306) + 92 * s + bob, s, num:'2', smoke:'blue', smokeLen:900,
    rot:i === 2 ? Math.sin(t * 3.1) * 0.012 : 0,
    pilot:{turn:0.85, tilt:0.2, visor:'up', eyes:i === 2 && k > 0.6 ? 'smile' : 'open', arm:'salute', armK:salute, talk:local > 0.3}},
  far:[{x:890 + drift * 0.4, y:150, s:0.2, smoke:'white', num:'1'}, {x:250 + drift * 0.4, y:196, s:0.15, smoke:'red'}]};
}
/** Bord du casque du pilote principal, en haut à gauche, à l'écran (pointe de la bulle). */
export function headPoint(main) {
  const x = HEAD[0] - HR * 0.95, y = HEAD[1] - HR * 0.55;
  return [main.x + x * main.s, main.y + y * main.s];
}

/** Séquence cockpit à l'instant t (s, 0 à COCKPIT_TOTAL), dans un écran W × H. */
export function drawCockpit(g, t, W = CW, H = CH) {
  const sh = shotAt(t); if (!sh) return;
  const a = clamp(t / FADE) * (1 - clamp((t - (COCKPIT_TOTAL - FADE)) / FADE));
  g.save(); g.globalAlpha = a; g.scale(W / CW, H / CH);
  g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
  backdrop(g, t);
  const L = shotLayout(sh.i, sh.k, sh.local, t);
  for (const f of L.far) drawJetSide(g, {...f, t, smokeLen:2400});
  drawJetSide(g, {...L.main, t});
  if (sh.local > 0.2) radioBubble(g, sh.line.text, sh.line.call, headPoint(L.main), 0.75 + 0.25 * ease((sh.local - 0.2) / 0.22));
  // passage d'un plan au suivant : éclair blanc
  const cut = Math.min(sh.local, sh.i > 0 ? sh.local : 9);
  if (sh.i > 0 && cut < 0.18) { g.fillStyle = `rgba(255,255,255,${0.8 * (1 - cut / 0.18)})`; g.fillRect(0, 0, CW, CH); }
  // cartouche : où l'on est
  g.font = 'bold 16px "Segoe UI", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  const cap = 'Patrouille de France : répétition pour le 14 juillet', cw = g.measureText(cap).width + 24;
  g.fillStyle = 'rgba(15,20,35,0.72)'; g.beginPath(); g.roundRect(16, CH - 44, cw, 30, 8); g.fill();
  g.fillStyle = '#ffffff'; g.fillText(cap, 28, CH - 29);
  g.restore();
}
