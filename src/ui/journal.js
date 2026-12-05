// « Les Échos du business normand » : journal du matin apporté par le marchand de journaux à partir du jour 6
// (src/render/newspaper.js). Contenu tiré des données du jeu (pur, testé sous Node) : une (journal-unes.js, jamais deux fois
// la même dans un été), cours des citrons (prix du primeur pour la commande du soir, src/sim/economy.js), météo vraie des
// trois jours à venir (state.weather : ce qui est annoncé arrive), touristes (calendrier, événements), récoltes, actualité
// locale (événements du jour et ceux de demain déjà annoncés), économie nationale, brève sur le stand de Camille (veille).
// Affichage : src/ui/journal-view.js.
import { createRng } from '../sim/rng.js';
import { DAYS, dateOfDay, isWeekend, longDate, seasonFactor } from '../sim/calendar.js';
import { dayPrices, SUPPLY_MEAN } from '../sim/economy.js';
import { demandClass } from '../sim/weather.js';
import { eventsOn, summerEvents, lemonPriceFactor } from '../sim/events.js';
import { isSpecial } from '../sim/special.js';
import { UNES } from './journal-unes.js';

export const FIRST_DAY = 4; // première parution (4 juillet : touristes américains, veille du Tour de France) ; le jour 3, le marchand se présente
export const TITLE = 'Les Échos du business normand';

const pick = (r, a) => a[Math.floor(r() * a.length)];
const round2 = (x) => Math.round(x * 100) / 100;
const euro = (x) => `${x.toFixed(2).replace('.', ',')} €`;
const rngOf = (seed, day, salt) => createRng(((seed | 0) * 7919 + day * 104729 + salt * 15485863) >>> 0);
const maxOf = (w) => Math.max(...w.slots.map((s) => s.temp));
const rainsOf = (w) => w.slots.filter((s) => s.rain).length;
const reportOf = (state, day) => (state.history || []).find((r) => r.day === day) || null;
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));
// événements dont la date est connue d'avance (annoncés la veille) ; les incidents (voilier, hélicoptère, feu) ne le sont pas
const known = (e) => e.announce;

// ---------- une ----------
const EV_THEME = (id) => `ev_${id}`;
/** Thèmes de une applicables le jour day : {strong:[…] (par priorité), mild:[…]} ; seulement des faits vrais ce jour-là. */
export function uneThemes(state, day) {
  const strong = [], mild = [], w = state.weather[day - 1], max = maxOf(w), rains = rainsOf(w);
  if (day === 4) strong.push('usa4'); // une seule une : les Américains, et le Tour de France le lendemain (jour 5, date fixe)
  if (day === 14) strong.push('fete14');
  if (day === 46) strong.push('aout15');
  if (day === 13) strong.push('veille14');
  if (day === 45) strong.push('veille15');
  for (const e of eventsOn(state.seed, day)) if (known(e) && e.day === day && UNES[EV_THEME(e.id)]) strong.push(EV_THEME(e.id));
  if (isSpecial(state, day)) strong.push('special');
  const y = reportOf(state, day - 1), before = (state.history || []).filter((r) => r.day < day - 1);
  const rev = (r) => r.revenue + (r.tips ?? 0);
  if (y && before.length >= 2 && rev(y) > 0 && rev(y) > Math.max(...before.map(rev))) strong.push('record');
  if (max >= 31 && rains === 0) strong.push('canicule');
  if (max >= 27 && max < 31 && rains === 0) mild.push('chaud');
  if (rains >= 2) mild.push('pluie');
  else if (rains === 1 || max < 20) mild.push('frais');
  const yw = state.weather[day - 2];
  if (yw && rainsOf(yw) >= 2 && rains === 0 && max >= 22) mild.push('retour');
  if (day < DAYS) {
    const lemons = dayPrices(state, day + 1).lemonsKg;
    if (lemonPriceFactor(state.seed, day + 1) === 1 && lemons >= 3.35) mild.push('chers');
    if (lemons <= 2.6) mild.push('bas');
  }
  if (y) {
    const last = before.slice(-5), avg = (f) => last.reduce((s, r) => s + f(r), 0) / Math.max(1, last.length);
    if (last.length >= 2 && rev(y) > 0 && rev(y) >= 1.3 * avg(rev)) mild.push('bonne');
    if (last.length >= 2 && avg((r) => r.glassesSold) >= 10 && y.glassesSold < 0.5 * avg((r) => r.glassesSold) && rainsOf(yw) < 2) mild.push('calme');
    if (y.reputationEnd >= 75) mild.push('repHaute');
    if (y.reputationEnd <= 35) mild.push('repBasse');
    if ((y.costs?.drone ?? 0) > 0) mild.push('drone');
  }
  if (isWeekend(day)) mild.push('weekend');
  if (day === 32) mild.push('aout');
  if (day >= 57) mild.push('fin');
  return {strong, mild};
}

