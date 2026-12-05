// 14 juillet (bastille.js) : passages de la Patrouille de 13 h à 16 h 30, photos, « Vive l’armée ! », Rafale, A400M ;
// équipe de télévision du 13 et du 14 (tv13.js) : installation, interview de Camille, reportage du matin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { planBastille, PASSES, PAF_FROM, PAF_TO, B14_TX, RAFALE_TIMES, RAFALE_N, TRANSPORT_N, rafalesAt, transportAt, rafaleTalk,
  TRANSPORT_SPEED, RAFALE_SPEED, bastilleTexts, HELI_N, HELI_SPEED, helicosAt, heliTalk } from '../src/render/bastille.js';
import { planTv, tvDay, interviewSteps, techPose, TV_TX, TV_N, NEWS_N, NEWS_LINES, NEWS_BUBBLES, newsBubble, INSTALL, TRIPODS, tripodMesh, cableMesh } from '../src/render/tv13.js';
import { planPaf13, DUR as PAF13_DUR } from '../src/render/paf13.js';
import { drawPhoto, drawInterview, drawTvNews, PHOTO_SHOW, INTERVIEW_SHOW } from '../src/render/fete-art.js';
import { a400Body, a400Props, a400Far, PROP_STEPS } from '../src/render/a400m-art.js';
import { planRegistered, moduleOf, soundRegistered } from '../src/render/registry.js';
import { CAMERA } from '../src/render/camera.js';
import { bubbleLines } from '../src/render/anims.js';
import { initialState } from '../src/sim/game.js';
import { createRng } from '../src/sim/rng.js';
import '../src/render/modules.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
if (!globalThis.CAM?.P3) for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const day14 = (seed) => planBastille(14, {...initialState(seed), day:14}, {rng:createRng(seed)});
const fits = (t) => { const l = bubbleLines(t); return l.length <= 2 && l.every((x) => x.length <= 42); };
const fake = () => { const calls = []; return {calls, g:new Proxy({}, {get:(o, k) => (k in o ? o[k] : (k === 'measureText' ? (s) => ({width:s.length * 9}) : (...a) => { calls.push(k); return /Gradient$/.test(k) ? {addColorStop() {}} : undefined; })), set:(o, k, v) => { o[k] = v; return true; }})}; };

test('Patrouille : plusieurs passages de 13 h à 16 h 30 (n° 101 et cœur n° 182 compris), pas un seul à 15 h', () => {
  for (const seed of [1, 5, 9]) {
    const its = day14(seed).filter((it) => it.n === 101 || it.n === 182);
    assert.equal(its.length, PASSES.length); assert.ok(its.length >= 4);
    assert.ok(its.some((it) => it.n === 101) && its.some((it) => it.n === 182));
    for (const it of its) assert.ok(it.t >= PAF_FROM && it.t + it.dur <= PAF_TO, `${it.kind} à ${it.t}`);
    assert.equal(PAF_FROM, 240); assert.equal(PAF_TO, 450);
    for (let i = 1; i < its.length; i++) assert.ok(its[i].t >= its[i - 1].t + its[i - 1].dur, 'pas de chevauchement');
    assert.ok(its[its.length - 1].t - its[0].t >= 120, 'répartis sur l’après-midi');
  }
});

