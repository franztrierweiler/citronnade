// Drone de livraison (CDC § 14 ; catalogue n° 98, 136, 191 à 194 et « Drone de livraison — séquence détaillée ») :
// base sur la table ; chaque vente du drone (chronologie, who 'drone') devient une livraison en 8 étapes :
// commande (téléphone qui vibre, épingle sur la plage), préparation, décollage, vol, approche, livraison, retour, gags
// (goéland qui suit, enfant qui court dessous, pose de travers). Au sol par vent fort ou sans paiement par téléphone (voyant rouge),
// batterie vide après 10 livraisons sans batterie d'appoint. Module du registre (registry.js) ; générateur propre (ctx.rng).
import { readTime } from '../lecture.js';
import { registerAnimations } from './registry.js';
import { droneFlights, droneGrounded, droneLimit, PHASES } from '../sim/drone.js';

export const DELIVERY_N = 98;
export const BASE = [-0.35, 0.95, 3.55];   // dessus de la base, au bout de la table côté file
const PHONE = [-1.65, 0.9, 3.3];            // téléphone de Camille posé sur la table
const BEACH_Y = -2.5, WALL_Z = 10.4;
const PERSON_H = 1.76;
const STRING = 0.9; // fil du verre à la livraison : verre à hauteur de main
const ARRIVAL_N = 273; // arrivée de Camille (skate.js, pas importé : import circulaire par scene.js)
// repères de la livraison (minutes autour de la vente b) : tirés de PHASES (src/sim/drone.js)
const P = PHASES;
export const REL = (() => {
  const order = -(P.order + P.prep), prep = -P.prep, takeoff = 0, fly = P.takeoff, approach = fly + P.fly, deliver = approach + P.approach;
  const back = deliver + P.deliver, land = back + P.back - 1.5, end = back + P.back;
  return {order, prep, takeoff, fly, approach, deliver, take:deliver + 0.7, back, land, end};
})();

export const DRONE_TX = {
  order:'Une commande sur la plage !',
  wind:'Trop de vent : le drone reste au sol !',
  fete:'Pas de drone : le ciel est aux avions !',
  phone:'Sans paiement par téléphone, il reste là.',
  battery:'Batterie vide : fini pour aujourd’hui !',
  watch:['Oh ! Regardez, le drone part !', 'Il livre sur la plage ? Trop fort !'],
  thanks:['Merci le drone ! Coucou !', 'Coucou ! Merci Camille !', 'Trop fort, ce drone !', 'Pile sur ma serviette !'],
  kid:'Un drone ! Un drone !',
};
export const droneTexts = () => [DRONE_TX.order, DRONE_TX.wind, DRONE_TX.phone, DRONE_TX.battery, ...DRONE_TX.watch, ...DRONE_TX.thanks, DRONE_TX.kid];

const smooth = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const bez = (a, c, b, u) => a.map((v, i) => (1 - u) * (1 - u) * v + 2 * (1 - u) * u * c[i] + u * u * b[i]);

/** Items du jour : base (toute la journée), livraisons (n° 98), refus de décoller (n° 193), batterie vide (n° 194), file qui regarde (n° 136). */
export function planDelivery(day, state, ctx) {
  if (!state.equipment?.drone) return [];
  const r = ctx.rng, w = state.weather[day - 1], wind = w?.bulletin?.wind ?? 2;
  const CLOSE = ctx.CLOSE ?? 720, from = Math.ceil((ctx.items ?? []).find((it) => it.n === ARRIVAL_N)?.dur ?? 30), until = CLOSE + (ctx.BUB ?? 4) + (ctx.FOLD ?? 6) / 2;
  const why = droneGrounded({...state, day});
  const flights = droneFlights(ctx.timeline ?? [], until), limit = droneLimit(state.equipment);
  const items = [{n:'droneBase', kind:'base', t:from, dur:1, from, until, why, wind, empty:null}];
  if (why) { items.push({n:193, kind:'grounded', t:Math.max(from + 20, 75 + Math.floor(r() * 60)), dur:8, why}); return items; }
  const queueAt = (t) => (ctx.clients ?? []).filter((c) => c.arrive <= t && c.end > t).length;
  let watched = false;
  for (const f of flights) {
    const spot = [4 + r() * 16, 27 + r() * 8];
    const it = {n:DELIVERY_N, kind:'delivery', t:f.start, dur:f.end - f.start, b:f.b, qty:f.qty, i:f.i, spot, wind,
      gull:r() < 0.25, kid:r() < 0.2, crooked:r() < 0.15, thanks:DRONE_TX.thanks[Math.floor(r() * DRONE_TX.thanks.length)],
      first:f.i === 0, battery:limit !== null && f.i === limit - 1};
    items.push(it);
    if (!watched && queueAt(f.b) >= 2 && r() < 0.6) { watched = true; items.push({n:136, kind:'watch', t:f.b, dur:readTime(5), text:DRONE_TX.watch[Math.floor(r() * 2)]}); }
  }
  if (limit !== null && flights.length >= limit) {
    const last = flights[limit - 1];
    items[0].empty = last.end;
    items.push({n:194, kind:'battery', t:last.end, dur:readTime(6)});
  }
  return items;
}

