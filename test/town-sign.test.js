import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/render/scene.js';
import { signPos, drawSign, drawEntry } from '../src/render/town-sign.js';
import { moduleOf } from '../src/render/registry.js';
import { LAMPS_X, LAMP_Z } from '../src/render/scene.js';
import { SIGN_AT } from '../src/render/catalog-beach.js';
import { poster } from '../src/render/anims-art.js';

const recorder = (texts) => new Proxy({fillText:(t) => texts.push(t)}, {get:(o, k) => o[k] ?? (() => {}), set:() => true});

test('plaque « Villers-sur-Mer » : sur le premier réverbère, côté caméra, au-dessus des affiches', () => {
  const [x, y, z] = signPos();
  assert.equal(x, LAMPS_X[0]); assert.ok(y > 2 && y < 3.5); assert.ok(z < LAMP_Z);
  const mod = moduleOf('town-sign'); assert.ok(mod && mod.plan(1, {}, {}).length === 0);
  const got = []; mod.idle([], 0, {sprite:(s, keep) => got.push([s, keep])});
  assert.equal(got.length, 2); assert.ok(got.every(([, keep]) => keep === true));
  const texts = []; drawSign(recorder(texts)); assert.deepEqual(texts, ['Villers-sur-Mer']);
  // l'affiche du jour (1,3 m) s'arrête sous les colliers de la plaque (1 unité de dessin sous son origine)
  const p = poster([LAMPS_X[0] - 0.1, 1.3, LAMP_Z - 0.12], 'Grands départs'), plate = got[0][0];
  assert.ok(1.3 + p.h < y - plate.h / plate.px, `${1.3 + p.h} m`);
});

test('panneau d\'entrée de ville : en SIGN_AT, vrai texte « VILLERS-SUR-MER »', () => {
  const got = []; moduleOf('town-sign').idle([], 0, {sprite:(s) => got.push(s)});
  const e = got[1]; assert.deepEqual([e.pos[0], e.pos[2]], SIGN_AT); assert.ok(e.h > 1.4 && e.h < 2);
  const texts = []; drawEntry(recorder(texts)); assert.deepEqual(texts, ['VILLERS-SUR-MER']);
});
