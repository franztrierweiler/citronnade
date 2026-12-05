// Le Havre à l'horizon, de l'autre côté de la baie de Seine : silhouette fine et brumeuse (falaise et phares de la Hève,
// plateau de la ville haute, immeubles d'Auguste Perret, tour de l'église Saint-Joseph, hôtel de ville, grues du port,
// cheminée de la centrale, raffinerie, porte-conteneurs), quelques lumières le soir.
// Géographie : Villers-sur-Mer regarde le nord ; Le Havre est au nord-nord-est, à 19–21 km (Saint-Joseph : cap 21°, 19 km).
// Repère du jeu : x vers l'est, z vers le nord (le large) ; le méridien de Greenwich passe en x = MERIDIAN_X (18).
// Chaque morceau est un sprite posé à sa vraie place (pied abaissé de la courbure de la Terre : il touche l'horizon de la
// mer) ; profondeur au-delà de celle du tri (8 km) : dessiné juste après la mer, sous tout le reste du décor.
// Hauteurs exagérées (ZOOM) : à l'échelle vraie, la tour Saint-Joseph ferait 4 pixels de haut.
// Couleur : brume de l'horizon (L.fog de lightAt) teintée selon la lumière ; rien sous la pluie.
// Pur (aucun global) : le dessin n'utilise que l'API du canevas 2D.

export const LAT0 = 49.3235, M_LAT = 111200, M_LON = 72470, MERID_X = 18; // digue de Villers (z = 0), mètres par degré
export const ZOOM = 2;            // exagération des hauteurs
/** Décalage de la silhouette vers la droite à l'écran (degrés, autour de Villers), demandé par l'auteur : Le Havre ne
 *  doit pas aller si loin à gauche, et le Charles de Gaulle (navy.js, cap 33°) doit paraître à sa gauche. Les positions
 *  vraies (havrePieces, HAVRE_SPOTS) restent celles de la carte ; seul le dessin est tourné. */
export const HAVRE_TURN = 25;
/** Point [x, z] tourné de HAVRE_TURN degrés vers l'est autour de l'origine (même distance). */
export function turned([x, z]) { const a = HAVRE_TURN * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, -x * s + z * c]; }
export const R_EFF = 7.43e6;      // rayon de la Terre avec la réfraction (m)
/** Position dans le repère du jeu [x, z] d'un point (latitude, longitude en degrés). */
export const geo = (lat, lon) => [MERID_X + lon * M_LON, (lat - LAT0) * M_LAT];
/** Abaissement (m) dû à la courbure à la distance d. */
export const drop = (d) => d * d / (2 * R_EFF);
/** Cap (degrés depuis le nord, vers l'est) et distance (m) d'un point [x, z] vu de l'origine. */
export const bearingOf = ([x, z]) => ({deg:Math.atan2(x, z) * 180 / Math.PI, dist:Math.hypot(x, z)});

const hash = (n) => { const s = Math.sin(n * 91.3 + 17.7) * 43758.5453; return s - Math.floor(s); };
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

/** Couleurs selon la lumière L (lightAt de scene.js) : null sous la pluie (rien de visible). body : premier plan (port,
 *  ville), ridge : plateau et falaise, plus loin et plus pâles ; lights : opacité des lumières (0 de jour). */
export function havreLook(L) {
  if (!L || L.kind === 'rain') return null;
  const fog = L.fog || '#d4eaf5';
  if (L.phase === 'night') return {body:mix(fog, '#0b1028', 0.5), ridge:mix(fog, '#10153a', 0.3), lights:1, fog};
  if (L.phase === 'dusk') return {body:mix(fog, '#3a2c44', 0.5), ridge:mix(fog, '#4a3a52', 0.32), lights:0.7, fog};
  const k = L.kind === 'cloud' ? 0.6 : 1;
  return {body:mix(fog, '#4f5b69', 0.42 * k), ridge:mix(fog, '#66707c', 0.28 * k), lights:0, fog};
}

// ---------- morceaux de la silhouette ----------
// Profils en mètres vrais : dx (vers la droite à l'écran, vu de Villers), h (hauteur vraie, multipliée par ZOOM au dessin).
const HEVE = geo(49.5085, 0.068), STE_ADRESSE = geo(49.502, 0.080), HARFLEUR = geo(49.507, 0.198), GONFREVILLE = geo(49.500, 0.250);
const TANCARVILLE = geo(49.483, 0.400), ST_JOSEPH = geo(49.4925, 0.0995), HOTEL_VILLE = geo(49.4943, 0.1074);
/** Repères (tests, captures). */
export const HAVRE_SPOTS = {heve:HEVE, stJoseph:ST_JOSEPH, hotelDeVille:HOTEL_VILLE, harfleur:HARFLEUR, port2000:geo(49.462, 0.150),
  centrale:geo(49.4565, 0.134), raffinerie:geo(49.478, 0.225)};

