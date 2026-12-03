// Sauvegarde localStorage, records, export et import de partie.
export const SAVE_KEY = 'citronnade.v2';
const RECORD_KEY = 'citronnade.v2.record';
const dayKey = n => `${SAVE_KEY}.day.${n}`;

function read(storage, key) {
  try {
    const raw = storage.getItem(key);
    return raw == null ? null : JSON.parse(raw);
  } catch { return null; }
}

export function saveGame(storage, state) {
  try {
    const text = JSON.stringify(state);
    storage.setItem(SAVE_KEY, text);
    storage.setItem(dayKey(state.day), text);
    return true;
  } catch { return false; }
}

export const loadGame = storage => read(storage, SAVE_KEY);
export const loadDay = (storage, day) => read(storage, dayKey(day));
export const loadRecord = storage => read(storage, RECORD_KEY);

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
  try { s = JSON.parse(text); } catch { s = null; }
  const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const num = v => typeof v === 'number' && Number.isFinite(v);
  if (!obj(s) || s.version !== 2 || !num(s.seed) || !num(s.day) || !num(s.money)
    || !Array.isArray(s.weather) || s.weather.length !== 62 || !Array.isArray(s.history)
    || !obj(s.stock) || !obj(s.equipment)) throw new Error('Fichier de partie invalide');
  return s;
}
