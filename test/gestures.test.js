import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planGestures, gestureAt, planLunch, LUNCH_FROM, LUNCH_TO, ik, SERVICE_POSES, PRESS_POSES, CHORES, IDLE, RECIPES, GMIN, SERVE_MIN } from '../src/render/gestures.js';
import { initialState } from '../src/sim/game.js';
import { simulateDay } from '../src/sim/day.js';
import { createRng } from '../src/sim/rng.js';
import { buildClients } from '../src/render/scene.js';

// journée chaude simulée : beaucoup de ventes (glace en stock) ; eq : matériel du stand
function busyDay(seed = 3, eq = {}) {
  const s = initialState(seed);
  const st = {...s, stock:{...s.stock, iceKg:10}, equipment:{...s.equipment, ...eq}, weather:s.weather.map((w) => ({...w, slots:w.slots.map(() => ({temp:29, rain:false}))}))};
  return simulateDay(st, {deliveryMinute:0}).timeline;
}
const PAY = ['coin', 'change', 'card', 'qr'];
// gestes du service d'un client, le geste regroupé « servir » remplacé par ses étapes
const stepsOf = (plan, id) => plan.filter((s) => s.clientId === id).flatMap((s) => (s.pose === 'serve' ? s.steps : [s.pose]));
const ALL_POSES = [...SERVICE_POSES, ...Object.values(PRESS_POSES), 'fill', ...new Set([...CHORES, ...IDLE]), 'ready', 'eat'];

test('gestes : un service à chaque vente (verser, glaçons, tendre le verre, encaisser), pressage à chaque verre préparé', () => {
  const tl = busyDay(), plan = planGestures(tl, {rand:createRng(1)});
  const buys = tl.filter((e) => e.type === 'buy'), presses = tl.filter((e) => e.type === 'press');
  assert.ok(buys.length > 20 && presses.length > 20);
  for (const e of buys) {
    const mine = plan.filter((s) => s.clientId === e.clientId), steps = stepsOf(plan, e.clientId);
    assert.ok(mine.length >= 1 && steps.length >= 2 && mine.every((s) => SERVICE_POSES.includes(s.pose)), `vente à ${e.t}`);
    assert.ok(steps.includes('give'), `verre tendu à ${e.t}`);
    assert.ok(PAY.includes(steps[steps.length - 1]), `paiement à ${e.t}`);
  }
  // un pressage visible à chaque verre préparé, sauf pendant un service
  for (const e of presses) {
    const g = gestureAt(plan, e.t + 0.1);
    if (!SERVICE_POSES.includes(g.pose)) assert.equal(g.pose, 'press', `pressage à ${e.t}`);
  }
});

test('gestes : variété sur une journée chargée, jamais deux fois de suite la même variante de service', () => {
  for (const seed of [1, 2, 3]) {
    const eq = {tpe:true, phone:true}, plan = planGestures(busyDay(seed, eq), {rand:createRng(seed), equipment:eq});
    const poses = new Set(plan.map((s) => s.pose));
    assert.ok(poses.size >= 6, `${poses.size} gestes`);
    for (const p of ['pour', 'ice', 'give', 'coin', 'card']) assert.ok(poses.has(p), p);
    const variants = [], seen = new Set();
    for (const s of plan) if (s.clientId !== undefined && !seen.has(s.clientId)) { seen.add(s.clientId); variants.push(s.variant); }
    assert.ok(new Set(variants).size >= 3, 'plusieurs variantes');
    assert.ok(variants.every((v) => v >= 0 && v < RECIPES.length));
    for (let i = 1; i < variants.length; i++) assert.notEqual(variants[i], variants[i - 1], `variante répétée (vente ${i})`);
    // gestes d'attente : jamais deux fois de suite le même
    const idle = plan.filter((s) => [...CHORES, ...IDLE].includes(s.pose));
    for (let i = 1; i < idle.length; i++) if (idle[i].t0 === idle[i - 1].t1) assert.notEqual(idle[i].pose, idle[i - 1].pose, `${idle[i].pose} à ${idle[i].t0}`);
  }
});

test('gestes : la presse suit l\'équipement, le pichet est rempli de temps en temps', () => {
  for (const [press, pose] of Object.entries(PRESS_POSES)) {
    const plan = planGestures(busyDay(3, {press}), {rand:createRng(2), equipment:{press}});
    const poses = new Set(plan.map((s) => s.pose));
    assert.ok(poses.has(pose), `${press} → ${pose}`);
    for (const other of Object.values(PRESS_POSES)) if (other !== pose) assert.ok(!poses.has(other), `${press} : pas de ${other}`);
    assert.ok(poses.has('fill'), 'pichet rempli');
  }
});

