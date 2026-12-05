// 14 juillet (J14, CDC § 9) : digue pavoisée, passants avec des petits drapeaux, fanfare l'après-midi (n° 87), passage de la
// Patrouille de France (n° 101 : 8 Alpha Jet arrivés de la mer, fumées bleu-blanc-rouge, vue depuis la digue), second passage
// avec un cœur de fumée et sa flèche (n° 182), retraite aux flambeaux au crépuscule, feu d'artifice au-dessus de la mer jusqu'à
// 23 h (vue drone de nuit, n° 96). D'après cdc/maquettes/quatorze-juillet.html et alphajet.html.
// La Patrouille vole de 13 h à 16 h 30 (PASSES : trois passages en flèche et deux cœurs) ; des touristes lèvent leur
// téléphone ou leur appareil, et la photo prise s'affiche en plein écran 2 s (fete-art.js) ; une dame crie « Vive l'armée ! ».
// Six Rafale passent côte à côte, sans fumée (n° 283, modèle de navy-art.js), vers 10 h (deux garçons en parlent) puis trois
// fois hors des passages de la Patrouille ; peu après le premier, trois avions de transport A400M survolent lentement la mer
// devant la plage, hélices qui tournent, grondement sourd (n° 285, a400m-art.js). En fin de matinée, entre deux passages
// des Rafale, quatre hélicoptères NH90 gris en échelon longent lentement la plage au-dessus de la mer, rotors qui tournent,
// battement des pales (n° 291, modèle de navy-art.js repeint ; bruit « nh90 » de navy.js) ; un enfant : « Quatre hélicoptères ! ».
// Positions pures (testées sous Node) ; module du registre (registry.js) ; ambiance seule : ventes inchangées.
// Soirée : nightEnd prolonge la nuit jusqu'à 23 h ; nightSpeed ralentit l'horloge pour les flambeaux et le feu (main.js).
import { BUB } from '../lecture.js';
import { rafaleMesh, rafaleFar } from './navy-art.js';
import { a400Body, a400Props, a400Far, PROP_STEPS } from './a400m-art.js';
import { nh90Body, nh90Rotor, NH, NH_HUB, NH_RADIUS } from './navy-art.js';
import { rotorDisc } from './heli3d.js';
import { drawPhoto, PHOTO_SHOW } from './fete-art.js';
import { registerAnimations } from './registry.js';
import { CAMERA } from './camera.js';
import { frameFlight } from './drone-view.js';
import { eventsOn } from '../sim/events.js';
import { jetMesh, lowJetMesh, placeJet, pavoisMesh, drawInstrument, drawHandFlag, drawLantern, lanternPoint, drawTrails, drawFireworks,
  drawGlows } from './bastille-art.js';

export const BASTILLE_DAY = 14;
export const NIGHT_END = 840;            // 23 h : fin de la soirée du 14 juillet
export const SMOKE_LIFE = 10;            // minutes de jeu avant qu'une fumée ne soit dissipée
export const SPARK_CAP = 240;            // étincelles du feu d'artifice dessinées au plus par image
const TIMES = {flags:45, rafales:60, transport:72, helicos:122, fanfare:300, patrouille:250, coeur:290, flambeaux:765, feu:810};
/** Passages de la Patrouille, de 13 h à 16 h 30 (minutes 240 à 450) : [type, minute]. */
export const PASSES = [['patrouille', 250], ['coeur', 290], ['patrouille', 335], ['coeur', 375], ['patrouille', 418]];
export const PAF_FROM = 240, PAF_TO = 450;
export const RAFALE_N = 283, TRANSPORT_N = 285, HELI_N = 291;
/** Passages des six Rafale : vers 10 h, puis hors de la Patrouille (13 h – 16 h 30) et de la fanfare. */
export const RAFALE_TIMES = [60, 160, 485, 585];
const DURS = {flags:200, rafales:34, transport:44, helicos:36, fanfare:150, patrouille:28, coeur:30, flambeaux:45, feu:NIGHT_END - TIMES.feu};
// BUB : durée d'une bulle, facteur de lecture compris (src/lecture.js)

export const B14_TX = {
  vive:'Vive le 14 juillet !', paf:'La Patrouille de France !', armee:'Vive l’armée !', photo:'Clic ! Je la prends en photo !',
  boy1:'On dirait que c’est l’armée de l’air !', boy2a:'Oui, c’est la fête nationale.', boy2b:'Cet après-midi, il y a la Patrouille de France !', bravo:'Bravo la patrouille !', heart:'Un cœur dans le ciel !',
  heli1:'Quatre hélicoptères !', heli2:'Des NH90 : ils volent bas, on les voit bien.',
  lampion:'Regarde mon lampion !', bleue:'Oh, la belle bleue !', rouge:'Ah, la belle rouge !', clap:'Bravo ! Bravo !',
};
export const bastilleTexts = () => Object.values(B14_TX);

