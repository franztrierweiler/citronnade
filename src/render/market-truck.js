// Camion du marché (n° 230, catalog-weather.js) en 3D : le camion à tôle ondulée de M. Ranvel (truck.js), repeint en crème, étal
// relevé une fois garé (auvent vert, cagettes de tomates, salades et citrons), inscription peinte sur le
// volet et chauffeur derrière la vitre de portière (vehicle-kit.js). Lit T.box et T.prism (truck.js) : rien sans le moteur.
import { vanMeshes, lettering, truckBox } from './truck.js';
import { oldCarDecals } from './oldcars.js';

export const MARKET = {z:7.3, paint:{top:'MARCHÉ DE VILLERS', sub:'Fruits · Légumes · Fromages', ink:'#a8281e'}};
const TINT = {'#a9ada8':'#ece4d2', '#b4b8b3':'#f4eedf', '#a0a49f':'#e2d9c4', '#959993':'#d4cab2', '#f5d614':'#d8312f', '#e8a020':'#5aa83a'};
const tint = (m) => ({...m, faces:m.faces.map((f) => (TINT[f.c] ? {...f, c:TINT[f.c]} : f))});
/** Pose du camion : centre en x, sur la voie z = MARKET.z, tourné vers l'ouest (étal et inscription vers la caméra). */
export const marketPose = (x, open) => ({x, y:0, z:MARKET.z, yaw:Math.PI, pitch:0, phase:open ? 'parked' : 'drive', dir:-1});
/** Emprise au sol (étal ouvert compris), contournée par les passants. */
export const marketBox = (p) => truckBox(p);
/** Maillages (ombre si soleil) ; [] sans le moteur. */
export function marketMeshes(p, sunny) {
  if (typeof T === 'undefined') return [];
  return vanMeshes(p, sunny).map(tint);
}
/** Inscription du volet et chauffeur (s'il est au volant). */
export function marketDecals(p, project, camF, camPos, driver) {
  if (typeof T === 'undefined') return [];
  const out = [lettering(p, project, camF, camPos, MARKET.paint)];
  out[0].text = MARKET.paint.top;
  if (driver) out.push(...oldCarDecals('van', '', p, project, camF, camPos, 1));
  return out;
}
