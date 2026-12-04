import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rainGear, COATS } from '../src/render/people.js';

test('pluie : chacun garde la même tenue ; cirés jaunes, rouges ou bleus', () => {
  assert.deepEqual(rainGear(17), rainGear(17));
  assert.deepEqual(COATS, ['#f2c230', '#e23b2e', '#2e6bd0']);
  for (let i = 0; i < 50; i++) assert.ok(COATS.includes(rainGear(i).coat));
});

test('pluie : une partie en bottes, capuche parfois, quelques parapluies', () => {
  const all = Array.from({length:400}, (_, i) => rainGear(i));
  const part = (k) => all.filter((g) => g[k]).length / all.length;
  assert.ok(part('boots') > 0.3 && part('boots') < 0.7, 'bottes');
  assert.ok(part('hood') > 0.2 && part('hood') < 0.6, 'capuche');
  assert.ok(part('umbrella') > 0.1 && part('umbrella') < 0.4, 'parapluie');
  assert.ok(!all.some((g) => g.hood && g.umbrella), 'capuche ou parapluie');
  for (const c of COATS) assert.ok(all.filter((g) => g.coat === c).length > 80, c);
});

test('pluie : des voisins (identifiants qui se suivent) en cirés de couleurs variées', () => {
  for (let start = 0; start < 2000; start += 37) {
    const colors = new Set([0, 1, 2, 3, 4, 5].map((k) => rainGear(start + k).coat));
    assert.ok(colors.size >= 2, `identifiants ${start} à ${start + 5}`);
  }
  assert.ok(new Set([50, 51, 52, 53].map((i) => rainGear(i).coat)).size >= 2);
});