// repère de la vue de jeu : D vers le large dans l'axe de la caméra, R vers la droite de l'écran
const CX = CAMERA.pos[0], CZ = CAMERA.pos[2];
const D = (() => { const x = CAMERA.target[0] - CX, z = CAMERA.target[2] - CZ, l = Math.hypot(x, z); return [x / l, z / l]; })();
const R = [D[1], -D[0]]; // (Dz, −Dx) : droite de l'écran
const at = (d, l, y) => [CX + D[0] * d + R[0] * l, y, CZ + D[1] * d + R[1] * l];
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------- programme du jour ----------

const isBastille = (day, state) => day === BASTILLE_DAY && eventsOn(state.seed, day).some((e) => e.id === '14juillet');
const crowd = (rng, n, x0, x1, z0, z1) => Array.from({length:n}, () => ({x:+lerp(x0, x1, rng()).toFixed(2), z:+lerp(z0, z1, rng()).toFixed(2)}));

/** Items du 14 juillet (vides les autres jours) ; ctx.rng : générateur propre au module. */
export function planBastille(day, state, ctx) {
  if (!isBastille(day, state)) return [];
  const r = ctx.rng, it = (kind, n, extra = {}) => ({n, kind, t:TIMES[kind] ?? 0, dur:DURS[kind], ...extra});
  const flags = Array.from({length:6}, () => ({x0:lerp(-40, 40, r()), dir:r() < 0.5 ? -1 : 1, lane:+lerp(5.0, 7.8, r()).toFixed(2)}));
  return [
    {n:1401, kind:'pavois', t:0, dur:NIGHT_END},
    it('flags', 1402, {kind:'drapeaux', walkers:flags}),
    ...RAFALE_TIMES.map((t, k) => ({n:RAFALE_N, kind:'rafales', t, dur:DURS.rafales, pass:k, ...(k === 0 ? {kids:[{x:4.2, z:9.0}, {x:5.4, z:9.1}]} : {})})),
    it('transport', TRANSPORT_N),
    it('helicos', HELI_N, {kids:[{x:7.6, z:9.0}, {x:8.6, z:9.15}]}),
    it('fanfare', 87),
    ...PASSES.map(([kind, t], k) => ({n:kind === 'coeur' ? 182 : 101, kind, t, dur:DURS[kind], pass:k, first:k === PASSES.findIndex((x) => x[0] === kind),
      spect:crowd(r, 6, -3, 13, 8.7, 9.3), lady:k === 2, photo:k % 2 === 0 || k === 1})),
    it('flambeaux', 1403, {colors:Array.from({length:TORCHES}, () => ['#ff6b4a', '#ffd34e', '#5ab0ff', '#ff8ad0'][Math.floor(r() * 4)])}),
    it('feu', 1404, {spect:crowd(r, 12, -5, 16, 8.6, 9.35), shells:planShells(r)}),
  ];
}

// ---------- Patrouille de France ----------

const PAF = {start:1700, end:-300, v:125, y:75};
const FORMATION = [[0, 0, 0], [-12, -3, 14], [12, -3, 14], [-24, -6, 28], [24, -6, 28], [-36, -9, 42], [36, -9, 42], [0, -4, 30]]; // latéral, hauteur, recul
const colorOf = (l) => (l < 0 ? 'blue' : l > 0 ? 'red' : 'white');
// cœur : approche au ras de l'eau, dessin (pointe en bas, creux en haut), dégagement croisé ; puis la flèche
const H = {d:560, y:40, s:2.0, app:4, draw:9, out:3};
const heartXY = (t) => [16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)];
const heartPt = (t) => { const [x, y] = heartXY(t); return at(H.d, H.s * x, H.y + H.s * y); };
const ARROW = {t0:14, t1:19.5, l0:-110, l1:110, y0:12, y1:68, d:550};