const split = (s, theme) => { const [title, lead] = s.split('|'); return {title, lead, theme}; };
/** Unes des jours FIRST_DAY..upto (aucune ne revient dans l'été) : [{day, title, lead, theme}]. */
export function frontPages(state, upto) {
  const used = new Set(), out = [];
  const free = (theme) => (UNES[theme] || []).filter((s) => !used.has(s));
  for (let d = FIRST_DAY; d <= Math.min(upto, DAYS); d++) {
    const r = rngOf(state.seed, d, 1), {strong, mild} = uneThemes(state, d);
    let theme = strong.find((t) => free(t).length);
    if (!theme) {
      const m = mild.filter((t) => free(t).length);
      theme = m.length && r() < 0.7 ? pick(r, m) : 'ambiance';
    }
    let list = free(theme);
    if (!list.length) { theme = Object.keys(UNES).find((t) => free(t).length); list = free(theme); }
    const s = pick(r, list);
    used.add(s);
    out.push({day:d, ...split(s, theme)});
  }
  return out;
}

// ---------- rubriques ----------
const SKY = (w) => {
  const max = maxOf(w), rains = rainsOf(w);
  if (rains >= 2) return {icon:'rain', label:'Pluie'};
  if (rains === 1) return {icon:'shower', label:'Averses'};
  if (max > 26) return {icon:'sun', label:'Grand soleil'};
  if (max >= 20) return {icon:'sun-cloud', label:'Assez beau'};
  return {icon:'cloud', label:'Frais et nuageux'};
};
const CROWD = ['plage presque vide', 'plage à moitié pleine', 'plage bien remplie', 'plage noire de monde'];
const DAY_NAMES = ['Aujourd\'hui', 'Demain', 'Après-demain'];

const WEATHER_TX = {
  sun:['Grand soleil et {max} degrés : {crowd}.', 'Ciel bleu, jusqu\'à {max} degrés : {crowd}.', 'Soleil franc, {max} degrés au plus chaud : {crowd}.'],
  'sun-cloud':['Assez beau, {max} degrés : {crowd}.', 'Soleil et quelques nuages, {max} degrés : {crowd}.'],
  cloud:['Temps frais, {max} degrés : {crowd}.', 'Nuages et fraîcheur, {max} degrés : {crowd}.'],
  shower:['Une averse dans la journée, {max} degrés : {crowd}.', 'Averse prévue, {max} degrés : {crowd}.'],
  rain:['Pluie une bonne partie de la journée : {crowd}.', 'Journée pluvieuse : {crowd}.'],
};

function weatherRubric(state, day, r) {
  const days = [];
  for (let k = 0; k < 3 && day + k <= DAYS; k++) {
    const w = state.weather[day + k - 1], sky = SKY(w), cls = Math.max(...w.slots.map(demandClass));
    const max = Math.round(maxOf(w));
    days.push({day:day + k, name:DAY_NAMES[k], max, rain:rainsOf(w) > 0, icon:sky.icon, label:sky.label, crowd:CROWD[cls],
      text:fill(pick(r, WEATHER_TX[sky.icon]), {max, crowd:CROWD[cls]})});
  }
  return days;
}

