// État de la mer du jour, d'après le temps réel (truthOf : mer et vent), cohérent avec le bulletin lu la veille.
// Pur : la scène s'en sert pour teinter la mer et dessiner vagues, moutons et ressac dans le décor.
import { truthOf } from '../sim/weather.js';

const LOOK = {
  'calme':      {colors:['#2f7ac0', '#3280c6'], grey:['#76828b', '#79858e'], waves:0,  whitecaps:0,  surf:0.25},
  'peu agitée': {colors:['#3a80b8', '#3c84bc'], grey:['#6e7a83', '#717d86'], waves:45, whitecaps:8,  surf:0.55},
  'agitée':     {colors:['#2c5f86', '#2f638a'], grey:['#5d676f', '#606a72'], waves:95, whitecaps:45, surf:1},
};

/** dayWeather = {slots} ; rain = pluie dans la tranche affichée (mer grise).
 *  → {state, wind, colors:[c1, c2], grey, waves, whitecaps, surf, glitter} */
export function seaState(dayWeather, rain = false) {
  const t = truthOf(dayWeather), look = LOOK[t.sea] || LOOK['peu agitée'];
  return {state:t.sea, wind:t.wind, colors:rain ? look.grey : look.colors, grey:!!rain,
    waves:look.waves + (look.waves ? t.wind * 5 : 0), whitecaps:look.whitecaps, surf:look.surf, glitter:t.sea === 'calme' && !rain};
}
