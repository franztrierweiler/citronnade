// Banc de mesure du rendu (tools/bench.html, servi à la racine du dépôt), piloté par CDP : vrai moteur de scène et vraies
// animations d'un jour donné (profil expert jusque-là), sans boucle de jeu ni interface.
// globalThis.bench : goto(jour, graine), galerie(id) (jour d'une entrée de src/galerie.js, comme la scène de la galerie), items(),
// frames(minute, n), overlay(id) (image plein écran de l'entrée : photo, cockpit, gros plan), flyShot(id) (vol de l'entrée jusqu'à
// sa seconde flyAt, image laissée à l'écran), fly('survol' | 'est' | 'camille' | 'zenith' | index d'item, minute).
import { createScene } from '../src/render/scene.js';
import { standGear } from '../src/render/stands.js';
import { createAnims, planDay } from '../src/render/anims.js';
import { galleryEntry, galleryDay, itemOf, galleryFlight } from '../src/galerie.js';
import { drawPhoto } from '../src/render/fete-art.js';
import { drawCockpit, SHOT } from '../src/render/paf13-art.js';
import { drawCloseup } from '../src/render/closeups-art.js';
import { SHOW } from '../src/render/closeups.js';
import { initialState } from '../src/sim/game.js';
import { openDay, closeDay, planState } from '../src/flow.js';
import { decideEvening } from '../src/sim/strategies.js';
import { createRng } from '../src/sim/rng.js';
import { moduleOf } from '../src/render/registry.js';
import { flightPath } from '../src/render/drone-view.js';

const canvas = document.getElementById('scene');
const scene = createScene(canvas);
scene.resize(960, 1);
let animRand = createRng(1);
const anims = createAnims(scene, () => animRand());
const raf = () => new Promise((r) => requestAnimationFrame(r));
const MIN_S = 300 / 720; // secondes réelles par minute de jeu
let game = null, today = null, prev = null;
const cache = new Map();

// matin du jour d (profil expert les jours précédents)
function stateAt(seed, d) {
  let s = initialState(seed), report = null;
  for (;;) {
    const o = openDay(s);
    if (o.state.day >= d) return {o, report};
    const c = closeDay(decideEvening(o.state, o.day.result, 'expert').state, o.day.result);
    report = c.state.history[c.state.history.length - 1] ?? null;
    s = c.state;
  }
}
const sum = (a) => {
  const s = [...a].sort((x, y) => x - y), q = (k) => s[Math.min(s.length - 1, Math.floor(k * s.length))] ?? 0, r = (v) => Math.round(v * 10) / 10;
  return {n:a.length, mean:r(a.reduce((x, y) => x + y, 0) / (a.length || 1)), p50:r(q(0.5)), p90:r(q(0.9)), max:r(s[s.length - 1] ?? 0)};
};