const LEMON_ADVICE = {
  bas:['Prix bas : bon moment pour une petite réserve. Attention, un citron se garde trois jours.',
    'Le kilo est doux ce soir : les commerçants prévoyants commandent un peu plus.',
    'Bonne affaire ce soir, à condition de vendre les citrons dans les trois jours.'],
  haut:['Prix élevé : mieux vaut commander juste ce qu\'il faut.',
    'Kilo cher ce soir : les réserves de la veille sont précieuses.',
    'Prudence : commander trop, c\'est jeter des citrons trop chers.'],
  moyen:['Prix dans la moyenne : on commande selon la météo de demain.',
    'Prix habituel : la météo de demain décide de la quantité.',
    'Rien de spécial sur les prix : regardez plutôt le ciel de demain.'],
};

function lemonRubric(state, day, r) {
  const series = [];
  for (let d = Math.max(1, day - 6); d <= Math.min(DAYS, day + 1); d++) series.push({day:d, price:dayPrices(state, d).lemonsKg, tonight:d === day + 1});
  const last = day < DAYS, tonight = last ? dayPrices(state, day + 1) : null, today = dayPrices(state, day);
  const ref = tonight ? tonight.lemonsKg : today.lemonsKg, prev = tonight ? today.lemonsKg : (series[series.length - 2]?.price ?? ref);
  const trend = ref > prev * 1.04 ? 'hausse' : ref < prev * 0.96 ? 'baisse' : 'stable';
  const level = ref <= 2.7 ? 'bas' : ref >= 3.3 ? 'haut' : 'moyen';
  const hike = last && lemonPriceFactor(state.seed, day + 1) > 1;
  const advice = !last ? 'Dernier jour de l\'été : plus de commande ce soir.'
    : hike ? 'Hausse de 30 % sur les citrons livrés demain : puisez dans vos réserves.' : pick(r, LEMON_ADVICE[level]);
  return {series, today:today.lemonsKg, tonight:tonight?.lemonsKg ?? null, trend, level, advice, hike,
    others:tonight ? {sugar:tonight.sugarKg, ice:tonight.iceKg, cups:tonight.cups100} : null};
}

const HARVEST = {
  lemonHigh:['Sicile : petite récolte de citrons cette année, les fruits sont plus rares et plus chers.',
    'Espagne : la chaleur a réduit la récolte de citrons. Les grossistes paient plus cher.',
    'Les citronniers d\'Andalousie ont donné moins de fruits : le kilo monte.'],
  lemonLow:['Espagne : belle récolte de citrons à Murcie. Les camions arrivent pleins.',
    'Sicile : les citronniers croulent sous les fruits. Le kilo baisse.',
    'Récolte abondante autour de Valence : les citrons voyagent bon marché.'],
  lemonMid:['Citrons d\'Espagne et de Sicile : récolte normale, prix habituels.',
    'Les vergers d\'agrumes du Sud donnent une récolte ordinaire cette saison.',
    'Ni pénurie ni abondance : les citrons arrivent régulièrement d\'Espagne.'],
  sugarHigh:['Sucre : les betteraves ont un peu souffert du sec, le kilo de sucre coûte plus cher.'],
  sugarLow:['Sucre : belle saison des betteraves dans le Nord, le sucre est bon marché.'],
  sugarMid:['Sucre : les champs de betteraves poussent bien, prix stables.', 'Sucre : rien à signaler, le kilo reste à son prix habituel.'],
};
function harvestRubric(state, day, r) {
  const p = day < DAYS ? dayPrices(state, day + 1) : dayPrices(state, day);
  const lk = p.lemonsKg / SUPPLY_MEAN.lemonsKg, sk = p.sugarKg / SUPPLY_MEAN.sugarKg;
  return [pick(r, HARVEST[lk >= 1.1 ? 'lemonHigh' : lk <= 0.9 ? 'lemonLow' : 'lemonMid']),
    pick(r, HARVEST[sk >= 1.12 ? 'sugarHigh' : sk <= 0.88 ? 'sugarLow' : 'sugarMid'])];
}

