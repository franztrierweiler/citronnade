// Équipe de télévision de la fête nationale (n° 284) : le 13 juillet (veille du 14 juillet au programme), après la répétition
// de la Patrouille (paf13.js), le camion régie de la chaîne inventée « Canal Mouette » (fourgon de colibri.js repeint en
// bleu, parabole sur le toit, mât d'antenne) se gare au bout de la digue ; deux techniciens déchargent des caisses, posent
// deux caméras sur trépied face à la mer et tirent les câbles. Puis une journaliste (micro à bonnette) et un caméraman
// (caméra à l'épaule) interviewent Camille au bout de la table (visite du stand, place réservée) ; gros plan 2D de
// l'interview (fete-art.js). Camion, caméras et câbles restent jusqu'au soir du 14 ; le 14, un caméraman filme derrière
// la première caméra. Le 14 à 9 h, mini reportage de la chaîne sur un petit téléviseur en vignette, en haut à gauche (n° 286) :
// la journaliste annonce la Patrouille, les Rafale et les avions de transport (bulles successives).
// Plan pur et testé sous Node ; ambiance seule : ventes inchangées.
import { BUB } from '../lecture.js';
import { registerAnimations } from './registry.js';
import { builder, box } from './mesh-kit.js';
import { colibriModel, colibriPose, colibriWorld, colibriDecals, COLIBRI } from './colibri.js';
import { isRehearsal, rehearsalMinute, DUR as PAF13_DUR } from './paf13.js';
import { BASTILLE_DAY, PASSES, NIGHT_END } from './bastille.js';
import { CHANNEL, channelLogo, drawInterview, INTERVIEW_SHOW, drawTvNews } from './fete-art.js';

export const TV_N = 284, NEWS_N = 286;
/** Répliques du reportage du 14 au matin : texte entier et bulles successives (chacune lisible). */
export const NEWS_LINES = ['Événement ici à Villers : la Patrouille de France survolera la ville pour le 14 juillet.',
  'Et l’armée de l’air survolera la mer avec des Rafale et des avions de transport de troupes.'];
export const NEWS_BUBBLES = ['Événement ici à Villers :', 'la Patrouille de France survolera la ville pour le 14 juillet.',
  'Et l’armée de l’air survolera la mer avec des Rafale', 'et des avions de transport de troupes.'];
export const NEWS_T = 2, NEWS_LEAD = 2;
export const newsDur = () => NEWS_LEAD + NEWS_BUBBLES.length * BUB + 2;
/** Bulle du reportage à la minute m depuis son début, ou null. */
export const newsBubble = (m) => { const i = Math.floor((m - NEWS_LEAD) / BUB); return m >= NEWS_LEAD && i < NEWS_BUBBLES.length ? NEWS_BUBBLES[i] : null; };
export const TV_TX = {
  tech:'Demain, on filme la Patrouille en direct !', tech2:'Attention au câble !', camille:'La télé est là pour demain !',
  question:'Que pensez-vous de la venue de la Patrouille de France ?',
  answer:'C’est exceptionnel que la Patrouille de France vienne à Villers !',
  live:'On est en direct sur Canal Mouette !',
};
/** Échange de l'interview, dans l'ordre : [{who:'v' (journaliste) | 'c' (Camille), text}]. */
export const interviewSteps = () => [{who:'v', text:TV_TX.question}, {who:'c', text:TV_TX.answer}];

export const VAN = {x:23, z:7.6};
export const TRIPODS = [{x:11.5, z:8.75}, {x:15.5, z:8.75}];
export const INSTALL = 64;            // minutes de déchargement et d'installation
const WALK = 1.2;                     // pas des techniciens (m par minute de jeu)
const SPOT = [0.55, 3.15], LANE = 5.8;
const DAY_END = 900;

/** Vrai le 13 (installation) et le 14 (caméras en place) quand le 14 juillet est au programme. */
export const tvDay = (day, state) => (isRehearsal(day, state) ? 13 : day === BASTILLE_DAY && isRehearsal(day - 1, state) ? 14 : 0);