test('gestes : terminal tendu pour la carte avec le TPE seulement, QR code par téléphone, sinon pièces', () => {
  const tl = busyDay(3, {tpe:true, phone:true}), pay = new Map(tl.filter((e) => e.type === 'buy').map((e) => [e.clientId, e.pay]));
  assert.ok([...pay.values()].includes('card'));
  const payOf = (plan, id) => stepsOf(plan, id).filter((p) => PAY.includes(p));
  const withTpe = planGestures(tl, {rand:createRng(4), equipment:{tpe:true, phone:true}});
  for (const [id, p] of pay) {
    const got = payOf(withTpe, id);
    if (p === 'card') assert.deepEqual(got, ['card'], `client ${id}`);
    else if (p === 'phone') assert.deepEqual(got, ['qr'], `client ${id}`);
    else assert.ok(got.length >= 1 && got.every((x) => x === 'coin' || x === 'change'), `client ${id}`);
  }
  const noTpe = planGestures(tl, {rand:createRng(4), equipment:{tpe:false, phone:true}});
  assert.ok(!noTpe.some((s) => s.pose === 'card'), 'pas de TPE sans TPE');
  const qr = planGestures([{type:'arrive', t:50, clientId:1}, {type:'buy', t:52, clientId:1, qty:1, pay:'phone'}], {rand:createRng(1), equipment:{phone:true}});
  assert.ok(qr.some((s) => s.pose === 'qr'));
  assert.ok(!planGestures([], {rand:createRng(4), equipment:{tpe:true}}).some((s) => SERVICE_POSES.includes(s.pose)), 'pas de service sans client');
});

test('gestes : plusieurs verres pour un client, tendus sur un plateau', () => {
  const tl = [{type:'arrive', t:100, clientId:1}, {type:'press', t:100}, {type:'press', t:100.5}, {type:'buy', t:102, clientId:1, qty:2, pay:'cash'}];
  const give = planGestures(tl, {rand:createRng(1)}).find((s) => s.pose === 'give' || s.pose === 'serve');
  assert.equal(give.qty, 2); assert.equal(give.clientId, 1);
});

test('gestes : clients en file, services raccourcis mais jamais entrelacés', () => {
  const tl = [];
  for (let i = 1; i <= 6; i++) tl.push({type:'arrive', t:200, clientId:i});
  for (let i = 1; i <= 6; i++) tl.push({type:'buy', t:200 + i * 0.5, clientId:i, qty:1, pay:'cash'});
  const plan = planGestures(tl, {rand:createRng(3)}), serv = plan.filter((s) => s.clientId !== undefined);
  assert.deepEqual([...new Set(serv.map((s) => s.clientId))], [1, 2, 3, 4, 5, 6]);
  for (let i = 1; i <= 6; i++) assert.ok(stepsOf(plan, i).some((p) => PAY.includes(p)), `client ${i} encaissé`);
  for (const s of serv) assert.ok(s.t1 - s.t0 >= GMIN, `${s.pose} lisible`);
});

test('gestes : durées — segments contigus, aucun ne déborde sur le suivant, gestes du service assez longs pour être vus', () => {
  const eq1 = {tpe:true, phone:true, press:'colonne'};
  for (const [tl, eq] of [[busyDay(1, eq1), eq1], [busyDay(), {}], [[], {}]]) {
    const plan = planGestures(tl, {rand:createRng(2), equipment:eq, lunch:planLunch(tl, createRng(2))});
    assert.equal(plan[0].t0, 0); assert.equal(plan[plan.length - 1].t1, 720);
    for (let i = 1; i < plan.length; i++) assert.equal(plan[i].t0, plan[i - 1].t1, 'segments contigus');
    for (const s of plan) assert.ok(s.t1 > s.t0 && s.t1 - s.t0 <= 8, `${s.pose} : ${s.t0}–${s.t1}`);
    for (const s of plan) assert.ok(ALL_POSES.includes(s.pose), s.pose);
    // le service d'un client n'est jamais coupé par celui d'un autre
    const order = [];
    for (const s of plan) if (s.clientId !== undefined && order[order.length - 1] !== s.clientId) order.push(s.clientId);
    assert.equal(order.length, new Set(order).size, 'services entrelacés');
    for (const s of plan) if (s.t1 < 720) assert.ok(s.t1 - s.t0 >= GMIN, `${s.pose} trop court à ${s.t0}`);
    // geste à la minute m : avancement de 0 à 1, geste précédent pour la transition
    for (let m = 0; m < 720; m += 0.37) { const g = gestureAt(plan, m); assert.ok(g.k >= 0 && g.k < 1); }
    assert.equal(gestureAt(plan, 0).from, null);
    assert.equal(gestureAt(plan, plan[1].t0).from.pose, plan[0].pose);
  }
});

test('gestes : entre deux clients il essuie, aligne, compte ; seul, il regarde la mer, s\'étire, boit, fait signe, rajuste sa casquette', () => {
  const poses = new Set(planGestures([], {rand:createRng(4)}).map((s) => s.pose));
  for (const p of ['wipe', 'align', 'count', 'sea', 'stretch', 'drink', 'wave', 'cap']) assert.ok(poses.has(p), p);
});

