import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { gearMeshes, GEAR_SPOTS } from '../src/render/stand-gear.js';
import { standMeshes, standGear } from '../src/render/stands.js';
import { standPhases, standAt } from '../src/render/setup.js';
import { BASE } from '../src/render/delivery-drone.js';
import { CAMERA } from '../src/render/camera.js';
import { PRESSES, ITEMS, canBuy } from '../src/sim/catalog.js';
import { drawCloseup, PRESS_TOOL, pressToolOf } from '../src/render/closeups-art.js';
import { planCloseups, gearOf, SHOW } from '../src/render/closeups.js';
import { initialState, startDay } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { moduleRng } from '../src/render/registry.js';
import { closingMinute } from '../src/sim/events.js';

const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d', 'monde3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;

const NONE = {press:'main', caisse:false, tpe:false, phone:false, drone:false};
const ALL = (press) => ({press, caisse:true, tpe:true, phone:true, drone:true});
const gearOfMeshes = (ms) => ms.filter((m) => m.gear);
const aabb = (m) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
  return {lo, hi};
};
const meets = (a, b, eps = 0.002) => [0, 1, 2].every((k) => a.lo[k] < b.hi[k] - eps && b.lo[k] < a.hi[k] - eps);
const finite = (m) => m.verts.every((v) => v.length === 3 && v.every(Number.isFinite)) && m.faces.every((f) => f.i.every((i) => i >= 0 && i < m.verts.length) && typeof f.c === 'string');

test('matériel du catalogue : chaque article durable a son dessin sur le stand', () => {
  assert.deepEqual(Object.keys(PRESSES).sort(), Object.keys(PRESS_TOOL).sort(), 'une presse dessinée par presse du jeu');
  for (const id of Object.keys(ITEMS)) assert.ok(['caisse', 'tpe', 'phone', 'luxe', 'drone'].includes(id), `article sans dessin : ${id}`);
});

test('stand : chaque matériel présent dans les maillages s’il est possédé, absent sinon', () => {
  for (let level = 0; level <= 5; level++) {
    const bare = gearOfMeshes(standMeshes(level, {...NONE, stand:level}));
    assert.deepEqual(bare.map((m) => m.gear), ['press'], `niveau ${level} : seule la presse à la main`);
    assert.equal(bare[0].kind, 'main');
    for (const press of Object.keys(PRESSES)) {
      const g = gearOfMeshes(standMeshes(level, {...NONE, stand:level, press}));
      assert.deepEqual(g.map((m) => [m.gear, m.kind]), [['press', press]], `niveau ${level}, ${press}`);
    }
    for (const id of ['caisse', 'tpe', 'phone']) {
      const g = gearOfMeshes(standMeshes(level, {...NONE, stand:level, [id]:true})).map((m) => m.gear);
      assert.ok(g.includes(id), `niveau ${level} : ${id} possédé mais absent`);
      assert.equal(g.length, 2);
      assert.ok(!gearOfMeshes(standMeshes(level, {...NONE, stand:level})).some((m) => m.gear === id));
    }
    const lux = standMeshes(level, {...NONE, stand:level, luxe:true}), plain = standMeshes(level, {...NONE, stand:level});
    assert.ok(lux.filter((m) => m.gear === 'luxe').length >= 3, `niveau ${level} : verres de luxe`);
    assert.equal(plain.filter((m) => m.gear === 'luxe').length, 0);
    for (const m of standMeshes(level, {...ALL('colonne'), stand:level, luxe:true})) assert.ok(finite(m), `niveau ${level}`);
  }
});