/** Pose du drone à rel minutes de la vente : {pos, spin, string (m), glass, onBase, tilt}. */
export function dronePose(it, rel) {
  const [sx, sz] = it.spot, lift = [BASE[0], BASE[1] + 1.2, BASE[2]], high = [sx, 2.2, sz], low = [sx, 0, sz];
  const ctrl = [(BASE[0] + sx) / 2, 4.5, WALL_Z]; // au-dessus du muret et des cabines
  const wob = (k) => [0.04 * Math.sin(rel * 13), 0.03 * Math.sin(rel * 9.1) * k, 0.04 * Math.cos(rel * 11)];
  let pos = BASE, spin = false, string = 0.12, glass = rel >= REL.prep && rel < REL.take, tilt = 0;
  if (rel < REL.takeoff) pos = BASE;
  else if (rel < REL.fly) { spin = true; const k = smooth((rel - REL.takeoff) / (REL.fly - REL.takeoff)); pos = lerp3(BASE, lift, k).map((v, i) => v + wob(1)[i] * k); }
  else if (rel < REL.approach) { spin = true; pos = bez(lift, ctrl, high, smooth((rel - REL.fly) / (REL.approach - REL.fly))); }
  else if (rel < REL.deliver) { spin = true; const k = smooth((rel - REL.approach) / (REL.deliver - REL.approach)); pos = lerp3(high, low, k).map((v, i) => v + wob(0.5)[i]); string = lerp(0.12, STRING, k); }
  else if (rel < REL.back) { spin = true; pos = low.map((v, i) => v + wob(0.5)[i]); string = rel < REL.take ? STRING : lerp(STRING, 0.12, smooth((rel - REL.take) / (REL.back - REL.take))); }
  else if (rel < REL.land) { spin = true; pos = bez(low, ctrl, lift, smooth((rel - REL.back) / (REL.land - REL.back))); }
  else if (rel < REL.end) {
    spin = rel < REL.end - 0.3; pos = lerp3(lift, BASE, smooth((rel - REL.land) / (REL.end - 0.3 - REL.land)));
    if (it.crooked) tilt = rel < REL.end - 0.6 ? 0.4 * smooth((rel - REL.land) / 0.6) : 0.4 * (1 - smooth((rel - REL.end + 0.6) / 0.6)); // n° 191
  }
  return {pos, spin, string, glass, onBase:rel < REL.takeoff || rel >= REL.end - 0.3, tilt};
}

