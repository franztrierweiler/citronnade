import { test } from 'node:test';
import assert from 'node:assert/strict';
import { casinoMesh, CASINO } from '../src/render/casino.js';
import { manorMesh, MANOR } from '../src/render/manoir.js';
import { builder, sign, south, north, signCells, GLASS } from '../src/render/mesh-kit.js';
import { WIN } from '../src/render/town.js';

const bounds = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } return {lo, hi}; };
const valid = (m) => m.faces.every((f) => {
  if (!f.i.every((k) => k >= 0 && k < m.verts.length) || (f.ci !== undefined && f.ci >= m.verts.length)) return false;
  const [a, b, c] = f.i.slice(0, 3).map((k) => m.verts[k]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
  return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-9;
});

test('casino et manoir : trois versions de plus en plus légères, faces valides, vitres allumées la nuit', () => {
  assert.equal(GLASS, WIN);
  for (const [name, make, lim] of [['casino', casinoMesh, 2600], ['manoir', manorMesh, 2200]]) {
    const [d, s, f] = [2, 1, 0].map(make);
    for (const m of [d, s, f]) assert.ok(valid(m), name);
    assert.ok(d.faces.length <= lim, `${name} : ${d.faces.length} faces détaillées`);
    assert.ok(s.faces.length < d.faces.length / 3 && f.faces.length < s.faces.length / 1.5, `${name} : ${d.faces.length}, ${s.faces.length}, ${f.faces.length}`);
    assert.ok(d.faces.some((q) => q.c === WIN) && s.faces.some((q) => q.c === WIN));
  }
});

test('casino : de l\'autre côté de l\'avenue, en face du stand ; façade arrondie, dôme ; manoir à l\'est, après la rue', () => {
  const c = bounds(casinoMesh(2)), m = bounds(manorMesh(2));
  assert.ok(c.hi[2] <= -13.8 && c.lo[2] >= CASINO.back - 0.5, 'derrière l\'avenue (z ≤ −14), dans le premier rang');
  assert.ok(c.lo[0] >= CASINO.x0 - 0.6 && c.hi[0] <= CASINO.x1 + 0.6 && c.lo[0] < 6, 'du bâtiment normand à l\'aile est');
  assert.ok(c.hi[1] > 20, `dôme et épi à ${c.hi[1].toFixed(1)} m`);
  // rotonde : façade arrondie, vitres sur un demi-cercle autour du centre
  const d = casinoMesh(2), glass = d.faces.filter((f) => f.c === WIN).map((f) => { const v = f.i.map((k) => d.verts[k]); return [v.reduce((s, p) => s + p[0], 0) / v.length, v.reduce((s, p) => s + p[1], 0) / v.length, v.reduce((s, p) => s + p[2], 0) / v.length]; });
  const round = glass.filter(([x, y, z]) => y < 9 && Math.abs(Math.hypot(x - CASINO.cx, z - CASINO.cz) - CASINO.R) < 0.4);
  assert.ok(round.length >= 16 && round.some(([x]) => x < CASINO.cx - 7) && round.some(([x]) => x > CASINO.cx + 7), `${round.length} baies sur la rotonde`);
  assert.ok(m.lo[0] >= MANOR.x0 - 0.5 && m.hi[0] <= MANOR.x1 + 0.5 && m.lo[0] > CASINO.x1 + 8, 'manoir après la rue');
  assert.ok(m.hi[1] > 19, 'tourelle en poivrière très pointue');
});

test('enseigne : lue de gauche à droite par qui regarde la façade (le moteur montre +x à gauche vu de la mer)', () => {
  // « L » : trait vertical à gauche de la lettre pour le spectateur
  const ink = (F) => { const b = builder(); sign(b, F, 'L', 0, 0, 1, 'bg', 'ink'); const m = b.mesh();
    return m.faces.filter((f) => f.c === 'ink').map((f) => f.i.map((k) => m.verts[k][0])); };
  const W = signCells('L');
  // façade vers la mer : le spectateur (vers −z) voit +x à sa gauche, donc le trait est du côté des x grands
  const sx = ink(south(0)), vert = sx.find((xs) => Math.max(...xs) - Math.min(...xs) < 1.5);
  assert.ok(Math.min(...vert) >= W / 2, 'trait du L à gauche du spectateur (x grands)');
  // façade vers la ville : l'inverse (a = −x)
  const nx = ink(north(0)), vn = nx.find((xs) => Math.max(...xs) - Math.min(...xs) < 1.5);
  assert.ok(Math.max(...vn) <= -W / 2, 'trait du L, façade nord');
});