const TOURIST_TX = {
  up:['Environ {n} vacanciers à Villers, et d\'autres arrivent chaque jour.', 'La ville compte environ {n} vacanciers, un nombre qui grimpe jusqu\'au 14 juillet.'],
  peak:['Environ {n} vacanciers : la côte est au plus plein.', 'Pleine saison : environ {n} vacanciers à Villers.'],
  down:['Environ {n} vacanciers : les départs commencent, la plage se vide peu à peu.', 'Environ {n} vacanciers encore à Villers ; la rentrée approche.'],
};
function touristRubric(state, day, r) {
  const n = Math.round(seasonFactor(day) * 25000 / 500) * 500, mode = day < 14 ? 'up' : day <= 46 ? 'peak' : 'down';
  const lines = [fill(pick(r, TOURIST_TX[mode]), {n:n.toLocaleString('fr-FR').replace(/\s/g, ' ')})];
  const wd = dateOfDay(day).weekday;
  if (wd === 6) lines.push('Week-end : les visiteurs de la journée s\'ajoutent aux vacanciers.');
  else if (wd === 0) lines.push('Dimanche : beaucoup de familles viennent pour la journée.');
  else if (wd === 5) lines.push('Demain samedi : week-end chargé en vue sur la côte.');
  else lines.push(`Prochain week-end dans ${6 - wd} jours.`);
  if (day === 13 || day === 14) lines.push('Fête nationale : foule attendue le 14 juillet.');
  if (day >= 44 && day <= 46) lines.push('Le 15 août est le jour le plus chargé du mois.');
  const next = day < DAYS ? eventsOn(state.seed, day + 1).filter((e) => known(e) && e.day === day + 1) : [];
  for (const e of next) if (['departs', 'greve', 'petittrain', 'colonie'].includes(e.id)) lines.push(e.text.join(' '));
  return lines;
}

const LOCAL_FILL = [
  'Villers : les jardiniers de la ville ont fleuri les massifs de la digue.',
  'Houlgate : les cabines de plage ont été repeintes pour l\'été.',
  'Deauville : les planches accueillent toujours autant de promeneurs.',
  'Villers : le Paléospace propose des ateliers fossiles pour les enfants.',
  'Houlgate : la grande plage accueille un club de voile pour les jeunes.',
  'Deauville : les chevaux s\'entraînent tôt le matin sur la plage.',
  'Villers : la ligne du méridien attire les photographes amateurs.',
  'Trouville : la criée vend crevettes grises et soles du jour.',
  'Dives-sur-Mer : le grand marché du samedi attire les gourmands.',
  'Cabourg : la promenade fleurie fait le bonheur des cyclistes.',
  'Villers : les sauveteurs rappellent de se baigner entre les drapeaux.',
  'Houlgate : les villas anciennes se visitent avec un guide.',
];
const lower = (s) => s[0].toLowerCase() + s.slice(1);
// annonces de demain reprises telles quelles, sauf celles écrites à la première personne ; visites de famille et hausse : ailleurs
const NOT_LOCAL = new Set(['oncle', 'journaliste', 'hausse']);
const TOMORROW = {primeur:'Demain, M. Ranvel prend une journée : un collègue grossiste livrera à sa place.'};
const x = (e) => e.id;
function localRubric(state, day, r) {
  const out = [];
  for (const e of eventsOn(state.seed, day).filter(known)) {
    if (e.id === 'arrivee') continue;
    if (e.span > 1) out.push(`${e.label} : à Villers jusqu'au ${longDate(e.day + e.span - 1).toLowerCase()}.`);
    else out.push(`Aujourd'hui à Villers : ${lower(e.label)}.`);
  }
  if (day < DAYS) for (const e of summerEvents(state.seed).filter((x) => known(x) && x.day === day + 1 && !NOT_LOCAL.has(x.id))) out.push(TOMORROW[x(e)] ?? e.text.join(' '));
  const pool = [...LOCAL_FILL];
  while (out.length < 3) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}

