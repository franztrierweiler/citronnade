import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { buildTown, hillY, isOldTown, colStrips, WIN, TOWN, PLAIN, GROUP, VILLA_LOTS, VILLA_D, TOWN_LOD, LACETS, WEST_W,
  VILLA_NEAR, VILLA_FAR, TERRAIN_LOD, HOUSE_LOD, HOUSE_FAR, GARDEN_FAR, MANOR_LOT, townLots, villaLot } from '../src/render/town.js';
import { house, KINDS, VARIANTS, LEVELS } from '../src/render/houses.js';
import { roadDist, nearestRoad } from '../src/render/streets.js';
import { roadHit } from '../src/render/streets.js';
import { CASINO, isOldCasino } from '../src/render/casino.js';
import { lodHidden, LOD_FAR } from '../src/render/decor.js';
import { cliffSegment, cliffPoint, CLIFF, CAP_Z } from '../src/render/coast.js';
import { eastDecor } from '../src/render/east.js';
import { flyItems } from '../src/render/fly-list.js';

// vrai décor de la digue : moteurs chargés comme dans index.html (scripts classiques), M et V rendus par une fonction
const engine = (f) => readFileSync(new URL(`../src/engine/${f}.js`, import.meta.url), 'utf8');
for (const f of ['moteur', 'personnages', 'poly3d']) vm.runInThisContext(engine(f), {filename:f});
globalThis.T = globalThis.CAM.P3;
const world = () => vm.runInThisContext('(function(){' + engine('monde3d') + ';return {M, V};})()');

const faces = (list) => list.reduce((s, m) => s + m.faces.length, 0);
const single = (m) => { const c = m.faces[0]?.c; return c && m.faces.every((f) => f.c === c) ? c : null; };
const bounds = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of m.verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } return {lo, hi}; };
const all = (made) => made.flatMap((m) => [m, ...(m.lod || [])]);
const ROAD = new Set(['#8e8b85', '#96938c']);
// point (x, z) dans le polygone d'une face, vu d'en haut
const covers = (m, f, x, z) => { let c = false; const P = f.i.map((k) => m.verts[k]);
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, , zi] = P[i], [xj, , zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
  return c; };