function patrouilleJets() {
  return FORMATION.map(([l, dy, back], i) => {
    const end = (PAF.start + back - PAF.end) / PAF.v;
    return {i, role:'paf', color:colorOf(l), fly:[0, end], smoke:[0, end], pos:(m) => at(PAF.start + back - PAF.v * m, l, PAF.y + dy)};
  });
}
function coeurJets() {
  const T0 = H.app, T1 = H.app + H.draw, T2 = T1 + H.out, bottom = heartPt(Math.PI), cusp = heartPt(0);
  const heart = [1, -1].map((side, i) => ({i, role:'heart', color:'red', fly:[0, T2], smoke:[T0, T1], pos:(m) => {
    if (m < T0) { const u = m / T0, p = at(lerp(1300, H.d, u), side * 3 * (1 - u), lerp(10, bottom[1], u)); return p; }
    if (m < T1) return heartPt(side * Math.PI * (1 - (m - T0) / H.draw));
    const u = (m - T1) / H.out, e = at(H.d, -side * 90, 95);
    return [lerp(cusp[0], e[0], u), lerp(cusp[1], e[1], u), lerp(cusp[2], e[2], u)];
  }}));
  const k = (l) => ARROW.t0 + (l - ARROW.l0) / (ARROW.l1 - ARROW.l0) * (ARROW.t1 - ARROW.t0);
  const arrow = {i:2, role:'arrow', color:'white', fly:[ARROW.t0, ARROW.t1], smoke:[k(-70), k(70)], pos:(m) => {
    const u = (m - ARROW.t0) / (ARROW.t1 - ARROW.t0);
    return at(ARROW.d, lerp(ARROW.l0, ARROW.l1, u), lerp(ARROW.y0, ARROW.y1, u));
  }};
  return [...heart, arrow];
}
const JETS = {patrouille:patrouilleJets(), coeur:coeurJets()};
/** Avions d'un passage : [{role, color, fly:[m0, m1], smoke:[m0, m1], pos(m)}] (m : minutes depuis le début de l'item). */
export const jetsOf = (it) => JETS[it.kind] || [];

/** Avion à la minute m : {pos, dir}, ou null hors de son vol. */
export function jetAt(j, m) {
  if (m < j.fly[0] || m > j.fly[1]) return null;
  const p = j.pos(m), e = 0.02, q = j.pos(Math.min(j.fly[1], m + e)), b = j.pos(Math.max(j.fly[0], m - e));
  const dir = [q[0] - b[0], q[1] - b[1], q[2] - b[2]], l = Math.hypot(...dir) || 1;
  return {pos:p, dir:dir.map((v) => v / l)};
}

const TRAIL_N = 24;
/** Traînée de fumée à la minute m : points du plus ancien au plus récent {p, age, w} ; la fumée retombe et s'élargit. */
export function trailOf(j, m) {
  const a = Math.max(j.smoke[0], m - SMOKE_LIFE), b = Math.min(m, j.smoke[1]);
  if (b <= a) return [];
  const out = [];
  for (let k = 0; k <= TRAIL_N; k++) {
    const tau = lerp(a, b, k / TRAIL_N), p = j.pos(tau), age = m - tau;
    out.push({p:[p[0], p[1] - 1 - 0.25 * age, p[2]], age, w:1.3 + 0.32 * age});
  }
  return out;
}

// ---------- fanfare, flambeaux ----------

const TORCHES = 11;
// dans la vue de jeu, rien n'est dessiné hors champ (promenade visible de x = -9 à 46 environ) ; vue drone : tout
const seen = (api, x) => api.flying?.() || (x > -10 && x < 47);
const INST = ['trompette', 'tambour', 'tuba', 'trompette', 'tambour', 'tuba', 'trompette'];
/** Musiciens à la minute m : deux files sur la promenade, de gauche à droite. */
export function fanfarePose(it, m) {
  return INST.map((inst, i) => ({i, inst, x:-22 + 0.4 * m - 1.8 * Math.floor(i / 2), z:6.4 + (i % 2) * 1.1, walk:Math.floor(m * 3) % 2 === 0}));
}
/** Retraite aux flambeaux : enfants et parents en colonne, lampions allumés. */
export function torchPose(it, m) {
  return Array.from({length:TORCHES}, (_, i) => ({i, x:-9 - 1.7 * i + 0.75 * m, z:5.6 + (i % 3) * 0.8, kid:i % 3 !== 1, walk:Math.floor(m * 4 + i) % 2 === 0}));
}

// ---------- feu d'artifice ----------

const RISE = 2.5, BURST = 4;
const PALETTE = [['#ffd34e', '#ff8a2a'], ['#ff5a7a', '#ffffff'], ['#6affa0', '#4ac8ff'], ['#5a8aff', '#ffffff'], ['#ff4040', '#ffd34e'], ['#c070ff', '#ff9ad0']];
function planShells(r) {
  const out = [], shell = (t0, n) => {
    const d = lerp(260, 340, r()), l = lerp(-50, 50, r()), p = at(d, l, 0), kinds = ['pivoine', 'pivoine', 'anneau', 'saule'];
    const kind = kinds[Math.floor(r() * kinds.length)], [c1, c2] = kind === 'saule' ? ['#ffcf6a', '#fff0b0'] : PALETTE[Math.floor(r() * PALETTE.length)];
    out.push({t0:+t0.toFixed(2), x:+p[0].toFixed(1), y:+lerp(20, 32, r()).toFixed(1), z:+p[2].toFixed(1), r:+lerp(13, 18, r()).toFixed(1), n, kind, c1, c2});
  };
  for (let t = 1; t <= 20; t += lerp(1.2, 2.0, r())) shell(t, 36 + Math.floor(r() * 13));
  for (let t = 20.5; t <= 23.5 + 1e-9; t += 0.3) shell(t, 40);
  return out;
}
const GOLDEN = Math.PI * (1 + Math.sqrt(5));
/** État du feu d'artifice à la minute m : fusées qui montent, étincelles (au plus cap : SPARK_CAP, moins sur un appareil
 *  lent), éclairs des bouquets. */