// ---------- dessins (sprites 2D, pieds en pos ; unité : pixel du sprite) ----------
const DPX = 20, DH = 1.0, MPX = DPX / DH; // pixels par mètre du drone
function droneSprite(pos, o) {
  return {pos, px:DPX, h:DH, bias:0.05, draw:(g) => {
    g.save();
    g.translate(0, -6); g.rotate(o.lean || 0); g.translate(0, 6);
    // fil et verre à couvercle (pince sous le drone)
    if (o.glass || o.string > 0.2) {
      const L = Math.max(1.2, o.string * MPX);
      g.strokeStyle = '#555'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(0, -1); g.lineTo(0, L); g.stroke();
      if (o.glass) {
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-2.4, L); g.lineTo(2.4, L); g.lineTo(1.9, L + 5.5); g.lineTo(-1.9, L + 5.5); g.closePath(); g.fill();
        g.fillStyle = '#f7e36a'; g.fillRect(-2.2, L + 1.6, 4.4, 3.6);
        g.fillStyle = '#e8e8e8'; g.fillRect(-2.6, L - 0.6, 5.2, 1); g.fillStyle = '#e23b2e'; g.fillRect(0.8, L - 2.4, 0.5, 2);
      }
    }
    // bras et hélices
    g.strokeStyle = '#4a5058'; g.lineWidth = 1.3;
    const arms = [[-10, -7], [10, -7], [-7, -4.5], [7, -4.5]];
    for (const [x, y] of arms) { g.beginPath(); g.moveTo(0, -4); g.lineTo(x, y); g.stroke(); }
    for (const [x, y] of arms) {
      g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(x, y, 0.9, 0, 7); g.fill();
      if (o.spin) { // flou de rotation
        g.fillStyle = 'rgba(200,210,220,0.5)'; g.beginPath(); g.ellipse(x, y - 0.8, 5.2, 1.1, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(90,95,100,0.55)'; g.lineWidth = 0.5; const a = o.t * 40 + x; g.beginPath(); g.moveTo(x - 4.6 * Math.cos(a), y - 0.8); g.lineTo(x + 4.6 * Math.cos(a), y - 0.8); g.stroke();
      } else { g.strokeStyle = '#333'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x - 4, y - 0.9); g.lineTo(x + 4, y - 0.7); g.stroke(); }
    }
    // corps, caméra, voyants
    g.fillStyle = '#f4f4f4'; g.beginPath(); g.ellipse(0, -4.4, 4.4, 2.4, 0, 0, 7); g.fill();
    g.fillStyle = '#bfc4c8'; g.fillRect(-4, -3.6, 8, 1.4);
    g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(0, -1.6, 1.3, 0, 7); g.fill(); g.fillStyle = '#5aa8e8'; g.beginPath(); g.arc(0, -1.6, 0.6, 0, 7); g.fill();
    const blink = Math.floor(o.t * 3) % 2 === 0;
    g.fillStyle = o.led === 'red' ? (blink ? '#ff2a1a' : '#5a1a14') : '#40ff60'; g.beginPath(); g.arc(-2.2, -4.8, 0.55, 0, 7); g.fill();
    g.fillStyle = '#e23b2e'; g.beginPath(); g.arc(2.2, -4.8, 0.45, 0, 7); g.fill();
    // patins
    g.strokeStyle = '#4a5058'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-3, -2.4); g.lineTo(-3.6, 0); g.moveTo(3, -2.4); g.lineTo(3.6, 0); g.moveTo(-4.6, 0); g.lineTo(-2.4, 0); g.moveTo(2.4, 0); g.lineTo(4.6, 0); g.stroke();
    g.restore();
  }};
}
// base : socle sombre, « H » jaune, jauge de batterie (vert, jaune en charge, rouge qui clignote)
function baseSprite(pos, led, t) {
  return {pos, px:14, h:0.32, bias:0.02, draw:(g) => {
    g.fillStyle = '#2b2f33'; g.fillRect(-7, -1.6, 14, 1.6);
    g.fillStyle = '#3a3f45'; g.beginPath(); g.ellipse(0, -1.6, 6.2, 1, 0, 0, 7); g.fill();
    g.fillStyle = '#f5d614'; g.font = 'bold 2px sans-serif'; g.textAlign = 'center'; g.fillText('H', 0, -1.1);
    const on = led !== 'red' || Math.floor(t * 3) % 2 === 0;
    g.fillStyle = !on ? '#4a1a14' : led === 'red' ? '#ff2a1a' : led === 'charge' ? '#f2c230' : '#40ff60';
    g.fillRect(4, -1.2, 2.2, 0.8);
  }};
}
function shadowSprite(pos, k) {
  return {pos, px:10, h:0.6, bias:-0.4, draw:(g) => { g.fillStyle = `rgba(0,0,0,${0.22 * k})`; g.beginPath(); g.ellipse(0, -0.3, 5, 1.6, 0, 0, 7); g.fill(); }};
}
function phoneSprite(pos, m) {
  return {pos, px:6, h:0.16, bias:0.04, draw:(g) => {
    const j = Math.sin(m * 90) * 0.35;
    g.fillStyle = '#15161c'; g.fillRect(-1.6 + j, -1, 3.2, 1);
    g.fillStyle = '#9fd0ff'; g.fillRect(-1.3 + j, -0.9, 2.6, 0.7);
    g.strokeStyle = '#fff'; g.lineWidth = 0.25; g.beginPath(); g.moveTo(-2.4, -1.6); g.lineTo(-2.8, -2.4); g.moveTo(2.4, -1.6); g.lineTo(2.8, -2.4); g.stroke();
  }};
}
function towelSprite(pos, col) {
  return {pos, px:12, h:0.3, bias:-0.3, draw:(g) => { g.fillStyle = col; g.fillRect(-6, -1.2, 12, 1.2); g.fillStyle = '#ffffff'; g.fillRect(-6, -0.8, 12, 0.3); }};
}
function puffSprite(pos, k) {
  return {pos, px:12, h:0.5, bias:0.06, draw:(g) => {
    g.fillStyle = `rgba(220,205,170,${0.5 * (1 - k)})`;
    for (let i = 0; i < 5; i++) { const a = i * 1.26, r = 2 + 6 * k; g.beginPath(); g.arc(Math.cos(a) * r, -0.6 - Math.abs(Math.sin(a)) * r * 0.25, 1.2 + k, 0, 7); g.fill(); }
  }};
}
// épingle de géolocalisation au-dessus du client (calque, taille fixe à l'écran)
function pinOverlay(at, blink) {
  return (g, project) => {
    const q = project(at);
    if (!q || (blink && Math.floor(performance.now() / 300) % 2)) return;
    g.save(); g.translate(q[0], q[1]);
    g.fillStyle = '#e23b2e'; g.beginPath(); g.arc(0, -14, 6, Math.PI, 0); g.lineTo(0, 0); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -14, 2.4, 0, 7); g.fill();
    g.restore();
  };
}