test('photos de la Patrouille : touristes, photo plein écran de 2 s ; une dame : « Vive l’armée ! »', () => {
  const its = day14(3).filter((it) => it.n === 101 || it.n === 182);
  assert.equal(PHOTO_SHOW, 2);
  assert.ok(its.filter((it) => it.photo).length >= 3, 'photo sur la plupart des passages');
  assert.equal(B14_TX.armee, 'Vive l’armée !');
  assert.equal(its.filter((it) => it.lady).length, 1, 'une dame, pendant un passage');
  const {g, calls} = fake();
  for (const kind of ['formation', 'heart']) for (let t = 0; t < PHOTO_SHOW; t += 0.2) drawPhoto(g, kind, t);
  assert.ok(calls.includes('fillText') && calls.includes('fill'));
  // la dame le dit pendant le passage
  const lady = its.find((it) => it.lady), said = [], mod = moduleOf('bastille');
  const api = {art:{personSprite:(look) => ({pos:[0, 0, 0], h:1.7, px:42, o:{h:42, ...look}, draw() {}})}, scene:{camille:{pos:[0, 0, 0]}}, actor:(k, make) => make(),
    camHead:() => [0, 1.6, 4], project:() => null, day:() => 14, flying:() => false, sprite() {}, mesh() {}, bubble:(p, t) => said.push(t), overlay() {}, sound() {},
    once:() => false, rng:() => createRng(1), pos:{CAMILLE:[0, 0, 0]}};
  for (let m = 0; m < lady.dur; m += 0.5) mod.draw(lady, m, api);
  assert.ok(said.includes('Vive l’armée !'));
});

test('Rafale : six côte à côte, sans fumée, vers 10 h puis plusieurs fois hors de la Patrouille ; les garçons au premier passage', () => {
  const its = day14(4), raf = its.filter((it) => it.n === RAFALE_N);
  assert.deepEqual(raf.map((it) => it.t), RAFALE_TIMES);
  assert.ok(raf.length >= 3 && Math.abs(raf[0].t - 60) <= 10, 'premier vers 10 h');
  for (const it of raf) assert.ok(it.t + it.dur <= PAF_FROM || it.t >= PAF_TO, `hors de la Patrouille : ${it.t}`);
  assert.ok(raf[0].kids && raf.slice(1).every((it) => !it.kids));
  const p = rafalesAt(10);
  assert.equal(p.length, 6);
  const lat = p.map((x) => x.pos[0] - x.pos[2]); // en ligne de front : même distance, écartés de côté
  assert.ok(new Set(lat.map((v) => v.toFixed(1))).size === 6);
  assert.ok(p.every((x) => Math.abs((x.pos[0] + x.pos[2]) - (p[0].pos[0] + p[0].pos[2])) < 1e-6));
  assert.deepEqual(rafaleTalk().map(([, who, text]) => [who, text]), [[0, 'On dirait que c’est l’armée de l’air !'], [1, 'Oui, c’est la fête nationale.'], [1, 'Cet après-midi, il y a la Patrouille de France !']]);
  assert.equal(rafaleTalk().slice(1).map(([, , t]) => t).join(' '), 'Oui, c’est la fête nationale. Cet après-midi, il y a la Patrouille de France !');
  for (const t of bastilleTexts()) assert.ok(fits(t), t);
});

test('A400M : trois avions de transport, peu après le premier passage des Rafale, lents, au-dessus de la mer', () => {
  const its = day14(6), tr = its.filter((it) => it.n === TRANSPORT_N), raf = its.find((it) => it.n === RAFALE_N);
  assert.equal(tr.length, 1);
  assert.ok(tr[0].t > raf.t && tr[0].t - raf.t <= 20, `${tr[0].t} après ${raf.t}`);
  assert.ok(TRANSPORT_SPEED < RAFALE_SPEED / 3, 'nettement plus lents');
  const p = transportAt(20);
  assert.equal(p.length, 3);
  for (const x of p) assert.ok(x.pos[2] > 20, 'au-dessus de la mer');
  const T = globalThis.T;
  assert.ok(a400Body(T).faces.length > 150 && a400Far(T).faces.length < 40);
  const b0 = a400Props(T, 0), b1 = a400Props(T, 1);
  assert.equal(b0.faces.length, 32, 'quatre hélices à huit pales');
  assert.notDeepEqual(b0.verts[2], b1.verts[2], 'les hélices tournent');
  assert.ok(PROP_STEPS >= 4);
  assert.equal(typeof moduleOf('bastille').sounds.a400m, 'function');
});

