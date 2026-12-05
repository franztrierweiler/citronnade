// Panneaux de Villers dans la scène (sprites fixes) :
// - plaque « Villers-sur-Mer » fixée sur le premier réverbère (côté caméra), petite et discrète : émail bleu, lettres blanches,
//   deux colliers gris autour du fût. Au-dessus de l'emplacement des affiches du jour (anims.js, POSTER_POS à 1,3 m) ;
// - panneau d'entrée de ville « VILLERS-SUR-MER » (catalog-beach.js, SIGN_AT : les touristes du n° 175 posent devant) :
//   plaque blanche bordée de rouge sur deux poteaux, lettres noires, comme les panneaux d'entrée d'agglomération.
import { registerAnimations } from './registry.js';
import { LAMPS_X, LAMP_Z } from './scene.js';
import { SIGN_AT } from './catalog-beach.js';
import { dropShadow, roundRect, vgrad, label } from './sign-art.js';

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

/** Panneau d'entrée de ville : plaque de 1,5 × 0,62 m (de 1,08 à 1,7 m) sur deux poteaux ; 1 unité = 1 cm. */
export const ENTRY = {W:150, H:62, top:170};
export function drawEntry(g) {
  const {W, H: h, top} = ENTRY, x0 = -W / 2, y0 = -top;
  g.save();
  for (const x of [-58, 54]) { g.fillStyle = vgrad(g, y0, 0, '#9aa0a8', '#6c727a'); g.fillRect(x, y0 + 8, 4, top - 8); } // poteaux
  dropShadow(g, x0, y0, W, h, 5, 2, 0.2);
  g.fillStyle = '#ffffff'; roundRect(g, x0, y0, W, h, 5); g.fill();
  g.strokeStyle = '#d0202a'; g.lineWidth = 5; roundRect(g, x0 + 5, y0 + 5, W - 10, h - 10, 3.5); g.stroke(); // bord rouge
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 0.6; roundRect(g, x0, y0, W, h, 5); g.stroke();
  label(g, 'VILLERS-SUR-MER', 0, y0 + h / 2 + 7.4, {size:21, weight:800, color:'#111418', maxW:W - 30});
  g.restore();
}

let sign = null, entry = null;
registerAnimations({id:'town-sign', plan:() => [], idle:(items, minute, api) => {
  api.sprite(sign ||= {pos:signPos(), px:PX, h:H, draw:drawSign, bias:0.2}, true);
  api.sprite(entry ||= {pos:[SIGN_AT[0], 0, SIGN_AT[1]], px:ENTRY.top, h:ENTRY.top / 100, draw:drawEntry, bias:0.1}, true);
}});