export function fireworksAt(it, m, cap = SPARK_CAP) {
  const rockets = [], bursts = [], flashes = [], sparks = [];
  for (const sh of it.shells) {
    if (m < sh.t0 || m >= sh.t0 + RISE + BURST) continue;
    if (m < sh.t0 + RISE) {
      const u = (m - sh.t0) / RISE, y = -2 + (sh.y + 2) * (1 - (1 - u) ** 2);
      rockets.push({p:[sh.x, y, sh.z], tail:[sh.x, Math.max(-2, y - 7), sh.z]});
    } else bursts.push(sh);
  }
  const per = bursts.length ? Math.floor(cap / bursts.length) : 0;
  for (const sh of bursts) {
    const tau = m - sh.t0 - RISE, a = 1 - tau / BURST;
    if (tau < 1) flashes.push({x:sh.x, z:sh.z, c:sh.c1, a:1 - tau});
    if (a <= 0.01) continue;
    const n = Math.min(sh.n, per), e = sh.r * (1 - Math.exp(-tau * 1.8)), drop = (sh.kind === 'saule' ? 1.5 : 0.8) * tau * tau;
    for (let j = 0; j < n; j++) { // indices pairs puis impairs : étincelles groupées par couleur (moins de changements d'état au dessin)
      const k = j < Math.ceil(n / 2) ? 2 * j : 2 * (j - Math.ceil(n / 2)) + 1;
      let dx, dy, dz;
      if (sh.kind === 'anneau') { const ang = 2 * Math.PI * k / n; dx = Math.cos(ang) * R[0]; dz = Math.cos(ang) * R[1]; dy = Math.sin(ang); }
      else { const i = k + 0.5, phi = Math.acos(1 - 2 * i / n), th = GOLDEN * i; dx = Math.cos(th) * Math.sin(phi); dy = Math.cos(phi); dz = Math.sin(th) * Math.sin(phi); }
      sparks.push({p:[sh.x + dx * e, sh.y + dy * e - drop, sh.z + dz * e], c:k % 2 ? sh.c2 : sh.c1, a});
    }
  }
  return {rockets, sparks, flashes};
}

// ---------- dessin ----------

const T3 = () => T; // moteur 3D (src/engine/poly3d.js, script classique), lu seulement au dessin
const withExtra = (spr, extra) => { if (!spr._b14) { const base = spr.draw; spr.draw = (g) => { base(g); extra(g, spr.o); }; spr._b14 = true; } return spr; };
const atStand = (api) => { const c = api.scene?.camille?.pos, p = api.pos?.CAMILLE; return !!c && !!p && Math.hypot(c[0] - p[0], c[2] - p[2]) < 0.6; };
const camilleSays = (api, text) => { if (atStand(api)) api.bubble(api.camHead(), text, 'camille'); };

// touriste qui photographie : bras levé, téléphone ou appareil tourné vers le ciel (vu de dos)
function drawCamera(g, o, cam) {
  const sx = 1, top = -o.h + 6;
  g.strokeStyle = o.skin || '#f2c7a5'; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-1 * sx, top + 8); g.lineTo(1 * sx, top - 3); g.moveTo(-7 * sx, top + 8); g.lineTo(-3 * sx, top - 3); g.stroke();
  g.fillStyle = cam ? '#22262c' : '#30343a'; g.fillRect(-4.5, top - 8, cam ? 7 : 5, cam ? 5 : 7);
  g.fillStyle = cam ? '#8a9098' : '#9fd4ff'; g.fillRect(-3.8, top - 7.3, cam ? 2 : 3.6, cam ? 2 : 5.4);
}
function spectators(it, api, tag) {
  const heads = [];
  it.spect.forEach((s, i) => {
    const look = it.lady && i === 2 ? {back:true, walk:false, long:true, shirt:'#d8487a', pants:'#d8487a', h:40} : {back:true, walk:false};
    const shooter = it.photo !== undefined && (i === 0 || i === 4);
    const make = () => { const sp = api.art.personSprite(look, `b14-${tag}-${i}`); return shooter ? withExtra(sp, (g, o) => drawCamera(g, o, i === 4)) : sp; };
    const spr = api.actor(`b14-${tag}${i}${shooter ? 'p' : ''}${it.lady && i === 2 ? 'd' : ''}`, make);
    spr.pos = [s.x, 0, s.z]; api.sprite(spr, true);
    heads.push([s.x, spr.h + 0.35, s.z]);
  });
  return heads;
}
const drawJets = (it, m, api) => drawJetList(jetsOf(it), m, api);
/** Avions d'une liste {color, fly, smoke, pos(m)} et leurs fumées à la minute m (répétition du 13 juillet : paf13.js) ;
 *  near : distance (m) en deçà de laquelle l'avion détaillé remplace le modèle de loin. */