export const NATIONAL = [
  'Les Français partent plus souvent en vacances au bord de la mer qu\'à la montagne.',
  'Le train reste le moyen préféré pour aller de Paris à la mer.',
  'Les ventes de vélos continuent de grimper dans tout le pays.',
  'Les fabricants de glaces ont un été chargé : les usines tournent à plein.',
  'Les boulangers vendent plus de baguettes le dimanche que les autres jours.',
  'Le prix des fraises baisse en été : c\'est la pleine saison.',
  'Les petites entreprises créées par des jeunes sont de plus en plus nombreuses.',
  'Les marchés de producteurs ont la cote dans les villes.',
  'Les librairies vendent beaucoup de bandes dessinées pendant les vacances.',
  'Les ports de commerce français reçoivent des fruits du monde entier.',
  'Le Rafale, avion fabriqué en France, se vend bien à l’étranger : plusieurs pays en ont commandé.',
  'Les commandes de Rafale à l’étranger font travailler les usines de l’aéronautique française.',
  'Un nouveau pays a choisi le Rafale : l’avion français s’exporte de plus en plus.',
  'Grâce aux ventes du Rafale à l’étranger, des milliers de techniciens ont du travail en France.',
  'La France est le pays qui reçoit le plus de touristes au monde.',
  'Les ventes de crème solaire s\'envolent avec le soleil.',
  'Les parcs d\'attractions affichent complet cet été.',
  'Les pommes françaises voyagent jusqu\'en Asie.',
  'Le chocolat coûte un peu plus cher cette année : les fèves de cacao sont rares.',
  'Le miel français est très demandé : les abeilles ont bien travaillé.',
  'Les ventes de jeux de société continuent de progresser.',
  'Les jeunes apprennent à gérer leur argent de poche avec une tirelire ou un carnet.',
  'Les fabricants de jouets préparent déjà Noël.',
  'Les agriculteurs moissonnent le blé : la récolte s\'annonce correcte.',
  'Les cerises sont finies, place aux pêches et aux abricots.',
  'Les camions frigorifiques transportent les fruits frais la nuit.',
  'Les fournitures scolaires arrivent dans les magasins pour la rentrée.',
  'Les cinémas profitent des jours de pluie pour remplir leurs salles.',
  'Le commerce en ligne livre de plus en plus de colis à vélo.',
  'Les fromages français se vendent dans le monde entier.',
  'Les loueurs de bateaux ont un très bon été.',
  'Les stations-service de l\'autoroute servent des milliers de cafés chaque jour.',
];
function nationalRubric(r) {
  const pool = [...NATIONAL], out = [];
  for (let k = 0; k < 3; k++) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}

const STAND_TX = {
  sold:['Le jeune entrepreneur de la digue a vendu {glasses} verres hier, pour {revenue} de recette.',
    'Hier, {glasses} verres de citronnade vendus sur la promenade ({revenue}).',
    'Le stand de Camille a servi {glasses} citronnades hier : {revenue} dans la caisse.'],
  none:['Pas de vente hier au stand de citronnade : les clients sont restés chez eux.',
    'Journée blanche hier pour le jeune marchand de la digue. Demain est un autre jour !'],
  repHigh:['Sa réputation est excellente ({rep} sur 100) : les clients en parlent.', 'Réputation : {rep} sur 100. Bravo !'],
  repMid:['Sa réputation est de {rep} sur 100.', 'Réputation du stand : {rep} sur 100.'],
  repLow:['Sa réputation ({rep} sur 100) peut remonter avec un bon prix et un service rapide.'],
};
function standRubric(state, day, r) {
  const y = reportOf(state, day - 1);
  if (!y) return ['Le jeune entrepreneur de la digue ouvre son stand de citronnade chaque matin à 9 heures.'];
  const rep = Math.round(y.reputationEnd ?? state.reputation ?? 50);
  const rev = euro(round2(y.revenue + (y.tips ?? 0)));
  const a = y.glassesSold > 0 ? fill(pick(r, STAND_TX.sold), {glasses:y.glassesSold, revenue:rev}) : pick(r, STAND_TX.none);
  const b = fill(pick(r, STAND_TX[rep >= 70 ? 'repHigh' : rep < 40 ? 'repLow' : 'repMid']), {rep});
  return [a, b];
}

/** Journal du jour day (null avant FIRST_DAY ou après l'été) : une, rubriques et infographies, déterministe. */
export function journalOf(state, day) {
  if (!state?.weather || day < FIRST_DAY || day > DAYS) return null;
  const une = frontPages(state, day).pop();
  const r = rngOf(state.seed, day, 2);
  return {
    day, number:day - FIRST_DAY + 1, date:`${longDate(day)} 2027`, title:TITLE, une,
    lemons:lemonRubric(state, day, r), weather:weatherRubric(state, day, r), tourists:touristRubric(state, day, r),
    harvest:harvestRubric(state, day, r), local:localRubric(state, day, r), national:nationalRubric(r), stand:standRubric(state, day, r),
  };
}
