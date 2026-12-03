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
    a = 0.7 * a + 2.4 * gauss(rng);
    const max = 21.5 + (day >= 19 && day <= 49 ? 1 : 0) + a;
    const pPluie = Math.min(0.7, Math.max(0.05, 0.28 + (21.5 - max) * 0.04));
    const jourPluie = rng() < pPluie;
    const slots = [-2.5, 0.5, -1].map((d) => {
      const temp = arrondi(max + d + (rng() * 2 - 1));
      const rain = jourPluie ? rng() < 0.65 : rng() < 0.06;
      return { temp, rain };
    });
    const orage = rng() < 0.5;
    days.push({ day, slots, orage });
  }
  return days;
}

export function isBalanced(summer) {
  const classes = summer.map((d) => d.slots.map(demandClass));
  const bons = classes.flat().filter((c) => c >= 2).length;
  if (bons < 10 || bons > 18) return false;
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
  if (cat === 'chaud') return { pression: 'hausse', vent: 1, nuages: 'cumulus', mer: 'calme' };
  if (cat === 'doux') return { pression: 'stable', vent: 2, nuages: 'cumulus', mer: 'peu agitée' };
  if (cat === 'frais') return { pression: 'baisse', vent: 3, nuages: 'cirrus', mer: 'peu agitée' };
  const nuages = max >= 24 || day.orage ? 'cumulonimbus' : 'stratus';
  return { pression: 'baisse', vent: 4, nuages, mer: 'agitée' };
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
    `PRESSION : ${PRESSION[b.pression]}`,
    `VENT : FORCE ${b.vent}`,
    `NUAGES : ${NUAGES[b.nuages]}`,
    `MER : ${b.mer.toUpperCase()}`,
  ];
}