/** Morceaux : {id, at:[x, z], kind, layer ('ridge' ou 'body'), ...paramètres} ; dans l'ordre de dessin (du plus loin). */
export function havrePieces() {
  const P = [];
  // plateau de la ville haute et côte de la Hève à Tancarville : bandes de 1,6 km, hauteur ondulée, falaise abrupte à la Hève
  const line = [HEVE, STE_ADRESSE, geo(49.509, 0.12), HARFLEUR, GONFREVILLE, geo(49.492, 0.32), TANCARVILLE];
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1600));
    for (let j = 0; j < n; j++) {
      const u0 = j / n, u1 = (j + 1) / n, p0 = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0], p1 = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1];
      const at = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], seed = i * 10 + j;
      const fade = i >= 4 ? 0.55 : 1; // vers Tancarville : plus loin, plus pâle
      P.push({id:`plateau-${seed}`, kind:'ridge', layer:'ridge', at, a:p0, b:p1, h0:i === 0 && j === 0 ? 104 : 78 + 14 * hash(seed), h1:78 + 14 * hash(seed + 1), cliff:i === 0 && j === 0, fade, seed});
    }
  }
  // phares de la Hève (deux tours sur la falaise)
  P.push({id:'phares', kind:'lighthouse', layer:'ridge', at:geo(49.5092, 0.0705), h:104});
  // ville reconstruite par Perret : îlots réguliers de 30 à 40 m, Porte Océane, hôtel de ville et sa tour, Saint-Joseph
  for (let k = 0; k < 9; k++) {
    const lat = 49.4885 + (k % 3) * 0.0035, lon = 0.094 + k * 0.0042;
    P.push({id:`ville-${k}`, kind:'blocks', layer:'body', at:geo(lat, lon), n:4 + Math.floor(hash(k + 3) * 3), seed:k + 20});
  }
  P.push({id:'porte-oceane', kind:'twin', layer:'body', at:geo(49.4952, 0.0975), h:50});
  P.push({id:'hotel-de-ville', kind:'cityhall', layer:'body', at:HOTEL_VILLE, h:72});
  P.push({id:'saint-joseph', kind:'stjoseph', layer:'body', at:ST_JOSEPH, h:107});
  // port : bassins et quais, grues à conteneurs (Port 2000 face à l'estuaire, terminal de l'Europe), centrale, raffinerie
  for (let k = 0; k < 5; k++) P.push({id:`quai-${k}`, kind:'quay', layer:'body', at:geo(49.472 - k * 0.0025, 0.112 + k * 0.022), seed:k + 40});
  for (let k = 0; k < 7; k++) P.push({id:`grues-${k}`, kind:'cranes', layer:'body', at:geo(49.4605 + (k % 2) * 0.0012, 0.122 + k * 0.0115), n:2 + (k % 3 === 0 ? 1 : 0), seed:k + 60});
  for (let k = 0; k < 2; k++) P.push({id:`grues-europe-${k}`, kind:'cranes', layer:'body', at:geo(49.4745, 0.143 + k * 0.016), n:2, seed:k + 70});
  P.push({id:'centrale', kind:'chimney', layer:'body', at:HAVRE_SPOTS.centrale, h:240});
  P.push({id:'raffinerie', kind:'refinery', layer:'body', at:HAVRE_SPOTS.raffinerie, seed:80});
  // porte-conteneurs : deux dans le chenal (vers le port), un à quai devant Port 2000, un au mouillage en rade
  P.push({id:'navire-chenal-1', kind:'ship', layer:'body', at:geo(49.471, 0.058), len:330, seed:90});
  P.push({id:'navire-chenal-2', kind:'ship', layer:'body', at:geo(49.476, 0.030), len:260, seed:91});
  P.push({id:'navire-quai', kind:'ship', layer:'body', at:geo(49.4585, 0.160), len:360, seed:92});
  P.push({id:'navire-rade', kind:'ship', layer:'body', at:geo(49.515, -0.015), len:300, seed:93});
  return P;
}

