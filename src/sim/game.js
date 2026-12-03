// État de la partie.
import { START_STOCK } from './stock.js';
import { generateSummer } from './weather.js';

/** @typedef {{temp:number, rain:boolean}} Slot */
/** @typedef {{pressure:'hausse'|'stable'|'baisse', wind:0|1|2|3|4, clouds:'cumulus'|'cirrus'|'stratus'|'cumulonimbus', sea:'calme'|'peu agitée'|'agitée'}} Bulletin */
/** @typedef {{slots:[Slot,Slot,Slot], bulletin:Bulletin}} DayWeather   // bulletin = prévision de CE jour, lue la veille */
/** @typedef {{lemonsKg:number, sugarKg:number, iceKg:number, cups100:number}} Order */
/** @typedef {{lemons:{kg:number, day:number}[], sugarKg:number, iceKg:number, cups:number, luxe:number}} Stock */
/** @typedef {{stand:0|1|2|3|4|5, press:'main'|'manivelle'|'colonne'|'electrique', caisse:boolean, tpe:boolean, phone:boolean}} Equipment */
/** @typedef {{type:'tracts100'|'tracts600'|'affiches'|'sandwich'|'voiture'|'avion', day:number, eff:number}} Ad */
/** @typedef {{day:number, revenue:number, glassesSold:number, clientsLost:number, lostReasons:{price:number, stock:number, wait:number},
 *   tips:number, fees:number, costs:{goods:number, ads:number, fees:number, total:number}, breakEvenGlasses:number,
 *   wasted:{glasses:number, lemonsKg:number, iceKg:number, luxe:number}, reputationEnd:number,
 *   remarks:{kind:'compliment'|'reproche', text:string}[], deliveryMinute:number, perHour:number[]}} DayReport */
/** @typedef {{t:number, type:'arrive'|'buy'|'leave'|'press'|'waste'|'delivery'|'tip'|'ask', clientId?:number, foreign?:boolean,
 *   qty?:number, pay?:'cash'|'card'|'phone', reason?:'price'|'stock'|'wait'}} TimelineEvent   // t = minutes depuis 9 h (0..720) */
/** @typedef {{version:2, seed:number, day:number, money:number, reputation:number, price:number, prepareTarget:number, slate:boolean,
 *   stock:Stock, order:Order, equipment:Equipment, pending:string[], ads:Ad[], equipmentValue:number, gifts:number,
 *   weather:DayWeather[], history:DayReport[], messages:{day:number, from:string, text:string}[], over:null|'bankrupt'|'finished'}} GameState */

/** @returns {GameState} */
export function initialState(seed) {
  return {
    version: 2, seed, day: 1, money: 50, reputation: 50, price: 1.5, prepareTarget: 10, slate: false,
    stock: structuredClone(START_STOCK),
    order: { lemonsKg: 0, sugarKg: 0, iceKg: 0, cups100: 0 },
    equipment: { stand: 0, press: 'main', caisse: false, tpe: false, phone: false },
    pending: [], ads: [], equipmentValue: 0, gifts: 0,
    weather: generateSummer(seed),
    history: [], messages: [], over: null,
  };
}