test('gestes : les animations de Camille (103, 104, 106) imposent leur geste', () => {
  const plan = planGestures([], {rand:createRng(1), actions:[{t0:100, t1:110, pose:'wipe'}, {t0:240, t1:252, pose:'count'}]});
  assert.equal(gestureAt(plan, 105).pose, 'wipe'); assert.equal(gestureAt(plan, 245).pose, 'count');
});

test('gestes : planification pure, même tirage, même plan', () => {
  const tl = busyDay(), eq = {press:'electrique', tpe:true};
  assert.deepEqual(planGestures(tl, {rand:createRng(9), equipment:eq}), planGestures(tl, {rand:createRng(9), equipment:eq}));
});

test('repas de midi : entre 12 h et 13 h 30, sandwich ou salade de pâtes, au moment le plus calme', () => {
  const tl = busyDay(), foods = new Set();
  for (let seed = 1; seed < 30; seed++) {
    const l = planLunch(tl, createRng(seed));
    assert.ok(l.t >= LUNCH_FROM && l.t <= LUNCH_TO, `${l.t}`); foods.add(l.food);
    assert.deepEqual(planLunch(tl, createRng(seed)), l, 'même tirage, même repas');
  }
  assert.deepEqual([...foods].sort(), ['pasta', 'sandwich']);
  assert.equal(LUNCH_FROM, 180); assert.equal(LUNCH_TO, 270);
});

test('repas de midi : il pose son repas quand un client arrive, le sert, puis reprend', () => {
  const tl = busyDay(), lunch = planLunch(tl, createRng(5)), plan = planGestures(tl, {rand:createRng(5), lunch});
  const eat = plan.filter((s) => s.pose === 'eat');
  const total = eat.reduce((s, x) => s + x.t1 - x.t0, 0);
  assert.ok(total >= 4, `repas de ${total} min`);
  assert.ok(eat.every((s) => s.food === lunch.food));
  const clients = buildClients(tl);
  for (const s of eat) for (const c of clients) assert.ok(c.end <= s.t0 || c.arrive >= s.t1, `client ${c.id} pendant le repas`);
  assert.ok(eat[0].t0 >= lunch.t);
});

test('repas de midi : certains jours, la grand-mère l\'apporte', () => {
  const n = Array.from({length:40}, (_, i) => planLunch([], createRng(i + 1))).filter((l) => l.mamie).length;
  assert.ok(n > 4 && n < 25, `${n}`);
});

test('bras : la main atteint la cible quand elle est à portée, le coude plie vers l\'extérieur', () => {
  const r = ik([0, 0], [3, 4], 3, 3, -1);
  assert.ok(Math.abs(r.hand[0] - 3) < 1e-9 && Math.abs(r.hand[1] - 4) < 1e-9);
  assert.ok(Math.abs(Math.hypot(r.elbow[0], r.elbow[1]) - 3) < 1e-9);
  const far = ik([0, 0], [0, 20], 3, 3, 1);
  assert.ok(Math.abs(Math.hypot(...far.hand) - 6) < 1e-6, 'bras tendu');
});

test('gestes : en rafale, un seul geste continu « servir » par client (verser, tendre, encaisser) ; client isolé : gestes séparés', () => {
  const tl = [];
  for (let i = 1; i <= 5; i++) tl.push({type:'arrive', t:300 + i * 0.6, clientId:i}, {type:'buy', t:300 + i * 0.6, clientId:i, qty:1, pay:i === 3 ? 'card' : 'cash'});
  tl.push({type:'arrive', t:400, clientId:9}, {type:'buy', t:400, clientId:9, qty:1, pay:'cash'});
  const plan = planGestures(tl, {rand:createRng(5), equipment:{tpe:true}});
  for (let i = 2; i <= 5; i++) { // le premier a eu le temps de gestes séparés
    const mine = plan.filter((s) => s.clientId === i);
    assert.equal(mine.length, 1, `client ${i} : un seul geste`);
    assert.equal(mine[0].pose, 'serve');
    assert.deepEqual(mine[0].steps.slice(0, 2), ['pour', 'give']);
    assert.equal(mine[0].steps[2], i === 3 ? 'card' : 'coin');
    assert.ok(mine[0].t1 - mine[0].t0 >= SERVE_MIN, `client ${i} : ${mine[0].t1 - mine[0].t0} min`);
  }
  const alone = plan.filter((s) => s.clientId === 9);
  assert.ok(alone.length >= 3 && alone.every((s) => s.pose !== 'serve' && s.t1 - s.t0 >= GMIN), 'client isolé : gestes séparés et posés');
  assert.ok(alone.some((s) => s.pose === 'give') && alone[alone.length - 1].t1 <= 401, 'service fini juste après la vente');
  // gestureAt transmet les étapes du geste regroupé et la durée du geste précédent (transition)
  const s2 = plan.find((s) => s.clientId === 3), g = gestureAt(plan, s2.t0 + 0.1);
  assert.deepEqual(g.steps, s2.steps);
  assert.equal(g.from.pose, 'serve'); assert.ok(g.from.dur >= SERVE_MIN);
});
