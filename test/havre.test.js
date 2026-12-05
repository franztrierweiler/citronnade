import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geo, drop, bearingOf, havreLook, havrePieces, havreSprites, HAVRE_SPOTS, MERID_X, ZOOM } from '../src/render/havre.js';
import { lightAt } from '../src/render/scene.js';
import { CAMERA } from '../src/render/camera.js';

const SUN = {slots:[{temp:27, rain:false}, {temp:27, rain:false}, {temp:27, rain:false}]};
const RAIN = {slots:[{temp:18, rain:true}, {temp:18, rain:true}, {temp:18, rain:true}]};

test('Le Havre : géographie — au nord-nord-est de Villers, à 19–21 km, de l’autre côté de la baie de Seine', () => {
  assert.deepEqual(geo(49.3235, 0), [MERID_X, 0]); // le méridien de Greenwich passe sur la digue
  const sj = bearingOf(HAVRE_SPOTS.stJoseph), heve = bearingOf(HAVRE_SPOTS.heve);
  assert.ok(sj.dist > 18500 && sj.dist < 20500 && sj.deg > 18 && sj.deg < 24, `Saint-Joseph : ${sj.deg.toFixed(1)}°, ${sj.dist.toFixed(0)} m`);
  assert.ok(heve.dist > 20000 && heve.dist < 22000 && heve.deg > 10 && heve.deg < 16, `la Hève : ${heve.deg.toFixed(1)}°`);
  for (const p of havrePieces()) { const b = bearingOf(p.at); assert.ok(b.deg > -10 && b.deg < 62 && b.dist > 14000 && b.dist < 34000, `${p.id} : ${b.deg.toFixed(1)}°, ${b.dist.toFixed(0)} m`); }
});

test('Le Havre : visible dans la vue de jeu (Saint-Joseph, grues, cheminée dans le champ de la caméra)', () => {
  const yaw = Math.atan2(CAMERA.target[0] - CAMERA.pos[0], CAMERA.target[2] - CAMERA.pos[2]) * 180 / Math.PI, half = CAMERA.fov / 2;
  for (const id of ['saint-joseph', 'centrale', 'grues-3', 'hotel-de-ville']) {
    const p = havrePieces().find((q) => q.id === id), b = Math.atan2(p.at[0] - CAMERA.pos[0], p.at[1] - CAMERA.pos[2]) * 180 / Math.PI;
    assert.ok(Math.abs(b - yaw) < half - 2, `${id} : cap ${b.toFixed(1)}°, caméra ${yaw.toFixed(1)}° ± ${half}°`);
  }
});

test('Le Havre : pied sur l’horizon (courbure), au-delà de la profondeur de tri', () => {
  assert.ok(Math.abs(drop(19000) - 24.3) < 0.5);
  for (const s of havreSprites(lightAt(16, SUN, 120))) {
    const d = Math.hypot(s.pos[0], s.pos[2]);
    assert.ok(d > 8000, 'dessiné juste après la mer'); assert.ok(Math.abs(s.pos[1] - (-2.5 - drop(d))) < 1e-9);
    assert.equal(s.h, s.px); assert.equal(s.cull, false);
  }
  assert.ok(ZOOM >= 1 && ZOOM <= 3);
});

test('Le Havre : couleur de la brume selon la lumière, rien sous la pluie, lumières le soir seulement', () => {
  assert.deepEqual(havreSprites(lightAt(16, RAIN, 120)), []);
  assert.equal(havreLook(lightAt(16, RAIN, 120)), null);
  const day = havreLook(lightAt(16, SUN, 120)), dusk = havreLook(lightAt(60, SUN, 715)), night = havreLook(lightAt(60, SUN, 760));
  assert.equal(day.lights, 0); assert.ok(dusk.lights > 0 && night.lights === 1);
  const lum = (h) => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0);
  assert.ok(lum(day.body) < lum(day.fog) && lum(day.ridge) > lum(day.body), 'ville plus sombre que la brume, plateau plus pâle');
  assert.ok(lum(day.fog) - lum(day.body) < 260, 'discrète');
  assert.ok(lum(night.body) < lum(day.body));
});

test('Le Havre : tous les morceaux se dessinent (jour, crépuscule, nuit), lumières seulement la nuit', () => {
  const calls = (L) => {
    const log = {fill:0, lights:0};
    const g = {fillStyle:'', globalAlpha:1, getTransform:() => ({a:0.04, b:0}), fillRect() { if (this.fillStyle === '#ffd98a') log.lights++; log.fill++; },
      beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() { log.fill++; }};
    for (const s of havreSprites(L)) s.draw(g);
    return log;
  };
  const d = calls(lightAt(16, SUN, 120)), n = calls(lightAt(60, SUN, 760));
  assert.ok(d.fill > 100 && d.lights === 0);
  assert.ok(n.lights > 20);
  const ids = havrePieces().map((p) => p.id);
  for (const id of ['saint-joseph', 'hotel-de-ville', 'centrale', 'raffinerie', 'phares', 'navire-quai']) assert.ok(ids.includes(id), id);
  assert.ok(ids.filter((i) => i.startsWith('grues')).length >= 6 && ids.filter((i) => i.startsWith('navire')).length >= 3);
});