export function drawJetList(jets, m, api, near = 110) {
  const T = T3(), cp = api.scene?.camPos || CAMERA.pos, trails = [];
  for (const j of jets) {
    const p = jetAt(j, m);
    if (p) {
      const dist = Math.hypot(p.pos[0] - cp[0], p.pos[1] - cp[1], p.pos[2] - cp[2]);
      if (dist < 1500) api.mesh(placeJet(T, dist < near ? jetMesh(T) : lowJetMesh(T), p.pos, p.dir, 0, [R[0], 0, R[1]]));
    }
    const pts = trailOf(j, m);
    if (pts.length) trails.push({color:j.color, pts});
  }
  if (trails.length) api.overlay((g, project) => drawTrails(g, project, api.scene?.camF || 800, trails, SMOKE_LIFE));
}

const DRAW = {
  pavois(it, m, api) { api.mesh(pavoisMesh(T3())); },
  drapeaux(it, m, api) {
    const day = api.day();
    it.walkers.forEach((w, i) => {
      const spr = withExtra(api.actor(`b14-flag${i}`, () => api.art.personSprite({walk:true}, `b14-flag${day}-${i}`)), drawHandFlag);
      const d = 0.3 * m, x = ((w.x0 + w.dir * d + 45) % 90 + 90) % 90 - 45;
      if (!seen(api, x)) return;
      spr.pos = [x, 0, w.lane]; spr.o.walk = Math.floor(d / 0.6) % 2 === 0; api.sprite(spr);
    });
    if (m >= 15 && m < 15 + BUB) camilleSays(api, B14_TX.vive);
  },
  fanfare(it, m, api) {
    const pose = fanfarePose(it, m);
    for (const p of pose) {
      if (!seen(api, p.x)) continue;
      const spr = withExtra(api.actor(`b14-band${p.i}`, () => api.art.personSprite({shirt:'#d8312f', pants:'#1a1a2e', hat:false, h:44, walk:true}, `b14-band-${p.i}`)),
        (g, o) => drawInstrument(g, o, p.inst));
      spr.pos = [p.x, 0, p.z]; spr.o.walk = p.walk; api.sprite(spr);
    }
    const lead = pose[0].x, block = Math.floor(m / 9);
    if (lead > -10 && lead < 34 && m - block * 9 < 1 && api.once(it, 'f' + block)) api.sound('fanfare');
  },
  rafales(it, m, api) { // six Rafale côte à côte, sans fumée ; deux garçons au parapet
    const T = T3(), cp = api.scene?.camPos || CAMERA.pos;
    for (const p of rafalesAt(m)) {
      const dist = Math.hypot(p.pos[0] - cp[0], p.pos[1] - cp[1], p.pos[2] - cp[2]);
      if (dist < 2500) api.mesh(placeJet(T, dist < 400 ? (rafNear ??= rafaleMesh(T, false, false)) : (rafFar ??= rafaleFar(T, false)), p.pos, p.dir, 0, [R[0], 0, R[1]]));
    }
    if (m >= 7 && api.once(it, 'raf')) api.sound('rafale');
    if (!it.kids) return;
    const heads = it.kids.map((k, i) => {
      const spr = api.actor(`b14-raf${i}`, () => api.art.personSprite({back:true, walk:false, h:27 + i * 2, shirt:i ? '#2e9d5a' : '#e23b2e'}, `b14-raf-${i}`));
      spr.pos = [k.x, 0, k.z]; api.sprite(spr, true);
      return [k.x, spr.h + 0.35, k.z];
    });
    for (const [k, i, text] of rafaleTalk()) if (m >= k && m < k + BUB) api.bubble(heads[i], text, `b14-raf${i}`);
  },
  transport(it, m, api) { // trois A400M, lents, au-dessus de la mer devant la plage
    const T = T3(), cp = api.scene?.camPos || CAMERA.pos, step = Math.floor(((api.clockS?.() ?? (globalThis.performance?.now() ?? 0) / 1000)) * 24) % PROP_STEPS;
    for (const p of transportAt(m)) {
      const dist = Math.hypot(p.pos[0] - cp[0], p.pos[1] - cp[1], p.pos[2] - cp[2]);
      if (dist > 3000) continue;
      if (dist < 700) { api.mesh(placeJet(T, a400Body(T), p.pos, p.dir)); api.mesh(placeJet(T, a400Props(T, step + p.i), p.pos, p.dir)); }
      else api.mesh(placeJet(T, a400Far(T), p.pos, p.dir));
    }
    if (m >= 3 && api.once(it, 'a400')) api.sound('a400m');
    if (m >= 16 && api.once(it, 'a400b')) api.sound('a400m');
  },
  helicos(it, m, api) { // quatre NH90 gris en échelon, lents, au-dessus de la mer devant la plage
    const T = T3(), cp = api.scene?.camPos || CAMERA.pos, now = globalThis.performance?.now() ?? 0, ang = now / 1000 * 26, hubs = [];
    let near = Infinity;
    for (const p of helicosAt(m)) {
      const dist = Math.hypot(p.pos[0] - cp[0], p.pos[1] - cp[1], p.pos[2] - cp[2]);
      if (dist > 2000) continue;
      near = Math.min(near, dist);
      const opt = {ry:Math.atan2(-p.dir[2], p.dir[0]), rz:p.pitch, rx:0, t:p.pos};
      api.mesh(T.transform(greyNh90(T), opt));
      api.mesh(T.transform(nh90Rotor(T, ang + p.i * 0.7), opt));
      hubs.push([p.pos[0] + p.dir[0] * NH_HUB[0], p.pos[1] + NH_HUB[1], p.pos[2] + p.dir[2] * NH_HUB[0]]);
    }
    if (hubs.length && !api.flying?.()) api.overlay((g, project) => { for (const h of hubs) rotorDisc(g, project, h, NH_RADIUS, 0.14); });
    if (near < 1200 && api.once(it, 'rotor' + Math.floor(now / 3000))) api.sound(near < 260 ? 'nh90' : 'nh90far');
    const heads = it.kids.map((k, i) => {
      const spr = api.actor(`b14-heli${i}`, () => api.art.personSprite(i ? {back:true, walk:false} : {back:true, walk:false, h:28, shirt:'#f2c230'}, `b14-heli-${i}`));
      spr.pos = [k.x, 0, k.z]; api.sprite(spr, true);
      return [k.x, spr.h + 0.35, k.z];
    });
    for (const [k, i, text] of heliTalk()) if (m >= k && m < k + BUB) api.bubble(heads[i], text, `b14-heli${i}`);
  },
  patrouille(it, m, api) {
    const heads = spectators(it, api, 'paf');
    drawJets(it, m, api);
    if (m >= 2 && m < 2 + BUB) api.bubble(heads[0], B14_TX.paf, 'b14-paf0');
    if (it.lady && m >= 9 && m < 9 + BUB) api.bubble(heads[2], B14_TX.armee, 'b14-paf2');
    if (m >= 12 && m < 12 + BUB) camilleSays(api, B14_TX.bravo);
    if (it.photo && m >= 16 && m < 16 + BUB) api.bubble(heads[4], B14_TX.photo, 'b14-paf4');
    if (m >= 8 && api.once(it, 'jets')) api.sound('jets');
    if (it.photo) photoAt(it, m, api, 9.5);
  },
  coeur(it, m, api) {
    const heads = spectators(it, api, 'coeur');
    drawJets(it, m, api);
    if (m >= 10 && m < 10 + BUB) api.bubble(heads[1], B14_TX.heart, 'b14-coeur1');
    if (m >= 2 && api.once(it, 'jets')) api.sound('jets');
    if (it.photo) photoAt(it, m, api, 13.5);
  },
  flambeaux(it, m, api) {
    const glows = [], day = api.day();
    for (const p of torchPose(it, m)) {
      if (!seen(api, p.x)) continue;
      const color = it.colors[p.i];
      const spr = withExtra(api.actor(`b14-torch${p.i}`, () => api.art.personSprite(p.kid ? {h:28 + (p.i % 2) * 3, walk:true} : {walk:true}, `b14-torch${day}-${p.i}`)),
        (g, o) => drawLantern(g, o, color));
      spr.pos = [p.x, 0, p.z]; spr.o.walk = p.walk; api.sprite(spr);
      glows.push([lanternPoint(spr), color]);
      if (p.i === 0 && m >= 12 && m < 12 + BUB) api.bubble([p.x, spr.h + 0.35, p.z], B14_TX.lampion, 'b14-torch0');
    }
    if (glows.length) api.overlay((g, project) => drawGlows(g, project, glows));
  },
  feu(it, m, api) {
    const heads = spectators(it, api, 'feu'), f = fireworksAt(it, m, Math.round(SPARK_CAP * (api.particles?.() ?? 1)));
    api.overlay((g, project) => drawFireworks(g, project, f));
    if (m >= 5 && m < 5 + BUB) api.bubble(heads[0], B14_TX.bleue, 'b14-feu0');
    if (m >= 13 && m < 13 + BUB) api.bubble(heads[3], B14_TX.rouge, 'b14-feu3');
    if (m >= it.dur - BUB) api.bubble(heads[1], B14_TX.clap, 'b14-feu1');
    it.shells.forEach((sh, i) => { const tb = sh.t0 + RISE; if (m >= tb && m < tb + 0.6 && api.once(it, 'b' + i)) api.sound('boom'); });
  },
};
export function drawBastille(it, m, api) { DRAW[it.kind]?.(it, m, api); }

