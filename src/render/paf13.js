// Répétition de la Patrouille de France (n° 281), le 13 juillet (jour 13), veille du 14 juillet au programme (bastille.js) :
// vers midi, les 8 Alpha Jet passent bas, de gauche à droite, au-dessus de la plage devant le stand, sans fumées (réservées au 14 juillet)
// (modèles et fumées de bastille.js). Quand le leader passe devant le stand, séquence « cockpit » en 2D plein cadre
// (paf13-art.js), horloge du jeu arrêtée (hooks.hold) : le leader « On voit Camille, le vendeur de citronnade. », puis un
// équipier qui fait le salut militaire « Respect à ce petit. » et « C’est un exemple pour tous. » ; un toucher passe au plan
// suivant. Jamais pendant un vol du drone, un panneau, la pause, un mini-jeu ou le parcours rapide (hooks.busy).
// Minute choisie hors des visites de groupe du jour. Plan pur et testé sous Node ; ambiance seule : ventes inchangées.
import { BUB } from '../lecture.js';
import { registerAnimations } from './registry.js';
import { eventsOn } from '../sim/events.js';
import { groupsOf } from '../sim/groups.js';
import { drawJetList, BASTILLE_DAY } from './bastille.js';
import { drawCockpit, shotAt, COCKPIT, COCKPIT_TOTAL } from './paf13-art.js';

export const PAF13_N = 281;
export const PAF13_DAY = BASTILLE_DAY - 1;
export const PAF13_TX = {
  kid:'Regarde, la Patrouille de France !', low:'Ils volent drôlement bas !', camille:'Ils s’entraînent pour demain !',
};
/** Répliques radio du cockpit, dans l'ordre : [{who, call, text}]. */
export const cockpitLines = () => COCKPIT.map((l) => ({...l}));
export const paf13Texts = () => [...Object.values(PAF13_TX), ...COCKPIT.map((l) => l.text)];

// minutes possibles (0 = 9 h) : de 11 h 45 à 14 h, la plus proche de midi et demi d'abord
export const CANDIDATES = [210, 195, 225, 180, 240, 165, 255, 270, 300];
export const DUR = 26;                    // passage et fumées qui se dissipent
export const GROUP_CLEAR = [40, 30];      // pas de commande de groupe de 40 min avant à 30 min après le début
const X0 = -260, V = 90, Y0 = 8, Z0 = 58; // passage parallèle à la plage, de gauche à droite (+x)
const FORM = [[0, 0, 0], [-12, -2, 14], [12, 2, 14], [-24, -4, 28], [24, 4, 28], [-36, -6, 42], [36, 6, 42], [0, 1, 30]]; // latéral (vers le large), hauteur, recul
const colorOf = (l) => (l < 0 ? 'blue' : l > 0 ? 'red' : 'white');
export const COCKPIT_AT = (40 - X0) / V; // le leader passe devant le stand (x = 40) : la séquence part
export const COCKPIT_WINDOW = 5;           // minutes de jeu pour la lancer (panneau, vol… : elle attend un peu)

/** Vrai le jour de la répétition : jour 13 et 14 juillet au programme de la partie. */
export const isRehearsal = (day, state) => day === PAF13_DAY && eventsOn(state.seed, BASTILLE_DAY).some((e) => e.id === '14juillet');

/** Minute du passage : première des CANDIDATES sans commande de groupe proche (chronologie) ni partie de jour gris. */
export function rehearsalMinute(timeline, invite = null) {
  const groups = groupsOf(timeline || []);
  const free = (t) => groups.every((gr) => gr.t < t - GROUP_CLEAR[0] || gr.t > t + GROUP_CLEAR[1])
    && !(invite && t + DUR > invite[0] - 10 && t < invite[1] + 5);
  return CANDIDATES.find(free) ?? CANDIDATES[0];
}

/** Avions : [{i, role, color, fly, smoke, pos(m)}] comme jetsOf de bastille.js. */
export function rehearsalJets() {
  return FORM.map(([l, dy, back], i) => {
    const end = (720 + back) / V;
    return {i, role:'paf13', color:colorOf(l), fly:[0, end], smoke:[0, 0], pos:(m) => [X0 - back + V * m, Y0 + dy * 0.5, Z0 + l * 0.8]};
  });
}
const JETS = rehearsalJets();

