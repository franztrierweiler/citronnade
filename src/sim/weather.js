// Météo de l'été : génération équilibrée, demande par tranche, bulletin marine.
import { createRng, gauss } from './rng.js';
import { DAYS } from './calendar.js';

const ESSAIS_MAX = 300;
// 14 juillet (jour 14) : toujours très beau, 30 °C l'après-midi, dans toutes les parties ; bulletin de la veille toujours juste.
export const BASTILLE_WEATHER = { day: 14, slots: [{ temp: 27.5, rain: false }, { temp: 30, rain: false }, { temp: 29, rain: false }] };
const ORDRE = ['chaud', 'doux', 'frais', 'pluie'];

// Plans de tout l'été (invitations, motards, fleurs, catalogues tirés avec un écart entre deux jours, estran) : ils
// lisent la météo telle que tirée (asDrawn), pour que les autres jours restent ceux d'avant le 14 juillet fixé ; un jour
// retenu autour du 14 (veille, jour, lendemain : conditions qui lisent le jour voisin) n'est gardé que si la vraie
// météo le permet encore (keepReal).
export const NEAR_BASTILLE = [BASTILLE_WEATHER.day - 1, BASTILLE_WEATHER.day, BASTILLE_WEATHER.day + 1];
const drawnMemo = new WeakMap();
/** Météo de l'été telle que tirée : le 14 juillet reprend son temps tiré (champ drawn) ; même tableau à chaque appel. */
export function asDrawn(weather) {
  if (!Array.isArray(weather) || !weather.some((w) => w?.drawn)) return weather;
  let out = drawnMemo.get(weather);
  if (!out) drawnMemo.set(weather, out = weather.map((w) => (w?.drawn ? { ...w, slots: w.drawn } : w)));
  return out;
}
/** Jours retenus sur la météo tirée : ceux autour du 14 juillet seulement si ok(jour) vaut encore avec la vraie météo. */
export const keepReal = (days, ok) => days.filter((d) => !NEAR_BASTILLE.includes(d) || ok(d));

// Classe de demande d'une tranche : 0 nulle, 1 modérée, 2 importante, 3 exceptionnelle.
export function demandClass(slot) {
  if (slot.rain || slot.temp < 18) return 0;
  if (slot.temp <= 26) return 1;
  if (slot.temp <= 32) return 2;
  return 3;
}

const arrondi = (x) => Math.round(x * 10) / 10;

function draw(rng) {
  const days = [];
  let a = 0;
  for (let day = 1; day <= DAYS; day++) {
    a = 0.7 * a + 2.6 * gauss(rng);
    const max = 24.2 + (day >= 19 && day <= 49 ? 1 : 0) + a; // été un peu plus chaud que la côte réelle (V2)
    const pPluie = Math.min(0.7, Math.max(0.05, 0.28 + (21.5 - max) * 0.04));
    const jourPluie = rng() < pPluie;
    const slots = [-2.5, 0.5, -1].map((d) => {
      const temp = arrondi(max + d + (rng() * 2 - 1));
      const rain = jourPluie ? rng() < 0.65 : rng() < 0.06;
      return { temp, rain };
    });
    days.push({ slots });
  }
  return days;
}

// Tranches à demande importante ou exceptionnelle sur les 186 de l'été (CDC § 8 et § 20, V2 : été plus chaud).
export const BONS_MIN = 35, BONS_MAX = 60;

export function isBalanced(summer) {
  const classes = summer.map((d) => d.slots.map(demandClass));
  const bons = classes.flat().filter((c) => c >= 2).length;
  if (bons < BONS_MIN || bons > BONS_MAX) return false;
  let suite = 0;
  for (const c of classes) {
    suite = c.every((x) => x === 0) ? suite + 1 : 0;
    if (suite > 4) return false;
  }
  for (let w = 0; w < 8; w++) {
    const beaux = classes.slice(w * 7, w * 7 + 7).filter((c) => c.filter((x) => x >= 1).length >= 2).length;
    if (beaux < 2) return false;
  }
  return true;
}

// Catégorie réelle du jour selon le maximum et la pluie.
function categorie(day) {
  const max = Math.max(...day.slots.map((s) => s.temp));
  const pluies = day.slots.filter((s) => s.rain).length;
  if (pluies >= 2) return 'pluie';
  if (pluies === 1 || max < 20) return 'frais';
  if (max > 26) return 'chaud';
  return 'doux';
}

function bulletinDe(cat, day) {
  const max = Math.max(...day.slots.map((s) => s.temp));
  if (cat === 'chaud') return { pressure: 'hausse', wind: 1, clouds: 'cumulus', sea: 'calme' };
  if (cat === 'doux') return { pressure: 'stable', wind: 2, clouds: 'cumulus', sea: 'peu agitée' };
  if (cat === 'frais') return { pressure: 'baisse', wind: 3, clouds: 'cirrus', sea: 'peu agitée' };
  const clouds = max >= 24 ? 'cumulonimbus' : 'stratus';
  return { pressure: 'baisse', wind: 4, clouds, sea: 'agitée' };
}

export function truthOf(day) {
  return bulletinDe(categorie(day), day);
}

export function generateSummer(seed) {
  const rng = createRng(seed);
  let days = draw(rng);
  for (let i = 1; i < ESSAIS_MAX && !isBalanced(days); i++) days = draw(rng);
  // posé après le tirage : les autres jours de l'été restent ceux d'avant à graine égale ; drawn garde le temps tiré
  // pour les plans de tout l'été (asDrawn)
  const tire = days[BASTILLE_WEATHER.day - 1].slots;
  days[BASTILLE_WEATHER.day - 1] = { slots: BASTILLE_WEATHER.slots.map((s) => ({ ...s })), drawn: tire };
  // Bulletin publié : juste à 90 %, sinon un type voisin.
  return days.map((d, i) => {
    let cat = categorie(d);
    if (rng() < 0.1) {
      const k = ORDRE.indexOf(cat);
      const voisins = [ORDRE[k - 1], ORDRE[k + 1]].filter(Boolean);
      const tirage = rng(); // tiré même le 14 : les bulletins des jours suivants restent ceux d'avant
      if (i + 1 !== BASTILLE_WEATHER.day) cat = voisins[Math.floor(tirage * voisins.length)];
    }
    return { ...d, bulletin: bulletinDe(cat, d) };
  });
}

const PRESSION = { hausse: 'EN HAUSSE', stable: 'STABLE', baisse: 'EN BAISSE' };
const NUAGES = {
  cumulus: 'PETITS NUAGES RONDS (CUMULUS)',
  cirrus: 'FINS FILAMENTS BLANCS (CIRRUS)',
  stratus: 'CIEL GRIS ET BAS (STRATUS)',
  cumulonimbus: 'GROS NUAGES SOMBRES (CUMULONIMBUS)',
};

export function bulletinText(b) {
  return [
    `PRESSION : ${PRESSION[b.pressure]}`,
    `VENT : FORCE ${b.wind}`,
    `NUAGES : ${NUAGES[b.clouds]}`,
    `MER : ${b.sea.toUpperCase()}`,
  ];
}
