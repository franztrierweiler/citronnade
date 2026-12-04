import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../src/audio.js';

const NEW_SOUNDS = ['press', 'tpe', 'horn', 'cards', 'chalk', 'cheer', 'motos'];
const LOOPS = ['rain', 'drone'];

function fakeContext(counter) {
  const param = () => ({
    value: 0,
    setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    setTargetAtTime() {}, cancelScheduledValues() {},
  });
  const node = (extra = {}) => {
    counter.n++;
    return { connect(x) { return x; }, disconnect() {}, start() {}, stop() {}, ...extra };
  };
  return class FakeAudioContext {
    constructor() {
      this.state = 'running'; this.currentTime = 1; this.sampleRate = 8000;
      this.destination = {};
    }
    resume() { return Promise.resolve(); }
    createBuffer(c, len) { const d = new Float32Array(len); return { getChannelData: () => d }; }
    createGain() { return node({ gain: param() }); }
    createOscillator() { return node({ frequency: param(), type: '' }); }
    createBiquadFilter() { return node({ frequency: param(), Q: param(), type: '' }); }
    createBufferSource() { return node({ buffer: null, loop: false }); }
  };
}

test('sons muets : aucun nœud créé quand le son est coupé', () => {
  const counter = { n: 0 };
  globalThis.AudioContext = fakeContext(counter);
  try {
    const a = createAudio();
    a.setMuted(true);
    a.unlock();
    const base = counter.n;
    for (const s of NEW_SOUNDS) a[s]();
    for (const s of LOOPS) { a[s](true); a[s](false); }
    assert.equal(counter.n, base);
  } finally { delete globalThis.AudioContext; }
});

test('sons audibles : chaque son crée des nœuds quand le son est actif', () => {
  const counter = { n: 0 };
  globalThis.AudioContext = fakeContext(counter);
  try {
    const a = createAudio();
    a.unlock();
    for (const s of NEW_SOUNDS) {
      const before = counter.n;
      a[s]();
      assert.ok(counter.n > before, s);
    }
    for (const s of LOOPS) {
      const before = counter.n;
      a[s](true);
      assert.ok(counter.n > before, s);
      a[s](false);
    }
  } finally { delete globalThis.AudioContext; }
});

test('boucles : pas de doublon, redémarrage après la remise du son', () => {
  const counter = { n: 0 };
  globalThis.AudioContext = fakeContext(counter);
  try {
    const a = createAudio();
    a.unlock();
    a.rain(true);
    const n1 = counter.n;
    a.rain(true);
    assert.equal(counter.n, n1);
    a.setMuted(true);
    a.setMuted(false);
    assert.ok(counter.n > n1); // la boucle voulue repart
    a.rain(false);
  } finally { delete globalThis.AudioContext; }
});

test('sans AudioContext : aucune exception', () => {
  delete globalThis.AudioContext; delete globalThis.webkitAudioContext;
  const a = createAudio();
  a.unlock();
  for (const s of NEW_SOUNDS) a[s]();
  for (const s of LOOPS) { a[s](true); a[s](false); }
  a.setMuted(true);
});

test('limiteur : au plus un son toutes les 3 s', async () => {
  const { gapLimiter } = await import('../src/audio.js');
  const ok = gapLimiter(3000);
  assert.equal(ok(0), true);
  assert.equal(ok(1000), false);
  assert.equal(ok(2999), false);
  assert.equal(ok(3000), true);
  assert.equal(ok(4000), false);
  assert.equal(ok(6500), true);
});

test('drone : bruit filtré doux, fondu de 0,5 s à l\'apparition et à la disparition, muet quand le son est coupé', () => {
  const counter = { n: 0 }, ramps = [], filters = [];
  const Base = fakeContext(counter);
  globalThis.AudioContext = class extends Base {
    createGain() { const g = super.createGain(); g.gain.linearRampToValueAtTime = (v, at) => ramps.push([v, at - this.currentTime]); return g; }
    createBiquadFilter() { const f = super.createBiquadFilter(); filters.push(f); return f; }
  };
  try {
    const a = createAudio();
    a.setMuted(true);
    a.unlock();
    const base = counter.n;
    a.drone(true);
    assert.equal(counter.n, base, 'son coupé : rien');
    a.drone(false);
    a.setMuted(false);
    a.drone(true);
    assert.ok(counter.n > base);
    const band = filters.find((f) => f.type === 'bandpass');
    assert.ok(band && band.frequency.value >= 180 && band.frequency.value <= 300, 'passe-bande vers 180 à 300 Hz');
    assert.deepEqual(ramps.at(-1), [1, 0.5], 'apparition en fondu');
    a.drone(false);
    assert.deepEqual(ramps.at(-1), [0, 0.5], 'disparition en fondu');
    a.setMuted(true);
    const n = counter.n;
    a.drone(true);
    assert.equal(counter.n, n, 'son recoupé : rien');
  } finally { delete globalThis.AudioContext; }
});
