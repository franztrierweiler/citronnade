// Stock de la boutique : citrons (par lot), sucre, glace, gobelets, verres de luxe.
const GLASSES_PER_KG = { main: 40, manivelle: 44, colonne: 48, electrique: 52 };
export const SUGAR_PER_GLASS = 0.01;
const ICE_PER_GLASS = 0.1;
const ICE_PER_GLASS_FRIGO = 0.02;
const EPS = 1e-9;
const r6 = (x) => Math.round(x * 1e6) / 1e6;

export const START_STOCK = { lemons: [{ kg: 2, day: 1 }], sugarKg: 1, iceKg: 0, cups: 50, luxe: 0 };

export const glassesPerKg = (press) => GLASSES_PER_KG[press];
export const icePerGlass = (frigo) => (frigo ? ICE_PER_GLASS_FRIGO : ICE_PER_GLASS);

const totalLemonKg = (stock) => stock.lemons.reduce((sum, l) => sum + l.kg, 0);

// Verres servables (hors glace) ; les verres de luxe dispensent de gobelets.
export function glassesPossible(stock, press) {
  const byLemons = totalLemonKg(stock) * glassesPerKg(press);
  const bySugar = stock.sugarKg / SUGAR_PER_GLASS;
  const byCups = stock.luxe >= 1 ? Infinity : stock.cups;
  return Math.floor(Math.min(byLemons, bySugar, byCups) + EPS);
}

// Sert un verre : nouvel objet, aucune quantité négative.
export function consumeGlass(stock, press, iced, frigo) {
  let need = 1 / glassesPerKg(press);
  const lemons = [];
  for (const lot of stock.lemons) {
    const taken = Math.min(lot.kg, need);
    need -= taken;
    const kg = lot.kg - taken; // pas d'arrondi : il fausserait le dernier verre
    if (kg > EPS) lemons.push({ ...lot, kg });
  }
  const ice = iced ? (frigo ? ICE_PER_GLASS_FRIGO : ICE_PER_GLASS) : 0;
  return {
    ...stock,
    lemons,
    sugarKg: Math.max(0, r6(stock.sugarKg - SUGAR_PER_GLASS)),
    iceKg: Math.max(0, r6(stock.iceKg - ice)),
    cups: stock.luxe >= 1 ? stock.cups : Math.max(0, stock.cups - 1),
  };
}

// Un lot acheté le jour d est conservé les jours d, d+1, d+2 et perdu à d+3.
export function spoilLemons(stock, today) {
  const kept = stock.lemons.filter((l) => today - l.day < 3);
  const lostKg = r6(totalLemonKg(stock) - totalLemonKg({ lemons: kept }));
  return { stock: { ...stock, lemons: kept }, lostKg };
}

// Fonte : 10 % au-dessus de 26 °C, 20 % au-dessus de 32 °C, rien avec frigo.
export function meltIce(stock, temp, frigo) {
  const rate = frigo || temp <= 26 ? 0 : temp > 32 ? 0.2 : 0.1;
  const lostKg = r6(stock.iceKg * rate);
  return { stock: { ...stock, iceKg: r6(stock.iceKg - lostKg) }, lostKg };
}

// Casse : 2 % des verres de luxe, arrondi inférieur.
export function breakLuxe(stock) {
  const lost = Math.floor(stock.luxe * 0.02);
  return { stock: { ...stock, luxe: stock.luxe - lost }, lost };
}

export function addDelivery(stock, order, today) {
  const lemons = order.lemonsKg > 0 ? [...stock.lemons, { kg: order.lemonsKg, day: today }] : [...stock.lemons];
  return {
    ...stock,
    lemons,
    sugarKg: r6(stock.sugarKg + order.sugarKg),
    iceKg: r6(stock.iceKg + order.iceKg),
    cups: stock.cups + order.cups100 * 100,
  };
}
