// Calendrier de l'été 2027 : jour 1 = jeudi 1er juillet, jour 62 = mardi 31 août.
export const DAYS = 62;

const FIRST_WEEKDAY = 4; // jeudi (0 = dimanche)
const JULY_DAYS = 31;
const HOLIDAYS = [14, 46]; // 14 juillet, 15 août (numéros de jour)
const HOLIDAY_BONUS = 1.45;
const WEEKEND_BONUS = 1.2;

// Jours (décalages par rapport au férié) qui reçoivent le bonus, selon le jour de la semaine du férié (§ 4).
const HOLIDAY_OFFSETS = {
  0: [], // dimanche : bonus week-end seul
  1: [-2, -1, 0], // lundi : le férié et le week-end attenant
  2: [-1, 0], // mardi : lundi et mardi
  3: [0], // mercredi : le férié seul
  4: [0, 1], // jeudi : jeudi et vendredi
  5: [0, 1, 2], // vendredi : le férié et le week-end attenant
  6: [], // samedi : bonus week-end seul
};

const WEEKDAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MONTHS = { 7: 'juillet', 8: 'août' };
const SHORT_MONTHS = { 7: 'JUIL', 8: 'AOUT' };

export function dateOfDay(day) {
  const weekday = (FIRST_WEEKDAY + day - 1) % 7;
  return day <= JULY_DAYS
    ? { month: 7, date: day, weekday }
    : { month: 8, date: day - JULY_DAYS, weekday };
}

export function isWeekend(day) {
  const { weekday } = dateOfDay(day);
  return weekday === 0 || weekday === 6;
}

function isHolidayBonus(day) {
  return HOLIDAYS.some((h) => HOLIDAY_OFFSETS[dateOfDay(h).weekday].some((o) => h + o === day));
}

// Week-end ×1,2 ; jours de bonus férié ×1,45 (le plus fort des deux, pas de cumul).
export function calendarFactor(day) {
  if (isHolidayBonus(day)) return HOLIDAY_BONUS;
  return isWeekend(day) ? WEEKEND_BONUS : 1;
}

// Population de l'été : 15 000 (1er juil.) → 25 000 (14 juil. – 15 août) → 12 000 (31 août).
const SEASON_POINTS = [[1, 15000], [14, 25000], [46, 25000], [62, 12000]];
const PEAK_POPULATION = 25000;

export function seasonFactor(day) {
  for (let i = 1; i < SEASON_POINTS.length; i++) {
    const [d0, p0] = SEASON_POINTS[i - 1];
    const [d1, p1] = SEASON_POINTS[i];
    if (day <= d1) return (p0 + ((p1 - p0) * (day - d0)) / (d1 - d0)) / PEAK_POPULATION;
  }
  return SEASON_POINTS[SEASON_POINTS.length - 1][1] / PEAK_POPULATION;
}

export function formatDate(day) {
  const { month, date, weekday } = dateOfDay(day);
  return `${WEEKDAYS[weekday].slice(0, 3).toUpperCase()} ${date} ${SHORT_MONTHS[month]}`;
}

export function longDate(day) {
  const { month, date, weekday } = dateOfDay(day);
  return `${WEEKDAYS[weekday]} ${date === 1 ? '1er' : date} ${MONTHS[month]}`;
}
