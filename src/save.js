// Sauvegarde localStorage, instantanés par jour, records, export et import de partie.
import { DAYS } from './sim/calendar.js';
import { initialState } from './sim/game.js';
import { demandClass } from './sim/weather.js';

export const SAVE_KEY = 'citronnade.v2';
const RECORD_KEY = 'citronnade.v2.record';
const dayKey = n => `${SAVE_KEY}.day.${n}`;
const KEEP_DAYS = 7; // instantanés gardés : les 7 derniers jours

function read(storage, key) {
  try {
    const raw = storage.getItem(key);
    return raw == null ? null : JSON.parse(raw);
  } catch { return null; }
}

/**
 * Sauvegarde principale puis instantané du jour (7 derniers gardés).
 * Renvoie {ok, snapshot} : ok = partie sauvegardée ; snapshot = instantané du jour écrit.
 */
export function saveGame(storage, state) {
  let text;
  try {
    text = JSON.stringify(state);
    storage.setItem(SAVE_KEY, text);
  } catch { return { ok: false, snapshot: false }; }
  try {
    storage.setItem(dayKey(state.day), text);
    for (let n = 1; n <= state.day - KEEP_DAYS; n++) storage.removeItem(dayKey(n));
    return { ok: true, snapshot: true };
  } catch { return { ok: true, snapshot: false }; }
}

/** Efface les instantanés par jour (nouvel été). */
export function clearDays(storage) {
  try { for (let n = 1; n <= DAYS; n++) storage.removeItem(dayKey(n)); } catch { /* stockage indisponible */ }
}

/** Remise à zéro : efface la partie et ses instantanés, écrit un nouvel été au jour 1 (record gardé). Renvoie false si le stockage refuse. */
export function resetGame(storage, seed) {
  clearDays(storage);
  return saveGame(storage, initialState(seed)).ok;
}

const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = v => typeof v === 'number' && Number.isFinite(v);
const nums = (o, keys) => obj(o) && keys.every(k => num(o[k]));
const list = (v, f) => Array.isArray(v) && v.every(f);

/** Forme complète d'une partie, telle que la journée la lit. */
export function validGame(s) {
  return obj(s) && s.version === 2 && nums(s, ['seed', 'day', 'money', 'reputation', 'price', 'prepareTarget', 'equipmentValue', 'gifts'])
    && Number.isInteger(s.day) && s.day >= 1 && s.day <= DAYS && typeof s.slate === 'boolean'
    && list(s.weather, w => obj(w) && list(w.slots, x => obj(x) && num(x.temp))) && s.weather.length === DAYS
    && list(s.history, obj) && list(s.messages, obj) && list(s.ads, obj) && list(s.pending, p => typeof p === 'string')
    && nums(s.order, ['lemonsKg', 'sugarKg', 'iceKg', 'cups100'])
    && nums(s.stock, ['sugarKg', 'iceKg', 'cups', 'luxe']) && list(s.stock.lemons, l => nums(l, ['kg', 'day']))
    && obj(s.equipment) && num(s.equipment.stand) && typeof s.equipment.press === 'string'
    && ['caisse', 'tpe', 'phone'].every(k => typeof s.equipment[k] === 'boolean')
    && (s.equipment.drone === undefined || typeof s.equipment.drone === 'boolean') // V3 ; absent (V2.0, V2.1) : pas de drone
    && (s.over === null || typeof s.over === 'string')
    && list(s.specialDays, Number.isInteger) && list(s.loyal, obj) && list(s.invites, obj);
}

/**
 * Reprise d'une partie V1.2 : ajoute les champs de la V2 qui manquent (Jour spécial, clients fidèles, invitations),
 * et, dans l'historique, le drapeau du Jour spécial et la météo de la tranche 1 (lue dans s.weather).
 * Une partie V2.0 ou V2.1 se reprend telle quelle en V3 (même forme, version 2) : equipment.drone absent = drone non acheté.
 * Ne modifie pas s ; rend s tel quel s'il n'a pas la forme d'une partie.
 */
export function migrate(s) {
  if (!obj(s)) return s;
  const out = { ...s };
  for (const k of ['specialDays', 'loyal', 'invites']) if (out[k] === undefined) out[k] = [];
  if (Array.isArray(s.history) && Array.isArray(s.weather)) {
    out.history = s.history.map((r) => {
      if (!obj(r) || (r.special !== undefined && r.middle !== undefined)) return r;
      const slot = s.weather[r.day - 1]?.slots?.[1];
      return {
        ...r,
        special: r.special ?? false,
        ...(r.middle === undefined && obj(slot) && num(slot.temp) ? { middle: { temp: slot.temp, demandClass: demandClass(slot) } } : {}),
      };
    });
  }
  return out;
}

/** Partie sauvegardée (reprise si elle date de la V1.2), ou null si absente, illisible ou de forme invalide. */
export function loadGame(storage) {
  const s = migrate(read(storage, SAVE_KEY));
  return validGame(s) ? s : null;
}
export const loadDay = (storage, day) => migrate(read(storage, dayKey(day)));
export const loadRecord = storage => read(storage, RECORD_KEY);

/** Jour de repli après une faillite : instantané valide de la même partie, au moins 3 jours plus tôt ; null sinon. */
export function previousSnapshot(storage, state) {
  for (let n = Math.max(1, state.day - 3); n >= 1; n--) {
    const s = loadDay(storage, n);
    if (validGame(s) && s.seed === state.seed) return s;
  }
  return null;
}

// Garde le score au meilleur bénéfice.
export function saveRecord(storage, score) {
  try {
    const best = loadRecord(storage);
    if (best && best.profit >= score.profit) return true;
    storage.setItem(RECORD_KEY, JSON.stringify(score));
    return true;
  } catch { return false; }
}

export const exportGame = state => JSON.stringify(state);

export function importGame(text) {
  let s;
  try { s = migrate(JSON.parse(text)); } catch { s = null; }
  if (!validGame(s)) throw new Error('Fichier de partie invalide');
  return s;
}