test('stand : le matériel tient sur le plateau, sans chevauchement entre objets ni avec le stand, la base du drone, le bocal, l’ardoise', () => {
  const drone = {lo:[BASE[0] - 0.13, BASE[1] - 0.06, BASE[2] - 0.1], hi:[BASE[0] + 0.13, BASE[1] + 0.3, BASE[2] + 0.1]};
  const jar = {lo:[-0.84, 0, 3.3], hi:[-0.66, 1.5, 3.41]}, slate = {lo:[-3.6, 0, 3.2], hi:[-2.95, 1.4, 3.6]};
  for (let level = 0; level <= 5; level++) for (const press of Object.keys(PRESSES)) {
    const eq = {...ALL(press), stand:level, luxe:true}, all = standMeshes(level, eq);
    const gear = all.filter((m) => m.gear && m.gear !== 'luxe'), rest = all.filter((m) => !m.gear);
    const top = GEAR_SPOTS[level].y;
    for (let i = 0; i < gear.length; i++) {
      const a = aabb(gear[i]);
      assert.ok(a.lo[1] >= top - 0.03, `niveau ${level} : ${gear[i].gear} sous le plateau`);
      for (let j = i + 1; j < gear.length; j++) assert.ok(!meets(a, aabb(gear[j])), `niveau ${level}, ${press} : ${gear[i].gear} sur ${gear[j].gear}`);
      for (const o of [drone, jar, slate]) assert.ok(!meets(a, o), `niveau ${level} : ${gear[i].gear} sur la base du drone, le bocal ou l’ardoise`);
      for (const m of rest) {
        const b = aabb(m);
        if (b.hi[1] <= top + 0.012 || (gear[i].gear === 'press' && press === 'electrique' && b.hi[1] <= top + 0.02)) continue; // plateau et ce qui est dessous
        assert.ok(!meets(a, b), `niveau ${level}, ${press} : ${gear[i].gear} dans un objet du stand`);
      }
    }
    for (const g of all.filter((m) => m.gear === 'luxe')) for (const m of gear) assert.ok(!meets(aabb(g), aabb(m)), `niveau ${level} : verre de luxe sur ${m.gear}`);
  }
});

test('stand : le matériel livré le lendemain de l’achat, posé et rangé avec le stand', () => {
  let s = {...initialState(3), money:5000};
  s = {...s, pending:['caisse', 'tpe', 'colonne', 'phone']};
  assert.ok(!gearOfMeshes(standMeshes(0, standGear(s))).some((m) => m.gear === 'caisse'), 'pas encore livré');
  const next = startDay(s), meshes = standMeshes(0, standGear(next));
  assert.deepEqual(gearOfMeshes(meshes).map((m) => m.kind ?? m.gear), ['colonne', 'caisse', 'tpe', 'phone']);
  const ph = standPhases(meshes);
  assert.equal(standAt(ph, 0).length, 0);
  assert.ok(standAt(ph, 1).filter((m) => m.gear).length === 4);
  for (const p of ph.filter((x) => x.m.gear)) assert.ok(p.band >= 1 && p.band <= 2, 'posé avec le dessus de table');
  assert.equal(canBuy({...next, money:5000}, 'caisse').reason, 'deja');
});

// faux contexte 2D qui note les couleurs de remplissage et les textes
function recCtx() {
  const fills = new Set(), texts = [], calls = {n:0};
  const grad = {addColorStop() {}};
  const target = {measureText:(s) => ({width:String(s).length * 10}), createLinearGradient:() => grad, createRadialGradient:() => grad,
    fillText:(s) => texts.push(String(s))};
  const p = new Proxy(target, {
    get(t, k) { return k in t ? t[k] : () => { calls.n++; }; },
    set(t, k, v) { if (k === 'fillStyle') fills.add(v); t[k] = v; return true; },
  });
  return {g:p, fills, texts, calls};
}
const draw = (subject, gear, price = 2) => {
  const r = recCtx();
  for (let t = 0; t <= SHOW; t += 0.1) drawCloseup(r.g, subject, t, SHOW, {skin:'#f2c7a5', shirt:'#3a7bd5'}, {}, {price, side:1, gear});
  return r;
};

test('gros plans : le pressage montre la presse achetée', () => {
  const MARK = {main:'#e8eef2', manivelle:'#2e9d5a', colonne:'#b8261f', electrique:'#f4f4f4'};
  for (const press of Object.keys(PRESSES)) {
    const r = draw('press', {press});
    assert.ok(r.fills.has(MARK[press]), press);
    for (const other of Object.keys(MARK)) if (other !== press) assert.ok(!r.fills.has(MARK[other]), `${press} : dessine aussi ${other}`);
  }
  assert.ok(draw('press', {press:'electrique'}).texts.includes('Vrrrrr !'));
  assert.ok(draw('press', {press:'manivelle'}).texts.includes('Cric crac !'));
  assert.equal(pressToolOf({press:'colonne'}), 'colonne'); assert.equal(pressToolOf({}), 'main');
});

