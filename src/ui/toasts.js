// Arrivée d'un message : file d'attente des bandeaux (un à la fois, quelques secondes chacun),
// en attente tant qu'un panneau couvre la scène (bip et geste de Camille compris). Pur ; le DOM est dans main.js.
// Le bandeau a l'allure d'une notification de téléphone (notifHtml) : messagerie inventée « Papote ».
const MAX = 48, NL = '\n';
/** Durée du bandeau du conseil de Franz à 17 h, avant l'ouverture de la soirée. */
export const ADVICE_LEAD_MS = readTime(3000); // facteur de lecture : src/lecture.js
/** Message de 17 h (demande de l'utilisateur, texte exact), avant le conseil de Franz. */
export const READY_TEXT = "17h, c'est l'heure de préparer la journée de demain";
export const READY_FROM = 'Rappel';
export const READY_MS = readTime(3000);
/** Messagerie inventée du téléphone de Camille (aucune vraie marque). */
export const MSG_APP = 'Papote';

const cut = (s) => (s.length <= MAX ? s : s.slice(0, MAX - 1).trimEnd() + '…');

/** Première ligne d'un message, coupée à 48 caractères. */
export function toastText(lines) {
  return cut(String(Array.isArray(lines) ? lines[0] ?? '' : lines).split(NL)[0]);
}

/** Lignes de la notification : 3 au plus, chacune coupée à 48 caractères ; une chaîne est coupée à ses retours à la ligne. */
export function toastLines(lines, max = 3) {
  const all = (Array.isArray(lines) ? lines : [lines]).flatMap((l) => String(l ?? '').split(NL)).filter((l) => l !== '');
  return all.slice(0, max).map(cut);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Bulle verte de la messagerie (SVG). */
export const APP_ICON = '<svg class="nt-app" viewBox="0 0 20 20" aria-hidden="true"><rect width="20" height="20" rx="5" fill="#3fae5a"/>'
  + '<path d="M10 4.5c-3.6 0-6.2 2.2-6.2 5 0 1.5.8 2.8 2 3.7l-.6 2.6 2.8-1.5c.6.2 1.3.3 2 .3 3.6 0 6.2-2.2 6.2-5s-2.6-5.1-6.2-5.1z" fill="#fff"/></svg>';

/** Notification de téléphone : cadre, en-tête (icône, messagerie, « maintenant »), expéditeur, texte en bulle. */
export function notifHtml(msg) {
  const lines = msg.lines ?? toastLines(msg.text ?? '');
  return '<span class="nt-phone"><span class="nt-card">'
    + `<span class="nt-head">${APP_ICON}<span class="nt-name">${MSG_APP}</span><span class="nt-when">maintenant</span></span>`
    + `<span class="nt-from">${esc(msg.from)}</span>`
    + `<span class="nt-bubble">${lines.map((l) => `<span class="nt-line">${esc(l)}</span>`).join('')}</span>`
    + '</span></span>';
}

/** File des bandeaux ; msg = {from, text, lines?, ms?} (ms : durée propre au message). */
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
 * 17 h, avant la soirée : téléphone fermé ; message de 17 h (READY_TEXT) puis conseil de Franz, postés dans le téléphone
 * et montrés en bandeau l'un après l'autre (bip, Camille regarde son téléphone) ; résolu à la fin du bandeau du conseil.
 * until(cond) attend que cond() soit vraie.
 */
export async function adviceIntro(advice, { phone, toasts, until, onApply }) {
  phone.close();
  phone.post(READY_FROM, [READY_TEXT]);
  toasts.push({from:READY_FROM, text:READY_TEXT, lines:[READY_TEXT], ms:READY_MS});
  phone.advice(advice, onApply, {open:false});
  const msg = {from:'Oncle Franz', text:toastText(advice.text), lines:toastLines(advice.text), ms:ADVICE_LEAD_MS};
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
export const primeurAck = (ordered, day = 1) => (ordered ? {from:'M. Ranvel', lines:[PRIMEUR_ACKS[(day * 4) % PRIMEUR_ACKS.length]]} : null);import { readTime } from '../lecture.js';