/** Items du jour (vides les autres jours). */
export function planPaf13(day, state, ctx = {}) {
  if (!isRehearsal(day, state)) return [];
  const r = ctx.rng || Math.random, t = rehearsalMinute(ctx.timeline, ctx.invite);
  const spect = Array.from({length:5}, (_, i) => ({x:+(1 + i * 3.1 + r() * 1.2).toFixed(2), z:+(8.7 + r() * 0.5).toFixed(2)}));
  return [{n:PAF13_N, kind:'repetition', t, dur:DUR, spect}];
}

// ---------- dessin (navigateur) ----------
let hooks = null, cur = null;
const shown = new WeakSet();
const now = () => globalThis.performance?.now() ?? Date.now();
const sayAt = (s, h) => [s.x, h + 0.35, s.z];
const atStand = (api) => { const c = api.scene?.camille?.pos, p = api.pos?.CAMILLE; return !!c && !!p && Math.hypot(c[0] - p[0], c[2] - p[2]) < 0.6; };

function next() { // un toucher : plan suivant, ou fin
  if (!cur) return;
  const t = (now() - cur.start) / 1000, sh = shotAt(t);
  if (!sh || sh.i >= COCKPIT.length - 1) stop(); else cur.start -= ((sh.i + 1) * (COCKPIT_TOTAL / COCKPIT.length) - t) * 1000;
}
function stop() {
  if (!cur) return;
  removeEventListener('pointerdown', next, true); removeEventListener('keydown', next, true);
  cur = null; hooks?.hold?.(false);
}
/** Séquence cockpit en cours ({t, shot, line}) ou null (tests en jeu, banc). */
export function cockpitNow() {
  if (!cur) return null;
  const t = (now() - cur.start) / 1000, sh = shotAt(t);
  return sh ? {t, shot:sh.i, line:sh.line} : null;
}
/** Lance la séquence tout de suite (banc, essais). */
export function showCockpit() {
  stop();
  cur = {start:now(), said:-1};
  addEventListener('pointerdown', next, true); addEventListener('keydown', next, true);
  hooks?.hold?.(true);
}

export function drawPaf13(it, m, api) {
  const heads = it.spect.map((s, i) => {
    const spr = api.actor(`paf13-${i}`, () => api.art.personSprite({back:true, walk:false}, `paf13-${i}`));
    spr.pos = [s.x, 0, s.z]; api.sprite(spr, true);
    return sayAt(s, spr.h);
  });
  drawJetList(JETS, m, api, 260);
  if (m >= 0.5 && m < 0.5 + BUB) api.bubble(heads[1], PAF13_TX.kid, 'paf13-kid');
  if (m >= COCKPIT_AT + 1 && m < COCKPIT_AT + 1 + BUB && atStand(api)) api.bubble(api.camHead(), PAF13_TX.camille, 'camille');
  if (m >= COCKPIT_AT + 3 && m < COCKPIT_AT + 3 + BUB) api.bubble(heads[3], PAF13_TX.low, 'paf13-low');
  if (m >= 1 && api.once(it, 'jets')) api.sound('jets');
  // séquence cockpit : au passage du leader devant le stand, si l'écran est libre
  if (hooks && !cur && !shown.has(it) && m >= COCKPIT_AT && m < COCKPIT_AT + COCKPIT_WINDOW && !api.flying() && !hooks.busy?.()) {
    shown.add(it); showCockpit();
  }
  const c = cockpitNow();
  if (c && cur && c.shot !== cur.said) { cur.said = c.shot; api.sound('radio'); }
}

// grésillement radio au début d'une réplique (0,35 s)
const SOUNDS = {
  radio({ctx, out, noise}) {
    const t = ctx.currentTime + 0.01, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; src.loop = true; f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.setValueAtTime(0.09, t + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    src.connect(f).connect(g).connect(out); src.start(t, Math.random()); src.stop(t + 0.4);
  },
};

registerAnimations({
  id:'paf13', plan:planPaf13, draw:drawPaf13, sounds:SOUNDS,
  ui(h) {
    hooks = h;
    h.scene.overlays.add((g) => {
      if (!cur) return;
      const t = (now() - cur.start) / 1000;
      if (t >= COCKPIT_TOTAL || h.scene.flying) { stop(); return; }
      drawCockpit(g, t, globalThis.RW || 960, globalThis.RH || 540);
    }, true);
  },
});
