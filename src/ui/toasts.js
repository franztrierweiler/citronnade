// Arrivée d'un message : file d'attente des bandeaux (un à la fois, quelques secondes chacun),
// en attente tant qu'un panneau couvre la scène (bip et geste de Camille compris). Pur ; le DOM est dans main.js.
const MAX = 48;
/** Durée du bandeau du conseil de Franz à 17 h, avant l'ouverture de la soirée. */
export const ADVICE_LEAD_MS = 3000;

/** Première ligne d'un message, coupée à 48 caractères. */
export function toastText(lines) {
  const s = String(Array.isArray(lines) ? lines[0] ?? '' : lines);
  return s.length <= MAX ? s : s.slice(0, MAX - 1).trimEnd() + '…';
}

/** File des bandeaux ; msg = {from, text, ms?} (ms : durée propre au message). */
export function createToastQueue(duration = 4000) {
  const queue = [];
  let current = null, until = 0;
  return {
    push(msg) { queue.push(msg); },
    /** now en ms ; blocked : un panneau est ouvert. Renvoie {started} : le message qui commence, ou null. */
    step(now, blocked) {
      if (current && now >= until) current = null;
      if (current || blocked || !queue.length) return {started:null};
      current = queue.shift(); until = now + (current.ms ?? duration);
      return {started:current};
    },
    dismiss() { current = null; },
    /** Message en attente ou affiché. */
    has(msg) { return current === msg || queue.includes(msg); },
    get current() { return current; },
  };
}

/**
 * 17 h, avant la soirée : téléphone fermé, conseil de Franz posté dans le téléphone et montré en bandeau
 * (bip, Camille regarde son téléphone) ; résolu à la fin du bandeau. until(cond) attend que cond() soit vraie.
 */
export async function adviceIntro(advice, { phone, toasts, until, onApply }) {
  phone.close();
  phone.advice(advice, onApply, {open:false});
  const msg = {from:'Oncle Franz', text:toastText(advice.text), ms:ADVICE_LEAD_MS};
  toasts.push(msg);
  await until(() => !toasts.has(msg));
}

/** Message du primeur après une commande validée (cdc/repliques.md § 8), null sans commande. */
export const primeurAck = (ordered) => (ordered ? {from:'M. Ranvel', lines:['Commande bien reçue, à demain 9 h !']} : null);
