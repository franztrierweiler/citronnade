// Catalogue des équipements et de la publicité (CDC § 11, § 12, § 13).

export const STANDS = [
  { name: 'Table pliante', cost: 0, readyMax: 30, lemonsKgMax: 5, clientBonus: 0, refBonus: 0 },
  { name: 'Table avec rallonges', cost: 40, readyMax: 50, lemonsKgMax: 8, clientBonus: 0.05, refBonus: 0.10 },
  { name: 'Table à roulettes et auvent', cost: 150, readyMax: 80, lemonsKgMax: 12, clientBonus: 0.10, refBonus: 0.30 },
  { name: 'Table de luxe', cost: 400, readyMax: 120, lemonsKgMax: 18, clientBonus: 0.20, refBonus: 0.60 },
  { name: 'Très belle table', cost: 900, readyMax: 180, lemonsKgMax: 25, clientBonus: 0.30, refBonus: 1.00 },
  { name: 'Triporteur de luxe', cost: 2500, readyMax: 250, lemonsKgMax: 35, clientBonus: 0.40, refBonus: 1.50 },
];

export const PRESSES = {
  main: { cost: 0, perHour: 30 },
  manivelle: { cost: 15, perHour: 40 },
  colonne: { cost: 40, perHour: 50 },
  electrique: { cost: 90, perHour: 70, needsStand: 5 },
};

const PRESS_ORDER = ['main', 'manivelle', 'colonne', 'electrique'];

export const ITEMS = {
  luxe: { cost: 60, qty: 50 },
  caisse: { cost: 250 },
  tpe: { cost: 450 },
  phone: { cost: 0 },
  drone: { cost: 1200 }, // drone de livraison (§ 14, src/sim/drone.js) : sans paiement par téléphone, il reste au sol
};

// slots : nombre de tranches couvertes, à partir de la dernière
export const ADS = {
  tracts100: { cost: 10, boost: [0.10], slots: 3 },
  tracts600: { cost: 30, boost: [0.25], slots: 3 },
  affiches: { cost: 100, boost: [0.15, 0.12, 0.09, 0.06, 0.03], slots: 3 },
  sandwich: { cost: 200, boost: [0.20], slots: 3 },
  voiture: { cost: 600, boost: [0.35], slots: 2 },
  avion: { cost: 1000, boost: [0.60], slots: 1 },
};

// Bonus de clients du matériel (additionné aux autres bonus)
export function equipmentBonus(eq) {
  return STANDS[eq.stand].clientBonus + (eq.tpe ? 0.30 : 0) + (eq.phone ? 0.15 : 0);
}

// Part matériel du prix de référence (hors base et chaleur)
export function refBonus(eq, luxe) {
  return STANDS[eq.stand].refBonus + (luxe >= 1 ? 0.50 : 0) + (eq.caisse ? 0.20 : 0);
}

// Multiplicateur de publicité pour un jour et une tranche (0, 1 ou 2)
export function adMultiplier(ads, day, slot) {
  let m = 1;
  for (const ad of ads) {
    const def = ADS[ad.type];
    const age = day - ad.day;
    if (age >= 0 && age < def.boost.length && slot >= 3 - def.slots) m += def.boost[age] * ad.eff;
  }
  return m;
}

// Achat possible ? Ordre des vérifications : niveau, deja, argent
export function canBuy(state, item) {
  const eq = state.equipment;
  let cost;
  if (/^stand[1-5]$/.test(item)) {
    const level = Number(item.slice(5));
    if (level !== eq.stand + 1) return { ok: false, reason: 'niveau' };
    cost = STANDS[level].cost;
  } else if (Object.hasOwn(PRESSES, item) && item !== 'main') {
    if (PRESSES[item].needsStand !== undefined && eq.stand < PRESSES[item].needsStand) return { ok: false, reason: 'niveau' };
    if (PRESS_ORDER.indexOf(eq.press) >= PRESS_ORDER.indexOf(item)) return { ok: false, reason: 'deja' };
    cost = PRESSES[item].cost;
  } else if (Object.hasOwn(ITEMS, item)) {
    if (item !== 'luxe' && eq[item]) return { ok: false, reason: 'deja' };
    cost = ITEMS[item].cost;
  } else {
    throw new Error(`article inconnu : ${item}`);
  }
  if (state.money < cost) return { ok: false, reason: 'argent' };
  return { ok: true };
}
