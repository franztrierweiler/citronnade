// Arrivée d'un message : file d'attente des bandeaux (un à la fois, quelques secondes chacun),
// en attente tant qu'un panneau couvre la scène. Pur ; le DOM est dans main.js.
const MAX = 48;

/** Première ligne d'un message, coupée à 48 caractères. */
export function toastText(lines) {
  const s = String(Array.isArray(lines) ? lines[0] ?? '' : lines);
  return s.length <= MAX ? s : s.slice(0, MAX - 1).trimEnd() + '…';
}

export function createToastQueue(duration = 4000) {
  const queue = [];
  let current = null, until = 0;
  return {
    push(msg) { queue.push(msg); },
    /** now en ms ; blocked : un panneau est ouvert. Renvoie {started} : le message qui commence, ou null. */
    step(now, blocked) {
      if (current && now >= until) current = null;
      if (current || blocked || !queue.length) return {started:null};
      current = queue.shift(); until = now + duration;
      return {started:current};
    },
    dismiss() { current = null; },
    get current() { return current; },
  };
}
