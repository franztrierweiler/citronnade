import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSummer, demandClass, isBalanced, truthOf, bulletinText } from '../src/sim/weather.js';

const S = generateSummer(123);
test('62 jours de 3 tranches, déterministe', () => { assert.equal(S.length, 62); assert.deepEqual(generateSummer(123), S); });
test('classes', () => { assert.equal(demandClass({temp:30,rain:true}),0); assert.equal(demandClass({temp:17.9,rain:false}),0); assert.equal(demandClass({temp:18,rain:false}),1);
  assert.equal(demandClass({temp:26,rain:false}),1); assert.equal(demandClass({temp:26.1,rain:false}),2); assert.equal(demandClass({temp:32.1,rain:false}),3); });
test('été équilibré', () => { for(let s=1;s<=30;s++){ const w=generateSummer(s); assert.equal(isBalanced(w), true);
  const good=w.flatMap(d=>d.slots).filter(x=>demandClass(x)>=2).length; assert.ok(good>=35 && good<=60); } });
test('bulletin juste environ 9 fois sur 10', () => { let ok=0,n=0; for(let s=1;s<=20;s++) generateSummer(s).forEach(d=>{ n++; if(JSON.stringify(d.bulletin)===JSON.stringify(truthOf(d))) ok++; }); assert.ok(ok/n>0.82 && ok/n<0.97); });
test('jamais « beau »', () => S.forEach(d=>bulletinText(d.bulletin).forEach(l=>assert.ok(!/beau/i.test(l)))));
test('bulletinText : 4 lignes', () => {
  assert.deepEqual(bulletinText({pressure:'hausse',wind:1,clouds:'cumulus',sea:'calme'}),
    ['PRESSION : EN HAUSSE','VENT : FORCE 1','NUAGES : PETITS NUAGES RONDS (CUMULUS)','MER : CALME']);
});

const jour = (t, rain = false) => ({ slots: [{ temp: t, rain }, { temp: t, rain }, { temp: t, rain }] });
test('demandClass à 32 °C exactement', () => assert.equal(demandClass({temp:32,rain:false}),2));
test('truthOf : catégories', () => {
  assert.deepEqual(truthOf(jour(28)), {pressure:'hausse',wind:1,clouds:'cumulus',sea:'calme'});
  assert.deepEqual(truthOf(jour(22)), {pressure:'stable',wind:2,clouds:'cumulus',sea:'peu agitée'});
  assert.deepEqual(truthOf(jour(19)), {pressure:'baisse',wind:3,clouds:'cirrus',sea:'peu agitée'});
  const ondee = { slots: [{temp:22,rain:true},{temp:22,rain:false},{temp:22,rain:false}] };
  assert.deepEqual(truthOf(ondee), {pressure:'baisse',wind:3,clouds:'cirrus',sea:'peu agitée'});
  assert.deepEqual(truthOf(jour(25, true)), {pressure:'baisse',wind:4,clouds:'cumulonimbus',sea:'agitée'});
  assert.deepEqual(truthOf(jour(20, true)), {pressure:'baisse',wind:4,clouds:'stratus',sea:'agitée'});
});
// Été de référence équilibré : 15 jours chauds (45 tranches importantes), le reste modéré.
const base = () => Array.from({ length: 62 }, (_, i) => jour(i >= 9 && i <= 23 ? 28 : 22));
test('isBalanced : cas positif et négatifs', () => {
  assert.equal(isBalanced(base()), true);
  const pluie = base(); for (let i = 40; i < 45; i++) pluie[i] = jour(22, true);
  assert.equal(isBalanced(pluie), false, '5 jours de pluie');
  const semaine = base(); [0,1,2,3,5,6].forEach(i => { semaine[i] = jour(22, true); });
  assert.equal(isBalanced(semaine), false, 'semaine à 1 beau jour');
  const peu = base(); [9,10,11,12].forEach(i => { peu[i] = jour(22); });
  assert.equal(isBalanced(peu), false, '33 tranches importantes');
  const trop = base(); [30,31,32,33,34,35].forEach(i => { trop[i] = jour(28); });
  assert.equal(isBalanced(trop), false, '63 tranches importantes');
});

test('14 juillet : très beau, 30 °C, bulletin juste, dans toutes les parties', async () => {
  const { generateSummer, truthOf } = await import('../src/sim/weather.js');
  for (let seed = 1; seed <= 40; seed++) {
    const d = generateSummer(seed)[13];
    assert.ok(d.slots.every((s) => !s.rain));
    assert.equal(Math.max(...d.slots.map((s) => s.temp)), 30);
    assert.deepEqual(d.bulletin, truthOf(d));
  }
});

test('14 juillet fixé après le tirage : invitations et motards des autres jours inchangés', async () => {
  const { generateSummer, asDrawn, NEAR_BASTILLE } = await import('../src/sim/weather.js');
  const { invitePlan } = await import('../src/sim/grey.js');
  const { bikerDays } = await import('../src/sim/groups.js');
  const away = (d) => !NEAR_BASTILLE.includes(d);
  for (let seed = 1; seed <= 40; seed++) {
    const real = generateSummer(seed), drawn = asDrawn(real).map(({ drawn: _, ...w }) => w); // été tel que tiré, sans le 14 fixé
    assert.ok(real[13].drawn && drawn[13].slots === real[13].drawn);
    assert.deepEqual([...invitePlan(seed, real)].filter(([d]) => away(d)), [...invitePlan(seed, drawn)].filter(([d]) => away(d)));
    assert.deepEqual(bikerDays(seed, real).filter(away), bikerDays(seed, drawn).filter(away));
    assert.ok(!invitePlan(seed, real).has(14), 'pas d\'invitation un jour de beau temps');
  }
});