globalThis.bench = {
  scene, anims,
  goto(d, seed = 7) {
    const key = seed + ':' + d;
    let r = cache.get(key); if (!r) cache.set(key, r = stateAt(seed, d));
    today = r.o.day; game = r.o.state; prev = r.report;
    scene.setDay(game.weather[game.day - 1], standGear(game), game.day, game.seed);
    this.replan();
    return {day:game.day, weather:game.weather[game.day - 1].slots.map((s) => s.temp + (s.rain ? 'P' : ''))};
  },
  /** Jour d'une entrée de la galerie, planifié comme dans main.js (veille d'abord, mémoire vide, aucun tour en skate) ;
   *  renvoie l'entrée et l'item de son animation. */
  galerie(id) {
    const g = galleryEntry(id), {state, prime} = galleryDay(g.seed, g.day);
    if (scene.flying) scene.land(); // vol d'une entrée précédente
    if (prime) planDay(prime.day, prime.state, prime.report, prime.timeline, {rand:createRng(g.seed * 13 + prime.day), last:new Map(), rides:[]});
    const o = openDay(state);
    today = o.day; game = o.state; prev = game.history[game.history.length - 1] ?? null;
    anims.memo(null); anims.setRides([]);
    scene.setDay(game.weather[game.day - 1], standGear(game), game.day);
    this.replan();
    for (const x of anims.items) if (x.zoom && x.zoomAt <= g.shot) x.zoomed = true; // plans rapprochés de l'ardoise déjà passés
    const it = itemOf(anims.items, g);
    return {id, day:game.day, shot:g.shot, item:it && {t:it.t, dur:it.dur, kind:it.kind}};
  },
  /** Dessine par-dessus la scène l'image plein écran d'une entrée de la galerie (overlay : 'photo', 'cockpit', 'closeup'). */
  overlay(id) {
    const g = galleryEntry(id), ctx = canvas.getContext('2d');
    ctx.save(); ctx.setTransform(canvas.width / 960, 0, 0, canvas.height / 540, 0, 0);
    if (g.overlay === 'photo') drawPhoto(ctx, 'formation', 1, 960, 540);
    else if (g.overlay === 'cockpit') drawCockpit(ctx, SHOT * 1.5, 960, 540);
    else if (g.overlay === 'closeup') { const it = itemOf(anims.items, g); drawCloseup(ctx, it.subject, SHOW / 2, SHOW, it.look, it.env, it.data, 960, 540); }
    ctx.restore();
    return !!g.overlay;
  },
  /** Vol du drone d'une entrée de la galerie (fly), joué en temps réel jusqu'à sa seconde flyAt ; la dernière image reste à l'écran. */
  async flyShot(id) {
    const g = galleryEntry(id), path = galleryFlight(g, anims.items, game.day);
    if (!path) return false;
    anims.update(g.from); scene.draw(g.from); await raf();
    scene.fly(path);
    const t0 = performance.now(), at = (g.flyAt ?? 5) * 1000;
    let t = 0;
    while (scene.flying && (t = performance.now() - t0) < at - 40) { // dernière image au plus près de flyAt
      if (at - t > 400) await raf(); else await new Promise((r) => setTimeout(r, at - t - 20));
      const m = g.from + (performance.now() - t0) / 1000 / MIN_S; anims.update(m); scene.draw(m);
    }
    return scene.flying && Math.round(performance.now() - t0) / 1000; // seconde du vol de l'image (false : vol fini)
  },
  replan() { animRand = createRng(game.seed * 13 + game.day); anims.plan(game.day, planState(today, game), prev, today.result.timeline); return anims.items.length; },
  items() { return anims.items.map((it, i) => ({i, n:it.n, kind:it.kind, module:it.module, t:it.t, dur:it.dur, steps:!!it.steps})); },
  /** n images au rythme de l'écran, minute fixe (ou qui avance au pas du jeu × speed) ; temps de update et de draw (ms). */
  async frames(minute, n = 30, warm = 10, speed = 0, raw = false) {
    const up = [], dr = [], t0 = performance.now();
    for (let i = 0; i < warm + n; i++) {
      await raf();
      const m = minute + (speed ? (performance.now() - t0) / 1000 / MIN_S * speed : 0);
      const a = performance.now(); anims.update(m); const b = performance.now(); scene.draw(m); const c = performance.now();
      if (i >= warm) { up.push(b - a); dr.push(c - b); }
    }
    if (raw) return up.map((u, i) => u + dr[i]);
    return {update:sum(up), draw:sum(dr), total:sum(up.map((u, i) => u + dr[i])), sprites:scene.stats.sprites ?? null};
  },
  /** Vol : 'survol', 'est', 'camille', 'zenith', ou index d'un item de module (son vol à la minute donnée) ; le temps de jeu avance. */
  async fly(what, minute, maxSec = Infinity) {
    let path;
    if (typeof what === 'string') path = flightPath(what, game.day);
    else { const it = anims.items[what]; path = moduleOf(it.module)?.flight?.(it, minute - it.t, game.day); }
    if (!path) return null;
    anims.update(minute); scene.draw(minute); await raf();
    scene.fly(path);
    const dt = [], t0 = performance.now(), cnt = {faces:0, fills:0, sprites:0};
    while (scene.flying) {
      await raf();
      const m = minute + (performance.now() - t0) / 1000 / MIN_S;
      const a = performance.now(); anims.update(m); scene.draw(m); dt.push(performance.now() - a);
      if (performance.now() - t0 > maxSec * 1000) scene.land();
      const st = scene.stats; cnt.faces = Math.max(cnt.faces, st.flyFaces | 0); cnt.fills = Math.max(cnt.fills, st.flyFills | 0); cnt.sprites = Math.max(cnt.sprites, st.flySprites | 0);
    }
    const st = scene.stats;
    return {kind:path.kind, first:Math.round(dt[0] * 10) / 10, ...sum(dt.slice(1, -1)), max_counts:cnt, job:[st.flyJob, Math.round(st.flyJobMs || 0), st.flyItems]};
  },
  /** Images de jeu (préparation du vol par morceaux comprise). */
  async warm(minute = 120, n = 200) { for (let i = 0; i < n; i++) { await raf(); anims.update(minute); scene.draw(minute); } },
};