test('gros plans : caisse enregistreuse pour la monnaie si achetée, boîte à monnaie sinon ; terminal pour la carte, code QR sans terminal', () => {
  const REG = '#c9ccd1', TIN = '#2e7d4a', TPE = '#30343c';
  for (const s of ['coin', 'change', 'count']) {
    const withReg = draw(s, {caisse:true}), without = draw(s, {caisse:false});
    assert.ok(withReg.fills.has(REG) && !withReg.fills.has(TIN), `${s} avec caisse`);
    assert.ok(without.fills.has(TIN) && !without.fills.has(REG), `${s} sans caisse`);
  }
  assert.ok(draw('coin', {caisse:true}, 2.5).texts.includes('2,50 €'), 'prix sur l’afficheur de la caisse');
  assert.ok(draw('card', {tpe:true}).fills.has(TPE));
  const qr = draw('phonepay', {phone:true, tpe:false}), tpe = draw('phonepay', {phone:true, tpe:true});
  assert.ok(qr.texts.includes('Scannez') && !qr.fills.has(TPE));
  assert.ok(tpe.fills.has(TPE) && !tpe.texts.includes('Scannez'));
});

test('gros plans : le matériel du jour suit l’état (verres de luxe compris) et accompagne chaque gros plan', () => {
  const state = {...initialState(5), day:12, price:1.8, equipment:{stand:5, press:'electrique', caisse:true, tpe:true, phone:true},
    stock:{lemons:[{kg:40, day:12}], sugarKg:10, iceKg:8, cups:400, luxe:30}};
  assert.deepEqual(gearOf(state), {press:'electrique', caisse:true, tpe:true, phone:true, luxe:true});
  assert.deepEqual(gearOf({equipment:{stand:0, press:'main', caisse:false, tpe:false, phone:false}, stock:{luxe:0}}), {press:'main', caisse:false, tpe:false, phone:false, luxe:false});
  const {timeline} = simulateDay(state, {deliveryMinute:0}), slots = state.weather[11].slots;
  const items = planCloseups(12, state, {rng:moduleRng(5, 12, 'closeups'), timeline, rainAt:(t) => slots[Math.min(2, Math.floor(t / 240))].rain, CLOSE:closingMinute(5, 12)});
  assert.ok(items.length > 0);
  for (const it of items) assert.deepEqual(it.data.gear, gearOf(state));
  const a = draw('pour', {luxe:true}), b = draw('pour', {luxe:false});
  assert.ok(a.calls.n > b.calls.n, 'verre à pied : pied et jambe en plus');
});

test('stand : dessus de table découpés autour du matériel, plus loin de la caméra que le centre de chaque objet du fond', () => {
  const cam = T.camera(CAMERA.pos, CAMERA.target, CAMERA.fov), depth = (pts) => pts.reduce((s, p) => s + T.project(p, cam)[2], 0) / pts.length;
  for (let level = 0; level <= 5; level++) {
    const all = standMeshes(level, {...ALL('colonne'), stand:level, luxe:true}), y = GEAR_SPOTS[level].y;
    const tops = all.filter((m) => !m.gear).flatMap((m) => m.faces.map((f) => f.i.map((k) => m.verts[k])))
      .filter((P) => P.length === 4 && P.every((p) => Math.abs(p[1] - y) < 1e-9));
    assert.ok(tops.length > 4, `niveau ${level} : plateau découpé`);
    const span = (P, k) => [Math.min(...P.map((p) => p[k])), Math.max(...P.map((p) => p[k]))];
    for (const g of all.filter((m) => m.gear === 'caisse' || m.gear === 'tpe')) { // rangée du fond : plus loin que le centre du plateau
      const b = aabb(g), cx = (b.lo[0] + b.hi[0]) / 2, cz = (b.lo[2] + b.hi[2]) / 2;
      const under = tops.filter((P) => span(P, 0)[0] <= cx && span(P, 0)[1] >= cx && span(P, 2)[0] <= cz && span(P, 2)[1] >= cz);
      assert.ok(under.length >= 1, `niveau ${level} : ${g.gear} sans carreau dessous`);
      const mid = [[cx, (b.lo[1] + b.hi[1]) / 2, cz]]; // centre de l'objet
      for (const P of under) assert.ok(depth(P) > depth(mid), `niveau ${level} : le plateau passerait devant ${g.gear}`);
    }
  }
});