/** Items du jour : 'tv-van' (camion, caméras, techniciens ; toute la journée à partir de l'arrivée) et, le 13, 'tv-interview'. */
export function planTv(day, state, ctx = {}) {
  const k = tvDay(day, state);
  if (!k) return [];
  if (k === 14) return [{n:TV_N, kind:'tv-van', t:0, dur:NIGHT_END, arrive:null, live:true}, {n:NEWS_N, kind:'tv-news', t:NEWS_T, dur:newsDur()}];
  const paf = rehearsalMinute(ctx.timeline, ctx.invite), t0 = paf + PAF13_DUR + 15; // après la répétition, sans la chevaucher
  const out = [{n:TV_N, kind:'tv-van', t:t0, dur:DAY_END - t0, arrive:0}];
  const steps = interviewSteps(), visit = ctx.visitDur ? ctx.visitDur(steps) : 12 + steps.length * BUB, walk = 6;
  const want = t0 + INSTALL + 8, reserve = ctx.reserve || ((t) => t), dur = walk + visit + walk;
  const t = reserve(want, dur);
  const inv = ctx.invite; // partie d'un jour gris : Camille chez les voisins
  if (t + dur < (ctx.CLOSE ?? 720) - 10 && !(inv && t < inv[1] && t + dur > inv[0])) out.push({n:TV_N, kind:'tv-interview', t, dur, steps, visit, walk});
  return out;
}

// ---------- techniciens : allers-retours du camion aux trépieds, une caisse dans les bras à l'aller ----------
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
/** Pose d'un technicien i (0 ou 1) à la minute m depuis l'arrivée : {x, z, carry, walk, done} ; done : caméras posées. */
export function techPose(i, m) {
  const tp = TRIPODS[i], from = [VAN.x - 2.8, VAN.z - 1.2], to = [tp.x + 0.6, tp.z - 0.7], L = Math.hypot(to[0] - from[0], to[1] - from[1]), leg = L / WALK;
  const start = 4 + i * 3, trip = 2 * leg + 4, n = 3; // trois allers-retours (caisse, trépied, caméra) puis le câble
  const u = m - start;
  if (u < 0) return {x:from[0], z:from[1], carry:false, walk:false, done:false, trips:0};
  if (u >= n * trip) return {x:to[0] - 0.5, z:to[1] - 0.3, carry:false, walk:false, done:true, trips:n};
  const k = Math.floor(u / trip), r = u - k * trip;
  if (r < leg) return {x:lerp(from[0], to[0], r / leg), z:lerp(from[1], to[1], r / leg), carry:true, walk:true, done:false, trips:k};
  if (r < leg + 2) return {x:to[0], z:to[1], carry:false, walk:false, done:false, trips:k + 1};
  if (r < 2 * leg + 2) return {x:lerp(to[0], from[0], (r - leg - 2) / leg), z:lerp(to[1], from[1], (r - leg - 2) / leg), carry:false, walk:true, done:false, trips:k + 1};
  return {x:from[0], z:from[1], carry:false, walk:false, done:false, trips:k + 1};
}

