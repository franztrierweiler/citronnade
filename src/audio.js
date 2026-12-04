// Bruitages de synthèse (Web Audio) : jingle du matin, vagues et mouettes en fond, caisse à chaque vente.
// Le contexte audio naît au premier toucher (règle des navigateurs) ; sans Web Audio, tout est muet.
export function createAudio() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  let ctx = null, master = null, noise = null, waves = null, gullTimer = 0, ambOn = false, muted = false, lastTill = 0;
  const VOLUME = 0.8;
  const ready = () => !!ctx && ctx.state === 'running';

  function unlock() {
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : VOLUME;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); // bruit blanc de 2 s, en boucle
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const go = () => { if (ambOn) startAmbience(); };
    if (ctx.state === 'suspended') ctx.resume().then(go, () => {}); else go();
  }

  // note brève : attaque rapide, extinction exponentielle ; glissando si f1
  function tone(f0, t0, dur, type, vol, f1) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  // jingle de début de journée, 2 s : arpège montant puis rappel
  function jingle() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.05;
    [[523, 0, 0.3], [659, 0.22, 0.3], [784, 0.44, 0.3], [1047, 0.66, 0.45], [880, 1.05, 0.3], [1047, 1.3, 0.7]]
      .forEach(([f, at, dur]) => { tone(f, t + at, dur, 'triangle', 0.18); tone(f / 2, t + at, dur, 'sine', 0.08); });
  }

  // caisse : « ding » métallique et cliquetis ; une fois toutes les 150 ms au plus
  function till() {
    if (!ready()) return;
    const t = ctx.currentTime;
    if (t - lastTill < 0.15) return;
    lastTill = t;
    tone(2093, t, 0.08, 'square', 0.04);
    tone(2637, t + 0.06, 0.4, 'triangle', 0.12);
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = 3000;
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.08);
  }

  // vagues : bruit filtré dont le volume ondule ; mouettes : cris glissés de temps en temps
  function startAmbience() {
    if (!ready() || waves) return;
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    src.buffer = noise; src.loop = true;
    filter.type = 'lowpass'; filter.frequency.value = 520;
    gain.gain.value = 0.07;
    lfo.frequency.value = 0.11; depth.gain.value = 0.05;
    lfo.connect(depth).connect(gain.gain);
    src.connect(filter).connect(gain).connect(master);
    src.start(); lfo.start();
    waves = { src, lfo };
    const gull = () => {
      if (ready()) {
        const t = ctx.currentTime, n = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) tone(1700 + Math.random() * 300, t + i * 0.28, 0.24, 'triangle', 0.035, 1050);
      }
      gullTimer = setTimeout(gull, 5000 + Math.random() * 9000);
    };
    gullTimer = setTimeout(gull, 2500);
  }
  function stopAmbience() {
    clearTimeout(gullTimer);
    if (waves) { waves.src.stop(); waves.lfo.stop(); waves = null; }
  }

  // bip de notification d'un message : deux notes brèves (muet si le son est coupé : volume général à 0)
  function beep() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.02;
    tone(1320, t, 0.12, 'sine', 0.14); tone(1760, t + 0.13, 0.18, 'sine', 0.12);
  }

  return {
    unlock,
    jingle,
    till,
    beep,
    ambience(on) { ambOn = !!on; if (ambOn) startAmbience(); else stopAmbience(); },
    setMuted(m) {
      muted = !!m;
      if (master) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.05);
    },
    get muted() { return muted; },
  };
}