const TOWELS = ['#3a7bd5', '#e23b2e', '#2e9d5a', '#f2b21a', '#e87ab0'];
const groundY = (z) => (z > WALL_Z ? BEACH_Y : 0);

/** Une image d'une livraison (n° 98) et de ses gags (n° 191, 192, enfant). */
export function drawDelivery(it, m, api) {
  const rel = it.t + m - it.b, A = api.art, t = it.t + m;
  const [sx, sz] = it.spot, key = `${api.day()}-${it.i}`;
  // client sur sa serviette
  const cl = api.actor(`dcl${key}`, () => A.personSprite({h:44}, `dcl${key}`));
  cl.pos = [sx + 0.55, BEACH_Y, sz]; cl.o.walk = false; cl.o.cup = rel >= REL.take; api.sprite(cl, true);
  api.sprite(towelSprite([sx, BEACH_Y, sz + 0.1], TOWELS[it.i % TOWELS.length]), true);
  if (rel < REL.deliver) api.overlay(pinOverlay([sx + 0.55, BEACH_Y + PERSON_H + 0.5, sz], rel < REL.prep));
  // commande : le téléphone vibre sur la table
  if (rel < REL.prep) { api.sprite(phoneSprite(PHONE, m), true); if (api.once(it, 'buzz')) api.sound('deliveryBuzz'); }
  if (it.first && rel >= REL.order + 0.5 && rel < REL.order + 0.5 + readTime(2.5)) api.bubble(api.camHead(), DRONE_TX.order, 'camille');
  // drone
  const p = dronePose(it, rel), wind = it.wind || 0;
  let lean = 0;
  if (p.spin) {
    const q = dronePose(it, rel + 0.15).pos, a = api.project(p.pos), b = api.project(q);
    if (a && b) lean = Math.max(-0.35, Math.min(0.35, (b[0] - a[0]) * 0.01));
    lean += 0.03 * wind; // il penche dans le sens du vent, plus fort quand le vent forcit
  }
  const led = it.battery && rel >= REL.back ? 'red' : 'green'; // n° 194 : la batterie clignote pendant le dernier retour
  api.sprite(droneSprite(p.pos, {spin:p.spin, string:p.string, glass:p.glass, lean:lean + p.tilt, t, led}), true);
  if (!p.onBase) {
    const gy = groundY(p.pos[2]), k = Math.max(0.2, 1 - (p.pos[1] - gy) / 9);
    api.sprite(shadowSprite([p.pos[0], gy + 0.01, p.pos[2]], k), true); // ombre qui glisse sur le sable
  }
  if (rel >= REL.takeoff && rel < REL.fly + 0.5) api.sprite(puffSprite([BASE[0], BASE[1], BASE[2] + 0.05], (rel - REL.takeoff) / (REL.fly + 0.5 - REL.takeoff)), true);
  // gags : goéland qui suit le drone (n° 192), enfant qui court dessous en criant
  if (it.gull && rel >= REL.fly && rel < REL.deliver + 1) {
    const g = dronePose(it, rel - 0.5).pos;
    api.sprite(A.gull([g[0] - 0.9, g[1] + 0.4 + 0.15 * Math.sin(rel * 5), g[2] - 0.3], Math.floor(t * 6) % 2), true);
  }
  if (it.kid && rel >= REL.approach - 1.5 && rel < REL.back) {
    const k = (rel - REL.approach + 1.5) / (REL.back - REL.approach + 1.5);
    const kid = api.actor(`dkid${key}`, () => A.personSprite({...A.KID}, `dkid${key}`));
    kid.pos = [sx - 7 + 12 * k, BEACH_Y, sz + 1.8]; kid.o.walk = Math.floor(t * 8) % 2 === 0; api.sprite(kid, true);
    if (rel < REL.deliver) api.bubble([kid.pos[0], BEACH_Y + kid.h + 0.35, kid.pos[2]], DRONE_TX.kid, `dkid${it.i}`);
  }
  // livraison : le client prend le verre, fait coucou quand le drone remonte (bulle sans le cacher) ; bip du paiement par téléphone
  if (rel >= REL.back - 0.5 && rel < REL.back - 0.5 + readTime(3)) api.bubble([cl.pos[0], BEACH_Y + PERSON_H + 0.35, cl.pos[2]], it.thanks, `dcl${it.i}`);
  if (rel >= REL.take && api.once(it, 'beep')) api.sound('deliveryBeep');
  if (rel >= REL.takeoff && api.once(it, 'up')) api.sound('deliveryUp');
  if (rel >= REL.land && api.once(it, 'down')) api.sound('deliveryDown');
}

