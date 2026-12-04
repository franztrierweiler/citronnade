// Météo de l'été : génération équilibrée, demande par tranche, bulletin marine.
import { createRng, gauss } from './rng.js';
import { DAYS } from './calendar.js';

const ESSAIS_MAX = 300;
const ORDRE = ['chaud', 'doux', 'frais', 'pluie'];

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
  // Bulletin publié : juste à 90 %, sinon un type voisin.
  return days.map((d) => {
    let cat = categorie(d);
    if (rng() < 0.1) {
      const i = ORDRE.indexOf(cat);
      const voisins = [ORDRE[i - 1], ORDRE[i + 1]].filter(Boolean);
      cat = voisins[Math.floor(rng() * voisins.length)];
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
