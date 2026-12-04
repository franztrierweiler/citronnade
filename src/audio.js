// Bruitages de synthèse (Web Audio) : jingle du matin, vagues et mouettes en fond, caisse à chaque vente.
// Le contexte audio naît au premier toucher (règle des navigateurs) ; sans Web Audio, tout est muet.
/** Limiteur : ok(now) vrai au plus une fois par gapMs (horloge réelle en ms) ; le premier appel passe. */
export function gapLimiter(gapMs) {
  let last = -Infinity;
  return (now) => { if (now - last < gapMs) return false; last = now; return true; };
}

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
    const go = () => { if (ambOn) startAmbience(); for (const n of Object.keys(wantLoop)) syncLoop(n); };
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

  // souffle de bruit filtré : bande (passe-bande ou autre), enveloppe courte
  function puff(t0, dur, ftype, freq, vol, f1) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = ftype; f.frequency.setValueAtTime(freq, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }
  const playable = () => ready() && !muted;

  // presse-agrume : écrasement grave, jus qui gicle (0,45 s)
  function press() {
    if (!playable()) return;
    const t = ctx.currentTime + 0.01;
    tone(260, t, 0.3, 'sine', 0.14, 120);
    puff(t + 0.05, 0.4, 'bandpass', 1200, 0.07, 500);
  }

  // terminal de paiement : deux bips aigus brefs (0,3 s)
  function tpe() {
    if (!playable()) return;
    const t = ctx.currentTime + 0.01;
    tone(2400, t, 0.1, 'square', 0.035);
    tone(2400, t + 0.15, 0.14, 'square', 0.035);
  }

  // bip de recul du camion : une note brève, aiguë et assez discrète (0,25 s)
  function reverse() {
    if (!playable()) return;
    tone(1050, ctx.currentTime + 0.01, 0.22, 'square', 0.025);
  }

  // klaxon « pouet-pouet » du triporteur (0,5 s)
  function horn() {
    if (!playable()) return;
    const t = ctx.currentTime + 0.01;
    [[440, 0, 0.16], [440, 0.24, 0.24]].forEach(([f, at, dur]) => {
      tone(f, t + at, dur, 'sawtooth', 0.05);
      tone(f * 1.25, t + at, dur, 'square', 0.025);
    });
  }

  // cartes battues : quatre frottements secs (0,45 s)
  function cards() {
    if (!playable()) return;
    const t = ctx.currentTime + 0.01;
    for (let i = 0; i < 4; i++) puff(t + i * 0.1, 0.07, 'bandpass', 2600 + i * 300, 0.1);
  }

  // craie sur l'ardoise : grattement qui monte et descend (0,4 s)
  function chalk() {
    if (!playable()) return;
    const t = ctx.currentTime + 0.01;
    puff(t, 0.18, 'bandpass', 3500, 0.07, 4800);
    puff(t + 0.2, 0.18, 'bandpass', 4800, 0.06, 3200);
  }

  // petits applaudissements : une dizaine de claquements étalés sur 0,8 s
  function cheer() {
    if (!playable()) return;
    const t = ctx.currentTime + 0.01;
    for (let i = 0; i < 10; i++) {
      puff(t + i * 0.07 + Math.random() * 0.05, 0.05, 'bandpass', 1400 + Math.random() * 1200, 0.05);
    }
  }

  // motos (n° 268) : grondement de plusieurs moteurs qui pétaradent, monte puis s'éloigne (2,6 s)
  function motos() {
    if (!playable()) return;
    const t = ctx.currentTime + 0.01, dur = 2.6;
    const lp = ctx.createBiquadFilter(), gain = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(380, t); lp.frequency.linearRampToValueAtTime(760, t + dur * 0.45); lp.frequency.linearRampToValueAtTime(300, t + dur);
    gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.09, t + 0.8); gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(gain).connect(master);
    for (let i = 0; i < 4; i++) {
      const o = ctx.createOscillator(), am = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(), f = 46 + i * 9;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.4, t + dur * 0.5); o.frequency.linearRampToValueAtTime(f * 1.1, t + dur);
      am.gain.value = 0.5; lfo.frequency.value = 11 + i * 2.3; depth.gain.value = 0.35; // pétarade
      lfo.connect(depth).connect(am.gain);
      o.connect(am).connect(lp);
      o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    }
  }

  // boucles (pluie, drone) : démarrent seulement si le son est actif, repartent à la remise du son
  const wantLoop = { rain: false, drone: false }, loops = {};
  const DRONE_FADE = 0.5; // secondes d'apparition et de disparition du drone
  const makeLoop = {
    rain() { // bruit large, doux
      const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), gain = ctx.createGain();
      src.buffer = noise; src.loop = true;
      hp.type = 'highpass'; hp.frequency.value = 900;
      lp.type = 'lowpass'; lp.frequency.value = 7000;
      gain.gain.value = 0.05;
      src.connect(hp).connect(lp).connect(gain).connect(master);
      src.start();
      return { gain, stops: [src] };
    },
    drone() { // bourdonnement doux et lointain : bruit passe-bande vers 180 à 300 Hz, un peu de souffle, modulation lente
      const t = ctx.currentTime;
      const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), hum = ctx.createGain();
      const air = ctx.createBiquadFilter(), airGain = ctx.createGain(), gain = ctx.createGain();
      const lfo = ctx.createOscillator(), sweep = ctx.createGain(), swell = ctx.createGain();
      src.buffer = noise; src.loop = true;
      bp.type = 'bandpass'; bp.frequency.value = 240; bp.Q.value = 1.6;
      hum.gain.value = 0.12;
      air.type = 'bandpass'; air.frequency.value = 900; air.Q.value = 0.7;
      airGain.gain.value = 0.02;
      lfo.frequency.value = 0.35; // le drone tourne : la hauteur et le volume ondulent lentement
      sweep.gain.value = 50; swell.gain.value = 0.03;
      lfo.connect(sweep).connect(bp.frequency);
      lfo.connect(swell).connect(hum.gain);
      src.connect(bp).connect(hum).connect(gain);
      src.connect(air).connect(airGain).connect(gain);
      gain.connect(master);
      gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + DRONE_FADE); // apparition en fondu
      src.start(); lfo.start();
      return { gain, stops: [src, lfo], fade: DRONE_FADE };
    },
  };
  function syncLoop(name) {
    const run = wantLoop[name] && playable();
    if (run && !loops[name]) loops[name] = makeLoop[name]();
    else if (!run && loops[name]) {
      const { gain, stops, fade } = loops[name];
      loops[name] = null;
      const t = ctx.currentTime;
      if (fade) { // disparition en fondu linéaire
        gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + fade);
        stops.forEach((n) => n.stop(t + fade + 0.05));
      } else {
        gain.gain.setTargetAtTime(0, t, 0.08);
        stops.forEach((n) => n.stop(t + 0.5));
      }
    }
  }
  function loop(name, on) {
    wantLoop[name] = !!on;
    if (ctx) syncLoop(name);
  }

  return {
    unlock,
    jingle,
    till,
    beep,
    press, tpe, horn, cards, chalk, cheer, motos, reverse,
    /** Bruitage d'un module du registre (sounds) : fn({ctx, out, noise, tone}), seulement si le son est actif. */
    custom(fn) { if (typeof fn === 'function' && playable()) fn({ ctx, out: master, noise, tone }); },
    rain(on) { loop('rain', on); },
    drone(on) { loop('drone', on); },
    ambience(on) { ambOn = !!on; if (ambOn) startAmbience(); else stopAmbience(); },
    setMuted(m) {
      muted = !!m;
      if (master) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.05);
      if (ctx) for (const n of Object.keys(wantLoop)) syncLoop(n);
    },
    get muted() { return muted; },
  };
}