// ---------- Rafale du matin ----------
let rafNear = null, rafFar = null;
const RAF6 = {start:1700, end:-500, v:110, y:40, gap:30};
/** Six Rafale en ligne de front à la minute m (depuis le début de l'item) : [{pos, dir}] ; vides hors du passage. */
export function rafalesAt(m) {
  const d = RAF6.start - RAF6.v * m;
  if (d < RAF6.end) return [];
  const p0 = at(d, 0, 0), p1 = at(d - 1, 0, 0), dir = [p1[0] - p0[0], 0, p1[2] - p0[2]];
  return Array.from({length:6}, (_, i) => ({i, pos:at(d, (i - 2.5) * RAF6.gap, RAF6.y), dir}));
}
const TRANSPORT = {x0:-420, v:24, y:17, z:190};
/** Trois A400M à la minute m : de gauche à droite, parallèles à la plage, au-dessus de la mer ; [{i, pos, dir}]. */
export function transportAt(m) {
  return [0, 1, 2].map((i) => ({i, pos:[TRANSPORT.x0 - i * 70 + TRANSPORT.v * m, TRANSPORT.y + i * 2, TRANSPORT.z + i * 45], dir:[1, 0, 0]}))
    .filter((p) => p.pos[0] < 900);
}
export const TRANSPORT_SPEED = TRANSPORT.v, RAFALE_SPEED = RAF6.v;
// NH90 : de droite à gauche (vers -x), parallèles à la plage, en échelon (suivants plus près du bord : étalés dans le champ),
// nez un peu baissé, léger tangage
const HELI = {x0:600, v:22, y:7, z:112, gap:30, side:-14, gone:-90};
export const HELI_SPEED = HELI.v;
/** Quatre NH90 à la minute m : [{i, pos, dir, pitch}] ; un hélicoptère sorti du champ à gauche n'est plus rendu. */
export function helicosAt(m) {
  return [0, 1, 2, 3].map((i) => ({i, pos:[HELI.x0 + i * HELI.gap - HELI.v * m, HELI.y + i * 1.2 + 0.4 * Math.sin(m * 0.9 + i), HELI.z + i * HELI.side],
    dir:[-1, 0, 0], pitch:-0.07 + 0.015 * Math.sin(m * 1.3 + i)})).filter((p) => p.pos[0] > HELI.gone && p.pos[0] < 1400);
}
// gris de la Marine : camouflage vert et brun repeint, cocardes, vitres et noir gardés
const GREY = {[NH.g1]:'#6e777c', [NH.g2]:'#5f686d', [NH.br]:'#687176'};
let nhGrey = null;
const greyNh90 = (T) => nhGrey || (nhGrey = (({verts, faces}) => ({verts, faces:faces.map((f) => (GREY[f.c] ? {...f, c:GREY[f.c]} : f))}))(nh90Body(T)));
/** Répliques au passage des NH90 : [minute, enfant (0) ou parent (1), texte]. */
export const heliTalk = () => [[11, 0, B14_TX.heli1], [11 + BUB, 1, B14_TX.heli2]];
/** Répliques des deux garçons : [minute, garçon (0 ou 1), texte], dans l'ordre. */
export const rafaleTalk = () => [[5, 0, B14_TX.boy1], [5 + BUB, 1, B14_TX.boy2a], [5 + 2 * BUB, 1, B14_TX.boy2b]];