test('ville : la colline, les arbres et les villas d\'origine sont remplacés, le reste du décor est gardé', () => {
  const {M, V} = world(), before = M.slice();
  const old = M.filter(isOldTown), oldCasino = M.filter(isOldCasino);
  assert.equal(oldCasino.length, 10, 'casino d\'origine repéré (boîte, toit, 7 fenêtres, enseigne)');
  assert.ok(old.some((m) => single(m) === '#5f8a4a' && bounds(m).lo[2] === -90), 'colline d\'origine repérée');
  assert.ok(old.filter((m) => m.faces.some((f) => f.c === V.slate)).length > 100, 'villas d\'origine repérées');
  assert.ok(old.some((m) => ['#4f7a3a', '#456c34'].includes(single(m))), 'arbres d\'origine repérés');
  const made = buildTown(M);
  for (const m of [...old, ...oldCasino]) assert.ok(!M.includes(m));
  assert.deepEqual(M.filter(isOldTown), []);
  assert.deepEqual(M.filter(isOldCasino), []);
  assert.equal(M.length, before.length - old.length - oldCasino.length + made.length);
  for (const m of before) if (!old.includes(m) && !oldCasino.includes(m)) assert.ok(M.includes(m), 'maillage hors de la ville gardé');
  // le casino n'est plus sur la rue (z de −14 à −2,4) mais de l'autre côté de l'avenue, ses vitres allumées la nuit (WIN)
  for (const k of ['casino', 'manor']) {
    const m = made.find((q) => q.town === k), {lo, hi} = bounds(m);
    assert.ok(hi[2] <= -13.8 && lo[2] >= -34.5, `${k} derrière l'avenue (z de ${lo[2]} à ${hi[2]})`);
    assert.ok(m.faces.filter((f) => f.c === WIN).length > 40, `vitres du ${k}`);
    assert.deepEqual(m.lod.map((q) => q.town), [k + '-far', k + '-block']);
  }
  // une villa détaillée par lot, des vitres de la couleur V.win (winFaces de scene.js)
  assert.equal(WIN, V.win);
  assert.equal(made.filter((m) => m.town === 'villa').length, VILLA_LOTS.length);
  // villas jusqu'au casino ; ni sur le casino, ni sur la rue à l'est, ni sur le lot du manoir, ni sur une rue réelle
  assert.ok(VILLA_LOTS.length > 45 && VILLA_LOTS.every((x) => x + 14 <= CASINO.x0 || x >= MANOR_LOT.x1), 'lots hors du casino et du manoir');
  assert.ok(VILLA_LOTS.every((x) => !roadHit(x, TOWN.front - VILLA_D, x + 14, TOWN.front)), 'lots hors des rues');
  const panes = made.flatMap((m) => m.faces.filter((f) => f.c === WIN));
  assert.ok(panes.length > 1000, `${panes.length} vitres`);
  for (const k of ['houses', 'gardens', 'terrain']) assert.ok(made.some((m) => m.town === k), k);
  // faces valides pour le moteur : indices dans le maillage, trois premiers sommets non alignés
  for (const m of all(made)) for (const f of m.faces) {
    assert.ok(f.i.every((k) => k >= 0 && k < m.verts.length) && (f.ci === undefined || f.ci < m.verts.length));
    assert.match(f.c, /^#[0-9a-f]{6}$/i, `couleur de face (${m.town})`);
    const [a, b, c] = f.i.slice(0, 3).map((k) => m.verts[k]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    assert.ok(Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-9, `face dégénérée (${m.town})`);
  }
});

test('ville : plaine sur PLAIN mètres depuis la rue, puis la colline monte jusqu\'au sommet boisé', () => {
  assert.ok(PLAIN >= 800, 'plaine d\'au moins 800 m (demande de l\'oncle : la zone près de la digue est plate)');
  for (let x = TOWN.x0; x <= TOWN.xEnd; x += 20) {
    assert.equal(hillY(x, TOWN.front), 0, `bord de la rue en x = ${x}`);
    let prev = 0;
    for (let d = 2; d <= TOWN.depth; d += 2) {
      const y = hillY(x, TOWN.front - d);
      assert.ok(y >= prev - 1e-9, `x = ${x}, d = ${d} : ${y} < ${prev}`); prev = y;
    }
    if (x >= TOWN.x0 + WEST_W && x <= 100) assert.ok(prev > 60, `sommet en x = ${x} : ${prev}`);
  }
  // plaine à plat (moins de 2,5 m de montée sur 800 m) dans la ville, puis la colline, douce puis plus forte
  for (let x = -440; x <= 76; x += 12) for (let d = 0; d <= PLAIN; d += 20) assert.ok(hillY(x, TOWN.front - d) <= 0.003 * PLAIN + 1e-9, `plaine en (${x}, ${d})`);
  const at = (d) => hillY(TOWN.xc, TOWN.front - d);
  assert.ok(at(PLAIN + 20) - at(PLAIN) < 2 && at(PLAIN + 100) - at(PLAIN + 80) > 2 * (at(PLAIN + 20) - at(PLAIN)), 'douce puis plus forte');
  // les sommets des dalles (détaillées et regroupées) suivent le relief ; dalles agrandies en vol (grow)
  const {M} = world(), made = buildTown(M);
  for (const m of all(made).filter((m) => m.town === 'terrain' || m.town === 'terrain-far')) {
    for (const v of m.verts) assert.ok(Math.abs(v[1] - hillY(v[0], v[2])) < 1e-9);
    assert.ok(m.faces.every((f) => f.grow), 'dalles sans joint clair en vol');
  }
});

test('ville : raccords de la colline, sans trou, des Vaches Noires (x = −1060) au bout est (x = 436)', () => {
  const {M} = world(), made = all(buildTown(M));
  // dalles détaillées et regroupées : chaque point de l'emprise est couvert
  for (const kind of ['terrain', 'terrain-far']) {
    const ts = made.filter((m) => m.town === kind || (m.plain && m.town === 'terrain')); // fond : une seule version
    // pas fin près de la digue (dalles de 12 m et rues de 4 m), plus large au fond (rangs de 36 m et plus)
    for (let x = TOWN.x0 + 0.3; x < TOWN.xEnd; x += 7.3) for (let z = TOWN.front - 0.4; z > TOWN.front - TOWN.depth; z -= z > TOWN.front - 330 ? 5.1 : 23.3)
      assert.ok(ts.some((m) => m.faces.some((f) => covers(m, f, x, z))), `${kind} : trou en (${x.toFixed(1)}, ${z.toFixed(1)})`);
  }
  // à l'ouest, la colline épouse le haut des Vaches Noires en x0 ; devant, le flanc est de la falaise ferme le relief
  const top = [5, 6, 7].map((j) => cliffPoint(CLIFF.x0, j, true));
  for (let z = CAP_Z; z >= TOWN.front - TOWN.depth; z -= 7) {
    const i = z >= top[1][2] ? 0 : 1, [a, b] = [top[i], top[i + 1]], y = z <= top[2][2] ? top[2][1] : a[1] + (b[1] - a[1]) * (z - a[2]) / (b[2] - a[2]);
    assert.ok(Math.abs(hillY(CLIFF.x0, z) - y) < 1e-9, `raccord en z = ${z}`);
  }
  const cap = cliffSegment(T, CLIFF.x0 - 60, CLIFF.x0, 30, false, true), capF = cap.faces[cap.faces.length - 1], cz = capF.i.map((k) => cap.verts[k][2]);
  assert.ok(capF.i.every((k) => cap.verts[k][0] === CLIFF.x0) && Math.min(...cz) === CAP_Z && Math.max(...cz) >= 50, 'flanc est de la falaise');
  for (let z = TOWN.front; z > CAP_Z; z -= 3) assert.ok(hillY(CLIFF.x0, z) <= cliffPoint(CLIFF.x0, 6, true)[1] + 1e-9, 'colline sous le flanc');
  // côté ouest en pente douce (avant : 82 m en 45 m)
  for (let x = TOWN.x0; x <= -700; x += 10) for (let d = 1; d < TOWN.depth; d += d < 330 ? 3 : 9) {
    const z = TOWN.front - d;
    assert.ok(hillY(x, z - 1) - hillY(x, z + 1) < 2 * 0.6, `pente en (${x}, ${d})`);
    assert.ok(Math.abs(hillY(x + 1, z) - hillY(x - 1, z)) < 2 * 0.3, `pente latérale en (${x}, ${d})`);
  }
  // à l'est : plus de colline raide propre au bout de la digue (east.js) ; la ville s'abaisse jusqu'à la prairie (y = 0)
  assert.ok(!eastDecor(T).some((m) => m.faces.some((f) => f.c === '#5f8a4a')), 'colline de east.js retirée');
  for (let d = 0; d <= TOWN.depth; d += 10) assert.ok(Math.abs(hillY(TOWN.xEnd, TOWN.front - d)) < 1e-9);
  for (let x = 60; x <= 200; x += 10) assert.ok(hillY(x, TOWN.front - PLAIN - 150) > 30, `colline au fond, derrière la pétanque, en x = ${x}`);
});

test('ville : plus de rue en lacets ni de rue de la grille : dalles de jardin, rues réelles à part (streets.js)', () => {
  assert.deepEqual(LACETS, []);
  assert.deepEqual(colStrips(-8, 4), [[-8, 4, true]]);
  const {M} = world(), made = buildTown(M);
  for (const m of all(made).filter((q) => q.town === 'terrain' || q.town === 'terrain-far'))
    for (const f of m.faces) if (ROAD.has(f.c)) assert.ok(f.i.every((k) => m.verts[k][0] >= TOWN.x1 - 1e-6 || m.verts[k][0] < -440 - 1e-6), 'dalle de rue dans la ville');
  assert.ok(made.some((m) => m.town === 'streets' && m.lod[0].town === 'streets-far'), 'rues réelles');
  assert.equal(made.filter((m) => m.town === 'church').length, 1, 'église');
});

test('ville : idempotent (la scène peut être créée plusieurs fois)', () => {
  const {M} = world(), made = buildTown(M), copy = M.slice();
  const again = buildTown(M);
  assert.equal(again, made);
  assert.equal(M.length, copy.length);
  assert.ok(M.every((m, i) => m === copy[i]));
});

test('ville : plafond de faces (décor de la vue de jeu, vue drone au loin)', () => {
  const {M} = world(), f0 = faces(M), made = buildTown(M);
  const game = faces(M) - f0;
  // maisons et villas détaillées (houses.js : 200 à 650 faces chacune, parcelles comprises) jusqu'à 130 m de l'avenue,
  // simples au-delà ; la vue de jeu regarde la mer : la ville, derrière la caméra, est écartée par sphère englobante et ne
  // coûte qu'au décor peint une fois
  assert.ok(game <= 140000, `${game} faces de plus dans le décor de la vue de jeu`);
  // vu de très loin : dalles regroupées, maisons en murs et toits (6 à 15 faces), villas de même, sans parcelles
  const far = faces(all(made).filter((m) => ['terrain-far', 'houses-row', 'villas-block'].includes(m.town) || (m.plain && m.town === 'terrain')));
  assert.ok(far <= 12000, `${far} faces vues de très loin`);
});

test('maisons : six modèles, quatre variantes, budget de faces par niveau de détail', () => {
  for (const k of KINDS) for (let v = 0; v < VARIANTS; v++) for (const villa of [false, true]) {
    const [f, s, b] = LEVELS.map((l) => house(k, v, l, villa).faces.length);
    assert.ok(f >= 150 && f <= 800, `${k} ${v} détaillée : ${f} faces`);
    assert.ok(s <= 100 && s * 4 <= f, `${k} ${v} simple : ${s} faces`);
    assert.ok(b <= 16 && b * 2 <= s, `${k} ${v} murs et toit : ${b} faces`);
    const full = house(k, v, 'full', villa), simple = house(k, v, 'simple', villa);
    assert.ok(full.faces.filter((q) => q.c === '$G').every((q) => q.wg !== undefined), 'carreaux numérotés par fenêtre');
    assert.ok(full.nwg >= 8 && simple.nwg >= 3, `${k} : ${full.nwg} fenêtres`);
    for (const c of ['$R', '$G', '$C']) assert.ok(full.faces.some((q) => q.c === c), `${k} : ${c}`);
  }
  // modèles reconnaissables : colombages, damier de silex, tour
  const colors = (k) => new Set(house(k, 0, 'full').faces.map((q) => q.c));
  assert.ok(colors('anglo').has('$T') && colors('normande').has('$T'), 'pans de bois');
  assert.ok(colors('damier').has('$F'), 'damier de brique et silex');
  assert.ok(house('belle', 0, 'full').box[3] > 2, 'tour en saillie');
});

test('maisons : variété, tournées vers leur rue (villas du front de mer vers la mer)', () => {
  const {lots} = townLots(), withHouse = lots.filter((L) => L.kind);
  assert.ok(withHouse.length > 600, `${withHouse.length} maisons`);
  const near = new Set(withHouse.filter((L) => TOWN.front - L.c[1] < 200).map((L) => L.kind));
  assert.equal(near.size, KINDS.length, 'les six modèles près de la mer');
  const combos = new Set(withHouse.map((L) => L.kind + L.v));
  assert.ok(combos.size >= 18, `${combos.size} modèles et variantes`);
  assert.ok(lots.some((L) => L.plaza === 'place') && lots.some((L) => L.plaza === 'parking'), 'places et parkings');
  let notSouth = 0;
  for (const L of withHouse) {
    assert.ok(Math.abs(Math.hypot(L.fx, L.fz) - 1) < 1e-9);
    // la façade regarde la rue : la porte est plus près de la rue que le fond de la maison ; une parcelle le long d'une rue
    // la borde (les cœurs d'îlots, inner, regardent la rue la plus proche)
    assert.ok(Math.abs(L.fx + L.n[0]) < 1e-9 && Math.abs(L.fz + L.n[1]) < 1e-9, 'maison tournée vers le bord avant de sa parcelle');
    const fm = [L.c[0] - L.n[0] * L.d / 2, L.c[1] - L.n[1] * L.d / 2], r = nearestRoad(L.c[0], L.c[1], 60);
    if (!L.inner) assert.ok(roadDist(fm[0], fm[1], 10) < 1.5, 'parcelle au bord de sa rue');
    else if (r) assert.ok(L.fx * (r.x - L.c[0]) + L.fz * (r.z - L.c[1]) > 0, `maison en (${L.X.toFixed(0)}, ${L.Z.toFixed(0)}) dos à la rue`);
    if (L.fz < 0.9) notSouth++;
  }
  assert.ok(notSouth > withHouse.length / 3, `${notSouth} maisons qui ne regardent pas la mer`);
  for (const x of VILLA_LOTS) { const V = villaLot(x); assert.ok(V.fx === 0 && V.fz === 1, 'villa face à la mer'); }
  assert.ok(new Set(VILLA_LOTS.map((x) => villaLot(x).kind)).size >= 4, 'villas variées');
});

test('ville : niveaux de détail du vol (villas, maisons de la pente par îlots, dalles, jardins)', () => {
  const {M} = world(), made = buildTown(M);
  assert.equal(TOWN_LOD, LOD_FAR);
  assert.ok(VILLA_NEAR < VILLA_FAR && HOUSE_LOD < HOUSE_FAR && GARDEN_FAR < HOUSE_LOD && GARDEN_FAR < TERRAIN_LOD);
  const at = (m, d) => [m.lodC[0], m.lodC[1] + d * 0.3, m.lodC[2] + d * Math.sqrt(1 - 0.09)];
  const shown = (list, pos) => list.filter((m) => !lodHidden(m, pos)).map((m) => m.town);
  // villas : détaillées, puis simples (par groupe), puis murs et toits
  const villas = made.filter((m) => m.town === 'villa'), heads = villas.filter((m) => m.lod);
  assert.equal(heads.length, Math.ceil(VILLA_LOTS.length / GROUP));
  for (const h of heads) {
    const group = villas.filter((v) => v.lodC === h.lodC);
    assert.ok(group.length >= 1 && group.length <= GROUP);
    assert.deepEqual(h.lod.map((m) => m.town), ['villas-far', 'villas-block']);
    const [far, block] = h.lod;
    assert.ok(!M.includes(far) && !M.includes(block));
    assert.ok(faces([block]) < faces([far]) / 2 && faces([far]) < faces(group) / 2, 'versions de plus en plus légères');
    const list = [...group, far, block];
    assert.deepEqual([...new Set(shown(list, at(h, 20)))], ['villa']);
    assert.deepEqual(shown(list, at(h, (VILLA_NEAR + VILLA_FAR) / 2)), ['villas-far']);
    assert.deepEqual(shown(list, at(h, VILLA_FAR + 50)), ['villas-block']);
  }
  // maisons par îlots : détaillées, simples, puis murs et toits ; dalles détaillées puis regroupées
  const houses = made.filter((m) => m.town === 'houses' && !m.plain && m.lod.some((q) => q.town === 'houses-far'));
  assert.ok(houses.length > 25, `${houses.length} îlots détaillés`);
  let rows = 0;
  for (const h of houses) {
    const list = [h, ...h.lod];
    assert.equal(h.lodRole, 'detail'); assert.ok(h.flyKeep && h.lod.every((m) => m.flyKeep), 'îlots gardés au loin en vol');
    assert.deepEqual(shown(list, at(h, HOUSE_LOD - 10)), ['houses']);
    const far = shown(list, at(h, (HOUSE_LOD + HOUSE_FAR) / 2)), row = shown(list, at(h, HOUSE_FAR + 50));
    assert.ok(far.length <= 1 && row.length <= 1 && !far.includes('houses') && !row.includes('houses'));
    if (far.length) assert.equal(far[0], 'houses-far');
    if (row.length) { assert.equal(row[0], 'houses-row'); rows++; }
    const s = h.lod.find((m) => m.town === 'houses-far'), r = h.lod.find((m) => m.town === 'houses-row');
    if (s) assert.ok(faces([s]) < faces([h]), 'maisons simples plus légères');
    if (r && s) assert.ok(faces([r]) <= faces([s]), 'rangées pas plus lourdes');
  }
  assert.ok(rows > 25, `${rows} îlots en murs et toits`);
  // fond de la plaine et colline (plain) : vus de loin seulement, version simple dès la vue de jeu
  for (const p of made.filter((m) => m.plain)) assert.ok(!lodHidden(p, at(p, 30)) && p.lodC[2] < TOWN.front - 300, p.town);
  for (const t of made.filter((m) => m.town === 'terrain' && !m.plain)) {
    const [s] = t.lod;
    assert.equal(s.town, 'terrain-far'); assert.ok(faces([s]) < faces([t]));
    assert.deepEqual(shown([t, s], at(t, TERRAIN_LOD - 10)), ['terrain']);
    assert.deepEqual(shown([t, s], at(t, TERRAIN_LOD + 10)), ['terrain-far']);
  }
  // arbres des jardins et des rues : écartés au-delà de GARDEN_FAR
  for (const g of made.filter((m) => m.town === 'gardens')) {
    assert.ok(!lodHidden(g, at(g, GARDEN_FAR - 10)) && lodHidden(g, at(g, GARDEN_FAR + 10)));
  }
  // en vol, les îlots de maisons et les dalles ne sont jamais écartés comme de petits objets
  for (const it of flyItems(all(made).filter((m) => /^(houses|terrain)/.test(m.town)))) assert.ok(!it.small, it.m.town);
});

test('arrière-pays du drone (vue à 100 m) : prés sans trou derrière les falaises, la colline et la prairie est, dessinés avec le sol', async () => {
  const { backLand, BACK_Z } = await import('../src/render/town.js');
  const { EAST_COAST } = await import('../src/render/coast.js');
  const b = backLand(), xs = new Set();
  assert.ok(b.faces.length > 0 && b.faces.every((f) => f.seam));
  for (const f of b.faces) { const v = f.i.map((k) => b.verts[k]); xs.add(v[0][0]); xs.add(v[1][0]); }
  const cols = [...xs].sort((a, c) => a - c);
  assert.equal(cols[0], CLIFF.x1, 'depuis le bout ouest des falaises');
  assert.ok(cols[cols.length - 1] > EAST_COAST.x1, 'au-delà de Trouville');
  // chaque colonne part du bord des terres du décor et va jusqu'à BACK_Z, sans trou entre ses rangs
  const top = TOWN.front - TOWN.depth;
  for (let i = 0; i < cols.length - 1; i++) {
    const xm = (cols[i] + cols[i + 1]) / 2, fs = b.faces.filter((f) => Math.abs((b.verts[f.i[0]][0] + b.verts[f.i[1]][0]) / 2 - xm) < 1e-6);
    const zs = fs.flatMap((f) => f.i.map((k) => b.verts[k][2])), z0 = xm < TOWN.x0 || xm >= TOWN.xEnd ? -300 : top;
    assert.equal(Math.max(...zs), z0, `colonne ${xm}`); assert.equal(Math.min(...zs), BACK_Z);
    let area = 0; for (const f of fs) area += Math.abs(b.verts[f.i[0]][2] - b.verts[f.i[3]][2]);
    assert.ok(Math.abs(area - (z0 - BACK_Z)) < 1e-6, `colonne ${xm} : rangs jointifs`);
    // derrière la colline : à la hauteur de son sommet
    if (xm > TOWN.x0 && xm < TOWN.xEnd) for (const f of fs) for (const k of f.i) assert.ok(Math.abs(b.verts[k][1] - hillY(b.verts[k][0], top)) < 1e-9);
  }
});

test('dalles de la ville dessinées en vol avec le sol (under) : jamais par-dessus une maison', () => {
  const {M} = world(), made = buildTown(M);
  const tiles = made.filter((m) => m.town === 'terrain').flatMap((m) => [m, ...(m.lod || [])]);
  assert.ok(tiles.length > 0 && tiles.every((m) => m.faces.every((f) => f.under)));
  assert.ok(all(made.filter((m) => m.town === 'houses')).every((m) => m.faces.every((f) => !f.under)));
});