// ---------- dessin ----------
// g : repère du sprite (pieds en 0, 1 unité = 1 m vrai à sa distance) ; c : couleurs (havreLook) ; px : 1 pixel réel en mètres
const Y = (h) => -h * ZOOM;
function rect(g, x, h0, w, h1) { g.fillRect(x, Y(h1), w, Y(h0) - Y(h1)); }
function lightsRow(g, c, px, x0, x1, h, n, seed, col = '#ffd98a') {
  if (!c.lights) return;
  g.fillStyle = col; g.globalAlpha = c.lights;
  for (let i = 0; i < n; i++) if (hash(seed + i * 7.1) < 0.5) { const x = x0 + (x1 - x0) * hash(seed + i * 3.3); g.fillRect(x, Y(h) - px * 1.4, px * 1.4, px * 1.4); }
  g.globalAlpha = 1;
}
function redLight(g, c, px, x, h) { if (!c.lights) return; g.fillStyle = '#ff5038'; g.globalAlpha = c.lights; g.fillRect(x - px * 0.7, Y(h) - px * 1.5, px * 1.4, px * 1.5); g.globalAlpha = 1; }

const DRAW = {
  ridge(g, p, c, px, w) { // falaise ou plateau, de -w/2 à w/2 (largeur apparente : w)
    g.fillStyle = p.fade < 1 ? mix(c.ridge, c.fog, 1 - p.fade) : c.ridge;
    g.beginPath(); g.moveTo(-w / 2 - px, 0);
    if (p.cliff) { g.lineTo(-w / 2 - px, Y(4)); g.lineTo(-w / 2 + 40, Y(p.h0)); } else g.lineTo(-w / 2 - px, Y(p.h0));
    for (let i = 1; i <= 8; i++) { const u = i / 8; g.lineTo(-w / 2 + w * u, Y(p.h0 + (p.h1 - p.h0) * u + 5 * Math.sin(p.seed * 3 + i * 1.7))); }
    g.lineTo(w / 2 + px, Y(p.h1)); g.lineTo(w / 2 + px, 0); g.closePath(); g.fill();
    lightsRow(g, c, px, -w / 2, w / 2, p.h0 * 0.6, 14, p.seed * 13);
    lightsRow(g, c, px, -w / 2, w / 2, p.h0 * 0.9, 10, p.seed * 17);
  },
  lighthouse(g, p, c, px) {
    g.fillStyle = c.body; rect(g, -60, p.h, Math.max(px, 6), p.h + 18); rect(g, 40, p.h, Math.max(px, 6), p.h + 18);
    if (c.lights) { g.fillStyle = '#fff6d0'; g.globalAlpha = c.lights; g.fillRect(40 - px, Y(p.h + 18) - px * 2, px * 2.4, px * 2.4); g.globalAlpha = 1; }
  },
  blocks(g, p, c, px) { // îlots de Perret : toits plats, hauteurs régulières
    g.fillStyle = c.body;
    let x = -p.n * 45;
    for (let i = 0; i < p.n; i++) { const w = 60 + 30 * hash(p.seed + i), h = 28 + 12 * hash(p.seed * 2 + i); rect(g, x, 0, w, h); lightsRow(g, c, px, x, x + w, h * 0.5, 4, p.seed * 31 + i); lightsRow(g, c, px, x, x + w, h * 0.8, 3, p.seed * 37 + i); x += w + 20 + 20 * hash(p.seed + i + 9); }
  },
  twin(g, p, c, px) { g.fillStyle = c.body; rect(g, -70, 0, 50, p.h); rect(g, 20, 0, 50, p.h); lightsRow(g, c, px, -70, 70, p.h * 0.7, 6, 501); },
  cityhall(g, p, c, px) { // hôtel de ville : long bâtiment bas et tour de 72 m
    g.fillStyle = c.body; rect(g, -120, 0, 240, 22); rect(g, 30, 0, Math.max(px, 26), p.h); lightsRow(g, c, px, -120, 120, 12, 8, 601); lightsRow(g, c, px, 30, 56, p.h * 0.75, 3, 607);
  },
  stjoseph(g, p, c, px) { // église Saint-Joseph : soubassement carré, tour octogonale effilée, flèche
    g.fillStyle = c.body;
    rect(g, -42, 0, 84, 26);
    g.beginPath(); g.moveTo(-17, Y(26)); g.lineTo(-11, Y(84)); g.lineTo(-Math.max(px, 4), Y(p.h)); g.lineTo(Math.max(px, 4), Y(p.h)); g.lineTo(11, Y(84)); g.lineTo(17, Y(26)); g.closePath(); g.fill();
    if (c.lights) { g.fillStyle = '#ffe9b0'; g.globalAlpha = c.lights * 0.8; g.fillRect(-9, Y(80), 18, Y(40) - Y(80)); g.globalAlpha = 1; } // lanterne de vitraux éclairée
    redLight(g, c, px, 0, p.h);
  },
  quay(g, p, c, px) { // terre-pleins et hangars bas, lumières orangées des quais
    g.fillStyle = c.body; rect(g, -500, 0, 1000, 4); for (let i = 0; i < 4; i++) rect(g, -420 + i * 230, 0, 90 + 60 * hash(p.seed + i), 12 + 8 * hash(p.seed + i + 5));
    lightsRow(g, c, px, -500, 500, 9, 18, p.seed * 41, '#ffb45a');
  },
  cranes(g, p, c, px) { // portiques à conteneurs vus de face : pieds, poutre, flèche relevée ou baissée
    g.fillStyle = c.body; const t = Math.max(px, 3);
    for (let i = 0; i < p.n; i++) {
      const x = (i - (p.n - 1) / 2) * 120, up = hash(p.seed + i) < 0.4;
      rect(g, x - 16, 0, t, 52); rect(g, x + 16 - t, 0, t, 52); rect(g, x - 18, 46, 36, 52);
      rect(g, x - t / 2, 52, t, up ? 112 : 78); if (!up) rect(g, x - 26, 66, 52, 66 + Math.max(px / ZOOM, 2));
      if (i === 0 && p.seed % 2 === 0) redLight(g, c, px, x, up ? 112 : 78); // feux d'obstacle : une grue sur deux groupes
    }
  },
  chimney(g, p, c, px) { // cheminée de la centrale (240 m), effilée
    g.fillStyle = c.body; const b = Math.max(px * 1.2, 18), tp = Math.max(px, 9);
    g.beginPath(); g.moveTo(-b / 2, 0); g.lineTo(-tp / 2, Y(p.h)); g.lineTo(tp / 2, Y(p.h)); g.lineTo(b / 2, 0); g.closePath(); g.fill();
    rect(g, -160, 0, 220, 40); rect(g, 80, 0, 90, 28);
    redLight(g, c, px, 0, p.h); redLight(g, c, px, 0, p.h * 0.55);
  },
  refinery(g, p, c, px) { // cuves basses, colonnes et torchère
    g.fillStyle = c.body;
    for (let i = 0; i < 6; i++) rect(g, -600 + i * 190, 0, 70, 14);
    for (let i = 0; i < 5; i++) { const x = -380 + i * 160 + 40 * hash(p.seed + i), h = 55 + 55 * hash(p.seed + i + 3); rect(g, x, 0, Math.max(px, 5), h); if (i % 2) redLight(g, c, px, x, h); }
    rect(g, 520, 0, Math.max(px, 4), 120);
    g.fillStyle = '#ff9a3a'; g.globalAlpha = c.lights ? 0.9 : 0.35; g.fillRect(520 - px * 0.5, Y(120) - px * 2.2, px * 2, px * 2.2); g.globalAlpha = 1; // flamme de la torchère
    lightsRow(g, c, px, -600, 500, 10, 16, p.seed * 7, '#ffc070');
  },
  ship(g, p, c, px) { // porte-conteneurs vu par le travers : coque, piles de conteneurs, château à l'arrière
    const L = p.len, dir = hash(p.seed) < 0.5 ? 1 : -1;
    g.fillStyle = c.body; rect(g, -L / 2, 0, L, 12);
    g.fillStyle = mix(c.body, c.fog, 0.18); rect(g, -L / 2 + 30, 12, L - 80, 26);
    g.fillStyle = c.body; rect(g, dir > 0 ? -L / 2 + 6 : L / 2 - 36, 12, 30, 44);
    lightsRow(g, c, px, -L / 2, L / 2, 14, 8, p.seed * 11, '#fff2d0'); redLight(g, c, px, dir > 0 ? -L / 2 + 20 : L / 2 - 20, 56);
  },
};