test('NH90 (n° 291) : le 14 juillet seulement, quatre hélicoptères gris en formation, lents, bas au-dessus de la mer, hors des autres passages', () => {
  for (const seed of [1, 4, 9]) {
    const s = initialState(seed);
    for (const d of [1, 13, 15, 32]) assert.equal(planBastille(d, {...s, day:d}, {rng:createRng(1)}).filter((it) => it.n === HELI_N).length, 0, `jour ${d}`);
    assert.equal(planRegistered(13, {...s, day:13}).filter((it) => it.n === HELI_N).length, 0, "jour 13 : modules du registre");
    const its = day14(seed), h = its.filter((it) => it.n === HELI_N);
    assert.equal(h.length, 1);
    const [it] = h, end = it.t + it.dur;
    assert.equal(it.kind, 'helicos');
    // hors des Rafale, de l'A400M, de la Patrouille et des autres scènes du jour (sauf la digue pavoisée et les drapeaux, toute la journée)
    for (const o of its) if (o !== it && o.kind !== 'pavois' && o.kind !== 'drapeaux') assert.ok(end <= o.t || it.t >= o.t + o.dur, `${o.kind} à ${o.t}`);
    assert.ok(end <= PAF_FROM || it.t >= PAF_TO, 'hors de la Patrouille');
    assert.ok(it.t >= 60 && end <= 720, 'en journée');
  }
  assert.ok(HELI_SPEED < 40, 'lents');
  const T = globalThis.T, cam = T.camera(CAMERA.pos, CAMERA.target, CAMERA.fov), it = day14(2).find((x) => x.n === HELI_N);
  let seen = 0;
  for (let m = 0; m < it.dur; m += 0.5) {
    const p = helicosAt(m);
    assert.ok(p.length <= 4);
    for (const x of p) {
      assert.ok(x.pos[2] > 60, 'au-dessus de la mer'); assert.ok(x.pos[1] > 6 && x.pos[1] < 25, 'assez bas');
      const q = T.project(x.pos, cam); if (q && q[0] >= 0 && q[0] <= CAM.W && q[1] >= 0 && q[1] <= CAM.H) seen++;
    }
  }
  assert.equal(helicosAt(20).length, 4, 'quatre en formation');
  assert.equal(helicosAt(it.dur).length, 0, 'partis à la fin de l’item');
  assert.ok(seen > 100, `dans la vue de jeu (${seen})`);
  assert.equal(heliTalk()[0][2], 'Quatre hélicoptères !');
  for (const [, , t] of heliTalk()) assert.ok(fits(t), t);
  assert.equal(typeof soundRegistered('nh90'), 'function', 'battement des pales (navy.js)');
  // dessin : 4 cellules grises et 4 rotors, réplique, bruit de rotor, disques des pales
  const meshes = [], said = [], sounds = [], ov = [], mod = moduleOf('bastille');
  const api = {art:{personSprite:(look) => ({pos:[0, 0, 0], h:1.7, px:42, o:{h:42, ...look}, draw() {}})}, scene:{camille:{pos:[0, 0, 0]}, camPos:CAMERA.pos}, actor:(k, make) => make(),
    camHead:() => [0, 1.6, 4], project:(pt) => T.project(pt, cam), day:() => 14, flying:() => false, sprite() {}, mesh:(x) => meshes.push(x), bubble:(p, t) => said.push(t),
    overlay:(f) => ov.push(f), sound:(k) => sounds.push(k), once:() => true, rng:() => createRng(1), pos:{CAMILLE:[0, 0, 0]}};
  mod.draw(it, 12, api);
  assert.equal(meshes.length, 8);
  const cols = new Set(meshes[0].faces.map((f) => f.c));
  assert.ok(!cols.has('#4b5534') && cols.has('#6e777c'), 'gris, plus de camouflage');
  assert.ok(said.includes('Quatre hélicoptères !') && sounds.length === 1 && ov.length === 1);
  const { g } = fake(); ov[0](g, api.project);
});

