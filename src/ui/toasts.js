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
// Accusés de réception de M. Ranvel : un par jour, jamais le même deux jours de suite (pas de 4, premier avec 15).
export const PRIMEUR_ACKS = [
  'Commande bien reçue, à demain 9 h !',
  'C’est noté, Camille ! À demain matin.',
  'Bien reçu ! Je livre vers 9 h.',
  'Parfait, je prépare tes cagettes !',
  'Commande notée. Belle soirée !',
  'Merci Camille ! Livraison demain 9 h.',
  'Reçu cinq sur cinq, à demain !',
  'C’est parti, je mets tout de côté.',
  'Bien noté ! Mes citrons sont superbes.',
  'Merci ! Je passe demain vers 9 h.',
  'OK pour la commande, à demain !',
  'Noté, petit patron ! À demain matin.',
  'Commande reçue, dors bien Camille !',
  'Tout est noté. Rendez-vous à 9 h !',
  'Merci pour la commande, à demain !',
];
export const primeurAck = (ordered, day = 1) => (ordered ? {from:'M. Ranvel', lines:[PRIMEUR_ACKS[(day * 4) % PRIMEUR_ACKS.length]]} : null);