function drawItem(it, m, api) {
  if (it.kind === 'delivery') return drawDelivery(it, m, api);
  if (it.kind === 'grounded') { // n° 193 : il essaie, voyant rouge, il refuse de décoller
    if (m < readTime(4)) api.bubble(api.camHead(), DRONE_TX[it.why], 'camille');
    return;
  }
  if (it.kind === 'battery') { if (m < readTime(5)) api.bubble(api.camHead(), DRONE_TX.battery, 'camille'); return; }
  if (it.kind === 'watch') { const Q = api.pos.QUEUE; api.bubble([Q.x, PERSON_H + 0.35, Q.z], it.text, 'dwatch'); }
}

/** Dessin permanent : la base sur la table, le drone posé quand il ne vole pas ; voyant rouge s'il reste au sol. */
export function idleDelivery(items, minute, api) {
  const base = items.find((it) => it.kind === 'base');
  if (!base || minute < base.from || minute >= base.until) return;
  const now = performance.now() / 1000;
  const flying = items.some((it) => it.kind === 'delivery' && minute >= it.t && minute < it.t + it.dur);
  const red = !!base.why || (base.empty !== null && minute >= base.empty);
  const g = items.find((it) => it.kind === 'grounded' && minute >= it.t && minute < it.t + it.dur);
  const trying = g && minute - g.t < 1.2; // il essaie de décoller, puis s'arrête
  const charge = items.some((it) => it.kind === 'delivery' && minute >= it.t + it.dur && minute < it.t + it.dur + 1.5);
  api.sprite(baseSprite([BASE[0], BASE[1] - 0.05, BASE[2]], red ? 'red' : flying || charge ? 'charge' : 'green', now), true);
  if (!flying) {
    const pos = trying ? [BASE[0], BASE[1] + 0.03 * Math.abs(Math.sin(now * 20)), BASE[2]] : BASE;
    api.sprite(droneSprite(pos, {spin:!!trying, string:0, glass:false, lean:trying ? 0.05 * Math.sin(now * 25) : 0, t:now, led:red ? 'red' : 'green'}), true);
  }
}

// ---------- bruitages (ponctuels, audio.custom) ----------
function whirr({ctx, out, noise}, up) {
  const t = ctx.currentTime, dur = 1.8;
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise; bp.type = 'bandpass'; bp.Q.value = 3;
  bp.frequency.setValueAtTime(up ? 250 : 900, t); bp.frequency.exponentialRampToValueAtTime(up ? 900 : 220, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + (up ? 0.6 : 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp).connect(g).connect(out); src.start(t); src.stop(t + dur + 0.05);
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(up ? 90 : 210, t); o.frequency.exponentialRampToValueAtTime(up ? 210 : 80, t + dur);
  og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.025, t + 0.3); og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(og).connect(out); o.start(t); o.stop(t + dur + 0.05);
}
export const DELIVERY_SOUNDS = {
  deliveryUp:(a) => whirr(a, true),     // hélices qui démarrent
  deliveryDown:(a) => whirr(a, false),  // hélices qui ralentissent à la pose
  deliveryBeep:({ctx, tone}) => { const t = ctx.currentTime; tone(1320, t, 0.09, 'sine', 0.12); tone(1760, t + 0.11, 0.14, 'sine', 0.12); }, // paiement validé
  deliveryBuzz:({ctx, tone}) => { const t = ctx.currentTime; for (let i = 0; i < 3; i++) tone(150, t + i * 0.16, 0.11, 'square', 0.05); }, // téléphone qui vibre
};

registerAnimations({id:'delivery-drone', plan:planDelivery, draw:drawItem, idle:idleDelivery, sounds:DELIVERY_SOUNDS});