// ---------- photo plein écran (2 s) ----------
let hooks = null, shot = null;
const photoShown = new WeakSet();
const nowS = () => (globalThis.performance?.now() ?? Date.now()) / 1000;
/** Photo en cours ({kind, t}) ou null. */
export const photoNow = () => (shot ? {kind:shot.kind, t:nowS() - shot.start} : null);
/** Montre la photo tout de suite (banc, essais). */
export function showPhoto(kind) { shot = {kind, start:nowS()}; }
function photoAt(it, m, api, at0) {
  if (!hooks || shot || photoShown.has(it) || m < at0 || m > at0 + 4 || api.flying() || hooks.busy?.()) return;
  photoShown.add(it); showPhoto(it.kind === 'coeur' ? 'heart' : 'formation'); api.sound('click');
}
function bastilleUi(h) {
  hooks = h;
  h.scene.overlays.add((g) => {
    if (!shot) return;
    const t = nowS() - shot.start;
    if (t >= PHOTO_SHOW || h.scene.flying) { shot = null; return; }
    drawPhoto(g, shot.kind, t, globalThis.RW || 960, globalThis.RH || 540);
  }, true);
}

// ---------- bruitages (ponctuels, audio.custom) ----------

function noiseBurst({ctx, out, noise}, t, dur, type, freq, vol, f1) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise; src.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
}
const SOUNDS = {
  // A400M : grondement sourd des quatre turbopropulseurs, battement lent des hélices (6 s)
  a400m(a) {
    const t = a.ctx.currentTime + 0.02, o = a.ctx.createOscillator(), lp = a.ctx.createBiquadFilter(), g = a.ctx.createGain(), lfo = a.ctx.createOscillator(), d = a.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 58; lp.type = 'lowpass'; lp.frequency.value = 240; lfo.frequency.value = 7; d.gain.value = 0.04; lfo.connect(d).connect(g.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 2); g.gain.setValueAtTime(0.1, t + 4); g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
    o.connect(lp).connect(g).connect(a.out); o.start(t); lfo.start(t); o.stop(t + 6.1); lfo.stop(t + 6.1);
    noiseBurst(a, t, 6, 'lowpass', 300, 0.05);
  },
  // déclencheur d'appareil photo
  click(a) { const t = a.ctx.currentTime + 0.01; noiseBurst(a, t, 0.05, 'highpass', 3000, 0.12); noiseBurst(a, t + 0.09, 0.04, 'highpass', 2400, 0.09); },
  // fanfare : début de La Marseillaise (cuivres et tambour), 3,4 s
  fanfare(a) {
    const t = a.ctx.currentTime + 0.02, q = 0.42;
    for (const [f, s, d] of [[294, 0, 0.75], [294, 0.75, 0.25], [392, 1, 1], [392, 2, 1], [440, 3, 1], [440, 4, 1], [587, 5, 1.5], [494, 6.5, 0.5], [392, 7, 1]]) {
      a.tone(f, t + s * q, d * q * 0.95, 'square', 0.03); a.tone(f / 2, t + s * q, d * q * 0.95, 'triangle', 0.05);
    }
    for (let b = 0; b < 8; b++) noiseBurst(a, t + b * q, 0.09, 'bandpass', 1800, b % 2 ? 0.05 : 0.08);
  },
  // passage des Alpha Jet : grondement qui monte puis s'éloigne, 5 s
  jets(a) {
    const t = a.ctx.currentTime + 0.02, src = a.ctx.createBufferSource(), f = a.ctx.createBiquadFilter(), g = a.ctx.createGain();
    src.buffer = a.noise; src.loop = true; f.type = 'lowpass';
    f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(1400, t + 2.3); f.frequency.exponentialRampToValueAtTime(240, t + 5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 2.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
    src.connect(f).connect(g).connect(a.out); src.start(t); src.stop(t + 5.1);
    a.tone(62, t + 0.8, 3.6, 'sine', 0.08, 45);
  },
  // bouquet du feu d'artifice : détonation sourde (le son arrive un peu après la lumière), puis crépitement
  boom(a) {
    const t = a.ctx.currentTime + 0.3;
    a.tone(70, t, 0.9, 'sine', 0.28, 30);
    noiseBurst(a, t, 0.6, 'lowpass', 600, 0.22, 150);
    for (let k = 0; k < 6; k++) noiseBurst(a, t + 0.35 + k * 0.09 + Math.random() * 0.05, 0.04, 'highpass', 2600, 0.04);
  },
};

// ---------- vols du drone ----------

function flight(it, m) {
  if (it.kind === 'patrouille') { // vue depuis la digue : les Alpha Jet arrivent de face, au-dessus de la plage (premier passage)
    if (m > 8 || !it.first) return null;
    const from = [1, 2.0, 1.5];
    return frameFlight([from[0] + D[0] * 100, 40, from[2] + D[1] * 100], {from, fov:74, hold:6, dist:4, height:2, kind:'patrouille'});
  }
  if (it.kind === 'feu') { // n° 96 : vue drone de nuit, au-dessus de la plage, tournée vers les bouquets au large
    if (m < 4 || m > 12) return null;
    return frameFlight([210, 30, 215], {from:[110, 18, 50], fov:62, hold:3, dist:30, height:10, kind:'feu'});
  }
  return null;
}

registerAnimations({id:'bastille', plan:planBastille, draw:drawBastille, sounds:SOUNDS, flight, ui:bastilleUi,
  nightEnd:(day) => (day === BASTILLE_DAY ? NIGHT_END : null),
  nightSpeed:(day, minute) => (day === BASTILLE_DAY && minute >= TIMES.flambeaux && minute < NIGHT_END ? (minute >= TIMES.feu ? 0.6 : 1) : null)});