// ---------- maillages (cache) ----------
const BLUE = '#1d6fd1', BLUE_D = '#1857a8', DARK = '#23272c', GREY = '#9aa1a8', METAL = '#c4c9ce', CASE = '#3a3f46', CASE_E = '#b8bec4';
let vanCache = null;
/** Camion régie : fourgon blanc à bande bleue, parabole et mât sur le toit (repère local de colibri.js, puis pose). */
function vanMeshes(p) {
  if (vanCache?.key === `${p.x}|${p.z}|${p.yaw}`) return vanCache.out;
  const K = colibriModel(), recolor = (m) => ({faces:m.faces.map((f) => (f.c === '#e8741a' ? {...f, c:BLUE} : f)), verts:m.verts.map((v) => colibriWorld(p, v))});
  const b = builder(), H = COLIBRI.H, W = COLIBRI.WID;
  box(b, [1.2, H, W / 2 - 0.25], [1.7, H + 0.18, W / 2 + 0.25], GREY); // socle de la parabole
  box(b, [1.4, H + 0.18, W / 2 - 0.05], [1.5, H + 0.62, W / 2 + 0.05], METAL); // bras
  // parabole : disque de 0,62 m, tournée vers le ciel du sud (vers le large)
  const C = [1.45, H + 0.86, W / 2 + 0.05], R = 0.62, n = 14, nrm = [0, 0.6, 0.8], u = [1, 0, 0], v = [0, 0.8, -0.6];
  const ring = (r, d) => Array.from({length:n}, (_, k) => { const a = 2 * Math.PI * k / n; return [C[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r + nrm[0] * d, C[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r + nrm[1] * d, C[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r + nrm[2] * d]; });
  const outer = ring(R, 0.12), inner = ring(R * 0.45, 0.02), hub = [C[0] - nrm[0] * 0.02, C[1] - nrm[1] * 0.02, C[2] - nrm[2] * 0.02];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; b.f([inner[k], outer[k], outer[k2], inner[k2]], k % 2 ? '#eef1f3' : '#e2e6ea'); b.f([hub, inner[k], inner[k2]], '#d7dce0'); }
  const tip = [C[0] + nrm[0] * 0.55, C[1] + nrm[1] * 0.55, C[2] + nrm[2] * 0.55]; // tête de réception sur trois bras
  for (const k of [0, 5, 10]) b.f([outer[k], tip, [tip[0] + 0.02, tip[1], tip[2]], [outer[k][0] + 0.02, outer[k][1], outer[k][2]]], GREY);
  box(b, [tip[0] - 0.06, tip[1] - 0.06, tip[2] - 0.06], [tip[0] + 0.06, tip[1] + 0.06, tip[2] + 0.06], DARK);
  box(b, [0.35, H, W / 2 - 0.06], [0.47, H + 1.9, W / 2 + 0.06], METAL); // mât télescopique et antenne
  box(b, [0.25, H + 1.9, W / 2 - 0.16], [0.57, H + 2.0, W / 2 + 0.16], '#e23b2e');
  box(b, [2.6, H, 0.2], [3.3, H + 0.12, W - 0.2], '#d9dde2'); // climatiseur de la régie
  const extra = b.mesh();
  const out = [recolor(K.body), ...K.wheels.map(recolor), ...K.rims.map((r) => recolor(r.mesh)), recolor(K.shadow),
    {faces:extra.faces, verts:extra.verts.map((v2) => colibriWorld(p, v2))}];
  vanCache = {key:`${p.x}|${p.z}|${p.yaw}`, out};
  return out;
}
/** Logo du flanc : carré de la chaîne, nom, « Régie mobile », antenne. */
const vanLogo = (sgn) => (g) => {
  const ux = (x) => (x - 1.75) * 100 * sgn;
  g.fillStyle = BLUE_D; g.fillRect(ux(3.5), -70, (ux(0.1) - ux(3.5)), 6);
  g.save(); g.translate(ux(2.85), -10); channelLogo(g, 0, 0, 1.5); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#1f2a44'; g.font = 'italic 900 40px "Segoe UI", Arial, sans-serif'; g.fillText(CHANNEL.name, ux(1.35), 0, 240);
  g.fillStyle = '#56606e'; g.font = '600 16px "Segoe UI", Arial, sans-serif'; g.fillText('Régie mobile · direct', ux(1.35), 24, 240);
  g.fillStyle = '#ffffff'; g.font = '700 15px "Segoe UI", Arial, sans-serif'; g.fillText('Canal Mouette, la télé de la côte', ux(1.6), 70, 300);
};
const tripodCache = new Map();
/** Caméra sur trépied tournée vers le large (+z) ; tilt : objectif levé vers le ciel (pendant les passages). */
export function tripodMesh(tp, tilt = 0) {
  const key = `${tp.x}|${tp.z}|${tilt}`;
  if (tripodCache.has(key)) return tripodCache.get(key);
  const b = builder(), {x, z} = tp, top = 1.35, leg = (dx, dz) => { const f = [x + dx, 0, z + dz]; b.f([[x - 0.02, top, z], [x + 0.02, top, z], [f[0] + 0.02, 0, f[2]], [f[0] - 0.02, 0, f[2]]], DARK); };
  leg(-0.45, -0.3); leg(0.45, -0.3); leg(0, 0.45);
  box(b, [x - 0.1, top - 0.05, z - 0.1], [x + 0.1, top + 0.08, z + 0.1], '#3a3f46'); // rotule
  const lift = tilt * 0.22;
  box(b, [x - 0.14, top + 0.08, z - 0.32], [x + 0.14, top + 0.36, z + 0.2 + lift * 0.2], {side:'#2b2f36', top:'#3d434b', front:'#1d2024'}); // corps
  box(b, [x - 0.09, top + 0.12 + lift * 0.6, z + 0.2], [x + 0.09, top + 0.3 + lift, z + 0.52], {side:'#1d2024', front:'#3a6a9a'}); // objectif
  box(b, [x - 0.04, top + 0.36, z - 0.2], [x + 0.04, top + 0.44, z + 0.05], DARK); // poignée
  box(b, [x + 0.14, top + 0.18, z - 0.3], [x + 0.2, top + 0.3, z - 0.12], '#e8312a'); // voyant
  box(b, [x - 0.3, top - 0.02, z - 0.55], [x - 0.27, top + 0.02, z - 0.1], METAL); // manche
  const m = b.mesh(); tripodCache.set(key, m); return m;
}
/** Câble posé au sol, du camion au trépied (bande sombre, quelques ondulations). */
export function cableMesh(tp, k = 1) {
  const b = builder(), a = [VAN.x - 2.2, VAN.z + 0.6], e = [tp.x, tp.z - 0.2], N = 10, w = 0.035;
  for (let i = 0; i < N * k; i++) {
    const p = (j) => { const u = j / N; return [lerp(a[0], e[0], u), lerp(a[1], e[1], u) + Math.sin(u * 9) * 0.18]; };
    const p0 = p(i), p1 = p(i + 1);
    b.f([[p0[0], 0.015, p0[1] - w], [p1[0], 0.015, p1[1] - w], [p1[0], 0.015, p1[1] + w], [p0[0], 0.015, p0[1] + w]], '#1a1c20');
  }
  return b.mesh();
}
const caseMesh = (x, z, i) => { const b = builder(); box(b, [x - 0.3, 0, z - 0.2], [x + 0.3, 0.42, z + 0.2], {side:CASE, top:'#4a5058'}); box(b, [x - 0.31, 0.38, z - 0.21], [x + 0.31, 0.43, z + 0.21], CASE_E); void i; return b.mesh(); };
const CASES = [caseMesh(VAN.x - 3.6, VAN.z - 0.9, 0), caseMesh(VAN.x - 4.4, VAN.z - 0.7, 1), caseMesh(TRIPODS[1].x + 1.1, TRIPODS[1].z - 0.5, 2)];

// ---------- dessin ----------
const say = (api, s, text, who) => api.bubble([s.pos[0], s.h + 0.35, s.pos[2]], text, who);
const atStand = (api) => { const c = api.scene?.camille?.pos, p = api.pos?.CAMILLE; return !!c && !!p && Math.hypot(c[0] - p[0], c[2] - p[2]) < 0.6; };
// caisse noire tenue devant soi ; caméra à l'épaule
const drawCarry = (g, o) => { const y = -o.h * 0.55; g.fillStyle = CASE; g.fillRect(-7, y - 3, 14, 8); g.fillStyle = CASE_E; g.fillRect(-7, y - 3, 14, 1.5); };
const drawShoulderCam = (g, o) => { const y = -o.h * 0.86; g.fillStyle = '#22262c'; g.fillRect(-2, y - 3, 13, 6); g.fillStyle = '#3a6a9a'; g.fillRect(10, y - 2, 3, 4); g.fillStyle = '#e8312a'; g.fillRect(0, y - 4, 1.5, 1.5); };
const drawMic = (g, o) => { const y = -o.h * 0.6; g.strokeStyle = '#2b2d33'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(5, y + 2); g.lineTo(11, y - 4); g.stroke();
  g.fillStyle = '#62646b'; g.beginPath(); g.ellipse(12, y - 6, 2.6, 3, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = BLUE; g.fillRect(9.6, y - 3.6, 2.6, 2.6); };
const withExtra = (spr, extra) => { if (!spr._tv) { const base = spr.draw; spr.draw = (g) => { base(g); extra(g, spr.o); }; spr._tv = true; } return spr; };
const pathAt = (pts, k) => { const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), tot = segs.reduce((a, b) => a + b, 0);
  let d = Math.max(0, Math.min(1, k)) * tot; for (let i = 0; i < segs.length; i++) { if (d <= segs[i]) { const u = segs[i] ? d / segs[i] : 0; return {x:lerp(pts[i][0], pts[i + 1][0], u), z:lerp(pts[i][1], pts[i + 1][1], u)}; } d -= segs[i]; }
  const e = pts[pts.length - 1]; return {x:e[0], z:e[1]}; };

function drawVan(it, m, api) {
  const sc = api.scene, arriving = it.arrive !== null && m < 3;
  const p = colibriPose(arriving ? VAN.x + (3 - m) * 9 : VAN.x, -1, VAN.z);
  if (arriving) p.roll = 0;
  for (const mesh of vanMeshes({...p, roll:0})) api.mesh(mesh);
  if (sc?.project && sc.camPos) for (const s of colibriDecals(p, sc.project, sc.camF, sc.camPos, false, vanLogo)) api.sprite(s, true);
  const inst = it.arrive === null ? INSTALL + 10 : m; // le 14 : tout est déjà installé
  const live = it.live && PASSES.some(([kind, t]) => it.t + m >= t && it.t + m < t + 28);
  TRIPODS.forEach((tp, i) => {
    const ps = techPose(i, inst);
    if (ps.trips >= 2 || ps.done) api.mesh(tripodMesh(tp, live ? 1 : 0));
    if (ps.trips >= 3 || ps.done) api.mesh(cableMesh(tp, ps.done ? 1 : 0.5));
  });
  if (inst > 6) api.mesh(CASES[0]);
  if (inst > 12) api.mesh(CASES[1]);
  if (inst > 20) api.mesh(CASES[2]);
  if (it.arrive !== null && m < INSTALL + 6) TRIPODS.forEach((tp, i) => { // techniciens au travail
    const ps = techPose(i, m), spr = withExtra(api.actor(`tv-tech${i}`, () => api.art.personSprite({shirt:i ? '#2a2f3a' : BLUE, pants:'#2b3046', hat:i === 0, walk:true}, `tv-tech-${i}`)),
      (g, o) => { if (o.carry) drawCarry(g, o); });
    spr.pos = [ps.x, 0, ps.z]; spr.o.walk = ps.walk && Math.floor(m * 3) % 2 === 0; spr.o.carry = ps.carry; api.sprite(spr);
    if (i === 0 && m >= 10 && m < 10 + BUB) say(api, spr, TV_TX.tech, 'tv-tech0');
    if (i === 1 && m >= 34 && m < 34 + BUB) say(api, spr, TV_TX.tech2, 'tv-tech1');
  });
  if (it.arrive !== null && m >= 18 && m < 18 + BUB && atStand(api)) api.bubble(api.camHead(), TV_TX.camille, 'camille');
  if (it.live && m >= 30) { // le 14 : un caméraman filme derrière la première caméra
    const tp = TRIPODS[0], spr = api.actor('tv-cam14', () => api.art.personSprite({back:true, walk:false, shirt:BLUE, pants:'#2b3046', hat:true}, 'tv-cam14'));
    spr.pos = [tp.x, 0, tp.z - 0.62]; api.sprite(spr, true);
    const first = PASSES[0][1] - it.t;
    if (m >= first + 3 && m < first + 3 + BUB) say(api, spr, TV_TX.live, 'tv-cam14');
  }
}

// interview : la journaliste devant, le caméraman derrière elle, caméra à l'épaule braquée sur Camille
function drawInterviewVisit(it, m, api) {
  const path = [[VAN.x - 4, LANE], [SPOT[0] + 0.4, LANE], SPOT], back = [[VAN.x - 4, LANE + 0.6], [SPOT[0] + 1.6, LANE], [SPOT[0] + 1.5, 3.7]];
  const walk = it.walk, talk = it.visit;
  const k = m < walk ? m / walk : m < walk + talk ? 1 : 1 - (m - walk - talk) / walk, walking = m < walk || m >= walk + talk;
  const j = withExtra(api.actor('tv-journ', () => api.art.personSprite({shirt:'#c23a5a', pants:'#2a2f3a', long:true, h:40, walk:true}, 'tv-journ')), drawMic);
  const c = withExtra(api.actor('tv-camop', () => api.art.personSprite({shirt:BLUE, pants:'#2b3046', hat:true, walk:true}, 'tv-camop')), drawShoulderCam);
  const pj = pathAt(path, k), pc = pathAt(back, k);
  j.pos = [pj.x, 0, pj.z]; c.pos = [pc.x, 0, pc.z];
  j.o.walk = c.o.walk = walking && Math.floor(m * 3) % 2 === 0;
  api.sprite(j); api.sprite(c);
  const idx = m < walk ? -1 : Math.floor((m - walk - 2) / BUB);
  const st = it.steps[idx];
  if (st && m < walk + talk) { if (st.who === 'c') api.bubble(api.camHead(), st.text, 'camille'); else say(api, j, st.text, 'tv-journ'); }
  // gros plan de l'interview pendant la réponse de Camille
  if (idx === 1 && hooks && !cur && !shown.has(it) && !api.flying() && !hooks.busy?.()) { shown.add(it); showInterview(st.text); }
}

let hooks = null, cur = null;
const shown = new WeakSet();
const nowS = () => (globalThis.performance?.now() ?? Date.now()) / 1000;
/** Gros plan de l'interview en cours ({t, text}) ou null. */
export const interviewNow = () => (cur ? {t:nowS() - cur.start, text:cur.text} : null);
/** Montre le gros plan tout de suite (banc, essais). */
export function showInterview(text = TV_TX.answer) { cur = {start:nowS(), text}; }

export function drawTv(it, m, api) {
  if (it.kind === 'tv-van') drawVan(it, m, api);
  else if (it.kind === 'tv-interview') drawInterviewVisit(it, m, api);
  else if (it.kind === 'tv-news' && !api.flying()) { // pas en vol ; fondu d'entrée et de sortie
    const a = Math.min(1, m / 0.8, (it.dur - m) / 0.8);
    api.overlay((g) => drawTvNews(g, m, newsBubble(m), a));
  }
}

registerAnimations({
  id:'tv13', plan:planTv, draw:drawTv,
  ui(h) {
    hooks = h;
    h.scene.overlays.add((g) => {
      if (!cur) return;
      const t = nowS() - cur.start;
      if (t >= INTERVIEW_SHOW || h.scene.flying) { cur = null; return; }
      drawInterview(g, t, cur.text, globalThis.RW || 960, globalThis.RH || 540);
    }, true);
  },
});
