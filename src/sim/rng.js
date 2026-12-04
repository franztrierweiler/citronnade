// Générateur pseudo-aléatoire déterministe (mulberry32).
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Entier uniforme dans [min, max], bornes incluses.
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Loi normale centrée réduite (Box-Muller).
export function gauss(rng) {
  const u = 1 - rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