/** Largeur apparente (m) d'un plateau entre ses deux bouts, vue de l'origine (perpendiculaire à la ligne de visée). */
function apparentWidth(p) {
  const d = Math.hypot(p.at[0], p.at[1]), ux = p.at[1] / d, uz = -p.at[0] / d; // direction « droite à l'écran »
  return Math.abs((p.b[0] - p.a[0]) * ux + (p.b[1] - p.a[1]) * uz) * 1.12 + 60; // recouvrement : pas de jour entre deux bandes
}

/** Sprites de la silhouette pour la lumière L (lightAt) ; [] sous la pluie. Pieds sur l'horizon de la mer (courbure). */
export function havreSprites(L) {
  const c = havreLook(L); if (!c) return [];
  return havrePieces().map((p) => {
    const d = Math.hypot(p.at[0], p.at[1]), w = p.kind === 'ridge' ? apparentWidth(p) : 0, f = DRAW[p.kind], at = turned(p.at);
    return {pos:[at[0], -2.5 - drop(d), at[1]], h:100, px:100, cull:false, lod:false, havre:p.id, draw:(g) => {
      const T = g.getTransform ? g.getTransform() : {a:1, b:0}, px = 1 / (Math.hypot(T.a, T.b) || 1); // un pixel réel, en mètres
      f(g, p, c, px, w);
    }};
  });
}