test('télévision : camion et caméras le 13 (après la répétition) et le 14, absents les autres jours', () => {
  for (const seed of [2, 7, 11]) {
    const s = initialState(seed);
    for (const d of [1, 12, 15, 30]) assert.deepEqual(planTv(d, {...s, day:d}), [], `jour ${d}`);
    assert.equal(tvDay(13, {...s, day:13}), 13); assert.equal(tvDay(14, {...s, day:14}), 14);
    const its = planTv(13, {...s, day:13}, {visitDur:(st) => 12 + st.length * 8}), van = its.find((it) => it.kind === 'tv-van');
    const paf = planPaf13(13, {...s, day:13}, {rng:createRng(1)})[0];
    assert.ok(van.t >= paf.t + PAF13_DUR, 'sans chevaucher la répétition');
    assert.ok(van.t + van.dur >= 900, 'reste jusqu’au soir');
    const d14 = planTv(14, {...s, day:14});
    assert.ok(d14.some((it) => it.kind === 'tv-van' && it.t === 0 && it.live), 'en place le 14 toute la journée');
    assert.equal(planRegistered(13, {...s, day:13}).filter((it) => it.module === 'tv13' && it.n === TV_N).length >= 1, true);
  }
  assert.equal(TV_TX.tech, 'Demain, on filme la Patrouille en direct !');
  for (const i of [0, 1]) assert.ok(techPose(i, INSTALL).done, 'caméras posées à la fin de l’installation');
  assert.ok(tripodMesh(TRIPODS[0]).faces.length > 10 && cableMesh(TRIPODS[0]).faces.length >= 10);
  assert.equal(planTv(13, {...initialState(1), seed:NaN, day:13}).length, 0, 'pas de 14 juillet au programme : pas d’équipe');
});

test('interview de Camille le 13 : après l’installation, au bout de la table, répliques dans l’ordre', () => {
  const s = {...initialState(5), day:13}, its = planTv(13, s, {visitDur:(st) => 12 + st.length * 8, reserve:(t) => t});
  const van = its.find((it) => it.kind === 'tv-van'), iv = its.find((it) => it.kind === 'tv-interview');
  assert.ok(iv && iv.t >= van.t + INSTALL, 'après l’installation des caméras');
  assert.ok(iv.steps.length === 2 && Array.isArray(iv.steps), 'visite du stand (steps)');
  assert.deepEqual(interviewSteps(), [{who:'v', text:'Que pensez-vous de la venue de la Patrouille de France ?'},
    {who:'c', text:'C’est exceptionnel que la Patrouille de France vienne à Villers !'}]);
  for (const st of interviewSteps()) assert.ok(fits(st.text), st.text);
  assert.ok(INTERVIEW_SHOW >= 3);
  const {g, calls} = fake();
  for (let t = 0; t < INTERVIEW_SHOW; t += 0.3) drawInterview(g, t, interviewSteps()[1].text);
  assert.ok(calls.includes('fillText'));
});

test('reportage du 14 au matin : petit téléviseur, texte exact en bulles successives, tôt le matin', () => {
  const its = planTv(14, {...initialState(8), day:14}), news = its.find((it) => it.n === NEWS_N);
  assert.ok(news && news.t <= 10 && news.t + news.dur <= 60, 'vers 9 h');
  assert.deepEqual(NEWS_LINES, ['Événement ici à Villers : la Patrouille de France survolera la ville pour le 14 juillet.',
    'Et l’armée de l’air survolera la mer avec des Rafale et des avions de transport de troupes.']);
  assert.equal(NEWS_BUBBLES.join(' '), NEWS_LINES.join(' '));
  const seen = [];
  for (let m = 0; m < news.dur; m += 0.25) { const b = newsBubble(m); if (b && seen[seen.length - 1] !== b) seen.push(b); }
  assert.deepEqual(seen, NEWS_BUBBLES);
  const {g, calls} = fake();
  for (let m = 0; m < news.dur; m += 1) drawTvNews(g, m, newsBubble(m));
  assert.ok(calls.includes('fillText'));
});
