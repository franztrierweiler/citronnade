import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSummer, demandClass, isBalanced, truthOf, bulletinText } from '../src/sim/weather.js';

const S = generateSummer(123);
test('62 jours de 3 tranches, déterministe', () => { assert.equal(S.length, 62); assert.deepEqual(generateSummer(123), S); });
test('classes', () => { assert.equal(demandClass({temp:30,rain:true}),0); assert.equal(demandClass({temp:17.9,rain:false}),0); assert.equal(demandClass({temp:18,rain:false}),1);
  assert.equal(demandClass({temp:26,rain:false}),1); assert.equal(demandClass({temp:26.1,rain:false}),2); assert.equal(demandClass({temp:32.1,rain:false}),3); });
test('été équilibré', () => { for(let s=1;s<=30;s++){ const w=generateSummer(s); assert.equal(isBalanced(w), true);
  const good=w.flatMap(d=>d.slots).filter(x=>demandClass(x)>=2).length; assert.ok(good>=10 && good<=18); } });
test('bulletin juste environ 9 fois sur 10', () => { let ok=0,n=0; for(let s=1;s<=20;s++) generateSummer(s).forEach(d=>{ n++; if(JSON.stringify(d.bulletin)===JSON.stringify(truthOf(d))) ok++; }); assert.ok(ok/n>0.82 && ok/n<0.97); });
test('jamais « beau »', () => S.forEach(d=>bulletinText(d.bulletin).forEach(l=>assert.ok(!/beau/i.test(l)))));
test('bulletinText : 4 lignes', () => {
  assert.deepEqual(bulletinText({pression:'hausse',vent:1,nuages:'cumulus',mer:'calme'}),
    ['PRESSION : EN HAUSSE','VENT : FORCE 1','NUAGES : PETITS NUAGES RONDS (CUMULUS)','MER : CALME']);
});
