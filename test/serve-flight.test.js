import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serveFlightDue, flightPath, CAMILLE_S, CAMILLE_AT, SERVE_MAX } from '../src/render/drone-view.js';

const buys = (...ts) => ts.map((t) => ({type:'buy', t}));
const base = {minute:200, lastFlight:100, served:0, timeline:buys(203, 208), close:720};

test('plan rapproché au service : deux ventes à venir, de 10 h à la fermeture, au plus deux par jour', () => {
  assert.equal(serveFlightDue(base), true);
  assert.equal(serveFlightDue({...base, timeline:buys(203)}), false, 'une seule vente');
  assert.equal(serveFlightDue({...base, timeline:buys(203, 230)}), false, 'trop loin');
  assert.equal(serveFlightDue({...base, minute:40, timeline:buys(43, 45)}), false, 'avant 10 h');
  assert.equal(serveFlightDue({...base, minute:700, timeline:buys(703, 705)}), false, 'trop près de la fermeture');
  assert.equal(serveFlightDue({...base, lastFlight:170}), false, 'vol trop récent');
  assert.equal(serveFlightDue({...base, served:SERVE_MAX}), false, 'quota du jour');
  for (const k of ['blocked', 'flying', 'night', 'riding']) assert.equal(serveFlightDue({...base, [k]:true}), false, k);
});

test('plan rapproché : le drone se tient à environ 5 m de Camille, assez longtemps pour le voir servir', () => {
  assert.ok(CAMILLE_S >= 7);
  const p = flightPath('camille', 3), mid = p.at(CAMILLE_S / 2);
  const d = Math.hypot(mid.pos[0] - CAMILLE_AT[0], mid.pos[1] - 1, mid.pos[2] - CAMILLE_AT[2]);
  assert.ok(d > 3.5 && d < 6, `${d.toFixed(2)} m`);
  for (let t = 0; t <= CAMILLE_S; t += 0.25) for (const v of [...p.at(t).pos, ...p.at(t).target]) assert.ok(Number.isFinite(v));
});
