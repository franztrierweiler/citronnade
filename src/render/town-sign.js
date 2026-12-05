// Plaque de Villers dans la scène (sprite fixe ; plus de panneau d'entrée de ville sur la digue depuis la V3.2) :
// plaque « Villers-sur-Mer » fixée sur le premier réverbère (côté caméra), petite et discrète : émail bleu, lettres blanches,
//   deux colliers gris autour du fût. Au-dessus de l'emplacement des affiches du jour (anims.js, POSTER_POS à 1,3 m).
import { registerAnimations } from './registry.js';
import { LAMPS_X, LAMP_Z } from './scene.js';

/** Position de la plaque (calculée à l'usage : scene.js importe les modules, import circulaire). */
export const signPos = () => [LAMPS_X[0], 2.7, LAMP_Z - 0.14];
const PX = 10, H = 0.45; // 10 px de dessin pour 45 cm : plaque d’environ 1,6 m sur 0,45 m, lisible sans attirer l’œil

/** Dessin de la plaque (origine en bas au centre, y vers le haut négatif). */
export function drawSign(g) {
  g.fillStyle = '#8a8e94'; g.fillRect(-11, -11, 2, 12); g.fillRect(9, -11, 2, 12); // colliers autour du fût
  g.fillStyle = '#ffffff'; g.fillRect(-17.5, -9.5, 35, 9);                         // liseré blanc
  g.fillStyle = '#1f3f7a'; g.fillRect(-16.8, -8.8, 33.6, 7.6);                      // émail bleu
  g.fillStyle = '#ffffff'; g.font = '700 4.6px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Villers-sur-Mer', 0, -4.9, 31);
}

let sign = null;
registerAnimations({id:'town-sign', plan:() => [], idle:(items, minute, api) => {
  api.sprite(sign ||= {pos:signPos(), px:PX, h:H, draw:drawSign, bias:0.2}, true);
}});
